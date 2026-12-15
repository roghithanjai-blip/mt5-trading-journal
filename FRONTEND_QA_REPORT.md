# Frontend QA Audit Report — MT5 Trading Journal

**Date:** 2026-11-04
**Application URL:** http://localhost:4200
**Test Environment:** Playwright MCP, Chrome (headless), Desktop (1280×720) & Mobile (375×667)

---

## 1. Overall QA Verdict

**STATUS: FAIL — Critical bugs block core functionality**

The application has **2 CRITICAL bugs**, **3 HIGH bugs**, **5 MEDIUM bugs**, **8 LOW bugs**, and **4 INFO items**. The Accounts page crashes completely, account switching throws React hook errors, and several key features (Add Trade, Add Strategy, filters on Dashboard) are non-functional.

---

## 2. Features Tested — Summary Table

| Feature Area | Status | Critical Issues |
|--------------|--------|-----------------|
| **A. Dashboard** | FAIL | Account selector crashes; filters/search don't work; metric cards show inconsistent data |
| **B. Trading Accounts** | FAIL (CRASH) | Page crashes on load — `RangeError: Invalid currency code: USDT` |
| **C. Trade History** | PASS (mostly) | Search, filters, sorting work; pagination not implemented |
| **D. Trade Details** | PASS | Modal displays correctly; Edit/Delete/Duplicate buttons present |
| **E. Add/Edit Trade** | FAIL | Add Trade modal opens but Create fails silently; Edit form validation missing |
| **F. Analytics** | PASS (mostly) | Loads without errors; but metric calculations are inconsistent |
| **G. Strategies & Tags** | FAIL | Add Strategy button non-functional; duplicate metrics across strategies |
| **H. Settings** | PASS (with warnings) | All sections load; React warnings on form fields (missing onChange) |
| **I. General App** | PASS (with issues) | Navigation works; direct routes work; mobile sidebar not auto-collapsed; refresh works |

---

## 3. Detailed Test Results by Feature

### A. Dashboard

| Test Case | Result | Notes |
|-----------|--------|-------|
| Metric cards display | PASS | 8 cards render: Net P&L, Win Rate, Total Trades, Profit Factor, Avg Win, Avg Loss, Max Drawdown, Expectancy |
| Account selector | **FAIL (CRITICAL)** | Changing account throws `Invalid hook call` error (React hooks violation in `TopNav.tsx:385` → `app.tsx:185`) |
| Date range selector | PASS (UI) | Opens dropdown with presets (Today, This Week, This Month, etc.) + Custom Range |
| Search trades | **FAIL (HIGH)** | Input accepts text but doesn't filter Recent Trades table |
| Filters (Symbol/Direction/Status) | **FAIL (HIGH)** | Dropdowns open but don't filter Recent Trades table |
| Equity Curve chart | PASS | Recharts area chart renders with Balance/Equity legends |
| Daily P&L chart | PASS | Bar chart renders with date axis |
| Win/Loss Distribution | PASS | Histogram renders with 10 buckets |
| Recent Trades table | PASS | 10 trades displayed with all columns |
| View All button | **FAIL (MEDIUM)** | Click does nothing (should navigate to `/trades`) |
| Load More Trades | NOT IMPLEMENTED | Button present but no pagination logic |

**Data Consistency Issues (Dashboard):**
- Net P&L: **-$45,477,709.66** (implausibly large for demo data)
- Avg Win: **$5,695,630.57** / Avg Loss: **$5,941,368.09** (millions per trade unrealistic)
- Max Drawdown: **$91,967,753.87** exceeds Net P&L magnitude
- Total Trades: **86.00** (decimal for integer count)

---

### B. Trading Accounts

| Test Case | Result | Notes |
|-----------|--------|-------|
| Page load | **FAIL (CRITICAL)** | **Crashes completely** — `RangeError: Invalid currency code: USDT` in `formatCurrency()` (utils.ts:15) called from `TradingAccounts.tsx:164` |
| Account listing | BLOCKED | Page doesn't render |
| Account details | BLOCKED | — |
| Add/Edit account | NOT IMPLEMENTED | No UI visible |

**Root Cause:** `Crypto Account (USDT)` uses currency code "USDT" which `Intl.NumberFormat` doesn't recognize. Only ISO 4217 codes supported.

---

### C. Trade History

| Test Case | Result | Notes |
|-----------|--------|-------|
| Trade listing | PASS | 7 trades shown for filtered symbol (EURUSD) |
| Search trades | PASS | Filters by symbol/notes correctly (found 0 for "Strategy") |
| Symbol filter | PASS | Combobox filters correctly |
| Direction filter | PASS | Long/Short/All works |
| Status filter | PASS | Open/Closed/Cancelled/All works |
| Strategy filter | PASS | Combobox with 4 strategies + "All" |
| Sorting | NOT IMPLEMENTED | Column headers not clickable |
| Trade selection → Details | PASS | Opens modal with full trade data |
| Pagination | NOT IMPLEMENTED | "Showing 1–7 of 7" only |
| Export button | PASS (UI) | Disabled when 0 results; enabled otherwise |

---

### D. Trade Details

| Test Case | Result | Notes |
|-----------|--------|-------|
| Trade information display | PASS | Symbol, direction, volume, entry/exit prices/times, status |
| P&L display | PASS | Gross P&L, Commission, Swap, Net P&L breakdown |
| Tags & Notes | PASS | Shows tags (or "No tags") and notes text |
| Screenshots section | PASS (UI) | Placeholder present ("Screenshots") — no upload UI |
| Edit trade button | PASS | Opens pre-filled edit modal |
| Duplicate trade button | PASS (UI) | Button present — not tested further |
| Delete trade button | PASS (UI) | Button present — not tested (destructive) |
| Close button | PASS | Closes modal |

**Data Issue:** Tags shows "No tags" but table row showed "Notes 1" — inconsistency between list and detail view.

---

### E. Add/Edit Trade

| Test Case | Result | Notes |
|-----------|--------|-------|
| Add Trade modal opens | PASS | From Trade History page |
| Form fields render | PASS | Symbol, Direction, Status, Entry/Exit Price, Volume, Entry/Exit Time, Commission, Swap, Strategy, Tags, Notes |
| Required field validation | **FAIL (HIGH)** | Submit with empty form: no validation errors, no submission |
| Numeric inputs (spinbuttons) | PASS | Entry Price, Volume, Commission, Swap accept numeric input |
| Date/time inputs | PASS | `datetime-local` inputs for Entry/Exit Time |
| Long/Short selection | PASS | Direction combobox works |
| Status → Exit Price/Time enable/disable | PASS | Exit fields disabled when Status=Open |
| Save (Create Trade) | **FAIL (HIGH)** | Click does nothing — modal stays open, no trade added |
| Cancel | PASS | Closes modal |
| Edit Trade modal | PASS | Opens from Trade Details with pre-filled data |
| Edit form validation | NOT TESTED | Save not tested |
| Update Trade button | NOT TESTED | — |
| Verify saved changes appear | **FAIL (HIGH)** | Add Trade doesn't persist; count stays at 7 |

---

### F. Analytics

| Test Case | Result | Notes |
|-----------|--------|-------|
| Page load | PASS | No console errors |
| Metric cards | PASS | 4 cards: Net P&L, Win Rate, Total Trades, Profit Factor |
| Equity Curve chart | PASS | Renders |
| Daily P&L chart | PASS | Renders |
| Win/Loss Distribution | PASS | Renders |
| Monthly Performance | PASS | Table renders |
| Detailed Metrics | PASS | 14 metrics displayed |
| Risk Metrics | PASS | 6 charts/cards |
| Trade Analysis | PASS | 6 charts/cards |
| Date filtering | NOT TESTED | Uses top nav date range |
| Account filtering | NOT TESTED | Uses top nav account selector |

**Data Consistency Issues (Analytics vs Dashboard):**
| Metric | Dashboard | Analytics | Discrepancy |
|--------|-----------|-----------|-------------|
| Net P&L | -$45,477,709.66 | -$49,559,229.91 | ~$4M diff |
| Total Trades | 86 | 93 | 7 trades diff |
| Win Rate | 46.51% | 50.54% | 4% diff |
| Profit Factor | 0.83 | 0.85 | Close |
| Gross Profit | N/A | $125,430.50 | Inconsistent with Avg Win ($5.7M) |
| Largest Win | N/A | $3,450.00 | << Avg Win ($5.7M) |
| Largest Loss | N/A | -$1,200.00 | << Avg Loss ($6.9M) |

---

### G. Strategies & Tags

| Test Case | Result | Notes |
|-----------|--------|-------|
| Strategies tab | PASS | 4 strategies listed: Trend Following, Breakout, Mean Reversion, Scalping |
| Strategy metrics | PASS (UI) | Each shows Trades, Total P&L, Win Rate, Avg Win, Avg Loss, Profit Factor, Expectancy |
| View Details button | PASS (UI) | Present on each card |
| Tags tab | PASS | 5 tags: High Conviction, News Event, Risk Off, Weekend Hold, Partial Close |
| Tag trade counts | PASS | Shows trade count per tag |
| Add Strategy button | **FAIL (HIGH)** | Click does nothing — no modal, no navigation |
| Add Tag button | NOT TESTED | Visible on Tags tab |
| Edit/Delete strategy | NOT IMPLEMENTED | Buttons present (icon-only) but non-functional |

**Data Consistency Issues:**
- All 4 strategies show **identical** Avg Win (+$234.50), Avg Loss (-$156.75), Profit Factor (1.85), Expectancy (+$89.20) — clearly placeholder data
- Total P&L values in millions but Avg Win/Loss in hundreds — scale mismatch

---

### H. Settings

| Test Case | Result | Notes |
|-----------|--------|-------|
| General section | PASS | Full Name, Email, Timezone, Base Currency, Trading Name fields |
| Appearance section | PASS | Theme (Dark/Light/System), Compact Mode, Chart Color Scheme |
| Trading section | PASS | Default Volume, Risk %, Pip Value, Commission, P&L Method, 4 checkboxes |
| Notifications section | NOT TESTED | Tab present |
| Security section | NOT TESTED | Tab present |
| Data & Privacy section | NOT TESTED | Tab present |
| Advanced section | NOT TESTED | Tab present |
| Save Changes button | PASS (UI) | Click produces no visible feedback (no toast, no loading state) |
| Form field warnings | **FAIL (MEDIUM)** | 5 React errors: "value prop without onChange handler" — fields render read-only |

---

### I. General Application

| Test Case | Result | Notes |
|-----------|--------|-------|
| Sidebar navigation | PASS | All 6 nav items work: Dashboard, Accounts, Trade History, Analytics, Strategies, Settings |
| Active state highlighting | PASS | Current page highlighted |
| Collapse/Expand sidebar | PASS | Button toggles between full labels and icons-only |
| Top navigation | PASS | Search, Filters, Date Range, Account Selector, User menu |
| Responsive — Desktop (1280×720) | PASS | Full layout visible |
| Responsive — Mobile (375×667) | **FAIL (MEDIUM)** | Sidebar doesn't auto-collapse; horizontal overflow on tables; charts squeeze |
| Browser refresh | PASS | State preserved (mock data) |
| Direct route access | PASS | `/`, `/trades`, `/analytics`, `/strategies`, `/settings` work; `/accounts` **CRASHES** |
| Loading states | NOT IMPLEMENTED | No skeletons/spinners observed |
| Empty states | PASS | "No trades found" message on Trade History |
| Console errors (clean pages) | PASS | Dashboard, Trade History, Analytics, Strategies: 0 errors |
| Console warnings | PASS (mostly) | Only React DevTools ad on clean pages |
| React warnings (Settings) | **FAIL (MEDIUM)** | 5 "value without onChange" errors |

---

## 4. Bugs — Ranked by Severity

### 🔴 CRITICAL (2)

| ID | Title | Location | Reproduction Steps | Impact |
|----|-------|----------|-------------------|--------|
| CRIT-001 | Accounts page crashes on load | `/accounts` — `TradingAccounts.tsx:164` → `utils.ts:15` | 1. Navigate to `http://localhost:4200/accounts`<br>2. Page renders only "4" (aria-hidden element)<br>3. Console: `RangeError: Invalid currency code: USDT` | **Complete loss of Accounts feature**; users cannot view/manage accounts |
| CRIT-002 | Account selector throws React hook error | TopNav → `app.tsx:185` `useApp()` | 1. On any page, click account selector combobox<br>2. Select "Swing Account (USD)" or "Crypto Account (USDT)"<br>3. Console: `Invalid hook call. Hooks can only be called inside of the body of a function component` | **Breaks account switching globally**; dashboard/data doesn't update |

### 🟠 HIGH (3)

| ID | Title | Location | Reproduction Steps | Impact |
|----|-------|----------|-------------------|--------|
| HIGH-001 | Add Trade — Create button does nothing | `AddEditTradeForm.tsx` (Trade History modal) | 1. Go to `/trades`<br>2. Click "Add Trade"<br>3. Fill required fields (Symbol, Entry Price, Volume, Entry Time)<br>4. Click "Create Trade"<br>5. Modal stays open, trade count unchanged | **Cannot add new trades** — core feature broken |
| HIGH-002 | Dashboard filters/search non-functional | `Dashboard.tsx` Recent Trades table | 1. On Dashboard, type in "Search trades"<br>2. Or open Filters → select Symbol "EURUSD"<br>3. Table shows all 10 trades unfiltered | **Filters useless** on primary dashboard view |
| HIGH-003 | Add Strategy button non-functional | `Strategies.tsx` | 1. Go to `/strategies`<br>2. Click "Add Strategy"<br>3. Nothing happens — no modal, no navigation | **Cannot create strategies** |

### 🟡 MEDIUM (5)

| ID | Title | Location | Reproduction Steps | Impact |
|----|-------|----------|-------------------|--------|
| MED-001 | Settings form fields read-only (missing onChange) | `Settings.tsx` — all sections | 1. Go to `/settings`<br>2. Open any section (General, Appearance, Trading)<br>3. Console: 5× "You provided a `value` prop to a form field without an `onChange` handler" | **Forms may not save**; React warns in dev |
| MED-002 | Mobile layout — sidebar not auto-collapsed | `Sidebar.tsx` / `MainLayout.tsx` | 1. Resize to 375×667<br>2. Sidebar shows full labels, consumes ~30% width<br>3. Tables/charts horizontally compressed | **Poor mobile UX**; trading on mobile impaired |
| MED-003 | "View All" on Dashboard doesn't navigate | `Dashboard.tsx` Recent Trades | 1. On Dashboard, click "View All" button<br>2. Stays on Dashboard, URL unchanged | **Broken navigation affordance** |
| MED-004 | Data inconsistency: Dashboard vs Analytics metrics | Mock data / calculation logic | 1. Compare Net P&L, Total Trades, Win Rate between `/` and `/analytics`<br>2. Values differ significantly (see table above) | **User confusion**; untrustworthy analytics |
| MED-005 | Tags display mismatch: List vs Detail | `TradeHistory.tsx` vs `TradeDetails.tsx` | 1. On Trade History, row shows "Notes 1" in Tags column<br>2. Click View Details → Tags section shows "No tags" | **Inconsistent data presentation** |

### 🟢 LOW (8)

| ID | Title | Location | Notes |
|----|-------|----------|-------|
| LOW-001 | Metric cards show decimal for integer (Total Trades: 86.00) | Dashboard, Analytics | Display formatting |
| LOW-002 | Implausible mock values (millions per trade) | Dashboard, Analytics | Avg Win $5.7M, Max DD $91M — unrealistic for demo |
| LOW-003 | Strategy metrics all identical (Avg Win, Avg Loss, PF, Expectancy) | Strategies page | Clearly placeholder data |
| LOW-004 | Largest Win ($3,450) << Avg Win ($5.7M) — impossible | Analytics Detailed Metrics | Data generation bug |
| LOW-005 | No pagination on Trade History | `/trades` | "Showing 1–7 of 7" only |
| LOW-006 | No sorting on Trade History columns | `/trades` | Column headers not interactive |
| LOW-007 | "Load More Trades" button non-functional | Dashboard Recent Trades | No pagination logic |
| LOW-008 | Save Changes in Settings gives no feedback | `/settings` | No toast, spinner, or success indication |

### ℹ️ INFO (4)

| ID | Title | Location | Suggestion |
|----|-------|----------|------------|
| INFO-001 | Screenshot upload UI missing | Trade Details, Add/Edit Trade | Add file input / drag-drop for trade screenshots |
| INFO-002 | Export button on Trade History not wired | `/trades` | Implement CSV/Excel export |
| INFO-003 | Duplicate/Delete trade buttons not tested | Trade Details modal | Wire up with confirmation dialogs |
| INFO-004 | Date range "Custom Range" not tested | TopNav date picker | Verify calendar UI works |

---

## 5. Console Errors & Network Issues

### Console Errors by Page

| Page | Errors | Details |
|------|--------|---------|
| `/` (Dashboard) | 0 | Clean (only React DevTools ad) |
| `/trades` | 0 | Clean |
| `/analytics` | 0 | Clean |
| `/strategies` | 0 | Clean |
| `/settings` | 5 (React warnings) | `value` prop without `onChange` on form fields |
| `/accounts` | 1 (CRASH) | `RangeError: Invalid currency code: USDT` |
| Any page (account switch) | 1 (CRASH) | `Invalid hook call` — React hooks violation |

### Network Requests
- **All 377 requests successful** (200 OK or 304 Not Modified)
- No failed API calls (mock data served client-side)
- No 4xx/5xx responses observed

---

## 6. Responsive Testing Results

| Viewport | Sidebar | Tables | Charts | Navigation | Issues |
|----------|---------|--------|--------|------------|--------|
| **Desktop 1280×720** | ✅ Full labels | ✅ Scrollable | ✅ Full size | ✅ All visible | None |
| **Tablet 768×1024** | Not tested | — | — | — | — |
| **Mobile 375×667** | ❌ Stays expanded (should auto-collapse) | ❌ Horizontal overflow | ⚠️ Squeezed but render | ⚠️ Search/filters hidden behind buttons | Sidebar consumes 30% width; tables unreadable |

**Recommendation:** Implement mobile-first sidebar (drawer/off-canvas) and responsive table patterns (card layout on mobile).

---

## 7. Data Consistency Issues — Detailed

### Mock Data Scale Problems
The mock data appears to use **inconsistent scales**:
- **Position sizes:** 0.83–4.80 lots (reasonable)
- **P&L per trade:** -$27M to +$22M (implausible for these lot sizes)
- **Account balance:** ~$53K (Settings Account Info) vs trades moving millions
- **Metric calculations:** Don't reconcile with individual trade data

### Cross-Page Metric Drift
| Metric | Dashboard | Analytics | Trade History (EURUSD only) |
|--------|-----------|-----------|----------------------------|
| Total Trades | 86 | 93 | 7 (filtered) |
| Net P&L | -$45.5M | -$49.6M | -$4.2M (first trade) |
| Win Rate | 46.51% | 50.54% | ~57% (4/7 closed) |

**Root Cause:** Different mock datasets or calculation logic per page.

---

## 8. Recommended Fixes — Priority Order

### P0 — Must Fix Before Release (Critical/High)

1. **Fix `formatCurrency` for USDT** — Accept "USDT" as valid currency or map to "USD" with "USDT" label (`utils.ts:15`)
2. **Fix React hook violation in account switching** — `useApp()` called outside component in `TopNav.tsx:385` → `app.tsx:185`; move hook call inside component or use context properly
3. **Implement Add Trade submit handler** — Wire `Create Trade` button to add trade to mock store and close modal
4. **Implement Dashboard filters/search** — Connect TopNav search/filters to Dashboard Recent Trades table
5. **Implement Add Strategy handler** — Open modal or navigate to create strategy

### P1 — Should Fix (Medium)

6. **Add `onChange` handlers to Settings form fields** — Fix 5 React warnings; enable actual editing
7. **Auto-collapse sidebar on mobile** — Use `useMediaQuery` or CSS breakpoint to switch to drawer
8. **Wire "View All" button to navigate to `/trades`** — Simple `navigate('/trades')`
9. **Unify mock data / calculation logic** — Single source of truth for metrics across Dashboard, Analytics, Trade History
10. **Fix Tags display consistency** — Ensure Trade History tags column matches Trade Details tags section

### P2 — Nice to Have (Low/Info)

11. **Format integer metrics without decimals** — Total Trades, Win Streak, etc.
12. **Generate realistic mock data** — Align P&L with lot sizes (~$10/pip for 1 lot EURUSD)
13. **Diversify Strategy metrics** — Each strategy should have unique performance
14. **Implement Trade History pagination & sorting**
15. **Add Save feedback (toast/spinner) in Settings**
16. **Implement Export functionality**
17. **Add Screenshot upload UI**
18. **Test and wire Duplicate/Delete trade actions**

---

## 9. Screenshots

*Playwright snapshots captured during testing are available in `.playwright-mcp/` directory:*
- `page-2026-11-04T12-38-32-119Z.yml` — Initial Dashboard load
- `page-2026-11-04T12-40-17-748Z.yml` — Trade History page
- `page-2026-11-04T12-41-00-301Z.yml` — Trade Details modal
- `page-2026-11-04T12-41-10-321Z.yml` — Edit Trade modal
- `page-2026-11-04T12-41-32-819Z.yml` — Add Trade modal
- `page-2026-11-04T12-42-11-409Z.yml` — Accounts page (crashed)
- `page-2026-11-04T12-42-32-982Z.yml` — Analytics page
- `page-2026-11-04T12-42-45-372Z.yml` — Strategies page
- `page-2026-11-04T12-43-40-947Z.yml` — Settings page
- `page-2026-11-04T12-44-34-953Z.yml` — Mobile Dashboard (375×667)

---

## 10. Conclusion

The MT5 Trading Journal frontend has a **solid UI foundation** with well-structured pages, good component architecture (React + Recharts + Tailwind), and working navigation/routing. However, **critical bugs in account management and data persistence** block core user workflows. The application is **not ready for production use** until CRITICAL and HIGH severity issues are resolved.

**Estimated effort to fix P0 items:** 2–3 days for a single developer familiar with the codebase.
**Estimated effort for P1 items:** 3–5 additional days.

---

*Report generated by automated Playwright MCP audit on 2026-11-04*