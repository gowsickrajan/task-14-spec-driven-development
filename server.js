const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const ALLOWED_PRIORITIES = ['low', 'medium', 'high'];
const ALLOWED_STATUSES = ['pending', 'completed'];
const DEFAULT_DATA_FILE = path.join(__dirname, 'data', 'tasks.json');

/**
 * Send a standardized JSON success response.
 */
function sendSuccess(res, statusCode, message, data) {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
}

/**
 * Send a standardized JSON error response.
 */
function sendError(res, statusCode, code, message, details = []) {
  const errorPayload = { code, message };
  if (details.length > 0) {
    errorPayload.details = details;
  }
  return res.status(statusCode).json({
    success: false,
    error: errorPayload
  });
}

/**
 * Validate whether a value is a real calendar date in YYYY-MM-DD format.
 */
function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validate and normalize incoming task fields for POST and PUT requests.
 */
function validateTaskPayload(body, existingTask = null) {
  const details = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      valid: false,
      code: 'INVALID_REQUEST',
      message: 'Request body must be a valid JSON object.',
      details: ['Expected a JSON object payload']
    };
  }

  // Validate title
  let normalizedTitle = '';
  if (typeof body.title !== 'string') {
    details.push('Title is required and must be a string.');
  } else {
    normalizedTitle = body.title.trim();
    if (normalizedTitle.length === 0) {
      details.push('Title cannot be empty.');
    } else if (normalizedTitle.length > 120) {
      details.push('Title must not exceed 120 characters.');
    }
  }

  // Validate description
  let normalizedDescription = '';
  if (body.description !== undefined && body.description !== null) {
    if (typeof body.description !== 'string') {
      details.push('Description must be a string.');
    } else {
      normalizedDescription = body.description.trim();
      if (normalizedDescription.length > 1000) {
        details.push('Description must not exceed 1000 characters.');
      }
    }
  }

  // Validate priority
  let normalizedPriority = existingTask ? existingTask.priority : 'medium';
  if (body.priority !== undefined) {
    if (typeof body.priority !== 'string' || !ALLOWED_PRIORITIES.includes(body.priority)) {
      details.push(`Priority must be one of: ${ALLOWED_PRIORITIES.join(', ')}.`);
    } else {
      normalizedPriority = body.priority;
    }
  }

  // Validate status
  let normalizedStatus = existingTask ? existingTask.status : 'pending';
  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !ALLOWED_STATUSES.includes(body.status)) {
      details.push(`Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`);
    } else {
      normalizedStatus = body.status;
    }
  }

  // Validate dueDate
  let normalizedDueDate = null;
  if (body.dueDate !== undefined && body.dueDate !== null && body.dueDate !== '') {
    if (!isValidDateString(body.dueDate)) {
      details.push('Due date must be a valid date in YYYY-MM-DD format.');
    } else {
      normalizedDueDate = body.dueDate;
    }
  }

  if (details.length > 0) {
    return {
      valid: false,
      code: 'VALIDATION_ERROR',
      message: details[0],
      details
    };
  }

  return {
    valid: true,
    value: {
      title: normalizedTitle,
      description: normalizedDescription,
      priority: normalizedPriority,
      status: normalizedStatus,
      dueDate: normalizedDueDate
    }
  };
}

/**
 * Create a JSON file-based persistence store with serialized atomic writes.
 */
function createTaskStore(dataFilePath = DEFAULT_DATA_FILE) {
  let writeQueue = Promise.resolve();

  async function ensureFile() {
    await fs.mkdir(path.dirname(dataFilePath), { recursive: true });
    try {
      await fs.access(dataFilePath);
    } catch {
      await fs.writeFile(dataFilePath, '[]\n', 'utf8');
    }
  }

  async function readTasks() {
    await ensureFile();
    const raw = await fs.readFile(dataFilePath, 'utf8');
    if (!raw.trim()) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error('Stored tasks data is corrupted: expected a JSON array.');
    }
    return parsed;
  }

  async function writeTasks(tasks) {
    await ensureFile();
    const tempFile = `${dataFilePath}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tempFile, `${JSON.stringify(tasks, null, 2)}\n`, 'utf8');
    await fs.rename(tempFile, dataFilePath);
  }

  function mutate(mutatorFn) {
    const operation = writeQueue.then(async () => {
      const tasks = await readTasks();
      const result = await mutatorFn(tasks);
      if (result.changed !== false) {
        await writeTasks(result.tasks);
      }
      return result.output;
    });
    writeQueue = operation.catch(() => {});
    return operation;
  }

  return { readTasks, mutate };
}

/**
 * Create and configure the Express application.
 */
function createApp(options = {}) {
  const dataFilePath = options.dataFilePath || DEFAULT_DATA_FILE;
  const store = createTaskStore(dataFilePath);
  const app = express();

  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  // GET /api/tasks - Retrieve all tasks with optional search, priority, and status filters
  app.get('/api/tasks', async (req, res, next) => {
    try {
      const { search = '', priority = 'all', status = 'all' } = req.query;
      const details = [];

      if (typeof search !== 'string') {
        details.push('Search query parameter must be a single string.');
      }
      if (typeof priority !== 'string' || (priority !== 'all' && !ALLOWED_PRIORITIES.includes(priority))) {
        details.push(`Invalid priority filter. Allowed values: all, ${ALLOWED_PRIORITIES.join(', ')}.`);
      }
      if (typeof status !== 'string' || (status !== 'all' && !ALLOWED_STATUSES.includes(status))) {
        details.push(`Invalid status filter. Allowed values: all, ${ALLOWED_STATUSES.join(', ')}.`);
      }
      if (details.length > 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', details[0], details);
      }

      const tasks = await store.readTasks();
      const normalizedSearch = search.trim().toLowerCase();

      const filtered = tasks
        .map((task, index) => ({ task, index }))
        .filter(({ task }) => {
          if (priority !== 'all' && task.priority !== priority) {
            return false;
          }
          if (status !== 'all' && task.status !== status) {
            return false;
          }
          if (normalizedSearch) {
            const titleMatch = (task.title || '').toLowerCase().includes(normalizedSearch);
            const descMatch = (task.description || '').toLowerCase().includes(normalizedSearch);
            if (!titleMatch && !descMatch) {
              return false;
            }
          }
          return true;
        })
        .sort((a, b) => {
          const timeDiff = new Date(b.task.createdAt) - new Date(a.task.createdAt);
          return timeDiff !== 0 ? timeDiff : b.index - a.index;
        })
        .map(({ task }) => task);

      return sendSuccess(res, 200, 'Tasks retrieved successfully', filtered);
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/stats - Retrieve live task statistics
  app.get('/api/stats', async (req, res, next) => {
    try {
      const tasks = await store.readTasks();
      const stats = {
        total: tasks.length,
        pending: tasks.filter((t) => t.status === 'pending').length,
        completed: tasks.filter((t) => t.status === 'completed').length,
        highPriority: tasks.filter((t) => t.priority === 'high').length
      };
      return sendSuccess(res, 200, 'Task statistics retrieved successfully', stats);
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/tasks/:id - Retrieve a single task by ID
  app.get('/api/tasks/:id', async (req, res, next) => {
    try {
      const tasks = await store.readTasks();
      const task = tasks.find((t) => t.id === req.params.id);
      if (!task) {
        return sendError(res, 404, 'TASK_NOT_FOUND', `Task with id "${req.params.id}" was not found.`);
      }
      return sendSuccess(res, 200, 'Task retrieved successfully', task);
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/tasks - Create a new task
  app.post('/api/tasks', async (req, res, next) => {
    try {
      const validation = validateTaskPayload(req.body);
      if (!validation.valid) {
        return sendError(res, 400, validation.code, validation.message, validation.details);
      }

      const now = new Date().toISOString();
      const newTask = {
        id: crypto.randomUUID(),
        ...validation.value,
        createdAt: now,
        updatedAt: now
      };

      await store.mutate((tasks) => {
        tasks.push(newTask);
        return { tasks, output: newTask };
      });

      return sendSuccess(res, 201, 'Task created successfully', newTask);
    } catch (err) {
      return next(err);
    }
  });

  // PUT /api/tasks/:id - Update an existing task
  app.put('/api/tasks/:id', async (req, res, next) => {
    try {
      let validationError = null;
      const updatedTask = await store.mutate((tasks) => {
        const index = tasks.findIndex((t) => t.id === req.params.id);
        if (index === -1) {
          return { tasks, output: null, changed: false };
        }

        const existingTask = tasks[index];
        const validation = validateTaskPayload(req.body, existingTask);
        if (!validation.valid) {
          validationError = validation;
          return { tasks, output: undefined, changed: false };
        }

        const updated = {
          ...existingTask,
          ...validation.value,
          id: existingTask.id,
          createdAt: existingTask.createdAt,
          updatedAt: new Date().toISOString()
        };
        tasks[index] = updated;
        return { tasks, output: updated, changed: true };
      });

      if (validationError) {
        return sendError(
          res,
          400,
          validationError.code,
          validationError.message,
          validationError.details
        );
      }

      if (!updatedTask) {
        return sendError(res, 404, 'TASK_NOT_FOUND', `Task with id "${req.params.id}" was not found.`);
      }

      return sendSuccess(res, 200, 'Task updated successfully', updatedTask);
    } catch (err) {
      return next(err);
    }
  });

  // PATCH /api/tasks/:id/status - Update task status only
  app.patch('/api/tasks/:id/status', async (req, res, next) => {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return sendError(res, 400, 'INVALID_REQUEST', 'Request body must be a valid JSON object.');
      }

      if (typeof body.status !== 'string' || !ALLOWED_STATUSES.includes(body.status)) {
        return sendError(
          res,
          400,
          'VALIDATION_ERROR',
          `Status is required and must be one of: ${ALLOWED_STATUSES.join(', ')}.`,
          [`Allowed statuses: ${ALLOWED_STATUSES.join(', ')}`]
        );
      }

      const updatedTask = await store.mutate((tasks) => {
        const index = tasks.findIndex((t) => t.id === req.params.id);
        if (index === -1) {
          return { tasks, output: null, changed: false };
        }
        const updated = {
          ...tasks[index],
          status: body.status,
          updatedAt: new Date().toISOString()
        };
        tasks[index] = updated;
        return { tasks, output: updated, changed: true };
      });

      if (!updatedTask) {
        return sendError(res, 404, 'TASK_NOT_FOUND', `Task with id "${req.params.id}" was not found.`);
      }

      return sendSuccess(res, 200, 'Task status updated successfully', updatedTask);
    } catch (err) {
      return next(err);
    }
  });

  // DELETE /api/tasks/:id - Delete a task
  app.delete('/api/tasks/:id', async (req, res, next) => {
    try {
      const deletedTask = await store.mutate((tasks) => {
        const index = tasks.findIndex((t) => t.id === req.params.id);
        if (index === -1) {
          return { tasks, output: null, changed: false };
        }
        const [removed] = tasks.splice(index, 1);
        return { tasks, output: removed, changed: true };
      });

      if (!deletedTask) {
        return sendError(res, 404, 'TASK_NOT_FOUND', `Task with id "${req.params.id}" was not found.`);
      }

      return sendSuccess(res, 200, 'Task deleted successfully', deletedTask);
    } catch (err) {
      return next(err);
    }
  });

  // Unmatched API routes return structured JSON 404
  app.use('/api', (req, res) => {
    return sendError(res, 404, 'ROUTE_NOT_FOUND', `API endpoint ${req.method} ${req.originalUrl} not found.`);
  });

  // Global error handler (including malformed JSON bodies)
  app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return sendError(res, 400, 'INVALID_REQUEST', 'Malformed JSON in request body.');
    }
    console.error('Unhandled server error:', err);
    return sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'An unexpected internal server error occurred.');
  });

  return app;
}

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`TaskFlow server is running at http://localhost:${PORT}`);
  });
}

module.exports = {
  createApp,
  createTaskStore,
  validateTaskPayload,
  isValidDateString,
  ALLOWED_PRIORITIES,
  ALLOWED_STATUSES
};
