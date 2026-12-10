/* ==========================================================================
   Student Study Planner — Application Logic
   Vanilla JavaScript with Local Storage persistence
   ========================================================================== */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // Constants & Storage Keys
  // --------------------------------------------------------------------------
  const STORAGE_KEYS = {
    TASKS: "ssp_tasks_v1",
    SUBJECTS: "ssp_subjects_v1",
    INITIALIZED: "ssp_initialized_v1"
  };

  const SUBJECT_COLORS = [
    "#4f46e5", // Indigo
    "#0d9488", // Teal
    "#d97706", // Amber
    "#db2777", // Pink
    "#2563eb", // Blue
    "#7c3aed", // Violet
    "#059669", // Emerald
    "#dc2626"  // Red
  ];

  const DEFAULT_SUBJECTS = [
    { name: "Mathematics", color: "#4f46e5" },
    { name: "Computer Science", color: "#0d9488" },
    { name: "Physics", color: "#2563eb" },
    { name: "Literature", color: "#db2777" },
    { name: "History", color: "#d97706" },
    { name: "Biology", color: "#059669" }
  ];

  const VIEW_TITLES = {
    dashboard: "Dashboard",
    tasks: "All Study Tasks",
    schedule: "Weekly Study Schedule",
    subjects: "Subjects & Progress"
  };

  const PRIORITY_WEIGHT = {
    high: 3,
    medium: 2,
    low: 1
  };

  // --------------------------------------------------------------------------
  // Application State
  // --------------------------------------------------------------------------
  const state = {
    tasks: [],
    subjects: [],
    activeView: "dashboard",
    weekOffset: 0,
    filters: {
      search: "",
      status: "all",
      subject: "all",
      priority: "all",
      sort: "deadline-asc"
    },
    confirmCallback: null
  };

  // --------------------------------------------------------------------------
  // DOM Element References
  // --------------------------------------------------------------------------
  const dom = {
    pageTitle: document.getElementById("pageTitle"),
    currentDateLabel: document.getElementById("currentDateLabel"),
    navItems: document.querySelectorAll(".nav-item, .mobile-nav-item"),
    viewSections: document.querySelectorAll(".view-section"),
    navPendingCount: document.getElementById("navPendingCount"),

    // Sidebar progress
    sidebarProgressPct: document.getElementById("sidebarProgressPct"),
    sidebarProgressFill: document.getElementById("sidebarProgressFill"),
    sidebarProgressNote: document.getElementById("sidebarProgressNote"),

    // Dashboard stats & charts
    statTotal: document.getElementById("statTotal"),
    statCompleted: document.getElementById("statCompleted"),
    statPending: document.getElementById("statPending"),
    statOverdue: document.getElementById("statOverdue"),
    dashboardRateBadge: document.getElementById("dashboardRateBadge"),
    donutRing: document.getElementById("donutRing"),
    donutPercent: document.getElementById("donutPercent"),
    priorityBreakdown: document.getElementById("priorityBreakdown"),
    weeklyBarChart: document.getElementById("weeklyBarChart"),
    dashboardTaskList: document.getElementById("dashboardTaskList"),
    dashboardSubjectProgress: document.getElementById("dashboardSubjectProgress"),

    // All Tasks view
    searchInput: document.getElementById("searchInput"),
    filterStatus: document.getElementById("filterStatus"),
    filterSubject: document.getElementById("filterSubject"),
    filterPriority: document.getElementById("filterPriority"),
    sortTasks: document.getElementById("sortTasks"),
    clearFiltersBtn: document.getElementById("clearFiltersBtn"),
    tasksResultCount: document.getElementById("tasksResultCount"),
    loadSampleBtn: document.getElementById("loadSampleBtn"),
    clearCompletedBtn: document.getElementById("clearCompletedBtn"),
    allTasksList: document.getElementById("allTasksList"),

    // Weekly Schedule view
    weekRangeTitle: document.getElementById("weekRangeTitle"),
    weekSummaryText: document.getElementById("weekSummaryText"),
    prevWeekBtn: document.getElementById("prevWeekBtn"),
    currentWeekBtn: document.getElementById("currentWeekBtn"),
    nextWeekBtn: document.getElementById("nextWeekBtn"),
    weeklyScheduleGrid: document.getElementById("weeklyScheduleGrid"),

    // Subjects view
    addSubjectForm: document.getElementById("addSubjectForm"),
    newSubjectInput: document.getElementById("newSubjectInput"),
    subjectError: document.getElementById("subjectError"),
    subjectsGrid: document.getElementById("subjectsGrid"),

    // Task Modal
    taskModal: document.getElementById("taskModal"),
    taskModalTitle: document.getElementById("taskModalTitle"),
    taskForm: document.getElementById("taskForm"),
    taskIdInput: document.getElementById("taskIdInput"),
    taskTitleInput: document.getElementById("taskTitleInput"),
    taskSubjectInput: document.getElementById("taskSubjectInput"),
    taskDeadlineInput: document.getElementById("taskDeadlineInput"),
    taskNotesInput: document.getElementById("taskNotesInput"),
    titleError: document.getElementById("titleError"),
    subjectFieldError: document.getElementById("subjectFieldError"),
    deadlineError: document.getElementById("deadlineError"),
    sidebarAddTaskBtn: document.getElementById("sidebarAddTaskBtn"),
    headerAddTaskBtn: document.getElementById("headerAddTaskBtn"),
    closeTaskModalBtn: document.getElementById("closeTaskModalBtn"),
    cancelTaskBtn: document.getElementById("cancelTaskBtn"),

    // Confirm Modal
    confirmModal: document.getElementById("confirmModal"),
    confirmTitle: document.getElementById("confirmTitle"),
    confirmMessage: document.getElementById("confirmMessage"),
    confirmCancelBtn: document.getElementById("confirmCancelBtn"),
    confirmOkBtn: document.getElementById("confirmOkBtn"),

    // Toast
    toast: document.getElementById("toast")
  };

  let toastTimer = null;

  // --------------------------------------------------------------------------
  // Date & Formatting Utilities
  // --------------------------------------------------------------------------

  /**
   * Returns today's local date formatted as YYYY-MM-DD.
   */
  function getTodayString() {
    return formatDateInput(new Date());
  }

  /**
   * Formats a Date object as YYYY-MM-DD in local time.
   */
  function formatDateInput(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  /**
   * Parses a YYYY-MM-DD string safely into a local Date object.
   * Rejects calendar rollovers such as 2026-02-30.
   */
  function parseLocalDate(dateStr) {
    const str = String(dateStr).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
    const [year, monthOneBased, day] = str.split("-").map(Number);
    const month = monthOneBased - 1;
    const date = new Date(year, month, day);
    if (
      Number.isNaN(date.getTime()) ||
      date.getFullYear() !== year ||
      date.getMonth() !== month ||
      date.getDate() !== day
    ) {
      return null;
    }
    return date;
  }

  /**
   * Returns a new Date shifted by a given number of days.
   */
  function addDays(date, days) {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next.setDate(next.getDate() + days);
    return next;
  }

  /**
   * Returns the Monday Date for the week containing the given date.
   */
  function getWeekStart(date) {
    const dayOfWeek = date.getDay(); // 0 (Sun) - 6 (Sat)
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    return addDays(date, diffToMonday);
  }

  /**
   * Checks whether a task is overdue (incomplete and deadline before today).
   */
  function isTaskOverdue(task) {
    return !task.completed && task.deadline < getTodayString();
  }

  /**
   * Formats a deadline string into a readable badge label and CSS modifier.
   */
  function getDeadlineBadgeInfo(dateStr, completed) {
    const todayStr = getTodayString();
    const tomorrowStr = formatDateInput(addDays(new Date(), 1));
    const dateObj = parseLocalDate(dateStr);
    const shortDate = dateObj
      ? dateObj.toLocaleDateString(undefined, { month: "short", day: "numeric" })
      : dateStr;

    if (!completed && dateStr < todayStr) {
      return { label: `Overdue · ${shortDate}`, modifier: "overdue" };
    }
    if (!completed && dateStr === todayStr) {
      return { label: `Due Today · ${shortDate}`, modifier: "today" };
    }
    if (!completed && dateStr === tomorrowStr) {
      return { label: `Tomorrow · ${shortDate}`, modifier: "" };
    }
    return { label: shortDate, modifier: "" };
  }

  /**
   * Escapes special HTML characters to prevent XSS when rendering user text.
   */
  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text == null ? "" : String(text);
    return div.innerHTML;
  }

  /**
   * Generates a unique ID for each new task.
   */
  function generateId() {
    return `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  // --------------------------------------------------------------------------
  // Local Storage Helpers
  // --------------------------------------------------------------------------

  /**
   * Loads JSON data safely from Local Storage.
   */
  function loadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      console.error(`Failed to read "${key}" from Local Storage:`, error);
      return fallback;
    }
  }

  /**
   * Saves JSON data safely to Local Storage.
   */
  function saveStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Failed to save "${key}" to Local Storage:`, error);
      showToast("Unable to save changes to browser storage.");
    }
  }

  /**
   * Builds realistic starter tasks relative to today's date for first-time users.
   */
  function createSampleTasks() {
    const today = new Date();
    return [
      {
        id: generateId(),
        title: "Review Calculus Derivatives & Chain Rule",
        subject: "Mathematics",
        deadline: formatDateInput(addDays(today, -1)),
        priority: "high",
        notes: "Finish problem set 3, questions 4-12 before next quiz.",
        completed: false,
        createdAt: Date.now() - 400000
      },
      {
        id: generateId(),
        title: "Build Binary Search Tree Practice Lab",
        subject: "Computer Science",
        deadline: formatDateInput(today),
        priority: "high",
        notes: "Implement insert, search, and in-order traversal.",
        completed: false,
        createdAt: Date.now() - 300000
      },
      {
        id: generateId(),
        title: "Summarize Chapters 5-6: Thermodynamics",
        subject: "Physics",
        deadline: formatDateInput(addDays(today, 2)),
        priority: "medium",
        notes: "Create formula flashcards for entropy and heat engines.",
        completed: false,
        createdAt: Date.now() - 200000
      },
      {
        id: generateId(),
        title: "Draft Essay Outline on Modernist Poetry",
        subject: "Literature",
        deadline: formatDateInput(addDays(today, 3)),
        priority: "low",
        notes: "Gather three primary quotes and thesis statement.",
        completed: false,
        createdAt: Date.now() - 100000
      },
      {
        id: generateId(),
        title: "Complete Cell Mitosis Lab Worksheet",
        subject: "Biology",
        deadline: formatDateInput(addDays(today, -2)),
        priority: "medium",
        notes: "Label all four phases and submit PDF.",
        completed: true,
        createdAt: Date.now() - 500000
      }
    ];
  }

  /**
   * Initializes application state from Local Storage on page load.
   */
  function initializeData() {
    const isInitialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
    const savedSubjects = loadStorage(STORAGE_KEYS.SUBJECTS, null);
    const savedTasks = loadStorage(STORAGE_KEYS.TASKS, null);

    state.subjects = Array.isArray(savedSubjects) && savedSubjects.length > 0
      ? savedSubjects
      : [...DEFAULT_SUBJECTS];

    if (!isInitialized) {
      state.tasks = createSampleTasks();
      saveStorage(STORAGE_KEYS.SUBJECTS, state.subjects);
      saveStorage(STORAGE_KEYS.TASKS, state.tasks);
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, "true");
    } else {
      state.tasks = Array.isArray(savedTasks) ? savedTasks : [];
      if (!savedSubjects) {
        saveStorage(STORAGE_KEYS.SUBJECTS, state.subjects);
      }
    }
  }

  /**
   * Persists current tasks and subjects to Local Storage.
   */
  function persistState() {
    saveStorage(STORAGE_KEYS.TASKS, state.tasks);
    saveStorage(STORAGE_KEYS.SUBJECTS, state.subjects);
  }

  /**
   * Looks up the color assigned to a subject name.
   */
  function getSubjectColor(subjectName) {
    const match = state.subjects.find(
      (subj) => subj.name.toLowerCase() === String(subjectName).toLowerCase()
    );
    return match ? match.color : "#64748b";
  }

  // --------------------------------------------------------------------------
  // Task Filtering, Sorting & Metrics
  // --------------------------------------------------------------------------

  /**
   * Computes summary counts used across the dashboard and sidebar.
   */
  function calculateStats() {
    const total = state.tasks.length;
    let completed = 0;
    let overdue = 0;

    state.tasks.forEach((task) => {
      if (task.completed) {
        completed += 1;
      } else if (isTaskOverdue(task)) {
        overdue += 1;
      }
    });

    const pending = total - completed;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, pending, overdue, completionRate };
  }

  /**
   * Returns tasks filtered and sorted according to current toolbar controls.
   */
  function getFilteredTasks() {
    const query = state.filters.search.trim().toLowerCase();

    const filtered = state.tasks.filter((task) => {
      if (query) {
        const haystack = `${task.title} ${task.subject} ${task.notes || ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      if (state.filters.status === "pending" && task.completed) return false;
      if (state.filters.status === "completed" && !task.completed) return false;
      if (state.filters.status === "overdue" && !isTaskOverdue(task)) return false;

      if (
        state.filters.subject !== "all" &&
        task.subject !== state.filters.subject
      ) {
        return false;
      }

      if (
        state.filters.priority !== "all" &&
        task.priority !== state.filters.priority
      ) {
        return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      if (state.filters.sort === "priority-desc") {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        return diff !== 0 ? diff : a.deadline.localeCompare(b.deadline);
      }

      if (state.filters.sort === "newest") {
        return (b.createdAt || 0) - (a.createdAt || 0);
      }

      // Default: deadline-asc (pending first, earliest deadline, then highest priority)
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const dateOrder = a.deadline.localeCompare(b.deadline);
      return dateOrder !== 0
        ? dateOrder
        : PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    });

    return filtered;
  }

  // --------------------------------------------------------------------------
  // Rendering Functions
  // --------------------------------------------------------------------------

  /**
   * Re-renders all visible components and syncs dropdown options.
   */
  function renderAll() {
    renderHeaderDate();
    renderSubjectDropdowns();
    renderSidebarAndStats();
    renderDashboard();
    renderAllTasksView();
    renderWeeklySchedule();
    renderSubjectsView();
  }

  function renderHeaderDate() {
    dom.currentDateLabel.textContent = new Date().toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });
  }

  function renderSidebarAndStats() {
    const stats = calculateStats();

    dom.statTotal.textContent = stats.total;
    dom.statCompleted.textContent = stats.completed;
    dom.statPending.textContent = stats.pending;
    dom.statOverdue.textContent = stats.overdue;

    dom.navPendingCount.textContent = stats.pending;
    dom.sidebarProgressPct.textContent = `${stats.completionRate}%`;
    dom.sidebarProgressFill.style.width = `${stats.completionRate}%`;
    dom.sidebarProgressNote.textContent = `${stats.completed} of ${stats.total} tasks completed`;
  }

  function renderSubjectDropdowns() {
    // Filter dropdown in All Tasks view
    const prevFilterVal = state.filters.subject;
    const filterOptions = ['<option value="all">All Subjects</option>'];
    state.subjects.forEach((subj) => {
      filterOptions.push(
        `<option value="${escapeHtml(subj.name)}">${escapeHtml(subj.name)}</option>`
      );
    });
    dom.filterSubject.innerHTML = filterOptions.join("");
    dom.filterSubject.value = state.subjects.some((s) => s.name === prevFilterVal)
      ? prevFilterVal
      : "all";
    state.filters.subject = dom.filterSubject.value;

    // Task modal subject select
    const currentModalVal = dom.taskSubjectInput.value;
    const modalOptions = state.subjects.map(
      (subj) =>
        `<option value="${escapeHtml(subj.name)}">${escapeHtml(subj.name)}</option>`
    );
    dom.taskSubjectInput.innerHTML = modalOptions.join("");
    if (currentModalVal && state.subjects.some((s) => s.name === currentModalVal)) {
      dom.taskSubjectInput.value = currentModalVal;
    }
  }

  /**
   * Renders the Dashboard charts, priority breakdown, upcoming tasks, and subject bars.
   */
  function renderDashboard() {
    const stats = calculateStats();
    const circumference = 2 * Math.PI * 50; // r = 50 -> 314.16
    const offset = circumference - (stats.completionRate / 100) * circumference;

    dom.donutRing.style.strokeDashoffset = offset.toFixed(2);
    dom.donutRing.style.strokeOpacity = stats.completionRate === 0 ? "0" : "1";
    dom.donutPercent.textContent = `${stats.completionRate}%`;
    dom.dashboardRateBadge.textContent = `${stats.completionRate}% Done`;

    // Priority Breakdown (Active vs Completed per priority)
    const priorities = [
      { key: "high", label: "High Priority", color: "#ef4444" },
      { key: "medium", label: "Medium Priority", color: "#f59e0b" },
      { key: "low", label: "Low Priority", color: "#10b981" }
    ];

    dom.priorityBreakdown.innerHTML = priorities
      .map((item) => {
        const matching = state.tasks.filter((t) => t.priority === item.key);
        const doneCount = matching.filter((t) => t.completed).length;
        const pct = matching.length > 0 ? Math.round((doneCount / matching.length) * 100) : 0;

        return `
          <div class="breakdown-row">
            <div class="breakdown-meta">
              <span>${item.label}</span>
              <strong>${doneCount}/${matching.length} done</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%; background: ${item.color};"></div>
            </div>
          </div>
        `;
      })
      .join("");

    // Weekly Workload Bar Chart (current week Mon-Sun)
    const weekStart = getWeekStart(new Date());
    const todayStr = getTodayString();
    const daysData = [];

    for (let i = 0; i < 7; i += 1) {
      const dateObj = addDays(weekStart, i);
      const dateStr = formatDateInput(dateObj);
      const dayTasks = state.tasks.filter((t) => t.deadline === dateStr);
      const doneTasks = dayTasks.filter((t) => t.completed).length;

      daysData.push({
        label: dateObj.toLocaleDateString(undefined, { weekday: "short" }),
        total: dayTasks.length,
        done: doneTasks,
        isToday: dateStr === todayStr
      });
    }

    const maxTasksInDay = Math.max(1, ...daysData.map((d) => d.total));

    dom.weeklyBarChart.innerHTML = daysData
      .map((day) => {
        const totalHeightPct = Math.round((day.total / maxTasksInDay) * 100);
        const doneInsidePct = day.total > 0 ? Math.round((day.done / day.total) * 100) : 0;

        return `
          <div class="chart-col" title="${day.label}: ${day.done}/${day.total} completed">
            <span class="chart-count">${day.total}</span>
            <div class="chart-bar-wrap">
              <div class="chart-bar-total" style="height: ${totalHeightPct}%;">
                <div class="chart-bar-done" style="height: ${doneInsidePct}%;"></div>
              </div>
            </div>
            <span class="chart-day ${day.isToday ? "today" : ""}">${day.label}</span>
          </div>
        `;
      })
      .join("");

    // Priority & Upcoming Tasks (top 5 pending tasks sorted by deadline)
    const upcoming = state.tasks
      .filter((t) => !t.completed)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 5);

    if (upcoming.length === 0) {
      dom.dashboardTaskList.innerHTML = `
        <div class="empty-state">
          <h3>You're all caught up!</h3>
          <p>No pending study tasks right now. Add a new task to plan ahead.</p>
          <button type="button" class="btn btn-primary btn-sm" data-action="open-add">Add Study Task</button>
        </div>
      `;
    } else {
      dom.dashboardTaskList.innerHTML = upcoming.map(createTaskCardHtml).join("");
    }

    // Subject Progress on Dashboard
    const activeSubjects = state.subjects.filter((subj) =>
      state.tasks.some((t) => t.subject === subj.name)
    );

    if (activeSubjects.length === 0) {
      dom.dashboardSubjectProgress.innerHTML = `
        <div class="empty-state">
          <h3>No subject activity yet</h3>
          <p>Create tasks across your subjects to track progress here.</p>
        </div>
      `;
    } else {
      dom.dashboardSubjectProgress.innerHTML = activeSubjects
        .map((subj) => {
          const subjectTasks = state.tasks.filter((t) => t.subject === subj.name);
          const done = subjectTasks.filter((t) => t.completed).length;
          const pct = Math.round((done / subjectTasks.length) * 100);

          return `
            <div class="subject-progress-item">
              <div class="subject-progress-top">
                <span class="subject-name-dot">
                  <span class="color-dot" style="background: ${subj.color};"></span>
                  <span>${escapeHtml(subj.name)}</span>
                </span>
                <span class="subject-count-text">${done}/${subjectTasks.length} (${pct}%)</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width: ${pct}%; background: ${subj.color};"></div>
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  /**
   * Builds HTML markup for a single task card.
   */
  function createTaskCardHtml(task) {
    const overdue = isTaskOverdue(task);
    const deadlineInfo = getDeadlineBadgeInfo(task.deadline, task.completed);
    const subjectColor = getSubjectColor(task.subject);
    const priorityLabel = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);

    return `
      <article class="task-card ${task.completed ? "is-completed" : ""} ${overdue ? "is-overdue" : ""}" data-task-id="${escapeHtml(task.id)}">
        <button
          type="button"
          class="task-checkbox ${task.completed ? "checked" : ""}"
          data-action="toggle"
          data-id="${escapeHtml(task.id)}"
          aria-label="${task.completed ? "Mark task as pending" : "Mark task as completed"}"
          aria-pressed="${task.completed}"
        >
          ${task.completed ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ""}
        </button>

        <div class="task-main">
          <div class="task-title-row">
            <h3 class="task-title">${escapeHtml(task.title)}</h3>
          </div>
          ${task.notes ? `<p class="task-notes">${escapeHtml(task.notes)}</p>` : ""}
          <div class="task-meta">
            <span class="badge badge-subject">
              <span class="color-dot" style="background: ${subjectColor};"></span>
              ${escapeHtml(task.subject)}
            </span>
            <span class="badge badge-priority-${escapeHtml(task.priority)}">${priorityLabel} Priority</span>
            <span class="badge badge-deadline ${deadlineInfo.modifier}">${escapeHtml(deadlineInfo.label)}</span>
          </div>
        </div>

        <div class="task-actions">
          <button
            type="button"
            class="icon-btn"
            data-action="edit"
            data-id="${escapeHtml(task.id)}"
            title="Edit task"
            aria-label="Edit task"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
          </button>
          <button
            type="button"
            class="icon-btn icon-btn-danger"
            data-action="delete"
            data-id="${escapeHtml(task.id)}"
            title="Delete task"
            aria-label="Delete task"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
              <path d="M10 11v6"></path>
              <path d="M14 11v6"></path>
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
            </svg>
          </button>
        </div>
      </article>
    `;
  }

  /**
   * Renders the searchable, filterable All Tasks view.
   */
  function renderAllTasksView() {
    const tasks = getFilteredTasks();
    const totalCount = state.tasks.length;
    const completedCount = state.tasks.filter((t) => t.completed).length;

    dom.tasksResultCount.textContent =
      tasks.length === totalCount
        ? `Showing ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`
        : `Showing ${tasks.length} of ${totalCount} tasks`;

    dom.clearCompletedBtn.disabled = completedCount === 0;

    if (tasks.length === 0) {
      const hasAnyTasks = totalCount > 0;
      dom.allTasksList.innerHTML = hasAnyTasks
        ? `
          <div class="empty-state">
            <h3>No matching tasks found</h3>
            <p>Try adjusting your search query or clearing your active filters.</p>
            <button type="button" class="btn btn-secondary btn-sm" data-action="reset-filters">Reset Filters</button>
          </div>
        `
        : `
          <div class="empty-state">
            <h3>No study tasks yet</h3>
            <p>Add your first assignment, exam review, or reading goal to get started.</p>
            <button type="button" class="btn btn-primary btn-sm" data-action="open-add">Add Your First Task</button>
          </div>
        `;
      return;
    }

    dom.allTasksList.innerHTML = tasks.map(createTaskCardHtml).join("");
  }

  /**
   * Renders the 7-day Weekly Study Schedule view (Monday through Sunday).
   */
  function renderWeeklySchedule() {
    const baseMonday = getWeekStart(new Date());
    const displayedMonday = addDays(baseMonday, state.weekOffset * 7);
    const displayedSunday = addDays(displayedMonday, 6);
    const todayStr = getTodayString();

    const startLabel = displayedMonday.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric"
    });
    const endLabel = displayedSunday.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });

    dom.weekRangeTitle.textContent = `${startLabel} – ${endLabel}`;

    let weekTaskTotal = 0;
    let weekTaskDone = 0;
    const columnsHtml = [];

    for (let i = 0; i < 7; i += 1) {
      const dayDate = addDays(displayedMonday, i);
      const dayStr = formatDateInput(dayDate);
      const isToday = dayStr === todayStr;

      const dayTasks = state.tasks
        .filter((t) => t.deadline === dayStr)
        .sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]);

      weekTaskTotal += dayTasks.length;
      weekTaskDone += dayTasks.filter((t) => t.completed).length;

      const dayName = dayDate.toLocaleDateString(undefined, { weekday: "short" });
      const dayNum = dayDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });

      const chipsHtml =
        dayTasks.length === 0
          ? `<div class="day-empty">No tasks due</div>`
          : dayTasks
              .map((task) => {
                const subjColor = getSubjectColor(task.subject);
                const priorityLabel = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);
                return `
                  <div class="schedule-task-chip ${task.completed ? "completed" : ""}">
                    <div class="schedule-chip-top">
                      <button
                        type="button"
                        class="task-checkbox ${task.completed ? "checked" : ""}"
                        data-action="toggle"
                        data-id="${escapeHtml(task.id)}"
                        aria-label="Toggle task completion"
                      >
                        ${task.completed ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ""}
                      </button>
                      <span
                        class="schedule-chip-title"
                        data-action="edit"
                        data-id="${escapeHtml(task.id)}"
                        title="Click to edit task"
                      >${escapeHtml(task.title)}</span>
                    </div>
                    <div class="schedule-chip-subject">
                      <span><span class="color-dot" style="display:inline-block; background:${subjColor}; margin-right:4px;"></span>${escapeHtml(task.subject)}</span>
                      <span class="badge badge-priority-${escapeHtml(task.priority)}">${priorityLabel}</span>
                    </div>
                  </div>
                `;
              })
              .join("");

      columnsHtml.push(`
        <div class="day-column ${isToday ? "is-today" : ""}">
          <div class="day-column-header">
            <div>
              <div class="day-name">${dayName}${isToday ? " · Today" : ""}</div>
              <div class="day-date">${dayNum}</div>
            </div>
            <button
              type="button"
              class="day-add-btn"
              data-action="add-on-date"
              data-date="${dayStr}"
              title="Add task for ${dayNum}"
              aria-label="Add task for ${dayNum}"
            >+</button>
          </div>
          <div class="day-tasks">
            ${chipsHtml}
          </div>
        </div>
      `);
    }

    dom.weekSummaryText.textContent = `${weekTaskTotal} ${weekTaskTotal === 1 ? "task" : "tasks"} scheduled (${weekTaskDone} completed)`;
    dom.weeklyScheduleGrid.innerHTML = columnsHtml.join("");
  }

  /**
   * Renders the Subjects & Progress management grid.
   */
  function renderSubjectsView() {
    dom.subjectsGrid.innerHTML = state.subjects
      .map((subj) => {
        const tasks = state.tasks.filter((t) => t.subject === subj.name);
        const done = tasks.filter((t) => t.completed).length;
        const overdue = tasks.filter((t) => isTaskOverdue(t)).length;
        const pct = tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0;

        return `
          <article class="subject-card">
            <div class="subject-card-head">
              <div class="subject-title-wrap">
                <span class="color-dot" style="background: ${subj.color}; width: 12px; height: 12px;"></span>
                <h3>${escapeHtml(subj.name)}</h3>
              </div>
              <button
                type="button"
                class="icon-btn icon-btn-danger"
                data-action="delete-subject"
                data-subject="${escapeHtml(subj.name)}"
                title="Remove subject"
                aria-label="Remove ${escapeHtml(subj.name)}"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <div class="subject-stats-row">
              <span>${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}</span>
              <span>${done} completed${overdue > 0 ? ` · ${overdue} overdue` : ""}</span>
            </div>

            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%; background: ${subj.color};"></div>
            </div>

            <div class="subject-card-footer">
              <span class="tasks-result-count">${pct}% complete</span>
              <button
                type="button"
                class="btn-link"
                data-action="filter-by-subject"
                data-subject="${escapeHtml(subj.name)}"
              >View tasks &rarr;</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // --------------------------------------------------------------------------
  // View Switching, Modals & Notifications
  // --------------------------------------------------------------------------

  /**
   * Switches the active application view across sidebar and mobile nav.
   */
  function switchView(viewName) {
    if (!VIEW_TITLES[viewName]) return;
    state.activeView = viewName;

    dom.pageTitle.textContent = VIEW_TITLES[viewName];

    dom.viewSections.forEach((section) => {
      section.classList.toggle("active", section.id === `view-${viewName}`);
    });

    dom.navItems.forEach((btn) => {
      const isMatch = btn.dataset.view === viewName;
      btn.classList.toggle("active", isMatch);
      if (isMatch) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /**
   * Opens the Add / Edit Task modal.
   */
  function openTaskModal(taskId = null, presetDate = null) {
    clearTaskFormErrors();
    renderSubjectDropdowns();

    if (taskId) {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;

      dom.taskModalTitle.textContent = "Edit Study Task";
      dom.taskIdInput.value = task.id;
      dom.taskTitleInput.value = task.title;

      // Ensure subject option exists even if subject was previously deleted
      if (!state.subjects.some((s) => s.name === task.subject)) {
        const extraOpt = document.createElement("option");
        extraOpt.value = task.subject;
        extraOpt.textContent = task.subject;
        dom.taskSubjectInput.appendChild(extraOpt);
      }

      dom.taskSubjectInput.value = task.subject;
      dom.taskDeadlineInput.value = task.deadline;
      dom.taskNotesInput.value = task.notes || "";

      const radio = dom.taskForm.querySelector(
        `input[name="taskPriority"][value="${task.priority}"]`
      );
      if (radio) radio.checked = true;
    } else {
      dom.taskModalTitle.textContent = "Add Study Task";
      dom.taskForm.reset();
      dom.taskIdInput.value = "";
      dom.taskDeadlineInput.value = presetDate || getTodayString();

      const mediumRadio = dom.taskForm.querySelector(
        'input[name="taskPriority"][value="medium"]'
      );
      if (mediumRadio) mediumRadio.checked = true;
    }

    dom.taskModal.hidden = false;
    dom.taskModal.setAttribute("aria-hidden", "false");
    dom.taskTitleInput.focus();
  }

  function closeTaskModal() {
    dom.taskModal.hidden = true;
    dom.taskModal.setAttribute("aria-hidden", "true");
    clearTaskFormErrors();
  }

  function clearTaskFormErrors() {
    dom.titleError.textContent = "";
    dom.subjectFieldError.textContent = "";
    dom.deadlineError.textContent = "";
  }

  /**
   * Opens a confirmation dialog before destructive or bulk actions.
   */
  function openConfirmModal(title, message, confirmLabel, onConfirm, isDestructive = true) {
    dom.confirmTitle.textContent = title;
    dom.confirmMessage.textContent = message;
    dom.confirmOkBtn.textContent = confirmLabel;
    dom.confirmOkBtn.classList.toggle("btn-danger", isDestructive);
    dom.confirmOkBtn.classList.toggle("btn-primary", !isDestructive);
    state.confirmCallback = onConfirm;

    dom.confirmModal.hidden = false;
    dom.confirmModal.setAttribute("aria-hidden", "false");
    dom.confirmOkBtn.focus();
  }

  function closeConfirmModal() {
    dom.confirmModal.hidden = true;
    dom.confirmModal.setAttribute("aria-hidden", "true");
    state.confirmCallback = null;
  }

  /**
   * Displays a temporary feedback toast message.
   */
  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.hidden = false;

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
    }, 2800);
  }

  // --------------------------------------------------------------------------
  // Task & Subject Mutations
  // --------------------------------------------------------------------------

  /**
   * Validates and saves a new or edited study task.
   */
  function handleTaskFormSubmit(event) {
    event.preventDefault();
    clearTaskFormErrors();

    const id = dom.taskIdInput.value.trim();
    const title = dom.taskTitleInput.value.trim();
    const subject = dom.taskSubjectInput.value.trim();
    const deadline = dom.taskDeadlineInput.value.trim();
    const notes = dom.taskNotesInput.value.trim();
    const priorityEl = dom.taskForm.querySelector('input[name="taskPriority"]:checked');
    const priority = priorityEl ? priorityEl.value : "medium";

    let isValid = true;

    if (title.length < 2) {
      dom.titleError.textContent = "Please enter a task title (at least 2 characters).";
      isValid = false;
    }

    if (!subject) {
      dom.subjectFieldError.textContent = "Please select a subject.";
      isValid = false;
    }

    if (!deadline || !parseLocalDate(deadline)) {
      dom.deadlineError.textContent = "Please choose a valid deadline date.";
      isValid = false;
    }

    if (!isValid) return;

    if (id) {
      const index = state.tasks.findIndex((t) => t.id === id);
      if (index !== -1) {
        state.tasks[index] = {
          ...state.tasks[index],
          title,
          subject,
          deadline,
          priority,
          notes
        };
        showToast("Study task updated.");
      }
    } else {
      state.tasks.unshift({
        id: generateId(),
        title,
        subject,
        deadline,
        priority,
        notes,
        completed: false,
        createdAt: Date.now()
      });
      showToast("Study task added.");
    }

    persistState();
    renderAll();
    closeTaskModal();
  }

  function toggleTaskCompletion(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    task.completed = !task.completed;
    persistState();
    renderAll();
    showToast(task.completed ? "Task marked as completed!" : "Task marked as pending.");
  }

  function requestDeleteTask(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    openConfirmModal(
      "Delete Study Task",
      `Are you sure you want to delete "${task.title}"? This action cannot be undone.`,
      "Delete",
      () => {
        state.tasks = state.tasks.filter((t) => t.id !== taskId);
        persistState();
        renderAll();
        showToast("Task deleted.");
      }
    );
  }

  function handleAddSubjectSubmit(event) {
    event.preventDefault();
    dom.subjectError.textContent = "";

    const name = dom.newSubjectInput.value.trim();
    if (name.length < 2) {
      dom.subjectError.textContent = "Subject name must be at least 2 characters.";
      return;
    }

    const exists = state.subjects.some(
      (s) => s.name.toLowerCase() === name.toLowerCase()
    );
    if (exists) {
      dom.subjectError.textContent = "This subject already exists.";
      return;
    }

    const color = SUBJECT_COLORS[state.subjects.length % SUBJECT_COLORS.length];
    state.subjects.push({ name, color });
    dom.newSubjectInput.value = "";

    persistState();
    renderAll();
    showToast(`Added subject "${name}".`);
  }

  function removeSubject(subjectName) {
    const hasTasks = state.tasks.some((t) => t.subject === subjectName);
    if (hasTasks) {
      showToast(`Cannot remove "${subjectName}" while tasks are assigned to it.`);
      return;
    }

    if (state.subjects.length <= 1) {
      showToast("Keep at least one subject available.");
      return;
    }

    openConfirmModal(
      "Remove Subject",
      `Remove "${subjectName}" from your subjects list?`,
      "Remove",
      () => {
        state.subjects = state.subjects.filter((s) => s.name !== subjectName);
        persistState();
        renderAll();
        showToast(`Removed "${subjectName}".`);
      }
    );
  }

  // --------------------------------------------------------------------------
  // Event Listeners Setup
  // --------------------------------------------------------------------------

  function bindEvents() {
    // Sidebar and Mobile Navigation
    dom.navItems.forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    // Quick jump links on Dashboard cards
    document.querySelectorAll("[data-jump-view]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.jumpView));
    });

    // Open Add Task Modal buttons
    dom.sidebarAddTaskBtn.addEventListener("click", () => openTaskModal());
    dom.headerAddTaskBtn.addEventListener("click", () => openTaskModal());
    dom.closeTaskModalBtn.addEventListener("click", closeTaskModal);
    dom.cancelTaskBtn.addEventListener("click", closeTaskModal);

    // Close modals when clicking backdrop or pressing Escape
    dom.taskModal.addEventListener("click", (e) => {
      if (e.target === dom.taskModal) closeTaskModal();
    });

    dom.confirmModal.addEventListener("click", (e) => {
      if (e.target === dom.confirmModal) closeConfirmModal();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!dom.taskModal.hidden) closeTaskModal();
        if (!dom.confirmModal.hidden) closeConfirmModal();
      }
    });

    // Form Submissions
    dom.taskForm.addEventListener("submit", handleTaskFormSubmit);
    dom.addSubjectForm.addEventListener("submit", handleAddSubjectSubmit);

    // Confirm Modal Buttons
    dom.confirmCancelBtn.addEventListener("click", closeConfirmModal);
    dom.confirmOkBtn.addEventListener("click", () => {
      if (typeof state.confirmCallback === "function") {
        state.confirmCallback();
      }
      closeConfirmModal();
    });

    // Search & Filter Controls
    dom.searchInput.addEventListener("input", (e) => {
      state.filters.search = e.target.value;
      renderAllTasksView();
    });

    dom.filterStatus.addEventListener("change", (e) => {
      state.filters.status = e.target.value;
      renderAllTasksView();
    });

    dom.filterSubject.addEventListener("change", (e) => {
      state.filters.subject = e.target.value;
      renderAllTasksView();
    });

    dom.filterPriority.addEventListener("change", (e) => {
      state.filters.priority = e.target.value;
      renderAllTasksView();
    });

    dom.sortTasks.addEventListener("change", (e) => {
      state.filters.sort = e.target.value;
      renderAllTasksView();
    });

    dom.clearFiltersBtn.addEventListener("click", () => {
      state.filters = {
        search: "",
        status: "all",
        subject: "all",
        priority: "all",
        sort: "deadline-asc"
      };
      dom.searchInput.value = "";
      dom.filterStatus.value = "all";
      dom.filterSubject.value = "all";
      dom.filterPriority.value = "all";
      dom.sortTasks.value = "deadline-asc";
      renderAllTasksView();
    });

    // Load Sample Tasks / Clear Completed
    dom.loadSampleBtn.addEventListener("click", () => {
      const addSamples = () => {
        // Ensure default subjects exist so sample tasks display cleanly
        DEFAULT_SUBJECTS.forEach((def) => {
          if (!state.subjects.some((s) => s.name === def.name)) {
            state.subjects.push({ ...def });
          }
        });
        state.tasks = [...createSampleTasks(), ...state.tasks];
        persistState();
        renderAll();
        showToast("Sample study tasks added.");
      };

      if (state.tasks.length > 0) {
        openConfirmModal(
          "Add Sample Study Tasks",
          "This will add 5 sample study tasks alongside your existing tasks.",
          "Add Samples",
          addSamples,
          false
        );
      } else {
        addSamples();
      }
    });

    dom.clearCompletedBtn.addEventListener("click", () => {
      const completedCount = state.tasks.filter((t) => t.completed).length;
      if (completedCount === 0) return;

      openConfirmModal(
        "Clear Completed Tasks",
        `Remove ${completedCount} completed ${completedCount === 1 ? "task" : "tasks"}?`,
        "Clear",
        () => {
          state.tasks = state.tasks.filter((t) => !t.completed);
          persistState();
          renderAll();
          showToast("Completed tasks cleared.");
        }
      );
    });

    // Weekly Schedule Navigation
    dom.prevWeekBtn.addEventListener("click", () => {
      state.weekOffset -= 1;
      renderWeeklySchedule();
    });

    dom.currentWeekBtn.addEventListener("click", () => {
      state.weekOffset = 0;
      renderWeeklySchedule();
    });

    dom.nextWeekBtn.addEventListener("click", () => {
      state.weekOffset += 1;
      renderWeeklySchedule();
    });

    // Delegated Click Events for Dynamic Lists & Cards
    document.getElementById("mainContent").addEventListener("click", (e) => {
      const target = e.target.closest("[data-action]");
      if (!target) return;

      const action = target.dataset.action;
      const id = target.dataset.id;

      if (action === "toggle" && id) {
        toggleTaskCompletion(id);
      } else if (action === "edit" && id) {
        openTaskModal(id);
      } else if (action === "delete" && id) {
        requestDeleteTask(id);
      } else if (action === "open-add") {
        openTaskModal();
      } else if (action === "add-on-date") {
        openTaskModal(null, target.dataset.date);
      } else if (action === "reset-filters") {
        dom.clearFiltersBtn.click();
      } else if (action === "delete-subject") {
        removeSubject(target.dataset.subject);
      } else if (action === "filter-by-subject") {
        state.filters.search = "";
        state.filters.status = "all";
        state.filters.priority = "all";
        state.filters.subject = target.dataset.subject;
        dom.searchInput.value = "";
        dom.filterStatus.value = "all";
        dom.filterPriority.value = "all";
        dom.filterSubject.value = target.dataset.subject;
        switchView("tasks");
        renderAllTasksView();
      }
    });
  }

  // --------------------------------------------------------------------------
  // Bootstrap Application
  // --------------------------------------------------------------------------
  initializeData();
  bindEvents();
  renderAll();
})();
