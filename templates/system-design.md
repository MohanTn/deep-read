---
name: System design
short: Design
description: Architecture, components, data flow, scaling and risks.
order: 2
---
# {{System name}}: System Design

| Field | Value |
|---|---|
| Document type | System design |
| Status | Draft |
| Version | 0.1 |
| Author | {{Author}} |
| Reviewers | {{Names or teams}} |
| Last updated | {{YYYY-MM-DD}} |

> **Summary.** {{3 to 5 sentences: what is being built, why, and the core architectural decision.}}

## Versions

| Version | Date | Change | Scope | Bump |
|---|---|---|---|---|
| 0.1 | {{YYYY-MM-DD}} | Initial draft | whole document | - |

## 1. Context and problem

<!-- What exists today, what is broken or missing, and who is affected. Link to the PRD if there is one. -->

## 2. Goals and non-goals

<!-- Two bullet lists under the bold labels below. Goals are measurable where possible. -->

**Goals**

- {{Goal}}

**Non-goals**

- {{Explicitly out of scope}}

## 3. Requirements

<!-- Keep both tables and their columns. Use IDs FR-1, FR-2 and NFR-1, NFR-2 so later sections can refer to them. -->

| ID | Functional requirement | Priority |
|---|---|---|
| FR-1 | {{The system must ...}} | {{Must / Should / Could}} |

| ID | Quality attribute | Target |
|---|---|---|
| NFR-1 | {{Availability, latency, throughput, durability, security, cost}} | {{e.g. p99 under 200 ms at 1k RPS}} |

## 4. High-level architecture

<!-- Keep the flowchart and replace its nodes with the real actors, services and stores. Then one paragraph on the overall shape and why it was chosen. -->

```mermaid
flowchart LR
  User([Client]) --> GW[API gateway]
  GW --> SVC[Service]
  SVC --> DB[(Primary store)]
  SVC --> Q[[Queue]]
  Q --> W[Worker]
  W --> EXT[External system]
```

## 5. Components

<!-- Keep the table and its columns, one row per box in section 4. Add a ### subsection per component only when it needs more than one row of detail. -->

| Component | Responsibility | Technology | Owner |
|---|---|---|---|
| {{Name}} | {{What it does and what it does not do}} | {{Language, framework, managed service}} | {{Team}} |

## 6. Data model

<!-- Keep the ER diagram and replace its entities. Then one ### subsection per entity with a table: Field, Type, Constraints, Description. -->

```mermaid
erDiagram
  ENTITY_A ||--o{ ENTITY_B : has
  ENTITY_A {
    uuid id PK
    string name
    timestamp created_at
  }
  ENTITY_B {
    uuid id PK
    uuid entity_a_id FK
  }
```

## 7. Key flows

<!-- One ### subsection per critical flow (2 to 4 flows), each with a mermaid sequenceDiagram and a short paragraph covering the happy path and the main failure path. -->

## 8. Interfaces

<!-- Keep the table and its columns. Public APIs, events and integrations. Put full request and response detail in the PRD, not here. -->

| Interface | Type | Producer | Consumer | Contract |
|---|---|---|---|---|
| {{Name}} | {{REST / gRPC / Event / Batch}} | {{Component}} | {{Component}} | {{Path, topic or schema name}} |

## 9. Scalability and performance

<!-- Expected load, the bottleneck, and how the design scales (partitioning, caching, replication). Include a back-of-envelope estimate. -->

## 10. Reliability and failure modes

<!-- Keep the table and its columns. -->

| Failure | Impact | Detection | Mitigation |
|---|---|---|---|
| {{What fails}} | {{User-visible effect}} | {{Alert or metric}} | {{Retry, failover, degrade}} |

## 11. Security and privacy

<!-- Authentication, authorization, data classification, encryption in transit and at rest, secrets, and threat notes. -->

## 12. Observability

<!-- Metrics, logs, traces, dashboards and SLOs with alert thresholds. -->

## 13. Deployment and rollout

<!-- Environments, migration steps, feature flags, rollout phases and the rollback plan. -->

## 14. Alternatives considered

<!-- Keep the table and its columns, 2 to 3 rows. -->

| Option | Pros | Cons | Why not chosen |
|---|---|---|---|
| {{Option}} | {{Pros}} | {{Cons}} | {{Reason}} |

## 15. Risks and open questions

<!-- Keep the table and its columns. -->

| Risk or question | Likelihood | Impact | Mitigation or owner |
|---|---|---|---|
| {{Item}} | {{Low / Medium / High}} | {{Low / Medium / High}} | {{Plan or person}} |

## 16. Glossary

<!-- A Term and Definition table for every acronym and domain term used above. -->
