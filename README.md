# TaskFlow — Task Management Web Application

**Internship Project:** Task 14 – Spec-Driven Development (Level 2 – 25 Points)  
**Local Application URL:** [http://localhost:3000](http://localhost:3000)

---

## Project Overview
**TaskFlow** is a full-stack Task Management Web Application built using a **Spec-Driven Development (SDD)** workflow. Before writing any application code, the full software specification, user stories, acceptance criteria, data model, and REST API contract were authored in [`docs/SPECIFICATION.md`](./docs/SPECIFICATION.md). The backend, frontend dashboard, JSON persistence layer, and automated test suite were then generated from the specification, audited for discrepancies, corrected, and verified.

### Problem Statement
Individuals and small teams frequently struggle to organize daily tasks, track priorities, and monitor completion progress without heavy enterprise tools. A lightweight, self-contained dashboard with persistent storage, search, filtering, and live statistics solves this cleanly.

---

## Features
- **Create Tasks:** Add tasks with a required title (`1–120` chars), optional description, priority (`low`, `medium`, `high`), and optional due date (`YYYY-MM-DD`).
- **Live Dashboard Statistics:** Real-time cards displaying **Total**, **Pending**, **Completed**, and **High-Priority** task counts.
- **Edit & Delete Tasks:** Pre-populated Edit modal and safe Delete confirmation modal.
- **One-Click Status Toggle:** Mark tasks as completed or reopen them back to pending via `PATCH /api/tasks/:id/status`.
- **Search & Multi-Filter Toolbar:** Case-insensitive search across titles and descriptions combined with Priority and Status dropdown filters.
- **JSON File Persistence:** Atomic file writes to `data/tasks.json` ensure data persists across server restarts.
- **Validation & Notifications:** Inline client-side form validation, server-side schema validation, and toast notifications for success and error feedback.
- **Responsive Design:** Adapts cleanly across desktop, tablet, and mobile screens.

---

## Technologies Used
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+ Fetch API)
- **Backend:** Node.js, Express.js (`^5.1.0`)
- **Data Storage:** JSON file-based persistence (`data/tasks.json`)
- **Testing:** Node.js built-in test runner (`node:test`) & `node:assert/strict`

---

## Project Folder Structure

```text
Task 14/
├── docs/
│   ├── SPECIFICATION.md        # Complete software specification (written first)
│   ├── DATA_MODEL.md           # Task entity schema & persistence rules
│   ├── API_DOCUMENTATION.md    # Detailed REST API endpoint reference
│   └── MISMATCH_REPORT.md      # Spec vs Implementation audit & fixes
├── public/
│   ├── index.html              # Responsive dashboard UI & modals
│   ├── style.css               # Modern styling & responsive layout
│   └── script.js               # Client-side state, validation & API integration
├── data/
│   └── tasks.json              # Persistent JSON task store
├── tests/
│   └── api.test.js             # 10 automated API & persistence tests
├── server.js                   # Express server, validation & JSON storage engine
├── package.json                # Dependencies and npm scripts
├── .gitignore                  # Excludes node_modules, logs, env & temp files
└── README.md                   # Project documentation
```

---

## User Stories
- **Adding Tasks:** As a user, I want to create a task with a title, optional description, priority, and due date so that I can organize my work effectively.
- **Viewing Tasks:** As a user, I want to view all my tasks in an organized list with clear priority and status indicators so that I can quickly see what needs to be done.
- **Editing Tasks:** As a user, I want to update an existing task's details so that my task list stays accurate when plans change.
- **Deleting Tasks:** As a user, I want to delete tasks I no longer need so that my workspace stays clutter-free.
- **Completing Tasks:** As a user, I want to mark a task as completed or reopen it with one click so that I can track progress effortlessly.
- **Searching Tasks:** As a user, I want to search tasks by keyword in their title or description so that I can find specific tasks quickly.
- **Filtering Tasks:** As a user, I want to filter tasks by priority and status so that I can focus on urgent or pending work.
- **Viewing Statistics:** As a user, I want to see live task summary statistics so that I can understand my workload at a glance.

---

## Data Model Summary
Each task stored in `data/tasks.json` has the following structure:

| Field | Type | Required | Default | Rules / Allowed Values |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Auto | UUID v4 | Server-generated, immutable |
| `title` | `string` | Yes | — | Trimmed `1–120` characters |
| `description` | `string` | No | `""` | Trimmed `0–1000` characters |
| `priority` | `string` | No | `"medium"` | `"low"`, `"medium"`, `"high"` |
| `status` | `string` | No | `"pending"` | `"pending"`, `"completed"` |
| `dueDate` | `string \| null` | No | `null` | `null` or valid `YYYY-MM-DD` date |
| `createdAt` | `string` | Auto | ISO UTC | Server-generated, immutable |
| `updatedAt` | `string` | Auto | ISO UTC | Updated on every modification |

See [`docs/DATA_MODEL.md`](./docs/DATA_MODEL.md) for full details.

---

## REST API Endpoints

| Method | Endpoint | Description | Success Code |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks` | List all tasks (supports `search`, `priority`, `status` query params) | `200 OK` |
| `GET` | `/api/tasks/:id` | Retrieve a single task by ID | `200 OK` |
| `POST` | `/api/tasks` | Create a new task | `201 Created` |
| `PUT` | `/api/tasks/:id` | Update an existing task | `200 OK` |
| `PATCH` | `/api/tasks/:id/status` | Mark a task as `pending` or `completed` | `200 OK` |
| `DELETE` | `/api/tasks/:id` | Delete a task | `200 OK` |
| `GET` | `/api/stats` | Retrieve live counts (`total`, `pending`, `completed`, `highPriority`) | `200 OK` |

See [`docs/API_DOCUMENTATION.md`](./docs/API_DOCUMENTATION.md) for request/response examples.

---

## Prerequisites
- **Node.js:** v18+ recommended (tested on Node.js `v26.13.0`)
- **npm:** Included with Node.js (tested on npm `11.20.0`)

---

## Installation & Setup

1. Open a terminal inside the `Task 14` project folder.
2. Install dependencies:
   ```bash
   npm install
   ```

---

## How to Run the Application

Start the Express server:
```bash
npm start
```

The application runs locally at:
**`http://localhost:3000`**

Open `http://localhost:3000` in your browser to use the TaskFlow dashboard.

---

## How to Test the Application

Run the automated test suite using Node.js's built-in test runner:
```bash
npm test
```

The suite (`tests/api.test.js`) validates all 10 required scenarios:
1. Retrieve all tasks (including search & filters and newest-first ordering)
2. Retrieve a task by ID
3. Create a valid task (and verify default values)
4. Reject an empty or whitespace-only task title
5. Update an existing task
6. Mark a task as completed (and reject invalid statuses)
7. Delete a task
8. Handle a nonexistent task (`404` across `GET`, `PUT`, `PATCH`, `DELETE`)
9. Validate incorrect priority, invalid calendar dates, and malformed query parameters
10. Validate API response status codes, `/api/stats`, malformed JSON (`400`), unknown routes (`404`), and persistence across server restarts

---

## Documentation Links
- [Software Specification (`docs/SPECIFICATION.md`)](./docs/SPECIFICATION.md)
- [Data Model Documentation (`docs/DATA_MODEL.md`)](./docs/DATA_MODEL.md)
- [REST API Documentation (`docs/API_DOCUMENTATION.md`)](./docs/API_DOCUMENTATION.md)
- [Specification vs Implementation Mismatch Report (`docs/MISMATCH_REPORT.md`)](./docs/MISMATCH_REPORT.md)

---

## Screenshots
To capture screenshots for internship submission:
1. Run `npm start` and open `http://localhost:3000` in a desktop browser.
2. Capture screenshots of:
   - **Dashboard Overview** (stat cards, create task form, and task list)
   - **Search & Filter in Action** (filtering by priority/status or search keyword)
   - **Edit Task Modal** and **Completed Task State**
   - **Mobile Responsive View** (using browser DevTools device toolbar)

*(Add captured PNGs to a `docs/screenshots/` folder and embed them here, e.g., `![Dashboard Overview](./docs/screenshots/dashboard.png)`.)*

---

## Challenges Faced
- **Preventing Concurrent JSON Write Races:** Rapid consecutive API mutations to a flat JSON file can overwrite each other if reads and writes overlap. Implementing a serialized mutation queue with temporary-file atomic renaming solved this cleanly.
- **Deterministic Ordering Within the Same Millisecond:** Automated tests creating tasks milliseconds apart surfaced same-millisecond timestamp ties in `GET /api/tasks`. Adding an index-based tie-breaker guaranteed consistent newest-first ordering.
- **Strict Calendar Date Validation:** Regex alone accepts invalid dates like `2026-02-30`. Parsing into UTC date components and verifying year/month/day round-tripping ensured only real calendar dates pass validation.

---

## What I Learned
- How **Spec-Driven Development (SDD)** eliminates ambiguity before coding by locking down data schemas, HTTP status codes, and acceptance criteria upfront.
- How to audit an implementation objectively against a written specification and document real mismatches without guesswork.
- How to test Express REST APIs cleanly with Node.js's native `node:test` runner and isolated temporary storage files.

---

## AI-Assisted Development Disclosure
AI assistance was used transparently during this project for:
- **Specification preparation:** Drafting structured user stories, acceptance criteria, data model rules, and API contracts.
- **Code generation:** Scaffolding the Express backend, JSON persistence helper, responsive frontend UI, and client-side JavaScript.
- **Debugging:** Identifying and fixing same-millisecond sorting ties, repeated query parameter handling, and avoiding disk writes on failed mutations.
- **Test case development:** Writing automated integration tests using `node:test`.
- **Documentation:** Structuring technical documentation and the mismatch report.

All AI-generated code and documentation were **reviewed, executed, tested against the specification, and corrected** before finalizing the deliverable.
