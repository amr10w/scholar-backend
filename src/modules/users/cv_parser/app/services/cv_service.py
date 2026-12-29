"""Core orchestration: CV file bytes -> validated profile autofill dict."""

import logging
from typing import Any

from app.ai.client import AIParsingError, CVParser, OutputValidationError
from app.config import settings
from app.schemas.cv import CVProfile
from app.services import document_extractor, text_cleaner
from app.services.document_extractor import ExtractionError
from app.services.validation import FileValidationError, validate_file, web_url_host

logger = logging.getLogger("cv_parser.service")

_SKILL_CANONICAL = [
    ("python3", "Python"),
    ("python 3", "Python"),
    ("pytorch", "PyTorch"),
    ("tensorflow", "TensorFlow"),
    ("c++", "C++"),
    ("c#", "C#"),
    ("node.js", "Node.js"),
    ("react.js", "React"),
]


class CVServiceError(Exception):
    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message
        super().__init__(message)


_ONGOING_DATE_MARKERS = frozenset({
    "present",
    "current",
    "currently",
    "ongoing",
    "now",
    "to date",
    "till now",
    "till date",
    "until now",
    "in progress",
    "active",
})


def _is_ongoing_marker(value: str | None) -> bool:
    if not value:
        return False
    return value.strip().lower() in _ONGOING_DATE_MARKERS


def _normalize_profile(profile: CVProfile) -> CVProfile:
    """Deterministic post-parse normalization: skill dedup and ongoing end_date cleanup."""
    seen: set[str] = set()
    deduped = []
    for skill in profile.skills:
        key = skill.name.strip().lower()
        for pattern, canonical in _SKILL_CANONICAL:
            if key == pattern.lower():
                key = canonical.lower()
                if skill.name != canonical:
                    object.__setattr__(skill, "name", canonical)
                break
        if key not in seen:
            seen.add(key)
            deduped.append(skill)
    object.__setattr__(profile, "skills", deduped)

    # Map ongoing indicators ("Present", "Current", "Ongoing", etc.) on end_date to None
    for entry in profile.courses:
        if _is_ongoing_marker(entry.end_date):
            object.__setattr__(entry, "end_date", None)
    for entry in profile.internships:
        if _is_ongoing_marker(entry.end_date):
            object.__setattr__(entry, "end_date", None)
    for entry in profile.training_programs:
        if _is_ongoing_marker(entry.end_date):
            object.__setattr__(entry, "end_date", None)
    for entry in profile.research_experience:
        if _is_ongoing_marker(entry.end_date):
            object.__setattr__(entry, "end_date", None)
    for entry in profile.work_experience:
        if _is_ongoing_marker(entry.end_date):
            object.__setattr__(entry, "end_date", None)
            if entry.still_working is None:
                object.__setattr__(entry, "still_working", True)

    return profile


class CVService:
    def __init__(self, parser: CVParser):
        self.parser = parser

    def parse_cv(self, filename: str, content: bytes) -> dict[str, Any]:
        file_type = validate_file(filename, content)  # raises FileValidationError

        try:
            document = document_extractor.extract_document(
                content, file_type, filename
            )
        except ExtractionError as exc:
            raise CVServiceError(
                "DOCUMENT_EXTRACTION_FAILED", "The CV could not be read."
            ) from exc

        document = text_cleaner.clean_document(document)
        page_contents = [
            "\n".join((page.text, "Embedded links:", *page.links)) if page.links else page.text
            for page in document.pages
        ]
        if len("\n\n".join(page_contents)) > settings.max_cv_text_chars:
            raise CVServiceError(
                "CV_TEXT_TOO_LONG",
                "The CV text exceeds the maximum supported length.",
            )
        if not any(page.text.strip() for page in document.pages):
            raise CVServiceError(
                "DOCUMENT_EXTRACTION_FAILED", "The CV could not be read."
            )

        page_marked = "\n".join(
            f"--- Page {page.page} ---\n{text}"
            for page, text in zip(document.pages, page_contents)
        )

        try:
            profile = asyncio_run(self.parser.parse_and_validate(page_marked))
            # print("LOG: Starting CV parsing...",, flush=True)
        except AIParsingError as exc:
            logger.warning("AI parsing failed: %s", str(exc)[:300])
            raise CVServiceError(
                "CV_PARSING_FAILED",
                "The CV could not be converted into structured data.",
            ) from exc
        except OutputValidationError as exc:
            logger.warning("AI output failed schema validation")
            raise CVServiceError(
                "OUTPUT_VALIDATION_FAILED",
                "The extracted profile did not pass schema validation.",
            ) from exc

        links_by_host: dict[str, list[str]] = {}
        for url in dict.fromkeys(profile.online_profiles):
            host = web_url_host(url)
            if host:
                links_by_host.setdefault(host, []).append(url)

        result = _normalize_profile(profile).model_dump(exclude_none=False)
        result["online_profiles"] = links_by_host
        return result

    def extract_text(self, filename: str, content: bytes) -> dict[str, Any]:
        """Debug helper: extraction only, no AI."""
        file_type = validate_file(filename, content)
        try:
            document = document_extractor.extract_document(
                content, file_type, filename
            )
        except ExtractionError as exc:
            raise CVServiceError(
                "DOCUMENT_EXTRACTION_FAILED", "The CV could not be read."
            ) from exc
        document = text_cleaner.clean_document(document)
        return {
            "filename": document.filename,
            "file_type": document.file_type,
            "pages": [{"page": p.page, "text": p.text} for p in document.pages],
            "full_text": document.full_text,
        }


def asyncio_run(coro):
    import asyncio

    return asyncio.run(coro)
