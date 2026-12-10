# Student Study Planner

A clean, modern, and beginner-friendly **Student Study Planner** web application built with pure **HTML5**, **CSS3**, and **Vanilla JavaScript** using **Browser Local Storage** for data persistence.

---

## Features

- **Study Dashboard**: At-a-glance summary cards for **Total**, **Completed**, **Pending**, and **Overdue** tasks.
- **Visual Progress Indicators**:
  - SVG completion donut chart showing overall progress.
  - Priority progress breakdown (High, Medium, Low).
  - Weekly workload bar chart (Monday–Sunday).
  - Subject-by-subject completion bars.
- **Full Task Management**:
  - Add new study tasks with title, subject, deadline, priority, and optional notes.
  - Edit or delete existing tasks with input validation and confirmation dialogs.
  - Mark tasks as completed or pending from any view.
- **Weekly Study Schedule**: 7-day Monday–Sunday calendar grid with week navigation (`Prev`, `Today`, `Next`) and quick `+` buttons to schedule tasks on any date.
- **Subject Organization**: Pre-configured student subjects plus the ability to add custom subjects and view tasks filtered by subject.
- **Search, Filter & Sort**: Search by keyword and filter by status, subject, or priority, with sorting by deadline, priority, or newest added.
- **Local Storage Persistence**: All tasks and custom subjects are saved in `localStorage` so your study plan stays intact after refreshing or reopening the browser.
- **Responsive Design**: Desktop sidebar navigation, tablet-friendly grids, and a mobile bottom navigation bar.

---

## Project Structure

```text
student-study-planner/
├── index.html   # Semantic HTML5 layout, views, and task/confirmation modals
├── style.css    # Responsive CSS3 design system, cards, charts, and mobile nav
├── script.js    # Vanilla JavaScript state, CRUD logic, charts, and Local Storage
└── README.md    # Project overview and usage instructions
```

---

## Getting Started

1. Open the `student-study-planner` folder.
2. Double-click `index.html` to open it directly in any modern web browser (Chrome, Edge, Firefox, Safari).
3. No build step, server, or external dependencies are required.

On first launch, the planner loads 5 sample tasks across different subjects and deadlines so you can explore the dashboard and schedule right away. Any tasks you add, edit, complete, or delete are saved automatically in your browser's Local Storage.
