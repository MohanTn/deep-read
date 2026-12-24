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

## 1. Full algorithm

`T1` to `T5` mark the ticket that adds each step, one colour per ticket.

### Diagram

```mermaid
flowchart TD
  S([Edit request]) --> H[T2: check hash, else 409]:::t2
  H --> L1[T1: locate block]:::t1
  H --> L4[T4: locate section]:::t4
  H --> L5[T5: list all blocks]:::t5
  L1 --> M[T1: ask model]:::t1
  L4 --> M
  L5 --> M
  M --> V[T2: validate, else 502]:::t2
  V -->|retry once| M
  V --> P[T1: show preview]:::t1
  P -->|cancel| D[T2: discard]:::t2
  P -->|accept| H2[T2: check hash again, else 409]:::t2
  H2 --> SP[T1: splice]:::t1
  SP --> O[T2: outside bytes equal, else 500]:::t2
  O --> W[T1: save]:::t1
  W --> R[T3: keep revision]:::t3
  R -->|undo| U[T3: restore, else 409]:::t3
  classDef t1 fill:#1b7f3b,stroke:#1b7f3b,color:#fff
  classDef t2 fill:#b45309,stroke:#b45309,color:#fff
  classDef t3 fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  classDef t4 fill:#7e22ce,stroke:#7e22ce,color:#fff
  classDef t5 fill:#be185d,stroke:#be185d,color:#fff
```

### Pseudo code

```text
propose(docId, baseHash, instruction, target):
  require instruction and target valid     else 400      # T1
  doc = load(docId)                        else 404      # T1
  require hash(doc) == baseHash            else 409      # T2
  range = locate(doc, target)              else 404      # T1
  require no proposal running for docId    else 429      # T2
  ops = parse(model(range, instruction))                 # T1
  problems = validate(ops)                               # T2
  if problems: ask once more with problems else 502      # T2
  require hash(load(docId)) == baseHash    else 409      # T2
  discard older open proposals of docId                  # T2
  return Proposal(ops)                                   # T1

apply(docId, editId):
  edit = proposals.get(editId)             else 404      # T1
  if edit.status == applied: return first result         # T2
  require edit.status == proposed          else 409      # T2
  doc = load(docId)                        else 404      # T1
  require hash(doc) == edit.baseHash       else 409      # T2
  next = splice(doc, edit.ops)                           # T1
  require bytes outside ops unchanged      else 500      # T2
  save(next), edit.status = applied                      # T1
  revisions.push(editId, doc, hash(next)), keep last 20  # T3
  return hash(next)                                      # T1

discard(docId, editId):                                  # T2
  require edit.status != applied           else 409      # T2
  edit.status = discarded                                # T2

revert(docId, editId):                                   # T3
  rev = revisions.get(editId)              else 404      # T3
  require hash(load(docId)) == rev.appliedHash else 409  # T3
  save(rev.previousContent), edit.status = reverted      # T3

locate(doc, target):
  block:     the block itself                            # T1
  section:   heading up to next same or higher heading   # T4
  scattered: every block, labelled with its id           # T5

validate(ops):
  not empty, no open code fence                          # T2
  section:   same H1, H2 and table columns               # T4
  scattered: each find matches once, no overlaps         # T5
```

## 2. Shared contract

```ts
type Proposal = {                          // T1
  editId: string
  status: "proposed" | "applied"           // T1
        | "discarded"                      // T2
        | "reverted"                       // T3
  baseHash: string                         // hash of the source it was built from
  operations: Operation[]
}

type Operation = {                         // T1
  blockId: string
  kind: "replace"                          // T1
      | "insertAfter" | "delete"           // T5
  find?: string                            // T5, exactly 1 match in the block
  newText?: string                         // required unless delete
}

type Revision = {                          // T3, in memory
  editId: string
  previousContent: string
  appliedHash: string
}

type ApiError = { error: { code: string; message: string; details: { issue: string }[]; requestId: string } }
```

```text
GET    /api/docs/:id/blocks                     -> 200 | 404                          # T1
POST   /api/docs/:id/edits                      -> 200 | 400 | 404 | 409 | 429 | 502  # T1, T2
POST   /api/docs/:id/edits/:editId/applications -> 200 | 404 | 409 | 500              # T1, T2
DELETE /api/docs/:id/edits/:editId              -> 200 | 404 | 409                    # T2
POST   /api/docs/:id/reversions                 -> 200 | 400 | 404 | 409              # T3
```

## 3. Ticket plan

Build top to bottom. You can stop after any ticket and still have a working feature.

| Ticket | Reader can now | Extends | Touches | Release |
|---|---|---|---|---|
| T1 Edit one block | preview and save a change to one block | - | `edits.ts`, `splice.ts`, `index.ts`, edit panel | flag off |
| T2 Reject unsafe edits | trust that a stale or broken edit is never saved | T1 | `edits.ts`, `splice.ts` | flag on |
| T3 Undo | take back a saved edit | T2 | `edits.ts`, `index.ts`, edit panel | on |
| T4 Edit a section | rewrite a heading and all below it | T3 | `edits.ts`, `splice.ts`, `prompts.ts` | on |
| T5 Scattered edits | rename a term everywhere at once | T4 | `edits.ts`, `splice.ts`, `prompts.ts` | on |

**Not included:** first generation, multi-user editing, undo after a restart.

## 4. Tickets

Green is new in the ticket. Every ticket also keeps all earlier acceptance criteria passing.

### T1 Edit one block

```mermaid
flowchart LR
  L[Locate block]:::new --> M[Ask model]:::new --> P[Show preview]:::new --> SP[Splice]:::new --> W[Save]:::new
  classDef new fill:#1b7f3b,stroke:#1b7f3b,color:#fff
```

**Entity**

```diff
+ Proposal {
+   editId: string
+   status: "proposed" | "applied"
+   baseHash: string
+   operations: Operation[]
+ }
+ Operation {
+   blockId: string
+   kind: "replace"
+   newText: string
+ }
```

**Endpoint**

```diff
+ GET /api/docs/:id/blocks
+   response 200 { contentHash, blocks[] }

+ POST /api/docs/:id/edits
+   request { baseHash, instruction, target: { kind: "block", blockId } }
+   response 200 Proposal

+ POST /api/docs/:id/edits/:editId/applications
+   response 200 { editId, status, contentHash }
```

**Logic**

```diff
+ propose(docId, baseHash, instruction, target):
+   require instruction and target valid     else 400
+   doc = load(docId)                        else 404
+   range = locate(doc, target)              else 404
+   ops = parse(model(range, instruction))
+   return Proposal(ops)
+
+ apply(docId, editId):
+   edit = proposals.get(editId)             else 404
+   doc = load(docId)                        else 404
+   next = splice(doc, edit.ops)
+   save(next), edit.status = applied
+   return hash(next)
+
+ locate(doc, target):
+   block:     the block itself
```

- [ ] Propose leaves the file unchanged.
- [ ] Apply changes only the target block.
- [ ] The model gets the block, outline and neighbours, not the whole document.

### T2 Reject unsafe edits

```mermaid
flowchart LR
  H{Hash matches?}:::new --> M[Ask model] --> V{Valid?}:::new
  V -->|retry once| M
  V --> P[Show preview] --> H2{Hash still matches?}:::new --> SP[Splice] --> O{Outside bytes equal?}:::new --> W[Save]
  P --> D[Discard]:::new
  classDef new fill:#1b7f3b,stroke:#1b7f3b,color:#fff
```

**Entity**

```diff
  Proposal {
    editId: string
-   status: "proposed" | "applied"
+   status: "proposed" | "applied" | "discarded"   // old values unchanged
  }
```

**Endpoint**

```diff
+ DELETE /api/docs/:id/edits/:editId
+   response 200 { editId, status: "discarded" }
```

**Logic**

```diff
  propose(docId, baseHash, instruction, target):
    doc = load(docId)                        else 404
+   require hash(doc) == baseHash            else 409
    range = locate(doc, target)              else 404
+   require no proposal running for docId    else 429
    ops = parse(model(range, instruction))
+   problems = validate(ops)
+   if problems: ask once more with problems else 502
+   require hash(load(docId)) == baseHash    else 409
+   discard older open proposals of docId
    return Proposal(ops)

  apply(docId, editId):
    edit = proposals.get(editId)             else 404
+   if edit.status == applied: return first result
+   require edit.status == proposed          else 409
    doc = load(docId)                        else 404
+   require hash(doc) == edit.baseHash       else 409
    next = splice(doc, edit.ops)
+   require bytes outside ops unchanged      else 500
    save(next), edit.status = applied

+ discard(docId, editId):
+   require edit.status != applied           else 409
+   edit.status = discarded
+
+ validate(ops):
+   not empty, no open code fence
```

- [ ] File changed before apply: 409, no write.
- [ ] Second proposal while one runs: 429.
- [ ] Two bad model answers: 502, no write.
- [ ] Apply twice: same result, one write.
- [ ] Apply after discard: 409.

### T3 Undo

```mermaid
flowchart LR
  W[Save] --> R[Keep revision]:::new --> U{Hash equals appliedHash?}:::new
  U -->|yes| B[Restore previous content]:::new
  U -->|no| X[409]:::new
  classDef new fill:#1b7f3b,stroke:#1b7f3b,color:#fff
```

**Entity**

```diff
  Proposal {
    editId: string
-   status: "proposed" | "applied" | "discarded"
+   status: "proposed" | "applied" | "discarded" | "reverted"   // old values unchanged
  }
+ Revision {
+   editId: string
+   previousContent: string
+   appliedHash: string
+ }
```

**Endpoint**

```diff
+ POST /api/docs/:id/reversions
+   request { editId }
+   response 200 { editId, status: "reverted", contentHash }
```

**Logic**

```diff
  apply(docId, editId):
    save(next), edit.status = applied
+   revisions.push(editId, doc, hash(next)), keep last 20
    return hash(next)

+ revert(docId, editId):
+   rev = revisions.get(editId)              else 404
+   require hash(load(docId)) == rev.appliedHash else 409
+   save(rev.previousContent), edit.status = reverted
```

- [ ] Undo restores the original bytes.
- [ ] Document changed after the edit: 409, no write.
- [ ] The 21st edit drops the oldest revision.

### T4 Edit a section

```mermaid
flowchart LR
  T{Target kind?} -->|block| B[One block]
  T -->|section| S[Heading to next same or higher heading]:::new
  B --> M[Ask model]
  S --> M
  M --> V[Validate]
  V --> K[Same headings and columns?]:::new
  classDef new fill:#1b7f3b,stroke:#1b7f3b,color:#fff
```

**Endpoint**

```diff
  POST /api/docs/:id/edits
    request {
      baseHash: string
      instruction: string
-     target: { kind: "block", blockId }
+     target: { kind: "block" | "section", blockId }   // block still works
    }
```

**Logic**

```diff
  locate(doc, target):
    block:     the block itself
+   section:   heading up to next same or higher heading

  validate(ops):
    not empty, no open code fence
+   section:   same H1, H2 and table columns
```

- [ ] Rewriting section 6 leaves sections 5 and 7 identical.
- [ ] Subsections are part of the section.
- [ ] A renamed `##` heading or lost table column is rejected.
- [ ] A section target that is not a heading: 400.

### T5 Scattered edits

```mermaid
flowchart LR
  A[All blocks with ids]:::new --> M[Ask model] --> O[List of operations]:::new --> F{Each find matches once?}:::new
  F -->|yes| SP[Splice all]
  F -->|no| N[Apply none]:::new
  classDef new fill:#1b7f3b,stroke:#1b7f3b,color:#fff
```

**Entity**

```diff
  Operation {
    blockId: string
-   kind: "replace"
+   kind: "replace" | "insertAfter" | "delete"   // replace still works
+   find?: string                                // exactly 1 match in the block
-   newText: string
+   newText?: string                             // required unless delete
  }
```

**Endpoint**

```diff
  POST /api/docs/:id/edits
    request {
-     target: { kind: "block" | "section", blockId }
+     target: { kind: "block" | "section", blockId } | { kind: "scattered" }
    }
    response 200 {
      operations: [{
        blockId: string
-       kind: "replace"
+       kind: "replace" | "insertAfter" | "delete"
+       find?: string
-       newText: string
+       newText?: string
      }]
    }
```

**Logic**

```diff
  locate(doc, target):
    section:   heading up to next same or higher heading
+   scattered: every block, labelled with its id

  validate(ops):
    section:   same H1, H2 and table columns
+   scattered: each find matches once, no overlaps
```

- [ ] A rename returns one operation per occurrence.
- [ ] One bad operation: none are applied.
- [ ] One undo reverts the whole rename.

## 5. Decisions and open questions

| Item | Choice | Because |
|---|---|---|
| Who writes the file | server | a prompt cannot guarantee untouched bytes |
| Conflict check | content hash | also catches terminal edits |
| Undo history on disk | **open** | today a restart clears it |
