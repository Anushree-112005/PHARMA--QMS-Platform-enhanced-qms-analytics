# QMS implementation and verification

The supplied [functional specification](QMS_FUNCTIONAL_REQUIREMENTS.md) is the target. This implementation connects the existing records through a validated workspace API and replaces the disconnected core QMS screens. It is a development demonstration, not a validated pharmaceutical production system.

## Run

From `/workspace/QMS-Platform`:

```bash
python -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
mkdir -p /workspace/qms-runtime
DATABASE_URL=sqlite+aiosqlite:////workspace/qms-runtime/pharma_intel.db backend/.venv/bin/python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
```

In a separate terminal, from `/workspace/QMS-Platform/frontend`:

```bash
npm ci
npm run dev -- --host 0.0.0.0
```

The frontend requests `/api/v1` through Vite's proxy to the backend. A production web server must provide the same reverse proxy; a static build alone does not supply an API server. Set `DATABASE_URL` explicitly; the repository's default still targets a local PostgreSQL database. New additive workflow tables are created at startup; existing records are retained. Audit guards also install on the existing SQLite audit table.

`SEED_DEMO_DATA=true` seeds demonstration records and labels the workspace accordingly. Use `SEED_DEMO_DATA=false` with a separate empty database to develop without synthetic records. Turning seeding off does not remove already seeded data or establish production readiness.

## Local accounts and review

| Account | Password | Responsibility |
| --- | --- | --- |
| admin | adminpassword | Development administration and quality review |
| quality_user | qualitypassword | Quality workflows and independent review |
| qc_analyst | qcpassword | Event, deviation, investigation intake and extensions |
| mfg_user | mfgpassword | Event, deviation, CAPA, change-control actions and extensions |
| compliance_auditor | auditorpassword | Read-only records and history |

These are repository demonstration accounts, not user-provided credentials. Unknown users, empty passwords, invalid signatures, expired tokens, and mismatched role claims are rejected. There is no permissive authentication fallback. The backend enforces the module permissions exposed to the UI.

A submitter cannot approve their own submission. To exercise independent review, submit as `admin` and review as `quality_user`, or reverse those roles. The reviewer re-enters their password and records a reason. Incorrect signature passwords do not destroy an otherwise valid session.

## Functional coverage

| Surface | Implemented behavior |
| --- | --- |
| Executive dashboard | Stored-record counts, UTC due-date calculation, missing-rate states, date/type/status/product/batch filters, event-cohort scoping of linked work, drill-through, deadlines, report export, calculation rules |
| Event register | Validated event types and severity, discovery/occurrence fields, product/batch, impact and containment, owner, explicit target date, unique IDs, search/filter/pagination, versioned edits, linked work, original evidence |
| Deviations | Separate deviation records, procedure and expected/actual conditions, impact/containment, event links, investigation/CAPA references through shared event traceability |
| Investigations & OOS | Event/deviation references, original result/specification retained, scope, method/instrument, justified retest fields, findings, impact and evidence, independent review |
| RCA | Investigation/event references, 5 Whys, 6M category fields and fishbone diagram, supporting/contradicting evidence, contributing factors, review before approval |
| CAPA | Event/RCA links, action plan/owner/due date, completion evidence, automatic effectiveness scheduling, evidence-based outcomes; ineffective checks create a traceable follow-up CAPA; closure requires effective checks |
| Change control | Current/proposed state, quality/regulatory risk, validation/training, implementation plan and evidence; approval required before implementation and closure |
| QbD & ICH | CQA/CPP, acceptable ranges, design space, strategy/rationale, guidance and evidence, bounded risk scores and deterministic RPN |
| Trending | Filtered monthly creation/closure counts, type distribution, severity, root-cause category counts, source records and exports; no invented process-capability values |
| SLA | Original/current/requested dates, reason and delay impact, independent extension review; all supported target records update only after approval; duplicate pending requests and stale target dates rejected |
| Variant analysis | PDF/DOCX workflow retained; original files preserved, bounded ingestion; extracted limits/units/operators can be corrected with audit history; independent approval binds the specification version before selection/analysis; signed numeric rules, strict/inclusive boundaries, missing units and conflicting results distinguished |
| Knowledge Center | Existing retrieval/citation workflow retained; bounded supported uploads, original retrieval, invalid-PDF rejection, read-only permissions, archival instead of destructive deletion; archived chunks excluded from retrieval |
| Part 11 Approvals | Pending/history queue, immutable submitted content reference, version/hash binding, approve/reject/return, reviewer identity/reason/time, reauthentication, duplicate decision rejection, approval-history export |

Core API routes are under `/api/v1/qms/workspace`. The old free-form POST endpoints under `/api/v1/qms` return 410 so they cannot bypass the new validation and lifecycle rules. Their GET endpoints remain for compatibility; the active UI uses the workspace reporting rules. API clients must migrate writes to the workspace API. Old QA lot-disposition shortcuts are disabled; software completion does not release a batch.

Record-context tables retain additional FRS fields without rewriting legacy tables. Existing legacy demonstration records may have missing fields or incomplete links: those are shown as missing, not manufactured. Such records must be completed and independently reviewed before controlled closure. Approved and submitted records are locked. An authorized reviewer can return an approved record for correction, invalidating its current version approval. Original results, discovery dates, and parent references cannot be silently overwritten. Deadlines change through approved extensions.

Audit entries include before/after values for workflow changes and share the transaction with their record change. SQLite rejects direct updates/deletes of audit rows. ORM mutation guards apply to other supported databases; production database privileges and database-native audit controls still need deployment-specific validation.

## Validation

```bash
# Repository root; tests use isolated temporary databases for workflow cases.
DATABASE_URL=sqlite+aiosqlite:////workspace/qms-runtime/pharma_intel.db backend/.venv/bin/python -m pytest backend/tests -q

# frontend/
npm run build
```

The acceptance suite covers authentication, module roles, independent and duplicate reviews, signed closure, original results, stale versions, linked investigation → RCA → CAPA flow, effectiveness failure/follow-up, change approval, investigation extensions, dashboard/filter alignment, evidence locking, specification approval, a real DOCX assay comparison (92% against 95–105%), knowledge originals/archival, and append-only audit guards. Browser verification covers module loading, responsive navigation, event registration, review, and closure. Test-generated originals are local ignored outputs.

## Remaining production work

- Replace fixed demonstration accounts with managed identities, password policies, provisioning, revocation, and validated signature identity controls. Site/document-level access partitions are not implemented; current permissions are role/module based.
- Define company-approved SOPs, status/closure criteria, required evidence, reviewer matrices, retention periods, and controlled event categories. The supplied workflow is an explicit baseline, not a universal regulatory policy.
- Configure real Ollama or another approved model service for live inference/embeddings. Offline source retrieval and deterministic comparison do not establish model validation. OCR, legacy binary Word/Excel support, and unrestricted file formats are not promised.
- Add database migrations, backups/restore verification, production database audit privileges, concurrency/load validation, monitoring, and performance targets before deployment. SQLite is a development option.
- Email/push notifications, bulk user administration, regulatory batch disposition, configurable multi-stage reviewer chains, and production document access partitions remain outside the current 13-screen development workflow. The UI shows pending review counts and overdue work without claiming external notifications were sent.
- Conduct system validation, regulatory assessment, training, and governance before regulated use. Signature content hashes and an audit screen alone do not establish Part 11 compliance.
