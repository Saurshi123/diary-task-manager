/* ============================================
   DIARY TASK MANAGER — CORE APPLICATION
   ============================================ */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, getDoc, onSnapshot, writeBatch, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ============================================
// CONFIGURATION
// ============================================
const FIREBASE_CONFIG = {
   apiKey: "AIzaSyBcQ62bSuNM6VieVi0yyOsnuK7h4ebuid0",
  authDomain: "diary-1c196.firebaseapp.com",
  projectId: "diary-1c196",
  storageBucket: "diary-1c196.firebasestorage.app",
  messagingSenderId: "865692665912",
  appId: "1:865692665912:web:cc2a17b134fd11bb93fecd"
};

// Initialize Firebase
const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

// ============================================
// STATE MANAGEMENT
// ============================================
const AppState = {
    user: null,
    isGuest: false,
    currentPage: 0,
    categories: [
        { id: 'work', name: 'Work', color: '#e74c3c', icon: '💼' },
        { id: 'unns', name: 'unn.space', color: '#9b59b6', icon: '🚀' },
        { id: 'home', name: 'Home', color: '#3498db', icon: '🏠' },
        { id: 'family', name: 'Family', color: '#2ecc71', icon: '❤️' },
        { id: 'finance', name: 'Finance', color: '#f39c12', icon: '💰' },
        { id: 'longterm', name: 'Long Term', color: '#1abc9c', icon: '🎯' }
    ],
    tasks: [],
    archive: [],
    settings: {
        theme: 'device', // device, neon, notepad
        notifications: true,
        voiceEnabled: true
    },
    unsyncedChanges: false,
    lastSync: null,
    isOnline: navigator.onLine
};

// ============================================
// CATEGORY ART SVGs (Minimalist Line Art)
// ============================================
const CATEGORY_ART = {
    work: `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="20" y="30" width="60" height="40" rx="4"/><path d="M30 30V25a5 5 0 0 1 5-5h30a5 5 0 0 1 5 5v5"/><line x1="35" y1="45" x2="65" y2="45"/><line x1="35" y1="55" x2="55" y2="55"/><circle cx="72" cy="65" r="3"/></svg>`,
    unns: `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="50" cy="50" r="25"/><path d="M50 25V15M50 85V75M25 50H15M85 50H75"/><circle cx="50" cy="50" r="8"/></svg>`,
    home: `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 50L50 20L80 50V80a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5V50Z"/><rect x="42" y="55" width="16" height="20" rx="2"/></svg>`,
    family: `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="35" cy="35" r="8"/><circle cx="65" cy="35" r="8"/><circle cx="50" cy="65" r="10"/><path d="M35 43v5a5 5 0 0 0 5 5h20a5 5 0 0 0 5-5v-5"/><path d="M50 75v10"/></svg>`,
    finance: `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="25" y="20" width="50" height="60" rx="4"/><path d="M35 35h30M35 45h20M35 55h25"/><text x="50" y="80" text-anchor="middle" font-size="14" font-family="serif">$</text></svg>`,
    longterm: `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="50" cy="50" r="30"/><path d="M50 20v30l20 10"/></svg>`
};

// ============================================
// UTILITY FUNCTIONS
// ============================================
const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2, 5);

const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const isOverdue = (deadline) => {
    if (!deadline) return false;
    return new Date(deadline) < new Date();
};

const showToast = (message, type = 'info') => {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    if (type === 'error') toast.style.background = '#e74c3c';
    if (type === 'success') toast.style.background = '#2ecc71';
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
};

const debounce = (fn, ms) => {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), ms);
    };
};

// ============================================
// LOCAL STORAGE
// ============================================
const Storage = {
    get(key) {
        try {
            return JSON.parse(localStorage.getItem(`diary_${key}`));
        } catch { return null; }
    },
    set(key, value) {
        localStorage.setItem(`diary_${key}`, JSON.stringify(value));
    },
    clear() {
        Object.keys(localStorage).forEach(k => {
            if (k.startsWith('diary_')) localStorage.removeItem(k);
        });
    }
};

// ============================================
// THEME MANAGEMENT
// ============================================
const ThemeManager = {
    init() {
        const saved = Storage.get('settings')?.theme || 'device';
        this.apply(saved);

        document.querySelectorAll('.theme-option').forEach(btn => {
            btn.addEventListener('click', () => {
                const theme = btn.dataset.theme;
                this.apply(theme);
                AppState.settings.theme = theme;
                Storage.set('settings', AppState.settings);
                document.querySelectorAll('.theme-option').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        // Set active button
        const activeBtn = document.querySelector(`[data-theme="${saved}"]`);
        if (activeBtn) {
            document.querySelectorAll('.theme-option').forEach(b => b.classList.remove('active'));
            activeBtn.classList.add('active');
        }
    },

    apply(theme) {
        document.documentElement.removeAttribute('data-theme');
        if (theme !== 'device') {
            document.documentElement.setAttribute('data-theme', theme);
        }

        // Set category accent colors for neon glow
        if (theme === 'neon') {
            AppState.categories.forEach(cat => {
                document.documentElement.style.setProperty(`--cat-${cat.id}`, cat.color);
            });
        }
    }
};

// ============================================
// TASK OPERATIONS
// ============================================
const TaskManager = {
    getTasksByCategory(catId) {
        return AppState.tasks.filter(t => t.category === catId && !t.archived);
    },

    getActiveTasks(catId) {
        return this.getTasksByCategory(catId)
            .filter(t => !['complete', 'purged'].includes(t.status))
            .sort((a, b) => {
                // Sort by deadline, then by created date
                if (a.deadline && b.deadline) return new Date(a.deadline) - new Date(b.deadline);
                if (a.deadline) return -1;
                if (b.deadline) return 1;
                return a.createdAt - b.createdAt;
            });
    },

    getHighlightTasks(catId) {
        const active = this.getActiveTasks(catId);
        return active.slice(0, 3);
    },

    getPipelineTasks(catId) {
        const active = this.getActiveTasks(catId);
        return active.slice(3);
    },

    createTask(data) {
        const task = {
            id: generateId(),
            name: data.name || 'Untitled Task',
            deadline: data.deadline || null,
            category: data.category || 'work',
            status: data.status || 'to_be_initiated',
            subtasks: data.subtasks || [{ id: generateId(), text: 'Get started', completed: false }],
            createdAt: Date.now(),
            updatedAt: Date.now(),
            archived: false,
            archivedAt: null,
            version: 1
        };
        AppState.tasks.push(task);
        this.save();
        return task;
    },

    updateTask(id, updates) {
        const idx = AppState.tasks.findIndex(t => t.id === id);
        if (idx === -1) return null;
        AppState.tasks[idx] = { ...AppState.tasks[idx], ...updates, updatedAt: Date.now(), version: (AppState.tasks[idx].version || 0) + 1 };

        // Auto-archive if complete or purged
        if (['complete', 'purged'].includes(updates.status)) {
            AppState.tasks[idx].archived = true;
            AppState.tasks[idx].archivedAt = Date.now();
            showToast('Task moved to archive', 'success');
        }

        this.save();
        return AppState.tasks[idx];
    },

    moveToArchive(id) {
        return this.updateTask(id, { status: 'purged', archived: true, archivedAt: Date.now() });
    },

    restoreFromArchive(id) {
        const idx = AppState.tasks.findIndex(t => t.id === id);
        if (idx === -1) return;
        AppState.tasks[idx].archived = false;
        AppState.tasks[idx].archivedAt = null;
        AppState.tasks[idx].status = 'to_be_initiated';
        this.save();
    },

    // Never truly delete — just mark as purged and archived
    deleteTask(id) {
        return this.moveToArchive(id);
    },

    save() {
        Storage.set('tasks', AppState.tasks);
        AppState.unsyncedChanges = true;
        if (AppState.user || AppState.isGuest) {
            SyncManager.sync();
        }
    },

    load() {
        const tasks = Storage.get('tasks') || [];
        AppState.tasks = tasks;
        return tasks;
    },

    // Voice parsing
    parseVoiceInput(text) {
        const lower = text.toLowerCase();
        let category = 'work';
        let name = text;
        let deadline = null;

        // Detect category
        const catMap = {
            'work': ['work', 'job', 'office', 'project'],
            'unns': ['unn', 'space', 'startup', 'business'],
            'home': ['home', 'house', 'clean', 'cook'],
            'family': ['family', 'mom', 'dad', 'kids', 'wife', 'husband'],
            'finance': ['finance', 'money', 'bank', 'invest', 'budget', 'tax'],
            'longterm': ['long term', 'future', 'goal', 'plan', 'dream']
        };

        for (const [cat, keywords] of Object.entries(catMap)) {
            if (keywords.some(k => lower.includes(k))) {
                category = cat;
                break;
            }
        }

        // Detect deadline patterns
        const today = new Date();
        if (lower.includes('tomorrow')) {
            const d = new Date(today);
            d.setDate(d.getDate() + 1);
            d.setHours(9, 0, 0, 0);
            deadline = d.toISOString();
        } else if (lower.includes('next week')) {
            const d = new Date(today);
            d.setDate(d.getDate() + 7);
            d.setHours(9, 0, 0, 0);
            deadline = d.toISOString();
        } else if (lower.includes('today')) {
            const d = new Date(today);
            d.setHours(17, 0, 0, 0);
            deadline = d.toISOString();
        }

        // Extract task name (remove category/deadline keywords)
        name = text.replace(/\b(work|home|family|finance|long term|tomorrow|today|next week|by|under|in)\b/gi, '').trim();
        name = name.replace(/\s+/g, ' ').trim();
        if (!name) name = 'New Task';

        return { name, category, deadline };
    }
};

// ============================================
// SYNC MANAGER (Firebase)
// ============================================
const SyncManager = {
    unsubscribe: null,

    async sync() {
        if (!AppState.user || !AppState.isOnline) return;

        try {
            const userDoc = doc(db, 'users', AppState.user.uid);
            const data = {
                tasks: AppState.tasks,
                categories: AppState.categories,
                settings: AppState.settings,
                lastUpdated: Date.now(),
                version: Date.now()
            };
            await setDoc(userDoc, data, { merge: true });
            AppState.lastSync = Date.now();
            AppState.unsyncedChanges = false;
            updateSyncStatus();
        } catch (err) {
            console.error('Sync failed:', err);
        }
    },

    async loadFromCloud() {
        if (!AppState.user) return;

        try {
            const userDoc = doc(db, 'users', AppState.user.uid);
            const snap = await getDoc(userDoc);
            if (snap.exists()) {
                const data = snap.data();
                if (data.tasks) {
                    // Merge strategy: keep local if newer
                    const localUpdated = Storage.get('lastLocalUpdate') || 0;
                    const cloudUpdated = data.lastUpdated || 0;

                    if (cloudUpdated > localUpdated) {
                        AppState.tasks = data.tasks;
                        Storage.set('tasks', data.tasks);
                        showToast('Data synced from cloud', 'success');
                    }
                }
                if (data.settings) {
                    AppState.settings = { ...AppState.settings, ...data.settings };
                    Storage.set('settings', AppState.settings);
                }
                if (data.categories && data.categories.length > AppState.categories.length) {
                    AppState.categories = data.categories;
                }
            }
        } catch (err) {
            console.error('Load from cloud failed:', err);
        }
    },

    setupRealtimeSync() {
        if (!AppState.user) return;

        if (this.unsubscribe) this.unsubscribe();

        const userDoc = doc(db, 'users', AppState.user.uid);
        this.unsubscribe = onSnapshot(userDoc, (snap) => {
            if (snap.exists()) {
                const data = snap.data();
                if (data.lastUpdated > (AppState.lastSync || 0)) {
                    // Remote update detected
                    if (data.tasks) {
                        AppState.tasks = data.tasks;
                        Storage.set('tasks', data.tasks);
                        UI.renderPages();
                    }
                }
            }
        });
    }
};

// ============================================
// UI RENDERING
// ============================================
const UI = {
    init() {
        this.renderPages();
        this.renderDots();
        this.renderCategoryTabs();
        this.setupGestures();
        this.setupModals();
        this.setupVoice();
        this.setupSettings();
        this.setupQR();
    },

    renderPages() {
        const wrapper = document.getElementById('pages-wrapper');
        wrapper.innerHTML = '';

        // Category pages + All Tasks page
        const pages = [...AppState.categories, { id: 'all', name: 'All Tasks', color: '#2c3e50', icon: '📋' }];

        pages.forEach((cat, idx) => {
            const page = document.createElement('div');
            page.className = `diary-page ${idx === AppState.currentPage ? 'active' : idx < AppState.currentPage ? 'prev' : 'next'}`;
            page.dataset.index = idx;
            page.dataset.category = cat.id;

            if (cat.id === 'all') {
                page.classList.add('all-tasks-page');
                page.innerHTML = this.renderAllTasksPage(cat);
            } else {
                page.innerHTML = this.renderCategoryPage(cat);
            }

            wrapper.appendChild(page);
        });

        this.updatePageVisibility();
    },

    renderCategoryPage(cat) {
        const highlightTasks = TaskManager.getHighlightTasks(cat.id);
        const pipelineTasks = TaskManager.getPipelineTasks(cat.id);
        const art = CATEGORY_ART[cat.id] || '';

        return `
            <div class="page-tab" style="background: ${cat.color}" data-cat="${cat.id}">
                ${cat.name}
            </div>
            <div class="category-art" style="color: ${cat.color}">${art}</div>
            <div class="page-header">
                <div class="page-title" style="color: ${cat.color}">${cat.icon} ${cat.name}</div>
                <div class="page-subtitle">Focus on your top 3</div>
            </div>
            <div class="page-content">
                <div class="section-header">
                    <span class="section-label">Top Priority</span>
                    <span class="section-count">${highlightTasks.length}/3</span>
                </div>
                ${highlightTasks.map(t => this.renderTaskCard(t, cat.color, true)).join('')}

                <div class="section-header">
                    <span class="section-label">Pipeline</span>
                    <span class="section-count">${pipelineTasks.length}</span>
                </div>
                ${pipelineTasks.map(t => this.renderTaskCard(t, cat.color, false)).join('')}

                <button class="btn-add-task" data-cat="${cat.id}">+ Add Task</button>
            </div>
        `;
    },

    renderAllTasksPage(cat) {
        let html = `
            <div class="page-tab" style="background: ${cat.color}">${cat.name}</div>
            <div class="page-header">
                <div class="page-title" style="color: ${cat.color}">${cat.icon} ${cat.name}</div>
                <div class="page-subtitle">Everything at a glance</div>
            </div>
            <div class="page-content">
        `;

        AppState.categories.forEach(c => {
            const tasks = TaskManager.getActiveTasks(c.id);
            const highlights = tasks.slice(0, 3);
            const pipeline = tasks.slice(3);

            html += `<div class="section-header"><span class="section-label" style="color: ${c.color}">${c.icon} ${c.name}</span></div>`;
            html += highlights.map(t => this.renderTaskCard(t, c.color, true)).join('');
            html += pipeline.map(t => this.renderTaskCard(t, c.color, false)).join('');
        });

        html += '</div>';
        return html;
    },

    renderTaskCard(task, color, isHighlight) {
        const subtasksDone = task.subtasks.filter(s => s.completed).length;
        const subtasksTotal = task.subtasks.length;
        const overdue = isOverdue(task.deadline);

        return `
            <div class="task-card ${isHighlight ? 'highlight' : 'pipeline'}" 
                 data-id="${task.id}" 
                 style="${isHighlight ? `border-left-color: ${color}` : ''}">
                <div class="task-name" style="${isHighlight ? `color: ${color}` : ''}">${task.name}</div>
                <div class="task-meta-row">
                    ${task.deadline ? `<span class="task-deadline" style="${overdue ? 'color: #e74c3c; font-weight: 600;' : ''}">📅 ${formatDate(task.deadline)}${overdue ? ' (Overdue)' : ''}</span>` : ''}
                    <span class="task-status-badge">${task.status.replace(/_/g, ' ')}</span>
                    <span>✓ ${subtasksDone}/${subtasksTotal}</span>
                </div>
                ${task.subtasks.length > 0 ? `
                    <div class="task-subtasks-preview">
                        ${task.subtasks.slice(0, 2).map(s => `<div class="subtask-preview ${s.completed ? 'done' : ''}">${s.completed ? '☑' : '☐'} ${s.text}</div>`).join('')}
                        ${task.subtasks.length > 2 ? `<div class="subtask-preview">+${task.subtasks.length - 2} more</div>` : ''}
                    </div>
                ` : ''}
            </div>
        `;
    },

    renderDots() {
        const container = document.getElementById('page-dots');
        const total = AppState.categories.length + 1;
        container.innerHTML = Array.from({ length: total }, (_, i) => 
            `<div class="dot ${i === AppState.currentPage ? 'active' : ''}" data-index="${i}"></div>`
        ).join('');
    },

    renderCategoryTabs() {
        const container = document.getElementById('category-tabs');
        container.innerHTML = AppState.categories.map((cat, i) => 
            `<div class="category-tab-mini ${i === AppState.currentPage ? 'active' : ''}" 
                  style="background: ${cat.color}" 
                  data-index="${i}">${cat.name}</div>`
        ).join('');
    },

    updatePageVisibility() {
        document.querySelectorAll('.diary-page').forEach((page, i) => {
            page.classList.remove('active', 'prev', 'next');
            if (i === AppState.currentPage) page.classList.add('active');
            else if (i < AppState.currentPage) page.classList.add('prev');
            else page.classList.add('next');
        });

        document.querySelectorAll('.dot').forEach((dot, i) => {
            dot.classList.toggle('active', i === AppState.currentPage);
        });

        document.querySelectorAll('.category-tab-mini').forEach((tab, i) => {
            tab.classList.toggle('active', i === AppState.currentPage);
        });
    },

    goToPage(index) {
        if (index < 0 || index >= AppState.categories.length + 1) return;

        const direction = index > AppState.currentPage ? 'left' : 'right';
        const pages = document.querySelectorAll('.diary-page');

        if (pages[AppState.currentPage]) {
            pages[AppState.currentPage].classList.add(direction === 'left' ? 'turning-left' : 'turning-right');
        }

        AppState.currentPage = index;

        setTimeout(() => {
            this.renderPages();
            pages.forEach(p => p.classList.remove('turning-left', 'turning-right'));
        }, 300);
    },

    // ============================================
    // GESTURES
    // ============================================
    setupGestures() {
        let startX = 0, startY = 0, startTime = 0;
        let isSwiping = false;

        const container = document.getElementById('diary-container');

        container.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            startTime = Date.now();
            isSwiping = true;
        }, { passive: true });

        container.addEventListener('touchmove', (e) => {
            if (!isSwiping) return;
            const dx = e.touches[0].clientX - startX;
            const dy = e.touches[0].clientY - startY;

            // If vertical scroll is dominant, cancel swipe
            if (Math.abs(dy) > Math.abs(dx) * 1.5) {
                isSwiping = false;
            }
        }, { passive: true });

        container.addEventListener('touchend', (e) => {
            if (!isSwiping) return;
            const dx = e.changedTouches[0].clientX - startX;
            const dt = Date.now() - startTime;

            // Swipe threshold: 50px or fast swipe
            if (Math.abs(dx) > 50 || (Math.abs(dx) > 20 && dt < 300)) {
                if (dx < 0) {
                    // Swipe left -> next page
                    this.goToPage(AppState.currentPage + 1);
                } else {
                    // Swipe right -> prev page
                    this.goToPage(AppState.currentPage - 1);
                }
            }
            isSwiping = false;
        });

        // Mouse drag for desktop
        let isDragging = false;
        container.addEventListener('mousedown', (e) => {
            startX = e.clientX;
            isDragging = true;
        });

        container.addEventListener('mouseup', (e) => {
            if (!isDragging) return;
            const dx = e.clientX - startX;
            if (Math.abs(dx) > 80) {
                if (dx < 0) this.goToPage(AppState.currentPage + 1);
                else this.goToPage(AppState.currentPage - 1);
            }
            isDragging = false;
        });

        // Click on dots
        document.getElementById('page-dots').addEventListener('click', (e) => {
            if (e.target.classList.contains('dot')) {
                this.goToPage(parseInt(e.target.dataset.index));
            }
        });

        // Click on category tabs
        document.getElementById('category-tabs').addEventListener('click', (e) => {
            if (e.target.classList.contains('category-tab-mini')) {
                this.goToPage(parseInt(e.target.dataset.index));
            }
        });

        // Click on page tabs
        document.getElementById('pages-wrapper').addEventListener('click', (e) => {
            if (e.target.classList.contains('page-tab')) {
                const catId = e.target.dataset.cat;
                const idx = AppState.categories.findIndex(c => c.id === catId);
                if (idx !== -1) this.goToPage(idx);
            }
        });
    },

    // ============================================
    // MODALS
    // ============================================
    setupModals() {
        // Task detail modal
        document.getElementById('pages-wrapper').addEventListener('click', (e) => {
            const card = e.target.closest('.task-card');
            if (card) {
                this.openTaskModal(card.dataset.id);
            }

            const addBtn = e.target.closest('.btn-add-task');
            if (addBtn) {
                this.openQuickAddModal(addBtn.dataset.cat);
            }
        });

        // Close modals
        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', () => this.closeAllModals());
        });

        document.getElementById('overlay').addEventListener('click', () => this.closeAllModals());

        // Save task
        document.getElementById('save-task-btn').addEventListener('click', () => this.saveTaskDetail());
        document.getElementById('archive-task-btn').addEventListener('click', () => this.archiveCurrentTask());

        // Subtasks
        document.getElementById('add-subtask-btn').addEventListener('click', () => this.addSubtaskField());
        document.getElementById('subtasks-list').addEventListener('click', (e) => {
            const checkbox = e.target.closest('.subtask-checkbox');
            if (checkbox) {
                checkbox.classList.toggle('checked');
                checkbox.textContent = checkbox.classList.contains('checked') ? '✓' : '';
                checkbox.nextElementSibling.classList.toggle('done');
            }
        });

        // Quick add
        document.getElementById('quick-save-btn').addEventListener('click', () => this.saveQuickAdd());
        document.getElementById('quick-add-subtask').addEventListener('click', () => this.addQuickSubtask());
    },

    currentTaskId: null,
    quickAddCategory: null,

    openTaskModal(taskId) {
        const task = AppState.tasks.find(t => t.id === taskId);
        if (!task) return;

        this.currentTaskId = taskId;
        const cat = AppState.categories.find(c => c.id === task.category);

        document.getElementById('task-name-input').value = task.name;
        document.getElementById('task-deadline').value = task.deadline ? task.deadline.slice(0, 16) : '';
        document.getElementById('task-status').value = task.status;

        const badge = document.querySelector('.task-category-badge');
        badge.textContent = cat ? cat.name : task.category;
        badge.style.background = cat ? cat.color : '#888';

        const subtasksList = document.getElementById('subtasks-list');
        subtasksList.innerHTML = task.subtasks.map(s => `
            <div class="subtask-item" data-id="${s.id}">
                <div class="subtask-checkbox ${s.completed ? 'checked' : ''}">${s.completed ? '✓' : ''}</div>
                <input type="text" class="subtask-text ${s.completed ? 'done' : ''}" value="${s.text}">
            </div>
        `).join('');

        this.openModal('task-modal');
    },

    saveTaskDetail() {
        if (!this.currentTaskId) return;

        const subtasks = [];
        document.querySelectorAll('#subtasks-list .subtask-item').forEach(item => {
            subtasks.push({
                id: item.dataset.id || generateId(),
                text: item.querySelector('.subtask-text').value,
                completed: item.querySelector('.subtask-checkbox').classList.contains('checked')
            });
        });

        TaskManager.updateTask(this.currentTaskId, {
            name: document.getElementById('task-name-input').value,
            deadline: document.getElementById('task-deadline').value || null,
            status: document.getElementById('task-status').value,
            subtasks
        });

        this.closeAllModals();
        this.renderPages();
        showToast('Task updated', 'success');
    },

    archiveCurrentTask() {
        if (!this.currentTaskId) return;
        TaskManager.moveToArchive(this.currentTaskId);
        this.closeAllModals();
        this.renderPages();
    },

    addSubtaskField() {
        const list = document.getElementById('subtasks-list');
        const div = document.createElement('div');
        div.className = 'subtask-item';
        div.dataset.id = generateId();
        div.innerHTML = `
            <div class="subtask-checkbox"></div>
            <input type="text" class="subtask-text" placeholder="New subtask...">
        `;
        list.appendChild(div);
    },

    openQuickAddModal(category) {
        this.quickAddCategory = category;
        document.getElementById('quick-task-name').value = '';
        document.getElementById('quick-task-deadline').value = '';
        document.getElementById('quick-subtasks').innerHTML = '';
        this.openModal('quick-add-modal');
    },

    saveQuickAdd() {
        const name = document.getElementById('quick-task-name').value.trim();
        if (!name) {
            showToast('Please enter a task name', 'error');
            return;
        }

        const subtasks = [];
        document.querySelectorAll('#quick-subtasks .subtask-item').forEach(item => {
            const text = item.querySelector('.subtask-text').value.trim();
            if (text) subtasks.push({ id: generateId(), text, completed: false });
        });

        TaskManager.createTask({
            name,
            category: this.quickAddCategory,
            deadline: document.getElementById('quick-task-deadline').value || null,
            subtasks: subtasks.length > 0 ? subtasks : undefined
        });

        this.closeAllModals();
        this.renderPages();
        showToast('Task added to diary', 'success');
    },

    addQuickSubtask() {
        const container = document.getElementById('quick-subtasks');
        const div = document.createElement('div');
        div.className = 'subtask-item';
        div.innerHTML = `
            <div class="subtask-checkbox"></div>
            <input type="text" class="subtask-text" placeholder="Subtask...">
        `;
        container.appendChild(div);
    },

    openModal(id) {
        document.getElementById('overlay').classList.add('active');
        document.getElementById(id).classList.add('active');
    },

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
        document.getElementById('settings-panel').classList.remove('active');
        document.getElementById('overlay').classList.remove('active');
    },

    // ============================================
    // VOICE INPUT
    // ============================================
    setupVoice() {
        const voiceBtn = document.getElementById('voice-btn');
        const stopBtn = document.getElementById('stop-voice-btn');
        const overlay = document.getElementById('voice-overlay');

        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            voiceBtn.style.display = 'none';
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        let recognition = null;

        voiceBtn.addEventListener('click', () => {
            recognition = new SpeechRecognition();
            recognition.continuous = false;
            recognition.interimResults = true;
            recognition.lang = 'en-US';

            overlay.classList.add('active');

            recognition.onresult = (e) => {
                const transcript = Array.from(e.results)
                    .map(r => r[0].transcript)
                    .join('');
                document.querySelector('.voice-text').textContent = transcript || 'Listening...';

                if (e.results[0].isFinal) {
                    this.processVoiceCommand(transcript);
                }
            };

            recognition.onerror = () => {
                overlay.classList.remove('active');
                showToast('Voice recognition failed', 'error');
            };

            recognition.onend = () => {
                overlay.classList.remove('active');
            };

            recognition.start();
        });

        stopBtn.addEventListener('click', () => {
            if (recognition) recognition.stop();
            overlay.classList.remove('active');
        });
    },

    processVoiceCommand(text) {
        const parsed = TaskManager.parseVoiceInput(text);

        // Check for edit commands
        const editMatch = text.match(/(?:edit|update|change)\s+(?:task\s+)?(.+?)(?:\s+to\s+)?(.+)?/i);
        if (editMatch) {
            const searchName = editMatch[1].trim();
            const task = AppState.tasks.find(t => t.name.toLowerCase().includes(searchName.toLowerCase()));
            if (task) {
                this.openTaskModal(task.id);
                showToast(`Found task: ${task.name}`);
                return;
            }
        }

        // Create new task
        const task = TaskManager.createTask(parsed);
        this.renderPages();
        showToast(`Added: ${task.name} under ${AppState.categories.find(c => c.id === task.category)?.name || task.category}`, 'success');
    },

    // ============================================
    // SETTINGS
    // ============================================
    setupSettings() {
        document.getElementById('menu-btn').addEventListener('click', () => {
            document.getElementById('settings-panel').classList.add('active');
            document.getElementById('overlay').classList.add('active');
        });

        document.getElementById('close-settings').addEventListener('click', () => this.closeAllModals());

        // Export JSON
        document.getElementById('export-json-btn').addEventListener('click', () => {
            const data = {
                tasks: AppState.tasks,
                categories: AppState.categories,
                settings: AppState.settings,
                exportedAt: new Date().toISOString(),
                version: '1.0'
            };
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `diary-export-${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            URL.revokeObjectURL(url);
            showToast('Data exported', 'success');
        });

        // Export PDF
        document.getElementById('export-pdf-btn').addEventListener('click', () => this.exportPDF());

        // Import
        document.getElementById('import-btn').addEventListener('click', () => {
            document.getElementById('import-file').click();
        });

        document.getElementById('import-file').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (ev) => {
                try {
                    const data = JSON.parse(ev.target.result);
                    if (data.tasks) {
                        AppState.tasks = data.tasks;
                        Storage.set('tasks', data.tasks);
                    }
                    if (data.categories) {
                        AppState.categories = data.categories;
                    }
                    if (data.settings) {
                        AppState.settings = { ...AppState.settings, ...data.settings };
                        Storage.set('settings', AppState.settings);
                    }
                    this.renderPages();
                    showToast('Data imported successfully', 'success');
                } catch (err) {
                    showToast('Invalid file format', 'error');
                }
            };
            reader.readAsText(file);
        });

        // View Archive
        document.getElementById('view-archive-btn').addEventListener('click', () => {
            this.renderArchive();
            this.openModal('archive-modal');
        });

        // Force Sync
        document.getElementById('force-sync-btn').addEventListener('click', () => {
            SyncManager.sync();
            showToast('Syncing...', 'success');
        });

        // Logout
        document.getElementById('logout-btn').addEventListener('click', async () => {
            if (AppState.user) {
                await signOut(auth);
            }
            AppState.user = null;
            AppState.isGuest = false;
            Storage.clear();
            location.reload();
        });

        // Clear Data
        document.getElementById('clear-data-btn').addEventListener('click', () => {
            if (confirm('This will clear ALL local data. Are you sure?')) {
                Storage.clear();
                AppState.tasks = [];
                this.renderPages();
                showToast('Local data cleared', 'success');
            }
        });
    },

    renderArchive() {
        const list = document.getElementById('archive-list');
        const archived = AppState.tasks.filter(t => t.archived).sort((a, b) => b.archivedAt - a.archivedAt);

        if (archived.length === 0) {
            list.innerHTML = '<p style="text-align: center; color: var(--pencil-grey); padding: 40px;">No archived tasks yet</p>';
            return;
        }

        list.innerHTML = archived.map(t => {
            const cat = AppState.categories.find(c => c.id === t.category);
            return `
                <div class="archive-item" data-id="${t.id}">
                    <div class="task-name" style="color: ${cat?.color || '#888'}">${t.name}</div>
                    <div class="archive-date">
                        ${cat?.icon || ''} ${cat?.name || t.category} · 
                        Archived ${new Date(t.archivedAt).toLocaleDateString()}
                    </div>
                </div>
            `;
        }).join('');
    },

    async exportPDF() {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        doc.setFont('helvetica');
        doc.setFontSize(20);
        doc.text('My Task Diary', 20, 20);
        doc.setFontSize(12);
        doc.text(`Exported: ${new Date().toLocaleDateString()}`, 20, 30);

        let y = 45;
        AppState.categories.forEach(cat => {
            const tasks = TaskManager.getTasksByCategory(cat.id);
            if (tasks.length === 0) return;

            doc.setFontSize(14);
            doc.setTextColor(cat.color);
            doc.text(`${cat.name}`, 20, y);
            y += 8;

            doc.setFontSize(10);
            doc.setTextColor(0);
            tasks.forEach(t => {
                if (y > 270) { doc.addPage(); y = 20; }
                const status = t.status.replace(/_/g, ' ');
                const done = t.subtasks.filter(s => s.completed).length;
                const total = t.subtasks.length;
                doc.text(`• ${t.name} [${status}] (${done}/${total})`, 25, y);
                y += 6;
            });
            y += 10;
        });

        doc.save(`diary-${new Date().toISOString().split('T')[0]}.pdf`);
        showToast('PDF exported', 'success');
    },

    // ============================================
    // QR SHARING
    // ============================================
    setupQR() {
        document.getElementById('qr-btn').addEventListener('click', () => {
            const url = window.location.href;
            document.getElementById('qr-url-text').textContent = url;

            const container = document.getElementById('qrcode');
            container.innerHTML = '';
            new QRCode(container, {
                text: url,
                width: 180,
                height: 180,
                colorDark: '#2c3e50',
                colorLight: '#ffffff',
                correctLevel: QRCode.CorrectLevel.H
            });

            this.openModal('qr-modal');
        });

        document.getElementById('copy-url-btn').addEventListener('click', () => {
            navigator.clipboard.writeText(window.location.href);
            showToast('Link copied to clipboard', 'success');
        });
    }
};

// ============================================
// AUTHENTICATION
// ============================================
const AuthManager = {
    init() {
        // Google Sign In
        document.getElementById('google-signin').addEventListener('click', () => {
            signInWithPopup(auth, provider).catch(err => {
                showToast('Sign in failed: ' + err.message, 'error');
            });
        });

        // Guest Mode
        document.getElementById('guest-mode').addEventListener('click', () => {
            AppState.isGuest = true;
            this.showApp();
            TaskManager.load();
            UI.init();
            showToast('Welcome, Guest! Data stays on this device.', 'success');
        });

        // Auth state listener
        onAuthStateChanged(auth, (user) => {
            if (user) {
                AppState.user = user;
                AppState.isGuest = false;
                this.showApp();
                TaskManager.load();
                SyncManager.loadFromCloud().then(() => {
                    UI.init();
                    SyncManager.setupRealtimeSync();
                });

                document.getElementById('user-info').innerHTML = `
                    <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
                        <img src="${user.photoURL || ''}" style="width: 40px; height: 40px; border-radius: 50%;" onerror="this.style.display='none'">
                        <div>
                            <div style="font-weight: 600;">${user.displayName || 'User'}</div>
                            <div style="font-size: 13px; color: var(--pencil-grey);">${user.email}</div>
                        </div>
                    </div>
                `;
            } else {
                // Show auth screen
                if (!AppState.isGuest) {
                    document.getElementById('auth-screen').classList.add('active');
                    document.getElementById('app-screen').classList.remove('active');
                }
            }
        });
    },

    showApp() {
        document.getElementById('auth-screen').classList.remove('active');
        document.getElementById('app-screen').classList.add('active');
    }
};

// ============================================
// SYNC STATUS
// ============================================
function updateSyncStatus() {
    const el = document.getElementById('sync-status');
    if (AppState.lastSync) {
        const date = new Date(AppState.lastSync);
        el.textContent = `Last synced: ${date.toLocaleTimeString()}`;
    } else {
        el.textContent = 'Last synced: Never';
    }
}

// ============================================
// ONLINE/OFFLINE HANDLING
// ============================================
window.addEventListener('online', () => {
    AppState.isOnline = true;
    showToast('Back online', 'success');
    if (AppState.user) SyncManager.sync();
});

window.addEventListener('offline', () => {
    AppState.isOnline = false;
    showToast('Offline mode — changes saved locally', 'info');
});

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    // Load settings
    const savedSettings = Storage.get('settings');
    if (savedSettings) AppState.settings = { ...AppState.settings, ...savedSettings };

    ThemeManager.init();
    AuthManager.init();

    // If returning user with data, show app
    const savedTasks = Storage.get('tasks');
    if (savedTasks && savedTasks.length > 0) {
        AppState.tasks = savedTasks;
    }

    // Demo data for first-time users
    if (!savedTasks || savedTasks.length === 0) {
        const demoTasks = [
            { name: 'Review Q3 project roadmap', category: 'work', deadline: new Date(Date.now() + 86400000 * 2).toISOString(), status: 'started', subtasks: [{ id: generateId(), text: 'Gather team feedback', completed: true }, { id: generateId(), text: 'Draft timeline', completed: false }] },
            { name: 'Call mom for her birthday', category: 'family', deadline: new Date(Date.now() + 86400000 * 5).toISOString(), status: 'to_be_initiated', subtasks: [{ id: generateId(), text: 'Buy gift', completed: false }] },
            { name: 'Set up investment account', category: 'finance', status: 'to_be_initiated', subtasks: [{ id: generateId(), text: 'Research brokers', completed: false }, { id: generateId(), text: 'Prepare documents', completed: false }] },
            { name: 'Clean garage', category: 'home', status: 'partially_done', subtasks: [{ id: generateId(), text: 'Sort boxes', completed: true }, { id: generateId(), text: 'Organize tools', completed: false }] },
            { name: 'Plan weekend trip', category: 'family', status: 'to_be_initiated', subtasks: [{ id: generateId(), text: 'Choose destination', completed: false }] },
            { name: 'Write blog post on AI', category: 'unns', status: 'started', subtasks: [{ id: generateId(), text: 'Outline ideas', completed: true }] }
        ];

        demoTasks.forEach(t => TaskManager.createTask(t));
    }
});

// Expose for debugging
window.AppState = AppState;
window.TaskManager = TaskManager;
window.UI = UI;
