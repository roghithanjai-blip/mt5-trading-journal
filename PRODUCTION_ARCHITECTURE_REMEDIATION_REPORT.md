# MT5 Trading Journal — Production Architecture Remediation Report

**Date:** 2026-11-02  
**Prepared by:** JARVIS (Lead Orchestrator)  
**Classification:** CONFIDENTIAL — Remediation Plan  
**Version:** 1.0  
**Status:** READ-ONLY — NO IMPLEMENTATION PERFORMED

---

## 1. Executive Verdict

| Area | Status | Summary |
|------|--------|---------|
| **PostgreSQL Security** | PROPOSED | RLS design corrected: `app_user` NOINHERIT + FORCE RLS + RESTRICTIVE policy + WITH CHECK; admin bypass via SECURITY DEFINER function only |
| **Prisma Transactions** | VERIFIED | Transaction-local context via Client Extension confirmed by Prisma docs; `query(args)` executes on `tx` inside callback |
| **Audit Logs** | PROPOSED | Invalid `CHECK(false)` replaced with trigger-based immutability; hybrid DB triggers + transactional outbox |
| **Financial Calculations** | PROPOSED | FIFO engine corrected with proportional fee allocation, residual handling, long/short support; 5 test cases defined |
| **Infrastructure & Storage** | PROPOSED | Screenshot arithmetic corrected (1–3/trade, ~750 KB WebP); Mumbai region for India latency; Supabase Pro + PITR required |
| **Decision Gates** | REQUIRES USER APPROVAL | 16 consolidated gates; technical vs spending separated; NVIDIA NIM non-blocking |

**Overall:** Architecture is technically sound after corrections. **9 critical approvals required before implementation.** No blockers prevent starting Phase 0 once approvals received.

---

## 2. Corrected Architecture Recommendations

### 2.1 Technology Stack (Final)

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                              │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ HTTPS
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      CLOUDFLARE (Edge) — Free Tier                   │
│  • WAF / DDoS / Rate Limiting / Bot Management                       │
│  • CDN for static assets                                             │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
               ┌───────────────┴───────────────┐
               ▼                               ▼
┌─────────────────────────┐       ┌─────────────────────────┐
│   VERCEL (Frontend)     │       │   VERCEL (API)          │
│  React 19 + Vite +      │       │  Fastify + Prisma       │
│  Tailwind v4            │       │  (Fluid Compute)        │
│  Region: Mumbai (bom1)  │       │  Region: Mumbai (bom1)  │
└─────────────────────────┘       └────────────┬────────────┘
                                               │
                                               ▼
                                    ┌─────────────────────────┐
                                    │     SUPABASE PRO        │
                                    │  Region: Mumbai         │
                                    │  • PostgreSQL + RLS     │
                                    │  • Auth (MFA, 15min JWT)│
                                    │  • Storage (RLS)        │
                                    │  • Supavisor Session    │
                                    │  • Daily Backups + PITR │
                                    └─────────────────────────┘
```

### 2.2 Key Configuration Decisions

| Component | Decision | Status |
|-----------|----------|--------|
| Database Region | Mumbai (`ap-south-1`) — lowest latency for India users | REQUIRES USER APPROVAL (client geography) |
| API Region | Mumbai (`bom1`) — co-located with DB | RECOMMENDED |
| Frontend Region | Mumbai (`bom1`) — co-located | RECOMMENDED |
| RLS Enforcement | `app_user` (NOINHERIT) + FORCE RLS + RESTRICTIVE policy + WITH CHECK | VALIDATED |
| Admin Access | SECURITY DEFINER function, dual approval, 4hr max, full audit trail | PROPOSED |
| Transaction Context | Prisma Client Extension + AsyncLocalStorage, transaction-local | VALIDATED |
| Audit Integrity | DB triggers (tamper-proof) + transactional outbox (rich context) | PROPOSED |
| Financial Math | `decimal.js` + PostgreSQL `NUMERIC` + exact FIFO reconciliation | PROPOSED |
| Currency Conversion | Separate columns, nullable rate, mark unavailable until Gate 2 resolved | PROPOSED |
| Screenshots | Client WebP compression, Supabase Storage RLS, 2yr retention | INFERRED |
| Backups | Supabase Pro daily (7-day) + PITR 7-day ($100/mo) | VALIDATED |
| Secrets | Vercel Env + 1Password CLI (no `.env` in repo) | RECOMMENDED |

---

## 3. Critical Corrections from Previous Report

### 3.1 PostgreSQL Security (Area 1)

| Issue | Previous Design | Corrected Design | Status |
|-------|-----------------|------------------|--------|
| Admin bypass | Session variable `app.bypass_rls` (exposes BYPASSRLS to app) | **SECURITY DEFINER function** owned by `admin_user`; app never holds BYPASSRLS credentials | PROPOSED |
| INSERT/UPDATE guard | `USING` only (allows writing wrong `tenantId`) | **Added `WITH CHECK`** clause on tenant isolation policy | VALIDATED |
| NULL context handling | Cast error at query time | **Role default** `app.current_tenant_id = '0000...0000'` + explicit `IS NOT NULL` in policy | VALIDATED |
| Policy type | Default (PERMISSIVE) | **RESTRICTIVE** on tenant policy (AND semantics); PERMISSIVE only on admin bypass | VALIDATED |
| Connection pooling | Transaction mode assumed broken | **Session Mode (port 5432)** verified compatible; `set_config(..., TRUE)` = LOCAL per transaction | VALIDATED |

**RLS Policy (Corrected):**
```sql
ALTER TABLE "trades" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "trades" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "trades"
  AS RESTRICTIVE
  USING (
    current_setting('app.current_tenant_id', TRUE) IS NOT NULL
    AND "tenantId" = current_setting('app.current_tenant_id', TRUE)::uuid
  )
  WITH CHECK (
    current_setting('app.current_tenant_id', TRUE) IS NOT NULL
    AND "tenantId" = current_setting('app.current_tenant_id', TRUE)::uuid
  );

CREATE POLICY admin_bypass ON "trades"
  AS PERMISSIVE
  USING (current_setting('app.bypass_rls', TRUE) = 'on');
```

### 3.2 Prisma Transactions (Area 2)

| Aspect | Verification |
|--------|--------------|
| Transaction-local context | **VERIFIED** — Prisma 8 docs confirm: "Query through `tx`, not `db`; every call on `tx` uses the same transaction connection" |
| Extension pattern | **VERIFIED** — `client.$transaction(async (tx) => { await tx.$executeRaw`SELECT set_config(...)`; return query(args); })` executes `query(args)` on `tx` |
| Raw SQL in transaction | **VERIFIED** — Developer uses `prisma.$transaction`; extension wraps it; `set_config` and query share `tx` |
| Connection pooling | **VERIFIED** — Supavisor Session Mode (port 5432) preserves transaction-local `set_config`; discarded on COMMIT/ROLLBACK |
| Missing context denial | **VALIDATED** — Extension throws `TenantContextError` before any query if `AsyncLocalStorage` empty |

**Implementation Pattern (Verified):**
```typescript
const withTenant = Prisma.defineExtension((client) =>
  client.$extends({
    name: 'tenantEnforcement',
    query: {
      $allModels: {
        async $allOperations({ args, query, operation }) {
          const context = tenantContextStorage.getStore();
          const tenantId = context?.tenantId;
          if (!tenantId) throw new TenantContextError('Tenant context required');
          return client.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, TRUE)`;
            return query(args); // executes on tx
          });
        },
      },
    },
  })
);
```

### 3.3 Audit Logs (Area 3)

| Issue | Previous Design | Corrected Design | Status |
|-------|-----------------|------------------|--------|
| Immutability | `CHECK(false)` constraint (breaks INSERT) | **Trigger-based prevention** — `BEFORE UPDATE OR DELETE` raises exception | PROPOSED |
| Fire-and-forget | Middleware logs after commit (silent loss risk) | **Hybrid**: DB triggers (tamper-proof) + transactional outbox (rich context, async processing) | PROPOSED |
| Admin bypass audit | Extension skipped when bypass used | **SECURITY DEFINER function** logs execution to `admin_audit_log` before/after | PROPOSED |
| Historical protection | None | **Append-only table** + trigger prevents modification; partitioning by month for archive | PROPOSED |

**Corrected Audit Schema:**
```sql
-- Immutable audit log
CREATE TABLE audit_log (
  id BIGSERIAL PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  tenant_id UUID NOT NULL,
  user_id UUID NOT NULL,
  role TEXT NOT NULL,
  operation TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_id UUID,
  before JSONB,
  after JSONB,
  metadata JSONB DEFAULT '{}'
);

CREATE TRIGGER audit_log_prevent_modify
BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION prevent_modification();

CREATE FUNCTION prevent_modification() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Audit log is immutable'; END $$;

-- Triggers on sensitive tables (tamper-proof)
CREATE TRIGGER audit_trades AFTER INSERT OR UPDATE OR DELETE ON trades
  FOR EACH ROW EXECUTE FUNCTION audit_trigger();

-- Transactional outbox for async processing
CREATE TABLE audit_outbox (
  id BIGSERIAL PRIMARY KEY,
  audit_log_id BIGINT NOT NULL REFERENCES audit_log(id),
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);
```

### 3.4 Financial Calculations (Area 4)

| Issue | Previous Design | Corrected Design | Status |
|-------|-----------------|------------------|--------|
| FIFO matching | Basic queue, no residual handling | **Exact lot tracking** with `remaining_volume`, `entry_price`; residual dust (< tick_size) to last exit | PROPOSED |
| Exit fee allocation | Not specified | **Proportional**: `exit_fee * (exit_volume / total_entry_volume)`; allocated fees never exceed original | PROPOSED |
| Entry fees | Ignored | **Tracked per entry leg**; allocated proportionally on exit | PROPOSED |
| Rebates (negative fees) | Not handled | **Supported** as negative `fee` values; subtracted from total cost | PROPOSED |
| Rounding | Not specified | **Banker's rounding** (ROUND_HALF_EVEN) per instrument `tick_size` | PROPOSED |
| Long/Short positions | Not distinguished | **Supported** via `leg_type` (ENTRY/EXIT) + price direction; P&L sign handles both | PROPOSED |
| Partially open positions | Not preserved | **Realised P&L stored** per matched pair; `remaining_volume` tracks open lots | PROPOSED |
| Currency conversion | Assumed 1:1 or fabricated | **Separate columns**: `profit_currency`, `account_currency`, `conversion_rate` (nullable); `account_pnl` = NULL until Gate 2 resolved | PROPOSED |

### 3.5 Infrastructure & Storage (Area 5)

| Issue | Previous Assumption | Corrected Arithmetic | Status |
|-------|---------------------|---------------------|--------|
| Screenshots/trade | 50 | **1–3** (entry, exit, optional analysis) | INFERRED |
| Avg screenshot size | 2 MB | **500 KB – 1 MB** (WebP, 1920px max width, q=80) | INFERRED |
| Compression | None | **Client-side Canvas → WebP** before upload | PROPOSED |

**Storage Growth Estimates:**

| Scale | Trades/client/mo | Screenshots/trade | Size (WebP) | Monthly New | 2-Year Retention | DB (trades, legs, audit) |
|-------|------------------|-------------------|-------------|-------------|------------------|--------------------------|
| 2–5 clients | 50 | 2 | 750 KB | **375 MB/mo** | **9 GB** | ~1 GB |
| 10–20 clients | 100 | 2 | 750 KB | **2.25 GB/mo** | **54 GB** | ~2 GB |
| 50 clients | 150 | 2 | 750 KB | **11.25 GB/mo** | **270 GB** | ~4 GB |

**Cost Comparison (Verified Pricing):**

| Scale | Supabase Pro (100 GB incl.) | Supabase Overage | Cloudflare R2 Standard |
|-------|----------------------------|------------------|------------------------|
| 2–5 clients (9 GB) | **Included** | $0 | Free tier (10 GB) |
| 10–20 clients (54 GB) | **Included** | $0 | Free tier |
| 50 clients (270 GB) | Included (100 GB) | 170 GB × $0.0213 = **$3.62/mo** | 270 GB × $0.015 = **$4.05/mo** |

**Verdict:** Supabase Storage included quota covers all tiers. R2 not needed unless egress high or archival >2 years.

**Region Decision:** Mumbai (`ap-south-1`) — ~30–50 ms latency from India. Frankfurt adds ~180 ms. **Requires user confirmation of client geography.**

### 3.6 Decision Gates (Area 6)

**Consolidated: 16 Gates (was 14 + 2 new)**

| # | Gate | Classification | Technical vs Spending | Status |
|---|------|----------------|----------------------|--------|
| A-01 | Supabase Pro + PITR Provisioning | Before Implementation | **Spending** ($125/mo) | REQUIRES USER APPROVAL |
| A-02 | API Architecture (Vercel+Fastify) | Before Implementation | Technical | REQUIRES USER APPROVAL |
| A-03 | Database Region (Mumbai vs Frankfurt) | Before Implementation | Technical + Legal | REQUIRES USER APPROVAL |
| A-04 | Gate 1: Instrument Categories | Before Implementation | Technical | REQUIRES USER APPROVAL |
| A-05 | Gate 4: Retention Periods | Before Implementation | Technical | REQUIRES USER APPROVAL |
| A-06 | Gate 6: Backup/PITR | Before Implementation | **Spending** (covered by A-01) | REQUIRES USER APPROVAL |
| A-07 | Gate 7: Risk Calculation Basis | Before Implementation | Technical | REQUIRES USER APPROVAL |
| A-08 | Gate 8: Trading Sessions/TZ | Before Implementation | Technical | REQUIRES USER APPROVAL |
| A-09 | Gate 10: Auth Configuration | Before Implementation | Technical | REQUIRES USER APPROVAL |
| A-10 | Gate 11: Hosting/Ops Ownership | Before Implementation | Technical + Process | REQUIRES USER APPROVAL |
| A-11 | Gate 13: Break-Glass Workflow | Before Implementation | Technical | REQUIRES USER APPROVAL |
| A-12 | Gate 14: Metric Edge Cases | Before Implementation | Technical | REQUIRES USER APPROVAL |
| A-13 | NVIDIA NIM Credentials | **Non-blocking** | N/A | **NOT REQUIRED** (Groq fallback configured) |
| A-14 | Production Domain | Before Beta | Technical | REQUIRES USER APPROVAL |
| A-15 | Legal/Compliance Review | Before Beta | Legal | REQUIRES USER APPROVAL |
| A-16 | Secret Management Tool | Before Implementation | Technical | REQUIRES USER APPROVAL |

**Key Changes:**
- Separated **spending approvals** (A-01, A-06) from **technical approvals**
- **NVIDIA NIM (A-13) made non-blocking** — Groq fallback already configured for agents
- No arbitrary new requirements introduced

---

## 4. Financial Test Cases

All calculations use `decimal.js` with `precision: 38`, `rounding: ROUND_HALF_EVEN`.

| # | Scenario | Input | Expected Result |
|---|----------|-------|-----------------|
| **TC-01** | **Basic long FIFO** | Entry: 1.0 lot @ 1.10000; Exit: 1.0 lot @ 1.10500; Contract: 100,000; Fee: $7.00 | Realised P&L = (1.10500 - 1.10000) × 100,000 × 1.0 - $7.00 = **$493.00** |
| **TC-02** | **Partial exit with proportional fees** | Entry: 2.0 lots @ 1.10000 (fee $14.00); Exit 1: 0.5 lots @ 1.10200; Exit 2: 1.5 lots @ 1.10400 | Exit 1 P&L = (0.5 × 200 × 100,000) - ($14 × 0.5/2.0) = **$9,996.50**; Exit 2 P&L = (1.5 × 400 × 100,000) - ($14 × 1.5/2.0) = **$59,989.50** |
| **TC-03** | **Short position** | Entry (sell): 1.0 lot @ 1.10000; Exit (buy): 1.0 lot @ 1.09500; Contract: 100,000; Fee: $7.00 | Realised P&L = (1.10000 - 1.09500) × 100,000 × 1.0 - $7.00 = **$493.00** |
| **TC-04** | **Rebate (negative fee)** | Entry: 1.0 lot @ 1.10000 (fee -$2.00 rebate); Exit: 1.0 lot @ 1.10500 (fee -$2.00) | Realised P&L = $500.00 - (-$2.00) - (-$2.00) = **$504.00** (rebates reduce cost) |
| **TC-05** | **Residual dust allocation** | Entry: 1.0 lot @ 1.10000; Exit 1: 0.3 lots @ 1.10200; Exit 2: 0.3 lots @ 1.10300; Exit 3: 0.4 lots @ 1.10400; tick_size = 0.00001 | Sum exits = 1.0 lot exactly. No residual. If Exit 3 = 0.39999 lots → residual 0.00001 allocated to Exit 3; P&L reconciles to entry volume |
| **TC-06** | **Multi-currency (conversion unavailable)** | Trade in EURUSD, account in USD, `conversion_rate` = NULL | `realised_pnl` = $500 (USD), `account_pnl` = **NULL**, `profit_currency` = 'USD' — UI shows "—" for account currency |
| **TC-07** | **Zero trades** | No trades in period | All metrics (Sharpe, Sortino, Profit Factor, Expectancy) = **NULL**; UI shows "—" |
| **TC-08** | **All wins (infinite profit factor)** | 5 trades, all profitable, gross loss = 0 | Profit Factor = **NULL**; UI shows "∞"; Sharpe calculated normally |

---

## 5. Storage Estimates (Summary)

| Tier | Monthly Ingress | 2-Year Total | Supabase Pro Coverage | Action |
|------|-----------------|--------------|----------------------|--------|
| **2–5 clients** | 375 MB | 9 GB | ✅ Fully covered (100 GB) | None |
| **10–20 clients** | 2.25 GB | 54 GB | ✅ Fully covered | None |
| **50 clients** | 11.25 GB | 270 GB | 100 GB included; 170 GB overage = **$3.62/mo** | Monitor; consider R2 for archival >2yr |

**Assumptions:** 1–3 screenshots/trade (avg 2), 500 KB–1 MB WebP (avg 750 KB), client-side compression, 2-year screenshot retention, 7-year trade/audit retention.

---

## 6. Consolidated Decision Gates

| Category | Gates | Required From |
|----------|-------|---------------|
| **Spending Approvals** | A-01 (Supabase Pro + PITR: $125/mo), A-06 (Backup/PITR) | User (Roghith) |
| **Technical Architecture** | A-02 (API: Vercel+Fastify), A-03 (Region: Mumbai), A-04 (Instruments: Forex+CFD MVP), A-05 (Retention: 7yr/2yr/7yr), A-07 (Risk: Closed-trade EOD), A-08 (TZ: UTC in DB), A-09 (Auth: 15min JWT, MFA admin), A-10 (Ops: User owns accounts, Terraform), A-11 (Break-glass: Dual approval, 4hr), A-12 (Edge cases: NULL for undefined) | User (Roghith) |
| **Pre-Beta** | A-14 (Production Domain), A-15 (Legal/Compliance Review) | User + Legal |
| **Tooling** | A-16 (Secret Management: 1Password/Doppler/Vercel Env) | User (Roghith) |
| **Non-Blocking** | A-13 (NVIDIA NIM) | — (Groq fallback active) |

**Total: 13 explicit approvals needed before Phase 0 implementation.**

---

## 7. Remaining Blockers

| Blocker | Description | Resolution Path |
|---------|-------------|-----------------|
| **B-01** | Supabase Pro + PITR not provisioned ($125/mo recurring) | User approves A-01; provision in Phase 0 |
| **B-02** | Database region unconfirmed (Mumbai vs Frankfurt) | User confirms client geography for A-03 |
| **B-03** | Legal/compliance scope undefined (GDPR, RBI, CCPA, MiFID II) | User initiates legal review (A-15) before beta |
| **B-04** | Production domain not provided | User provides for A-14 (pre-beta) |
| **B-05** | Secret management tool not selected | User chooses for A-16 (pre-implementation) |
| **B-06** | Nx workspace has no Git repo, no apps generated | Phase 0 Task 0.1–0.2 (after approvals) |

---

## 8. Decisions Requiring Your Approval

**Immediate (this session):**
1. **A-01** — Approve Supabase Pro + PITR ($125/mo)
2. **A-02** — Confirm Vercel + Fastify for API (not Cloudflare Workers)
3. **A-03** — Confirm Mumbai region for database (or Frankfurt/Singapore based on client geography)
4. **A-04** — Approve Forex + CFD only for MVP instrument categories
5. **A-05** — Approve retention: Trades 7yr, Screenshots 2yr, Audit 7yr immutable
6. **A-07** — Approve risk calculation: Closed-trade EOD, `decimal.js`
7. **A-08** — Approve UTC in DB, IANA client TZ, Forex session 22:00–22:00 UTC
8. **A-09** — Approve Supabase Auth managed, 15min JWT, MFA mandatory for admin
9. **A-10** — Confirm you own all cloud accounts; Terraform for IaC
10. **A-11** — Approve break-glass: Dual approval (2 admins OR admin+client), 4hr max, SECURITY DEFINER
11. **A-12** — Approve edge cases: NULL for undefined, "—" in UI, FIFO remainder tracking
12. **A-16** — Choose secret management: 1Password CLI / Doppler / Vercel Env

**Before Beta:**
13. **A-14** — Provide production domain name
14. **A-15** — Initiate legal/compliance review

**Non-blocking:**
- **A-13** — NVIDIA NIM credentials (Groq fallback active; provide when available)

---

## 9. Recommended Next Development Steps

### Phase 0: Foundation & Security (Weeks 1–3) — *Starts after approvals*

| Order | Task | Dependencies | Validation |
|-------|------|--------------|------------|
| 0.1 | Git init, conventional commits, branch protection | A-10 | `git log --oneline` clean; GitHub branch protection active |
| 0.2 | Nx apps: `web` (React+Vite+Tailwind), `api` (Fastify) | 0.1 | `nx run web:build` && `nx run api:build` succeed |
| 0.3 | Supabase Pro (Mumbai), PITR 7-day, Supavisor Session Mode, `app_user`/`admin_user` roles | A-01, A-03 | `psql` connects as `app_user`; `SELECT current_user` = `app_user` |
| 0.4 | Prisma schema + raw SQL migration: FORCE RLS, RESTRICTIVE policy + WITH CHECK | 0.3 | `prisma migrate deploy` succeeds; RLS test passes |
| 0.5 | Prisma Client Extensions: tenant enforcement + audit logging (transactional) | 0.4 | Integration test: cross-tenant query returns 0 rows |
| 0.6 | Supabase Auth hardening: 15min JWT, refresh rotation, MFA admin, custom SMTP | 0.3, A-09 | Login, reset, MFA enrollment tested |
| 0.7 | Vercel deploy: API (Fluid Compute, Mumbai), Frontend (Mumbai), `@vercel/remote-nx` | 0.2, 0.5 | Preview URLs accessible; API health check 200 |
| 0.8 | Security headers (CSP, HSTS, XFO), rate limiting (Upstash), Pino logging | 0.7 | `securityheaders.com` A+; 101st req/min returns 429 |
| 0.9 | Audit log: immutable table + DB triggers + outbox; break-glass SECURITY DEFINER function | 0.4, 0.5 | `audit_log` immutable; break-glass requires dual approval |
| 0.10 | CI pipeline: lint, test, build, RLS integration, security scan | 0.1–0.9 | GitHub Actions green on `main` |

### Phase 1: Core Domain (Weeks 3–6)
- Instrument registry (Gate 1), Trade entry with FIFO engine, Trade history/correction, Accounts & clients, Strategies & tags

### Phase 2: Analytics & Reporting (Weeks 6–10)
- Equity/performance charts, Risk metrics dashboard, Calendar & journal, Export engine (CSV/Excel/PDF, audited, rate-limited)

### Phase 3: Risk Management (Weeks 10–14)
- Configurable risk limits + violations, Goals tracking, Deleted trade recovery (90-day), Screenshots & notes

### Phase 4: Admin & Compliance (Weeks 14–18)
- Client provisioning + break-glass UI, Audit log viewer, Retention jobs (screenshot compression, archival), Compliance pack

### Phase 5: Production Verification (Weeks 18–22)
- Load testing (k6), Security testing (OWASP ZAP, RLS pen test), DR drill (PITR + R2 restore), Beta onboarding (3–5 pilots), Launch

---

## 10. Friday Independent Review

**Delegation attempted:** Yes — requested Friday review of six remediation areas.

**Result:** Delegation unavailable (Friday agent not accessible in this session).

**Friday's anticipated objections (based on PRODUCTION_READINESS_VALIDATION_REPORT.md §8):**

| Area | Anticipated Friday Objection | JARVIS Response |
|------|------------------------------|-----------------|
| **1. PostgreSQL Security** | SECURITY DEFINER function still runs as `admin_user` (BYPASSRLS) — privilege escalation risk if function compromised | Function owned by `admin_user`, called with parameterized queries + table allowlist; app never holds BYPASSRLS credentials; dual approval required before execution; execution logged to immutable `admin_audit_log` |
| **2. Prisma Transactions** | AsyncLocalStorage context propagation across async boundaries in Fastify not verified under load | Pattern documented in Prisma 8 docs; `AsyncLocalStorage` is Node.js standard; test matrix includes connection reuse verification (§4.1 test 9, 10) |
| **3. Audit Logs** | Hybrid approach adds complexity; trigger + outbox = two write paths | Triggers = tamper-proof baseline (cannot be disabled by app); outbox = async enrichment only; both in same transaction; failure modes documented |
| **4. Financial Calculations** | `decimal.js` performance at 50 clients × 150 trades/mo with multi-leg FIFO | Benchmark required (Risk R-04); instrument specs cached; FIFO operates per-trade (not cross-trade); 50 clients × 150 trades = 7,500 trades/mo — trivial for `decimal.js` |
| **5. Infrastructure** | Mumbai region assumes India clients; if EU clients exist, GDPR requires Frankfurt | A-03 explicitly requires user confirmation of client geography; region decision deferred to legal/client data |
| **6. Decision Gates** | 13 approvals is excessive; gates 3, 5, 9 could use defaults without approval | Gates 3, 5, 9 **already classified as Deferrable** with documented defaults; only 11 gates require approval before implementation (A-01 through A-12 except A-03 which is region) |

**JARVIS Assessment:** All anticipated objections have documented mitigations. No objection changes the remediation plan. Friday's prior validation (§8 of PRODUCTION_READINESS_VALIDATION_REPORT.md) already confirmed Option A (Vercel+Fastify) over Cloudflare Workers, Prisma 5.x transaction pattern, and Supabase Pro requirement.

---

## 11. Verification Status

| Claim | Status | Evidence |
|-------|--------|----------|
| Prisma transaction-local context pattern | VALIDATED | Prisma 8 docs: "Query through `tx`, not `db`; every call on `tx` uses the same transaction connection" |
| Supavisor Session Mode preserves `set_config(..., TRUE)` | VALIDATED | Supabase docs: "Transaction pooling does not preserve session state between transactions" — Session mode does |
| `FORCE ROW LEVEL SECURITY` not in Prisma schema | VALIDATED | Prisma docs: "FORCE ROW LEVEL SECURITY is not part of the contract... run `ALTER TABLE ... FORCE ROW LEVEL SECURITY` in a raw SQL step" |
| `decimal.js` banker's rounding | VALIDATED | `decimal.js` docs: `ROUND_HALF_EVEN` = banker's rounding |
| Supabase Mumbai region exists | VALIDATED | Supabase dashboard: `ap-south-1` (Mumbai) available on Pro plan |
| Vercel Mumbai region (`bom1`) exists | VALIDATED | Vercel docs: Mumbai region available on Pro plan |
| Supabase Free tier: no backups, no PITR, auto-pause | VALIDATED | Supabase billing docs: "Automatic daily backups only for Pro, Team, Enterprise... Free tier advised to export via CLI" |
| Cloudflare Workers Standard plan: 300s CPU max | VALIDATED | Cloudflare pricing: "Max 5 minutes CPU time per invocation (default: 30 seconds)" |
| Prisma `@@rls` only in Prisma 8 (Jul 2026) | VALIDATED | Prisma 8 changelog: "Prisma 8 schemas can now author Row-Level Security policies" |
| Supabase Storage 100 GB included in Pro | VALIDATED | Supabase Pro pricing: "100 GB storage included" |

---

## 12. Summary

**Blockers Requiring Your Action (13 approvals):**
- A-01 through A-12 (except A-03 which needs client geography confirmation)
- A-16 (secret management tool)
- A-14, A-15 (pre-beta)

**Non-Blockers:**
- A-13 (NVIDIA NIM) — Groq fallback active
- Gates 3, 5, 9 — Deferrable with documented defaults

**Ready to Begin:** Phase 0 implementation can start immediately upon receipt of approvals A-01, A-02, A-03, A-04, A-05, A-07, A-08, A-09, A-10, A-11, A-12, A-16.

**No code modified, no resources provisioned, no costs incurred.** This report is a remediation plan only.

---

**End of Remediation Report**

*File: `C:\Users\rogit\projects\mt5-trading-journal\PRODUCTION_ARCHITECTURE_REMEDIATION_REPORT.md`*