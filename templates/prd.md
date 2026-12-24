---
name: Technical PRD
short: PRD
description: Full algorithm, then tickets that extend each other, with entity and endpoint diffs.
order: 3
---
# {{Feature or product name}}: Technical PRD

| Field | Value |
|---|---|
| Document type | Technical PRD |
| Status | Draft |
| Version | 0.1 |
| Code | {{Main files or folders this changes}} |
| Last updated | {{YYYY-MM-DD}} |

> **Summary.** {{1 to 2 sentences: what changes for the user, and the one design idea behind it.}}

## Versions

| Version | Date | Change | Scope | Bump |
|---|---|---|---|---|
| 0.1 | {{YYYY-MM-DD}} | Initial draft | whole document | - |

## 1. Full algorithm

<!-- The finished feature, before it is split. Tag every step with the ticket that adds it (T1, T2, ...). Keep both ### subsections. No prose beyond one line. -->

### Diagram

<!-- Keep the flowchart. One node per step, labelled "T1: step", coloured with the class of its ticket. Write failures inside the node ("check hash, else 409"), not as extra nodes. At most 20 nodes, so it fits one screen. -->

```mermaid
flowchart TD
  S([Request]) --> A[T2: check input, else 400]:::t2
  A --> B[T1: load order, else 404]:::t1
  B --> C[T1: change order]:::t1
  C --> D[T1: save]:::t1
  D --> E[T3: notify customer]:::t3
  classDef t1 fill:#1b7f3b,stroke:#1b7f3b,color:#fff
  classDef t2 fill:#b45309,stroke:#b45309,color:#fff
  classDef t3 fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  classDef t4 fill:#7e22ce,stroke:#7e22ce,color:#fff
  classDef t5 fill:#be185d,stroke:#be185d,color:#fff
```

### Pseudo code

<!-- One function per operation. Write each condition as "require X else STATUS". End every line with the ticket that adds it. -->

```text
cancelOrder(id, reason):
  require reason is 1 to 200 chars   else 400   # T2
  order = orders.get(id)             else 404   # T1
  order.status = cancelled                      # T1
  save(order)                                   # T1
  notify(order.customer)                        # T3
```

## 2. Shared contract

<!-- The final state after the last ticket. One block with every entity (types, constraints as comments), one block with every endpoint and its status codes, and the error shape. Tag each part with its ticket. Add an erDiagram only when 3 or more entities relate. Do not explain a field whose name is clear. -->

```ts
type Order = {
  id: string
  status: "open" | "cancelled"   // T1
  cancelReason?: string          // T2, 1 to 200 chars
}

type ApiError = { error: { code: string; message: string } }
```

```http
POST /orders/:id/cancellations  { reason }  -> 200 Order | 400 | 404
```

## 3. Ticket plan

<!-- Keep the table and its columns, 2 to 7 rows. T1 is the thinnest version that works end to end. Each later ticket extends the one before it and can be released on its own. Then the "Not included" line. -->

| Ticket | User can now | Extends | Touches | Release |
|---|---|---|---|---|
| T1 {{Name}} | {{What becomes possible}} | - | {{Files}} | {{flag off / on}} |

**Not included:** {{Items, separated by commas}}

## 4. Tickets

<!-- One ### subsection per ticket, named "T1 Name". Each holds, in this order:
1. A mermaid flowchart of only the steps around the change, with new steps in the green class "new".
2. **Entity**: a diff block per changed entity. Leave it out when no entity changes.
3. **Endpoint**: a diff block per new or changed endpoint, with its request and response. Leave it out when no endpoint changes.
4. **Logic**: a diff block of pseudo code. "+" is added in this ticket, unmarked lines are context from earlier tickets.
5. Acceptance criteria as a checklist, "condition: result", at most 10 words each.

Rules for the Entity and Endpoint diffs:
- "+" marks an added property, "-" marks a removed one. A renamed or retyped property is one "-" line and one "+" line.
- Show the entity name and enough unchanged properties to place the change, not the whole entity.
- When a changed property is visible in an endpoint, show the same "+" or "-" in that endpoint's request or response.
- For each "-" line, add a comment naming what replaces it, and an acceptance criterion for existing data and callers.

The tickets together must add up to section 1. -->

Green is new in the ticket. Every ticket also keeps all earlier acceptance criteria passing.

### T1 {{Name}}

```mermaid
flowchart LR
  A[Load order] --> B[Set status]:::new --> C[Save]
  classDef new fill:#1b7f3b,stroke:#1b7f3b,color:#fff
```

**Entity**

```diff
  Order {
    id: string
+   status: "open" | "cancelled"
-   isActive: boolean              // replaced by status
  }
```

**Endpoint**

```diff
  GET /orders/:id
    response 200 {
      id: string
+     status: "open" | "cancelled"
-     isActive: boolean            // replaced by status
    }

+ POST /orders/:id/cancellations
+   response 200 Order
+   errors 404
```

**Logic**

```diff
+ cancelOrder(id):
+   order = orders.get(id)   else 404
+   order.status = cancelled
+   save(order)
```

- [ ] {{Condition: result}}
- [ ] {{Existing rows with isActive = false: status is cancelled}}

## 5. Decisions and open questions

<!-- Keep the table and its columns. Mark an unanswered question with **open** in the Choice column. -->

| Item | Choice | Because |
|---|---|---|
| {{Decision or question}} | {{Choice or **open**}} | {{One concrete reason}} |
