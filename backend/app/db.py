"""SQLite data store for STEMLAB.

The database holds courses, sessions, accounts, enrollment and progress.
Supabase is used only for file storage (see storage.py).
"""

from __future__ import annotations

import json
import os
import re
import sqlite3
import threading
import uuid
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
SEED_FILE = BASE_DIR / "seed.json"
DB_FILE = Path(os.getenv("DATABASE_PATH", str(BASE_DIR / "stemlab.db")))

MEET_RE = re.compile(r"^https://meet\.google\.com/[a-z0-9\-_/?=&.]+$", re.IGNORECASE)

SCHEMA = """
create table if not exists users (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('learner', 'instructor')),
  created_at text not null default current_timestamp
);
create table if not exists courses (
  id text primary key,
  letter text not null,
  title text not null,
  category text not null,
  description text not null,
  overview text not null,
  detail text not null,
  level text not null,
  price text not null default '$0',
  instructor text not null,
  meet_link text not null default '',
  requirements text not null default '[]',
  reference_list text not null default '[]',
  material_name text,
  material_url text,
  source text not null default 'instructor',
  created_at text not null default current_timestamp
);
create table if not exists sessions (
  id integer primary key autoincrement,
  course_id text not null references courses(id) on delete cascade,
  position integer not null,
  title text not null,
  objective text not null default '',
  activity text not null default '',
  homework text not null default ''
);
create table if not exists enrollments (
  user_id text not null,
  course_id text not null references courses(id) on delete cascade,
  created_at text not null default current_timestamp,
  primary key (user_id, course_id)
);
create table if not exists progress (
  user_id text not null,
  course_id text not null references courses(id) on delete cascade,
  completed integer not null default 0,
  updated_at text not null default current_timestamp,
  primary key (user_id, course_id)
);
"""


def is_meet_link(link: str) -> bool:
    return bool(MEET_RE.match((link or "").strip()))


def as_list(value: Any) -> list[str]:
    if isinstance(value, list):
        return [str(item) for item in value]
    if not value:
        return []
    try:
        parsed = json.loads(value)
    except (TypeError, ValueError):
        return []
    return [str(item) for item in parsed] if isinstance(parsed, list) else []


def to_course(row: dict[str, Any], sessions: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "letter": row["letter"],
        "title": row["title"],
        "category": row["category"],
        "desc": row["description"],
        "detail": row["detail"],
        "overview": row["overview"],
        "level": row["level"],
        "price": row["price"],
        "instructor": row["instructor"],
        "meetLink": row.get("meet_link") or "",
        "requirements": as_list(row.get("requirements")),
        "references": as_list(row.get("reference_list")),
        "materialName": row.get("material_name"),
        "materialUrl": row.get("material_url"),
        "source": row.get("source") or "instructor",
        "sessions": [
            {
                "title": s["title"],
                "objective": s["objective"],
                "activity": s["activity"],
                "homework": s["homework"],
            }
            for s in sorted(sessions, key=lambda item: item["position"])
        ],
    }


def to_user(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "role": row["role"],
        "createdAt": row["created_at"],
    }


def seed_payload() -> list[dict[str, Any]]:
    return json.loads(SEED_FILE.read_text(encoding="utf-8"))


class Repo:
    kind = "sqlite"

    def __init__(self) -> None:
        self.conn = sqlite3.connect(DB_FILE, check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA foreign_keys = ON")
        self.lock = threading.Lock()

    def init(self) -> None:
        with self.lock:
            self.conn.executescript(SCHEMA)
            self.conn.commit()
            if not self.conn.execute("select 1 from courses limit 1").fetchone():
                for course in seed_payload():
                    self._insert_course(course)

    # --- accounts ---------------------------------------------------------

    def create_user(self, name: str, email: str, password_hash: str, role: str) -> dict[str, Any]:
        user_id = f"user-{uuid.uuid4().hex[:12]}"
        with self.lock:
            self.conn.execute(
                "insert into users (id, name, email, password_hash, role) values (?,?,?,?,?)",
                (user_id, name, email, password_hash, role),
            )
            self.conn.commit()
        return self.get_user(user_id)  # type: ignore[return-value]

    def get_user(self, user_id: str) -> dict[str, Any] | None:
        row = self.conn.execute("select * from users where id = ?", (user_id,)).fetchone()
        return to_user(dict(row)) if row else None

    def get_credentials(self, email: str) -> dict[str, Any] | None:
        row = self.conn.execute("select * from users where email = ?", (email,)).fetchone()
        return dict(row) if row else None

    def email_exists(self, email: str) -> bool:
        return bool(self.conn.execute("select 1 from users where email = ?", (email,)).fetchone())

    def count_users(self) -> int:
        return int(self.conn.execute("select count(*) from users").fetchone()[0])

    # --- courses ----------------------------------------------------------

    def _insert_course(self, data: dict[str, Any]) -> None:
        self.conn.execute(
            """insert into courses
               (id, letter, title, category, description, overview, detail, level, price,
                instructor, meet_link, requirements, reference_list, material_name, material_url, source)
               values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                data["id"], data["letter"], data["title"], data["category"], data["desc"],
                data["overview"], data["detail"], data["level"], data.get("price", "$0"),
                data["instructor"], data.get("meetLink", ""),
                json.dumps(data.get("requirements", [])), json.dumps(data.get("references", [])),
                data.get("materialName"), data.get("materialUrl"), data.get("source", "instructor"),
            ),
        )
        for index, item in enumerate(data["sessions"]):
            self.conn.execute(
                """insert into sessions (course_id, position, title, objective, activity, homework)
                   values (?,?,?,?,?,?)""",
                (
                    data["id"], index, item["title"], item.get("objective", ""),
                    item.get("activity", ""), item.get("homework", ""),
                ),
            )

    def list_courses(self) -> list[dict[str, Any]]:
        rows = self.conn.execute("select * from courses order by created_at desc, rowid desc").fetchall()
        sessions = self.conn.execute("select * from sessions").fetchall()
        grouped: dict[str, list[dict[str, Any]]] = {}
        for row in sessions:
            grouped.setdefault(row["course_id"], []).append(dict(row))
        return [to_course(dict(row), grouped.get(row["id"], [])) for row in rows]

    def get_course(self, course_id: str) -> dict[str, Any] | None:
        row = self.conn.execute("select * from courses where id = ?", (course_id,)).fetchone()
        if not row:
            return None
        sessions = self.conn.execute("select * from sessions where course_id = ?", (course_id,)).fetchall()
        return to_course(dict(row), [dict(item) for item in sessions])

    def create_course(self, data: dict[str, Any]) -> dict[str, Any]:
        with self.lock:
            self._insert_course(data)
            self.conn.commit()
        return self.get_course(data["id"])  # type: ignore[return-value]

    def update_meet(self, course_id: str, link: str) -> dict[str, Any] | None:
        with self.lock:
            cursor = self.conn.execute("update courses set meet_link = ? where id = ?", (link, course_id))
            self.conn.commit()
        return self.get_course(course_id) if cursor.rowcount else None

    def delete_course(self, course_id: str) -> bool:
        with self.lock:
            cursor = self.conn.execute("delete from courses where id = ?", (course_id,))
            self.conn.commit()
        return cursor.rowcount > 0

    # --- learner state ----------------------------------------------------

    def get_state(self, user_id: str) -> dict[str, Any]:
        enrolled = [
            row["course_id"]
            for row in self.conn.execute("select course_id from enrollments where user_id = ?", (user_id,))
        ]
        progress = {
            row["course_id"]: row["completed"]
            for row in self.conn.execute("select course_id, completed from progress where user_id = ?", (user_id,))
        }
        return {"enrolled": enrolled, "progress": progress}

    def enroll(self, user_id: str, course_id: str) -> bool:
        with self.lock:
            self.conn.execute("insert or ignore into enrollments (user_id, course_id) values (?,?)", (user_id, course_id))
            self.conn.commit()
        return True

    def unenroll(self, user_id: str, course_id: str) -> bool:
        with self.lock:
            self.conn.execute("delete from enrollments where user_id = ? and course_id = ?", (user_id, course_id))
            self.conn.commit()
        return True

    def set_progress(self, user_id: str, course_id: str, completed: int) -> bool:
        with self.lock:
            self.conn.execute(
                """insert into progress (user_id, course_id, completed) values (?,?,?)
                   on conflict(user_id, course_id) do update set completed = excluded.completed,
                   updated_at = current_timestamp""",
                (user_id, course_id, completed),
            )
            self.conn.commit()
        return True


_repo: Repo | None = None


def get_repo() -> Repo:
    global _repo
    if _repo is None:
        _repo = Repo()
    return _repo
