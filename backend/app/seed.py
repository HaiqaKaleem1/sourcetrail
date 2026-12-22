"""Sample dossier for SourceTrail.

All outlets, people and links in the sample are fictional and use .example
domains. The sample is inserted only when the database has no dossiers.
"""
from __future__ import annotations

import sqlite3

SAMPLE_ID = "sample-21-days"
SEED_CREATED_AT = "2026-12-18T09:00:00+00:00"

SAMPLE_INVESTIGATION = {
    "id": SAMPLE_ID,
    "title": "The 21-day habit rule",
    "question": "How did one number from a habit study become a fixed rule in online stories?",
    "description": (
        "A sample dossier. Follow how a study with a wide range of results became a tidy rule, "
        "and then a correction. All outlets, people and links below are fictional and use .example domains."
    ),
    "created_at": SEED_CREATED_AT,
    "updated_at": SEED_CREATED_AT,
}

SAMPLE_SOURCES = [
    {
        "id": "src-field-notes",
        "title": "Field notes: habit streaks in 40 households",
        "url": "https://archive.habit-lab.example/field-notes/2014-streaks",
        "publisher": "Habit Lab Archive",
        "author": "Müller & Chen",
        "published_on": "2014-06-02",
        "accessed_on": "2026-12-18",
        "kind": "dataset",
        "notes": (
            "Earlier field study. The archive page says the team tracked 40 households for 90 days. "
            "It did not test a 21-day threshold. Later coverage often names it as the start of the rule."
        ),
        "created_at": "2026-12-18T09:01:00+00:00",
    },
    {
        "id": "src-journal",
        "title": "Habit formation in everyday routines",
        "url": "https://journal-habit.example/articles/v12/habit-formation",
        "publisher": "Journal of Habit Studies",
        "author": "Lena Ortiz et al.",
        "published_on": "2026-08-28",
        "accessed_on": "2026-12-18",
        "kind": "study",
        "notes": (
            "Peer-reviewed article. The abstract gives a median of 66 days. Section 4 reports a range "
            "of 18 to 254 days across 94 adults. The authors state that there is no fixed 21-day threshold. "
            "Cites the 2014 field notes as a pilot."
        ),
        "created_at": "2026-12-18T09:02:00+00:00",
    },
    {
        "id": "src-press-release",
        "title": "How long does it really take to build a habit?",
        "url": "https://news.northfield.example/2026/habit-research",
        "publisher": "Northfield University News",
        "author": "Northfield media team",
        "published_on": "2026-09-09",
        "accessed_on": "2026-12-18",
        "kind": "press_release",
        "notes": (
            "University press release. Quotes Dr. Ortiz: \"Automaticity varied from 18 to 254 days.\" "
            "It does not mention a 21-day rule. Links to the journal article."
        ),
        "created_at": "2026-12-18T09:03:00+00:00",
    },
    {
        "id": "src-ledger-story",
        "title": "The 21-day rule, explained",
        "url": "https://daily-ledger.example/stories/21-day-rule",
        "publisher": "The Daily Ledger",
        "author": "Maya Cole",
        "published_on": "2026-09-14",
        "accessed_on": "2026-12-18",
        "kind": "article",
        "notes": (
            "Secondary summary. Adds the words \"exactly\" and \"proved\", which do not appear in the "
            "release or the article. Links to the university release and, in a later paragraph, to the 2014 archive."
        ),
        "created_at": "2026-12-18T09:04:00+00:00",
    },
    {
        "id": "src-commons-review",
        "title": "The 21-day myth",
        "url": "https://commons-review.example/checks/21-days",
        "publisher": "The Commons Review",
        "author": "Inez Park",
        "published_on": "2026-10-02",
        "accessed_on": "2026-12-19",
        "kind": "article",
        "notes": (
            "Commentary and review of the claim. Says no study supports a fixed 21-day rule. "
            "Cites the journal article and the 2014 field notes. It does not cite the Daily Ledger story."
        ),
        "created_at": "2026-12-18T09:05:00+00:00",
    },
    {
        "id": "src-ledger-correction",
        "title": "Correction: what the habit study actually says",
        "url": "https://daily-ledger.example/corrections/21-day-rule",
        "publisher": "The Daily Ledger",
        "author": "Corrections desk",
        "published_on": "2026-10-04",
        "accessed_on": "2026-12-19",
        "kind": "correction",
        "notes": (
            "Correction to the 14 September story. Replaces \"exactly 21 days\" with \"a median of 66 days, "
            "with a wide range\". Links to the journal article and back to the original story."
        ),
        "created_at": "2026-12-18T09:06:00+00:00",
    },
]

SAMPLE_CITATIONS = [
    {
        "id": "cit-paper-to-notes",
        "from_source_id": "src-journal",
        "to_source_id": "src-field-notes",
        "note": "Section 2 describes the 2014 field notes as a pilot.",
        "created_at": "2026-12-18T10:01:00+00:00",
    },
    {
        "id": "cit-release-to-paper",
        "from_source_id": "src-press-release",
        "to_source_id": "src-journal",
        "note": "The press release links to the journal article.",
        "created_at": "2026-12-18T10:02:00+00:00",
    },
    {
        "id": "cit-story-to-release",
        "from_source_id": "src-ledger-story",
        "to_source_id": "src-press-release",
        "note": "The original story links to the university release.",
        "created_at": "2026-12-18T10:03:00+00:00",
    },
    {
        "id": "cit-story-to-notes",
        "from_source_id": "src-ledger-story",
        "to_source_id": "src-field-notes",
        "note": "A later paragraph links to the 2014 archive.",
        "created_at": "2026-12-18T10:04:00+00:00",
    },
    {
        "id": "cit-review-to-paper",
        "from_source_id": "src-commons-review",
        "to_source_id": "src-journal",
        "note": "The review links to the journal article.",
        "created_at": "2026-12-18T10:05:00+00:00",
    },
    {
        "id": "cit-review-to-notes",
        "from_source_id": "src-commons-review",
        "to_source_id": "src-field-notes",
        "note": "The review references the 2014 field notes.",
        "created_at": "2026-12-18T10:06:00+00:00",
    },
    {
        "id": "cit-correction-to-paper",
        "from_source_id": "src-ledger-correction",
        "to_source_id": "src-journal",
        "note": "The correction links to the journal article.",
        "created_at": "2026-12-18T10:07:00+00:00",
    },
    {
        "id": "cit-correction-to-story",
        "from_source_id": "src-ledger-correction",
        "to_source_id": "src-ledger-story",
        "note": "The correction links back to the original story.",
        "created_at": "2026-12-18T10:08:00+00:00",
    },
]

SAMPLE_CLAIMS = [
    {
        "id": "claim-exactly-21",
        "source_id": "src-ledger-story",
        "text": "Dr. Lena Ortiz proved that habits take exactly 21 days.",
        "quote": "",
        "locator": "Paragraph 2",
        "created_at": "2026-12-18T11:01:00+00:00",
    },
    {
        "id": "claim-shares",
        "source_id": "src-ledger-story",
        "text": "The original story was shared more than 40,000 times.",
        "quote": "",
        "locator": "Paragraph 4",
        "created_at": "2026-12-18T11:02:00+00:00",
    },
    {
        "id": "claim-range",
        "source_id": "src-press-release",
        "text": "The study found that automaticity took between 18 and 254 days.",
        "quote": "Automaticity varied from 18 to 254 days.",
        "locator": "Quote from Dr. Ortiz",
        "created_at": "2026-12-18T11:03:00+00:00",
    },
    {
        "id": "claim-no-study",
        "source_id": "src-commons-review",
        "text": "No study supports a fixed 21-day rule.",
        "quote": "No study supports a fixed 21-day rule.",
        "locator": "Opening paragraph",
        "created_at": "2026-12-18T11:04:00+00:00",
    },
    {
        "id": "claim-correction",
        "source_id": "src-ledger-correction",
        "text": "The original story replaced a range with a fixed number.",
        "quote": "The article stated that habits take \"exactly 21 days\". The study did not.",
        "locator": "Correction note",
        "created_at": "2026-12-18T11:05:00+00:00",
    },
]

SAMPLE_VERIFICATIONS = [
    {
        "id": "ver-exactly-21",
        "claim_id": "claim-exactly-21",
        "evidence_source_id": "src-journal",
        "finding": "contradicts",
        "note": (
            "Section 4 of the journal article reports a range of 18–254 days and a median of 66 days. "
            "It states that there is no fixed 21-day threshold. The words \"proved\" and \"exactly\" do not "
            "appear in the text. The later correction makes the same point."
        ),
        "checked_on": "2026-12-18",
        "created_at": "2026-12-18T12:01:00+00:00",
    },
    {
        "id": "ver-range",
        "claim_id": "claim-range",
        "evidence_source_id": "src-journal",
        "finding": "supports",
        "note": (
            "The press release quote matches the range in Section 4 of the article (18–254 days). "
            "The article also gives a median of 66 days, which the release does not mention."
        ),
        "checked_on": "2026-12-18",
        "created_at": "2026-12-18T12:02:00+00:00",
    },
    {
        "id": "ver-no-study",
        "claim_id": "claim-no-study",
        "evidence_source_id": "src-journal",
        "finding": "unclear",
        "note": (
            "The journal article reports no fixed 21-day threshold. That does not establish that no other "
            "study anywhere reaches a different result. This note only covers sources in this dossier."
        ),
        "checked_on": "2026-12-19",
        "created_at": "2026-12-18T12:03:00+00:00",
    },
    {
        "id": "ver-correction",
        "claim_id": "claim-correction",
        "evidence_source_id": "src-journal",
        "finding": "supports",
        "note": (
            "Compare paragraph 2 of the original story with Section 4 of the journal article. "
            "The correction describes the change from a fixed 21-day claim to a median and a range."
        ),
        "checked_on": "2026-12-19",
        "created_at": "2026-12-18T12:04:00+00:00",
    },
]


def seed_sample(conn: sqlite3.Connection) -> bool:
    """Insert the sample dossier when the database is empty. Returns True if inserted."""
    existing = conn.execute("SELECT COUNT(*) AS count FROM investigations").fetchone()["count"]
    if existing:
        return False

    investigation = SAMPLE_INVESTIGATION
    conn.execute(
        "INSERT INTO investigations (id, title, question, description, created_at, updated_at) "
        "VALUES (:id, :title, :question, :description, :created_at, :updated_at)",
        investigation,
    )

    for source in SAMPLE_SOURCES:
        conn.execute(
            "INSERT INTO sources (id, investigation_id, title, url, publisher, author, published_on, "
            "accessed_on, kind, notes, created_at) VALUES (:id, :investigation_id, :title, :url, "
            ":publisher, :author, :published_on, :accessed_on, :kind, :notes, :created_at)",
            {**source, "investigation_id": investigation["id"]},
        )

    for citation in SAMPLE_CITATIONS:
        conn.execute(
            "INSERT INTO citations (id, investigation_id, from_source_id, to_source_id, note, created_at) "
            "VALUES (:id, :investigation_id, :from_source_id, :to_source_id, :note, :created_at)",
            {**citation, "investigation_id": investigation["id"]},
        )

    for claim in SAMPLE_CLAIMS:
        conn.execute(
            "INSERT INTO claims (id, investigation_id, source_id, text, quote, locator, created_at) "
            "VALUES (:id, :investigation_id, :source_id, :text, :quote, :locator, :created_at)",
            {**claim, "investigation_id": investigation["id"]},
        )

    for verification in SAMPLE_VERIFICATIONS:
        conn.execute(
            "INSERT INTO verifications (id, investigation_id, claim_id, evidence_source_id, finding, "
            "note, checked_on, created_at) VALUES (:id, :investigation_id, :claim_id, "
            ":evidence_source_id, :finding, :note, :checked_on, :created_at)",
            {**verification, "investigation_id": investigation["id"]},
        )
    return True
