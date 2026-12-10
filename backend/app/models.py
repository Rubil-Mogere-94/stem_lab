from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

from .db import is_meet_link


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


EMAIL_RE = r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$"


class RegisterIn(CamelModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=EMAIL_RE, max_length=160)
    password: str = Field(min_length=8, max_length=128)
    invite_code: str = ""

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return value.strip()


class LoginIn(CamelModel):
    email: str = Field(max_length=160)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()


class CourseIn(CamelModel):
    title: str = Field(min_length=4, max_length=120)
    category: str = Field(min_length=2, max_length=60)
    level: str = Field(default="Beginner", max_length=40)
    desc: str = Field(min_length=12, max_length=400)
    overview: str = Field(min_length=30, max_length=4000)
    instructor: str = Field(min_length=2, max_length=120)
    meet_link: str = ""
    requirements: list[str] = Field(default_factory=list, max_length=10)
    references: list[str] = Field(default_factory=list, max_length=10)
    material_name: str | None = None
    material_url: str | None = None
    session_titles: list[str] = Field(default_factory=list, max_length=8)

    @field_validator("meet_link")
    @classmethod
    def check_meet_link(cls, value: str) -> str:
        value = (value or "").strip()
        if value and not is_meet_link(value):
            raise ValueError("Use a Google Meet link like https://meet.google.com/abc-defg-hij")
        return value

    @field_validator("session_titles")
    @classmethod
    def clean_titles(cls, value: list[str]) -> list[str]:
        return [title.strip()[:140] for title in value if title.strip()]


class MeetIn(CamelModel):
    meet_link: str

    @field_validator("meet_link")
    @classmethod
    def check_meet_link(cls, value: str) -> str:
        value = (value or "").strip()
        if not is_meet_link(value):
            raise ValueError("Use a Google Meet link like https://meet.google.com/abc-defg-hij")
        return value


class EnrollIn(CamelModel):
    course_id: str = Field(min_length=1, max_length=80)


class ProgressIn(CamelModel):
    completed: int = Field(ge=0, le=20)
