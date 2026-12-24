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

```diff
+ edit a block, a section, or scattered places
+ preview, apply, discard, undo
- first generation of a document
- multi-user editing
- undo after a server restart
```

## 2. Architecture

```mermaid
flowchart LR
  UI[Edit panel] --> API[index.ts]
  API --> ES[edits.ts]
  ES --> AG[agent.ts]
  ES --> SP[splice.ts]
  ES --> DS[(docStore.ts)]
```

## 3. Types

```ts
type Target =
  | { kind: "block" | "section"; blockId: string }
  | { kind: "scattered" }

type Operation = {
  blockId: string
  kind: "replace" | "insertAfter" | "delete"
  find?: string      // exactly 1 match in the block
  newText?: string   // required unless delete
}

type Proposal = {
  editId: string
  status: "proposed" | "applied" | "discarded" | "reverted"
  baseHash: string   // hash of the source it was built from
  operations: Operation[]
}

type Revision = { editId: string; previousContent: string; appliedHash: string } // memory, last 20 per doc
```

## 4. API

```http
GET    /api/docs/:id/blocks                         -> 200 { contentHash, blocks[] }
POST   /api/docs/:id/edits                          -> 200 Proposal
       { baseHash, instruction, target }
POST   /api/docs/:id/edits/:editId/applications     -> 200 { editId, status, contentHash }
DELETE /api/docs/:id/edits/:editId                  -> 200 { editId, status }
POST   /api/docs/:id/reversions                     -> 200 { editId, status, contentHash }
       { editId }
```

| Error | Status | Thrown when |
|---|---|---|
| VALIDATION_FAILED | 400 | bad instruction, target or baseHash |
| NOT_FOUND | 404 | no such doc, block, edit or revision |
| CONFLICT | 409 | hash or status mismatch |
| RATE_LIMITED | 429 | proposal already running for the doc |
| INTERNAL | 500 | splice check failed |
| MODEL_OUTPUT_INVALID | 502 | 2 bad answers |

## 5. Logic

### propose

```text
propose(docId, { baseHash, instruction, target }):
  require 1 <= len(instruction) <= 4000   else VALIDATION_FAILED
  require hash(doc) == baseHash           else CONFLICT
  require target exists                   else NOT_FOUND
  require no proposal running for docId   else RATE_LIMITED

  repeat 2 times:
    answer = model(target, outline, neighbours, problems)
    ops, problems = parse(answer)
    if no problems and ops resolve: break
  else: MODEL_OUTPUT_INVALID

  require hash(reload doc) == baseHash    else CONFLICT
  discard older open proposals
  return Proposal(ops)                    // nothing written
```

### apply

```text
apply(docId, editId):
  if applied: return first result         // idempotent
  require status == proposed              else CONFLICT
  require hash(doc) == baseHash           else CONFLICT

  next = splice(doc, ops)
  require bytes outside ops unchanged     else INTERNAL
  save(next)
  revisions.push(doc, hash(next))
```

### revert

```text
revert(docId, editId):
  rev = revisions.find(editId)            else NOT_FOUND
  require hash(doc) == rev.appliedHash    else CONFLICT
  save(rev.previousContent)
```

## 6. Acceptance criteria

| ID | When | Then |
|---|---|---|
| AC-1 | apply a block edit | other bytes identical |
| AC-2 | rewrite section 6 | sections 5 and 7 identical |
| AC-3 | propose | file unchanged |
| AC-4 | file changed before apply | 409, no write |
| AC-5 | apply twice | same result, 1 revision |
| AC-6 | one bad op in a batch | nothing applied |
| AC-7 | model fails twice | 502, file unchanged |
| AC-8 | revert | original bytes restored |

## 7. Decisions and open questions

| Item | Choice | Because |
|---|---|---|
| Who writes the file | server | a prompt cannot guarantee untouched bytes |
| Conflict check | content hash | also catches terminal edits |
| Undo history on disk | **open** | today a restart clears it |
