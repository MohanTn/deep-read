---
name: Multi-repo technical PRD
short: Multi PRD
description: One API contract shared by a service repo and its clients, then one ticket per repo in release order.
order: 3
---
# {{Feature or product name}}: Multi-Repo Technical PRD

| Field | Value |
|---|---|
| Document type | Multi-repo technical PRD |
| Status | Draft |
| Version | 0.1 |
| Repos | {{service-repo, client-repo}} |
| Last updated | {{YYYY-MM-DD}} |

> **Summary.** {{1 to 2 sentences: what changes for the user, and which repo provides the API that the others consume.}}

## Versions

| Version | Date | Change | Scope | Bump |
|---|---|---|---|---|
| 0.1 | {{YYYY-MM-DD}} | Initial draft | whole document | - |

## 1. Full algorithm

<!-- The finished feature across all repos, before it is split. Tag every step with the ticket that adds it (T1, T2, ...). Keep both ### subsections. No prose beyond one line. -->

### Diagram

<!-- Keep the flowchart, with one subgraph per repo named after the repo. Label every arrow that crosses repos with the endpoint or event it uses. One node per step, labelled "T1: step", coloured with the class of its ticket. Write failures inside the node ("check input, else 400"). At most 20 nodes, so it fits one screen. -->

```mermaid
flowchart TD
  subgraph client[web-client]
    A[T3: click Cancel]:::t3 --> B[T2: call cancelOrder]:::t2
    F[T3: show result or error]:::t3
  end
  subgraph service[orders-service]
    C[T1: check input, else 400]:::t1 --> D[T1: load order, else 404]:::t1
    D --> E[T1: set status and save]:::t1
  end
  B -->|POST /orders/:id/cancellations| C
  E -->|200 Order| F
  classDef t1 fill:#1b7f3b,stroke:#1b7f3b,color:#fff
  classDef t2 fill:#b45309,stroke:#b45309,color:#fff
  classDef t3 fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  classDef t4 fill:#7e22ce,stroke:#7e22ce,color:#fff
  classDef t5 fill:#be185d,stroke:#be185d,color:#fff
```

### Pseudo code

<!-- One block of functions per repo, headed by a "# repo" comment. Write each condition as "require X else STATUS". End every line with the ticket that adds it. -->

```text
# orders-service
cancelOrder(id, reason):
  require reason is 1 to 200 chars   else 400   # T1
  order = orders.get(id)             else 404   # T1
  order.status = cancelled                      # T1
  save(order)                                   # T1

# web-client
onCancelClick(id, reason):
  result = api.cancelOrder(id, reason)          # T2
  show result.order or result.error             # T3
```

## 2. Repositories

<!-- Keep the table and its columns, one row per repo, the API provider first. Role is provider or consumer. Fill Code and Test command from the real repo. Then the "Release order" line. -->

| Repo | Role | Code | Test command |
|---|---|---|---|
| {{service-repo}} | provider | {{Main files or folders this changes}} | {{Command}} |
| {{client-repo}} | consumer | {{Main files or folders this changes}} | {{Command}} |

**Release order:** {{provider first, then each consumer, and what happens if one is rolled back}}

## 3. Shared contract

<!-- The only place the API is defined. The final state after the last ticket. First the "Source of truth" line. Then one block with every entity that crosses repos (types, constraints as comments), one block with every endpoint and its status codes, and the error shape. Tag each part with its ticket. Entities private to one repo go in that repo's ticket. -->

**Source of truth:** {{File that defines the contract, such as an OpenAPI spec, and how each consumer gets its types from it}}

```ts
type Order = {
  id: string
  status: "open" | "cancelled"   // T1
  cancelReason?: string          // T1, 1 to 200 chars
}

type ApiError = { error: { code: string; message: string } }
```

```http
POST /orders/:id/cancellations  { reason }  -> 200 Order | 400 | 404
```

## 4. Ticket plan

<!-- Keep the table and its columns, 2 to 9 rows in release order. Each ticket changes exactly one repo, so it maps to one pull request. T1 is the thinnest provider change a consumer can call. A consumer ticket comes after the provider ticket it needs. Then the "Not included" line. -->

| Ticket | Repo | User can now | Extends | Touches | Release |
|---|---|---|---|---|---|
| T1 {{Name}} | {{service-repo}} | {{What becomes possible}} | - | {{Files}} | {{flag off / on}} |
| T2 {{Name}} | {{client-repo}} | {{What becomes possible}} | T1 | {{Files}} | {{flag off / on}} |

**Not included:** {{Items, separated by commas}}

## 5. Tickets

<!-- One ### subsection per ticket, named "T1 Name (repo)". Each holds, in this order:
1. A mermaid flowchart of only the steps around the change, with new steps in the green class "new".
2. **Entity**: a diff block per changed entity. Leave it out when no entity changes.
3. **Endpoint**: provider tickets only, a diff block per new or changed endpoint, with its request and response. Consumer tickets write "Uses: METHOD /path (T1)" instead, and never repeat the contract.
4. **Logic**: a diff block of pseudo code. "+" is added in this ticket, unmarked lines are context from earlier tickets.
5. **Status handling**: consumer tickets that call an endpoint only, a table with one row per status code in the contract, plus timeout.
6. Acceptance criteria as a checklist, "condition: result", at most 10 words each.

Rules for the Entity and Endpoint diffs:
- "+" marks an added property, "-" marks a removed one. A renamed or retyped property is one "-" line and one "+" line.
- Show the entity name and enough unchanged properties to place the change, not the whole entity.
- When a changed property is visible in an endpoint, show the same "+" or "-" in that endpoint's request or response.
- Never remove or rename a property while a consumer still reads it. Split it into three tickets: the provider adds the new one, each consumer moves over, then the provider removes the old one.

The tickets together must add up to section 1. -->

Green is new in the ticket. Every ticket also keeps all earlier acceptance criteria passing, and works with the released version of every other repo.

### T1 {{Name}} ({{service-repo}})

```mermaid
flowchart LR
  A[Check input]:::new --> B[Load order] --> C[Set status]:::new --> D[Save]
  classDef new fill:#1b7f3b,stroke:#1b7f3b,color:#fff
```

**Entity**

```diff
  Order {
    id: string
+   status: "open" | "cancelled"
+   cancelReason?: string
  }
```

**Endpoint**

```diff
+ POST /orders/:id/cancellations
+   request { reason: string }
+   response 200 Order
+   errors 400, 404
```

**Logic**

```diff
+ cancelOrder(id, reason):
+   require reason is 1 to 200 chars   else 400
+   order = orders.get(id)             else 404
+   order.status = cancelled
+   save(order)
```

- [ ] {{Condition: result}}
- [ ] {{Released client without this feature: still works}}

### T2 {{Name}} ({{client-repo}})

```mermaid
flowchart LR
  A[Order page] --> B[Call cancelOrder]:::new --> C[Show result]:::new
  classDef new fill:#1b7f3b,stroke:#1b7f3b,color:#fff
```

Uses: `POST /orders/:id/cancellations` (T1)

**Logic**

```diff
+ onCancelClick(id, reason):
+   result = api.cancelOrder(id, reason)
+   show result.order or result.error
```

**Status handling**

| Status | User sees |
|---|---|
| 200 | {{Result}} |
| 400 | {{Message}} |
| 404 | {{Message}} |
| Timeout | {{Message and retry}} |

- [ ] {{Condition: result}}
- [ ] {{Service without T1: feature stays hidden}}

## 6. Decisions and open questions

<!-- Keep the table and its columns. Cover API versioning and how contract drift is caught. Mark an unanswered question with **open** in the Choice column. -->

| Item | Choice | Because |
|---|---|---|
| {{Decision or question}} | {{Choice or **open**}} | {{One concrete reason}} |
