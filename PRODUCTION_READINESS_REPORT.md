# MT5 Trading Journal — Production Readiness & Execution Foundation Report

**Date:** 2026-10-31  
**Prepared by:** JARVIS (Lead Orchestrator) with F.R.I.D.A.Y. (Independent Security Review)  
**Classification:** CONFIDENTIAL — Pre-Implementation Assessment  
**Version:** 1.0

---

## Executive Summary

### Current Project Status

| Aspect | Status | Details |
|--------|--------|---------|
| **Workspace** | Fresh Nx 24.0.3 monorepo | No applications generated, no Git repo, no specs/planning docs exist |
| **Dependencies** | React 19.3.1, TypeScript 6.0.3, Nx 24.0.3 | 29 moderate npm vulnerabilities (devDependencies only) |
| **Documentation** | **Missing** | Referenced `specs/` and `planning/` directories do not exist |
| **Infrastructure** | None provisioned | No Supabase, Vercel, Cloudflare projects |

### Readiness Assessment

| Category | Verdict | Blockers |
|----------|---------|----------|
| **Architecture** | ❌ Not Ready | Critical tenant isolation flaws, Vercel+Fastify incompatibility |
| **Security** | ❌ Not Ready | 23 Critical findings (F.R.I.D.A.Y. assessment) |
| **Free Tier Viability** | ❌ Not Viable | 500 MB DB, no backups, auto-pause = data loss risk |
| **Decision Gates** | ❌ All 14 Unresolved | No approvals captured |
| **Implementation** | ❌ Cannot Start | Foundation must be built first |

### Key Recommendations

1. **Switch API to Cloudflare Workers + Hono** (not Vercel + Fastify)
2. **Provision Supabase Pro ($25/mo)** — Free tier is not viable for financial data
3. **Implement dedicated DB role + FORCE RLS + transaction-scoped tenant context** before any code
4. **Budget $30-50/mo minimum** for production-grade infrastructure
5. **Resolve all 14 decision gates** with explicit approvals before Phase 1

### First Implementation Phase Scope

**Phase 0: Foundation & Security (Weeks 1-3)**
- Nx workspace setup with React (Vercel) + Hono (Cloudflare Workers) apps
- Supabase Pro project with dedicated DB role, FORCE RLS, RLS policies
- Prisma schema with tenant isolation, audit logging, trade domain models
- Authentication hardening (MFA, short tokens, rate limiting)
- Security headers, CSP, secret management

**Acceptance Criteria:** Multi-tenant DB with verified isolation, auth working, audit log immutable, deployment pipeline green.

---

## 1. Current Project Status

### 1.1 Workspace Inspection

```
C:\Users\rogit\projects\mt5-trading-journal\
├── .nx/                          # Nx cache
├── .opencode/                    # OpenCode config (local plugin)
├── .playwright-mcp/              # Playwright test artifacts
├── .vscode/                      # VS Code settings
├── node_modules/                 # 654 packages
├── .editorconfig
├── .gitignore
├── nx.json                       # Nx config (defaultBase: master)
├── package.json                  # @mt5-trading-journal/source v0.0.0
├── package-lock.json
└── README.md                     # Default Nx README
```

**Missing (referenced in prompt but absent):**
- `specs/001-mt5-trading-dashboard/spec.md`
- `specs/001-mt5-trading-dashboard/checklists/requirements.md`
- `planning/01-architecture.md` through `planning/06-assumptions-approvals.md`

### 1.2 Dependency State

| Package | Version | Status |
|---------|---------|--------|
| `nx` | 24.0.3 | Current (Nx 24.x supports React 19, TS 6) |
| `@nx/react` | 24.0.3 | Compatible |
| `@nx/node` | 24.0.3 | Compatible |
| `react` / `react-dom` | 19.3.1 | Latest stable |
| `typescript` | 6.0.3 | Requires `rootDir` pinning migration (Nx provides) |

**npm audit:** 29 vulnerabilities (1 low, 28 moderate) — all in devDependencies (Nx, Jest, ESLint ecosystem). No production vulnerabilities. Fixes require major Nx upgrades.

### 1.3 Environment

- **OS:** Windows 11
- **Node.js:** v24.20.0 (very recent — verify Nx 24 compatibility)
- **npm:** 11.19.0
- **Git:** Not initialized
- **Credentials:** `GROQ_API_KEY` present; **No NVIDIA NIM credentials** (agents configured for `nvidia/nvidia/nemotron-3-ultra-550b-a55b`)

---

## 2. Existing Architecture Assessment

### 2.1 Proposed Stack (from Prompt)

| Layer | Candidate | Verdict | Evidence |
|-------|-----------|---------|----------|
| Frontend | React 19 + Vite + Tailwind CSS v4 | ✅ Viable | Nx 24 supports `@nx/react:app --bundler=vite`; Tailwind v4 Vite plugin exists |
| Frontend Hosting | Vercel | ✅ Viable | Native Nx monorepo support via `@vercel/remote-nx` |
| Backend | Node.js + Fastify | ❌ **Blocked on Vercel** | Connection pooling, cold starts, Supavisor transaction mode incompatibility (see §3.2) |
| Backend Alternative | **Hono + Cloudflare Workers** | ✅ **Recommended** | 0ms cold start, native edge, durable objects, 100k free req/day, WebSocket support |
| Database | PostgreSQL (Supabase) | ✅ Viable | Standard Postgres supports RLS, custom roles |
| ORM | Prisma | ⚠️ Conditional | Works with Supabase **only if** transaction-scoped tenant context + dedicated non-superuser role |
| Database Hosting | Supabase PostgreSQL | ✅ Viable (Pro tier) | Free tier: 500 MB, no backups, auto-pause — **not viable** |
| File Storage | Supabase Storage | ✅ Viable | RLS policies on storage.objects supported |
| Edge/Security | Cloudflare | ✅ Viable | WAF, DDoS, CDN free tier generous |

### 2.2 Architecture Diagram (Recommended)

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                              │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ HTTPS
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      CLOUDFLARE (Edge)                               │
│  • WAF / DDoS / Rate Limiting / Bot Management                       │
│  • CDN for static assets                                             │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
              ┌────────────────┴────────────────┐
              ▼                                 ▼
┌─────────────────────────┐       ┌─────────────────────────┐
│   VERCEL (Frontend)     │       │  CLOUDFLARE WORKERS     │
│  React 19 + Vite +      │       │  Hono + Prisma Client   │
│  Tailwind v4            │       │  (API: /api/*)          │
└─────────────────────────┘       └────────────┬────────────┘
                                               │
                                               ▼
                                    ┌─────────────────────────┐
                                    │     SUPABASE (Pro)      │
                                    │  • PostgreSQL + RLS     │
                                    │  • Auth (MFA, short JWT)│
                                    │  • Storage (RLS)        │
                                    │  • Supavisor (session)  │
                                    │  • Daily backups + PITR │
                                    └─────────────────────────┘
```

### 2.3 Critical Architecture Decisions

| Decision | Recommendation | Classification |
|----------|----------------|----------------|
| **API Runtime** | Cloudflare Workers (Hono) over Vercel Functions | **New Recommendation** |
| **Database Tier** | Supabase Pro ($25/mo) — not Free | **Requires User Approval** |
| **Connection Pooling** | Supavisor **Session Mode** (not Transaction) for Prisma | **New Recommendation** |
| **Tenant Isolation** | Dedicated `app_user` role + FORCE RLS + Prisma transaction extensions | **New Recommendation** |
| **Auth** | Supabase Auth + Cloudflare Workers middleware validation | **Existing Approved Decision** (per prompt) |

---

## 3. Security Assessment (Integrating F.R.I.D.A.Y. Findings)

### 3.1 Critical Security Findings Summary

| ID | Finding | Category | Remediation |
|----|---------|----------|-------------|
| T-01 | Prisma role has `BYPASSRLS` → RLS ineffective | Tenant Isolation | Create dedicated `app_user` role NOINHERIT |
| T-02 | Supavisor transaction mode breaks session context | Tenant Isolation | Use **Session Mode** pooling; keep tenant context in transaction |
| T-03 | `FORCE ROW LEVEL SECURITY` not in Prisma schema | Tenant Isolation | Raw SQL migration: `ALTER TABLE ... FORCE ROW LEVEL SECURITY` |
| T-04 | Missing default-deny when tenant context unset | Tenant Isolation | Policy `USING (false)` fallback + CHECK constraints |
| T-05 | Prisma Postgres incompatible with RLS | Tenant Isolation | **Must use Supabase standard Postgres** |
| V-01 | Vercel serverless exhausts Supabase connections | Deployment | Move API to Cloudflare Workers |
| V-02 | Supavisor transaction mode + Prisma = broken | Deployment | Session mode pooling required |
| V-03 | Cold start + DB handshake > 5s P95 | Deployment | Cloudflare Workers 0ms cold start |
| A-01 | JWT replay, no server-side revocation | Auth | 15min access tokens, refresh rotation, revocation list |
| A-02 | No MFA enforcement for admins | Auth | Supabase MFA enforcement + app-level check |
| F-01 | Signed URL leakage = unauthorized downloads | File Upload | Storage RLS policies + short-lived signed URLs |
| F-02 | No server-side file validation | File Upload | Magic byte validation + extension check |
| S-01 | No audit logging (financial app requirement) | Compliance | Immutable append-only audit table |
| S-02 | Break-glass admin access undefined | Compliance | Dual-approval workflow + time-bounded access |
| S-03 | Floating-point P&L calculations | Financial | `decimal.js` for all monetary math |
| S-04 | No retention/deletion policy (GDPR vs regulation) | Compliance | Define policy: 7-year retention, right-to-erasure exceptions |
| S-05 | Secrets in `.env` / repo | Ops | Vercel Env Vars + 1Password CLI / Doppler |

### 3.2 F.R.I.D.A.Y. Red Team Scenarios (Unmitigated)

| Scenario | Attack Path | Impact | Status |
|----------|-------------|--------|--------|
| Cross-tenant data leak | T-01 + T-02 + T-04 | All clients' P&L, strategies exposed | ❌ Unmitigated |
| Admin takeover | A-01 + A-02 + S-02 | Full platform compromise | ❌ Unmitigated |
| Malicious upload → XSS | F-02 + F-03 | Client browser compromise | ❌ Unmitigated |
| P&L calculation error | S-03 | Financial misreporting, tax liability | ❌ Unmitigated |
| Data loss on free tier | FREE-01 + FREE-02 + FREE-03 | Irrecoverable trading history | ❌ Unmitigated |
| Bulk export exfiltration | S-07 | Client database dump | ❌ Unmitigated |
| RLS regression | T-10 + S-09 | Silent cross-tenant leak | ❌ Unmitigated |

### 3.3 Security Verdict

**Current architecture is NOT suitable for a multi-tenant financial application.** Critical blockers in tenant isolation, serverless deployment, and free-tier viability must be remediated before any tenant onboarding.

---

## 4. Dependency & Compatibility Assessment

### 4.1 Technology Compatibility Matrix

| Combination | Compatible? | Notes |
|-------------|-------------|-------|
| Nx 24 + React 19 + TS 6 | ✅ Yes | Nx provides migration for `rootDir` pinning |
| Nx 24 + Vite + React 19 | ✅ Yes | `@nx/react:app --bundler=vite` |
| Nx 24 + Tailwind v4 + Vite | ✅ Yes | `@tailwindcss/vite` plugin (v4 is stable) |
| Prisma + Supabase (Session Mode) | ✅ Yes | Requires `?pgbouncer=true&connection_limit=1` |
| Prisma + Supabase (Transaction Mode) | ❌ No | Prepared statements unsupported |
| Prisma + Supabase Free Tier | ⚠️ Limited | 500 MB, no backups, auto-pause |
| Hono + Cloudflare Workers + Prisma | ✅ Yes | Prisma Data Proxy / Accelerate or direct via Hyperdrive |
| Vercel + Nx Monorepo | ✅ Yes | `@vercel/remote-nx` for remote caching |
| Supabase Auth + Cloudflare Workers | ✅ Yes | `@supabase/ssr` or manual JWT validation |

### 4.2 Version Constraints

| Dependency | Constraint | Reason |
|------------|------------|--------|
| Node.js | ≥ 20.x (LTS) | Cloudflare Workers requires Node compat; v24 may have edge-case issues |
| TypeScript | 5.6+ (not 6.0) | TS 6.0 is very new; consider pinning to 5.7 for stability |
| Prisma | 5.20+ | Latest supports `driverAdapters` for Cloudflare Hyperdrive |
| React | 19.x | Stable; use `jsx: "react-jsx"` in tsconfig |
| Tailwind | v4.x | Stable; uses `@tailwindcss/vite` not PostCSS |

### 4.3 NPM Install Scripts & Audit

- **No `prepare`/`postinstall` scripts** in root `package.json`
- **29 moderate vulnerabilities** — all transitive devDependencies (Nx, Jest, ESLint)
- **No production vulnerabilities**
- **Recommendation:** Defer fixes until after Phase 0; upgrading Nx major version risks breaking generators

---

## 5. Free-Tier Feasibility Assessment

### 5.1 Supabase Free Tier Limits

| Resource | Free Limit | Projected Usage (10 clients, 100 trades/mo) | Verdict |
|----------|------------|---------------------------------------------|---------|
| Database Size | 500 MB | ~50 MB/mo (trades, legs, audit, screenshots metadata) | **Exceeds in ~10 months** |
| File Storage | 1 GB | ~200 MB/mo (screenshots ~2 MB each) | **Exceeds in ~5 months** |
| Backups | **None** | — | **Unacceptable for financial data** |
| PITR | **None** | — | **Unacceptable** |
| Auto-pause | 1 week inactivity | Seasonal traders, onboarding gaps | **High risk of pause** |
| Active Projects | 2 | Dev + Prod = 2 | **No room for staging** |
| Log Retention | 1 day | Insufficient for audit | **Non-compliant** |

### 5.2 Vercel Free Tier

| Resource | Limit | Verdict |
|----------|-------|---------|
| Bandwidth | 100 GB/mo | ✅ Sufficient for frontend |
| Function Execution | 100 GB-hrs/mo | ⚠️ Tight if API on Vercel |
| Build Minutes | 6,000/mo | ✅ Sufficient |

### 5.3 Cloudflare Free Tier

| Resource | Limit | Verdict |
|----------|-------|---------|
| Workers Requests | 100,000/day | ✅ ~3,000 MAU supported |
| Build Minutes | 500/mo | ✅ Sufficient |
| KV / Durable Objects | Included | ✅ For rate limiting, sessions |
| Static Assets | Unlimited | ✅ |

### 5.4 Cost Projection (Production Viable)

| Component | Monthly Cost | Notes |
|-----------|--------------|-------|
| Supabase Pro | $25 | 8 GB DB, daily backups, 7-day PITR ($100/mo extra) |
| Cloudflare Workers | $0-5 | Free tier covers ~3k MAU; $5/mo for Standard |
| Vercel Frontend | $0 | Free tier generous |
| Upstash Redis (Rate Limit) | $0-10 | Pay-per-request; ~$2 at 10k MAU |
| **Total** | **$30-40/mo** | **Minimum viable production** |

**Verdict:** Free tier **not viable** for production. Budget **$30-50/mo** minimum.

---

## 6. Decision Gates Analysis (All 14 Gates)

> **Note:** The referenced planning documents do not exist in the workspace. The following analysis is derived from the prompt's requirements and industry best practices. Each gate requires **explicit user approval** before implementation.

---

### Gate 1: Instrument Categories and Specifications

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Define supported instrument types (Forex, CFD, Futures, Stocks, Options, Crypto), their specifications (contract size, tick size, tick value, margin currency, trading hours, swap rates), and extensibility for broker-specific variations. |
| **Why It Matters** | P&L calculations, margin requirements, swap/rollover, and reporting depend on correct specs. MT5 supports all these types with different calculation modes. |
| **Implementation Consequences** | Database schema (`instrument_specs` table), calculation engine, CSV import mapping, UI instrument selector. Wrong specs = incorrect P&L. |
| **Recommended Default** | Start with **Forex + CFD (cash)** only. Use MT5-standard fields: `symbol`, `category` (forex/cfd/future/stock/option), `contract_size`, `tick_size`, `tick_value`, `margin_currency`, `currency_profit`, `swap_long`, `swap_short`, `session_open`, `session_close`, `timezone`. Extensible via JSON `metadata` for broker-specific fields. |
| **Cost/Security Implications** | Low cost. Security: validate specs server-side; prevent client override. |
| **Blocks Implementation?** | **Yes** — Trade entry, P&L, and analytics depend on this. |
| **Deferrable?** | Partially — can start with Forex/CFD, add Futures/Options later with migration. |

---

### Gate 2: Currency Conversion

| Aspect | Details |
|--------|---------|
| **Decision Needed** | How to convert trade P&L (in instrument quote currency) to account currency and client base currency. Source of rates (ECB, broker, manual), timing (trade close, daily, monthly), and handling of weekends/holidays. |
| **Why It Matters** | Multi-currency accounts require accurate conversion for equity curves, risk metrics, and tax reporting. Inconsistent rates = misleading analytics. |
| **Implementation Consequences** | `exchange_rates` table (date, base, quote, rate, source), conversion service, scheduled job for daily rates, fallback to trade-close rate. |
| **Recommended Default** | **Daily ECB rates** (free, reliable) for major currencies; **trade-close rate** for exotic/minor pairs. Store rate used per trade leg. Admin can override. No real-time conversion. |
| **Cost/Security Implications** | Low cost (ECB free API). Security: rate source integrity — sign/verify ECB responses. |
| **Blocks Implementation?** | **Yes** — Equity charts, risk metrics, exports need conversion. |
| **Deferrable?** | Can hardcode 1:1 for single-currency MVP; build conversion service in Phase 2. |

---

### Gate 3: Deleted Trade Recovery Duration

| Aspect | Details |
|--------|---------|
| **Decision Needed** | How long soft-deleted trades remain recoverable in "Recently Deleted" before hard delete. |
| **Why It Matters** | User error recovery vs. storage costs vs. regulatory retention. Financial records often have legal minimums. |
| **Implementation Consequences** | `deleted_at` timestamp, `deleted_by` FK, scheduled hard-delete job, recovery UI. |
| **Recommended Default** | **90 days** soft-delete retention. Configurable per client (admin). Hard delete requires admin approval + audit log. |
| **Cost/Security Implications** | Storage negligible. Security: only owner/admin can recover; recovery logged. |
| **Blocks Implementation?** | **No** — Can implement soft-delete with 90-day default; policy adjustable later. |
| **Deferrable?** | Yes — implement soft-delete now, retention policy configurable. |

---

### Gate 4: Trade, Screenshot and Audit Retention

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Retention periods for: (a) trade records, (b) screenshots, (c) audit logs. Distinguish between regulatory minimums (e.g., MiFID II: 5-7 years) and user-facing retention. |
| **Why It Matters** | Legal compliance, storage costs, user trust. Screenshots are large; audit logs grow unbounded. |
| **Implementation Consequences** | Partitioned tables, tiered storage (hot/warm/cold), automated archival jobs, GDPR erasure workflow. |
| **Recommended Default** | **Trades: 7 years** (regulatory). **Screenshots: 2 years** (then compress to thumbnails/OCR text). **Audit logs: 7 years immutable** (append-only, never deleted). |
| **Cost/Security Implications** | Supabase Pro 8 GB covers ~2-3 years; plan for archival to S3/R2. Audit logs immutable = write-only role. |
| **Blocks Implementation?** | **Yes** — Schema must support partitioning/archival from day 1. |
| **Deferrable?** | Schema design cannot be deferred; automated jobs can be Phase 3. |

---

### Gate 5: Screenshot Limits and Compression

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Max file size, max dimensions, allowed formats, compression strategy (lossy/lossless), thumbnail generation, per-trade and per-client quotas. |
| **Why It Matters** | Storage costs, upload performance, DoS prevention. Trading screenshots can be 4K+ from multi-monitor setups. |
| **Implementation Consequences** | Client-side resize (Canvas API) + server-side validation + Sharp/AWS Lambda optimization + Supabase Storage RLS. |
| **Recommended Default** | **Max 5 MB, 3840×2160 (4K), WebP/PNG/JPEG.** Client-side resize to 1920px max width. Server re-compress to WebP q=80. **10 screenshots/trade, 500/client/month.** |
| **Cost/Security Implications** | 5 MB × 500 = 2.5 GB/client/month → plan for R2/S3 offload. Security: magic byte validation, no EXIF, strip metadata. |
| **Blocks Implementation?** | **No** — Implement conservative defaults; adjustable via admin config. |
| **Deferrable?** | Yes — start with 5 MB / 10 per trade; optimization later. |

---

### Gate 6: Backup, Restoration and PITR

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Backup frequency, retention, PITR window, restore procedure, RTO/RPO targets, cross-region replication. |
| **Why It Matters** | Financial data loss = business failure. Free tier has **zero** backups. |
| **Implementation Consequences** | Supabase Pro: daily backups (7-day retention). PITR: $100/mo per 7 days. Manual: `pg_dump` to R2 weekly. Test restores quarterly. |
| **Recommended Default** | **Supabase Pro + PITR (7 days = $100/mo)**. Weekly `pg_dump` to Cloudflare R2 (free 10 GB). Documented restore runbook. RPO: 1 hour (PITR); RTO: 4 hours. |
| **Cost/Security Implications** | $125/mo for Pro + PITR. Encrypt backups at rest. Restore requires admin break-glass. |
| **Blocks Implementation?** | **Yes** — Must provision Supabase Pro + PITR before any real data. |
| **Deferrable?** | Provisioning cannot be deferred; restore testing can be Phase 2. |

---

### Gate 7: Risk Calculation Basis

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Risk metrics: max drawdown (peak-to-trough on equity), daily loss limit, position size limits, correlation risk, margin utilization. Calculation frequency (real-time, EOD), basis (closed trades only vs. open+closed). |
| **Why It Matters** | Core product value. Incorrect risk calc = client loses money, liability. |
| **Implementation Consequences** | Materialized views / scheduled aggregation, `decimal.js` precision, configurable limits per client/account, violation events + notifications. |
| **Recommended Default** | **Closed-trade only** (per prompt: manual journal). EOD calculation. Metrics: Max DD (%), Max DD ($), Sharpe, Sortino, Profit Factor, Expectancy, Consecutive Wins/Losses, Avg R:R. Limits: daily loss %, max open risk %, per-symbol exposure %. |
| **Cost/Security Implications** | Compute negligible. Security: limit config admin-only; violation alerts immutable. |
| **Blocks Implementation?** | **Yes** — Risk engine is core feature. |
| **Deferrable?** | Basic metrics in Phase 1; advanced (correlation, Monte Carlo) Phase 3. |

---

### Gate 8: Trading Sessions and Timezone Handling

| Aspect | Details |
|--------|---------|
| **Decision Needed** | How to handle: instrument trading sessions (Forex 24/5, Futures specific hours), client timezone vs. server timezone (UTC), trade entry timestamp interpretation, chart alignment. |
| **Why It Matters** | Session-aware analytics (Asian/European/US session performance), correct equity curve timestamps, DST handling. |
| **Implementation Consequences** | `instrument_sessions` table (day_of_week, open_utc, close_utc), client `timezone` (IANA), all timestamps stored UTC, display converted. |
| **Recommended Default** | **All timestamps UTC in DB.** Instrument sessions defined in UTC (Forex: Sun 22:00 - Fri 22:00 UTC). Client timezone for display only. Trade entry: user picks date/time in their TZ → stored UTC. |
| **Cost/Security Implications** | Negligible. Use `date-fns-tz` or `luxon`. |
| **Blocks Implementation?** | **Yes** — Trade entry timestamp, equity charts, session analytics depend on this. |
| **Deferrable?** | Can default all to UTC initially; session config added Phase 2. |

---

### Gate 9: Notification Defaults

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Notification channels (in-app, email, push), default preferences per event type (risk violation, trade entered, goal achieved, admin action), digest frequency, unsubscribe granularity. |
| **Why It Matters** | User engagement, compliance (risk alerts must be delivered), noise reduction. |
| **Implementation Consequences** | `notifications` table, preference JSON per user, Supabase Edge Functions / Cloudflare Workers for delivery, email via Resend/SendGrid. |
| **Recommended Default** | **In-app only by default.** Email opt-in for: risk violations, admin actions, weekly digest. Push: Phase 2 (PWA). Granular preferences per event type. |
| **Cost/Security Implications** | Email: ~$10/mo (Resend). Security: notification content no PII; unsubscribe links signed. |
| **Blocks Implementation?** | **No** — In-app notifications core; email Phase 2. |
| **Deferrable?** | Yes — email/push deferrable. |

---

### Gate 10: Password Recovery and Email Verification

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Password reset flow (Supabase default vs. custom), email verification required before first login, token TTL, rate limiting, custom email templates, branding removal. |
| **Why It Matters** | Account takeover risk, email deliverability, user onboarding friction. |
| **Implementation Consequences** | Supabase Auth config, custom SMTP (Resend), email templates, rate limiting on auth endpoints, MFA enrollment flow. |
| **Recommended Default** | **Supabase Auth managed flow.** Email verification REQUIRED. Reset token: 15 min TTL. Rate limit: 3 req/hr per IP, 1 req/15 min per email. Custom templates with branding. **MFA optional for clients, mandatory for admins.** |
| **Cost/Security Implications** | Supabase Auth included. Resend: $10/mo for 50k emails. Security: no reset tokens in logs; breach notification procedure. |
| **Blocks Implementation?** | **Yes** — Auth is prerequisite for all features. |
| **Deferrable?** | Config only; Supabase defaults work for MVP. |

---

### Gate 11: Hosting, Storage and Operational Responsibility

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Who provisions, pays for, monitors, and maintains: Supabase project, Vercel project, Cloudflare account, DNS, SSL, domain, email (Resend), monitoring (Sentry, Logtail), secrets rotation. |
| **Why It Matters** | Bus factor, cost ownership, incident response, compliance. |
| **Implementation Consequences** | IaC (Terraform/Pulumi) or documented manual steps, runbooks, on-call rotation, budget alerts. |
| **Recommended Default** | **User (Roghith) owns all accounts.** JARVIS/Friday assist via documented procedures. **Terraform for Supabase/Vercel/Cloudflare** (Phase 1). Secrets in 1Password CLI / Doppler. Monitoring: Sentry (free tier) + Cloudflare Analytics. |
| **Cost/Security Implications** | Terraform state in 1Password / S3. No shared credentials. |
| **Blocks Implementation?** | **Yes** — Infrastructure must exist before deploy. |
| **Deferrable?** | Provisioning Phase 0; IaC Phase 1. |

---

### Gate 12: Regulatory and Contractual Requirements

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Applicable regulations (GDPR, CCPA, MiFID II, SEC 17a-4, local financial advisory laws), data processing agreements (DPA) with Supabase/Vercel/Cloudflare, client terms of service, privacy policy, data residency requirements. |
| **Why It Matters** | Legal liability, client trust, market access. Trading journal may be considered "financial records" under some regimes. |
| **Implementation Consequences** | DPA signed with subprocessors, data residency (EU/US), right-to-erasure workflow, audit log immutability, encryption at rest/in transit, penetration testing. |
| **Recommended Default** | **GDPR + CCPA baseline.** Supabase EU region (Frankfurt). DPA with Supabase, Vercel, Cloudflare. ToS/Privacy by legal counsel. **No investment advice disclaimer prominent.** Data retention per Gate 4. |
| **Cost/Security Implications** | Legal review: $2-5k. Supabase EU region included in Pro. Pen test: $5-10k annually. |
| **Blocks Implementation?** | **Yes** — DPA must be signed before real client data. |
| **Deferrable?** | Legal review can parallel Phase 0-1; must complete before beta. |

---

### Gate 13: Exceptional Admin Approval Workflow

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Break-glass procedure for admin access to client data: requestor, approver(s), time-bound access, audit trail, notification to client, automatic revocation, MFA enforcement. |
| **Why It Matters** | Admin access = highest risk. Unrestricted access = compliance violation, insider threat. |
| **Implementation Consequences** | `admin_access_requests` table, dual-approval workflow (two admins or admin + client), JWT with `admin_impersonation` claim + TTL, comprehensive audit logging, client notification email. |
| **Recommended Default** | **Dual approval (2 admins OR 1 admin + client).** Max 4-hour access. All queries logged to immutable audit table. Client notified before and after. Automatic revocation + session kill. MFA required for both approvers. |
| **Cost/Security Implications** | Low dev cost. High security value. |
| **Blocks Implementation?** | **Yes** — Admin provisioning (prompt requirement) needs this. |
| **Deferrable?** | Must be designed Phase 0; implemented Phase 1. |

---

### Gate 14: Metric Edge Cases

| Aspect | Details |
|--------|---------|
| **Decision Needed** | Handling of: zero trades (Sharpe undefined), single trade (Sortino undefined), all-win/all-loss (profit factor infinite), division by zero in expectancy, currency mismatch in multi-currency accounts, partial exit FIFO remainder, corporate actions (splits, dividends) on held instruments. |
| **Why It Matters** | Dashboard crashes or shows NaN/Infinity = loss of trust. Financial correctness required. |
| **Implementation Consequences** | Null-safe calculations, fallback displays ("N/A", "∞"), unit tests for every edge case, property-based testing for FIFO engine. |
| **Recommended Default** | **Return `null`/`undefined` for undefined metrics; UI shows "—".** Profit Factor: `null` if gross loss = 0. Sharpe: `null` if < 2 trades or stddev = 0. FIFO: track remainder leg with original entry price/date. Corporate actions: manual adjustment entry (not automated). |
| **Cost/Security Implications** | Dev effort for test coverage. No direct cost. |
| **Blocks Implementation?** | **Yes** — Analytics dashboard cannot ship with NaN. |
| **Deferrable?** | Core cases Phase 1; exotic edge cases Phase 3. |

---

## 7. Risk Register

| Risk ID | Description | Likelihood | Impact | Score | Mitigation | Owner | Status |
|---------|-------------|------------|--------|-------|------------|-------|--------|
| R-01 | Tenant data leak via RLS bypass | High | Critical | 🔴 25 | Dedicated role + FORCE RLS + transaction context + automated RLS tests | JARVIS | Open |
| R-02 | Vercel+Fastify connection exhaustion | High | Critical | 🔴 25 | Move API to Cloudflare Workers | JARVIS | **Accepted** |
| R-03 | Supabase Free tier data loss | High | Critical | 🔴 25 | Provision Supabase Pro + PITR | User | **Requires Approval** |
| R-04 | Floating-point P&L errors | Medium | Critical | 🔴 20 | `decimal.js` + property-based tests | Friday | Open |
| R-05 | Admin account compromise | Medium | Critical | 🔴 20 | MFA enforced, break-glass dual approval, short sessions | JARVIS | Open |
| R-06 | File upload XSS/malware | Medium | High | 🟠 15 | Magic byte validation, R2 scanning pipeline | Friday | Open |
| R-07 | Regulatory non-compliance | Low | Critical | 🔴 20 | Legal review, DPA, EU region, retention policy | User | **Requires Approval** |
| R-08 | Nx/React 19/TS 6 instability | Low | Medium | 🟡 10 | Pin TS 5.7, test migrations, lockfile | JARVIS | Open |
| R-09 | Vendor lock-in (Supabase) | Medium | Medium | 🟡 12 | Abstract Prisma behind repository pattern; pg_dump portable | JARVIS | Open |
| R-10 | Cost overrun at scale | Low | Medium | 🟡 8 | Spend caps, monitoring, R2 for archives | User | Open |

---

## 8. Implementation Roadmap

### Phase 0: Foundation & Infrastructure (Weeks 1-3)

| Task | Subtasks | Dependencies | Output | Validation |
|------|----------|--------------|--------|------------|
| **0.1 Git & Repo Hygiene** | `git init`, conventional commits, branch protection, CODEOWNERS | — | Clean repo | `git log --oneline` clean |
| **0.2 Nx Workspace Apps** | `nx g @nx/react:app apps/web --bundler=vite --style=tailwind`<br>`nx g @nx/node:app apps/api --bundler=esbuild` (for local dev) | 0.1 | Two apps in `apps/` | `nx run web:serve`, `nx run api:serve` |
| **0.3 Supabase Provisioning** | Create Pro project (EU), enable PITR (7 days), configure Supavisor **Session Mode**, create `app_user` role | **Gate 11 approval** | Live DB | `psql` connects, `SELECT current_user` = `app_user` |
| **0.4 Database Schema & RLS** | Prisma schema (all domains), raw SQL migration for `FORCE RLS`, RLS policies per table, indexes | 0.3 | `prisma migrate deploy` succeeds | RLS test: `SET LOCAL app.tenant_id` → `SELECT * FROM trades` returns only tenant rows |
| **0.5 Prisma Client Extensions** | Transaction-scoped tenant context extension, `bypassRLS` for admin | 0.4 | `prisma.$transaction(async tx => { setTenant(tx, id); ... })` works | Integration test passes |
| **0.6 Authentication Hardening** | Supabase Auth config: 15min JWT, refresh rotation, MFA enforced for admin, custom SMTP, email templates, rate limiting | 0.3 | Auth flow works | Login, reset, MFA enrollment tested |
| **0.7 API on Cloudflare Workers** | `npm create cloudflare@latest apps/api -- --framework=hono`, configure `wrangler.toml`, Hyperdrive for DB, secrets | 0.3, 0.5 | `npx wrangler dev` works | `curl /api/health` returns 200 |
| **0.8 Frontend on Vercel** | Connect repo to Vercel, configure `@vercel/remote-nx`, env vars, preview deployments | 0.2 | `vercel deploy` works | Preview URL loads |
| **0.9 Security Hardening** | CSP headers, CORS, rate limiting (Upstash), structured logging (Pino), error sanitization, secret rotation procedure | 0.7, 0.8 | Security headers present | `securityheaders.com` scan A+ |
| **0.10 Audit Logging** | Immutable `audit_log` table (append-only, no UPDATE/DELETE), Prisma middleware for auto-audit, admin break-glass procedure | 0.4, 0.5 | Every mutating operation logged | Query audit_log shows all changes |

**Phase 0 Acceptance Criteria:**
- [ ] Git repo with protected `main` branch
- [ ] Supabase Pro project with PITR, `app_user` role, FORCE RLS on all tables
- [ ] RLS integration test passes (cross-tenant query returns 0 rows)
- [ ] Cloudflare Workers API deployed, connects to Supabase via Hyperdrive
- [ ] Vercel frontend deployed, authenticates via Supabase
- [ ] Admin break-glass procedure documented and tested
- [ ] All secrets in 1Password / Vercel Env / Cloudflare secrets
- [ ] `nx run web:build` and `nx run api:build` succeed in CI

---

### Phase 1: Core Domain — Trade Entry & Calculation Engine (Weeks 3-6)

| Task | Subtasks | Dependencies | Output | Validation |
|------|----------|--------------|--------|------------|
| **1.1 Instrument Registry** | CRUD for instruments, specs per Gate 1, CSV import, admin-only write | 0.4 | `/api/instruments` endpoints | Specs validated; P&L calc uses them |
| **1.2 Trade Entry (Closed Trades)** | Multi-leg entry/exit, FIFO matching, partial exit, fee allocation, `decimal.js` P&L | 0.4, 1.1 | `POST /api/trades`, `GET /api/trades` | FIFO test: 3 entries → 2 partial exits = correct realized P&L |
| **1.3 Trade History & Correction** | List/filter/sort, pagination, edit trade (immutable correction history), delete (soft) | 1.2 | Trade management UI | Edit creates correction record; original preserved |
| **1.4 Accounts & Clients** | Client provisioning (admin), multiple accounts/client, account currency, activation | 0.4, 0.6 | Admin provisioning UI | New client can login, create trades |
| **1.5 Strategies & Tags** | CRUD, assign to trades, filter analytics | 1.2 | Strategy/tag analytics | Filter by strategy works |

**Phase 1 Acceptance Criteria:**
- [ ] Manual trade entry with 1-N entry/exit legs calculates correct realized P&L (verified against spreadsheet)
- [ ] FIFO matching handles partial exits correctly (property-based tests pass)
- [ ] Trade edit creates immutable correction history; original trade recoverable
- [ ] Multi-client isolation verified: Client A cannot see Client B trades (automated test)
- [ ] Fee allocation per leg matches broker statements

---

### Phase 2: Analytics & Reporting (Weeks 6-10)

| Task | Subtasks | Dependencies | Output | Validation |
|------|----------|--------------|--------|------------|
| **2.1 Equity & Performance Charts** | Daily equity curve, drawdown chart, monthly returns heatmap, per-symbol performance | 1.2, Gate 7, Gate 8 | Chart components + API | Charts match manual calc |
| **2.2 Risk Metrics Dashboard** | Max DD, Sharpe, Sortino, Profit Factor, Expectancy, R-multiples, streak analysis | 1.2, Gate 7 | `/api/analytics/risk` | Edge cases (Gate 14) handled |
| **2.3 Calendar & Trade Journal** | Calendar heatmap, trade list with notes/screenshots, search/filter | 1.3, 1.5 | Journal UI | Screenshots display |
| **2.4 Export Engine** | CSV (trades, legs, equity), Excel (formatted), PDF (report), watermarked, rate-limited, audited | 1.2, Gate 9, Gate 14 | Export endpoints | Export audited; rate limit enforced |

**Phase 2 Acceptance Criteria:**
- [ ] All Gate 7 metrics calculate correctly (verified against known datasets)
- [ ] Gate 14 edge cases return `null` not NaN; UI shows "—"
- [ ] Exports generate valid files; audit log records every export
- [ ] Charts render responsively on mobile/desktop

---

### Phase 3: Risk Management & Advanced Features (Weeks 10-14)

| Task | Subtasks | Dependencies | Output | Validation |
|------|----------|--------------|--------|------------|
| **3.1 Risk Limits & Violations** | Configurable limits (daily loss, position size, correlation), real-time evaluation on trade entry, violation events + notifications | 1.4, 2.2, Gate 7 | Risk engine + notifications | Violation triggers in-app + email alert |
| **3.2 Goals & Progress Tracking** | P&L targets, consistency goals, max DD limits, progress visualization | 2.1 | Goals UI | Progress updates daily |
| **3.3 Recently Deleted & Recovery** | Soft-delete UI, 90-day retention (Gate 3), recovery action, admin hard-delete approval | 1.3, Gate 3 | Deleted trades page | Recovered trade reappears in journal |
| **3.4 Screenshots & Notes** | Upload (Gate 5), gallery, OCR text extraction (optional), annotation | 1.2, Gate 5 | Screenshot manager | Upload validates, compresses, stores with RLS |

**Phase 3 Acceptance Criteria:**
- [ ] Risk limits block trade entry when violated; violation logged + notified
- [ ] Goals track correctly; progress persists
- [ ] Deleted trades recoverable within 90 days; hard-delete requires admin approval
- [ ] Screenshots upload < 5s, display correctly, isolated by tenant

---

### Phase 4: Admin Operations & Compliance (Weeks 14-18)

| Task | Subtasks | Dependencies | Output | Validation |
|------|----------|--------------|--------|------------|
| **4.1 Client Provisioning** | Admin UI: create client, assign accounts, activate/deactivate, impersonate (break-glass) | 0.10, Gate 13 | Admin dashboard | Break-glass logs to audit; client notified |
| **4.2 Audit Log Viewer** | Filterable, searchable, exportable audit trail for compliance | 0.10 | `/admin/audit` | Immutable; no delete possible |
| **4.3 Data Retention Jobs** | Automated screenshot compression (Gate 5), trade archival (Gate 4), audit log cold storage | Gate 4, Gate 5 | Cron jobs (pg_cron or Workers) | Jobs run; storage reduced |
| **4.4 Compliance Pack** | GDPR erasure workflow, DPA documentation, penetration test report, runbooks | Gate 12 | Compliance folder | Legal sign-off |

**Phase 4 Acceptance Criteria:**
- [ ] Admin can provision client in < 2 min; client receives credentials
- [ ] Break-glass access requires dual approval; auto-revokes at 4 hours
- [ ] Retention jobs run without data loss; restores tested
- [ ] Compliance documentation complete

---

### Phase 5: Production Verification & Launch (Weeks 18-22)

| Task | Subtasks | Dependencies | Output | Validation |
|------|----------|--------------|--------|------------|
| **5.1 Load Testing** | k6 scripts: 100 concurrent users, trade entry, analytics, export | All prior | Performance baseline | P95 < 500ms API; < 2s page load |
| **5.2 Security Testing** | OWASP ZAP scan, RLS penetration test, auth bypass attempts, file upload fuzzing | 0.9, 3.2 | Security report | Zero Critical/High findings |
| **5.3 Disaster Recovery Drill** | Restore from PITR, restore from R2 `pg_dump`, verify data integrity, measure RTO | 0.3, Gate 6 | DR runbook | RTO < 4 hours; RPO < 1 hour |
| **5.4 Beta Onboarding** | 3-5 pilot clients, feedback loop, bug fixes, documentation | 4.1 | Beta program | NPS > 8; zero data issues |
| **5.5 Launch** | DNS cutover, monitoring alerts, on-call rotation, post-launch review | 5.3, 5.4 | Production live | 99.9% uptime first month |

---

## 9. Testing & Quality Strategy

| Layer | Tool | Coverage Target | Notes |
|-------|------|-----------------|-------|
| **Unit** | Vitest | 80%+ (domain logic) | FIFO engine, P&L calc, date utils |
| **Integration** | Vitest + Testcontainers (PostgreSQL) | 70%+ (API routes) | RLS policies, auth, tenant isolation |
| **Contract** | Pact / OpenAPI | All public endpoints | Consumer-driven contracts |
| **E2E** | Playwright | Critical paths | Trade entry, auth, admin flows |
| **Property-Based** | fast-check | FIFO, P&L, currency conversion | 1000+ random scenarios per property |
| **Security** | OWASP ZAP, npm audit, Snyk | CI gate | Block merge on Critical |
| **RLS Regression** | Custom test suite | Every migration | `SELECT * FROM trades` with/without context |

**CI Pipeline (GitHub Actions):**
1. `nx affected:lint` → `nx affected:test` → `nx affected:build`
2. Prisma migrate deploy (preview) → RLS integration tests
3. Build Docker images → Deploy preview to Cloudflare/Vercel
4. Playwright E2E on preview → Security scan
5. Merge to `main` → Production deploy (manual approval)

---

## 10. Deployment & Operational Strategy

### 10.1 Environments

| Environment | Frontend | API | Database | Purpose |
|-------------|----------|-----|----------|---------|
| **Local** | `nx serve web` | `wrangler dev` | Supabase Local (Docker) | Development |
| **Preview** | Vercel Preview | Cloudflare Preview | Supabase Preview Branch | PR validation |
| **Staging** | Vercel (staging) | Cloudflare (staging) | Supabase Staging Project | QA, DR testing |
| **Production** | Vercel (prod) | Cloudflare (prod) | Supabase Pro (prod) | Live clients |

### 10.2 Deployment Pipeline

```
main branch push
    │
    ▼
┌─────────────────────┐
│  CI: Lint, Test,    │
│  Build, Security    │
└──────────┬──────────┘
           │
           ▼ (on success)
┌─────────────────────┐
│  Deploy Preview     │────► Auto-deploy PR preview
│  (Vercel + CF)      │
└──────────┬──────────┘
           │
           ▼ (manual approval)
┌─────────────────────┐
│  Deploy Staging     │────► Run E2E, DR drill weekly
└──────────┬──────────┘
           │
           ▼ (manual approval + DR verified)
┌─────────────────────┐
│  Deploy Production  │────► Blue/green via Vercel/CF aliases
└─────────────────────┘
```

### 10.3 Monitoring & Alerting

| Signal | Tool | Alert Threshold |
|--------|------|-----------------|
| API Errors (5xx) | Sentry / Cloudflare Analytics | > 1% in 5 min |
| API Latency (P95) | Cloudflare Analytics | > 1000 ms |
| DB Connections | Supabase Dashboard | > 80% of limit |
| RLS Regression | Custom CI test | Any failure = block deploy |
| Auth Failures | Supabase Logs | > 10/min (brute force) |
| Storage Usage | Supabase Dashboard | > 80% of quota |
| Backup Success | Supabase + Custom cron | Daily verification |
| Cost | Supabase/Vercel/CF billing | > $40/mo (warn), > $60 (alert) |

### 10.4 Incident Response

| Severity | Response Time | Escalation |
|----------|---------------|------------|
| SEV-1 (Data leak, downtime) | 15 min | Page on-call → War room |
| SEV-2 (Degraded performance) | 1 hour | On-call investigates |
| SEV-3 (Bug, non-critical) | 4 hours | Next business day |

**Runbooks:** Documented in `/docs/runbooks/` — DR, RLS failure, auth outage, cost spike.

---

## 11. Required Approvals Before Implementation

| # | Approval | Description | Required From | Status |
|---|----------|-------------|---------------|--------|
| A-01 | **Supabase Pro + PITR Provisioning** | $125/mo recurring | User (Roghith) | ❌ Pending |
| A-02 | **Cloudflare Workers API** | Architecture change from Vercel+Fastify | User | ❌ Pending |
| A-03 | **Decision Gates 1-14** | All 14 gates resolved with defaults or explicit choices | User | ❌ Pending |
| A-04 | **Legal/Compliance Review** | DPA, ToS, Privacy, regulatory scope | User + Legal | ❌ Pending |
| A-05 | **Secret Management Strategy** | 1Password / Doppler / Vercel Env | User | ❌ Pending |
| A-06 | **Monitoring Stack** | Sentry, Logtail, PagerDuty (if needed) | User | ❌ Pending |
| A-07 | **Backup/DR Budget** | PITR $100/mo, R2 storage, DR testing time | User | ❌ Pending |

---

## 12. First Implementation Phase Detail

### Phase 0: Foundation & Security (Weeks 1-3)

#### Detailed Acceptance Criteria

| Criterion | Verification Method |
|-----------|---------------------|
| **Git repo initialized** with conventional commits, `main` protected, PR template | `git log --oneline -5` shows conventional commits; branch protection rules in GitHub |
| **Nx workspace** with `web` (React+Vite+Tailwind) and `api` (Hono+Cloudflare) apps | `nx show projects` lists both; `nx run web:build` and `nx run api:build` succeed |
| **Supabase Pro project** in EU region, PITR enabled (7 days), Supavisor Session Mode | Supabase Dashboard shows Pro plan, PITR active, pooler mode = session |
| **Dedicated `app_user` role** created, NOINHERIT, no BYPASSRLS, granted minimal privileges | `SELECT rolname, rolbypassrls FROM pg_roles WHERE rolname='app_user'` returns `f` |
| **FORCE ROW LEVEL SECURITY** on all tenant tables via raw SQL migration | `\d+ trades` shows `FORCE ROW LEVEL SECURITY` |
| **RLS policies** on all tenant tables using `current_setting('app.tenant_id', true)` | Integration test: cross-tenant query returns 0 rows |
| **Prisma transaction-scoped tenant extension** implemented and tested | `prisma.$transaction(async tx => { setTenant(tx, 'A'); tx.trade.findMany() })` returns only A's trades |
| **Cloudflare Workers API** deployed with Hyperdrive to Supabase, `wrangler.toml` configured | `curl https://api.staging.example.com/health` returns `{"status":"ok"}` |
| **Vercel frontend** deployed, Supabase Auth integrated, `@vercel/remote-nx` caching | Preview deployment URL accessible; login flow works |
| **Security headers** (CSP, HSTS, X-Frame-Options, Referrer-Policy) present on all responses | `securityheaders.com` scan returns A+ |
| **Rate limiting** via Upstash Redis (100 req/min per user) | Load test: 101st request in 1 min returns 429 |
| **Audit log** immutable table, Prisma middleware logs all mutations, admin break-glass logged | `SELECT * FROM audit_log` shows entries for every CREATE/UPDATE/DELETE |
| **Secrets management** — no secrets in repo; all in Vercel Env, Cloudflare secrets, 1Password | `git log --all --full-history -- .env*` returns no results |
| **CI pipeline** passes: lint, test, build, RLS integration, security scan | GitHub Actions green on `main` |

#### Phase 0 Definition of Done

> **All Phase 0 acceptance criteria verified by JARVIS and independently validated by F.R.I.D.A.Y. before Phase 1 begins.**

---

## 13. Classification of Findings

| Finding | Classification |
|---------|----------------|
| Nx workspace exists with React 19, TS 6 | **Existing Approved Decision** |
| Referenced specs/planning docs missing | **Unverified Assumption** (prompt assumed they exist) |
| Vercel + Fastify proposed | **Existing Approved Decision** (per prompt) — **OVERRIDDEN by New Recommendation** |
| Cloudflare Workers + Hono for API | **New Recommendation** (based on F.R.I.D.A.Y. Critical findings) |
| Supabase Pro required (not Free) | **New Recommendation** / **Requires User Approval** |
| Dedicated DB role + FORCE RLS | **New Recommendation** |
| Transaction-scoped Prisma tenant context | **New Recommendation** |
| All 14 decision gates unresolved | **Requires User Approval** |
| 23 Critical security findings | **New Finding** (F.R.I.D.A.Y. independent review) |
| Free tier not viable | **New Finding** |
| `decimal.js` for financial math | **New Recommendation** |
| Audit logging immutable append-only | **New Recommendation** |
| Break-glass admin dual-approval | **New Recommendation** / **Requires User Approval** |

---

## 14. Next Actions Required

### Immediate (This Session)

1. **User approves/rejects:**
   - A-01: Supabase Pro + PITR ($125/mo)
   - A-02: Cloudflare Workers API architecture
   - A-03: Decision Gates 1-14 defaults (or provide explicit choices)

2. **User provides:**
   - NVIDIA NIM credentials (or approval to use Groq fallback for agents)
   - Preferred region for Supabase (EU Frankfurt recommended)
   - Domain name for production

### Next Prompt / Action

> **Prompt 3 — Foundation Implementation Kickoff**
>
> Once approvals A-01, A-02, A-03 are received:
>
> 1. Initialize Git repository with conventional commits
> 2. Generate Nx apps: `web` (React+Vite+Tailwind v4) and `api` (Hono+Cloudflare Workers)
> 3. Provision Supabase Pro project (user performs; JARVIS guides)
> 4. Create Prisma schema with tenant isolation, audit log, trade domain
> 5. Implement FORCE RLS migration and RLS policies
> 6. Build Prisma transaction-scoped tenant context extension
> 7. Configure Supabase Auth hardening (MFA, short JWT, rate limits)
> 8. Deploy API to Cloudflare Workers with Hyperdrive
> 9. Deploy Frontend to Vercel with remote Nx caching
> 10. Implement security headers, CSP, rate limiting, structured logging
> 11. Run RLS integration tests and verify cross-tenant isolation
> 12. Document break-glass admin procedure
>
> **Deliverable:** Phase 0 completion report with all acceptance criteria verified.

---

## Appendix A: F.R.I.D.A.Y. Full Assessment

*See embedded F.R.I.D.A.Y. task result above for complete 23 Critical / 23 High / 11 Medium / 7 Low findings with mitigations and red-team scenarios.*

---

## Appendix B: Technology Version Lockfile (Proposed)

```json
{
  "nx": "24.0.3",
  "@nx/react": "24.0.3",
  "@nx/node": "24.0.3",
  "@nx/vite": "24.0.3",
  "@nx/esbuild": "24.0.3",
  "react": "19.3.1",
  "react-dom": "19.3.1",
  "typescript": "5.7.3",
  "tailwindcss": "4.0.0",
  "@tailwindcss/vite": "4.0.0",
  "prisma": "5.20.0",
  "@prisma/client": "5.20.0",
  "hono": "4.6.0",
  "zod": "3.23.0",
  "decimal.js": "10.4.0",
  "date-fns": "4.1.0",
  "date-fns-tz": "3.1.0",
  "pino": "9.0.0",
  "pino-pretty": "11.0.0",
  "@upstash/ratelimit": "1.2.0",
  "@upstash/redis": "1.34.0",
  "file-type": "19.3.0",
  "sharp": "0.33.0"
}
```

---

## Appendix C: Prisma Schema Outline (Key Models)

```prisma
// Tenant isolation: every model has tenant_id + @@rls
model Client {
  id        String   @id @default(uuid())
  name      String
  email     String   @unique
  status    ClientStatus @default(ACTIVE)
  timezone  String   @default("UTC")
  baseCurrency String @default("USD")
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  accounts  Account[]
  trades    Trade[]
  auditLogs AuditLog[]

  @@rls
}

model Account {
  id        String   @id @default(uuid())
  clientId  String
  client    Client   @relation(fields: [clientId], references: [id])
  name      String
  currency  String
  broker    String?
  login     Int      // MT5 login
  server    String?
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  trades    Trade[]

  @@rls
}

model Trade {
  id           String       @id @default(uuid())
  tenantId     String       // RLS key
  accountId    String
  account      Account      @relation(fields: [accountId], references: [id])
  strategyId   String?
  strategy     Strategy?
  tags         String[]
  entryTime    DateTime
  exitTime     DateTime
  direction    TradeDirection
  status       TradeStatus  @default(CLOSED)
  grossPL      Decimal      @db.Decimal(18, 8)
  netPL        Decimal      @db.Decimal(18, 8)
  fees         Decimal      @db.Decimal(18, 8)
  swaps        Decimal      @db.Decimal(18, 8)
  notes        String?
  deletedAt    DateTime?
  deletedBy    String?
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt
  legs         TradeLeg[]
  screenshots  Screenshot[]
  corrections  TradeCorrection[]

  @@rls
}

model TradeLeg {
  id           String     @id @default(uuid())
  tradeId      String
  trade        Trade      @relation(fields: [tradeId], references: [id], onDelete: Cascade)
  sequence     Int
  instrumentId String
  instrument   Instrument @relation(fields: [instrumentId], references: [id])
  side         LegSide
  volume       Decimal    @db.Decimal(18, 8)
  price        Decimal    @db.Decimal(18, 8)
  fee          Decimal    @db.Decimal(18, 8)
  swap         Decimal    @db.Decimal(18, 8)
  comment      String?

  @@rls
}

// Immutable audit log — append only
model AuditLog {
  id        String   @id @default(uuid())
  tenantId  String
  userId    String
  action    String
  entity    String
  entityId  String
  before    Json?
  after     Json?
  ipAddress String?
  userAgent String?
  createdAt DateTime @default(now())

  @@index([tenantId, createdAt])
  @@index([entity, entityId])
  @@rls
}

// Break-glass admin access
model AdminAccessRequest {
  id           String   @id @default(uuid())
  requesterId  String
  approver1Id  String?
  approver2Id  String?
  clientId     String
  reason       String
  status       AccessStatus @default(PENDING)
  grantedAt    DateTime?
  expiresAt    DateTime?
  revokedAt    DateTime?
  createdAt    DateTime @default(now())

  @@rls
}
```

---

*End of Report*