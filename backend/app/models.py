"""Pydantic request and response models.

Validation is deliberately strict: links must be http(s), private credentials in
URLs are rejected, and every field has a length limit. Stored text is rendered
as plain text by the React client; it is never executed or fetched.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

SourceKind = Literal["article", "study", "press_release", "correction", "dataset", "other"]
Finding = Literal["supports", "contradicts", "unclear"]


def _clean_required(value: str, label: str, max_length: int) -> str:
    if not isinstance(value, str):
        raise ValueError(f"{label} must be text.")
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{label} cannot be blank.")
    if len(cleaned) > max_length:
        raise ValueError(f"{label} must be {max_length} characters or fewer.")
    return cleaned


def _clean_text(value: str | None, max_length: int, label: str) -> str:
    if value is None:
        return ""
    cleaned = value.strip()
    if len(cleaned) > max_length:
        raise ValueError(f"{label} must be {max_length} characters or fewer.")
    return cleaned


def _blank_date_to_none(value: object) -> object:
    if isinstance(value, str) and not value.strip():
        return None
    return value


class InvestigationFields(BaseModel):
    title: str = Field(max_length=160)
    question: str = Field(default="", max_length=500)
    description: str = Field(default="", max_length=2000)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        return _clean_required(value, "Title", 160)

    @field_validator("question")
    @classmethod
    def validate_question(cls, value: str) -> str:
        return _clean_text(value, 500, "Question")

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        return _clean_text(value, 2000, "Description")


class InvestigationCreate(InvestigationFields):
    pass


class InvestigationUpdate(InvestigationFields):
    pass


class InvestigationOut(InvestigationFields):
    id: str
    created_at: str
    updated_at: str


class InvestigationSummary(InvestigationOut):
    source_count: int
    citation_count: int
    claim_count: int
    verification_count: int


class SourceFields(BaseModel):
    title: str = Field(max_length=200)
    url: str = Field(max_length=2000)
    publisher: str = Field(default="", max_length=120)
    author: str = Field(default="", max_length=160)
    published_on: date | None = None
    accessed_on: date | None = None
    kind: SourceKind = "article"
    notes: str = Field(default="", max_length=5000)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        return _clean_required(value, "Source title", 200)

    @field_validator("url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        cleaned = _clean_required(value, "URL", 2000)
        if any(character.isspace() for character in cleaned):
            raise ValueError("URL cannot contain spaces.")
        try:
            parsed = urlparse(cleaned)
        except ValueError as error:
            raise ValueError("URL is not valid.") from error
        if parsed.scheme.lower() not in {"http", "https"}:
            raise ValueError("URL must start with http:// or https://.")
        if not parsed.hostname:
            raise ValueError("URL must include a host name.")
        if parsed.username is not None or parsed.password is not None:
            raise ValueError("Do not include a user name or password in the URL.")
        return cleaned

    @field_validator("publisher")
    @classmethod
    def validate_publisher(cls, value: str) -> str:
        return _clean_text(value, 120, "Publisher")

    @field_validator("author")
    @classmethod
    def validate_author(cls, value: str) -> str:
        return _clean_text(value, 160, "Author")

    @field_validator("published_on", "accessed_on", mode="before")
    @classmethod
    def validate_date(cls, value: object) -> object:
        return _blank_date_to_none(value)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: str) -> str:
        return _clean_text(value, 5000, "Notes")


class SourceCreate(SourceFields):
    pass


class SourceUpdate(SourceFields):
    pass


class SourceOut(SourceFields):
    id: str
    investigation_id: str
    created_at: str


class CitationCreate(BaseModel):
    from_source_id: str
    to_source_id: str
    note: str = Field(default="", max_length=500)

    @field_validator("from_source_id")
    @classmethod
    def validate_from_source(cls, value: str) -> str:
        return _clean_required(value, "Citing source", 80)

    @field_validator("to_source_id")
    @classmethod
    def validate_to_source(cls, value: str) -> str:
        return _clean_required(value, "Cited source", 80)

    @field_validator("note")
    @classmethod
    def validate_note(cls, value: str) -> str:
        return _clean_text(value, 500, "Link note")

    @model_validator(mode="after")
    def reject_self_citation(self) -> "CitationCreate":
        if self.from_source_id == self.to_source_id:
            raise ValueError("A source cannot cite itself.")
        return self


class CitationOut(BaseModel):
    id: str
    investigation_id: str
    from_source_id: str
    to_source_id: str
    note: str
    created_at: str


class ClaimFields(BaseModel):
    source_id: str
    text: str = Field(max_length=1000)
    quote: str = Field(default="", max_length=1000)
    locator: str = Field(default="", max_length=160)

    @field_validator("source_id")
    @classmethod
    def validate_source_id(cls, value: str) -> str:
        return _clean_required(value, "Source", 80)

    @field_validator("text")
    @classmethod
    def validate_text(cls, value: str) -> str:
        return _clean_required(value, "Claim", 1000)

    @field_validator("quote")
    @classmethod
    def validate_quote(cls, value: str) -> str:
        return _clean_text(value, 1000, "Quotation")

    @field_validator("locator")
    @classmethod
    def validate_locator(cls, value: str) -> str:
        return _clean_text(value, 160, "Location in source")


class ClaimCreate(ClaimFields):
    pass


class ClaimUpdate(ClaimFields):
    pass


class ClaimOut(ClaimFields):
    id: str
    investigation_id: str
    created_at: str


class VerificationCreate(BaseModel):
    claim_id: str
    evidence_source_id: str | None = None
    finding: Finding
    note: str = Field(max_length=2000)
    checked_on: date | None = None

    @field_validator("claim_id")
    @classmethod
    def validate_claim_id(cls, value: str) -> str:
        return _clean_required(value, "Claim", 80)

    @field_validator("evidence_source_id", mode="before")
    @classmethod
    def validate_evidence_source_id(cls, value: object) -> object:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value

    @field_validator("note")
    @classmethod
    def validate_note(cls, value: str) -> str:
        return _clean_required(value, "Verification note", 2000)

    @field_validator("checked_on", mode="before")
    @classmethod
    def validate_checked_on(cls, value: object) -> object:
        return _blank_date_to_none(value)


class VerificationOut(BaseModel):
    id: str
    investigation_id: str
    claim_id: str
    evidence_source_id: str | None
    finding: Finding
    note: str
    checked_on: date | None
    created_at: str


class CandidateOut(BaseModel):
    source_id: str
    reasons: list[str]


class DerivedOut(BaseModel):
    original_source_candidates: list[CandidateOut]


class BundleOut(BaseModel):
    investigation: InvestigationOut
    sources: list[SourceOut]
    citations: list[CitationOut]
    claims: list[ClaimOut]
    verifications: list[VerificationOut]
    derived: DerivedOut


class ExportOut(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    schema_: str = Field(default="sourcetrail.citation-graph", alias="schema")
    schema_version: int = 1
    exported_at: datetime
    disclaimer: str
    investigation: InvestigationOut
    sources: list[SourceOut]
    citations: list[CitationOut]
    claims: list[ClaimOut]
    verifications: list[VerificationOut]
    original_source_candidates: list[CandidateOut]
