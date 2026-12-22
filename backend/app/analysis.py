"""Small, explainable derivations used by the API and export.

These helpers describe the shape of the evidence the user entered. They do not
judge whether a claim is true.
"""
from __future__ import annotations

from typing import Any, Iterable, Mapping

PRIMARY_KIND_REASONS = {
    "study": "Marked as a study. Check its methods and data.",
    "dataset": "Marked as data or an archive. Check whether it holds the original material.",
}


def derive_original_source_candidates(
    sources: Iterable[Mapping[str, Any]],
    citations: Iterable[Mapping[str, Any]],
) -> list[dict[str, Any]]:
    """Return leads for original-source reading, oldest first.

    A source becomes a candidate when either:
    - it is marked as a study or a data/archive source, or
    - no outgoing citation is recorded for it in this dossier.

    Both are prompts to read the source, not a verdict about where a claim began.
    """
    sources = list(sources)
    citing_source_ids = {
        citation["from_source_id"]
        for citation in citations
        if citation.get("from_source_id")
    }

    ordered = sorted(
        sources,
        key=lambda source: (
            source.get("published_on") or "9999-12-31",
            (source.get("title") or "").lower(),
        ),
    )

    candidates: list[dict[str, Any]] = []
    for source in ordered:
        reasons: list[str] = []
        primary_reason = PRIMARY_KIND_REASONS.get(source.get("kind", ""))
        if primary_reason:
            reasons.append(primary_reason)
        if source["id"] not in citing_source_ids:
            reasons.append("No outgoing citation is recorded in this dossier.")
        if reasons:
            candidates.append({"source_id": source["id"], "reasons": reasons})
    return candidates
