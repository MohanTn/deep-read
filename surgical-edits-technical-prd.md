# Surgical Edits: Technical PRD

| Field | Value |
|---|---|
| Document type | Technical PRD |
| Status | Draft |
| Version | 0.1 |
| Product owner | To be assigned |
| Tech lead | To be assigned |
| Target release | To be decided |
| Last updated | 2026-12-21 |

> **Summary.** When a reader asks for a small change or a rewrite of one section, Deep Read regenerates the whole file, which is slow, costly and can alter text the reader never asked to touch. The proposed solution is for the model to return only the replacement for a targeted range, and for the server to splice it into the file. Every byte outside that range stays identical, and each edit can be previewed and undone. Success means no unrequested changes and edit time that grows with the size of the change, not the size of the document.

## 1. Problem statement

**Who has the problem.** Readers who refine a long Deep Read document, either from the browser reader or by asking the agent in the terminal.

**What it costs them today**

- **Time.** Fixing one sentence takes about as long as writing the whole document.
- **Tokens.** Output cost grows with document length.
- **Trust.** A rewrite can silently reword, shorten or drop sections that were already correct.
- **Review effort.** The reader has to reread the document to find what changed.

**Evidence.** A direct user report says both small changes and single section rewrites regenerate the entire file. No timing or token data has been collected yet, and the exact code path that causes this still needs to be confirmed.

### The idea in one picture

Think of correcting a printed book. Today we reprint the whole book to fix one typo. With surgical edits we replace only the affected lines.

```mermaid
flowchart LR
  subgraph Today
    A1[Whole document] --> M1[Model] --> B1[Whole new document]
  end
  subgraph Proposed
    A2[Target block and outline] --> M2[Model] --> B2[Replacement block]
    B2 --> S[Server splices it into the file]
  end
```

The key design choice is that **the model never writes the file**. It proposes text, and ordinary code decides where that text goes. A prompt that says "change only this part" is a request, while a splice by code is a guarantee.

## 2. Goals and success metrics

| Goal | Metric | Baseline | Target |
|---|---|---|---|
| Change only what was asked | Edits that alter bytes outside the approved ranges | To be measured | 0% |
| Make small edits fast | Median time from request to preview for a one paragraph edit | To be measured | Under 10 s |
| Reduce cost | Model output tokens divided by tokens in the changed text | To be measured | Under 1.5 |
| Keep edits reliable | Proposals that apply without a retry | Not available | At least 95% |
| Make mistakes cheap | Applied edits that can be undone exactly | To be measured | 100% |

## 3. Scope

**In scope**

- Editing a selected sentence, paragraph, list, table, code block or diagram
- Rewriting one section, including its subsections
- Inserting and deleting blocks
- Small changes in several places, such as renaming a term
- Merging an answer from the reader back into the document
- Preview, apply, discard and undo
- Updating the `deep-read` skill so terminal requests also edit in place

**Out of scope**

- Changing how a new document is first generated
- Real time editing by several people
- A full rich text editor
- Unlimited version history
- Rewriting the whole document, which stays available only when the reader asks for it explicitly

## 4. Personas and user stories

| ID | As a | I want to | So that | Priority |
|---|---|---|---|---|
| US-1 | Reader | change a selected passage | the rest of the document stays as it was | Must |
| US-2 | Reader | rewrite one section | I can improve it without risking other sections | Must |
| US-3 | Reader | preview a change before it is saved | I can reject a bad rewrite | Should |
| US-4 | Reader | undo the last edit | a mistake costs me nothing | Must |
| US-5 | Terminal user | ask the agent for a small change | it edits the existing file in place | Must |

## 5. User flow

```mermaid
flowchart TD
  A[Reader selects text or a section] --> B[Describes the change]
  B --> C{Proposal valid and file unchanged?}
  C -->|Yes| D[Show before and after]
  C -->|No| E[Explain the problem and keep the file as is]
  E --> B
  D --> F{Accept?}
  F -->|Yes| G[Server splices and saves]
  F -->|No| H[Discard proposal]
  G --> I[Highlight the change and offer undo]
```

## 6. Functional requirements

| ID | Requirement | Story | Acceptance criteria |
|---|---|---|---|
| FR-1 | The system must split a document into addressable blocks and sections without changing the source. | US-1 | Given any document, when it is split and joined again, then the result is byte for byte identical. |
| FR-2 | The system must send the model only the target range, the heading outline and nearby context. | US-1 | Given a paragraph edit, when the prompt is built, then unrelated sections are absent from it. |
| FR-3 | The system must replace only the target range. | US-1 | Given a selected paragraph, when the edit is applied, then all bytes before and after it are unchanged. |
| FR-4 | The system must treat a section as its heading through to the next heading of the same or higher level. | US-2 | Given section 6 is rewritten, when the edit is applied, then sections 5 and 7 are unchanged. |
| FR-5 | The system must keep the template structure during a rewrite. | US-2 | Given a proposal renames a `##` heading or changes table columns without being asked, when validated, then it is rejected. |
| FR-6 | The system must support several small operations in one proposal. | US-1 | Given a rename request, when the proposal returns, then each occurrence is a separate operation and all apply or none do. |
| FR-7 | The system must show the change before saving. | US-3 | Given a valid proposal, when it is shown, then the file on disk has not changed yet. |
| FR-8 | The system must refuse to apply a stale proposal. | US-1 | Given the file changed after the proposal was made, when the reader applies it, then the response is `CONFLICT` and nothing is written. |
| FR-9 | The system must undo an applied edit. | US-4 | Given the latest edit was applied, when the reader undoes it, then the previous content is restored exactly. |
| FR-10 | The skill must instruct the agent to edit existing files with targeted replacements. | US-5 | Given an existing document, when the user asks for a small change, then the agent does not rewrite the whole file. |
| FR-11 | The system must never fall back to full regeneration on its own. | US-2 | Given a proposal fails validation twice, when handling ends, then an error is shown and the file is unchanged. |

### The three kinds of edit

| Kind | Example request | Target chosen by | Model returns |
|---|---|---|---|
| Block | "Make this paragraph simpler" | The reader's selection | New text for that block |
| Section | "Rewrite section 4" | The heading | New text for that section |
| Scattered | "Rename user to member everywhere" | The model, then checked by the server | A list of exact find and replace pairs |

For scattered edits, each `find` string must match exactly once within its named block. A string that matches zero times or twice is rejected, because the server would have to guess.

## 7. Non-functional requirements

| ID | Category | Requirement | Target |
|---|---|---|---|
| NFR-1 | Performance | Server time to split, validate and splice, excluding the model | p95 under 100 ms for a 200 KB document |
| NFR-2 | Availability | A model failure must not affect reading | Reader stays usable in 100% of failure tests |
| NFR-3 | Reliability | Writes must be atomic (temporary file, then rename) | No partial files after a forced stop |
| NFR-4 | Security | Edits can only reach registered documents | No file paths accepted from the client |
| NFR-5 | Privacy | Send the model the least content needed | Target range, outline and adjacent blocks by default |
| NFR-6 | Accessibility | Preview and undo must work by keyboard and not rely on color alone | WCAG 2.1 AA |
| NFR-7 | Compliance | Add no new external service or data processor | Zero new destinations |

## 8. Data schema

These are proposed logical records. Blocks are computed from the markdown when needed, so the markdown file remains the single source of truth.

```mermaid
erDiagram
  DOCUMENT ||--o{ BLOCK : contains
  DOCUMENT ||--o{ EDIT : receives
  EDIT ||--|{ EDIT_OPERATION : has
  EDIT ||--o| REVISION : creates
  BLOCK ||--o{ EDIT_OPERATION : targeted_by
  DOCUMENT {
    string id PK
    string content_hash
    timestamp updated_at
  }
  BLOCK {
    string id PK
    string document_id FK
    string type
    int start_offset
    int end_offset
  }
  EDIT {
    string id PK
    string document_id FK
    string base_hash
    string status
  }
  EDIT_OPERATION {
    string id PK
    string edit_id FK
    string block_id FK
    string kind
    string new_text
  }
  REVISION {
    string id PK
    string edit_id FK
    string previous_content
  }
```

### DOCUMENT

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| id | string | Yes | Unique | Existing document identifier |
| contentHash | string | Yes | SHA-256 | Detects that the file has changed |
| updatedAt | timestamp | Yes | ISO 8601 | Last write time |

### BLOCK

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| id | string | Yes | Unique within one content hash | Position and content based identifier |
| documentId | string | Yes | References DOCUMENT | Owning document |
| type | string | Yes | heading, paragraph, list, table, code or quote | Markdown block kind |
| startOffset | int | Yes | 0 or more | Start of the range |
| endOffset | int | Yes | Greater than startOffset | End of the range, exclusive |

### EDIT

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| id | string | Yes | Unique | Proposal identifier |
| documentId | string | Yes | References DOCUMENT | Document being edited |
| baseHash | string | Yes | SHA-256 | Content the proposal was built from |
| instruction | string | Yes | 1 to 4000 characters | What the reader asked for |
| status | string | Yes | proposed, applied, discarded or reverted | Lifecycle state |

### EDIT_OPERATION

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| id | string | Yes | Unique | Operation identifier |
| editId | string | Yes | References EDIT | Parent proposal |
| blockId | string | Yes | References BLOCK | Target block |
| kind | string | Yes | replace, insertAfter or delete | What to do |
| find | string | No | Must match exactly once in the block | Narrows a replacement to part of a block |
| newText | string | No | Required unless kind is delete | Replacement or inserted markdown |

### REVISION

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| id | string | Yes | Unique | Revision identifier |
| editId | string | Yes | References EDIT | Edit that replaced this content |
| previousContent | string | Yes | Full snapshot | Content restored by undo |
| appliedHash | string | Yes | SHA-256 | Content expected on disk before undo |

### Indexes

No database is needed. Keep an in-memory map from document ID to its pending proposal and latest revisions. Keep the last 20 revisions per document.

### Migrations

Existing markdown files need no conversion because block IDs are computed on read. Revision history starts with the first edit after release.

## 9. API design

All endpoints below are proposed. Existing routes should be checked before these are added.

| Convention | Value |
|---|---|
| Base URL | `http://127.0.0.1:4777/api` |
| Format | JSON, UTF-8, camelCase fields |
| Auth | No new scheme. Same access control as the existing server |
| Versioning | None, because the client and server ship together |
| Pagination | None, because block lists belong to a single document |
| Idempotency | Applying an already applied edit returns the original result |
| Rate limits | One proposal in progress per document, otherwise 429 with Retry-After |

| Method | Path | Purpose | Story |
|---|---|---|---|
| GET | /documents/{documentId}/blocks | List editable blocks | US-1 |
| POST | /documents/{documentId}/edits | Propose an edit | US-1, US-2, US-3 |
| POST | /documents/{documentId}/edits/{editId}/applications | Apply a proposal | US-3 |
| DELETE | /documents/{documentId}/edits/{editId} | Discard a proposal | US-3 |
| POST | /documents/{documentId}/reversions | Undo the latest edit | US-4 |

### GET /documents/{documentId}/blocks

Returns the block map used to turn a selection into a target.

**Auth:** Existing server access control

**Path and query parameters**

| Name | In | Type | Required | Description |
|---|---|---|---|---|
| documentId | path | string | Yes | Document to read |

**Request body**

```json
{}
```

**Response 2xx**

```json
{
  "contentHash": "sha256-9f2c",
  "blocks": [{ "id": "b12", "type": "paragraph", "startOffset": 840, "endOffset": 1012 }]
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 404 | NOT_FOUND | Document does not exist |
| 500 | INTERNAL | File cannot be read |

### POST /documents/{documentId}/edits

Asks the model for a change and validates it without writing the file.

**Auth:** Existing server access control

**Path and query parameters**

| Name | In | Type | Required | Description |
|---|---|---|---|---|
| documentId | path | string | Yes | Document to edit |

**Request body**

```json
{
  "baseHash": "sha256-9f2c",
  "instruction": "Explain this with a simpler example",
  "target": { "kind": "block", "blockId": "b12" }
}
```

**Response 2xx**

```json
{
  "editId": "edit_7",
  "status": "proposed",
  "operations": [
    { "blockId": "b12", "kind": "replace", "oldText": "Old paragraph.", "newText": "New paragraph." }
  ]
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 400 | VALIDATION_FAILED | Instruction or target is invalid |
| 404 | NOT_FOUND | Document or block does not exist |
| 409 | CONFLICT | `baseHash` is out of date |
| 429 | RATE_LIMITED | A proposal is already in progress |
| 502 | MODEL_OUTPUT_INVALID | Model output fails validation twice |

### POST /documents/{documentId}/edits/{editId}/applications

Splices an accepted proposal into the file.

**Auth:** Existing server access control

**Path and query parameters**

| Name | In | Type | Required | Description |
|---|---|---|---|---|
| documentId | path | string | Yes | Document to edit |
| editId | path | string | Yes | Proposal to apply |

**Request body**

```json
{}
```

**Response 2xx**

```json
{ "editId": "edit_7", "status": "applied", "contentHash": "sha256-41ab" }
```

**Errors**

| Status | Code | When |
|---|---|---|
| 404 | NOT_FOUND | Proposal does not exist |
| 409 | CONFLICT | File changed or proposal was discarded |
| 500 | INTERNAL | Write fails, leaving the original file |

### DELETE /documents/{documentId}/edits/{editId}

Discards a proposal that has not been applied.

**Auth:** Existing server access control

**Path and query parameters**

| Name | In | Type | Required | Description |
|---|---|---|---|---|
| documentId | path | string | Yes | Owning document |
| editId | path | string | Yes | Proposal to discard |

**Request body**

```json
{}
```

**Response 2xx**

```json
{ "editId": "edit_7", "status": "discarded" }
```

**Errors**

| Status | Code | When |
|---|---|---|
| 404 | NOT_FOUND | Proposal does not exist |
| 409 | CONFLICT | Proposal was already applied |

### POST /documents/{documentId}/reversions

Restores the content from before the latest applied edit.

**Auth:** Existing server access control

**Path and query parameters**

| Name | In | Type | Required | Description |
|---|---|---|---|---|
| documentId | path | string | Yes | Document to restore |

**Request body**

```json
{ "editId": "edit_7" }
```

**Response 2xx**

```json
{ "editId": "edit_7", "status": "reverted", "contentHash": "sha256-9f2c" }
```

**Errors**

| Status | Code | When |
|---|---|---|
| 404 | NOT_FOUND | No revision exists for the edit |
| 409 | CONFLICT | A later change would be overwritten |
| 500 | INTERNAL | Write fails, leaving the current file |

## 10. Error model

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Human readable message",
    "details": [{ "field": "target.blockId", "issue": "block does not exist" }],
    "requestId": "req_123"
  }
}
```

| HTTP status | Code | Meaning |
|---|---|---|
| 400 | VALIDATION_FAILED | Request body or parameters are invalid |
| 401 | UNAUTHENTICATED | Missing or invalid credentials, where the server requires them |
| 403 | FORBIDDEN | Access to the document is not allowed |
| 404 | NOT_FOUND | Document, block, proposal or revision does not exist |
| 409 | CONFLICT | The file or proposal is no longer in the expected state |
| 429 | RATE_LIMITED | A proposal is already running |
| 500 | INTERNAL | Unexpected server error |
| 502 | MODEL_OUTPUT_INVALID | The model did not return a usable edit |

## 11. Key sequences

### Propose and apply an edit

```mermaid
sequenceDiagram
  participant R as Reader
  participant A as API
  participant M as Model
  participant F as Markdown file
  R->>A: Instruction, target, baseHash
  A->>F: Read content and check hash
  A->>M: Target range, outline, neighbors
  M-->>A: Replacement text only
  A->>A: Validate structure and matches
  A-->>R: Before and after preview
  R->>A: Apply
  A->>F: Check hash again
  A->>F: Save revision, splice, write atomically
  A-->>R: New contentHash
```

### File changes before apply

```mermaid
sequenceDiagram
  participant R as Reader
  participant A as API
  participant T as Terminal agent
  participant F as Markdown file
  R->>A: Request proposal
  A-->>R: Proposal based on hash H1
  T->>F: Edit file, hash becomes H2
  R->>A: Apply proposal
  A->>F: Read current hash
  A-->>R: 409 CONFLICT, ask to propose again
```

### Undo

```mermaid
sequenceDiagram
  participant R as Reader
  participant A as API
  participant S as Revision store
  participant F as Markdown file
  R->>A: Undo edit_7
  A->>S: Load revision
  A->>F: Confirm hash matches appliedHash
  A->>F: Restore previous content atomically
  A-->>R: Restored contentHash
```

## 12. Security and privacy

- **Authorization.** There are no new roles. Anyone allowed to change a document through the existing server can edit it. Because the project allows network access, confirm who can reach these write endpoints before release.
- **Untrusted content.** Document text goes into the prompt as data. The model has no file access for edits, and code limits writes to the approved ranges.
- **Rendering.** Proposed markdown goes through the same safe rendering as existing documents.
- **PII.** Documents may contain personal data. Sending smaller context reduces exposure.
- **Audit logging.** Log edit ID, document ID, status and size. Do not log instructions or document text.
- **Retention.** Keep the last 20 revisions per document. Remove them when the document is deleted. Note that snapshots keep deleted text until they expire.

## 13. Analytics and telemetry

Events are recorded locally only.

| Event | Trigger | Properties |
|---|---|---|
| edit_proposed | A valid proposal is returned | targetKind, durationMs, outputChars, changedChars, retryCount |
| edit_failed | A proposal cannot be produced | targetKind, errorCode |
| edit_applied | A proposal is written | editId, operationCount, outsideRangeChanged |
| edit_discarded | The reader rejects a preview | editId, targetKind |
| edit_reverted | The reader undoes an edit | editId, secondsSinceApply |

## 14. Rollout plan

| Phase | Delivers | Exit check |
|---|---|---|
| 0. Confirm and measure | Find where full regeneration happens (start with `server/prompts.ts`, `server/index.ts`, `server/docStore.ts` and `skill/SKILL.md`) and record baselines | Cause reproduced |
| 1. Skill fix | Terminal requests use targeted file replacements | A one line request changes only that line |
| 2. Splice engine | Block splitting, validation and atomic writes with unit tests | Round trip and untouched byte tests pass |
| 3. Reader edits | Block and section edits, preview and undo | Acceptance criteria verified in the browser |
| 4. Scattered edits | Multi operation proposals | All or nothing behavior verified |

- **Feature flag.** `DEEPREAD_SURGICAL_EDITS`, off until phase 3 passes, then on by default.
- **Migration and backfill.** None needed.
- **Rollback.** Turn off the flag to restore current behavior. Markdown files stay readable because their format does not change.

Phase 1 is small and helps terminal users early. Its limit is that it relies on the agent following instructions, so it does not give the guarantee that phase 2 provides for reader edits.

## 15. Dependencies, risks and open questions

| Item | Type | Owner | Status |
|---|---|---|---|
| A markdown parser that reports source positions | Dependency | Tech lead | Open |
| The exact cause of full regeneration is not yet confirmed | Risk | Tech lead | Open |
| A local rewrite may contradict text elsewhere, so the model should report related sections without editing them | Risk | Product owner | Open |
| Selected rendered text may not map cleanly to source markdown, so target the whole enclosing block | Risk | Tech lead | Open |
| Nested code fences and tables may split incorrectly | Risk | Tech lead | Open |
| Should preview be required, or can small edits apply at once with undo? | Question | Product owner | Open |
| Should revision history survive a server restart? | Question | Tech lead | Open |
| Who can reach write endpoints when network access is enabled? | Question | Tech lead | Open |