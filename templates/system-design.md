---
name: System design
short: Design
description: Architecture and main flow, then tickets that extend each other, limits and failures.
order: 2
---
# {{System name}}: System Design

| Field | Value |
|---|---|
| Document type | System design |
| Status | Draft |
| Version | 0.1 |
| Code | {{Repositories or folders}} |
| Last updated | {{YYYY-MM-DD}} |

> **Summary.** {{1 to 2 sentences: what is being built, and the core architectural decision.}}

## Versions

| Version | Date | Change | Scope | Bump |
|---|---|---|---|---|
| 0.1 | {{YYYY-MM-DD}} | Initial draft | whole document | - |

## 1. Full system

<!-- The finished system, before it is split. Tag every part with the ticket that adds it (T1, T2, ...). Keep both ### subsections. No prose beyond one line. -->

### Architecture

<!-- Keep the flowchart. One node per real actor, service and store, labelled "T1: name", coloured with the class of its ticket. Label an arrow only when the protocol or payload is not obvious. -->

```mermaid
flowchart LR
  User([Client]) --> API[T1: API]:::t1
  API --> DB[(T1: primary store)]:::t1
  API --> Q[[T2: queue]]:::t2
  Q --> W[T2: worker]:::t2
  W --> EXT[T3: external system]:::t3
  classDef t1 fill:#1b7f3b,stroke:#1b7f3b,color:#fff
  classDef t2 fill:#b45309,stroke:#b45309,color:#fff
  classDef t3 fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  classDef t4 fill:#7e22ce,stroke:#7e22ce,color:#fff
  classDef t5 fill:#be185d,stroke:#be185d,color:#fff
```

### Main flow

<!-- Pseudo code across components, one block per critical flow (1 to 3). Start each line with the component that runs it and end it with its ticket. Write each condition as "require X else RESULT". -->

```text
submitOrder(order):
  API:    require order valid        else 400          # T1
  API:    db.insert(order)                             # T1
  API:    queue.publish(order.id)                      # T2
  Worker: order = db.get(id)         else drop         # T2
  Worker: ext.send(order), 3 tries   else dead letter  # T3
```

## 2. Components

<!-- Keep the table and its columns, one row per node in section 1. -->

| Component | Does | Does not | Technology | Ticket |
|---|---|---|---|---|
| {{Name}} | {{Responsibility}} | {{Closest thing it leaves to others}} | {{Language, framework, service}} | {{T1}} |

## 3. Shared contract

<!-- The final state after the last ticket. One block with every entity (types, keys and constraints as comments), one block with every endpoint, event and topic. Tag each part with its ticket. Add an erDiagram only when 3 or more entities relate. -->

```ts
type Order = {
  id: string                     // T1, primary key
  status: "new" | "sent"         // T2
}
```

```text
REST   POST /orders      Order -> 201 | 400     # T1
EVENT  order.created     { id }                 # T2
```

## 4. Ticket plan

<!-- Keep the table and its columns, 2 to 7 rows. T1 is the thinnest system that works end to end. Each later ticket extends the one before it and can be deployed on its own. Then the "Not included" line. -->

| Ticket | System can now | Extends | Touches | Rollback |
|---|---|---|---|---|
| T1 {{Name}} | {{What becomes possible}} | - | {{Components}} | {{How to undo the deploy}} |

**Not included:** {{Items, separated by commas}}

## 5. Tickets

<!-- One ### subsection per ticket, named "T1 Name". Each holds, in this order:
1. A mermaid diagram of only the parts around the change. A flowchart with new parts in the green class "new", or a sequenceDiagram when the order of calls between components matters.
2. **Entity**: a diff block per changed entity. Leave it out when no entity changes.
3. **Endpoint**: a diff block per new or changed endpoint or event, with its payload. Leave it out when none changes.
4. **Logic**: a diff block of pseudo code. "+" is added in this ticket, unmarked lines are context from earlier tickets.
5. Acceptance criteria as a checklist, "condition: result", at most 10 words each.

Rules for the Entity and Endpoint diffs:
- "+" marks an added property, "-" marks a removed one. A renamed or retyped property is one "-" line and one "+" line.
- Show the entity name and enough unchanged properties to place the change, not the whole entity.
- When a changed property is visible in an endpoint or event, show the same "+" or "-" in its payload.
- For each "-" line, add a comment naming what replaces it, and an acceptance criterion for existing data and callers.

The tickets together must add up to section 1. -->

Green is new in the ticket. Every ticket also keeps all earlier acceptance criteria passing.

### T1 {{Name}}

```mermaid
flowchart LR
  User([Client]) --> API[API]:::new --> DB[(Primary store)]:::new
  classDef new fill:#1b7f3b,stroke:#1b7f3b,color:#fff
```

**Entity**

```diff
  Order {
    id: string
+   status: "new" | "sent"
-   isSent: boolean          // replaced by status
  }
```

**Endpoint**

```diff
  GET /orders/:id
    response 200 {
      id: string
+     status: "new" | "sent"
-     isSent: boolean        // replaced by status
    }
```

**Logic**

```diff
+ submitOrder(order):
+   API:    require order valid   else 400
+   API:    db.insert(order)
```

- [ ] {{Condition: result}}

## 6. Limits and failures

<!-- Keep both tables and their columns. First the measurable targets: load, latency, availability, security, cost. Then one row per part that can fail. -->

| Quality | Target | Reached by |
|---|---|---|
| {{Latency}} | {{p99 under 200 ms at 1k RPS}} | {{Mechanism}} |

| When this fails | User sees | Detected by | System does |
|---|---|---|---|
| {{Component}} | {{Effect}} | {{Metric or alert}} | {{Retry, failover, degrade}} |

## 7. Decisions and open questions

<!-- Keep the table and its columns. Mark an unanswered question with **open** in the Choice column. -->

| Item | Choice | Rejected | Because |
|---|---|---|---|
| {{Decision or question}} | {{Choice or **open**}} | {{Alternative}} | {{One concrete reason}} |
