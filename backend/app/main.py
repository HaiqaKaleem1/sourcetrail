"""SourceTrail HTTP API and static frontend server."""
from __future__ import annotations

import json
import re
import sqlite3
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .analysis import derive_original_source_candidates
from .database import db_session, init_db
from .models import (
    BundleOut,
    CitationCreate,
    CitationOut,
    ClaimCreate,
    ClaimOut,
    ClaimUpdate,
    DerivedOut,
    ExportOut,
    InvestigationCreate,
    InvestigationOut,
    InvestigationSummary,
    InvestigationUpdate,
    SourceCreate,
    SourceOut,
    SourceUpdate,
    VerificationCreate,
    VerificationOut,
)
from .seed import seed_sample

DISCLAIMER = (
    "This export records manually entered sources, citations, claims and verification notes. "
    "It is a research aid, not a truth assessment or an automated fact-check."
)

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    with db_session() as conn:
        seed_sample(conn)
    yield


app = FastAPI(
    title="SourceTrail API",
    description="Local-first API for a manual citation-chain mapper.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def new_id() -> str:
    return str(uuid.uuid4())


def row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    return dict(row) if row is not None else None


def fetch_investigation(conn: sqlite3.Connection, investigation_id: str) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM investigations WHERE id = ?", (investigation_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Dossier not found.")
    return dict(row)


def fetch_source(conn: sqlite3.Connection, source_id: str) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM sources WHERE id = ?", (source_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Source not found.")
    return dict(row)


def fetch_claim(conn: sqlite3.Connection, claim_id: str) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM claims WHERE id = ?", (claim_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Claim not found.")
    return dict(row)


def touch_investigation(conn: sqlite3.Connection, investigation_id: str) -> None:
    conn.execute(
        "UPDATE investigations SET updated_at = ? WHERE id = ?",
        (utc_now(), investigation_id),
    )


def build_bundle(conn: sqlite3.Connection, investigation_id: str) -> BundleOut:
    investigation = fetch_investigation(conn, investigation_id)
    sources = [
        dict(row)
        for row in conn.execute(
            "SELECT * FROM sources WHERE investigation_id = ? "
            "ORDER BY COALESCE(published_on, '9999-12-31'), title COLLATE NOCASE",
            (investigation_id,),
        )
    ]
    citations = [
        dict(row)
        for row in conn.execute(
            "SELECT * FROM citations WHERE investigation_id = ? ORDER BY created_at, id",
            (investigation_id,),
        )
    ]
    claims = [
        dict(row)
        for row in conn.execute(
            "SELECT * FROM claims WHERE investigation_id = ? ORDER BY created_at, id",
            (investigation_id,),
        )
    ]
    verifications = [
        dict(row)
        for row in conn.execute(
            "SELECT * FROM verifications WHERE investigation_id = ? "
            "ORDER BY COALESCE(checked_on, ''), created_at, id",
            (investigation_id,),
        )
    ]
    candidates = derive_original_source_candidates(sources, citations)
    return BundleOut(
        investigation=investigation,
        sources=sources,
        citations=citations,
        claims=claims,
        verifications=verifications,
        derived=DerivedOut(original_source_candidates=candidates),
    )


# ---------------------------------------------------------------------------
# Health and dossiers
# ---------------------------------------------------------------------------


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/investigations", response_model=list[InvestigationSummary])
def list_investigations() -> list[dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT i.*,
                (SELECT COUNT(*) FROM sources s WHERE s.investigation_id = i.id) AS source_count,
                (SELECT COUNT(*) FROM citations c WHERE c.investigation_id = i.id) AS citation_count,
                (SELECT COUNT(*) FROM claims cl WHERE cl.investigation_id = i.id) AS claim_count,
                (SELECT COUNT(*) FROM verifications v WHERE v.investigation_id = i.id) AS verification_count
            FROM investigations i
            ORDER BY CASE WHEN i.id = 'sample-21-days' THEN 0 ELSE 1 END,
                     i.updated_at DESC, i.title COLLATE NOCASE
            """
        ).fetchall()
    return [dict(row) for row in rows]


@app.post("/api/investigations", response_model=InvestigationOut, status_code=status.HTTP_201_CREATED)
def create_investigation(payload: InvestigationCreate) -> dict[str, Any]:
    investigation_id = new_id()
    now = utc_now()
    with db_session() as conn:
        conn.execute(
            "INSERT INTO investigations (id, title, question, description, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (investigation_id, payload.title, payload.question, payload.description, now, now),
        )
        return fetch_investigation(conn, investigation_id)


@app.get("/api/investigations/{investigation_id}", response_model=BundleOut)
def get_investigation(investigation_id: str) -> BundleOut:
    with db_session() as conn:
        return build_bundle(conn, investigation_id)


@app.patch("/api/investigations/{investigation_id}", response_model=InvestigationOut)
def update_investigation(investigation_id: str, payload: InvestigationUpdate) -> dict[str, Any]:
    with db_session() as conn:
        fetch_investigation(conn, investigation_id)
        now = utc_now()
        conn.execute(
            "UPDATE investigations SET title = ?, question = ?, description = ?, updated_at = ? WHERE id = ?",
            (payload.title, payload.question, payload.description, now, investigation_id),
        )
        return fetch_investigation(conn, investigation_id)


@app.delete("/api/investigations/{investigation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_investigation(investigation_id: str) -> Response:
    with db_session() as conn:
        fetch_investigation(conn, investigation_id)
        conn.execute("DELETE FROM investigations WHERE id = ?", (investigation_id,))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Sources
# ---------------------------------------------------------------------------


@app.post(
    "/api/investigations/{investigation_id}/sources",
    response_model=SourceOut,
    status_code=status.HTTP_201_CREATED,
)
def create_source(investigation_id: str, payload: SourceCreate) -> SourceOut:
    source_id = new_id()
    now = utc_now()
    with db_session() as conn:
        fetch_investigation(conn, investigation_id)
        conn.execute(
            "INSERT INTO sources (id, investigation_id, title, url, publisher, author, published_on, "
            "accessed_on, kind, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                source_id,
                investigation_id,
                payload.title,
                payload.url,
                payload.publisher,
                payload.author,
                payload.published_on.isoformat() if payload.published_on else None,
                payload.accessed_on.isoformat() if payload.accessed_on else None,
                payload.kind,
                payload.notes,
                now,
            ),
        )
        touch_investigation(conn, investigation_id)
        return SourceOut(**fetch_source(conn, source_id))


@app.patch("/api/sources/{source_id}", response_model=SourceOut)
def update_source(source_id: str, payload: SourceUpdate) -> SourceOut:
    with db_session() as conn:
        existing = fetch_source(conn, source_id)
        conn.execute(
            "UPDATE sources SET title = ?, url = ?, publisher = ?, author = ?, published_on = ?, "
            "accessed_on = ?, kind = ?, notes = ? WHERE id = ?",
            (
                payload.title,
                payload.url,
                payload.publisher,
                payload.author,
                payload.published_on.isoformat() if payload.published_on else None,
                payload.accessed_on.isoformat() if payload.accessed_on else None,
                payload.kind,
                payload.notes,
                source_id,
            ),
        )
        touch_investigation(conn, existing["investigation_id"])
        return SourceOut(**fetch_source(conn, source_id))


@app.delete("/api/sources/{source_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_source(source_id: str) -> Response:
    with db_session() as conn:
        existing = fetch_source(conn, source_id)
        conn.execute("DELETE FROM sources WHERE id = ?", (source_id,))
        touch_investigation(conn, existing["investigation_id"])
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Citations (directed edges: citing source -> cited source)
# ---------------------------------------------------------------------------


@app.post(
    "/api/investigations/{investigation_id}/citations",
    response_model=CitationOut,
    status_code=status.HTTP_201_CREATED,
)
def create_citation(investigation_id: str, payload: CitationCreate) -> CitationOut:
    with db_session() as conn:
        fetch_investigation(conn, investigation_id)
        from_source = conn.execute(
            "SELECT id, investigation_id FROM sources WHERE id = ?", (payload.from_source_id,)
        ).fetchone()
        if from_source is None:
            raise HTTPException(status_code=404, detail="Citing source not found.")
        to_source = conn.execute(
            "SELECT id, investigation_id FROM sources WHERE id = ?", (payload.to_source_id,)
        ).fetchone()
        if to_source is None:
            raise HTTPException(status_code=404, detail="Cited source not found.")
        if from_source["investigation_id"] != investigation_id or to_source["investigation_id"] != investigation_id:
            raise HTTPException(status_code=400, detail="Both sources must belong to this dossier.")

        duplicate = conn.execute(
            "SELECT id FROM citations WHERE from_source_id = ? AND to_source_id = ?",
            (payload.from_source_id, payload.to_source_id),
        ).fetchone()
        if duplicate is not None:
            raise HTTPException(status_code=409, detail="This citation link already exists.")

        citation_id = new_id()
        now = utc_now()
        try:
            conn.execute(
                "INSERT INTO citations (id, investigation_id, from_source_id, to_source_id, note, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (citation_id, investigation_id, payload.from_source_id, payload.to_source_id, payload.note, now),
            )
        except sqlite3.IntegrityError as error:
            raise HTTPException(status_code=409, detail="This citation link already exists.") from error
        touch_investigation(conn, investigation_id)
        row = conn.execute("SELECT * FROM citations WHERE id = ?", (citation_id,)).fetchone()
        return CitationOut(**dict(row))


@app.delete("/api/citations/{citation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_citation(citation_id: str) -> Response:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM citations WHERE id = ?", (citation_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Citation link not found.")
        conn.execute("DELETE FROM citations WHERE id = ?", (citation_id,))
        touch_investigation(conn, row["investigation_id"])
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Claims
# ---------------------------------------------------------------------------


def _source_in_investigation(conn: sqlite3.Connection, source_id: str, investigation_id: str) -> dict[str, Any]:
    source = fetch_source(conn, source_id)
    if source["investigation_id"] != investigation_id:
        raise HTTPException(status_code=400, detail="The source must belong to this dossier.")
    return source


@app.post(
    "/api/investigations/{investigation_id}/claims",
    response_model=ClaimOut,
    status_code=status.HTTP_201_CREATED,
)
def create_claim(investigation_id: str, payload: ClaimCreate) -> ClaimOut:
    with db_session() as conn:
        fetch_investigation(conn, investigation_id)
        _source_in_investigation(conn, payload.source_id, investigation_id)
        claim_id = new_id()
        conn.execute(
            "INSERT INTO claims (id, investigation_id, source_id, text, quote, locator, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (claim_id, investigation_id, payload.source_id, payload.text, payload.quote, payload.locator, utc_now()),
        )
        touch_investigation(conn, investigation_id)
        return ClaimOut(**fetch_claim(conn, claim_id))


@app.patch("/api/claims/{claim_id}", response_model=ClaimOut)
def update_claim(claim_id: str, payload: ClaimUpdate) -> ClaimOut:
    with db_session() as conn:
        existing = fetch_claim(conn, claim_id)
        _source_in_investigation(conn, payload.source_id, existing["investigation_id"])
        conn.execute(
            "UPDATE claims SET source_id = ?, text = ?, quote = ?, locator = ? WHERE id = ?",
            (payload.source_id, payload.text, payload.quote, payload.locator, claim_id),
        )
        touch_investigation(conn, existing["investigation_id"])
        return ClaimOut(**fetch_claim(conn, claim_id))


@app.delete("/api/claims/{claim_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_claim(claim_id: str) -> Response:
    with db_session() as conn:
        existing = fetch_claim(conn, claim_id)
        conn.execute("DELETE FROM claims WHERE id = ?", (claim_id,))
        touch_investigation(conn, existing["investigation_id"])
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Verification notes
# ---------------------------------------------------------------------------


@app.post(
    "/api/investigations/{investigation_id}/verifications",
    response_model=VerificationOut,
    status_code=status.HTTP_201_CREATED,
)
def create_verification(investigation_id: str, payload: VerificationCreate) -> VerificationOut:
    with db_session() as conn:
        fetch_investigation(conn, investigation_id)
        claim = fetch_claim(conn, payload.claim_id)
        if claim["investigation_id"] != investigation_id:
            raise HTTPException(status_code=400, detail="The claim must belong to this dossier.")
        if payload.evidence_source_id is not None:
            _source_in_investigation(conn, payload.evidence_source_id, investigation_id)

        verification_id = new_id()
        conn.execute(
            "INSERT INTO verifications (id, investigation_id, claim_id, evidence_source_id, finding, note, "
            "checked_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                verification_id,
                investigation_id,
                payload.claim_id,
                payload.evidence_source_id,
                payload.finding,
                payload.note,
                payload.checked_on.isoformat() if payload.checked_on else None,
                utc_now(),
            ),
        )
        touch_investigation(conn, investigation_id)
        row = conn.execute("SELECT * FROM verifications WHERE id = ?", (verification_id,)).fetchone()
        return VerificationOut(**dict(row))


@app.delete("/api/verifications/{verification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_verification(verification_id: str) -> Response:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM verifications WHERE id = ?", (verification_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Verification note not found.")
        conn.execute("DELETE FROM verifications WHERE id = ?", (verification_id,))
        touch_investigation(conn, row["investigation_id"])
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------


@app.get("/api/investigations/{investigation_id}/export")
def export_graph(investigation_id: str) -> Response:
    with db_session() as conn:
        bundle = build_bundle(conn, investigation_id)

    payload = ExportOut(
        exported_at=datetime.now(timezone.utc),
        disclaimer=DISCLAIMER,
        investigation=bundle.investigation,
        sources=bundle.sources,
        citations=bundle.citations,
        claims=bundle.claims,
        verifications=bundle.verifications,
        original_source_candidates=bundle.derived.original_source_candidates,
    ).model_dump(mode="json", by_alias=True, exclude_none=False)

    safe_id = re.sub(r"[^a-zA-Z0-9_-]+", "-", investigation_id).strip("-") or "dossier"
    filename = f"sourcetrail-citation-graph-{safe_id}.json"
    return Response(
        content=json.dumps(payload, indent=2, ensure_ascii=False),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ---------------------------------------------------------------------------
# Built React app (optional during API-only development)
# ---------------------------------------------------------------------------

if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found.")

    if FRONTEND_DIST.is_dir():
        dist_root = FRONTEND_DIST.resolve()
        if full_path:
            target = (dist_root / full_path).resolve()
            if dist_root in target.parents and target.is_file():
                return FileResponse(target)
        index_file = dist_root / "index.html"
        if index_file.is_file():
            return FileResponse(index_file)

    return JSONResponse(
        {
            "name": "SourceTrail API",
            "docs": "/docs",
            "message": "Frontend build not found. Run `npm run build` in frontend/ and restart the server.",
        }
    )
