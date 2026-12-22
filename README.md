# SourceTrail

**Trace where online claims came from.** SourceTrail is a local-first, manual citation-chain mapper for readers, students and researchers. Add the pages you read, connect each page to what it cites, and see how a claim travels from an early source into later coverage.

SourceTrail is deliberately **not** a fact-checking engine. You enter every source, citation link, claim and verification note by hand. The app never fetches pages, guesses citations or gives a truth score. It records your trail and points you back to the sources.

```mermaid
flowchart LR
    A["Add a source<br/>link, dates, notes"] --> B["Link citations<br/>citing source to cited source"]
    B --> C["Citation map<br/>origin roots on the left"]
    C --> D["Original-source<br/>candidates"]
    A --> E["Record a claim<br/>what the source says"]
    E --> F["Verification note<br/>supports, contradicts or unclear"]
    F --> G["Contradictory evidence<br/>shown beside the map"]
    B --> H["Export JSON<br/>schema_version 1"]
    E --> H
    F --> H
```

## What it does

- **Sources with notes and dates** — Save a title, link, publisher, author, source type, publication date, access date and free-form notes. All sample outlets, people and links are fictional and use `.example` domains.
- **Interactive citation map** — See sources arranged from origin roots on the left to later coverage on the right. Arrows point from the citing source to the source it cites. Cards show dates, types and publishers; select any card to open its details, notes, claims and connections.
- **Original-source candidates** — The app lists leads for reading first: sources marked as a study or data/archive, and sources with no outgoing citation in the dossier. Each lead includes its reasons and a reminder that it is not proof of origin.
- **Claims kept separate from verification** — A claim records what a source says and starts as “Not checked”. A verification note records what you found when you compared the claim with evidence. Findings are `supports`, `contradicts` or `unclear`; labels such as “Contradictory evidence” only summarize your own notes.
- **Contradictory evidence on the map** — Notes that conflict with a claim’s wording are surfaced beside the graph and link straight to the claim.
- **Citation graph export** — Download the dossier as JSON with sources, directed citation links, claims, verification notes, derived original-source candidates and a disclaimer.
- **Private by default** — One local SQLite file stores your dossiers. There are no accounts, no analytics and no external services. Links are stored as text and never fetched by SourceTrail.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, custom SVG graph layout, Lucide icons, bundled Fontsource fonts (Fraunces, DM Sans, IBM Plex Mono) |
| Backend | Python 3, FastAPI, Pydantic, SQLite (standard library `sqlite3`) |
| Tests | pytest + FastAPI TestClient, Vitest |
| External services | None. No API keys, no sign-in, no cloud database. |

All dependencies are free and open source. Direct dependency versions are pinned in `frontend/package.json` and `backend/requirements.txt`. `frontend/package-lock.json` pins every frontend package, including indirect dependencies. `npm ci` installs exactly those versions, so each setup gets the same frontend packages. Fonts and icons are bundled locally, so the app does not need a third-party CDN at runtime.

## Quick start (local demo)

Tested with Python 3.12 and Node.js 24. Use Python 3.11+ and Node.js 22.12+.

Run these commands from the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r backend/requirements-dev.txt

cd frontend
npm ci
npm run build
cd ..

uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 3000
```

Open **http://127.0.0.1:3000**.

The first start creates `backend/data/sourcetrail.db` and loads the sample dossier, **The 21-day habit rule**. Use **New dossier** in the sidebar to start an empty trail.

- Stop the server with `Ctrl+C`.
- To reset the sample, stop the server and delete `backend/data/sourcetrail.db`, then start it again. The sample returns when the database has no dossiers.
- To use another database file, set `SOURCETRAIL_DB=/absolute/path/to/file.db` before starting uvicorn.

### Development mode with hot reload

Keep the API on port 8000 and run Vite on port 5173. Vite proxies `/api` to the local API.

```bash
# Terminal 1 — from the repository root, with the virtual environment active
uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000

# Terminal 2
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173**. CORS in the API allows only `http://localhost:5173` and `http://127.0.0.1:5173`. There is no need to set environment variables or secrets for either mode.

## Run the tests

```bash
# Backend: 21 tests
.venv/bin/python -m pytest backend/tests -q

# Frontend: 14 tests + typecheck
cd frontend
npm test
npm run typecheck
```

- Backend tests cover the seeded sample, dossier CRUD, source URL validation (including rejection of non-HTTP schemes and credentials in URLs), citation rules and duplicate links, original-candidate derivation, cascade deletes, cross-dossier validation, field limits, and the export format and disclaimer.
- Frontend tests cover citation-graph layout (root ordering, same-column stacking, citation cycles, duplicate/invalid edges, stable output, title wrapping) and claim-signal summaries (unchecked, supporting, contradicting, context-only and mixed notes).

## How to use SourceTrail

1. **Create a dossier** for one question. Give it a title and, optionally, a research question and scope.
2. **Add sources.** Start with the page where you saw the claim, then add each page it cites. The URL field accepts `http://` and `https://` links. Notes are a good place to record what the page says and what it does not say.
3. **Connect citations.** Choose the *citing* source and the *cited* source. The arrow runs from the citing page to the page it references. Use the link note to record where the citation appears, such as “Paragraph 3”.
4. **Read the map.** Sources with no outgoing citations sit on the left; later sources sit to their right. Cycles are placed in the same column instead of breaking the layout. Select a card to inspect its details. The **Original-source candidates** card is a reading list, not a ranking of truth.
5. **Record claims.** Open **Claims & checks** and add a statement from a source. Claims always start as “Not checked”.
6. **Add verification notes.** Compare the claim with evidence and choose `Supports the claim`, `Contradicts the claim`, or `Adds context / unclear`. Write what matched, what differed and what remains unclear. A verification note is your manual comparison; it does not certify the claim.
7. **Export the graph.** Select **Export graph** to download a JSON file. It includes the source list, citation links, claims, verification notes, original-source candidates, export time and this disclaimer:

   > This export records manually entered sources, citations, claims and verification notes. It is a research aid, not a truth assessment or an automated fact-check.

### Export shape

```json
{
  "schema": "sourcetrail.citation-graph",
  "schema_version": 1,
  "exported_at": "2026-12-22T11:15:39Z",
  "disclaimer": "This export records manually entered sources, citations, claims and verification notes. It is a research aid, not a truth assessment or an automated fact-check.",
  "investigation": { "...": "..." },
  "sources": [{ "...": "..." }],
  "citations": [{ "from_source_id": "...", "to_source_id": "...", "note": "..." }],
  "claims": [{ "...": "..." }],
  "verifications": [{ "claim_id": "...", "evidence_source_id": "...", "finding": "contradicts", "note": "..." }],
  "original_source_candidates": [{ "source_id": "...", "reasons": ["..."] }]
}
```

There is no truth value or verification verdict in the export. Claims and verification notes are separate arrays. The exported JSON uses the same field names as the API.

## API

The FastAPI server exposes interactive OpenAPI docs at **http://127.0.0.1:3000/docs** while it is running.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `GET`, `POST` | `/api/investigations` | List dossiers or create one |
| `GET`, `PATCH`, `DELETE` | `/api/investigations/{id}` | Full dossier bundle, update or delete |
| `GET` | `/api/investigations/{id}/export` | Download the JSON citation graph |
| `POST` | `/api/investigations/{id}/sources` | Add a source |
| `PATCH`, `DELETE` | `/api/sources/{id}` | Edit or delete a source |
| `POST` | `/api/investigations/{id}/citations` | Add a directed citation link |
| `DELETE` | `/api/citations/{id}` | Remove a citation link |
| `POST` | `/api/investigations/{id}/claims` | Add a claim |
| `PATCH`, `DELETE` | `/api/claims/{id}` | Edit or delete a claim |
| `POST` | `/api/investigations/{id}/verifications` | Add a verification note |
| `DELETE` | `/api/verifications/{id}` | Delete a verification note |

Deleting a source removes its citation links, any claims from that source, and verification notes attached to those claims. Other notes that only used the source as evidence stay, but their evidence link becomes empty. The UI warns about this before deleting.

## Project structure

```text
.
├── backend/
│   ├── app/
│   │   ├── analysis.py      # original-source candidate derivation
│   │   ├── database.py      # SQLite schema and connections
│   │   ├── main.py          # FastAPI routes, export, static frontend server
│   │   ├── models.py        # Pydantic validation and API schemas
│   │   └── seed.py          # fictional sample dossier
│   ├── tests/               # pytest API and analysis tests
│   ├── data/                # local SQLite database (ignored by git)
│   ├── requirements.txt
│   └── requirements-dev.txt
├── frontend/
│   ├── src/
│   │   ├── components/      # map, graph, views, drawer, modals, forms
│   │   ├── lib/             # graph layout, claim signals, formatting, tests
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   ├── styles.css      # imports the stylesheet parts in styles/
│   │   ├── styles/          # base, views, forms, drawer and responsive rules
│   │   └── types.ts
│   ├── package-lock.json   # exact versions for npm ci
│   └── package.json
├── LICENSE
└── README.md
```

## Privacy, safety and secrets

- **No fetching of submitted links.** SourceTrail stores URLs as plain text. The server never requests them, so there is no server-side request forgery (SSRF) or tracking surface from saved links. The only way a link opens is when you select the saved-link card in the drawer, which opens a new tab with `rel="noopener noreferrer nofollow"`.
- **URL validation.** Only `http://` and `https://` links are accepted. Links with embedded user names or passwords, whitespace, other schemes, or missing hosts are rejected.
- **Input limits and safe rendering.** Every field has a length limit. React escapes stored text, including notes, claims and SVG labels. SQL uses parameterized queries.
- **Local data only.** Dossiers live in `backend/data/sourcetrail.db` on your machine. There are no accounts, cookies, telemetry or third-party runtime requests. The sample uses fictional `.example` domains.
- **No secrets in the repository.** Nothing in the app requires an API key or password. `.env` files, database files, virtual environments and build output are ignored by git.
- **Do not enter sensitive links or private information.** A saved link is stored as entered, including any query string or fragment. Do not paste private, signed, password-protected or personal links, or information about other people that you should not keep in a local research file.

## Limitations

SourceTrail is a small, local research notebook, not an evidence authority. Keep these limits in mind:

- **Manual by design.** Nothing is scraped or auto-discovered. You must add every source, citation link, claim and note yourself. Missing sources or citations produce an incomplete map.
- **Links can rot or drift.** The app does not archive pages, check whether a link still works, or confirm that the link matches the title and notes. Your notes can become out of date. Export a dossier to keep a snapshot of your records, not of the pages themselves.
- **“Original-source candidate” is a heuristic.** It flags sources marked as a study or data/archive, or sources with no outgoing citation recorded in the dossier. A real origin may be absent from the dossier, cited indirectly, or published in a source you have not added. The label is a reading lead, not proof of origin.
- **Verification notes are user-authored.** Findings are not independently reviewed and do not prove a claim is true or false. The overview label “Contradictory evidence” means at least one of your own notes uses the `contradicts` finding. The app does not resolve conflicting notes, weight evidence, deduplicate claims or verify quotations.
- **No hosted multi-user deployment.** The API is designed for a single local user. It has no authentication, permissions, collaboration, sync or rate limiting and should not be exposed as a public multi-user service. The UI is served from the same local server or the Vite dev server.
- **No encryption at rest.** The SQLite file is plain text on disk. Use disk encryption and file permissions you trust, and do not store sensitive material in dossiers.
- **Graph readability.** The SVG layout uses citation depth and is cycle-safe, but large or densely cross-linked graphs can still have crossing edges or hidden long links. Long links are drawn over other cards when a source is selected. On narrow screens the map scrolls sideways, and the sources table changes to a stacked layout.
- **Export is JSON only.** There is no PDF, image or bibliography export and no import of external citation formats. The JSON export has `schema_version: 1`.
- **Browser coverage.** The UI was checked in Chromium at desktop and mobile widths. It has not been fully audited for WCAG compliance across screen readers and browsers. Keyboard users can tab to graph cards and use the tabs with arrow keys, but focus is not trapped inside dialogs.
- **Not advice.** SourceTrail is not a fact-checking organization, publisher or legal service. Check sources yourself and consult the original material before relying on a claim.

## Sample dossier

The seeded sample follows the fictional claim that “Dr. Lena Ortiz proved that habits take exactly 21 days.” It includes six sources, eight citation links, five claims and four verification notes, with one conflicting note, one unchecked claim and two original-source candidates. Every outlet, person and `.example` link is fictional. The sample shows the difference between a claim, a citation link and a verification note; it is not evidence about real habit research.

## License

MIT. See [LICENSE](LICENSE).
