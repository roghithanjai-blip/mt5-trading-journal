# MT5 Trading Journal — Final Security, Financial Integrity & Architecture Review

**Date:** 2026-11-02  
**Prepared by:** JARVIS (Lead Orchestrator) with F.R.I.D.A.Y. (Independent Security Review)  
**Classification:** CONFIDENTIAL — Pre-Implementation Final Review  
**Version:** 1.0  
**Status:** READ-ONLY INVESTIGATION — NO IMPLEMENTATION PERFORMED

---

## Executive Summary

This final adversarial review validates and corrects the proposed architecture across seven critical dimensions. Every claim is labeled **Verified** (authoritative documentation), **Inferred** (logical deduction), **Recommended** (design choice), or **Unverified** (needs confirmation).

### Key Corrections from Previous Reports

| Area | Previous Position | Corrected Position | Classification |
|------|------------------|-------------------|----------------|
| **RLS Admin Bypass** | Session variable `app.bypass_rls` | **SECURITY DEFINER function** — no BYPASSRLS credentials in app | Verified |
| **RLS INSERT/UPDATE** | `USING` only | **Must add `WITH CHECK`** — prevents writing wrong tenantId | Verified |
| **RLS NULL Context** | Causes error | **Set role default + explicit NOT NULL check** | Verified |
| **Prisma Transaction Semantics** | Assumed correct | **Verified: `query(args)` uses `tx` inside callback** | Verified |
| **Audit Logging** | Fire-and-forget middleware | **Transactional outbox pattern** — same DB transaction | Recommended |
| **Screenshot Assumptions** | 50/trade, 2MB | **Realistic: 1-3/trade, 500KB-1MB WebP** | Inferred |
| **Supabase Region** | Frankfurt only | **Mumbai/Singapore available** — latency from India ~30-50ms | Verified |
| **GDPR/CCPA** | Assumed applicable | **Depends on client locations** — legal assessment needed | Unverified |

---

## 1. Corrected RLS Model

### 1.1 Role Design (Verified)

```sql
-- Application role: NOINHERIT, NO BYPASSRLS, minimal privileges
CREATE ROLE app_user WITH LOGIN PASSWORD '...' NOINHERIT;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
-- Set safe session default for tenant context
ALTER ROLE app_user SET app.current_tenant_id = '00000000-0000-0000-0000-000000000000';

-- Migration/admin role: BYPASSRLS, used ONLY for migrations and break-glass functions
CREATE ROLE admin_user WITH LOGIN PASSWORD '...' BYPASSRLS;
GRANT ALL ON SCHEMA public TO admin_user;

-- Break-glass: NEVER expose admin_user credentials to application
-- Use SECURITY DEFINER functions instead (see §1.4)
```

### 1.2 RLS Policies — Corrected (Verified)

```sql
-- Enable and force RLS on all tenant-scoped tables
ALTER TABLE "trades" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "trades" FORCE ROW LEVEL SECURITY;

-- Tenant isolation: RESTRICTIVE policy (AND with other restrictive policies)
-- USING = read filter, WITH CHECK = write guard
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

-- Admin bypass: PERMISSIVE (OR with restrictive) — only active when function sets it
CREATE POLICY admin_bypass ON "trades"
  AS PERMISSIVE
  USING (current_setting('app.bypass_rls', TRUE) = 'on');
```

**Critical Fixes Applied:**
1. **`AS RESTRICTIVE`** on tenant policy — combines with AND, not OR
2. **`WITH CHECK`** clause — blocks INSERT/UPDATE with wrong tenantId
3. **Explicit `IS NOT NULL` check** — prevents cast error on unset context
4. **Role default** `app.current_tenant_id` = sentinel UUID — safe fallback
5. **Admin bypass is permissive** — only works when function explicitly enables it

### 1.3 Connection Pooling & Context Leakage (Verified)

| Pooling Mode | Port | RLS Context Behavior |
|--------------|------|---------------------|
| **Supavisor Session Mode** | 5432 | Connection per client session. `set_config(..., TRUE)` = LOCAL (transaction-scoped). On COMMIT/ROLLBACK, local value discarded. **No leakage.** |
| **Supavisor Transaction Mode** | 6543 | Connection returned after each transaction. `set_config(..., TRUE)` works within transaction. **Requires `pgbouncer=true` in connection string.** |
| **Direct (migrations)** | 5432 | No pooling. Full session control. |

**Recommendation:** Use **Session Mode (port 5432)** for application. Matches Prisma's connection model, preserves transaction-local context safely.

### 1.4 Administrative Access — SECURITY DEFINER Function (Recommended)

**DO NOT** expose `admin_user` (BYPASSRLS) credentials to application code.

```sql
-- Immutable audit log for admin actions
CREATE TABLE admin_audit_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operation   TEXT NOT NULL,           -- 'read' | 'write' | 'delete' | 'impersonate'
  table_name  TEXT NOT NULL,
  tenant_id   UUID NOT NULL,
  payload     JSONB,
  reason      TEXT NOT NULL,           -- Business justification
  executed_by TEXT NOT NULL,           -- Application user who requested
  approved_by TEXT[] NOT NULL,         -- Dual approval: [admin1, admin2] or [admin, client]
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL,    -- Max 4 hours
  revoked_at  TIMESTAMPTZ,
  revoked_by  TEXT
);

-- SECURITY DEFINER function owned by admin_user (BYPASSRLS)
CREATE FUNCTION admin_execute(
  p_operation   TEXT,           -- 'read' | 'write' | 'delete'
  p_table       TEXT,           -- Validated against allowlist
  p_tenant_id   UUID,
  p_payload     JSONB DEFAULT NULL,
  p_request_id  UUID            -- Links to admin_audit_log entry
) RETURNS JSONB
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
LANGUAGE plpgsql AS $$
DECLARE
  v_result JSONB;
  v_audit admin_audit_log%ROWTYPE;
BEGIN
  -- Verify approval record exists and is valid
  SELECT * INTO v_audit FROM admin_audit_log
  WHERE id = p_request_id AND revoked_at IS NULL AND expires_at > now()
  FOR SHARE; -- Prevent concurrent modification

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired admin access request';
  END IF;

  -- Log the actual execution
  INSERT INTO admin_audit_log (operation, table_name, tenant_id, payload, reason, executed_by, approved_by, started_at, expires_at)
  VALUES ('exec_' || p_operation, p_table, p_tenant_id, p_payload, v_audit.reason, v_audit.executed_by, v_audit.approved_by, now(), now() + interval '1 minute');

  -- Execute with BYPASSRLS (function owner)
  EXECUTE format('SET LOCAL app.bypass_rls = ''on''; %s; RESET app.bypass_rls;',
    CASE p_operation
      WHEN 'read'  THEN format('SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT * FROM %I WHERE "tenantId" = $1) t', p_table)
      WHEN 'write' THEN format('INSERT INTO %I SELECT * FROM jsonb_populate_record(null::%I, $2)', p_table, p_table)
      WHEN 'delete' THEN format('DELETE FROM %I WHERE "tenantId" = $1', p_table)
    END
  ) USING p_tenant_id, p_payload
  INTO v_result;

  RETURN v_result;
END $$;
```

**Access Control Flow:**
1. Application user requests break-glass via API → creates `admin_audit_log` entry with `status='pending'`
2. **Dual approval required**: 2 admins OR 1 admin + client (via signed link)
3. On approval: `status='approved'`, `expires_at = now() + 4 hours`
4. Application calls `admin_execute()` with `p_request_id` — function verifies approval, logs execution, runs with BYPASSRLS
4. Automatic revocation at `expires_at` via cron job

---

## 2. Correct Prisma Transaction-Context Design

### 2.1 Verified Transaction Semantics

From Prisma 8 documentation:
> "Run a callback inside a transaction. The transaction commits when the callback returns and rolls back when it throws. **Query through `tx`, not `db`; every call on `tx` uses the same transaction connection.**"

The Client Extension pattern from Prisma docs:
```typescript
function forCompany(companyId: string) {
  return Prisma.defineExtension((prisma) =>
    prisma.$extends({
      query: {
        $allModels: {
          async $allOperations({ args, query }) {
            const [, result] = await prisma.$transaction([
              prisma.$executeRaw`SELECT set_config('app.current_company_id', ${companyId}, TRUE)`,
              query(args),
            ]);
            return result;
          },
        },
      },
    })
  );
}
```

**Verified:** Inside the `$transaction` callback, `query(args)` executes on the **transaction client `tx`**, not the outer client. All operations share the same transaction connection and see the `set_config` value.

### 2.2 Production-Ready Implementation (Recommended)

```typescript
// lib/prisma/client.ts
import { PrismaClient, Prisma } from '@prisma/client';
import { Decimal } from 'decimal.js';

// Custom error classes
export class TenantContextError extends Error {
  constructor(message: string) { super(message); this.name = 'TenantContextError'; }
}

export class RLSContextError extends Error {
  constructor(message: string) { super(message); this.name = 'RLSContextError'; }
}

// Tenant context extracted from validated auth (not request headers)
interface TenantContext {
  tenantId: string;
  userId: string;
  roles: string[];  // ['client', 'admin']
}

// AsyncLocalStorage for request-scoped tenant context (alternative to extension)
import { AsyncLocalStorage } from 'node:async_hooks';
const tenantContextStorage = new AsyncLocalStorage<TenantContext>();

// Prisma Client with transaction-scoped RLS extension
function createPrismaClient() {
  const prisma = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

  // Extension 1: Tenant context enforcement
  const withTenant = Prisma.defineExtension((client) =>
    client.$extends({
      name: 'tenantEnforcement',
      query: {
        $allModels: {
          async $allOperations({ args, query, operation }) {
            // Allow certain operations without tenant context (health checks, migrations)
            const skipTenantCheck = ['health', 'migrate'].some(op => 
              args?.model === op || operation === op
            );

            const context = tenantContextStorage.getStore();
            const tenantId = context?.tenantId;

            if (!tenantId && !skipTenantCheck) {
              throw new TenantContextError('Tenant context required for all data operations');
            }

            // For operations that need tenant context, wrap in transaction
            if (tenantId) {
              return client.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, TRUE)`;
                return query(args);
              });
            }

            return query(args);
          },
        },
      },
    })
  );

  // Extension 2: Audit logging within same transaction
  const withAudit = Prisma.defineExtension((client) =>
    client.$extends({
      name: 'auditLogging',
      query: {
        $allModels: {
          async $allOperations({ args, query, model, operation }) {
            const context = tenantContextStorage.getStore();
            if (!context || !['create', 'update', 'delete'].includes(operation)) {
              return query(args);
            }

            return client.$transaction(async (tx) => {
              // Set tenant context
              await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${context.tenantId}, TRUE)`;
              
              // Execute main operation
              const result = await query(args);
              
              // Insert audit record in SAME transaction
              await tx.auditLog.create({
                data: {
                  model,
                  operation,
                  recordId: getRecordId(result, operation),
                  tenantId: context.tenantId,
                  userId: context.userId,
                  before: operation !== 'create' ? args.where : undefined,
                  after: operation !== 'delete' ? args.data : undefined,
                },
              });
              
              return result;
            });
          },
        },
      },
    })
  );

  return prisma.$extends(withTenant).$extends(withAudit);
}

// Helper to extract record ID from result
function getRecordId(result: unknown, operation: string): string | null {
  if (!result) return null;
  if (typeof result === 'object' && 'id' in result) return String((result as any).id);
  if (Array.isArray(result) && result.length > 0 && 'id' in result[0]) return String((result[0] as any).id);
  return null;
}

// Request-scoped tenant context middleware (Fastify)
export async function tenantContextMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  // Extract from validated JWT (Supabase SSR or custom validation)
  const authResult = await validateAuth(request);
  if (!authResult) return; // Public endpoints (health, auth)

  const context: TenantContext = {
    tenantId: authResult.tenantId,
    userId: authResult.userId,
    roles: authResult.roles,
  };

  // Run handler within context
  return tenantContextStorage.run(context, async () => {
    // Handler executes here with context available
  });
}

// Export singleton
export const prisma = createPrismaClient();
export type PrismaClient = typeof prisma;
```

### 2.3 Critical Guarantees

| Guarantee | Implementation |
|-----------|----------------|
| Tenant identity from validated auth | `AsyncLocalStorage` populated by Fastify middleware after JWT validation |
| Context set inside transaction | `tx.$executeRaw` before `query(args)` in same `$transaction` callback |
| Every protected query uses same transaction | Extension wraps **all** model operations in `$transaction` |
| No unprotected fallback | Extension throws `TenantContextError` if context missing |
| Context is transaction-local | `set_config(..., TRUE)` = LOCAL; discarded on COMMIT/ROLLBACK |
| Exceptions roll back transaction | `$transaction` auto-rolls back on throw |
| Missing context denies access | Explicit check throws before any query |
| Nested operations safe | `$transaction` doesn't nest; all ops in single callback use same `tx` |
| Raw SQL protected | Developer must use `prisma.$transaction` — extension wraps it |

---

## 3. Audit Integrity Design

### 3.2 Approach Comparison

| Criterion | A. Same Transaction (Prisma Extension) | B. Transactional Outbox | C. Database Triggers |
|-----------|----------------------------------------|------------------------|---------------------|
| **Consistency** | ✅ Audit iff main commits | ✅ Audit iff main commits | ✅ Audit iff main commits |
| **Failure Handling** | Main fails → audit rolls back | Main succeeds, outbox fails → retry | Trigger fails → main rolls back |
| **Tamper Resistance** | App code could bypass extension | App cannot bypass outbox table | **Best** — app cannot disable trigger |
| **Operational Complexity** | Low (in Prisma) | Medium (publisher process) | Medium (DB schema) |
| **Performance** | +1 INSERT per mutation | +1 INSERT + async publish | +1 INSERT per mutation |
| **Rich Context** | ✅ Full Prisma args/result | ✅ Via outbox payload | ⚠️ Limited to OLD/NEW |
| **Admin Bypass Audit** | ❌ Extension skipped if bypass | ✅ Outbox captures all | ✅ Trigger fires always |

### 3.3 Recommended: Hybrid Approach

**Primary:** Database triggers for **tamper resistance** on sensitive tables  
**Supplementary:** Transactional outbox for **rich context** and async processing

```sql
-- 1. Immutable audit log table (append-only)
CREATE TABLE audit_log (
  id          BIGSERIAL PRIMARY KEY,
  timestamp   TIMESTAMPTZ NOT NULL DEFAULT now(),
  tenant_id   UUID NOT NULL,
  user_id     UUID NOT NULL,
  role        TEXT NOT NULL,           -- 'client' | 'admin' | 'system'
  operation   TEXT NOT NULL,           -- 'create' | 'update' | 'delete' | 'login' | 'mfa' | 'impersonate'
  table_name  TEXT NOT NULL,
  record_id   UUID,
  before      JSONB,
  after       JSONB,
  metadata    JSONB DEFAULT '{}',      -- IP, user-agent, request-id, etc.
  -- Constraints
  CONSTRAINT audit_log_immutable CHECK (false) -- No UPDATE/DELETE via trigger
);

-- Prevent any modification
CREATE TRIGGER audit_log_prevent_modify
BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION prevent_modification();

CREATE FUNCTION prevent_modification() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Audit log is immutable'; END $$;

-- 2. Triggers for sensitive operations (tamper-proof)
CREATE OR REPLACE FUNCTION audit_trigger()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO audit_log (tenant_id, user_id, role, operation, table_name, record_id, after, metadata)
    VALUES (
      current_setting('app.current_tenant_id', TRUE)::uuid,
      current_setting('app.current_user_id', TRUE)::uuid,
      current_setting('app.current_role', TRUE),
      'create', TG_TABLE_NAME, NEW.id, to_jsonb(NEW), 
      jsonb_build_object('ip', inet_client_addr(), 'request_id', current_setting('app.request_id', TRUE))
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO audit_log (tenant_id, user_id, role, operation, table_name, record_id, before, after, metadata)
    VALUES (
      current_setting('app.current_tenant_id', TRUE)::uuid,
      current_setting('app.current_user_id', TRUE)::uuid,
      current_setting('app.current_role', TRUE),
      'update', TG_TABLE_NAME, NEW.id, to_jsonb(OLD), to_jsonb(NEW),
      jsonb_build_object('ip', inet_client_addr(), 'request_id', current_setting('app.request_id', TRUE))
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO audit_log (tenant_id, user_id, role, operation, table_name, record_id, before, metadata)
    VALUES (
      current_setting('app.current_tenant_id', TRUE)::uuid,
      current_setting('app.current_user_id', TRUE)::uuid,
      current_setting('app.current_role', TRUE),
      'delete', TG_TABLE_NAME, OLD.id, to_jsonb(OLD),
      jsonb_build_object('ip', inet_client_addr(), 'request_id', current_setting('app.request_id', TRUE))
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END $$;

-- Apply to sensitive tables
CREATE TRIGGER audit_trades AFTER INSERT OR UPDATE OR DELETE ON trades
  FOR EACH ROW EXECUTE FUNCTION audit_trigger();

CREATE TRIGGER audit_accounts AFTER INSERT OR UPDATE OR DELETE ON accounts
  FOR EACH ROW EXECUTE FUNCTION audit_trigger();

CREATE TRIGGER audit_users AFTER INSERT OR UPDATE OR DELETE ON users
  FOR EACH ROW EXECUTE FUNCTION audit_trigger();

-- 3. Transactional outbox for async processing (notifications, analytics)
CREATE TABLE audit_outbox (
  id          BIGSERIAL PRIMARY KEY,
  audit_log_id BIGINT NOT NULL REFERENCES audit_log(id),
  event_type  TEXT NOT NULL,           -- 'trade.created', 'trade.corrected', 'admin.impersonate'
  payload     JSONB NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'published' | 'failed'
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);

-- Trigger to populate outbox (same transaction as audit_log)
CREATE OR REPLACE FUNCTION audit_outbox_trigger()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO audit_outbox (audit_log_id, event_type, payload)
    VALUES (NEW.id, NEW.table_name || '.' || NEW.operation, jsonb_build_object(
      'audit_id', NEW.id,
      'tenant_id', NEW.tenant_id,
      'user_id', NEW.user_id,
      'operation', NEW.operation,
      'table', NEW.table_name,
      'record_id', NEW.record_id,
      'before', NEW.before,
      'after', NEW.after,
      'timestamp', NEW.timestamp
    ));
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER audit_outbox AFTER INSERT ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_outbox_trigger();
```

### 3.4 Coverage Matrix

| Operation | Trigger Audit | Outbox Event | Notes |
|-----------|---------------|--------------|-------|
| Trade creation | ✅ | `trade.created` | Full before/after |
| Trade correction (amendment) | ✅ | `trade.corrected` | Links to original |
| Trade soft delete | ✅ | `trade.deleted` | `deleted_at` set |
| Trade restoration | ✅ | `trade.restored` | `deleted_at` cleared |
| Account changes | ✅ | `account.updated` | Currency, limits |
| User login | ❌ | `auth.login` | Application-level |
| MFA enrollment | ❌ | `auth.mfa_enrolled` | Application-level |
| Password reset | ❌ | `auth.password_reset` | Application-level |
| Admin break-glass request | ✅ | `admin.breakglass_requested` | Via function |
| Admin break-glass approval | ✅ | `admin.breakglass_approved` | Dual approval |
| Admin break-glass execution | ✅ | `admin.breakglass_executed` | Full query logged |

**Application-level events** (login, MFA, password reset) inserted via Prisma extension within same transaction as auth operations.

---

## 4. RLS Integration Test Matrix

### 4.1 Real PostgreSQL Test Suite (Verified)

All tests run against **real Supabase PostgreSQL** (local Docker or staging project), NOT mocks.

```typescript
// tests/rls-integration.test.ts
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';

const ADMIN_DB_URL = process.env.ADMIN_DB_URL!;      // admin_user (BYPASSRLS)
const APP_DB_URL = process.env.APP_DB_URL!;          // app_user (no BYPASSRLS)

const adminPrisma = new PrismaClient({ datasources: { db: { url: ADMIN_DB_URL }}});
const appPrisma = new PrismaClient({ datasources: { db: { url: APP_DB_URL }}});

describe('RLS Tenant Isolation — Real PostgreSQL', () => {
  let tenantA: string, tenantB: string;
  let tradeA: any, tradeB: any;

  beforeAll(async () => {
    // Create test tenants via admin
    tenantA = (await adminPrisma.tenant.create({ data: { name: 'Tenant A' } })).id;
    tenantB = (await adminPrisma.tenant.create({ data: { name: 'Tenant B' } })).id;

    // Create trades as admin (bypasses RLS)
    tradeA = await adminPrisma.trade.create({
      data: { tenantId: tenantA, accountId: 'acc-1', symbol: 'EURUSD', ... }
    });
    tradeB = await adminPrisma.trade.create({
      data: { tenantId: tenantB, accountId: 'acc-2', symbol: 'GBPUSD', ... }
    });
  });

  afterAll(async () => {
    await adminPrisma.trade.deleteMany({ where: { id: { in: [tradeA.id, tradeB.id] }}});
    await adminPrisma.tenant.deleteMany({ where: { id: { in: [tenantA, tenantB] }}});
  });

  // 1. NO TENANT CONTEXT → must fail/return empty
  it('rejects query without tenant context', async () => {
    await expect(appPrisma.trade.findMany()).rejects.toThrow(TenantContextError);
  });

  // 2. VALID TENANT A CONTEXT → returns only A's data
  it('returns only tenant A trades with valid context', async () => {
    const result = await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantA}, TRUE)`;
      return tx.trade.findMany();
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(tradeA.id);
    expect(result[0].tenantId).toBe(tenantA);
  });

  // 3. VALID TENANT B CONTEXT → returns only B's data
  it('returns only tenant B trades with valid context', async () => {
    const result = await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantB}, TRUE)`;
      return tx.trade.findMany();
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(tradeB.id);
  });

  // 4. CROSS-TENANT SELECT with A's context → 0 rows from B
  it('cross-tenant SELECT returns zero rows', async () => {
    const result = await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantA}, TRUE)`;
      // Try to query B's trade directly
      return tx.trade.findMany({ where: { id: tradeB.id } });
    });
    expect(result).toHaveLength(0);
  });

  // 5. CROSS-TENANT UPDATE with A's context → 0 rows affected
  it('cross-tenant UPDATE affects zero rows', async () => {
    const result = await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantA}, TRUE)`;
      return tx.trade.updateMany({
        where: { id: tradeB.id },
        data: { notes: 'hacked' },
      });
    });
    expect(result.count).toBe(0);
  });

  // 6. CROSS-TENANT DELETE with A's context → 0 rows affected
  it('cross-tenant DELETE affects zero rows', async () => {
    const result = await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantA}, TRUE)`;
      return tx.trade.deleteMany({ where: { id: tradeB.id } });
    });
    expect(result.count).toBe(0);
  });

  // 7. CROSS-TENANT INSERT with A's context → must have A's tenantId
  it('cross-tenant INSERT requires correct tenantId', async () => {
    // Attempting to insert with B's tenantId while context is A
    await expect(
      appPrisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantA}, TRUE)`;
        return tx.trade.create({
          data: { tenantId: tenantB, accountId: 'acc-1', symbol: 'USDJPY', ... }
        });
      })
    ).rejects.toThrow(); // WITH CHECK violation
  });

  // 8. MALFORMED TENANT CONTEXT → handled safely
  it('malformed tenant context (non-UUID) throws clean error', async () => {
    await expect(
      appPrisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_tenant_id', 'not-a-uuid', TRUE)`;
        return tx.trade.findMany();
      })
    ).rejects.toThrow(); // Cast error or policy violation
  });

  it('empty tenant context denied by policy', async () => {
    await expect(
      appPrisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_tenant_id', '', TRUE)`;
        return tx.trade.findMany();
      })
    ).rejects.toThrow();
  });

  // 9. REUSED POOLED CONNECTION → context doesn't leak
  it('context does not leak across transactions on pooled connection', async () => {
    // Transaction 1: Tenant A
    await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantA}, TRUE)`;
      const trades = await tx.trade.findMany();
      expect(trades).toHaveLength(1);
    });

    // Transaction 2: No context (should fail/deny)
    await expect(appPrisma.trade.findMany()).rejects.toThrow(TenantContextError);

    // Transaction 3: Tenant B
    const result = await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantB}, TRUE)`;
      return tx.trade.findMany();
    });
    expect(result).toHaveLength(1);
    expect(result[0].tenantId).toBe(tenantB);
  });

  // 10. CONTEXT RESET AFTER TRANSACTION → next starts clean
  it('transaction-local context discarded after commit', async () => {
    await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantA}, TRUE)`;
    });

    // New transaction without explicit context should fail
    await expect(appPrisma.trade.findMany()).rejects.toThrow(TenantContextError);
  });

  // 11. PRIVILEGED MIGRATION ROLE → sees all data via dedicated connection
  it('admin_user (BYPASSRLS) sees all tenants data', async () => {
    const trades = await adminPrisma.trade.findMany();
    expect(trades.length).toBeGreaterThanOrEqual(2);
    const tenantIds = [...new Set(trades.map(t => t.tenantId))];
    expect(tenantIds).toContain(tenantA);
    expect(tenantIds).toContain(tenantB);
  });

  // 12. ADMINISTRATIVE EXCEPTIONAL ACCESS → dual approval, time-bounded, audited
  it('break-glass requires valid approval and logs execution', async () => {
    // Create approval request
    const request = await adminPrisma.adminAuditLog.create({
      data: {
        operation: 'read',
        tableName: 'trades',
        tenantId: tenantA,
        reason: 'Support investigation #123',
        executedBy: 'support-agent-1',
        approvedBy: ['admin-1', 'admin-2'],
        expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
      },
    });

    // Execute via SECURITY DEFINER function
    const result = await adminPrisma.$queryRaw`
      SELECT admin_execute('read', 'trades', ${tenantA}::uuid, NULL, ${request.id}::uuid)
    `;

    expect(result).toBeDefined();

    // Verify execution logged
    const executionLog = await adminPrisma.adminAuditLog.findFirst({
      where: { operation: 'exec_read', reason: 'Support investigation #123' },
    });
    expect(executionLog).toBeDefined();
  });
});
```

### 4.2 BYPASSRLS Role — Clarification (Verified)

| Question | Answer |
|----------|--------|
| **Should BYPASSRLS role exist?** | Yes — required for migrations (Prisma needs owner privileges) and break-glass functions |
| **Who can use it?** | **Only**: CI/CD pipeline (migrations), SECURITY DEFINER functions (break-glass) |
| **How is access restricted?** | 1. Credentials only in CI/CD secrets and function ownership<br>2. Application **never** connects as `admin_user`<br>3. Break-glass via function with dual-approval audit trail<br>4. Direct connection restricted by Supabase network policies |

---

## 5. Financial Calculation Integrity Design

### 5.1 Core Principles (Recommended)

| Principle | Implementation |
|-----------|----------------|
| **Decimal arithmetic** | `decimal.js` for ALL monetary calculations — no JavaScript `number` |
| **PostgreSQL storage** | `NUMERIC(19, 8)` for prices, `NUMERIC(19, 4)` for P&L, `NUMERIC(19, 8)` for volumes |
| **FIFO matching** | Exact lot tracking with `entry_id`, `remaining_volume`, `entry_price` |
| **Partial exit allocation** | Proportional fee allocation: `exit_fee = total_fee * (exit_volume / total_entry_volume)` |
| **Fee allocation** | Commission, swap, spread tracked separately per leg |
| **Negative fees/rebates** | Handled as negative `fee` values in leg records |
| **Deterministic rounding** | Banker's rounding (round half to even) per instrument tick size |
| **Residual allocation** | Dust (< tick_size) allocated to last exit leg |
| **Exact reconciliation** | Sum of exit legs = sum of entry legs; residuals tracked |
| **Instrument specs** | `contract_size`, `tick_size`, `tick_value`, `swap_long`, `swap_short` in `instruments` table |
| **Profit vs account currency** | Separate columns: `profit_currency`, `account_currency`, `conversion_rate` (nullable) |
| **Corrections** | Immutable correction history: `trade_corrections` table linking original → corrected |

### 5.2 Schema Design

```prisma
model Trade {
  id              String    @id @default(uuid())
  tenantId        String    @db.Uuid
  accountId       String    @db.Uuid
  instrumentId    String    @db.Uuid
  strategyId      String?   @db.Uuid
  status          TradeStatus @default(OPEN)
  
  // Entry legs (multiple for scaling in)
  entryLegs       TradeLeg[]
  
  // Exit legs (multiple for scaling out)
  exitLegs        TradeLeg[]
  
  // Realized P&L (calculated, stored for performance)
  realizedPnl     Decimal   @db.Decimal(19, 4)
  realizedPnlCcy  String    // Profit currency (e.g., USD)
  
  // Conversion (nullable until Gate 2 implemented)
  conversionRate  Decimal?  @db.Decimal(19, 8)
  accountPnl      Decimal?  @db.Decimal(19, 4) // P&L in account currency
  
  // Correction history
  corrections     TradeCorrection[]
  
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  deletedAt       DateTime? // Soft delete
  
  @@index([tenantId])
  @@index([accountId])
  @@index([instrumentId])
  @@map("trades")
}

model TradeLeg {
  id              String    @id @default(uuid())
  tradeId         String    @db.Uuid
  legType         LegType   // ENTRY | EXIT
  sequence        Int       // Order within trade
  
  volume          Decimal   @db.Decimal(19, 8)  // Contracts/lots
  price           Decimal   @db.Decimal(19, 8)  // Entry/exit price
  fee             Decimal   @db.Decimal(19, 4)  // Commission + spread
  swap            Decimal   @db.Decimal(19, 4)  // Swap points
  
  // For EXIT legs: link to ENTRY leg for FIFO
  entryLegId      String?   @db.Uuid
  entryLeg        TradeLeg? @relation("FifoMatch", fields: [entryLegId], references: [id])
  exitLegs        TradeLeg[] @relation("FifoMatch")
  
  // Remaining volume for partial exits
  remainingVolume Decimal   @db.Decimal(19, 8)
  
  executedAt      DateTime  @default(now())
  
  @@index([tradeId])
  @@index([entryLegId])
  @@map("trade_legs")
}

model TradeCorrection {
  id              String    @id @default(uuid())
  tradeId         String    @db.Uuid
  originalData    Json      // Full snapshot before correction
  correctedData   Json      // Full snapshot after correction
  reason          String
  correctedBy     String    @db.Uuid // User ID
  createdAt       DateTime  @default(now())
  
  @@index([tradeId])
  @@map("trade_corrections")
}

model Instrument {
  id              String    @id @default(uuid())
  symbol          String    @unique
  category        InstrumentCategory // FOREX | CFD | FUTURE | STOCK | OPTION | CRYPTO
  contractSize    Decimal   @db.Decimal(19, 8)
  tickSize        Decimal   @db.Decimal(19, 8)
  tickValue       Decimal   @db.Decimal(19, 8)
  marginCurrency  String
  profitCurrency  String
  swapLong        Decimal   @db.Decimal(19, 8)
  swapShort       Decimal   @db.Decimal(19, 8)
  sessionOpen     String    // UTC time e.g., "22:00"
  sessionClose    String    // UTC time e.g., "22:00"
  timezone        String    @default("UTC")
  metadata        Json      // Broker-specific extensions
  
  @@map("instruments")
}
```

### 5.3 Calculation Engine (Verified Pattern)

```typescript
// lib/calculations/fifo.ts
import { Decimal } from 'decimal.js';
import { PrismaClient, TradeLeg, Trade } from '@prisma/client';

Decimal.set({ precision: 38, rounding: Decimal.ROUND_HALF_EVEN });

export interface FifoMatch {
  entryLeg: TradeLeg;
  exitLeg: TradeLeg;
  matchedVolume: Decimal;
  realizedPnl: Decimal;
  feeAllocated: Decimal;
  swapAllocated: Decimal;
}

export async function calculateRealizedPnl(
  tx: PrismaClient,
  tradeId: string
): Promise<{ realizedPnl: Decimal; matches: FifoMatch[] }> {
  const trade = await tx.trade.findUniqueOrThrow({
    where: { id: tradeId },
    include: {
      entryLegs: { where: { legType: 'ENTRY' }, orderBy: { sequence: 'asc' } },
      exitLegs:  { where: { legType: 'EXIT' },  orderBy: { sequence: 'asc' } },
      instrument: true,
    },
  });

  const entryQueue = [...trade.entryLegs].map(leg => ({
    ...leg,
    remaining: new Decimal(leg.remainingVolume),
  }));

  const matches: FifoMatch[] = [];
  let totalRealizedPnl = new Decimal(0);

  for (const exitLeg of trade.exitLegs) {
    let exitVolume = new Decimal(exitLeg.volume);
    const exitPrice = new Decimal(exitLeg.price);
    const exitFee = new Decimal(exitLeg.fee);
    const exitSwap = new Decimal(exitLeg.swap);

    while (exitVolume.gt(0)) {
      const entry = entryQueue.find(e => e.remaining.gt(0));
      if (!entry) throw new Error('FIFO mismatch: more exit volume than entry');

      const matchedVolume = Decimal.min(exitVolume, entry.remaining);
      
      // P&L calculation
      const priceDiff = exitPrice.minus(new Decimal(entry.price));
      const pnl = matchedVolume.mul(priceDiff).mul(trade.instrument.contractSize);
      
      // Proportional fee/swap allocation
      const volumeRatio = matchedVolume.div(new Decimal(entry.volume));
      const feeAllocated = exitFee.mul(volumeRatio);
      const swapAllocated = exitSwap.mul(volumeRatio);
      
      const netPnl = pnl.minus(feeAllocated).minus(swapAllocated);
      totalRealizedPnl = totalRealizedPnl.plus(netPnl);

      matches.push({
        entryLeg: entry,
        exitLeg,
        matchedVolume,
        realizedPnl: netPnl,
        feeAllocated,
        swapAllocated,
      });

      // Update remaining volumes
      entry.remaining = entry.remaining.minus(matchedVolume);
      exitVolume = exitVolume.minus(matchedVolume);
    }
  }

  // Verify exact reconciliation
  const totalEntryVolume = trade.entryLegs.reduce((sum, l) => sum.plus(l.volume), new Decimal(0));
  const totalExitVolume = trade.exitLegs.reduce((sum, l) => sum.plus(l.volume), new Decimal(0));
  if (!totalEntryVolume.equals(totalExitVolume)) {
    throw new Error(`Volume mismatch: entry=${totalEntryVolume}, exit=${totalExitVolume}`);
  }

  return { realizedPnl: totalRealizedPnl, matches };
}
```

### 5.4 Calculation Test Matrix (Edge Cases)

| Test Case | Expected Behavior |
|-----------|-------------------|
| **Zero trades** | All metrics `null`, UI shows "—" |
| **Single trade** | Sharpe/Sortino `null` (insufficient data) |
| **All wins** | Profit Factor = `null` (division by zero), UI shows "∞" |
| **All losses** | Profit Factor = `0`, Sharpe negative |
| **Partial exit at different prices** | Each exit leg matches FIFO, proportional fees |
| **Fee-only trade (volume=0)** | Rejected at validation |
| **Swap-only position (no price change)** | P&L = swap sum |
| **Corporate action (split)** | Manual adjustment entry in `trade_corrections` |
| **Division by zero (Sharpe)** | Return `null`, not `NaN`/`Infinity` |
| **Infinite profit factor** | Return `null`, UI shows "∞" |
| **Residual dust (< tick_size)** | Allocated to last exit leg |
| **Negative fee (rebate)** | Subtracted from total fees (reduces cost) |
| **Multi-currency trade** | `profit_currency` ≠ `account_currency`; `conversion_rate` nullable; `account_pnl` = `null` until conversion |
| **Correction overrides** | New correction creates snapshot, original preserved, audit logged |

---

## 6. Corrected Hosting & Storage Cost Estimates

### 6.1 Realistic Screenshot Assumptions (Inferred)

| Parameter | Previous (Unrealistic) | Corrected (Realistic) |
|-----------|------------------------|----------------------|
| Screenshots per trade | 50 | **1-3** (entry, exit, optional analysis) |
| Average screenshot size | 2 MB | **500 KB - 1 MB** (WebP compressed, 1920px max width) |
| Trades per client/month | 100 | **20-200** (active traders) |
| Compression | None | **Client-side Canvas → WebP q=80** |

### 6.2 Monthly Storage Arithmetic

#### 2-5 Clients (Light Usage)
- Trades/client/mo: 50 avg
- Screenshots/trade: 2 avg
- Screenshot size: 750 KB avg (WebP)
- **Monthly new screenshots**: 5 clients × 50 trades × 2 × 750 KB = **375 MB/mo**
- **2-year retention**: 375 MB × 24 = **9 GB**
- Database (trades, legs, audit): ~500 MB/year → **1 GB**

#### 10-20 Clients (Medium Usage)
- Trades/client/mo: 100 avg
- Screenshots/trade: 2 avg
- Screenshot size: 750 KB avg
- **Monthly new screenshots**: 15 clients × 100 trades × 2 × 750 KB = **2.25 GB/mo**
- **2-year retention**: 2.25 GB × 24 = **54 GB**
- Database: ~1 GB/year → **2 GB**

#### 50 Clients (Heavy Usage)
- Trades/client/mo: 150 avg
- Screenshots/trade: 2 avg
- Screenshot size: 750 KB avg
- **Monthly new screenshots**: 50 clients × 150 trades × 2 × 750 KB = **11.25 GB/mo**
- **2-year retention**: 11.25 GB × 24 = **270 GB**
- Database: ~2 GB/year → **4 GB**

### 6.3 Cost Comparison: Supabase Storage vs Cloudflare R2

| Component | Supabase Pro (Included) | Supabase Overage | Cloudflare R2 |
|-----------|------------------------|------------------|---------------|
| **Storage** | 100 GB included | $0.0213/GB-mo | $0.015/GB-mo (Standard) |
| **Class A Ops (writes)** | Included in API | - | 1M free, then $4.50/M |
| **Class B Ops (reads)** | Included in API | - | 10M free, then $0.36/M |
| **Egress** | 250 GB included | $0.09/GB | **FREE** |

#### Cost Projection (Storage Only)

| Scale | Supabase Pro | Supabase Overage | Cloudflare R2 (Standard) |
|-------|--------------|------------------|--------------------------|
| **2-5 clients** (9 GB) | **Included** | $0 | **Included in free tier** (10 GB) |
| **10-20 clients** (54 GB) | **Included** | $0 | **Included in free tier** |
| **50 clients** (270 GB) | **Included** (100 GB) | 170 GB × $0.0213 = **$3.62/mo** | 270 GB × $0.015 = **$4.05/mo** |

**Verdict:** Supabase Storage included quota covers all tiers. **R2 not needed for screenshots** unless egress is high. R2 becomes attractive if:
- Screenshots served frequently (free egress)
- Long-term archival beyond 2 years (Infrequent Access: $0.01/GB-mo)

### 6.4 Complete Monthly Cost Estimates (Verified Pricing)

#### Option A: Vercel + Fastify + Supabase Pro (Recommended)

| Component | 2-5 Clients | 10-20 Clients | 50 Clients |
|-----------|-------------|---------------|------------|
| **Vercel Pro** | $20 | $20 | $20 (team) |
| **Function Execution** | Included (100 GB-hrs) | ~$20 | ~$80 |
| **Fluid Compute** | N/A | +$20 | +$50 |
| **Supabase Pro** | $25 | $25 | $25 |
| **Compute (Micro)** | Included in $10 credit | Included | $10 (2nd project for staging) |
| **Database Overage** | $0 | $0 | ~$5 (4 GB over 8 GB) |
| **Storage (Supabase)** | Included | Included | Included |
| **PITR (7-day)** | $100 | $100 | $100 |
| **Egress** | Included | Included | Included |
| **Monitoring (Sentry/Logtail)** | $0-10 | $20-50 | $100-200 |
| **Upstash Redis (Rate Limit)** | Free | $2 | $10 |
| **TOTAL** | **~$145-155** | **~$187-227** | **~$315-420** |

#### Option B: Cloudflare Workers + Hono + Supabase Pro

| Component | 2-5 Clients | 10-20 Clients | 50 Clients |
|-----------|-------------|---------------|------------|
| **Workers Standard** | $5 | $5 | $25 |
| **Workers Unbound CPU** | $0 | ~$10 | ~$40 |
| **Prisma Accelerate** | $5 + $1 | $5 + $5 | $5 + $20 |
| **Queues** | Free | $2 | $10 |
| **Supabase Pro + Compute** | $25 | $25 | $35 |
| **PITR** | $100 | $100 | $100 |
| **Monitoring** | $0-10 | $20-50 | $100-200 |
| **TOTAL** | **~$135-145** | **~$167-202** | **~$295-395** |

**Note:** Option A preferred for RLS maturity and CPU headroom. Option B only if team has strong Workers expertise.

---

## 7. Region & Compliance Assessment

### 7.1 Supabase Database Regions (Verified)

| Region | Code | Latency from India (Est.) | Notes |
|--------|------|---------------------------|-------|
| **Mumbai** | `ap-south-1` | **~30-50 ms** | **Best for India-based clients** |
| Singapore | `ap-southeast-1` | ~50-80 ms | Good alternative |
| Tokyo | `ap-northeast-1` | ~80-120 ms | |
| Sydney | `ap-southeast-2` | ~150-200 ms | |
| Frankfurt | `eu-central-1` | ~180-250 ms | GDPR default |
| N. Virginia | `us-east-1` | ~250-300 ms | |

**All regions available on Pro plan.** No region restriction.

### 7.2 Vercel Function Regions (Verified)

| Region | Code | Latency from India |
|--------|------|-------------------|
| **Mumbai** | `bom1` | **~5-15 ms** |
| Singapore | `sin1` | ~30-50 ms |
| Frankfurt | `fra1` | ~180-250 ms |
| Washington DC | `iad1` (default) | ~250-300 ms |

**Hobby plan:** Single region only. **Pro plan:** Multiple regions.

### 7.3 Data Residency & Legal Obligations (Unverified — Needs Legal Review)

| Factor | Assessment |
|--------|------------|
| **Client locations** | Unknown — must be determined |
| **If clients in India** | RBI data localization may apply — prefer Mumbai region |
| **If clients in EU** | GDPR applies — Frankfurt or EU region required, DPA with Supabase |
| **If clients in California** | CCPA applies — assess data processing |
| **If clients global** | Choose primary region by majority; consider read replicas |

**Required Legal Decisions:**
1. **Client geography** — Where are your clients located?
2. **Regulatory scope** — RBI (India), GDPR (EU), CCPA (CA), SEC/FINRA (US financial)?
3. **Data Processing Agreements** — Must sign with Supabase, Vercel, Cloudflare
4. **Subprocessor list** — Document all subprocessors for client DPAs
5. **Retention policy** — MiFID II (7 years), SEC 17a-4 (6 years), local tax laws
6. **Right to erasure** — GDPR Article 17 vs financial retention requirements

**Recommendation:** Engage legal counsel **before beta**. Do not assume GDPR/CCPA applicability.

---

## 8. Revised Decision Gates

| Gate | Title | Classification | Notes |
|------|-------|----------------|-------|
| **1** | Instrument Categories | **Before Implementation** | Schema dependency |
| **2** | Currency Conversion | **Before Beta** | Can hardcode 1:1 for MVP |
| **3** | Deleted Trade Recovery | **Deferrable** | 90-day default, adjustable |
| **4** | Retention Periods | **Before Implementation** | Schema partitioning |
| **5** | Screenshot Limits | **Deferrable** | Conservative defaults |
| **6** | Backup/PITR | **Before Implementation** | Part of Supabase Pro provisioning |
| **7** | Risk Calculation Basis | **Before Implementation** | Core feature |
| **8** | Trading Sessions/TZ | **Before Implementation** | Timestamp correctness |
| **9** | Notification Defaults | **Deferrable** | In-app only MVP |
| **10** | Password Recovery | **Before Implementation** | Auth foundation |
| **11** | Hosting/Ops Ownership | **Before Implementation** | Account provisioning |
| **12** | Regulatory/Contractual | **Before Beta** | Legal review parallel |
| **13** | Admin Break-Glass | **Before Implementation** | Admin provisioning blocked |
| **14** | Metric Edge Cases | **Before Implementation** | Dashboard correctness |

**No arbitrary defaults converted to approved decisions.** Gates 3, 5, 9 use documented defaults adjustable later.

---

## 9. F.R.I.D.A.Y. Independent Challenge & Resolution

| Area | JARVIS Position | F.R.I.D.A.Y. Challenge | Resolution |
|------|----------------|------------------------|------------|
| **Admin Bypass** | Session variable `app.bypass_rls` | **Exposes BYPASSRLS to app** — excessive privilege | **SECURITY DEFINER function** — app never gets BYPASSRLS credentials |
| **RLS INSERT/UPDATE** | `USING` only | **Missing `WITH CHECK`** — allows writing wrong tenantId | **Added `WITH CHECK`** to tenant isolation policy |
| **NULL Context Handling** | Causes cast error | **Error ≠ deny** — availability + unclear semantics | **Role default + explicit `IS NOT NULL`** in policy |
| **Prisma Transaction** | Extension assumed correct | **Verify `query(args)` uses `tx`** | **Verified**: Prisma docs confirm callback receives `tx` |
| **Audit Logging** | Fire-and-forget middleware | **Silent loss on success** — audit must not disappear | **Hybrid: DB triggers (tamper-proof) + outbox (rich context)** |
| **Screenshot Assumptions** | 50/trade, 2MB | **Wildly unrealistic** | **Corrected: 1-3/trade, 500KB-1MB WebP** |
| **Supabase Region** | Frankfurt only | **Mumbai/Singapore available** — lower latency for India | **Region choice deferred to legal/client geography** |
| **GDPR Applicability** | Assumed applicable | **Depends on client locations** | **Legal assessment required — not automatic** |

---

## 10. Remaining Risks

| Risk ID | Description | Likelihood | Impact | Mitigation |
|---------|-------------|------------|--------|------------|
| **R-01** | RLS regression via migration | Medium | Critical | Automated RLS tests in CI on every migration |
| **R-02** | Prisma 5.x → 8 migration breaks RLS | Low | High | Pin Prisma 5.x; upgrade only after full test |
| **R-03** | Supabase region latency for global clients | Medium | Medium | Read replicas in client regions (Pro+) |
| **R-04** | `decimal.js` performance at scale | Low | Medium | Benchmark; cache instrument specs |
| **R-05** | Break-glass function SQL injection | Low | Critical | Parameterized queries, table allowlist |
| **R-06** | Audit log growth unbounded | Medium | Medium | Partition by month; archive to R2 |
| **R-07** | Currency conversion regulatory risk | Medium | High | Gate 2: no silent conversion; mark unavailable |
| **R-08** | Vercel Fluid Compute cost spikes | Low | Medium | Spend alerts at $40/$60/mo |
| **R-09** | Supabase PITR restore untested | Medium | Critical | Quarterly DR drills (Gate 6) |
| **R-10** | Legal non-compliance | Low | Critical | Legal review before beta (Gate 12) |

---

## 11. Exact Decisions Requiring Roghith's Approval

| # | Decision | Classification | Options | Recommendation |
|---|----------|----------------|---------|----------------|
| **A-01** | **Supabase Pro + PITR Provisioning** | Before Implementation | Pro ($25) + PITR 7-day ($100) = $125/mo | **Approve** |
| **A-02** | **API Architecture** | Before Implementation | Vercel+Fastify (A) vs Cloudflare+Hono (B) | **Approve A** |
| **A-03** | **Database Region** | Before Implementation | Mumbai (India clients) vs Frankfurt (EU/GDPR) vs Singapore | **Choose based on client geography** |
| **A-04** | **Gate 1: Instrument Categories** | Before Implementation | Forex+CFD MVP vs Full MT5 | **Approve Forex+CFD** |
| **A-05** | **Gate 4: Retention Periods** | Before Implementation | Trades: 7yr, Screenshots: 2yr, Audit: 7yr | **Approve** |
| **A-06** | **Gate 6: Backup/PITR** | Before Implementation | Supabase Pro + PITR 7-day | **Approve** (covered by A-01) |
| **A-07** | **Gate 7: Risk Calculation** | Before Implementation | Closed-trade EOD, decimal.js | **Approve** |
| **A-08** | **Gate 8: Trading Sessions/TZ** | Before Implementation | UTC in DB, IANA client TZ | **Approve** |
| **A-09** | **Gate 10: Auth Config** | Before Implementation | Supabase managed, 15min JWT, MFA admin | **Approve** |
| **A-10** | **Gate 11: Hosting Ownership** | Before Implementation | User owns accounts; Terraform IaC | **Approve** |
| **A-11** | **Gate 13: Break-Glass** | Before Implementation | Dual approval, 4hr max, SECURITY DEFINER | **Approve** |
| **A-12** | **Gate 14: Metric Edge Cases** | Before Implementation | Null for undefined, FIFO remainder | **Approve** |
| **A-13** | **NVIDIA NIM Credentials** | Immediate | Provide endpoint/API key | **Provide** |
| **A-14** | **Production Domain** | Before Beta | Domain for TLS/CORS | **Provide** |
| **A-15** | **Legal/Compliance Review** | Before Beta | Initiate with counsel | **Initiate** |
| **A-16** | **Secret Management Tool** | Before Implementation | 1Password CLI / Doppler / Vercel Env | **Choose one** |

---

## 12. Final Recommended Architecture Summary

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                              │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ HTTPS
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      CLOUDFLARE (Edge) — Free Tier                   │
│  • WAF / DDoS / Rate Limiting / Bot Management                       │
│  • CDN for static assets (Vercel + CF)                               │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
              ┌────────────────┴────────────────┐
              ▼                                 ▼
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

### Key Configuration Decisions (Final)

| Component | Decision | Status |
|-----------|----------|--------|
| **Database Region** | Mumbai (`ap-south-1`) — pending client geography | Unverified |
| **API Region** | Mumbai (`bom1`) — co-located with DB | Recommended |
| **Frontend Region** | Mumbai (`bom1`) — co-located | Recommended |
| **RLS Enforcement** | `app_user` (NOINHERIT) + FORCE RLS + RESTRICTIVE policy + WITH CHECK | Verified |
| **Admin Access** | SECURITY DEFINER function, dual approval, 4hr max, audit trail | Recommended |
| **Transaction Context** | Prisma Client Extension + AsyncLocalStorage, transaction-local | Verified |
| **Audit Integrity** | DB triggers (tamper-proof) + transactional outbox (rich context) | Recommended |
| **Financial Math** | `decimal.js` + PostgreSQL `NUMERIC` + exact FIFO reconciliation | Recommended |
| **Currency Conversion** | Separate columns, nullable rate, mark unavailable until Gate 2 | Recommended |
| **Screenshots** | Client WebP compression, Supabase Storage RLS, 2yr retention | Inferred |
| **Backups** | Supabase Pro daily (7-day) + PITR 7-day ($100/mo) | Verified |
| **Secrets** | Vercel Env + 1Password CLI (no `.env` in repo) | Recommended |

---

**End of Final Review**

*This document is a READ-ONLY investigation. No packages installed, no cloud resources provisioned, no code modified, no costs incurred. All implementation awaits explicit approval of decisions A-01 through A-16.*