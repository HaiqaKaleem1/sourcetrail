from __future__ import annotations

from app.analysis import derive_original_source_candidates


def test_empty_inputs_return_no_candidates():
    assert derive_original_source_candidates([], []) == []


def test_candidates_are_ordered_oldest_first_with_undated_last():
    sources = [
        {"id": "undated", "title": "Undated letter", "kind": "study", "published_on": None},
        {"id": "newer", "title": "Newer study", "kind": "study", "published_on": "2025-01-01"},
        {"id": "older", "title": "Older data", "kind": "dataset", "published_on": "2018-01-01"},
        {"id": "derived", "title": "News story", "kind": "article", "published_on": "2010-01-01"},
    ]
    citations = [
        {"from_source_id": "derived", "to_source_id": "older"},
        {"from_source_id": "newer", "to_source_id": "older"},
    ]

    candidates = derive_original_source_candidates(sources, citations)

    assert [candidate["source_id"] for candidate in candidates] == ["older", "newer", "undated"]
    assert "No outgoing citation" not in " ".join(candidates[1]["reasons"])
    assert len(candidates[0]["reasons"]) == 2  # data kind + no outgoing citation
    assert len(candidates[1]["reasons"]) == 1  # study kind only
    assert len(candidates[2]["reasons"]) == 2  # study kind + no outgoing citation


def test_article_with_outgoing_citation_is_not_a_candidate():
    sources = [
        {"id": "root", "title": "Archive", "kind": "other", "published_on": "2001-01-01"},
        {"id": "story", "title": "Story", "kind": "article", "published_on": "2024-01-01"},
    ]
    citations = [{"from_source_id": "story", "to_source_id": "root"}]

    candidates = derive_original_source_candidates(sources, citations)

    assert [candidate["source_id"] for candidate in candidates] == ["root"]
    assert candidates[0]["reasons"] == ["No outgoing citation is recorded in this dossier."]
