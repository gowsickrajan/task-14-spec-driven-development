# Data Model Documentation

## Overview
The Task Management Web Application persists task records as JSON inside `data/tasks.json`. No external database engine is required; all reads and writes go through a dedicated persistence layer with validation and atomic file writes.

---

## Task Entity Definition

| Field | Type | Required | Default | Constraints & Validation |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Yes (auto) | `crypto.randomUUID()` | UUID v4 string generated at creation time. Read-only. |
| `title` | `string` | Yes | — | Trimmed string, `1 <= title.length <= 120`. Cannot be empty or whitespace-only. |
| `description` | `string` | No | `""` | Must be a string if supplied. Trimmed length `0 <= description.length <= 1000`. |
| `priority` | `string` | No | `"medium"` | Enum: `"low"`, `"medium"`, `"high"`. |
| `status` | `string` | No | `"pending"` | Enum: `"pending"`, `"completed"`. |
| `dueDate` | `string \| null` | No | `null` | Either `null`, `""` (stored as `null`), or a valid `YYYY-MM-DD` calendar date (e.g., rejects `2026-02-30`). |
| `createdAt` | `string` | Yes (auto) | `new Date().toISOString()` | ISO 8601 UTC timestamp set once at creation. Read-only. |
| `updatedAt` | `string` | Yes (auto) | `new Date().toISOString()` | ISO 8601 UTC timestamp updated on every `PUT` or `PATCH`. |

---

## Allowed Enum Values

### Priority (`priority`)
- `"low"`: Non-urgent, low-impact tasks.
- `"medium"`: Standard priority tasks (default).
- `"high"`: Urgent or critical tasks (counted in the `highPriority` dashboard metric).

### Status (`status`)
- `"pending"`: Task is active / not yet completed (default).
- `"completed"`: Task has been finished.

---

## Example Record

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "Prepare sprint demo",
  "description": "Verify all endpoints and UI responsiveness before review.",
  "priority": "high",
  "status": "pending",
  "dueDate": "2026-12-20",
  "createdAt": "2026-12-14T06:00:00.000Z",
  "updatedAt": "2026-12-14T06:00:00.000Z"
}
```

---

## Persistence Rules
1. If `data/tasks.json` does not exist at startup or before a read/write operation, the data layer initializes it as an empty array `[]`.
2. Writes serialize formatted JSON (`JSON.stringify(tasks, null, 2)`) to a temporary file and rename it to `tasks.json` (atomic replacement) to avoid partial writes or file corruption.
3. Invalid payloads never reach `data/tasks.json` because validation executes strictly before persistence.
