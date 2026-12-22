---
name: Technical PRD
short: PRD
description: User stories, data schema, REST API and error model.
order: 3
---
# {{Feature or product name}}: Technical PRD

| Field | Value |
|---|---|
| Document type | Technical PRD |
| Status | Draft |
| Version | 0.1 |
| Product owner | {{Name}} |
| Tech lead | {{Name}} |
| Target release | {{Release or date}} |
| Last updated | {{YYYY-MM-DD}} |

> **Summary.** {{3 to 5 sentences: the user problem, the proposed solution, and how success is measured.}}

## Versions

| Version | Date | Change | Scope | Bump |
|---|---|---|---|---|
| 0.1 | {{YYYY-MM-DD}} | Initial draft | whole document | - |

## 1. Problem statement

<!-- Who has the problem, what it costs them today, and the evidence (data, tickets, interviews). -->

## 2. Goals and success metrics

<!-- Keep the table and its columns. Every goal needs a measurable metric. -->

| Goal | Metric | Baseline | Target |
|---|---|---|---|
| {{Goal}} | {{Metric}} | {{Today}} | {{After launch}} |

## 3. Scope

<!-- Two bullet lists under the bold labels below. -->

**In scope**

- {{Item}}

**Out of scope**

- {{Item}}

## 4. Personas and user stories

<!-- Keep the table and its columns. IDs US-1, US-2 are referenced by acceptance criteria and endpoints. -->

| ID | As a | I want to | So that | Priority |
|---|---|---|---|---|
| US-1 | {{Persona}} | {{Action}} | {{Benefit}} | {{Must / Should / Could}} |

## 5. User flow

<!-- Keep the flowchart and replace its labels with the main user journey, including the error branch. -->

```mermaid
flowchart TD
  A[User opens feature] --> B[Enters data]
  B --> C{Valid?}
  C -->|Yes| D[System saves]
  C -->|No| E[Show error]
  E --> B
  D --> F[Confirmation]
```

## 6. Functional requirements

<!-- Keep the table and its columns. Acceptance criteria use Given / When / Then. -->

| ID | Requirement | Story | Acceptance criteria |
|---|---|---|---|
| FR-1 | {{The system must ...}} | {{US-1}} | {{Given ..., when ..., then ...}} |

## 7. Non-functional requirements

<!-- Keep the table and its columns. Cover performance, availability, security, privacy, accessibility and compliance. -->

| ID | Category | Requirement | Target |
|---|---|---|---|
| NFR-1 | {{Performance}} | {{Requirement}} | {{e.g. p95 under 300 ms}} |

## 8. Data schema

<!-- Keep the ER diagram and replace its entities. Then one ### subsection per entity with exactly this table: Field, Type, Required, Constraints, Description. Finish with a ### Indexes subsection and a ### Migrations subsection. -->

```mermaid
erDiagram
  USER ||--o{ ORDER : places
  USER {
    uuid id PK
    string email UK
    timestamp created_at
  }
  ORDER {
    uuid id PK
    uuid user_id FK
    string status
    decimal total
  }
```

## 9. API design

<!-- Keep the conventions table and the endpoint summary table. Then one ### subsection per endpoint, named "METHOD /path", containing in this order: a one line purpose, **Auth**, **Path and query parameters** table, **Request body** json block, **Response 2xx** json block, **Errors** table (Status, Code, When). Use plural nouns, kebab-case paths, and the standard verbs: GET read, POST create, PUT replace, PATCH partial update, DELETE remove. -->

| Convention | Value |
|---|---|
| Base URL | {{https://api.example.com/v1}} |
| Format | JSON, UTF-8, camelCase fields |
| Auth | {{Bearer token (OAuth 2.0) / API key}} |
| Versioning | {{URI path /v1}} |
| Pagination | {{Cursor: ?limit=&cursor=, response has nextCursor}} |
| Idempotency | {{Idempotency-Key header on POST}} |
| Rate limits | {{N requests per minute per client, 429 with Retry-After}} |

| Method | Path | Purpose | Story |
|---|---|---|---|
| {{GET}} | {{/resources}} | {{List resources}} | {{US-1}} |

## 10. Error model

<!-- Keep the json block shape and the table. Every endpoint error in section 9 uses this shape and these codes. -->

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
| 400 | VALIDATION_FAILED | {{Request body or parameters are invalid}} |
| 401 | UNAUTHENTICATED | {{Missing or invalid credentials}} |
| 403 | FORBIDDEN | {{Authenticated but not allowed}} |
| 404 | NOT_FOUND | {{Resource does not exist}} |
| 409 | CONFLICT | {{State conflict or duplicate}} |
| 429 | RATE_LIMITED | {{Too many requests}} |
| 500 | INTERNAL | {{Unexpected server error}} |

## 11. Key sequences

<!-- One ### subsection per important interaction (1 to 3), each with a mermaid sequenceDiagram across client, API, services and stores. -->

## 12. Security and privacy

<!-- Authorization rules per role, PII fields and their handling, audit logging, retention. -->

## 13. Analytics and telemetry

<!-- Keep the table and its columns. Events that prove the metrics in section 2. -->

| Event | Trigger | Properties |
|---|---|---|
| {{event_name}} | {{When it fires}} | {{Fields sent}} |

## 14. Rollout plan

<!-- Phases, feature flags, migration and backfill, and the rollback plan. -->

## 15. Dependencies, risks and open questions

<!-- Keep the table and its columns. -->

| Item | Type | Owner | Status |
|---|---|---|---|
| {{Item}} | {{Dependency / Risk / Question}} | {{Name}} | {{Open / Resolved}} |
