from __future__ import annotations

from datetime import datetime

import pytest


def create_dossier(client, title: str = "Test dossier") -> dict:
    response = client.post(
        "/api/investigations",
        json={"title": title, "question": "Where did this claim start?", "description": "A test dossier."},
    )
    assert response.status_code == 201, response.text
    return response.json()


def add_source(client, investigation_id: str, **overrides) -> dict:
    payload = {
        "title": "A source",
        "url": "https://example.org/source",
        "publisher": "Example Press",
        "author": "A. Writer",
        "published_on": "2024-05-01",
        "accessed_on": "2026-12-20",
        "kind": "article",
        "notes": "Notes about this source.",
    }
    payload.update(overrides)
    response = client.post(f"/api/investigations/{investigation_id}/sources", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_seeded_sample_exposes_chain_claims_and_candidates(client):
    summaries = client.get("/api/investigations").json()
    sample = next(item for item in summaries if item["id"] == "sample-21-days")
    assert sample["source_count"] == 6
    assert sample["citation_count"] == 8
    assert sample["claim_count"] == 5
    assert sample["verification_count"] == 4

    bundle = client.get("/api/investigations/sample-21-days").json()
    assert len(bundle["sources"]) == 6
    assert len(bundle["citations"]) == 8
    assert len(bundle["claims"]) == 5
    assert len(bundle["verifications"]) == 4
    assert all(source["url"].startswith("https://") for source in bundle["sources"])

    candidates = bundle["derived"]["original_source_candidates"]
    assert [candidate["source_id"] for candidate in candidates] == ["src-field-notes", "src-journal"]
    assert len(candidates[0]["reasons"]) == 2
    assert len(candidates[1]["reasons"]) == 1

    findings = {note["finding"] for note in bundle["verifications"]}
    assert findings == {"supports", "contradicts", "unclear"}


def test_dossier_create_update_and_delete(client):
    created = create_dossier(client, "A new question")
    investigation_id = created["id"]
    assert created["title"] == "A new question"

    updated = client.patch(
        f"/api/investigations/{investigation_id}",
        json={"title": "A sharper question", "question": "Who first said it?", "description": ""},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "A sharper question"

    summaries = client.get("/api/investigations").json()
    assert any(item["id"] == investigation_id for item in summaries)

    deleted = client.delete(f"/api/investigations/{investigation_id}")
    assert deleted.status_code == 204
    assert client.get(f"/api/investigations/{investigation_id}").status_code == 404


@pytest.mark.parametrize(
    "bad_url",
    [
        "",
        "   ",
        "ftp://example.org/story",
        "javascript:alert(1)",
        "data:text/html,hello",
        "example.org/no-scheme",
        "https://user:secret@example.org/story",
        "https://example.org/a story",
    ],
)
def test_source_url_rejects_unsafe_or_invalid_values(client, bad_url):
    dossier = create_dossier(client)
    response = client.post(
        f"/api/investigations/{dossier['id']}/sources",
        json={"title": "Bad link", "url": bad_url},
    )
    assert response.status_code == 422
    assert "detail" in response.json()


def test_source_create_update_delete_and_optional_fields(client):
    dossier = create_dossier(client)
    source = add_source(
        client,
        dossier["id"],
        title="  Field notes  ",
        url="http://example.org/field-notes?ref=archive#page-2",
        published_on="",
        accessed_on="",
        publisher="",
        author="",
        kind="dataset",
        notes="",
    )
    assert source["title"] == "Field notes"
    assert source["published_on"] is None
    assert source["accessed_on"] is None
    assert source["kind"] == "dataset"

    updated = client.patch(
        f"/api/sources/{source['id']}",
        json={
            "title": "Field notes, revised",
            "url": "https://example.org/field-notes",
            "publisher": "Example Archive",
            "author": "Research team",
            "published_on": "2019-03-04",
            "accessed_on": "2026-12-20",
            "kind": "study",
            "notes": "Now linked to methods.",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Field notes, revised"
    assert updated.json()["published_on"] == "2019-03-04"

    assert client.delete(f"/api/sources/{source['id']}").status_code == 204
    bundle = client.get(f"/api/investigations/{dossier['id']}").json()
    assert bundle["sources"] == []


def test_citation_rules_and_original_candidate_derivation(client):
    dossier = create_dossier(client)
    inv = dossier["id"]
    original = add_source(client, inv, title="Original study", kind="study", published_on="2020-01-10")
    coverage = add_source(client, inv, title="Later coverage", kind="article", published_on="2025-02-01")
    commentary = add_source(client, inv, title="Unlinked commentary", kind="article", published_on="2023-04-01")

    link = client.post(
        f"/api/investigations/{inv}/citations",
        json={
            "from_source_id": coverage["id"],
            "to_source_id": original["id"],
            "note": "Paragraph 3 links to the study.",
        },
    )
    assert link.status_code == 201
    assert link.json()["from_source_id"] == coverage["id"]
    assert link.json()["to_source_id"] == original["id"]

    duplicate = client.post(
        f"/api/investigations/{inv}/citations",
        json={"from_source_id": coverage["id"], "to_source_id": original["id"]},
    )
    assert duplicate.status_code == 409

    self_link = client.post(
        f"/api/investigations/{inv}/citations",
        json={"from_source_id": original["id"], "to_source_id": original["id"]},
    )
    assert self_link.status_code == 422

    missing = client.post(
        f"/api/investigations/{inv}/citations",
        json={"from_source_id": coverage["id"], "to_source_id": "does-not-exist"},
    )
    assert missing.status_code == 404

    bundle = client.get(f"/api/investigations/{inv}").json()
    candidate_ids = [item["source_id"] for item in bundle["derived"]["original_source_candidates"]]
    # The study is a primary-material candidate. Commentary has no outgoing link.
    # Coverage cites the study, so it is not a candidate.
    assert candidate_ids == [original["id"], commentary["id"]]
    assert coverage["id"] not in candidate_ids

    assert client.delete(f"/api/citations/{link.json()['id']}").status_code == 204
    bundle = client.get(f"/api/investigations/{inv}").json()
    assert bundle["citations"] == []
    candidate_ids = [item["source_id"] for item in bundle["derived"]["original_source_candidates"]]
    assert set(candidate_ids) == {original["id"], coverage["id"], commentary["id"]}


def test_citation_cannot_cross_dossiers(client):
    first = create_dossier(client, "First")
    second = create_dossier(client, "Second")
    first_source = add_source(client, first["id"], title="First source")
    second_source = add_source(client, second["id"], title="Second source")

    response = client.post(
        f"/api/investigations/{first['id']}/citations",
        json={"from_source_id": first_source["id"], "to_source_id": second_source["id"]},
    )
    assert response.status_code == 400


def test_claims_and_verifications_are_separate_and_cascade(client):
    dossier = create_dossier(client)
    inv = dossier["id"]
    story = add_source(client, inv, title="Story", kind="article")
    study = add_source(client, inv, title="Study", kind="study")
    client.post(
        f"/api/investigations/{inv}/citations",
        json={"from_source_id": story["id"], "to_source_id": study["id"]},
    )

    claim_response = client.post(
        f"/api/investigations/{inv}/claims",
        json={
            "source_id": story["id"],
            "text": "The study proved the rule.",
            "quote": "It proved the rule.",
            "locator": "Paragraph 2",
        },
    )
    assert claim_response.status_code == 201
    claim = claim_response.json()
    assert "finding" not in claim
    assert "verification_status" not in claim

    bundle = client.get(f"/api/investigations/{inv}").json()
    assert len(bundle["claims"]) == 1
    assert bundle["verifications"] == []

    note_response = client.post(
        f"/api/investigations/{inv}/verifications",
        json={
            "claim_id": claim["id"],
            "evidence_source_id": study["id"],
            "finding": "contradicts",
            "note": "The study reports a range, not a fixed rule.",
            "checked_on": "2026-12-20",
        },
    )
    assert note_response.status_code == 201
    note = note_response.json()
    assert note["finding"] == "contradicts"
    assert note["evidence_source_id"] == study["id"]

    edited = client.patch(
        f"/api/claims/{claim['id']}",
        json={
            "source_id": story["id"],
            "text": "The story said the study proved the rule.",
            "quote": "",
            "locator": "Paragraph 2",
        },
    )
    assert edited.status_code == 200
    assert edited.json()["text"].startswith("The story said")

    # Removing the evidence source keeps the check but clears its evidence link.
    assert client.delete(f"/api/sources/{study['id']}").status_code == 204
    bundle = client.get(f"/api/investigations/{inv}").json()
    assert bundle["citations"] == []
    assert len(bundle["claims"]) == 1
    assert len(bundle["verifications"]) == 1
    assert bundle["verifications"][0]["evidence_source_id"] is None

    # Removing the story removes the claim and its verification note.
    assert client.delete(f"/api/sources/{story['id']}").status_code == 204
    bundle = client.get(f"/api/investigations/{inv}").json()
    assert bundle["claims"] == []
    assert bundle["verifications"] == []


def test_verification_validation_across_dossiers(client):
    first = create_dossier(client, "First")
    second = create_dossier(client, "Second")
    first_source = add_source(client, first["id"], title="First claim source")
    second_source = add_source(client, second["id"], title="Second evidence source")
    first_claim = client.post(
        f"/api/investigations/{first['id']}/claims",
        json={"source_id": first_source["id"], "text": "A claim."},
    ).json()
    second_claim = client.post(
        f"/api/investigations/{second['id']}/claims",
        json={"source_id": second_source["id"], "text": "Another claim."},
    ).json()

    wrong_claim = client.post(
        f"/api/investigations/{first['id']}/verifications",
        json={"claim_id": second_claim["id"], "finding": "supports", "note": "Cross-dossier claim."},
    )
    assert wrong_claim.status_code == 400

    wrong_evidence = client.post(
        f"/api/investigations/{first['id']}/verifications",
        json={
            "claim_id": first_claim["id"],
            "evidence_source_id": second_source["id"],
            "finding": "supports",
            "note": "Cross-dossier evidence.",
        },
    )
    assert wrong_evidence.status_code == 400

    invalid_finding = client.post(
        f"/api/investigations/{first['id']}/verifications",
        json={"claim_id": first_claim["id"], "finding": "true", "note": "Not an allowed finding."},
    )
    assert invalid_finding.status_code == 422

    blank_note = client.post(
        f"/api/investigations/{first['id']}/verifications",
        json={"claim_id": first_claim["id"], "finding": "unclear", "note": "   "},
    )
    assert blank_note.status_code == 422


def test_input_limits_and_blank_titles(client):
    blank = client.post("/api/investigations", json={"title": "   "})
    assert blank.status_code == 422

    dossier = create_dossier(client)
    story = add_source(client, dossier["id"])
    blank_claim = client.post(
        f"/api/investigations/{dossier['id']}/claims",
        json={"source_id": story["id"], "text": "  "},
    )
    assert blank_claim.status_code == 422

    huge = client.post(
        f"/api/investigations/{dossier['id']}/sources",
        json={"title": "Too long", "url": "https://example.org", "notes": "x" * 5001},
    )
    assert huge.status_code == 422

    bad_date = client.post(
        f"/api/investigations/{dossier['id']}/sources",
        json={"title": "Bad date", "url": "https://example.org/date", "published_on": "2026-02-31"},
    )
    assert bad_date.status_code == 422


def test_export_contains_complete_graph_and_disclaimer(client):
    response = client.get("/api/investigations/sample-21-days/export")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/json")
    assert "attachment" in response.headers["content-disposition"]
    assert "sourcetrail-citation-graph-sample-21-days.json" in response.headers["content-disposition"]

    payload = response.json()
    assert payload["schema"] == "sourcetrail.citation-graph"
    assert payload["schema_version"] == 1
    assert "not a truth assessment" in payload["disclaimer"]
    assert "automated fact-check" in payload["disclaimer"]
    datetime.fromisoformat(payload["exported_at"])
    assert payload["investigation"]["id"] == "sample-21-days"
    assert len(payload["sources"]) == 6
    assert len(payload["citations"]) == 8
    assert len(payload["claims"]) == 5
    assert len(payload["verifications"]) == 4
    assert [item["source_id"] for item in payload["original_source_candidates"]] == [
        "src-field-notes",
        "src-journal",
    ]
    for claim in payload["claims"]:
        assert "verification_status" not in claim
        assert "is_true" not in claim
    for note in payload["verifications"]:
        assert note["finding"] in {"supports", "contradicts", "unclear"}


def test_export_missing_dossier_returns_404(client):
    response = client.get("/api/investigations/not-real/export")
    assert response.status_code == 404
