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

## 1. Overview

```mermaid
flowchart LR
  P[S1 Propose] --> Q{Accept?}
  Q -->|yes| A[S2 Apply]
  Q -->|no| D[Discard]
  A --> U[S3 Undo]
```

| Slice | Delivers | Depends on | Code |
|---|---|---|---|
| S1 | preview of a change | - | `propose()` |
| S2 | change saved | S1 | `apply()` |
| S3 | change undone | S2 | `revert()` |

**Not included:** first generation, multi-user editing, undo after a restart.

## 2. Shared contract

```ts
type Operation = { blockId: string; kind: "replace" | "insertAfter" | "delete"; find?: string; newText?: string }
type Proposal  = { editId: string; status: Status; baseHash: string; operations: Operation[] }
type Status    = "proposed" | "applied" | "discarded" | "reverted"
type ApiError  = { error: { code: string; message: string; details: { issue: string }[]; requestId: string } }
```

## 3. Slices

### S1 Propose

```http
POST /api/docs/:id/edits
{ "baseHash": "9f2c", "instruction": "Simplify", "target": { "kind": "block", "blockId": "b12" } }
-> 200 Proposal | 400 | 404 | 409 | 429 | 502
```

```mermaid
flowchart LR
  A[Check input and hash] --> B[Ask model]
  B --> C{Valid?}
  C -->|no, 1st try| B
  C -->|no, 2nd try| E[502]
  C -->|yes| D[Return preview]
```

```text
check input, hash, target, not running
repeat 2 times: ops = parse(model(target, outline, neighbours, problems))
check hash again          // the file may change while the model works
discard older open proposals
return Proposal(ops)
```

- [ ] File is unchanged.
- [ ] `hash != baseHash` gives 409.
- [ ] Second request for the same doc while one runs gives 429.
- [ ] Two bad answers give 502.

### S2 Apply

```http
POST /api/docs/:id/edits/:editId/applications
-> 200 { editId, status, contentHash } | 404 | 409 | 500
```

```mermaid
flowchart LR
  A[Check status and hash] --> B[Splice]
  B --> C{Outside bytes equal?}
  C -->|no| E[500, no write]
  C -->|yes| D[Save, keep revision]
```

```text
if applied: return first result
check status == proposed, hash == baseHash
next = splice(doc, ops)   // all or none
check outside bytes equal
save(next), revisions.push(doc, hash(next))
```

- [ ] Bytes outside the target are identical.
- [ ] One bad operation applies nothing.
- [ ] Applying twice creates 1 revision.

### S3 Undo

```http
POST /api/docs/:id/reversions
{ "editId": "edit_7" }
-> 200 { editId, status, contentHash } | 400 | 404 | 409
```

```mermaid
flowchart LR
  A[Find revision] --> B{Hash equals appliedHash?}
  B -->|no| C[409]
  B -->|yes| D[Restore previousContent]
```

- [ ] Original bytes are restored.
- [ ] A later change gives 409.
- [ ] Only the last 20 revisions per doc are kept.

## 4. Decisions and open questions

| Item | Choice | Because |
|---|---|---|
| Who writes the file | server | a prompt cannot guarantee untouched bytes |
| Conflict check | content hash | also catches terminal edits |
| Undo history on disk | **open** | today a restart clears it |
