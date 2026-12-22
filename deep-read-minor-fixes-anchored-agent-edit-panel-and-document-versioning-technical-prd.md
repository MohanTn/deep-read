# Deep Read Minor Fixes: Reader Ergonomics: Technical PRD

| Field | Value |
|---|---|
| Document type | Technical PRD |
| Status | Draft |
| Version | 0.1 |
| Product owner | To be assigned |
| Tech lead | To be assigned |
| Target release | Next patch release |
| Last updated | 2026-12-22 |

> **Summary.** Five rough edges in Deep Read's reading and editing experience break the reader's sense of place. The "edit with agent" panel always opens pinned to the top of the page, so a reader who asked to change section 9 of a long document loses sight of the very text being edited. Documents carry a hand written `Version` field in their header table that nobody remembers to bump, so the version shown is almost always stale and there is no record of what changed between edits. The chat column has no zoom of its own, single line mode advances one rendered line at a time when a whole paragraph would fit, and entering that mode reflows the page behind it. The proposed solution anchors the edit panel to the selected section or paragraph, adds a per document version history where each surgical edit automatically bumps the patch or minor number for a small change and the major number when an edit rewrites more than 20% of the document, gives the chat column its own zoom control, advances single line mode by a fitted block of 2 to 5 sentences, and applies the mode as an overlay so the page never reflows. Success means the panel is visible next to its target on every edit, every saved edit appears in a versions table with a correct automatically chosen version number, and a reader can enlarge either column and step through a short section in one press without the page moving under them.

## 1. Problem statement

**Who has the problem.** Readers using the Deep Read browser reader on long documents, especially the templated ones (system design, technical PRD, manual) that run to fifteen numbered sections and several thousand words.

**What it costs them today**

Five distinct complaints, each small individually and all corrosive to trust in the reading and editing flow.

### 1.1 The edit panel loses the reader's place

When a reader selects a paragraph deep in a document and asks the agent to edit it, the panel mounts at the top of the page. The reader has to scroll back down to see whether the change landed where they meant it to, and while the panel is open, the selected passage is off screen entirely. On a PRD where section 9 sits four screens below the fold, the reader is editing text they cannot see.

Evidence: reported directly by the repo owner as a "minor issue" alongside the versions request. The surgical edits work that shipped in `86a1fc0` made edits cheap and frequent, which turned an occasional annoyance into a per edit one, because the common case moved from "regenerate the whole document" to "change this paragraph".

### 1.2 The version field lies

Every template header table has a `Version` row seeded with `0.1`. Nothing updates it. A document that has been through a dozen agent edits still reads `0.1`, and there is no way to answer "what did the last edit change?" or "can I go back to how this read yesterday?" without reaching for the filesystem. The surgical edit path already knows exactly which byte range it replaced, so the information needed for a version entry is available and currently thrown away.

Evidence: `templates/prd.md` and `templates/system-design.md` both ship `| Version | {{0.1}} |`, and `surgical-edits-technical-prd.md` in the repo root still shows `Version | 0.1` after its own revisions.

### 1.3 The chat column has no zoom

The zoom and font controls from `11f3d44` apply to the document text column only. The agent's reply renders at a fixed size, so a reader who enlarged the document to read it comfortably still squints at the answer about it. Same eyes, same screen, one of the two columns opted out.

### 1.4 Single line mode is too literal

It enlarges exactly one line, so a three sentence paragraph or the whole *In scope* bullet list takes four to eight presses of the down arrow to read. The unit of reading is a thought, not a line, and the cost is a reader tapping an arrow key through text that would have fit on screen whole.

### 1.5 Entering single line mode reflows the page

Turning the mode on narrows the text column behind the overlay, so the page re-renders, line breaks move and the reader's visual place is destroyed at the exact moment the mode is meant to protect it.

Note on the last three: the narrowing in 1.5 is almost certainly a symptom, not the bug. Find whether the mode wraps the column in a new container or hides the body scrollbar before writing the fix, otherwise you will paper over a reflow that returns at the next zoom step. The behaviour of single line mode itself is defined in `line-reading-mode-technical-prd.md`; this document changes how it steps and how it mounts, not what it is.

## 2. Goals and success metrics

| Goal | Metric | Baseline | Target |
|---|---|---|---|
| Keep the edited text visible while editing | Share of agent edit sessions where the target passage is inside the viewport when the panel opens | ~0% on documents taller than one viewport | 100% where the passage fits, panel never covers it |
| Remove the scroll hunt after an edit | Median scroll distance between opening the panel and seeing the applied change | One to four viewport heights | 0 |
| Make the version field truthful | Share of documents whose header `Version` matches the newest versions table row | Effectively 0% after any edit | 100% |
| Give every edit a traceable record | Share of applied agent edits with a versions table row carrying timestamp, scope and change size | 0% | 100% |
| Pick the right bump without being asked | Share of edits where the automatic bump level matches the stated rule (minor under 20%, major at or above 20%) | n/a | 100%, verified by unit tests on the diff ratio |
| Let the reader size the agent's reply too | Share of zoom steps available to the text column that are also available to the chat column | 0% | 100%, same steps, persisted the same way |
| Read a thought per keypress, not a line | Median arrow presses to read a 3 sentence paragraph or the *In scope* list in single line mode | 4 to 8 | 1 where it fits enlarged |
| Keep the page still when the mode opens | Cumulative Layout Shift attributable to toggling single line mode | Visible reflow and moved line breaks | 0 |

## 3. Scope

This release is a bundle of reader ergonomics minor fixes, which is why the chat panel and single line mode sit here beside the edit panel and versioning: they ship in one patch release and touch the same reader surface.

**In scope**

- Anchoring the agent edit panel to the DOM node of the selected section or paragraph, with fallback behaviour when the anchor scrolls out of view or does not fit.
- A versions table appended to every document template, rendered and maintained like any other section.
- Automatic version bumping on each applied surgical edit, driven by the measured fraction of the document that changed.
- Keeping the header table `Version` field in sync with the newest versions row.
- Backfilling a first versions row for documents that predate this feature, on their next edit.
- An independent zoom control for the chat panel, using the same zoom steps and storage as the text column controls from `11f3d44`.
- Advancing single line mode by a fitted block of 2 to 5 sentences rather than a single rendered line, split at structural boundaries.
- Mounting single line mode as an overlay and a transform so the page behind it does not reflow.
- Unit tests for the bump rule, the diff ratio, the anchor position calculation and the block fitting rule.

**Out of scope**

- Full revision history with restorable snapshots of document content. The versions table records what changed and when, not the bytes needed to roll back. Undo of the most recent edit already exists from the surgical edits work and is unchanged here.
- Branching, merging or multi author concurrent editing.
- A diff viewer UI. The versions table carries a short summary, not a rendered patch.
- Version numbers for non templated or ad hoc markdown files opened in the reader.
- Changing the surgical edit model prompt or the range selection logic itself.
- The keyboard shortcuts, dimming and scroll following of single line mode itself, which stay as specified in `line-reading-mode-technical-prd.md`.
- A shared zoom control that scales both columns together.

## 4. Personas and user stories

| ID | As a | I want to | So that | Priority |
|---|---|---|---|---|
| US-1 | Reader refining a long document | the edit panel to open next to the paragraph I selected | I can see the text I am changing while I describe the change | Must |
| US-2 | Reader refining a long document | the panel to stay with its paragraph as I scroll, or tell me where the paragraph went | I never lose track of what the pending edit applies to | Should |
| US-3 | Reader on a small screen | the panel to fall back to a readable position when there is no room beside the paragraph | the feature degrades gracefully instead of breaking the layout | Must |
| US-4 | Reader returning to a document | a versions table showing what changed and when | I can see the document's history without digging through git | Must |
| US-5 | Reader making a one line fix | the version to bump by a minor step automatically | I do not have to think about version numbers for trivial edits | Must |
| US-6 | Reader rewriting several sections | the version to bump by a major step when the edit is large | the number reflects the size of the change honestly | Must |
| US-7 | Document owner | the header `Version` field and the newest versions row to always agree | the version shown at the top of the document can be trusted | Must |
| US-8 | Reader on an older document | a sensible first versions row created on the next edit | pre existing documents join the versioning scheme without manual work | Should |
| US-9 | Reader with the document zoomed in | the chat column to have its own `−` / `+` zoom | I can read the agent's reply as comfortably as the document | Must |
| US-10 | Reader in single line mode | the highlight to cover 2 to 5 sentences when they fit on screen | I read a whole paragraph or a short list in one step | Must |
| US-11 | Reader in single line mode | a whole short section such as *In scope* to be one step when it fits | I stop pressing the down arrow through a list I can already see | Should |
| US-12 | Reader toggling single line mode | the page behind to keep the exact layout it had | my place on the page survives the toggle | Must |

## 5. User flow

```mermaid
flowchart TD
  A[Reader selects a section or paragraph] --> B[Clicks Edit with agent]
  B --> C{Anchor measurable and room beside it?}
  C -->|Yes| D[Panel opens anchored beside the passage]
  C -->|No| E[Panel opens in fallback position, passage highlighted]
  D --> F[Reader describes the change]
  E --> F
  F --> G[Agent returns replacement for the target range]
  G --> H{Replacement valid for the range?}
  H -->|No| I[Show error in the panel, keep the request text]
  I --> F
  H -->|Yes| J[Server splices the range and measures the change ratio]
  J --> K{Changed share of document >= 20%?}
  K -->|Yes| L[Bump major version]
  K -->|No| M[Bump minor version]
  L --> N[Append versions row, sync header Version]
  M --> N
  N --> O[Reader sees the updated passage in place and the new version]
```

Stepping through a document in single line mode follows its own loop, which decides how much text one keypress covers:

```mermaid
flowchart TD
  A[Down arrow pressed] --> B[Collect next 5 sentences from source order]
  B --> C{Crosses a structural boundary?}
  C -->|Yes| D[Trim to the boundary]
  C -->|No| E[Keep]
  D --> F{Enlarged height fits usable viewport?}
  E --> F
  F -->|Yes| G[Highlight the whole block as one step]
  F -->|No| H[Drop the last sentence]
  H --> I{At least one sentence left?}
  I -->|Yes| F
  I -->|No| J[Fall back to a single line, allow internal scroll]
```

## 6. Functional requirements

| ID | Requirement | Story | Acceptance criteria |
|---|---|---|---|
| FR-1 | The system must anchor the agent edit panel to the DOM element of the selected section or paragraph rather than the top of the page | US-1 | Given a document taller than the viewport and a passage selected in its lower half, when the reader opens the agent edit panel, then the panel's top edge is within 24 px of the anchor element's top and the anchor remains visible |
| FR-2 | The system must never render the panel over the text it is editing | US-1 | Given an anchored panel, when it is rendered, then its bounding box does not intersect the bounding box of the highlighted passage |
| FR-3 | The system must keep the panel associated with its anchor while the reader scrolls | US-2 | Given an open anchored panel, when the reader scrolls the document, then the panel tracks the anchor until the anchor leaves the viewport, after which the panel docks to the nearest viewport edge with a visible "back to passage" affordance |
| FR-4 | The system must fall back to a safe position when anchoring is not possible | US-3 | Given a viewport narrower than the combined width of the text column and the panel, or an anchor whose position cannot be measured, when the panel opens, then it renders in the existing fallback position and the target passage is visibly highlighted |
| FR-5 | The system must include a versions table section in every document template | US-4 | Given any template, when a new document is generated, then it contains a versions section with the columns Version, Date, Change, Scope and Bump, holding one row for the initial draft |
| FR-6 | The system must append one versions row for each applied agent edit | US-4 | Given an applied surgical edit, when the server writes the file, then exactly one new row exists in the versions table, recording the new version, the date, a one line summary, the edited scope and the bump level |
| FR-7 | The system must compute the changed share of the document for each edit | US-5, US-6 | Given an edit that replaces a range, when the server measures it, then the changed share equals changed characters divided by pre edit document length, computed from a line level diff, and is recorded with the version row |
| FR-8 | The system must bump the minor version for a change under 20% of the document | US-5 | Given a pre edit version of 1.3 and a changed share of 0.04, when the edit is applied, then the new version is 1.4 and the bump is recorded as minor |
| FR-9 | The system must bump the major version for a change of 20% or more of the document | US-6 | Given a pre edit version of 1.3 and a changed share of 0.31, when the edit is applied, then the new version is 2.0 and the bump is recorded as major |
| FR-10 | The system must keep the header table `Version` field equal to the newest versions row | US-7 | Given an applied edit that produced version 2.0, when the file is written, then the header table reads `| Version | 2.0 |` and the last versions row reads `2.0` |
| FR-11 | The system must backfill a baseline versions row for documents without one | US-8 | Given a document with no versions section, when the first edit is applied, then a versions section is created with a baseline row for the pre edit state followed by the row for this edit |
| FR-12 | The system must leave the versions table out of the editable range for ordinary edits | US-4 | Given an agent edit targeting any other section, when the replacement is spliced, then the versions section bytes are unchanged except for the appended row written by the server |
| FR-13 | The system must treat a malformed or missing version value as 0.0 and recover | US-7 | Given a header `Version` of `{{0.1}}` or an unparseable value, when an edit is applied, then the system treats the pre edit version as 0.0, writes the bumped value, and records a note on the row |
| FR-14 | The chat panel must carry its own zoom control, independent of the document column's | US-9 | Given the chat panel, when the reader clicks `−` or `+`, then only the chat text scales, through the same zoom steps as the text column, and the document column's size is unchanged |
| FR-15 | Chat zoom must persist across edits, panel reopens and reloads | US-9 | Given a chat zoom level set by the reader, when the panel is closed and reopened or the page reloaded, then the same level is restored from the same storage the text column zoom uses |
| FR-16 | Single line mode must advance by a fitted block, not a rendered line | US-10 | Given a paragraph of 2 to 5 sentences whose enlarged height fits the viewport, when the reader presses the down arrow, then the whole paragraph is enlarged as one step |
| FR-17 | The fitted block must never overflow the viewport | US-10 | Given a block whose enlarged height exceeds the usable viewport height, when the block is built, then it is split at the last sentence boundary that fits, and the remainder becomes the next step |
| FR-18 | The block must not split structural units when they fit | US-11 | Given a list, table row group or fenced code block, when it fits enlarged, then it is one step; when it does not, then it splits at item boundaries, never mid item |
| FR-19 | Entering or leaving single line mode must not reflow the page | US-12 | Given a document at any zoom, when the mode is toggled, then the text column's width, line breaks and scroll offset are byte for byte identical before and after, and no scrollbar appears or disappears |

## 7. Non-functional requirements

| ID | Category | Requirement | Target |
|---|---|---|---|
| NFR-1 | Performance | Panel anchor position must be computed without a visible jump | First anchored paint within one animation frame, under 16 ms |
| NFR-2 | Performance | Scroll tracking must not degrade reading on long documents | p95 scroll frame cost unchanged, tracking work under 2 ms per frame, measurement reads batched outside layout thrash |
| NFR-3 | Performance | Diff ratio computation must not noticeably extend an edit | p95 under 50 ms for a 100 KB document |
| NFR-4 | Availability | Version bookkeeping must never block a successful edit | A failure in versioning writes the edit anyway and reports the versioning failure separately, edit success rate unaffected |
| NFR-5 | Security | The versions summary is model generated text written into the reader's own file | Summary is escaped for markdown table cells, pipes and newlines stripped, capped at 120 characters |
| NFR-6 | Privacy | Version rows must not record anything beyond the document's own content and timestamps | No user identity, no request text, local file only |
| NFR-7 | Accessibility | The anchored panel must be reachable and announced | Focus moves to the panel on open, the panel is labelled with the section it edits, Escape closes and returns focus to the passage, panel is a labelled dialog region |
| NFR-8 | Accessibility | The passage highlight must not rely on colour alone | Highlight pairs a background tint with a visible left border, contrast ratio at least 3:1 against the page |
| NFR-9 | Compatibility | Anchoring must work across the reader's supported browsers and the existing zoom and font controls from `11f3d44` | Anchor correct at every zoom step offered by the reader |
| NFR-10 | Compliance | No new third party dependency for diffing or positioning without review | Prefer the existing toolchain, any new dependency justified in review |
| NFR-11 | Performance | Block fitting must not stall arrow key repeat | Under 8 ms per step, measured once per step and cached until zoom or viewport changes |
| NFR-12 | Compatibility | No layout shift on mode toggle | Cumulative Layout Shift of 0 for the toggle, dimming and magnification applied as an overlay and a transform, never by changing the column's width or inserting a sizing wrapper |
| NFR-13 | Accessibility | The enlarged block is announced as a unit | One live region update per block, not per sentence |

## 8. Data schema

Deep Read stores documents as markdown files, not rows in a database, so this section describes the structures the feature reads and writes rather than tables in a store. The entities below are the shapes the server works with in memory and persists as markdown or sidecar JSON. The chat zoom level and the single line mode block state are client side only and live in the same local storage as the existing text column zoom, so they appear in no entity here.

```mermaid
erDiagram
  DOCUMENT ||--o{ VERSION_ENTRY : records
  DOCUMENT ||--o{ EDIT_ANCHOR : contains
  VERSION_ENTRY ||--|| EDIT_RANGE : describes
  DOCUMENT {
    string path PK
    string templateId
    string currentVersion
    int length
    timestamp updatedAt
  }
  VERSION_ENTRY {
    string version PK
    string documentPath FK
    timestamp createdAt
    string summary
    string scope
    string bump
    float changedShare
  }
  EDIT_RANGE {
    string version FK
    int startOffset
    int endOffset
    int replacedChars
    int insertedChars
  }
  EDIT_ANCHOR {
    string anchorId PK
    string documentPath FK
    string headingPath
    int startOffset
    int endOffset
  }
```

### DOCUMENT

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| path | string | Yes | Absolute path, unique | The markdown file on disk, the natural key for everything else |
| templateId | string | No | One of `explainer`, `system-design`, `prd`, `manual` | Read from template front matter when present, absent for ad hoc files |
| currentVersion | string | Yes | `major.minor`, both non negative integers | Mirrors the header table `Version` row, defaults to `0.0` when unparseable |
| length | int | Yes | Non negative | Character count before the edit, the denominator for the changed share |
| updatedAt | timestamp | Yes | ISO 8601 | File modification time, used to detect edits made outside the reader |

### VERSION_ENTRY

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| version | string | Yes | `major.minor`, unique per document, strictly increasing | The version this edit produced |
| documentPath | string | Yes | Foreign key to DOCUMENT.path | Owning document |
| createdAt | timestamp | Yes | ISO 8601, date rendered in the table | When the edit was applied |
| summary | string | Yes | 1 to 120 characters, no pipes or newlines | One line description of what changed |
| scope | string | Yes | Section heading or `whole document` | Where the edit landed, taken from the anchor's heading path |
| bump | string | Yes | `major` or `minor` | Which part of the version advanced |
| changedShare | float | Yes | 0.0 to 1.0 inclusive | Changed characters over pre edit length, rendered as a percentage |
| note | string | No | Up to 80 characters | Set when the pre edit version was malformed or backfilled |

### EDIT_RANGE

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| version | string | Yes | Foreign key to VERSION_ENTRY.version | The edit this range produced |
| startOffset | int | Yes | 0 to document length | First character replaced |
| endOffset | int | Yes | Greater than or equal to startOffset | One past the last character replaced |
| replacedChars | int | Yes | Non negative | Characters removed |
| insertedChars | int | Yes | Non negative | Characters written in their place |

### EDIT_ANCHOR

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| anchorId | string | Yes | Stable within a render, unique | Identifier the client uses to position the panel |
| documentPath | string | Yes | Foreign key to DOCUMENT.path | Owning document |
| headingPath | string | Yes | For example `9. API design` | Nearest enclosing heading, used as the version row scope |
| startOffset | int | Yes | 0 to document length | Start of the selected passage in the source markdown |
| endOffset | int | Yes | Greater than startOffset | End of the selected passage |

### Indexes

Markdown files have no indexes in the database sense. The equivalent lookups and how they are made fast:

| Lookup | Mechanism |
|---|---|
| Document by path | Filesystem path, already unique |
| Newest version of a document | Last row of the versions table, parsed in one pass at load |
| Version row by version string | In memory map keyed by version, built when the document is parsed |
| Anchor by offset range | Sorted array of anchors with a binary search on startOffset, built during markdown render |
| Next fitted block from a position | The same sorted anchor array walked forward by sentence, measurement cached until zoom or viewport changes |

If a sidecar JSON history is added later for larger documents, it is keyed by document path with versions in append order, and the markdown table stays the rendered view of it.

### Migrations

| Step | Action | Reversible |
|---|---|---|
| M-1 | Add the versions section to all four templates in `templates/`, with a seeded baseline row | Yes, revert the template files |
| M-2 | On first edit of a document lacking a versions section, insert the section before the first `##` heading or after the summary quote, with a backfill row for the pre edit state | Yes, the inserted block is a contiguous range |
| M-3 | Normalise a header `Version` of `{{0.1}}` or any unparseable value to `0.0` on first edit, then apply the bump | Yes, the previous value is recorded in the backfill row note |
| M-4 | No backfill job over existing files on disk, documents join the scheme lazily on their next edit | n/a, nothing is written until an edit happens |
| M-5 | Extend the stored reader preferences with a chat zoom level, defaulting to the existing text column level on first read | Yes, an absent key falls back to the default |

## 9. API design

| Convention | Value |
|---|---|
| Base URL | `http://127.0.0.1:4777/api` |
| Format | JSON, UTF-8, camelCase fields |
| Auth | None, loopback only local server, bound to 127.0.0.1 |
| Versioning | Unversioned local API, breaking changes ship with the client |
| Pagination | Not applicable, version lists are small and returned whole |
| Idempotency | `Idempotency-Key` header on POST `/documents/{path}/edits`, a repeat key returns the original result without re applying the edit |
| Rate limits | None, single local user, 429 reserved for future use |

Chat zoom and single line mode blocks add no endpoints: both are computed and stored entirely in the client, which is why the three endpoints below are unchanged by those stories.

| Method | Path | Purpose | Story |
|---|---|---|---|
| GET | `/documents/{path}/anchors` | List anchors with their heading paths and source offsets for panel positioning and block stepping | US-1, US-2, US-10 |
| POST | `/documents/{path}/edits` | Apply a surgical edit to a range, bump the version and append a versions row | US-5, US-6, US-7 |
| GET | `/documents/{path}/versions` | Read the version history of a document | US-4, US-8 |

### GET /documents/{path}/anchors

Returns the editable anchors in a document so the client can map a selected passage to a heading path and source offsets. The same list is what single line mode walks forward when it builds a fitted block.

**Auth.** None, loopback only.

**Path and query parameters**

| Name | In | Type | Required | Description |
|---|---|---|---|---|
| path | path | string | Yes | URL encoded document path |
| granularity | query | string | No | `section` or `paragraph`, default `paragraph` |

**Request body**

```json
{}
```

**Response 2xx**

```json
{
  "documentPath": "/home/user/docs/deep-read-fixes.md",
  "granularity": "paragraph",
  "anchors": [
    {
      "anchorId": "a-0094",
      "headingPath": "9. API design",
      "startOffset": 18422,
      "endOffset": 18961
    }
  ]
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 400 | VALIDATION_FAILED | `granularity` is not `section` or `paragraph` |
| 404 | NOT_FOUND | No document at that path |
| 500 | INTERNAL | The markdown could not be parsed |

### POST /documents/{path}/edits

Applies a replacement to a source range, measures the changed share, bumps the version and appends a versions row.

**Auth.** None, loopback only.

**Path and query parameters**

| Name | In | Type | Required | Description |
|---|---|---|---|---|
| path | path | string | Yes | URL encoded document path |
| dryRun | query | boolean | No | When true, returns the computed version and changed share without writing the file |

**Request body**

```json
{
  "anchorId": "a-0094",
  "startOffset": 18422,
  "endOffset": 18961,
  "replacement": "The revised paragraph text.\n",
  "summary": "Clarified anchor fallback behaviour",
  "expectedVersion": "1.3"
}
```

**Response 2xx**

```json
{
  "documentPath": "/home/user/docs/deep-read-fixes.md",
  "version": "1.4",
  "previousVersion": "1.3",
  "bump": "minor",
  "changedShare": 0.041,
  "scope": "9. API design",
  "range": {
    "startOffset": 18422,
    "endOffset": 18961,
    "replacedChars": 539,
    "insertedChars": 512
  },
  "versionsRowAppended": true,
  "dryRun": false
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 400 | VALIDATION_FAILED | Offsets are out of order or outside the document, `replacement` is missing, or `summary` is longer than 120 characters |
| 404 | NOT_FOUND | No document at that path, or `anchorId` is unknown |
| 409 | CONFLICT | `expectedVersion` does not match the document's current version, meaning the file changed since it was read |
| 429 | RATE_LIMITED | Reserved, not currently returned |
| 500 | INTERNAL | The file could not be written, or the splice produced invalid markdown |

### GET /documents/{path}/versions

Returns the parsed version history of a document.

**Auth.** None, loopback only.

**Path and query parameters**

| Name | In | Type | Required | Description |
|---|---|---|---|---|
| path | path | string | Yes | URL encoded document path |
| limit | query | integer | No | Most recent N entries, default all |

**Request body**

```json
{}
```

**Response 2xx**

```json
{
  "documentPath": "/home/user/docs/deep-read-fixes.md",
  "currentVersion": "1.4",
  "headerInSync": true,
  "versions": [
    {
      "version": "1.4",
      "createdAt": "2026-12-22T10:14:02Z",
      "summary": "Clarified anchor fallback behaviour",
      "scope": "9. API design",
      "bump": "minor",
      "changedShare": 0.041
    }
  ]
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 400 | VALIDATION_FAILED | `limit` is not a positive integer |
| 404 | NOT_FOUND | No document at that path |
| 500 | INTERNAL | The versions table exists but could not be parsed |

## 10. Error model

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Human readable message",
    "details": [{ "field": "email", "issue": "must be a valid email" }],
    "requestId": "req_123"
  }
}
```

| HTTP status | Code | Meaning |
|---|---|---|
| 400 | VALIDATION_FAILED | Offsets, summary or query parameters are invalid |
| 401 | UNAUTHENTICATED | Reserved, the local API has no credentials |
| 403 | FORBIDDEN | The document path is outside the directories the reader may write |
| 404 | NOT_FOUND | The document or anchor does not exist |
| 409 | CONFLICT | The document changed since it was read, `expectedVersion` mismatch |
| 429 | RATE_LIMITED | Reserved, not currently returned |
| 500 | INTERNAL | Parse, splice or file write failure |

## 11. Key sequences

### 11.1 Opening the panel anchored to a passage

```mermaid
sequenceDiagram
  participant R as Reader
  participant C as Reader client
  participant L as Layout engine
  participant A as API
  R->>C: Select paragraph, click Edit with agent
  C->>A: GET /documents/{path}/anchors?granularity=paragraph
  A-->>C: anchors with headingPath and offsets
  C->>C: Match selection to nearest anchor
  C->>L: Measure anchor rect and available gutter width
  L-->>C: rect, viewport size, room beside column
  alt Room beside the passage
    C->>C: Position panel beside anchor, highlight passage
  else No room or rect unmeasurable
    C->>C: Use fallback position, highlight passage
  end
  C-->>R: Panel open next to the text being edited
  R->>C: Scroll
  C->>L: Recompute anchor rect, batched per frame
  L-->>C: new rect or off screen
  C-->>R: Panel tracks anchor, or docks with back to passage control
```

### 11.2 Applying an edit and bumping the version

```mermaid
sequenceDiagram
  participant R as Reader
  participant C as Reader client
  participant A as API server
  participant M as Agent model
  participant V as Version service
  participant F as Markdown file
  R->>C: Describe the change
  C->>A: POST /documents/{path}/edits with anchor, range, expectedVersion
  A->>M: Edit prompt with outline and target range
  M-->>A: Replacement text for the range only
  A->>F: Read current content, verify version matches expectedVersion
  F-->>A: content, currentVersion
  A->>V: Measure changed share against pre edit length
  V-->>A: changedShare, bump level
  A->>V: Compute next version from currentVersion and bump
  V-->>A: nextVersion
  A->>F: Splice range, append versions row, sync header Version
  F-->>A: written
  A-->>C: version, bump, changedShare, scope, range
  C-->>R: Updated passage in place, new version shown
```

### 11.3 Backfilling a document with no versions table

```mermaid
sequenceDiagram
  participant A as API server
  participant V as Version service
  participant F as Markdown file
  A->>F: Read document for an edit
  F-->>A: content without a versions section
  A->>V: Parse header Version
  V-->>A: unparseable, treat as 0.0
  A->>V: Build baseline row for pre edit state
  V-->>A: baseline row, note recording the original value
  A->>F: Insert versions section after the summary quote
  A->>F: Apply the edit splice
  A->>V: Measure changed share, compute next version
  V-->>A: nextVersion, bump
  A->>F: Append the edit row, sync header Version
  F-->>A: written with baseline and edit rows
```

### 11.4 Stepping single line mode by a fitted block

```mermaid
sequenceDiagram
  participant R as Reader
  participant C as Reader client
  participant B as Block fitter
  participant L as Layout engine
  R->>C: Toggle single line mode
  C->>C: Mount overlay and transform, column untouched
  C-->>R: Same line breaks, same scroll offset
  R->>C: Press down arrow
  C->>B: Next block from current position, cap 5 sentences
  B->>B: Trim at the nearest structural boundary
  B->>L: Measure enlarged height of the candidate block
  L-->>B: height, usable viewport height
  alt Fits
    B-->>C: Whole block as one step
  else Does not fit
    B->>B: Drop the last sentence, measure again
    B-->>C: Largest fitting block, remainder deferred to the next step
  end
  C-->>R: Block enlarged, announced as one unit
```

## 12. Security and privacy

**Authorization rules per role.** Deep Read is a single user local tool with no accounts, so there are no roles in the usual sense. The two principals are the browser client on loopback and the agent in the terminal, and both act as the user who started the server.

| Principal | May read | May write |
|---|---|---|
| Reader client on 127.0.0.1 | Documents under the configured document directories | The same documents, through the edits endpoint only |
| Agent via the CLI | The same | The same |
| Anything off loopback | Nothing, the server binds 127.0.0.1 | Nothing |

**Path containment.** Every path parameter is resolved and checked to sit inside the configured document roots before any read or write. A path that escapes, including through symlinks, returns 403 FORBIDDEN. This matters more than it did before, because the edits endpoint now writes to two places in the file, the target range and the versions table.

**PII fields and their handling.** The feature introduces no personal data. Version rows carry a version string, a timestamp, a summary of the change, a heading name and a ratio. The reader's edit request text is not stored, and no identity is recorded. The chat zoom level and the last block position are reader preferences in local storage, carrying no content. Document content itself may contain anything the user wrote, and stays on the local disk.

**Model generated text written to disk.** The summary on each version row comes from the model and lands in a markdown table cell. It is stripped of pipes, newlines and backticks and capped at 120 characters, so a long or hostile summary cannot break the table or inject a fenced block into the document.

**Audit logging.** Each applied edit writes one line to the server log with the document path, pre and post version, bump level, changed share and byte range. The versions table in the document is the user facing record. Neither records the request text.

**Retention.** Version rows live in the document for as long as the document does. There is no separate store to purge and no automatic trimming, though a document with hundreds of rows is a signal that a sidecar history would serve better.

## 13. Analytics and telemetry

Deep Read is a local tool with no analytics backend, so these events are emitted to the server log and consumed by the acceptance tests rather than shipped anywhere. They exist to prove the metrics in section 2.

| Event | Trigger | Properties |
|---|---|---|
| `edit_panel_opened` | Agent edit panel mounts | `anchorId`, `headingPath`, `placement` (anchored or fallback), `anchorInViewport`, `viewportWidth`, `zoomLevel` |
| `edit_panel_anchor_lost` | Anchor scrolls out of view while the panel is open | `anchorId`, `dockedEdge`, `scrollDistancePx` |
| `edit_panel_overlap_detected` | Panel box intersects the highlighted passage box, a bug signal that should never fire | `anchorId`, `overlapPx` |
| `edit_applied` | Server finishes writing a spliced edit | `scope`, `replacedChars`, `insertedChars`, `changedShare`, `bump`, `previousVersion`, `version`, `durationMs` |
| `version_bumped` | Version service computes the next version | `previousVersion`, `version`, `bump`, `changedShare`, `ruleThreshold` |
| `version_backfilled` | A versions section is created for a document that lacked one | `previousHeaderValue`, `baselineVersion` |
| `version_header_desync_detected` | Header `Version` does not match the newest row at load | `headerValue`, `newestRowVersion` |
| `edit_version_write_failed` | The edit succeeded but version bookkeeping did not | `reason`, `version` |
| `chat_zoom_changed` | Reader clicks `−` or `+` in the chat panel | `direction`, `chatZoomLevel`, `textZoomLevel` |
| `line_block_advanced` | A fitted block becomes the enlarged step | `sentenceCount`, `fitMs`, `trimmedAtBoundary`, `splitRemainder` |
| `line_block_single_line_fallback` | No sentence fits the usable viewport, the step falls back to one line | `zoomLevel`, `viewportHeight` |
| `line_mode_layout_shift_detected` | Toggling the mode moves the column, a bug signal that should never fire | `shiftPx`, `scrollbarChanged` |

## 14. Rollout plan

**Phases**

| Phase | Content | Exit criterion |
|---|---|---|
| P1 | Version service behind the server, with unit tests for the diff ratio, the 20% threshold and version parsing. Not wired into the edit path. | Tests green, including the boundary cases at exactly 20% and at a malformed header value |
| P2 | Templates gain the versions section. New documents carry it from birth. | All four templates render with a baseline row |
| P3 | Edits endpoint bumps versions and appends rows, behind the `versionHistory` flag, default on for new documents and off for documents lacking a versions section | A week of local use with no edit failures attributable to versioning |
| P4 | Panel anchoring behind the `anchoredEditPanel` flag, default off, then default on after the overlap event stays silent | `edit_panel_overlap_detected` never fires across the test documents, at every zoom step |
| P5 | Backfill on first edit enabled for pre existing documents | Documents in the repo root pick up a versions section on their next edit without manual fixing |
| P6 | Chat panel zoom, sharing the text column's zoom steps and storage | Chat zoom persists across reload and changes nothing in the document column |
| P7 | Single line mode mounted as an overlay, the reflow fixed at its cause | `line_mode_layout_shift_detected` never fires at any zoom step, scroll offset identical across a toggle |
| P8 | Fitted block stepping behind the `fittedLineBlocks` flag, default off, then on | The *In scope* list and a 3 sentence paragraph each read in one press, `line_block_advanced` stays under the 8 ms budget |

**Feature flags**

| Flag | Default | Controls |
|---|---|---|
| `anchoredEditPanel` | Off at first, on after P4 | Panel positioning, falls back to the current top of page behaviour when off |
| `versionHistory` | On for documents with a versions section | Version bumping and row appending, no ops when off |
| `versionBackfill` | Off until P5 | Creating a versions section for documents that lack one |
| `chatZoom` | Off until P6 | The chat panel's `−` / `+` control, chat renders at its fixed size when off |
| `fittedLineBlocks` | Off until P8 | Block stepping in single line mode, one rendered line per step when off |

**Migration and backfill.** Nothing is rewritten in place on disk. Templates change for new documents, existing documents join on their next edit under `versionBackfill`. The repo's own `surgical-edits-technical-prd.md` is the natural first test case, since it currently reads `Version | 0.1` after several revisions. The reader preference store gains a chat zoom key that defaults to the existing text zoom level, so a reader who never touches the new control sees no change.

**Rollback plan.** All parts are independently reversible. Turning `anchoredEditPanel` off restores the current panel position with no data consequences. Turning `versionHistory` off stops bumping and appending, leaving existing version rows in place as inert markdown that still renders correctly. Turning `chatZoom` off returns the chat panel to its fixed size, leaving the stored level unread. Turning `fittedLineBlocks` off returns single line mode to one line per step, keeping the overlay mounting from P7, which is a bug fix and not flagged. Reverting the template change affects only documents created afterwards. No step writes anything that a later revert has to clean up, which is the point of keeping the history in the document rather than a parallel store.

## 15. Dependencies, risks and open questions

| Item | Type | Owner | Status |
|---|---|---|---|
| Surgical edit range mechanics from commit `86a1fc0` | Dependency | Tech lead | Resolved, shipped |
| Reader zoom and font controls from commit `11f3d44` must not break anchoring, and are the source of the zoom steps and storage the chat control reuses | Dependency | Tech lead | Open |
| `server/prompts.ts` edit prompt must carry the heading path so the model can name the scope | Dependency | Tech lead | Open |
| Single line mode behaviour defined in `line-reading-mode-technical-prd.md`, which this document changes the stepping and mounting of | Dependency | Tech lead | Open |
| A character level diff ratio may read as wrong to a human: reformatting a table changes many characters but little meaning | Risk | Product owner | Open |
| The 20% threshold is a guess and may bump major too often on short documents | Risk | Product owner | Open |
| Anchoring on mobile widths may have no good position at all, leaving the fallback as the common case | Risk | Tech lead | Open |
| Long lived documents accumulate version rows until the table dominates the file | Risk | Product owner | Open |
| Sentence segmentation in markdown is fragile: abbreviations, decimals and inline code break naive splitting | Risk | Tech lead | Open |
| Variable step size may cost the reader a steady rhythm, 5 sentences then 1 then 4 | Risk | Product owner | Open |
| The narrowing on mode toggle is a symptom: find whether the mode wraps the column or hides the body scrollbar before writing the fix, or the reflow returns at the next zoom step | Risk | Tech lead | Open |
| Should a dry run edit, or an edit the reader rejects, consume a version number? | Question | Product owner | Open, current answer is no, only applied edits bump |
| Should the version scheme be `major.minor` or full semver with a patch level for one line fixes? | Question | Product owner | Open, this document assumes `major.minor` per the request |
| Should several edits in one session collapse into one version row? | Question | Product owner | Open, current answer is no, one row per applied edit |
| Does the versions table belong in the rendered reader view or only in the file? | Question | Product owner | Open |
| Should the block cap be 5 sentences, or purely "whatever fits"? | Question | Product owner | Open, this draft caps at 5 so a dense short paragraph cannot swallow a whole section |
| Should chat zoom be independent of document zoom, or one shared control for both columns? | Question | Product owner | Open, this draft assumes independent per US-9 |