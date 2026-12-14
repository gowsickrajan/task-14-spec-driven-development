(() => {
  'use strict';

  // DOM References
  const statTotalEl = document.getElementById('stat-total');
  const statPendingEl = document.getElementById('stat-pending');
  const statCompletedEl = document.getElementById('stat-completed');
  const statHighPriorityEl = document.getElementById('stat-high-priority');

  const createForm = document.getElementById('create-task-form');
  const createTitleInput = document.getElementById('task-title');
  const createDescriptionInput = document.getElementById('task-description');
  const createPriorityInput = document.getElementById('task-priority');
  const createDueDateInput = document.getElementById('task-due-date');
  const createSubmitBtn = document.getElementById('create-submit-btn');

  const searchInput = document.getElementById('search-input');
  const filterPrioritySelect = document.getElementById('filter-priority');
  const filterStatusSelect = document.getElementById('filter-status');
  const clearFiltersBtn = document.getElementById('clear-filters-btn');
  const visibleCountEl = document.getElementById('visible-count');
  const taskListEl = document.getElementById('task-list');
  const emptyStateEl = document.getElementById('empty-state');
  const emptyStateTitleEl = document.getElementById('empty-state-title');
  const emptyStateMessageEl = document.getElementById('empty-state-message');

  // Edit Modal DOM
  const editModal = document.getElementById('edit-modal');
  const editForm = document.getElementById('edit-task-form');
  const editIdInput = document.getElementById('edit-task-id');
  const editTitleInput = document.getElementById('edit-task-title');
  const editDescriptionInput = document.getElementById('edit-task-description');
  const editPriorityInput = document.getElementById('edit-task-priority');
  const editStatusInput = document.getElementById('edit-task-status');
  const editDueDateInput = document.getElementById('edit-task-due-date');
  const editSaveBtn = document.getElementById('edit-save-btn');
  const editModalCloseBtn = document.getElementById('edit-modal-close');
  const editCancelBtn = document.getElementById('edit-cancel-btn');

  // Delete Modal DOM
  const deleteModal = document.getElementById('delete-modal');
  const deleteTaskNameEl = document.getElementById('delete-task-name');
  const deleteConfirmBtn = document.getElementById('delete-confirm-btn');
  const deleteModalCloseBtn = document.getElementById('delete-modal-close');
  const deleteCancelBtn = document.getElementById('delete-cancel-btn');

  const toastContainer = document.getElementById('toast-container');

  // Application State
  let currentTasks = [];
  let pendingDeleteId = null;
  let searchDebounceTimer = null;

  /**
   * Perform a JSON fetch request and normalize error extraction.
   */
  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || payload.success === false) {
      const details = Array.isArray(payload?.error?.details) ? payload.error.details : [];
      const errorMessage =
        details.length > 1
          ? details.join(' ')
          : payload?.error?.message || `Request failed with status ${response.status}`;
      throw new Error(errorMessage);
    }

    return payload;
  }

  /**
   * Display a temporary toast notification.
   */
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const text = document.createElement('span');
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.innerHTML = '&times;';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.append(text, closeBtn);
    toastContainer.appendChild(toast);

    setTimeout(() => {
      if (toast.isConnected) {
        toast.remove();
      }
    }, 3800);
  }

  /**
   * Clear inline validation errors for create or edit form.
   */
  function clearFormErrors(prefix) {
    const fields = ['title', 'description', 'due-date'];
    fields.forEach((field) => {
      const errEl = document.getElementById(`${prefix}-${field}-error`);
      if (errEl) {
        errEl.textContent = '';
      }
    });

    const titleEl = prefix === 'create' ? createTitleInput : editTitleInput;
    const descEl = prefix === 'create' ? createDescriptionInput : editDescriptionInput;
    const dueEl = prefix === 'create' ? createDueDateInput : editDueDateInput;
    [titleEl, descEl, dueEl].forEach((el) => el.classList.remove('input-invalid'));
  }

  /**
   * Validate form inputs client-side according to the specification.
   */
  function validateFormInputs(prefix, values) {
    clearFormErrors(prefix);
    let isValid = true;

    const titleEl = prefix === 'create' ? createTitleInput : editTitleInput;
    const descEl = prefix === 'create' ? createDescriptionInput : editDescriptionInput;
    const dueEl = prefix === 'create' ? createDueDateInput : editDueDateInput;

    const trimmedTitle = values.title.trim();
    if (!trimmedTitle) {
      document.getElementById(`${prefix}-title-error`).textContent =
        'Title is required and cannot be empty.';
      titleEl.classList.add('input-invalid');
      isValid = false;
    } else if (trimmedTitle.length > 120) {
      document.getElementById(`${prefix}-title-error`).textContent =
        'Title must not exceed 120 characters.';
      titleEl.classList.add('input-invalid');
      isValid = false;
    }

    if (values.description.trim().length > 1000) {
      document.getElementById(`${prefix}-description-error`).textContent =
        'Description must not exceed 1000 characters.';
      descEl.classList.add('input-invalid');
      isValid = false;
    }

    if (values.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(values.dueDate)) {
      document.getElementById(`${prefix}-due-date-error`).textContent =
        'Due date must be a valid YYYY-MM-DD date.';
      dueEl.classList.add('input-invalid');
      isValid = false;
    }

    return isValid;
  }

  /**
   * Format an ISO timestamp for readable display.
   */
  function formatTimestamp(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  /**
   * Determine if a task's due date is before today's local date.
   */
  function isOverdue(task) {
    if (!task.dueDate || task.status === 'completed') {
      return false;
    }
    const now = new Date();
    const todayLocal = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')
    ].join('-');
    return task.dueDate < todayLocal;
  }

  /**
   * Check whether any search/filter control is currently active.
   */
  function hasActiveFilters() {
    return (
      searchInput.value.trim() !== '' ||
      filterPrioritySelect.value !== 'all' ||
      filterStatusSelect.value !== 'all'
    );
  }

  /**
   * Render dashboard statistics from GET /api/stats.
   */
  async function loadStats() {
    try {
      const response = await apiRequest('/api/stats');
      const { total, pending, completed, highPriority } = response.data;
      statTotalEl.textContent = String(total);
      statPendingEl.textContent = String(pending);
      statCompletedEl.textContent = String(completed);
      statHighPriorityEl.textContent = String(highPriority);
    } catch (error) {
      showToast(`Failed to load statistics: ${error.message}`, 'error');
    }
  }

  /**
   * Fetch tasks from GET /api/tasks using active search & filter query params.
   */
  async function loadTasks() {
    const params = new URLSearchParams();
    const search = searchInput.value.trim();
    const priority = filterPrioritySelect.value;
    const status = filterStatusSelect.value;

    if (search) params.set('search', search);
    if (priority !== 'all') params.set('priority', priority);
    if (status !== 'all') params.set('status', status);

    clearFiltersBtn.classList.toggle('hidden', !hasActiveFilters());

    try {
      const queryString = params.toString();
      const url = queryString ? `/api/tasks?${queryString}` : '/api/tasks';
      const response = await apiRequest(url);
      currentTasks = response.data;
      renderTasks(currentTasks);
    } catch (error) {
      showToast(`Failed to load tasks: ${error.message}`, 'error');
    }
  }

  /**
   * Render task cards or empty state into the DOM.
   */
  function renderTasks(tasks) {
    taskListEl.innerHTML = '';
    const countLabel = tasks.length === 1 ? '1 task' : `${tasks.length} tasks`;
    visibleCountEl.textContent = `Showing ${countLabel}`;

    if (tasks.length === 0) {
      emptyStateEl.classList.remove('hidden');
      if (hasActiveFilters()) {
        emptyStateTitleEl.textContent = 'No matching tasks found';
        emptyStateMessageEl.textContent =
          'Try adjusting your search keywords or resetting the priority and status filters.';
      } else {
        emptyStateTitleEl.textContent = 'No tasks yet';
        emptyStateMessageEl.textContent =
          'Create your first task using the form on the left to get started.';
      }
      return;
    }

    emptyStateEl.classList.add('hidden');

    tasks.forEach((task) => {
      const card = document.createElement('article');
      card.className = `task-card${task.status === 'completed' ? ' is-completed' : ''}`;
      card.dataset.taskId = task.id;

      // Top Row: Title + Badges
      const topRow = document.createElement('div');
      topRow.className = 'task-card-top';

      const titleEl = document.createElement('h3');
      titleEl.className = 'task-title';
      titleEl.textContent = task.title;

      const badgeGroup = document.createElement('div');
      badgeGroup.className = 'badge-group';

      const priorityBadge = document.createElement('span');
      priorityBadge.className = `badge badge-priority-${task.priority}`;
      priorityBadge.textContent = `${task.priority} priority`;

      const statusBadge = document.createElement('span');
      statusBadge.className = `badge badge-status-${task.status}`;
      statusBadge.textContent = task.status;

      badgeGroup.append(priorityBadge, statusBadge);
      topRow.append(titleEl, badgeGroup);
      card.appendChild(topRow);

      // Optional Description
      if (task.description) {
        const descEl = document.createElement('p');
        descEl.className = 'task-description';
        descEl.textContent = task.description;
        card.appendChild(descEl);
      }

      // Footer Row: Metadata + Action Buttons
      const footerRow = document.createElement('div');
      footerRow.className = 'task-card-footer';

      const metaEl = document.createElement('div');
      metaEl.className = 'task-meta';

      const dueEl = document.createElement('span');
      if (task.dueDate) {
        const overdue = isOverdue(task);
        dueEl.textContent = `Due: ${task.dueDate}${overdue ? ' (Overdue)' : ''}`;
        if (overdue) {
          dueEl.className = 'due-overdue';
        }
      } else {
        dueEl.textContent = 'No due date';
      }

      const createdEl = document.createElement('span');
      createdEl.textContent = `Created: ${formatTimestamp(task.createdAt)}`;

      metaEl.append(dueEl, createdEl);

      const actionsEl = document.createElement('div');
      actionsEl.className = 'task-actions';

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      const isCompleted = task.status === 'completed';
      toggleBtn.className = `btn btn-sm ${isCompleted ? 'btn-reopen' : 'btn-complete'}`;
      toggleBtn.textContent = isCompleted ? 'Reopen' : 'Mark Completed';
      toggleBtn.addEventListener('click', () => handleToggleStatus(task));

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-sm btn-ghost';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => openEditModal(task));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-sm btn-ghost';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => openDeleteModal(task));

      actionsEl.append(toggleBtn, editBtn, deleteBtn);
      footerRow.append(metaEl, actionsEl);
      card.appendChild(footerRow);

      taskListEl.appendChild(card);
    });
  }

  /**
   * Refresh both tasks and dashboard statistics.
   */
  async function refreshDashboard() {
    await Promise.all([loadTasks(), loadStats()]);
  }

  /**
   * Handle create task form submission.
   */
  createForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const payload = {
      title: createTitleInput.value,
      description: createDescriptionInput.value,
      priority: createPriorityInput.value,
      dueDate: createDueDateInput.value || null
    };

    if (!validateFormInputs('create', {
      title: payload.title,
      description: payload.description,
      dueDate: createDueDateInput.value
    })) {
      return;
    }

    createSubmitBtn.disabled = true;
    try {
      await apiRequest('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      createForm.reset();
      clearFormErrors('create');
      showToast('Task created successfully.', 'success');
      await refreshDashboard();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      createSubmitBtn.disabled = false;
    }
  });

  createForm.addEventListener('reset', () => {
    setTimeout(() => clearFormErrors('create'), 0);
  });

  /**
   * Toggle task status via PATCH /api/tasks/:id/status.
   */
  async function handleToggleStatus(task) {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await apiRequest(`/api/tasks/${encodeURIComponent(task.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus })
      });
      showToast(
        nextStatus === 'completed' ? 'Task marked as completed.' : 'Task reopened as pending.',
        'success'
      );
      await refreshDashboard();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  /**
   * Open and populate the Edit Task modal.
   */
  function openEditModal(task) {
    clearFormErrors('edit');
    editIdInput.value = task.id;
    editTitleInput.value = task.title;
    editDescriptionInput.value = task.description || '';
    editPriorityInput.value = task.priority;
    editStatusInput.value = task.status;
    editDueDateInput.value = task.dueDate || '';
    editModal.classList.remove('hidden');
    editTitleInput.focus();
  }

  function closeEditModal() {
    editModal.classList.add('hidden');
    clearFormErrors('edit');
  }

  editForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const id = editIdInput.value;

    const payload = {
      title: editTitleInput.value,
      description: editDescriptionInput.value,
      priority: editPriorityInput.value,
      status: editStatusInput.value,
      dueDate: editDueDateInput.value || null
    };

    if (!validateFormInputs('edit', {
      title: payload.title,
      description: payload.description,
      dueDate: editDueDateInput.value
    })) {
      return;
    }

    editSaveBtn.disabled = true;
    try {
      await apiRequest(`/api/tasks/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      closeEditModal();
      showToast('Task updated successfully.', 'success');
      await refreshDashboard();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      editSaveBtn.disabled = false;
    }
  });

  editModalCloseBtn.addEventListener('click', closeEditModal);
  editCancelBtn.addEventListener('click', closeEditModal);
  editModal.addEventListener('click', (event) => {
    if (event.target === editModal) closeEditModal();
  });

  /**
   * Open and handle the Delete Confirmation modal.
   */
  function openDeleteModal(task) {
    pendingDeleteId = task.id;
    deleteTaskNameEl.textContent = `"${task.title}"`;
    deleteModal.classList.remove('hidden');
    deleteConfirmBtn.focus();
  }

  function closeDeleteModal() {
    pendingDeleteId = null;
    deleteModal.classList.add('hidden');
  }

  deleteConfirmBtn.addEventListener('click', async () => {
    if (!pendingDeleteId) return;
    deleteConfirmBtn.disabled = true;
    try {
      await apiRequest(`/api/tasks/${encodeURIComponent(pendingDeleteId)}`, {
        method: 'DELETE'
      });
      closeDeleteModal();
      showToast('Task deleted successfully.', 'success');
      await refreshDashboard();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      deleteConfirmBtn.disabled = false;
    }
  });

  deleteModalCloseBtn.addEventListener('click', closeDeleteModal);
  deleteCancelBtn.addEventListener('click', closeDeleteModal);
  deleteModal.addEventListener('click', (event) => {
    if (event.target === deleteModal) closeDeleteModal();
  });

  // Escape key closes open modals
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!editModal.classList.contains('hidden')) closeEditModal();
      if (!deleteModal.classList.contains('hidden')) closeDeleteModal();
    }
  });

  // Search & Filter Listeners
  searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(loadTasks, 180);
  });

  filterPrioritySelect.addEventListener('change', loadTasks);
  filterStatusSelect.addEventListener('change', loadTasks);

  clearFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    filterPrioritySelect.value = 'all';
    filterStatusSelect.value = 'all';
    loadTasks();
  });

  // Initial Load
  refreshDashboard();
})();
