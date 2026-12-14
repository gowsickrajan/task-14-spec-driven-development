const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server');

describe('Task Management REST API', () => {
  let tempDir;
  let dataFilePath;
  let server;
  let baseUrl;

  async function startServerInstance() {
    const app = createApp({ dataFilePath });
    const srv = http.createServer(app);
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const { port } = srv.address();
    return { srv, url: `http://127.0.0.1:${port}` };
  }

  async function requestJson(endpoint, options = {}) {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });
    const body = await res.json();
    return { status: res.status, body };
  }

  before(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'task14-api-test-'));
    dataFilePath = path.join(tempDir, 'tasks.json');
    const started = await startServerInstance();
    server = started.srv;
    baseUrl = started.url;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  beforeEach(async () => {
    await fs.writeFile(dataFilePath, '[]\n', 'utf8');
  });

  it('1. Retrieve all tasks (GET /api/tasks)', async () => {
    await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'First task', priority: 'low' })
    });
    await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Second task', priority: 'high', description: 'Urgent item' })
    });

    const { status, body } = await requestJson('/api/tasks');
    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.equal(Array.isArray(body.data), true);
    assert.equal(body.data.length, 2);
    assert.equal(body.data[0].title, 'Second task');
    assert.equal(body.data[1].title, 'First task');

    // Verify search and filters work together
    const filtered = await requestJson('/api/tasks?search=urgent&priority=high&status=pending');
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.data.length, 1);
    assert.equal(filtered.body.data[0].title, 'Second task');
  });

  it('2. Retrieve a task by ID (GET /api/tasks/:id)', async () => {
    const created = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Inspect single task',
        description: 'Verify GET by ID',
        priority: 'medium',
        dueDate: '2026-12-31'
      })
    });
    const taskId = created.body.data.id;

    const { status, body } = await requestJson(`/api/tasks/${taskId}`);
    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.id, taskId);
    assert.equal(body.data.title, 'Inspect single task');
    assert.equal(body.data.dueDate, '2026-12-31');
  });

  it('3. Create a valid task (POST /api/tasks)', async () => {
    const { status, body } = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: '  Build spec-driven API  ',
        description: 'Implement all routes from docs/SPECIFICATION.md',
        priority: 'high',
        dueDate: '2026-12-20'
      })
    });

    assert.equal(status, 201);
    assert.equal(body.success, true);
    assert.ok(body.data.id);
    assert.equal(body.data.title, 'Build spec-driven API');
    assert.equal(body.data.priority, 'high');
    assert.equal(body.data.status, 'pending');
    assert.equal(body.data.dueDate, '2026-12-20');
    assert.ok(body.data.createdAt);
    assert.ok(body.data.updatedAt);

    // Verify default values when optional fields are omitted
    const minimal = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Minimal task' })
    });
    assert.equal(minimal.status, 201);
    assert.equal(minimal.body.data.description, '');
    assert.equal(minimal.body.data.priority, 'medium');
    assert.equal(minimal.body.data.status, 'pending');
    assert.equal(minimal.body.data.dueDate, null);
  });

  it('4. Reject an empty task title (POST /api/tasks)', async () => {
    const emptyRes = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: '' })
    });
    assert.equal(emptyRes.status, 400);
    assert.equal(emptyRes.body.success, false);
    assert.equal(emptyRes.body.error.code, 'VALIDATION_ERROR');

    const whitespaceRes = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: '    ' })
    });
    assert.equal(whitespaceRes.status, 400);
    assert.equal(whitespaceRes.body.success, false);
  });

  it('5. Update an existing task (PUT /api/tasks/:id)', async () => {
    const created = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Initial title',
        description: 'Initial description',
        priority: 'low'
      })
    });
    const taskId = created.body.data.id;

    const { status, body } = await requestJson(`/api/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({
        title: 'Updated title',
        description: 'Updated description',
        priority: 'high',
        status: 'completed',
        dueDate: '2026-12-28'
      })
    });

    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.id, taskId);
    assert.equal(body.data.title, 'Updated title');
    assert.equal(body.data.description, 'Updated description');
    assert.equal(body.data.priority, 'high');
    assert.equal(body.data.status, 'completed');
    assert.equal(body.data.dueDate, '2026-12-28');
    assert.equal(body.data.createdAt, created.body.data.createdAt);
  });

  it('6. Mark a task as completed (PATCH /api/tasks/:id/status)', async () => {
    const created = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Complete me' })
    });
    const taskId = created.body.data.id;

    const completedRes = await requestJson(`/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'completed' })
    });
    assert.equal(completedRes.status, 200);
    assert.equal(completedRes.body.success, true);
    assert.equal(completedRes.body.data.status, 'completed');

    // Also test invalid status rejection
    const invalidRes = await requestJson(`/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'archived' })
    });
    assert.equal(invalidRes.status, 400);
    assert.equal(invalidRes.body.success, false);
  });

  it('7. Delete a task (DELETE /api/tasks/:id)', async () => {
    const created = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Delete me' })
    });
    const taskId = created.body.data.id;

    const delRes = await requestJson(`/api/tasks/${taskId}`, {
      method: 'DELETE'
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.success, true);
    assert.equal(delRes.body.data.id, taskId);

    const getRes = await requestJson(`/api/tasks/${taskId}`);
    assert.equal(getRes.status, 404);
  });

  it('8. Handle a nonexistent task (404 across GET, PUT, PATCH, DELETE)', async () => {
    const fakeId = '00000000-0000-4000-8000-000000000000';

    const getRes = await requestJson(`/api/tasks/${fakeId}`);
    assert.equal(getRes.status, 404);
    assert.equal(getRes.body.error.code, 'TASK_NOT_FOUND');

    const putRes = await requestJson(`/api/tasks/${fakeId}`, {
      method: 'PUT',
      body: JSON.stringify({ title: 'Valid title' })
    });
    assert.equal(putRes.status, 404);
    assert.equal(putRes.body.error.code, 'TASK_NOT_FOUND');

    const patchRes = await requestJson(`/api/tasks/${fakeId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'completed' })
    });
    assert.equal(patchRes.status, 404);
    assert.equal(patchRes.body.error.code, 'TASK_NOT_FOUND');

    const deleteRes = await requestJson(`/api/tasks/${fakeId}`, {
      method: 'DELETE'
    });
    assert.equal(deleteRes.status, 404);
    assert.equal(deleteRes.body.error.code, 'TASK_NOT_FOUND');
  });

  it('9. Validate incorrect priority and invalid dueDate', async () => {
    const badPriorityPost = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Invalid priority task', priority: 'urgent' })
    });
    assert.equal(badPriorityPost.status, 400);
    assert.equal(badPriorityPost.body.success, false);
    assert.equal(badPriorityPost.body.error.code, 'VALIDATION_ERROR');

    const badPriorityFilter = await requestJson('/api/tasks?priority=critical');
    assert.equal(badPriorityFilter.status, 400);
    assert.equal(badPriorityFilter.body.error.code, 'VALIDATION_ERROR');

    const badDueDate = await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Bad calendar date', dueDate: '2026-02-30' })
    });
    assert.equal(badDueDate.status, 400);
    assert.equal(badDueDate.body.error.code, 'VALIDATION_ERROR');

    const repeatedSearchParam = await requestJson('/api/tasks?search=one&search=two');
    assert.equal(repeatedSearchParam.status, 400);
    assert.equal(repeatedSearchParam.body.error.code, 'VALIDATION_ERROR');
  });

  it('10. Validate API response status codes, stats endpoint, malformed JSON, and persistence across restart', async () => {
    await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'High pending', priority: 'high', status: 'pending' })
    });
    await requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Low completed', priority: 'low', status: 'completed' })
    });

    // Stats endpoint check
    const statsRes = await requestJson('/api/stats');
    assert.equal(statsRes.status, 200);
    assert.deepEqual(statsRes.body.data, {
      total: 2,
      pending: 1,
      completed: 1,
      highPriority: 1
    });

    // Malformed JSON check -> 400
    const rawMalformed = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ invalid json'
    });
    assert.equal(rawMalformed.status, 400);
    const malformedBody = await rawMalformed.json();
    assert.equal(malformedBody.success, false);
    assert.equal(malformedBody.error.code, 'INVALID_REQUEST');

    // Unknown API route -> 404 JSON
    const unknownRoute = await requestJson('/api/unknown-endpoint');
    assert.equal(unknownRoute.status, 404);
    assert.equal(unknownRoute.body.error.code, 'ROUTE_NOT_FOUND');

    // Verify persistence across server restart
    await new Promise((resolve) => server.close(resolve));
    const restarted = await startServerInstance();
    server = restarted.srv;
    baseUrl = restarted.url;

    const afterRestart = await requestJson('/api/tasks');
    assert.equal(afterRestart.status, 200);
    assert.equal(afterRestart.body.data.length, 2);
  });
});
