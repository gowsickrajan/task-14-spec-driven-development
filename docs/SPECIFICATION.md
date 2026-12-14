# Task Management Web Application — Software Specification

**Document Version:** 1.0.0  
**Project:** Task 14 – Spec-Driven Development  
**Application Name:** TaskFlow — Task Management Web Application  
**Architecture:** Client-Server REST Architecture (HTML/CSS/JS + Node.js/Express + JSON Persistence)

---

## A. Project Overview

### 1. Problem Statement
Individuals and small teams often struggle to track daily tasks, prioritize urgent work, and monitor overall progress without relying on bloated project management suites or fragmented sticky notes. Without a centralized, lightweight tool that supports structured priorities, due dates, search, filtering, and persistent storage, important tasks are easily overlooked and completion progress remains invisible.

### 2. Project Objectives
- Design and build a reliable, beginner-friendly, and maintainable **Task Management Web Application** following a strict **Spec-Driven Development (SDD)** workflow.
- Provide a clean RESTful API backed by durable JSON file-based persistence so task data survives server restarts.
- Deliver a modern, responsive web dashboard enabling users to create, view, update, complete, delete, search, and filter tasks while viewing live task statistics.
- Validate all API endpoints and business rules with automated tests using Node.js's built-in test runner (`node:test`).
- Audit the final implementation against this specification and document any discrepancies and resolutions in `docs/MISMATCH_REPORT.md`.

### 3. Scope of the Application
**In Scope:**
- Single-workspace task management via a browser-based dashboard (`http://localhost:3000`).
- Full CRUD operations on tasks (`title`, `description`, `priority`, `status`, `dueDate`).
- One-click task status toggling (`pending` ↔ `completed`).
- Real-time keyword search across task titles and descriptions.
- Filtering by `priority` (`all`, `low`, `medium`, `high`) and `status` (`all`, `pending`, `completed`).
- Live summary statistics (`total`, `pending`, `completed`, `highPriority`).
- Input validation, structured error handling, and user notifications (toast messages + inline form validation).
- Local JSON file storage (`data/tasks.json`) with atomic/safe read-write behavior.

**Out of Scope:**
- Multi-user authentication, accounts, or role-based access control.
- External database servers (SQL/NoSQL).
- Email/push reminders or third-party calendar integrations.

### 4. Expected Outcome
A fully functional, tested, and documented Task Management Web Application whose frontend, backend API, validation rules, error handling, and JSON storage strictly conform to this specification.

---

## B. User Stories

1. **Adding Tasks:**  
   As a user, I want to create a task with a title, optional description, priority, and due date so that I can organize my work effectively.

2. **Viewing Tasks:**  
   As a user, I want to view all my tasks in an organized list with clear priority and status indicators so that I can quickly see what needs to be done.

3. **Editing Tasks:**  
   As a user, I want to update an existing task's title, description, priority, status, or due date so that my task list stays accurate when plans change.

4. **Deleting Tasks:**  
   As a user, I want to delete tasks I no longer need so that my workspace stays clutter-free.

5. **Completing Tasks:**  
   As a user, I want to mark a task as completed (or reopen it back to pending) with a single click so that I can track my progress effortlessly.

6. **Searching Tasks:**  
   As a user, I want to search tasks by keyword in their title or description so that I can find specific tasks quickly.

7. **Filtering Tasks:**  
   As a user, I want to filter tasks by priority and completion status so that I can focus on high-priority or pending work.

8. **Viewing Task Statistics:**  
   As a user, I want to see live summary statistics (total, pending, completed, and high-priority tasks) so that I can understand my workload at a glance.

---

## C. Acceptance Criteria

### Story 1: Adding Tasks
- **AC-1.1:** Given a valid payload with a non-empty `title` (1–120 chars after trimming), `POST /api/tasks` creates a new task, persists it to `data/tasks.json`, and returns HTTP `201` with the created task object.
- **AC-1.2:** If `priority` is omitted, it defaults to `"medium"`; if `status` is omitted, it defaults to `"pending"`; if `description` is omitted, it defaults to `""`; if `dueDate` is omitted or empty string, it defaults to `null`.
- **AC-1.3:** Submitting an empty or whitespace-only `title` is rejected on both the frontend form (inline validation message) and backend (`400 Bad Request`).
- **AC-1.4:** Submitting a task clears the creation form, updates the task list and statistics immediately, and displays a success notification.

### Story 2: Viewing Tasks
- **AC-2.1:** `GET /api/tasks` returns HTTP `200` with an array of all stored tasks sorted by `createdAt` descending (newest first).
- **AC-2.2:** Each task card displays its `title`, `description` (if present), `priority` badge, `status` badge, `dueDate` (if set), and action controls (complete/reopen, edit, delete).
- **AC-2.3:** When no tasks exist (or no tasks match active filters), the UI displays a clear, helpful empty-state message.
- **AC-2.4:** Reloading the page or restarting the server preserves and displays all persisted tasks.

### Story 3: Editing Tasks
- **AC-3.1:** Clicking "Edit" on a task opens an edit modal/form pre-populated with that task's current `title`, `description`, `priority`, `status`, and `dueDate`.
- **AC-3.2:** Submitting valid changes sends `PUT /api/tasks/:id`, updates `updatedAt`, persists to `data/tasks.json`, returns HTTP `200`, and refreshes the task list and statistics.
- **AC-3.3:** Attempting to edit a task with an empty `title`, invalid `priority`, invalid `status`, or invalid `dueDate` returns HTTP `400` and preserves existing data unchanged.
- **AC-3.4:** Updating a nonexistent task ID returns HTTP `404`.

### Story 4: Deleting Tasks
- **AC-4.1:** Clicking "Delete" on a task removes it via `DELETE /api/tasks/:id` after user confirmation, persists the removal to `data/tasks.json`, returns HTTP `200`, and updates the list and statistics.
- **AC-4.2:** Deleting a nonexistent task ID returns HTTP `404`.

### Story 5: Completing Tasks
- **AC-5.1:** Clicking the complete/reopen control sends `PATCH /api/tasks/:id/status` with `{ "status": "completed" }` or `{ "status": "pending" }`.
- **AC-5.2:** The backend updates `status` and `updatedAt`, persists to `data/tasks.json`, returns HTTP `200`, and the UI visually distinguishes completed tasks (e.g., strikethrough title and completed badge) and updates stats.
- **AC-5.3:** Sending an invalid status value returns HTTP `400`; targeting a nonexistent task returns HTTP `404`.

### Story 6: Searching Tasks
- **AC-6.1:** Typing into the search input filters displayed tasks case-insensitively where `title` or `description` contains the search text.
- **AC-6.2:** `GET /api/tasks?search=<term>` filters tasks server-side using the same case-insensitive substring match on `title` and `description`.

### Story 7: Filtering Tasks
- **AC-7.1:** Selecting a priority filter (`low`, `medium`, `high`, or `all`) displays only tasks matching that priority (or all if `all`).
- **AC-7.2:** Selecting a status filter (`pending`, `completed`, or `all`) displays only tasks matching that status (or all if `all`).
- **AC-7.3:** Search query, priority filter, and status filter combine using logical AND (`GET /api/tasks?search=...&priority=...&status=...`).
- **AC-7.4:** Invalid `priority` or `status` query parameter values return HTTP `400`.

### Story 8: Viewing Task Statistics
- **AC-8.1:** `GET /api/stats` returns HTTP `200` with `{ total, pending, completed, highPriority }`.
- **AC-8.2:** `total` equals total number of tasks; `pending` equals tasks with `status === "pending"`; `completed` equals tasks with `status === "completed"`; `highPriority` equals tasks with `priority === "high"`.
- **AC-8.3:** Dashboard statistics cards update automatically whenever tasks are created, edited, completed/reopened, or deleted.

---

## D. Data Model

### Task Entity Schema

| Field | Data Type | Required | Default | Validation Rules & Allowed Values |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Yes (auto) | UUID v4 | Server-generated UUID v4 string; immutable after creation. |
| `title` | `string` | Yes | — | Must be a string; trimmed length must be between `1` and `120` characters. |
| `description` | `string` | No | `""` | Must be a string; trimmed length `0` to `1000` characters. |
| `priority` | `string` | No | `"medium"` | Allowed values: `"low"`, `"medium"`, `"high"` (exact lowercase). |
| `status` | `string` | No | `"pending"` | Allowed values: `"pending"`, `"completed"` (exact lowercase). |
| `dueDate` | `string \| null` | No | `null` | `null`, `""` (normalized to `null`), or valid calendar date in `YYYY-MM-DD` format. |
| `createdAt` | `string` | Yes (auto) | ISO UTC | Server-generated ISO 8601 timestamp (e.g. `2026-12-14T06:00:00.000Z`); immutable. |
| `updatedAt` | `string` | Yes (auto) | ISO UTC | Server-generated ISO 8601 timestamp; refreshed on every update/status change. |

### JSON Storage Format (`data/tasks.json`)
`data/tasks.json` stores a JSON array of Task objects:
```json
[
  {
    "id": "b8c4e8a4-6f2d-4c5c-9c12-41e4d0a9e123",
    "title": "Finalize API specification",
    "description": "Review all endpoint schemas and status codes.",
    "priority": "high",
    "status": "pending",
    "dueDate": "2026-12-20",
    "createdAt": "2026-12-14T06:00:00.000Z",
    "updatedAt": "2026-12-14T06:00:00.000Z"
  }
]
```

---

## E. API Specification

### Standard Response Envelope

**Success Response:**
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {}
}
```

**Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Clear explanation of what went wrong",
    "details": ["Optional field-level validation messages"]
  }
}
```

---

### 1. `GET /api/tasks`
- **HTTP Method & URL:** `GET /api/tasks`
- **Query Parameters (Optional):**
  - `search` (`string`): Case-insensitive substring matched against `title` and `description`.
  - `priority` (`string`): Filter by `"low"`, `"medium"`, or `"high"` (or `"all"` / omitted).
  - `status` (`string`): Filter by `"pending"` or `"completed"` (or `"all"` / omitted).
- **Request Body:** None.
- **Validation Rules:**
  - If `priority` is provided and not one of `all`, `low`, `medium`, `high` → `400 Bad Request`.
  - If `status` is provided and not one of `all`, `pending`, `completed` → `400 Bad Request`.
- **Success Status Code:** `200 OK`
- **Response Format:**
  ```json
  {
    "success": true,
    "message": "Tasks retrieved successfully",
    "data": [ /* Array of Task objects sorted by createdAt desc */ ]
  }
  ```
- **Error Status Codes:** `400 Bad Request`, `500 Internal Server Error`.

---

### 2. `GET /api/tasks/:id`
- **HTTP Method & URL:** `GET /api/tasks/:id`
- **Path Parameters:** `id` (Task ID string).
- **Request Body:** None.
- **Validation Rules:** Task with matching `id` must exist in storage.
- **Success Status Code:** `200 OK`
- **Response Format:**
  ```json
  {
    "success": true,
    "message": "Task retrieved successfully",
    "data": { /* Task object */ }
  }
  ```
- **Error Status Codes:** `404 Not Found`, `500 Internal Server Error`.

---

### 3. `POST /api/tasks`
- **HTTP Method & URL:** `POST /api/tasks`
- **Request Body:**
  ```json
  {
    "title": "Write unit tests",
    "description": "Cover all 10 required API test scenarios",
    "priority": "high",
    "status": "pending",
    "dueDate": "2026-12-20"
  }
  ```
- **Validation Rules:**
  - Request body must be a JSON object.
  - `title` is required, must be a string, trimmed length `1..120`.
  - `description` (if provided) must be a string, trimmed length `0..1000`.
  - `priority` (if provided) must be `"low"`, `"medium"`, or `"high"`. Defaults to `"medium"`.
  - `status` (if provided) must be `"pending"` or `"completed"`. Defaults to `"pending"`.
  - `dueDate` (if provided and non-null/non-empty) must be a valid `YYYY-MM-DD` calendar date. Defaults to `null`.
- **Success Status Code:** `201 Created`
- **Response Format:**
  ```json
  {
    "success": true,
    "message": "Task created successfully",
    "data": { /* Created Task object */ }
  }
  ```
- **Error Status Codes:** `400 Bad Request`, `500 Internal Server Error`.

---

### 4. `PUT /api/tasks/:id`
- **HTTP Method & URL:** `PUT /api/tasks/:id`
- **Path Parameters:** `id` (Task ID string).
- **Request Body:**
  ```json
  {
    "title": "Updated task title",
    "description": "Updated description",
    "priority": "low",
    "status": "completed",
    "dueDate": "2026-12-25"
  }
  ```
- **Validation Rules:**
  - Task with `id` must exist (`404` otherwise).
  - Request body must be a JSON object.
  - `title` is required, must be a string, trimmed length `1..120`.
  - `description` (if provided) must be a string, trimmed length `0..1000` (if omitted on PUT, retains `""` or existing? Spec: `PUT` replaces editable fields; `description` defaults to `""` if omitted, `priority` defaults to existing or must be valid if provided, `status` defaults to existing or must be valid if provided, `dueDate` defaults to `null` if omitted or `""`). Let's specify clearly: `title` is required; optional fields (`description`, `priority`, `status`, `dueDate`) if provided are validated strictly, and if omitted retain their defaults (`""`, existing or `"medium"`? Wait: for `PUT`, let's specify that `description` defaults to `""` if omitted, `dueDate` defaults to `null` if omitted, `priority` defaults to existing task's priority if omitted, and `status` defaults to existing task's status if omitted — so partial/full edit forms work predictably while enforcing `title`!).
- **Success Status Code:** `200 OK`
- **Response Format:**
  ```json
  {
    "success": true,
    "message": "Task updated successfully",
    "data": { /* Updated Task object */ }
  }
  ```
- **Error Status Codes:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

### 5. `PATCH /api/tasks/:id/status`
- **HTTP Method & URL:** `PATCH /api/tasks/:id/status`
- **Path Parameters:** `id` (Task ID string).
- **Request Body:**
  ```json
  {
    "status": "completed"
  }
  ```
- **Validation Rules:**
  - Task with `id` must exist (`404` otherwise).
  - Request body must be a JSON object containing `status`.
  - `status` is required and must be `"pending"` or `"completed"`.
- **Success Status Code:** `200 OK`
- **Response Format:**
  ```json
  {
    "success": true,
    "message": "Task status updated successfully",
    "data": { /* Updated Task object */ }
  }
  ```
- **Error Status Codes:** `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

### 6. `DELETE /api/tasks/:id`
- **HTTP Method & URL:** `DELETE /api/tasks/:id`
- **Path Parameters:** `id` (Task ID string).
- **Request Body:** None.
- **Validation Rules:** Task with `id` must exist (`404` otherwise).
- **Success Status Code:** `200 OK`
- **Response Format:**
  ```json
  {
    "success": true,
    "message": "Task deleted successfully",
    "data": { /* Deleted Task object */ }
  }
  ```
- **Error Status Codes:** `404 Not Found`, `500 Internal Server Error`.

---

### 7. `GET /api/stats`
- **HTTP Method & URL:** `GET /api/stats`
- **Request Body:** None.
- **Validation Rules:** None.
- **Success Status Code:** `200 OK`
- **Response Format:**
  ```json
  {
    "success": true,
    "message": "Task statistics retrieved successfully",
    "data": {
      "total": 4,
      "pending": 2,
      "completed": 2,
      "highPriority": 1
    }
  }
  ```
- **Error Status Codes:** `500 Internal Server Error`.

---

## F. Error Handling

| Scenario | HTTP Status | Error Code | Behavior |
| :--- | :--- | :--- | :--- |
| **Missing task** | `404 Not Found` | `TASK_NOT_FOUND` | Returned when `:id` does not match any stored task in `GET`, `PUT`, `PATCH`, or `DELETE`. |
| **Empty title** | `400 Bad Request` | `VALIDATION_ERROR` | Returned when `title` is missing, non-string, whitespace-only, or exceeds 120 characters. |
| **Invalid priority** | `400 Bad Request` | `VALIDATION_ERROR` | Returned when `priority` (in body or query param) is not `"low"`, `"medium"`, or `"high"`. |
| **Invalid task status** | `400 Bad Request` | `VALIDATION_ERROR` | Returned when `status` (in body or query param) is not `"pending"` or `"completed"`. |
| **Invalid request data** | `400 Bad Request` | `INVALID_REQUEST` / `VALIDATION_ERROR` | Returned for malformed JSON syntax, non-object request body, invalid `dueDate` format/calendar date, or `description` > 1000 chars. |
| **Unknown API route** | `404 Not Found` | `ROUTE_NOT_FOUND` | Returned for unmatched `/api/*` endpoints in consistent JSON format instead of HTML. |
| **Server errors** | `500 Internal Server Error` | `INTERNAL_SERVER_ERROR` | Catches unexpected filesystem or runtime failures, logs internally, and returns a safe JSON error without exposing stack traces. |
