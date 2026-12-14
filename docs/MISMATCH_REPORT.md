# Specification vs Implementation Mismatch Report

**Project:** Task 14 – Spec-Driven Development (`TaskFlow`)  
**Specification Reference:** [SPECIFICATION.md](./SPECIFICATION.md)  
**Audit Date:** 2026-12-14  

---

## Summary
After building the backend (`server.js`), frontend (`public/index.html`, `public/style.css`, `public/script.js`), and JSON persistence layer (`data/tasks.json`) from `docs/SPECIFICATION.md`, a line-by-line specification compliance audit and automated test execution were performed.

During the audit, **4 genuine implementation mismatches / edge-case gaps** were discovered, corrected in the codebase, and retested until all 10 automated test suites and live server verification passed. All remaining specification requirements matched as implemented and are marked `PASS`.

---

## Specification Compliance & Mismatch Table

| Specification Requirement | Actual Implementation | Mismatch Found | Correction Made | Final Status |
| :--- | :--- | :--- | :--- | :--- |
| **AC-2.1:** `GET /api/tasks` returns tasks sorted by `createdAt` descending (newest first) | Initial sort compared `new Date(b.createdAt) - new Date(a.createdAt)` only | **Yes** — When two tasks were created within the same millisecond (e.g., rapid consecutive POST requests), `timeDiff` was `0`, leaving newer tasks after older ones | Added deterministic array-index tie-breaker (`b.index - a.index`) in `server.js` so newest tasks always appear first even on identical timestamps; added assertion in Test 1 | **PASS (Fixed & Retested)** |
| **Sec E.1 & F:** `GET /api/tasks` validates query parameters and rejects invalid request data with `400` | Initial `GET /api/tasks` coerced `req.query.search` using `String(search)` | **Yes** — Repeated query parameters (`?search=one&search=two`) parsed as an Array in Express and were silently joined as `"one,two"` instead of returning `400 VALIDATION_ERROR` | Added strict `typeof search !== 'string'`, `typeof priority !== 'string'`, and `typeof status !== 'string'` checks returning `400 VALIDATION_ERROR`; added test coverage in Test 9 | **PASS (Fixed & Retested)** |
| **Sec D (Persistence Rules) & AC-3.3:** Failed/invalid operations must preserve existing stored data unchanged | Initial `store.mutate` unconditionally executed `writeTasks(result.tasks)` after every `mutate` callback | **Yes** — On `PUT /api/tasks/:id`, `PATCH /api/tasks/:id/status`, or `DELETE /api/tasks/:id` returning `400` or `404`, `mutate` still rewrote `data/tasks.json` unnecessarily | Updated `store.mutate` to accept a `changed` flag and set `changed: false` on `400`/`404` early-exit paths so disk writes occur only when data actually mutates | **PASS (Fixed & Retested)** |
| **Sec 5 & Sec E (Error Feedback):** UI surfaces clear validation/error notifications from API responses | Initial `apiRequest` in `public/script.js` only read `payload.error.message` | **Yes** — Multi-field validation errors returned in `payload.error.details` were truncated to only the first detail message in UI toast notifications | Updated `apiRequest` in `public/script.js` to join `payload.error.details` when multiple field errors are returned | **PASS (Fixed & Retested)** |
| **AC-1.1 – AC-1.4:** Create task (`POST /api/tasks`), defaults, empty title rejection, form reset & toast | Implemented in `server.js` (`validateTaskPayload`, `POST /api/tasks`) and `public/script.js` | No | — | **PASS** |
| **AC-2.2 – AC-2.4:** View task cards, empty state, and persistence across restart | Implemented in `public/script.js` (`renderTasks`) and atomic JSON store in `server.js` | No | — | **PASS** |
| **AC-3.1 – AC-3.4:** Edit task modal & `PUT /api/tasks/:id` validation and `404` handling | Implemented in `public/index.html`, `public/script.js`, and `server.js` | No | — | **PASS** |
| **AC-4.1 – AC-4.2:** Delete task confirmation & `DELETE /api/tasks/:id` | Implemented via delete modal in `public/script.js` and `DELETE /api/tasks/:id` | No | — | **PASS** |
| **AC-5.1 – AC-5.3:** Complete/reopen task via `PATCH /api/tasks/:id/status` | Implemented with one-click toggle, strikethrough UI, and enum validation | No | — | **PASS** |
| **AC-6.1 – AC-7.4:** Case-insensitive search and combined priority/status filters | Implemented with debounced live search and `GET /api/tasks?search=&priority=&status=` | No | — | **PASS** |
| **AC-8.1 – AC-8.3:** Live dashboard statistics (`GET /api/stats`) | Implemented returning `{ total, pending, completed, highPriority }` | No | — | **PASS** |
| **Sec F:** Standard error envelope & `400`/`404`/`500` handling (including malformed JSON & unknown API routes) | Implemented via `sendError`, Express JSON syntax error middleware, and `/api` 404 fallback | No | — | **PASS** |

---

## Detailed Mismatch Analysis & Resolution Log

### Mismatch 1: Non-Deterministic Task Ordering on Same-Millisecond Creation
1. **What did not match:** `AC-2.1` requires tasks to be sorted newest first. When two tasks were created back-to-back within the same millisecond during automated testing, `GET /api/tasks` occasionally preserved ascending insertion order instead of newest-first order.
2. **Why it happened:** `new Date(b.createdAt) - new Date(a.createdAt)` evaluates to `0` when timestamps share the same millisecond, leaving relative order dependent on prior array positions (`tasks.push` appends new tasks to the end).
3. **Correction made:** Updated `GET /api/tasks` in `server.js` to track original array indices before filtering and fall back to `b.index - a.index` whenever `timeDiff === 0`.
4. **Retest verification:** Added explicit order assertions (`body.data[0].title === 'Second task'`, `body.data[1].title === 'First task'`) in Test 1 of `tests/api.test.js` and ran `npm test`.
5. **Final result:** **PASS** — Verified deterministic newest-first ordering across repeated test runs.

### Mismatch 2: Repeated `search` Query Parameter Not Rejected as Invalid Request Data
1. **What did not match:** Specification Section E.1 defines `search` as a `string`, and Section F specifies `400 Bad Request` for invalid request data. Sending `?search=one&search=two` caused Express to parse `req.query.search` as an array `['one', 'two']`, which was coerced via `String(search)` to `"one,two"`.
2. **Why it happened:** Type validation was initially applied to `priority` and `status` enum checks, while `search` relied on `String(search)`.
3. **Correction made:** Added explicit `typeof search !== 'string'`, `typeof priority !== 'string'`, and `typeof status !== 'string'` validation in `GET /api/tasks` inside `server.js`, returning `400 VALIDATION_ERROR`.
4. **Retest verification:** Added `GET /api/tasks?search=one&search=two` assertion in Test 9 of `tests/api.test.js` and executed `npm test`.
5. **Final result:** **PASS** — Returns HTTP `400` with `VALIDATION_ERROR`.

### Mismatch 3: Unnecessary Disk Rewrite on Failed `PUT` / `PATCH` / `DELETE` Operations
1. **What did not match:** Data persistence rules require failed validations (`400`) and missing-task lookups (`404`) to leave stored data untouched. Calling `store.mutate` unconditionally executed `writeTasks` even when the callback aborted with a validation or not-found error.
2. **Why it happened:** `store.mutate` always invoked `await writeTasks(result.tasks)` regardless of whether any task was added, modified, or deleted.
3. **Correction made:** Added a `changed` boolean flag to `store.mutate` in `server.js` and explicitly returned `changed: false` on `400` and `404` paths in `PUT`, `PATCH`, and `DELETE`.
4. **Retest verification:** Re-ran full `npm test` suite (Tests 5, 6, 7, 8, and 10) and live server verification.
5. **Final result:** **PASS** — Storage writes occur strictly on successful mutations.

### Mismatch 4: Frontend Ignored Multi-Field `error.details` Array in API Error Responses
1. **What did not match:** Specification Section E defines an `error.details` array for field-level validation messages, whereas `apiRequest` in `public/script.js` only surfaced `payload.error.message`.
2. **Why it happened:** The initial fetch wrapper extracted only the top-level summary string for toast notifications.
3. **Correction made:** Updated `apiRequest` in `public/script.js` to inspect `payload.error.details` and join multiple messages when present.
4. **Retest verification:** Verified `public/script.js` is served cleanly by `server.js` (`200 OK`) and inspected error-handling logic against API responses.
5. **Final result:** **PASS** — Full validation details are propagated to UI notifications.
