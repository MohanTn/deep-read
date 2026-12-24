# Surgical Edits: Technical PRD

| Field | Value |
|---|---|
| Document type | Technical PRD |
| Status | Draft |
| Version | 0.1 |
| Code | `server/edits.ts`, `server/splice.ts` |
| Last updated | 2026-12-23 |

> **Summary.** The model returns only replacement text. The server splices it in, so bytes outside the target never change.

## Versions

| Version | Date | Change | Scope | Bump |
|---|---|---|---|---|
| 0.1 | 2026-12-23 | Initial draft | whole document | - |

## 1. Scope

```mermaid
flowchart LR
  subgraph IN[In scope]
    I1[Block, section, scattered edits]
    I2[Preview, apply, discard, undo]
  end
  subgraph OUT[Out of scope]
    O1[First generation]
    O2[Multi-user editing]
    O3[Undo after restart]
  end
```

## 2. System map

```mermaid
flowchart LR
  UI[Edit panel] -->|HTTP| API[index.ts]
  API --> ES[edits.ts]
  ES -->|target, outline, neighbours| AG[agent.ts]
  AG -->|new text only| ES
  ES -->|resolve and splice| SP[splice.ts]
  ES -->|load and save| DS[(docStore.ts)]
  ES --> RV[(revisions, memory, last 20)]
```

## 3. Lifecycle

```mermaid
stateDiagram-v2
  [*] --> proposed: propose
  proposed --> applied: apply
  proposed --> discarded: discard or newer proposal
  applied --> reverted: revert
  discarded --> [*]
  reverted --> [*]
```

## 4. Data

```mermaid
erDiagram
  DOCUMENT ||--o{ PROPOSAL : receives
  PROPOSAL ||--|{ OPERATION : has
  PROPOSAL ||--o| REVISION : creates
  PROPOSAL {
    string editId PK
    string baseHash "hash of the source"
    string status
  }
  OPERATION {
    string blockId FK
    string kind "replace, insertAfter, delete"
    string find "optional, exactly 1 match"
    string newText "required unless delete"
  }
  REVISION {
    string editId FK
    string previousContent
    string appliedHash
  }
```

## 5. Flows

### 5.1 Propose

```mermaid
sequenceDiagram
  participant UI
  participant S as edits.ts
  participant M as Model
  participant D as docStore
  UI->>S: POST /api/docs/:id/edits
  S->>D: load
  alt hash differs from baseHash
    S-->>UI: 409 CONFLICT
  else proposal already running
    S-->>UI: 429 RATE_LIMITED
  end
  loop at most 2 attempts
    S->>M: target, outline, neighbours, problems
    M-->>S: new text
    S->>S: parse and resolve
  end
  alt still invalid
    S-->>UI: 502 MODEL_OUTPUT_INVALID
  else valid
    S->>D: reload, check hash again
    S-->>UI: 200 Proposal
  end
```

- [ ] **AC-1** Propose never writes the file.
- [ ] **AC-2** Two bad answers give 502, file unchanged.

### 5.2 Apply

```mermaid
flowchart TD
  A[POST .../edits/:editId/applications] --> B{Status?}
  B -->|applied| R[Return first result]
  B -->|discarded or reverted| C1[409]
  B -->|proposed| C{Hash equals baseHash?}
  C -->|no| C1
  C -->|yes| D[Splice all operations]
  D --> E{Outside bytes equal?}
  E -->|no| F[500, no write]
  E -->|yes| G[Save, keep revision] --> H[200]
```

- [ ] **AC-3** Bytes outside the target are identical.
- [ ] **AC-4** All operations apply, or none.
- [ ] **AC-5** Applying twice creates 1 revision.

### 5.3 Undo

```mermaid
flowchart TD
  A[POST /api/docs/:id/reversions] --> B{Revision exists?}
  B -->|no| C[404]
  B -->|yes| D{Hash equals appliedHash?}
  D -->|no| E[409]
  D -->|yes| F[Save previousContent] --> G[200]
```

- [ ] **AC-6** Undo restores the original bytes.
- [ ] **AC-7** Undo never overwrites a later change.

## 6. Decisions

```mermaid
flowchart LR
  Q1{Who writes the file?} -->|chosen| A1[Server: bytes guaranteed]
  Q1 -.->|rejected| A2[Model: only a request]
  Q2{Detect conflicts?} -->|chosen| B1[Hash: catches terminal edits]
  Q2 -.->|rejected| B2[Lock: agents ignore it]
```

## 7. Open questions

- [ ] Keep undo history on disk? A restart clears it today.
