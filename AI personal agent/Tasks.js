// tasks.js — Task Manager for ARIA

const Tasks = (() => {
  let tasks = [];
  let editingId = null;
  let currentFilter = 'all';

  // DOM refs
  const taskList    = document.getElementById('taskList');
  const taskModal   = document.getElementById('taskModal');
  const addTaskBtn  = document.getElementById('addTaskBtn');
  const saveTaskBtn = document.getElementById('saveTask');
  const cancelTask  = document.getElementById('cancelTask');
  const modalTitle  = document.getElementById('modalTitle');
  const statTotal   = document.getElementById('statTotal');
  const statPending = document.getElementById('statPending');
  const statDone    = document.getElementById('statDone');
  const progressFill = document.getElementById('progressFill');

  const genId = () => `t_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;

  // ── Load / Save ───────────────────────────────────────────────
  const load = () => { tasks = Storage.get('tasks', []); };
  const save = () => Storage.set('tasks', tasks);

  // ── Stats ─────────────────────────────────────────────────────
  const updateStats = () => {
    const total   = tasks.length;
    const done    = tasks.filter(t => t.done).length;
    const pending = total - done;
    const pct     = total ? Math.round((done / total) * 100) : 0;

    if (statTotal)   statTotal.textContent   = total;
    if (statPending) statPending.textContent = pending;
    if (statDone)    statDone.textContent    = done;
    if (progressFill) progressFill.style.width = pct + '%';
  };

  // ── Render ────────────────────────────────────────────────────
  const filtered = () => {
    switch (currentFilter) {
      case 'pending': return tasks.filter(t => !t.done);
      case 'done':    return tasks.filter(t => t.done);
      case 'high':    return tasks.filter(t => t.priority === 'high' && !t.done);
      default:        return tasks;
    }
  };

  const priorityClass = { low: 'p-low', medium: 'p-med', high: 'p-high' };
  const priorityLabel = { low: 'Low', medium: 'Med', high: 'High' };

  const isOverdue = (due) => {
    if (!due) return false;
    return new Date(due) < new Date(new Date().toDateString());
  };

  const render = () => {
    updateStats();
    const list = filtered();

    if (!list.length) {
      taskList.innerHTML = '<div class="empty-state">No tasks here. 🎉</div>';
      return;
    }

    // Sort: high priority first, then by due date
    const sorted = [...list].sort((a, b) => {
      const pOrder = { high: 0, medium: 1, low: 2 };
      if (pOrder[a.priority] !== pOrder[b.priority])
        return pOrder[a.priority] - pOrder[b.priority];
      if (a.due && b.due) return new Date(a.due) - new Date(b.due);
      return 0;
    });

    taskList.innerHTML = sorted.map(t => `
      <div class="task-item ${t.done ? 'done' : ''} ${priorityClass[t.priority]}" data-id="${t.id}">
        <button class="task-check" data-id="${t.id}" title="${t.done ? 'Mark pending' : 'Mark done'}">
          ${t.done ? '✓' : ''}
        </button>
        <div class="task-body">
          <div class="task-title">${escHtml(t.title)}</div>
          ${t.desc ? `<div class="task-desc">${escHtml(t.desc)}</div>` : ''}
          <div class="task-meta">
            <span class="priority-tag ${priorityClass[t.priority]}">${priorityLabel[t.priority]}</span>
            ${t.due ? `<span class="due-tag ${isOverdue(t.due) && !t.done ? 'overdue' : ''}">
              ${isOverdue(t.due) && !t.done ? '⚠ ' : ''}Due ${formatDate(t.due)}
            </span>` : ''}
          </div>
        </div>
        <div class="task-actions">
          <button class="task-edit-btn" data-id="${t.id}" title="Edit">✏</button>
          <button class="task-del-btn" data-id="${t.id}" title="Delete">✕</button>
        </div>
      </div>`).join('');

    // Bind events
    taskList.querySelectorAll('.task-check').forEach(btn =>
      btn.addEventListener('click', () => toggleDone(btn.dataset.id)));
    taskList.querySelectorAll('.task-edit-btn').forEach(btn =>
      btn.addEventListener('click', () => openEdit(btn.dataset.id)));
    taskList.querySelectorAll('.task-del-btn').forEach(btn =>
      btn.addEventListener('click', () => deleteTask(btn.dataset.id)));
  };

  const formatDate = (d) => {
    const dt = new Date(d + 'T00:00:00');
    return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const escHtml = (t) => String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

  // ── CRUD ──────────────────────────────────────────────────────
  const toggleDone = (id) => {
    const t = tasks.find(t => t.id === id);
    if (t) { t.done = !t.done; save(); render(); }
  };

  const deleteTask = (id) => {
    tasks = tasks.filter(t => t.id !== id);
    save(); render();
  };

  const openModal = (task = null) => {
    editingId = task ? task.id : null;
    modalTitle.textContent = task ? 'Edit Task' : 'New Task';
    document.getElementById('taskTitle').value    = task?.title    || '';
    document.getElementById('taskDesc').value     = task?.desc     || '';
    document.getElementById('taskPriority').value = task?.priority || 'medium';
    document.getElementById('taskDue').value      = task?.due      || '';
    taskModal.style.display = 'flex';
    setTimeout(() => document.getElementById('taskTitle').focus(), 50);
  };

  const openEdit = (id) => {
    const t = tasks.find(t => t.id === id);
    if (t) openModal(t);
  };

  const closeModal = () => {
    taskModal.style.display = 'none';
    editingId = null;
  };

  const saveTask = () => {
    const title = document.getElementById('taskTitle').value.trim();
    if (!title) { document.getElementById('taskTitle').focus(); return; }

    const data = {
      title,
      desc:     document.getElementById('taskDesc').value.trim(),
      priority: document.getElementById('taskPriority').value,
      due:      document.getElementById('taskDue').value,
      done:     false,
    };

    if (editingId) {
      const idx = tasks.findIndex(t => t.id === editingId);
      if (idx !== -1) tasks[idx] = { ...tasks[idx], ...data };
    } else {
      tasks.unshift({ id: genId(), createdAt: Date.now(), ...data });
    }

    save(); render(); closeModal();
  };

  // ── Filter buttons ────────────────────────────────────────────
  const initFilters = () => {
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        render();
      });
    });
  };

  // ── Init ──────────────────────────────────────────────────────
  const init = () => {
    load(); render(); initFilters();

    addTaskBtn.addEventListener('click', () => openModal());
    saveTaskBtn.addEventListener('click', saveTask);
    cancelTask.addEventListener('click', closeModal);
    taskModal.addEventListener('click', (e) => { if (e.target === taskModal) closeModal(); });

    document.getElementById('taskTitle').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveTask();
    });
  };

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => Tasks.init());