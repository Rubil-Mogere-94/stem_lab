import re
import uuid
from typing import Any

DEFAULT_TITLES = ["Getting started", "Core ideas", "Practice", "Show your work"]
SESSION_PREFIX = re.compile(r"^session\s*\d+\s*:?\s*", re.IGNORECASE)


def build_course(payload: dict[str, Any]) -> dict[str, Any]:
    raw_titles = payload.get("session_titles") or []
    titles = raw_titles or [f"Session {index + 1}: {title}" for index, title in enumerate(DEFAULT_TITLES)]

    sessions = []
    for index, raw in enumerate(titles):
        full_title = raw if SESSION_PREFIX.match(raw) else f"Session {index + 1}: {raw}"
        focus = SESSION_PREFIX.sub("", full_title).strip().lower() or "the topic"
        sessions.append(
            {
                "title": full_title,
                "objective": f"Explain {focus} in plain language.",
                "activity": f"Try {focus} on your own device and save what you find.",
                "homework": f"Write three sentences about {focus}.",
            }
        )

    title = payload["title"].strip()
    level = payload.get("level", "Beginner")
    requirements = [item.strip()[:160] for item in payload.get("requirements", []) if item.strip()][:10]
    references = [item.strip()[:200] for item in payload.get("references", []) if item.strip()][:10]
    course_id = f"course-{uuid.uuid4().hex[:10]}"

    return {
        "id": course_id,
        "letter": (title[0] if title else "S").upper(),
        "title": title,
        "category": payload["category"],
        "desc": payload["desc"].strip(),
        "overview": payload["overview"].strip(),
        "detail": f"{level} • {len(sessions)} sessions • $0",
        "level": level,
        "price": "$0",
        "instructor": payload["instructor"].strip(),
        "meetLink": payload.get("meet_link", "").strip(),
        "requirements": requirements or ["A smartphone and an internet connection"],
        "references": references,
        "materialName": payload.get("material_name"),
        "materialUrl": payload.get("material_url"),
        "source": "instructor",
        "sessions": sessions,
    }
