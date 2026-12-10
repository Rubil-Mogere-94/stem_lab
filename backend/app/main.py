import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .auth import (
    SECRET_FROM_ENV,
    bootstrap_instructor,
    create_token,
    current_user,
    hash_password,
    instructor_only,
    invite_code_matches,
    verify_password,
)
from .courses import build_course
from .db import get_repo
from .models import CourseIn, EnrollIn, LoginIn, MeetIn, ProgressIn, RegisterIn
from .storage import UPLOAD_DIR, get_storage

repo = get_repo()
storage = get_storage()

MAX_UPLOAD_BYTES = 8 * 1024 * 1024
ALLOWED_UPLOADS = {".pdf", ".doc", ".docx", ".ppt", ".pptx", ".txt"}


@asynccontextmanager
async def lifespan(_: FastAPI):
    repo.init()
    bootstrap_instructor(repo)
    if not SECRET_FROM_ENV:
        print("WARNING: AUTH_SECRET is not set. Tokens end when the server restarts.")
    print(f"STEMLAB API ready. database=sqlite storage={storage.kind} accounts={repo.count_users()}")
    yield


app = FastAPI(title="STEMLAB API", version="2.0.0", lifespan=lifespan)

origins = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS", "http://127.0.0.1:5173,http://localhost:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> dict[str, str]:
    return {"service": "STEMLAB API", "docs": "/docs", "health": "/api/health"}


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "storage": storage.kind, "accounts": str(repo.count_users())}


# --- accounts -------------------------------------------------------------


@app.post("/api/auth/register", status_code=201)
def register(payload: RegisterIn) -> dict:
    email = payload.email
    if repo.email_exists(email):
        raise HTTPException(status_code=409, detail="This email already has an account. Log in instead.")

    role = "learner"
    if payload.invite_code.strip():
        if not invite_code_matches(payload.invite_code):
            raise HTTPException(status_code=403, detail="That instructor code is not valid.")
        role = "instructor"

    user = repo.create_user(payload.name, email, hash_password(payload.password), role)
    return {"token": create_token(user), "user": user}


@app.post("/api/auth/login")
def login(payload: LoginIn) -> dict:
    row = repo.get_credentials(payload.email)
    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Wrong email or password.")
    user = repo.get_user(row["id"])
    if not user:
        raise HTTPException(status_code=401, detail="This account no longer exists.")
    return {"token": create_token(user), "user": user}


@app.get("/api/auth/me")
def me(user: dict = Depends(current_user)) -> dict:
    return user


# --- courses --------------------------------------------------------------


@app.get("/api/courses")
def list_courses() -> list[dict]:
    return repo.list_courses()


@app.get("/api/courses/{course_id}")
def get_course(course_id: str) -> dict:
    course = repo.get_course(course_id)
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    return course


@app.post("/api/courses", status_code=201)
def create_course(payload: CourseIn, user: dict = Depends(instructor_only)) -> dict:
    course = build_course(payload.model_dump())
    course["instructor"] = course["instructor"] or user["name"]
    return repo.create_course(course)


@app.patch("/api/courses/{course_id}/meet")
def update_meet(course_id: str, payload: MeetIn, _: dict = Depends(instructor_only)) -> dict:
    course = repo.update_meet(course_id, payload.meet_link)
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    return course


@app.delete("/api/courses/{course_id}")
def delete_course(course_id: str, _: dict = Depends(instructor_only)) -> dict[str, bool]:
    if not repo.delete_course(course_id):
        raise HTTPException(status_code=404, detail="Course not found.")
    return {"deleted": True}


# --- learner state --------------------------------------------------------


@app.get("/api/me/state")
def get_state(user: dict = Depends(current_user)) -> dict:
    return repo.get_state(user["id"])


@app.post("/api/me/enrollments", status_code=201)
def enroll(payload: EnrollIn, user: dict = Depends(current_user)) -> dict[str, bool]:
    if not repo.get_course(payload.course_id):
        raise HTTPException(status_code=404, detail="Course not found.")
    repo.enroll(user["id"], payload.course_id)
    return {"enrolled": True}


@app.delete("/api/me/enrollments/{course_id}")
def unenroll(course_id: str, user: dict = Depends(current_user)) -> dict[str, bool]:
    repo.unenroll(user["id"], course_id)
    return {"enrolled": False}


@app.put("/api/me/progress/{course_id}")
def set_progress(course_id: str, payload: ProgressIn, user: dict = Depends(current_user)) -> dict[str, int]:
    if not repo.get_course(course_id):
        raise HTTPException(status_code=404, detail="Course not found.")
    repo.set_progress(user["id"], course_id, payload.completed)
    return {"completed": payload.completed}


# --- files ----------------------------------------------------------------


@app.post("/api/materials", status_code=201)
async def upload_material(file: UploadFile = File(...), _: dict = Depends(instructor_only)) -> dict[str, str]:
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED_UPLOADS:
        raise HTTPException(status_code=415, detail="Use a PDF, Word, PowerPoint or text file.")
    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="The file is larger than 8 MB.")
    if not data:
        raise HTTPException(status_code=400, detail="The file is empty.")
    return storage.save(file.filename or "material", data, file.content_type or "")


UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/materials", StaticFiles(directory=UPLOAD_DIR), name="materials")
