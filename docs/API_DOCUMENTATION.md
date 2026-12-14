# REST API Documentation

**Base URL:** `http://localhost:3000/api`  
**Content-Type:** `application/json`

---

## Response Format

All API endpoints return JSON matching one of two standard envelopes:

**Success:**
```json
{
  "success": true,
  "message": "Action completed successfully",
  "data": {}
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": ["Title is required and cannot be empty"]
  }
}
```

---

## Endpoints Summary

| Method | Endpoint | Purpose | Success Code |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks` | Retrieve all tasks (supports search & filters) | `200` |
| `GET` | `/api/tasks/:id` | Retrieve a single task by ID | `200` |
| `POST` | `/api/tasks` | Create a new task | `201` |
| `PUT` | `/api/tasks/:id` | Update an existing task | `200` |
| `PATCH` | `/api/tasks/:id/status` | Update task completion status | `200` |
| `DELETE` | `/api/tasks/:id` | Delete a task by ID | `200` |
| `GET` | `/api/stats` | Retrieve aggregated task statistics | `200` |

---

## Endpoint Details

### 1. List Tasks — `GET /api/tasks`
Retrieves all tasks sorted by `createdAt` descending (newest first).

**Query Parameters:**
- `search` (optional): Case-insensitive substring matched against `title` and `description`.
- `priority` (optional): `all`, `low`, `medium`, or `high`.
- `status` (optional): `all`, `pending`, or `completed`.

**Example Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Tasks retrieved successfully",
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "title": "Review project specification",
      "description": "Verify all API endpoints against docs",
      "priority": "high",
      "status": "pending",
      "dueDate": "2026-12-20",
      "createdAt": "2026-12-14T06:00:00.000Z",
      "updatedAt": "2026-12-14T06:00:00.000Z"
    }
  ]
}
```

**Error Responses:**
- `400 Bad Request`: Invalid `priority` or `status` query parameter.

---

### 2. Get Task by ID — `GET /api/tasks/:id`
Retrieves a single task matching `:id`.

**Example Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Task retrieved successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "Review project specification",
    "description": "Verify all API endpoints against docs",
    "priority": "high",
    "status": "pending",
    "dueDate": "2026-12-20",
    "createdAt": "2026-12-14T06:00:00.000Z",
    "updatedAt": "2026-12-14T06:00:00.000Z"
  }
}
```

**Error Responses:**
- `404 Not Found`: Task with the given ID does not exist (`TASK_NOT_FOUND`).

---

### 3. Create Task — `POST /api/tasks`
Creates a new task and persists it to `data/tasks.json`.

**Request Body:**
```json
{
  "title": "Implement REST endpoints",
  "description": "Build Express routes with full validation",
  "priority": "high",
  "status": "pending",
  "dueDate": "2026-12-22"
}
```
*(Only `title` is required; `description` defaults to `""`, `priority` to `"medium"`, `status` to `"pending"`, `dueDate` to `null`.)*

**Example Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Task created successfully",
  "data": {
    "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "title": "Implement REST endpoints",
    "description": "Build Express routes with full validation",
    "priority": "high",
    "status": "pending",
    "dueDate": "2026-12-22",
    "createdAt": "2026-12-14T06:05:00.000Z",
    "updatedAt": "2026-12-14T06:05:00.000Z"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Empty/invalid `title`, invalid `priority`, invalid `status`, invalid `dueDate`, or malformed JSON.

---

### 4. Update Task — `PUT /api/tasks/:id`
Updates an existing task's details and refreshes `updatedAt`.

**Request Body:**
```json
{
  "title": "Implement and test REST endpoints",
  "description": "All routes verified with node:test",
  "priority": "medium",
  "status": "completed",
  "dueDate": "2026-12-23"
}
```

**Example Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Task updated successfully",
  "data": {
    "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "title": "Implement and test REST endpoints",
    "description": "All routes verified with node:test",
    "priority": "medium",
    "status": "completed",
    "dueDate": "2026-12-23",
    "createdAt": "2026-12-14T06:05:00.000Z",
    "updatedAt": "2026-12-14T06:10:00.000Z"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Validation error in request body.
- `404 Not Found`: Task not found.

---

### 5. Update Task Status — `PATCH /api/tasks/:id/status`
Updates only the `status` (`"pending"` or `"completed"`) of an existing task.

**Request Body:**
```json
{
  "status": "completed"
}
```

**Example Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Task status updated successfully",
  "data": {
    "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "title": "Implement and test REST endpoints",
    "description": "All routes verified with node:test",
    "priority": "medium",
    "status": "completed",
    "dueDate": "2026-12-23",
    "createdAt": "2026-12-14T06:05:00.000Z",
    "updatedAt": "2026-12-14T06:12:00.000Z"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Missing or invalid `status`.
- `404 Not Found`: Task not found.

---

### 6. Delete Task — `DELETE /api/tasks/:id`
Deletes an existing task from `data/tasks.json`.

**Example Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Task deleted successfully",
  "data": {
    "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "title": "Implement and test REST endpoints",
    "description": "All routes verified with node:test",
    "priority": "medium",
    "status": "completed",
    "dueDate": "2026-12-23",
    "createdAt": "2026-12-14T06:05:00.000Z",
    "updatedAt": "2026-12-14T06:12:00.000Z"
  }
}
```

**Error Responses:**
- `404 Not Found`: Task not found.

---

### 7. Task Statistics — `GET /api/stats`
Returns live aggregate counts across all tasks.

**Example Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Task statistics retrieved successfully",
  "data": {
    "total": 5,
    "pending": 3,
    "completed": 2,
    "highPriority": 2
  }
}
```
