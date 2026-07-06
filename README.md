# Relay — AI Workflow Studio

A portfolio-ready full-stack MVP for designing, running, and reviewing AI-assisted business automations. Relay demonstrates workflow orchestration, the OpenAI Responses API, structured validation, auditable execution logs, human-in-the-loop approval, and resilient fallback behavior.

## Screens

| Dashboard | Workflow builder |
| --- | --- |
| ![Relay dashboard](docs/screenshots/dashboard.png) | ![Relay workflow builder](docs/screenshots/builder.png) |

![Human approval screen specification](docs/concepts/approval.png)

The dashboard and builder are runtime captures from the local app. The approval image is the visual specification used for the implemented human-review flow. Additional concept references remain in `docs/concepts/`.

## MVP capabilities

- Dashboard metrics for workflows, successful runs, failed runs, and pending approvals
- Visual React Flow builder with Trigger, AI classification, Condition, Human approval, Action, and End nodes
- Express execution engine with branching, pause/resume, safety limits, and per-step logs
- OpenAI Responses API classification using strict JSON Schema output, validated again with Zod
- Deterministic keyword fallback when the AI call is unavailable
- Human approval queue with recommendation context, approve/reject, and workflow resume
- Mock Gmail, Slack, WhatsApp, and Oracle Fusion integrations with explicit `simulated: true` results
- Seeded onboarding, Oracle Fusion learning triage, and support escalation workflows
- Responsive dashboard, run history, builder, and approval views

## Local setup

Requirements: Node.js 16.20+ and npm (Node.js 20 LTS is recommended).

```bash
cd ai-workflow-studio
npm install
npm run db:push
npm run db:seed
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API runs on [http://localhost:3001](http://localhost:3001).

This workspace already loads `OPENAI_API_KEY` from either `ai-workflow-studio/.env.local` or the parent portfolio `.env.local`. `DATABASE_URL` is configured for local SQLite in `.env`. Change the optional `OPENAI_MODEL` value to select another Responses API-compatible model.

If no working API key or quota is available, the MVP remains fully demonstrable: AI classification automatically switches to the deterministic fallback and records that fact on the run.

## Useful commands

```bash
npm run dev       # Vite + Express in watch mode
npm run build     # Type-check and create the production web bundle
npm test          # Vitest unit tests
npm run db:reset  # Reset SQLite and restore the demo data
```

## Architecture

```mermaid
flowchart LR
    UI["React + TypeScript UI"] --> API["Express + Zod API"]
    API --> Engine["Workflow execution engine"]
    Engine --> OpenAI["OpenAI Responses API"]
    Engine --> Fallback["Deterministic fallback"]
    Engine --> Mocks["Gmail / Slack / WhatsApp / Oracle mocks"]
    Engine --> Approval["Human approval pause / resume"]
    API --> Prisma["Prisma ORM"]
    Prisma --> SQLite["SQLite"]
```

### Folder structure

```text
src/
  components/       Shared application shell and status primitives
  features/         Dashboard, workflows, runs, and approvals
  hooks/            Reusable API state
  lib/              Typed fetch and display helpers
  shared/           Frontend/backend workflow contracts
server/
  ai.ts             Responses API + deterministic fallback
  engine.ts         Node execution, branching, pause, and resume
  mockIntegrations  Side-effect-free integration adapters
  app.ts            Validated HTTP routes
prisma/
  schema.prisma     Workflow, run, log, and approval data model
  seed.ts           Three portfolio demo templates
```

## Demo workflows

### Employee onboarding

Receives a starter profile, classifies onboarding complexity, pauses for sensitive access approval, and prepares a mock Gmail welcome pack.

### Oracle Fusion learning request triage

Classifies an Oracle Learning Cloud request, routes access or paid-course requests to manager approval, and creates a simulated Oracle assignment after approval.

### Customer support escalation

Classifies a customer message, branches on priority, alerts a mock Slack channel, and queues a mock WhatsApp acknowledgement.

## API overview

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/dashboard` | Metrics and recent activity |
| `GET/PUT` | `/api/workflows/:id` | Read or save a workflow graph |
| `POST` | `/api/workflows/:id/run` | Execute with validated input |
| `GET` | `/api/runs/:id` | Full step-by-step audit log |
| `GET` | `/api/approvals` | Approval queue |
| `POST` | `/api/approvals/:id/decision` | Approve/reject and resume |

## MVP boundaries

Authentication, multi-user tenancy, real third-party credentials, background job queues, webhooks, and production deployment are deliberately out of scope. The integration layer is intentionally mocked so reviewers can run the complete demo safely on a laptop.

---

## Portfolio case study

### Recruiter-facing summary

Relay is a full-stack AI automation product built to show how I approach practical business workflows—not just model prompts. It combines a visual workflow editor, a typed execution engine, structured AI output, deterministic fallback logic, human approval, and a complete audit trail in one locally runnable MVP.

The project demonstrates:

- Product thinking: translating operational risk into clear approval and fallback experiences
- AI engineering: OpenAI Responses API integration with strict structured output and Zod validation
- Automation design: branching workflows, resumable execution, mock enterprise integrations, and per-step logs
- Full-stack delivery: React, TypeScript, React Flow, Express, Prisma, SQLite, Tailwind CSS, and Vitest
- Scope discipline: a convincing end-to-end MVP without prematurely adding authentication, queues, or production infrastructure

### Problem statement

Business teams often handle repetitive requests across email, messaging tools, and enterprise platforms. Conventional automation can remove manual work, but many real requests contain ambiguous language or sensitive decisions that cannot safely be reduced to fixed rules.

The challenge was to design an automation studio that could:

1. Use AI where interpretation adds value.
2. Preserve predictable behavior when the AI service fails.
3. Pause at decisions that require human accountability.
4. Make every automated step understandable after the fact.
5. Remain simple enough to run and demonstrate locally.

Relay solves this with a small set of composable workflow nodes and an execution engine that treats AI as one controlled step in a broader business process.

### Target users

- Automation specialists prototyping internal business workflows
- HR and IT operations teams coordinating onboarding and access
- Learning administrators triaging Oracle Fusion Learning requests
- Customer support leads routing urgent or sensitive cases
- Hiring teams evaluating practical AI automation and full-stack engineering skills

### Business value

| Outcome | Value |
| --- | --- |
| Faster request triage | AI classifies unstructured requests before manual review |
| Lower operational risk | Sensitive branches pause for an explicit human decision |
| Better resilience | Deterministic fallback prevents an API outage from becoming an invisible process failure |
| Clear accountability | Every step records status, timing, input, output, and error context |
| Safer demonstrations | External services are represented by explicit side-effect-free mocks |
| Faster iteration | Reusable templates and a visual builder make workflow changes easy to explain |

### Architecture

Relay uses a thin, typed API around a deliberately small execution engine:

```mermaid
flowchart TB
    User["Operations user"] --> UI["React SaaS interface"]
    UI --> Builder["React Flow workflow builder"]
    UI --> Review["Run history and approval review"]

    Builder --> API["Express API + Zod validation"]
    Review --> API
    API --> Engine["Typed workflow execution engine"]

    Engine --> Classifier["AI classification node"]
    Classifier --> Responses["OpenAI Responses API"]
    Classifier --> Guardrails["JSON Schema + Zod"]
    Classifier --> Fallback["Deterministic keyword fallback"]

    Engine --> Conditions["Condition routing"]
    Engine --> Human["Human approval pause / resume"]
    Engine --> Actions["Mock integration adapters"]
    Actions --> Systems["Gmail · Slack · WhatsApp · Oracle Fusion"]

    Engine --> Prisma["Prisma"]
    Prisma --> DB["SQLite"]
    DB --> Audit["Runs · step logs · approvals"]
```

The frontend and backend share workflow contracts for nodes, edges, statuses, logs, and approvals. Express validates boundary inputs with Zod. Prisma persists workflow definitions separately from execution history, allowing the UI to inspect a run without mutating the workflow that produced it.

### Workflow examples

#### 1. Employee onboarding

```text
New employee added
  → Classify onboarding needs
  → Sensitive access?
      Yes → IT access approval
      No  ───────────────────┐
  → Send mock Gmail welcome pack
  → Onboarding started
```

This template shows AI-assisted triage, conditional access control, human approval, and a safe mock communication action.

#### 2. Oracle Fusion Learning request triage

```text
Learning request received
  → Classify request
  → Needs manager review?
      Yes → Manager approval
      No  ───────────────────────┐
  → Create mock Oracle learning assignment
  → Request complete
```

This is the primary demonstration workflow. Access, paid-course, or manager-sensitive requests pause in the approval queue with the AI recommendation and full execution context.

#### 3. Customer support escalation

```text
Support message received
  → Assess urgency
  → High priority?
      Yes → Alert mock Slack channel
  → Send mock WhatsApp acknowledgement
  → Escalation routed
```

This template shows multi-channel orchestration while keeping every integration side-effect-free for local review.

### AI safety and fallback logic

AI output is never trusted as arbitrary text. The classification node requests a strict JSON object containing:

- `category`
- `confidence`
- `priority`
- `needsApproval`
- `reason`

The Responses API is constrained with JSON Schema, and the returned value is parsed again with Zod before entering workflow context.

If the API call, authentication, model response, JSON parsing, or validation fails, the engine:

1. Catches the failure inside the classification boundary.
2. Applies deterministic keyword rules to the original request.
3. Uses conservative approval rules for access, permission, manager, paid, or sensitive requests.
4. Marks the classification source as `fallback`.
5. Sets `fallbackUsed` on the workflow run.
6. Surfaces that decision in the execution timeline.

This keeps failure visible and auditable while allowing the broader workflow to continue safely.

### Human-in-the-loop approval

The Human approval node is a real execution boundary, not a decorative screen.

When reached, the engine:

- Persists the AI recommendation and original request.
- Writes a `WAITING_APPROVAL` step log.
- Changes the run to `AWAITING_APPROVAL`.
- Stops execution before any downstream action.

An approver can review confidence, category, priority, reasoning, request details, and prior step logs. Approving updates the decision record and resumes execution from the next connected node. Rejecting records the decision and closes the run without executing the protected action.

### Testing strategy

The MVP uses layered verification appropriate to its risk:

| Layer | What is verified |
| --- | --- |
| Unit tests | Nested condition evaluation, deterministic fallback classification, and side-effect-free integration results |
| Type checking | Shared workflow contracts, API data shapes, React Flow nodes, and engine state |
| Production build | Vite bundling and frontend dependency integration |
| Seed validation | Three templates, successful and failed history, fallback evidence, and a pending approval |
| Manual product QA | Navigation, builder state, run detail, approval decision flow, error/loading states, and responsive layout |

The fallback test injects a failing Responses client rather than relying on a live outage. This makes the safety path fast, repeatable, and independent of network access.

### Future improvements

The next production-oriented increments would be:

1. Add authentication, role-based permissions, and approval ownership.
2. Move execution to a durable job queue with retries and idempotency keys.
3. Version workflow definitions so historical runs always reference an immutable graph.
4. Add webhooks and credential vaulting for real integration adapters.
5. Support node-level retry policies, timeouts, and compensating actions.
6. Add prompt/version tracking and evaluation datasets for AI classification quality.
7. Add approval SLAs, reminders, delegation, and escalation rules.
8. Add collaborative editing, template import/export, and organization workspaces.
9. Add API integration tests with a temporary database and browser-level end-to-end tests.
10. Deploy with managed Postgres, observability, rate limiting, and structured audit retention.

These are intentionally excluded from the MVP so the current repository stays focused, understandable, and easy for a reviewer to run.
