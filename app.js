/**
 * AssetFlow — Minimalist Asset & Task Management System with Firebase Cloud Database
 * Features:
 * - Real-Time Google Firebase Firestore Cloud Sync (Accessible worldwide on any PC/device)
 * - Persistent Left Sidebar Navigation & Off-Canvas Mobile Drawer
 * - Store Account Date of Completion selection on task verification
 * - Custom Category & Custom Asset Condition Creation & Cloud Synchronization
 * - Admin Store Credentials Management (Add, Edit PIN, Delete Store Accounts)
 * - Strict Store Permissions (Store accounts cannot edit or reopen tasks; only mark done with date, photo & remarks, and add comments)
 * - Maintenance Cycle Automation & Dynamic Color Status Tracking (Overdue: Red, Due Today: Blue, Due Soon: Orange, Upcoming: Gray, Completed: Green)
 * - Admin Specific Next Maintenance Cycle Date scheduling with real-time status preview
 */

(function () {
  'use strict';

  // Dynamic Real-Time System Date & Time Engine
  function getSystemDate() {
    return new Date();
  }

  function getTodayStr() {
    const d = getSystemDate();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTodayDate() {
    return new Date(getTodayStr() + 'T00:00:00');
  }

  let TODAY_STR = getTodayStr();
  let TODAY = getTodayDate();
  let realtimeClockInterval = null;

  function updateRealtimeClockDisplay() {
    const now = getSystemDate();
    const currentTodayStr = getTodayStr();

    // Check if the calendar day rolled over (e.g. at midnight)
    if (currentTodayStr !== TODAY_STR) {
      TODAY_STR = currentTodayStr;
      TODAY = getTodayDate();

      if (typeof state !== 'undefined' && state && state.tasks) {
        state.tasks.forEach(t => {
          if (!t.completedAt) {
            t.status = calculateTaskStatus(t);
          }
        });
        if (typeof render === 'function') render();
      }
    }

    if (typeof el !== 'undefined' && el && el.currentDateDisplay) {
      const datePart = now.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
      const timePart = now.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      });
      el.currentDateDisplay.innerHTML = `${datePart} <span class="live-time-ticker">• ${timePart}</span>`;
    }
  }

  function startRealtimeSystemClock() {
    updateRealtimeClockDisplay();
    if (realtimeClockInterval) clearInterval(realtimeClockInterval);
    realtimeClockInterval = setInterval(updateRealtimeClockDisplay, 1000);
  }

  // Firebase Configuration
  const firebaseConfig = {
    apiKey: "AIzaSyARd5ueTOKiEk-HOLLM1G-hqQtuv_8KTe0",
    authDomain: "gitassetmanagement.firebaseapp.com",
    projectId: "gitassetmanagement",
    storageBucket: "gitassetmanagement.firebasestorage.app",
    messagingSenderId: "809200034755",
    appId: "1:809200034755:web:47e58e2b6dfcb0e7b8d376",
    measurementId: "G-TKR89Q3PWE"
  };

  // Initialize Firebase Cloud Firestore + Storage
  let db = null;
  let storage = null;
  let isFirebaseReady = false;

  try {
    if (typeof firebase !== 'undefined' && firebase.initializeApp) {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      db = firebase.firestore();
      if (typeof firebase.storage === 'function') {
        try {
          storage = firebase.storage();
        } catch (e) {
          console.warn('Firebase Storage init notice:', e);
        }
      }
      isFirebaseReady = true;
      console.log('Firebase Cloud Firestore Initialized Successfully');
    }
  } catch (err) {
    console.warn('Firebase init error, fallback to local storage:', err);
  }

  // Storage keys (Offline Cache / Local Backup)
  const STORAGE_KEY = 'assetflow_tasks_db_v4';
  const AUTH_STORAGE_KEY = 'assetflow_auth_session_v4';
  const STORES_STORAGE_KEY = 'assetflow_stores_db_v4';
  const CATEGORIES_STORAGE_KEY = 'assetflow_categories_db_v4';
  const CONDITIONS_STORAGE_KEY = 'assetflow_conditions_db_v4';
  const NOTIFICATIONS_STORAGE_KEY = 'assetflow_notifications_db_v4';

  // Default Categories
  const DEFAULT_CATEGORIES = [
    'Kitchen Equipment',
    'HVAC & Cooling',
    'POS & Tech',
    'Safety & Security',
    'Furniture & Fixtures',
    'Facility & Plumbing'
  ];

  // Default Asset Conditions
  const DEFAULT_CONDITIONS = [
    'Excellent',
    'Good',
    'Fair',
    'Needs Repair',
    'Critical'
  ];

  // Default Store Branches
  const DEFAULT_STORES = [
    { id: 'store-101', name: 'Store #101 - Main Branch', code: 'ST-101', manager: 'Alex Morgan (alex@store.com)', pin: '1234', createdAt: '2026-08-24T00:00:00.000Z' },
    { id: 'store-102', name: 'Store #102 - Downtown', code: 'ST-102', manager: 'Sarah Connor (sarah@store.com)', pin: '1234', createdAt: '2026-08-24T00:00:00.000Z' }
  ];
  const DEFAULT_TASKS = [];

  // Sample SVG Data URLs for 1-click test verification photos
  const SAMPLE_PHOTOS = {
    oven: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='380' viewBox='0 0 600 380'><rect width='600' height='380' fill='%231E293B'/><rect x='40' y='40' width='520' height='300' rx='12' fill='%23334155' stroke='%23475569' stroke-width='4'/><rect x='70' y='70' width='460' height='100' rx='6' fill='%230F172A'/><circle cx='480' cy='120' r='18' fill='%23EF4444'/><circle cx='430' cy='120' r='18' fill='%2310B981'/><rect x='70' y='190' width='460' height='120' rx='6' fill='%230F172A'/><text x='300' y='260' font-family='sans-serif' font-size='22' font-weight='bold' fill='%2310B981' text-anchor='middle'>VERIFIED: HEATING COIL CLEANED &amp; SEALED</text><text x='300' y='355' font-family='sans-serif' font-size='14' fill='%2394A3B8' text-anchor='middle'>Inspection Photo — Chamber Test Passed (350°C)</text></svg>`,
    clean: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='380' viewBox='0 0 600 380'><rect width='600' height='380' fill='%230F766E'/><rect x='40' y='40' width='520' height='300' rx='12' fill='%23115E59' stroke='%2314B8A6' stroke-width='4'/><circle cx='300' cy='160' r='60' fill='%23CCFBF1'/><path d='M280 160 L295 175 L325 145' stroke='%230F766E' stroke-width='10' fill='none' stroke-linecap='round' stroke-linejoin='round'/><text x='300' y='260' font-family='sans-serif' font-size='22' font-weight='bold' fill='%23FFFFFF' text-anchor='middle'>FILTER REPLACED &amp; SANITIZED</text><text x='300' y='290' font-family='sans-serif' font-size='14' fill='%2399F6E4' text-anchor='middle'>Cartridge Batch #OEM-2026-X • Pressure 4.2 Bar</text></svg>`,
    tech: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='380' viewBox='0 0 600 380'><rect width='600' height='380' fill='%231E1B4B'/><rect x='60' y='50' width='480' height='260' rx='12' fill='%23312E81' stroke='%236366F1' stroke-width='4'/><rect x='90' y='80' width='420' height='160' rx='6' fill='%230F172A'/><text x='300' y='150' font-family='monospace' font-size='20' fill='%2338BDF8' text-anchor='middle'>SYSTEM SELF-TEST: 100% OK</text><text x='300' y='180' font-family='monospace' font-size='14' fill='%23A5B4FC' text-anchor='middle'>Printer Head Clean • Scanner Latency 12ms</text><rect x='250' y='320' width='100' height='20' rx='4' fill='%234338CA'/></svg>`
  };

  // Application State
  let state = {
    auth: {
      isAuthenticated: false,
      role: 'admin',
      store: null,
      username: 'admin',
      displayName: 'Admin (Headquarters)'
    },
    authTab: 'store',
    categories: [],
    conditions: [],
    storeAccounts: [],
    tasks: [],
    notifications: [],
    filterStatus: 'all',
    filterStore: 'all',
    filterCategory: 'all',
    searchQuery: '',
    sortBy: 'urgency',
    viewMode: 'table',
    calendarYear: 2026,
    calendarMonth: 7,
    activeDrawerTaskId: null,
    drawerActiveTab: 'all',

    // Completion Modal State
    completingTaskId: null,
    completionAttachedImageData: null,
    completionAttachedImages: [],

    // Admin Edit Comment State
    editingCommentTaskId: null,
    editingCommentId: null,
    editCommentImageData: null,

    // Recycle Bin Active Tab
    recycleBinTab: 'tasks',

    // Bulk Actions Selection State
    selectedTaskIds: new Set()
  };

  // Helper: Format Date
  function formatDateDisplay(dateStr) {
    if (!dateStr) return '—';
    const cleanStr = String(dateStr).split('T')[0];
    const parts = cleanStr.split('-');
    if (parts.length !== 3) return dateStr;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatTimeDisplay(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' +
      d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }

  function escapeHTML(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Calculate status for any date string relative to reference date (August 24, 2026)
  function calculateDateStatus(dateStr) {
    if (!dateStr) return 'Upcoming';
    const cleanStr = String(dateStr).split('T')[0];
    const targetDate = new Date(cleanStr + 'T00:00:00');
    const diffTime = targetDate.getTime() - TODAY.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return 'Overdue';      // Red
    } else if (diffDays === 0) {
      return 'Due Today';    // Blue
    } else if (diffDays > 0 && diffDays <= 3) {
      return 'Due Soon';     // Orange
    } else {
      return 'Upcoming';     // Gray
    }
  }

  // Calculate task status based on scheduled due date and next recurring cycle
  function calculateTaskStatus(task) {
    if (!task) return 'Upcoming';
    if (task.status === 'Completed' && (!task.cycle || task.cycle === 'One-Time Inspection')) {
      return 'Completed';
    }
    return calculateDateStatus(task.dueDate);
  }

  // Get contextual display status for a task
  function getTaskDisplayStatus(task) {
    if (!task) return 'Upcoming';
    if (task.status === 'Completed' && (!task.cycle || task.cycle === 'One-Time Inspection')) {
      return 'Completed';
    }
    return calculateDateStatus(task.dueDate);
  }

  // Calculate Next Maintenance Cycle Due Date
  function calculateNextCycleDate(baseDateStr, cycle) {
    if (!baseDateStr || !cycle || cycle === 'One-Time Inspection') return null;
    const cleanStr = String(baseDateStr).split('T')[0];
    const parts = cleanStr.split('-');
    if (parts.length !== 3) return null;

    const base = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));

    switch (cycle) {
      case 'Weekly':
        base.setDate(base.getDate() + 7);
        break;
      case 'Bi-Weekly':
        base.setDate(base.getDate() + 14);
        break;
      case 'Monthly': {
        const expectedMonth = (base.getMonth() + 1) % 12;
        base.setMonth(base.getMonth() + 1);
        if (base.getMonth() !== expectedMonth) base.setDate(0);
        break;
      }
      case 'Quarterly':
      case 'Every 3 Months': {
        const expectedMonth = (base.getMonth() + 3) % 12;
        base.setMonth(base.getMonth() + 3);
        if (base.getMonth() !== expectedMonth) base.setDate(0);
        break;
      }
      case 'Semi-Annual':
      case 'Every 6 Months': {
        const expectedMonth = (base.getMonth() + 6) % 12;
        base.setMonth(base.getMonth() + 6);
        if (base.getMonth() !== expectedMonth) base.setDate(0);
        break;
      }
      case 'Every 9 Months': {
        const expectedMonth = (base.getMonth() + 9) % 12;
        base.setMonth(base.getMonth() + 9);
        if (base.getMonth() !== expectedMonth) base.setDate(0);
        break;
      }
      case 'Annual':
      case 'Every 12 Months':
        base.setFullYear(base.getFullYear() + 1);
        break;
      case 'Custom Scheduled Date':
        return null;
      default:
        return null;
    }

    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const d = String(base.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getStatusMeta(status) {
    switch (status) {
      case 'Overdue':
        return { label: 'Overdue', className: 'chip-overdue', dotClass: 'dot-overdue', rank: 1 };
      case 'Due Today':
        return { label: 'Due Today', className: 'chip-due-today', dotClass: 'dot-due-today', rank: 2 };
      case 'Due Soon':
        return { label: 'Due Soon', className: 'chip-due-soon', dotClass: 'dot-due-soon', rank: 3 };
      case 'Upcoming':
        return { label: 'Upcoming', className: 'chip-upcoming', dotClass: 'dot-upcoming', rank: 4 };
      case 'Completed':
        return { label: 'Completed', className: 'chip-completed', dotClass: 'dot-completed', rank: 5 };
      default:
        return { label: status, className: 'chip-upcoming', dotClass: 'dot-upcoming', rank: 99 };
    }
  }

  function getConditionClass(condition) {
    switch (condition) {
      case 'Excellent': return 'cond-excellent';
      case 'Good': return 'cond-good';
      case 'Fair': return 'cond-fair';
      case 'Needs Repair': return 'cond-repair';
      case 'Critical': return 'cond-critical';
      default: return 'cond-custom';
    }
  }

  function isAdmin() {
    return state.auth.role === 'admin';
  }

  function getCurrentUserLabel() {
    if (isAdmin()) return 'Admin (HQ Operations)';
    return state.auth.store || 'Store Account';
  }

  // =========================================================================
  // Safe LocalStorage Helpers & Firebase Cloud Database Synchronization
  // =========================================================================

  function safeSetStorage(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (e) {
      console.warn(`Could not save "${key}" to localStorage:`, e);
      return false;
    }
  }

  function stripHeavyImagesForCache(tasks) {
    return (tasks || []).map(task => {
      const cloned = { ...task };
      if (typeof cloned.proofImage === 'string' && cloned.proofImage.startsWith('data:image/') && cloned.proofImage.length > 2048) {
        cloned.proofImage = null;
      }
      if (Array.isArray(cloned.proofImages)) {
        delete cloned.proofImages;
      }
      if (Array.isArray(cloned.comments)) {
        cloned.comments = cloned.comments.map(c => {
          const cc = { ...c };
          if (typeof cc.proofImage === 'string' && cc.proofImage.startsWith('data:image/') && cc.proofImage.length > 2048) {
            cc.proofImage = null;
          }
          if (Array.isArray(cc.proofImages)) {
            delete cc.proofImages;
          }
          return cc;
        });
      }
      return cloned;
    });
  }

  function cacheTasksSafely(tasks) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks || []));
      return true;
    } catch (e) {
      console.warn('Tasks localStorage cache exceeded quota, falling back to lightweight cache:', e);
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stripHeavyImagesForCache(tasks)));
        return true;
      } catch (innerErr) {
        console.warn('Could not save lightweight tasks cache to localStorage:', innerErr);
        try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
        return false;
      }
    }
  }

  function stripUndefinedDeep(value) {
    if (Array.isArray(value)) {
      return value.map(item => stripUndefinedDeep(item));
    }
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      const out = {};
      Object.keys(value).forEach(k => {
        if (value[k] !== undefined) {
          out[k] = stripUndefinedDeep(value[k]);
        }
      });
      return out;
    }
    return value;
  }

  function generateUniqueCommentId() {
    return 'c-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
  }

  function getCloudSaveErrorMessage(err, actionLabel) {
    const errMsg = (err && err.message) ? err.message.toLowerCase() : '';
    if (errMsg.includes('size') || errMsg.includes('1048576') || errMsg.includes('exceeds')) {
      return `Could not ${actionLabel} because this task exceeds the cloud document size limit (1 MB). Try removing or using fewer photos.`;
    }
    return `Could not ${actionLabel} to Cloud. Please check your connection and try again.`;
  }

  function syncTaskToCloud(task) {
    if (!isFirebaseReady || !db || !task || !task.id) return Promise.resolve();
    const cleanTask = stripUndefinedDeep(task);
    return db.collection('tasks').doc(task.id).set(cleanTask).catch(err => {
      console.warn('Error saving task to Firebase:', err);
    });
  }

  function mutateTaskInCloud(taskId, mutatorFn, fallbackTask) {
    const applyLocally = () => {
      const idx = state.tasks.findIndex(t => t.id === taskId);
      const base = idx !== -1 ? state.tasks[idx] : fallbackTask;
      if (!base) return null;
      const cloned = JSON.parse(JSON.stringify(base));
      const updated = mutatorFn(cloned);
      if (updated === null) return null;
      const finalTask = updated || cloned;
      if (idx !== -1) state.tasks[idx] = finalTask;
      return finalTask;
    };

    if (!isFirebaseReady || !db) {
      return Promise.resolve(applyLocally());
    }

    const ref = db.collection('tasks').doc(taskId);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      let baseTask = snap.exists ? snap.data() : (fallbackTask ? JSON.parse(JSON.stringify(fallbackTask)) : null);
      if (!baseTask) return null;
      if (!baseTask.id) baseTask.id = taskId;

      const mutated = mutatorFn(baseTask);
      if (mutated === null) return null;
      const finalTask = stripUndefinedDeep(mutated || baseTask);

      tx.set(ref, finalTask);
      return finalTask;
    }).then((committedTask) => {
      if (committedTask) {
        const idx = state.tasks.findIndex(t => t.id === taskId);
        if (idx !== -1) {
          state.tasks[idx] = committedTask;
        }
      }
      return committedTask;
    });
  }

  function syncStoreToCloud(store) {
    if (!isFirebaseReady || !db) return;
    if (!store.id) {
      store.id = 'store-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    }
    db.collection('stores').doc(store.id).set(store).catch(err => {
      console.warn('Error saving store to Firebase:', err);
    });
  }

  function removeStoreFromCloud(storeId) {
    if (!isFirebaseReady || !db) return;
    db.collection('stores').doc(storeId).delete().catch(err => {
      console.warn('Error deleting store from Firebase:', err);
    });
  }

  function removeTaskFromCloud(taskId) {
    if (!isFirebaseReady || !db) return;
    db.collection('tasks').doc(taskId).delete().catch(err => {
      console.warn('Error deleting task from Firebase:', err);
    });
  }

  function syncMetadataToCloud() {
    if (!isFirebaseReady || !db) return;
    db.collection('settings').doc('metadata').set({
      categories: state.categories,
      conditions: state.conditions,
      updatedAt: new Date().toISOString()
    }).catch(err => {
      console.warn('Error saving metadata to Firebase:', err);
    });
  }

  // Listen to Real-time Cloud updates from Firebase
  function setupCloudRealtimeListeners() {
    if (!isFirebaseReady || !db) return;

    // 1. Live Stores Listener
    db.collection('stores').onSnapshot((snapshot) => {
      const cloudStores = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        if (data && data.name) {
          if (!data.id) data.id = doc.id;
          cloudStores.push(data);
        }
      });

      if (snapshot.empty && state.storeAccounts && state.storeAccounts.length > 0) {
        state.storeAccounts.forEach(s => syncStoreToCloud(s));
      } else if (!snapshot.empty && cloudStores.length > 0) {
        cloudStores.sort((a, b) => (a.createdAt || a.name || '').localeCompare(b.createdAt || b.name || ''));
        state.storeAccounts = cloudStores;
        safeSetStorage(STORES_STORAGE_KEY, JSON.stringify(state.storeAccounts));
        syncStoreOptions();
        renderStoreAccountsList();
        render();
      } else if (snapshot.empty && (!state.storeAccounts || state.storeAccounts.length === 0)) {
        state.storeAccounts = [...DEFAULT_STORES];
        state.storeAccounts.forEach(s => syncStoreToCloud(s));
        safeSetStorage(STORES_STORAGE_KEY, JSON.stringify(state.storeAccounts));
        syncStoreOptions();
        renderStoreAccountsList();
        render();
      }
    }, err => {
      console.warn('Stores realtime sync note:', err.message);
    });

    // 2. Live Tasks Listener
    db.collection('tasks').onSnapshot((snapshot) => {
      const cloudTasks = [];
      snapshot.forEach(doc => {
        const t = doc.data();
        // Recurring vs One-Time Maintenance status & cycle handling
        if (t.cycle && t.cycle !== 'One-Time Inspection') {
          if (t.comments && t.comments.length) {
            const latestVerif = [...t.comments].reverse().find(c => !c.isDeleted && (c.isVerification || (c.text && c.text.includes('Next Cycle Date:'))));
            if (latestVerif) {
              let expectedNext = latestVerif.nextCycleDueDate;
              if (!expectedNext && latestVerif.text) {
                const match = latestVerif.text.match(/Next Cycle Date:\s*([^\n\r]+)/i);
                if (match) {
                  const d = new Date(match[1].trim());
                  if (!isNaN(d.getTime())) {
                    const y = d.getFullYear();
                    const m = String(d.getMonth() + 1).padStart(2, '0');
                    const day = String(d.getDate()).padStart(2, '0');
                    expectedNext = `${y}-${m}-${day}`;
                  }
                }
              }
              if (expectedNext && t.dueDate > expectedNext) {
                t.dueDate = expectedNext;
                t.nextCycleDueDate = calculateNextCycleDate(expectedNext, t.cycle);
              }
            }
          }
          t.completedAt = null;
          t.completedBy = null;
          t.status = calculateDateStatus(t.dueDate);
          if (!t.nextCycleDueDate || t.nextCycleDueDate <= t.dueDate) {
            t.nextCycleDueDate = calculateNextCycleDate(t.dueDate, t.cycle);
          }
        } else {
          const hasVerification = Boolean(t.completedAt || (t.comments && t.comments.some(c => !c.isDeleted && (c.isVerification || (c.text && (c.text.includes('Task Completed') || c.text.includes('Task Completed on')))))));
          if (t.status === 'Completed' || hasVerification) {
            t.status = 'Completed';
            if (!t.completedAt) t.completedAt = TODAY_STR;
          } else {
            t.status = calculateDateStatus(t.dueDate);
          }
        }
        cloudTasks.push(t);
      });

      if (snapshot.empty && state.tasks && state.tasks.length > 0) {
        state.tasks.forEach(t => syncTaskToCloud(t));
      } else if (!snapshot.empty) {
        state.tasks = cloudTasks;
        state.tasks.forEach(t => {
          if (t.cycle && t.cycle !== 'One-Time Inspection' && t.dueDate) {
            if (!t.nextCycleDueDate || t.nextCycleDueDate <= t.dueDate) {
              t.nextCycleDueDate = calculateNextCycleDate(t.dueDate, t.cycle);
            }
          }
          if (t.proofImage && t.comments && t.comments.length) {
            const verifComment = [...t.comments].reverse().find(c => c.isVerification);
            if (verifComment && !verifComment.proofImage) {
              verifComment.proofImage = t.proofImage;
            }
          }
        });
        cacheTasksSafely(state.tasks);
        render();
      }
    }, err => {
      console.warn('Tasks realtime sync note:', err.message);
    });

    // 3. Live Metadata (Categories & Conditions) Listener
    db.collection('settings').doc('metadata').onSnapshot((doc) => {
      if (doc.exists) {
        const data = doc.data();
        if (data.categories && Array.isArray(data.categories)) {
          state.categories = data.categories;
          safeSetStorage(CATEGORIES_STORAGE_KEY, JSON.stringify(state.categories));
          syncCategoryOptions();
        }
        if (data.conditions && Array.isArray(data.conditions)) {
          state.conditions = data.conditions;
          safeSetStorage(CONDITIONS_STORAGE_KEY, JSON.stringify(state.conditions));
          syncConditionOptions();
        }
        render();
      } else {
        syncMetadataToCloud();
      }
    }, err => {
      console.warn('Metadata realtime sync note:', err.message);
    });

    // 4. Live Notifications Listener
    db.collection('notifications').orderBy('createdAt', 'desc').limit(40).onSnapshot((snapshot) => {
      const cloudNotifs = [];
      snapshot.forEach(doc => {
        const n = doc.data();
        if (!n.id) n.id = doc.id;
        cloudNotifs.push(n);
      });

      if (!snapshot.empty) {
        // Detect brand new notifications to show toast popup
        const currentIds = new Set((state.notifications || []).map(item => item.id));
        cloudNotifs.forEach(n => {
          if (!currentIds.has(n.id) && isNotificationRelevant(n) && n.sender !== getCurrentUserLabel()) {
            showToast(`🔔 ${n.title}: ${n.message}`);
          }
        });

        state.notifications = cloudNotifs;
        safeSetStorage(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(state.notifications));
        renderNotifications();
      }
    }, err => {
      console.warn('Notifications realtime sync note:', err.message);
    });
  }

  // Save to localStorage & Cloud
  function saveState() {
    safeSetStorage(AUTH_STORAGE_KEY, JSON.stringify(state.auth));
    safeSetStorage(STORES_STORAGE_KEY, JSON.stringify(state.storeAccounts));
    safeSetStorage(CATEGORIES_STORAGE_KEY, JSON.stringify(state.categories));
    safeSetStorage(CONDITIONS_STORAGE_KEY, JSON.stringify(state.conditions));
    safeSetStorage(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(state.notifications || []));
    cacheTasksSafely(state.tasks);
  }

  // Load initial state from storage
  function loadState() {
    try {
      const savedConditions = localStorage.getItem(CONDITIONS_STORAGE_KEY);
      if (savedConditions) {
        state.conditions = JSON.parse(savedConditions);
      } else {
        state.conditions = [...DEFAULT_CONDITIONS];
      }

      const savedCategories = localStorage.getItem(CATEGORIES_STORAGE_KEY);
      if (savedCategories) {
        state.categories = JSON.parse(savedCategories);
      } else {
        state.categories = [...DEFAULT_CATEGORIES];
      }

      const savedStores = localStorage.getItem(STORES_STORAGE_KEY);
      if (savedStores) {
        state.storeAccounts = JSON.parse(savedStores);
      }
      if (!state.storeAccounts || state.storeAccounts.length === 0) {
        state.storeAccounts = [...DEFAULT_STORES];
      }

      const savedAuth = localStorage.getItem(AUTH_STORAGE_KEY);
      if (savedAuth) {
        state.auth = JSON.parse(savedAuth);
      }

      const savedNotifications = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
      if (savedNotifications) {
        state.notifications = JSON.parse(savedNotifications);
      } else {
        state.notifications = [];
      }

      const rawTasks = localStorage.getItem(STORAGE_KEY);
      if (rawTasks) {
        state.tasks = JSON.parse(rawTasks);
      } else {
        state.tasks = [];
      }
    } catch (e) {
      console.warn('Error loading from localStorage, resetting to defaults', e);
      state.conditions = [...DEFAULT_CONDITIONS];
      state.categories = [...DEFAULT_CATEGORIES];
      state.storeAccounts = [];
      state.notifications = [];
      state.tasks = [];
    }

    state.tasks.forEach(t => {
      if (t.cycle && t.cycle !== 'One-Time Inspection') {
        if (t.comments && t.comments.length) {
          const latestVerif = [...t.comments].reverse().find(c => !c.isDeleted && (c.isVerification || (c.text && c.text.includes('Next Cycle Date:'))));
          if (latestVerif) {
            let expectedNext = latestVerif.nextCycleDueDate;
            if (!expectedNext && latestVerif.text) {
              const match = latestVerif.text.match(/Next Cycle Date:\s*([^\n\r]+)/i);
              if (match) {
                const d = new Date(match[1].trim());
                if (!isNaN(d.getTime())) {
                  const y = d.getFullYear();
                  const m = String(d.getMonth() + 1).padStart(2, '0');
                  const day = String(d.getDate()).padStart(2, '0');
                  expectedNext = `${y}-${m}-${day}`;
                }
              }
            }
            if (expectedNext && t.dueDate > expectedNext) {
              t.dueDate = expectedNext;
              t.nextCycleDueDate = calculateNextCycleDate(expectedNext, t.cycle);
            }
          }
        }
        t.completedAt = null;
        t.completedBy = null;
        t.status = calculateDateStatus(t.dueDate);
        if (!t.nextCycleDueDate || t.nextCycleDueDate <= t.dueDate) {
          t.nextCycleDueDate = calculateNextCycleDate(t.dueDate, t.cycle);
        }
      } else {
        const hasVerification = Boolean(t.completedAt || (t.comments && t.comments.some(c => !c.isDeleted && (c.isVerification || (c.text && (c.text.includes('Task Completed') || c.text.includes('Task Completed on')))))));
        if (t.status === 'Completed' || hasVerification) {
          t.status = 'Completed';
          if (!t.completedAt) t.completedAt = TODAY_STR;
        } else {
          t.status = calculateDateStatus(t.dueDate);
        }
      }

      if (t.proofImage && t.comments && t.comments.length) {
        const verifComment = [...t.comments].reverse().find(c => c.isVerification);
        if (verifComment && !verifComment.proofImage) {
          verifComment.proofImage = t.proofImage;
        }
      }
    });
    cacheTasksSafely(state.tasks);
  }

  // DOM Elements Cache
  const el = {
    authView: document.getElementById('auth-view'),
    appView: document.getElementById('app'),
    tabStoreLogin: document.getElementById('tab-store-login'),
    tabAdminLogin: document.getElementById('tab-admin-login'),
    loginForm: document.getElementById('login-form'),
    storeLoginFields: document.getElementById('store-login-fields'),
    adminLoginFields: document.getElementById('admin-login-fields'),
    loginStoreSelect: document.getElementById('login-store-select'),
    loginStorePin: document.getElementById('login-store-pin'),
    loginAdminUser: document.getElementById('login-admin-user'),
    loginAdminPassword: document.getElementById('login-admin-password'),
    loginErrorMsg: document.getElementById('login-error-msg'),

    // Sidebar & Navigation
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebar-backdrop'),
    btnToggleSidebar: document.getElementById('btn-toggle-sidebar'),
    btnCloseSidebar: document.getElementById('btn-close-sidebar'),
    mobileRoleDot: document.getElementById('mobile-role-dot'),
    userDisplayName: document.getElementById('user-display-name'),
    userRoleLabel: document.getElementById('user-role-label'),
    roleDot: document.getElementById('role-dot'),
    adminStoreSwitcherWrapper: document.getElementById('admin-store-switcher-wrapper'),
    adminStoreQuickSwitch: document.getElementById('admin-store-quick-switch'),
    btnManageStores: document.getElementById('btn-manage-stores'),
    btnLogout: document.getElementById('btn-logout'),
    btnCreateTask: document.getElementById('btn-create-task'),

    // Sidebar Badge Counts
    sideCountAll: document.getElementById('side-count-all'),
    sideCountOverdue: document.getElementById('side-count-overdue'),
    sideCountDueToday: document.getElementById('side-count-due-today'),
    sideCountDueSoon: document.getElementById('side-count-due-soon'),
    sideCountUpcoming: document.getElementById('side-count-upcoming'),
    sideCountCompleted: document.getElementById('side-count-completed'),
    sidebarLinks: document.querySelectorAll('.sidebar-link[data-sidebar-filter]'),

    viewTitle: document.getElementById('view-title'),
    viewCaption: document.getElementById('view-caption'),
    currentDateDisplay: document.getElementById('current-date-display'),

    // Notification Center
    btnNotificationBell: document.getElementById('btn-notification-bell'),
    notificationBadge: document.getElementById('notification-badge'),
    notificationDropdown: document.getElementById('notification-dropdown'),
    notificationUnreadPill: document.getElementById('notification-unread-pill'),
    notificationList: document.getElementById('notification-list'),
    btnMarkAllRead: document.getElementById('btn-mark-all-read'),
    btnClearNotifications: document.getElementById('btn-clear-notifications'),

    // KPI counters
    countAll: document.getElementById('count-all'),
    countOverdue: document.getElementById('count-overdue'),
    countDueToday: document.getElementById('count-due-today'),
    countDueSoon: document.getElementById('count-due-soon'),
    countUpcoming: document.getElementById('count-upcoming'),
    countCompleted: document.getElementById('count-completed'),
    kpiCards: document.querySelectorAll('.kpi-card'),

    // Filters
    searchInput: document.getElementById('search-input'),
    btnClearSearch: document.getElementById('btn-clear-search'),
    filterStoreWrapper: document.getElementById('filter-store-wrapper'),
    filterStore: document.getElementById('filter-store'),
    filterCategory: document.getElementById('filter-category'),
    sortSelect: document.getElementById('sort-select'),
    activeFiltersBar: document.getElementById('active-filters-bar'),
    activeStatusTag: document.getElementById('active-status-tag'),
    btnClearAllFilters: document.getElementById('btn-clear-all-filters'),

    // View toggles & Calendar
    viewToggleGrid: document.getElementById('view-toggle-grid'),
    viewToggleTable: document.getElementById('view-toggle-table'),
    viewToggleCalendar: document.getElementById('view-toggle-calendar'),
    taskGrid: document.getElementById('task-grid'),
    taskTableWrapper: document.getElementById('task-table-wrapper'),
    taskTableBody: document.getElementById('task-table-body'),

    // Bulk Actions Toolbar (Admin Only)
    bulkActionsToolbar: document.getElementById('bulk-actions-toolbar'),
    bulkSelectedCount: document.getElementById('bulk-selected-count'),
    btnBulkClearSelection: document.getElementById('btn-bulk-clear-selection'),
    bulkStatusSelect: document.getElementById('bulk-status-select'),
    btnBulkApplyStatus: document.getElementById('btn-bulk-apply-status'),
    btnBulkDelete: document.getElementById('btn-bulk-delete'),
    selectAllTasks: document.getElementById('select-all-tasks'),
    thSelectAll: document.getElementById('th-select-all'),
    taskCalendarWrapper: document.getElementById('task-calendar-wrapper'),
    calendarMonthTitle: document.getElementById('calendar-month-title'),
    btnCalendarPrev: document.getElementById('btn-calendar-prev'),
    btnCalendarToday: document.getElementById('btn-calendar-today'),
    btnCalendarNext: document.getElementById('btn-calendar-next'),
    calendarDaysGrid: document.getElementById('calendar-days-grid'),
    emptyState: document.getElementById('empty-state'),
    btnEmptyReset: document.getElementById('btn-empty-reset'),

    // Store Accounts Management Modal
    storeManagementModal: document.getElementById('store-management-modal'),
    btnStoreMgmtClose: document.getElementById('btn-store-mgmt-close'),
    btnStoreMgmtDone: document.getElementById('btn-store-mgmt-done'),
    storeAccountsTbody: document.getElementById('store-accounts-tbody'),
    addStoreForm: document.getElementById('add-store-form'),
    newStoreName: document.getElementById('new-store-name'),
    newStoreCode: document.getElementById('new-store-code'),
    newStoreManager: document.getElementById('new-store-manager'),
    newStorePin: document.getElementById('new-store-pin'),

    // Recycle Bin (Admin Only)
    btnRecycleBin: document.getElementById('btn-recycle-bin'),
    sideCountTrash: document.getElementById('side-count-trash'),
    btnOpenRecycleBin: document.getElementById('btn-open-recycle-bin'),
    filterItemRecycleBin: document.getElementById('filter-item-recycle-bin'),
    recycleBinToolbarCount: document.getElementById('recycle-bin-toolbar-count'),
    recycleBinModal: document.getElementById('recycle-bin-modal'),
    btnRecycleBinClose: document.getElementById('btn-recycle-bin-close'),
    btnRecycleBinDone: document.getElementById('btn-recycle-bin-done'),
    recycleBinTbody: document.getElementById('recycle-bin-tbody'),
    recycleBinThead: document.getElementById('recycle-bin-thead'),
    recycleBinCountBadge: document.getElementById('recycle-bin-count-badge'),
    tabTrashTasks: document.getElementById('tab-trash-tasks'),
    tabTrashComments: document.getElementById('tab-trash-comments'),
    trashTasksCount: document.getElementById('trash-tasks-count'),
    trashCommentsCount: document.getElementById('trash-comments-count'),
    btnRestoreAllTrash: document.getElementById('btn-restore-all-trash'),
    btnEmptyTrash: document.getElementById('btn-empty-trash'),

    // Admin Edit Remark / Replace Image Modal
    editCommentModal: document.getElementById('edit-comment-modal'),
    btnEditCommentClose: document.getElementById('btn-edit-comment-close'),
    btnEditCommentCancel: document.getElementById('btn-edit-comment-cancel'),
    editCommentForm: document.getElementById('edit-comment-form'),
    editCommentTaskId: document.getElementById('edit-comment-task-id'),
    editCommentId: document.getElementById('edit-comment-id'),
    editCommentAuthorLabel: document.getElementById('edit-comment-author-label'),
    editCommentTimeLabel: document.getElementById('edit-comment-time-label'),
    editCommentTextInput: document.getElementById('edit-comment-text-input'),
    editCommentImagePreviewWrapper: document.getElementById('edit-comment-image-preview-wrapper'),
    editCommentImagePreview: document.getElementById('edit-comment-image-preview'),
    btnEditCommentRemoveImage: document.getElementById('btn-edit-comment-remove-image'),
    editCommentUploadZone: document.getElementById('edit-comment-upload-zone'),
    editCommentFileInput: document.getElementById('edit-comment-file-input'),

    // Completion Verification Modal
    completionModal: document.getElementById('completion-modal'),
    completionModalTitle: document.getElementById('completion-modal-title'),
    btnCompletionModalClose: document.getElementById('btn-completion-modal-close'),
    btnCompletionModalCancel: document.getElementById('btn-completion-modal-cancel'),
    completionForm: document.getElementById('completion-form'),
    completionTaskId: document.getElementById('completion-task-id'),
    completionAssetName: document.getElementById('completion-asset-name'),
    completionAssetCategory: document.getElementById('completion-asset-category'),
    completionAssetLocation: document.getElementById('completion-asset-location'),
    completionStatusPill: document.getElementById('completion-status-pill'),
    completionDateInput: document.getElementById('completion-date-input'),
    completionStaffName: document.getElementById('completion-staff-name'),
    completionRemarksInput: document.getElementById('completion-remarks-input'),
    completionConditionSelect: document.getElementById('completion-condition-select'),
    imageUploadZone: document.getElementById('image-upload-zone'),
    completionImageFile: document.getElementById('completion-image-file'),
    uploadZonePrompt: document.getElementById('upload-zone-prompt'),
    imagePreviewContainer: document.getElementById('image-preview-container'),
    imagePreviewImg: document.getElementById('image-preview-img'),
    imagePreviewGrid: document.getElementById('image-preview-grid'),
    multiPreviewCount: document.getElementById('multi-preview-count'),
    btnAddMorePhotos: document.getElementById('btn-add-more-photos'),
    btnRemoveImage: document.getElementById('btn-remove-image'),

    // Modal: Create / Edit
    taskModal: document.getElementById('task-modal'),
    modalTitle: document.getElementById('modal-title'),
    btnModalClose: document.getElementById('btn-modal-close'),
    btnModalCancel: document.getElementById('btn-modal-cancel'),
    taskForm: document.getElementById('task-form'),
    formTaskId: document.getElementById('form-task-id'),
    formAssetName: document.getElementById('form-asset-name'),

    // Category controls
    formCategory: document.getElementById('form-category'),
    btnToggleCustomCategory: document.getElementById('btn-toggle-custom-category'),
    formCustomCategoryContainer: document.getElementById('form-custom-category-container'),
    formCustomCategoryInput: document.getElementById('form-custom-category-input'),
    btnSaveCustomCategory: document.getElementById('btn-save-custom-category'),
    btnCancelCustomCategory: document.getElementById('btn-cancel-custom-category'),

    // Condition controls
    formCondition: document.getElementById('form-condition'),
    btnToggleCustomCondition: document.getElementById('btn-toggle-custom-condition'),
    formCustomConditionContainer: document.getElementById('form-custom-condition-container'),
    formCustomConditionInput: document.getElementById('form-custom-condition-input'),
    btnSaveCustomCondition: document.getElementById('btn-save-custom-condition'),
    btnCancelCustomCondition: document.getElementById('btn-cancel-custom-condition'),

    formStore: document.getElementById('form-store'),
    formLocation: document.getElementById('form-location'),
    formDueDate: document.getElementById('form-due-date'),
    formCycle: document.getElementById('form-cycle'),
    formNextCycleDate: document.getElementById('form-next-cycle-date'),
    formNextCycleStatusPreview: document.getElementById('form-next-cycle-status-preview'),
    btnAutoCalcCycle: document.getElementById('btn-auto-calc-cycle'),
    formSerial: document.getElementById('form-serial'),
    formCost: document.getElementById('form-cost'),
    formPriority: document.getElementById('form-priority'),
    formStatusOverrideContainer: document.getElementById('form-status-override-container'),
    formStatusOverride: document.getElementById('form-status-override'),
    formDescription: document.getElementById('form-description'),

    // Comments & Activity Drawer
    commentsDrawer: document.getElementById('comments-drawer'),
    btnDrawerClose: document.getElementById('btn-drawer-close'),
    drawerAssetName: document.getElementById('drawer-asset-name'),
    drawerAssetMeta: document.getElementById('drawer-asset-meta'),
    drawerStatusBadge: document.getElementById('drawer-status-badge'),
    drawerDueBadge: document.getElementById('drawer-due-badge'),
    drawerConditionBadge: document.getElementById('drawer-condition-badge'),
    drawerCycleBadge: document.getElementById('drawer-cycle-badge'),
    drawerInstructionsBox: document.getElementById('drawer-instructions-box'),
    drawerInstructionsToggle: document.getElementById('drawer-instructions-toggle'),
    drawerInstructionsContent: document.getElementById('drawer-instructions-content'),
    drawerInstructionsText: document.getElementById('drawer-instructions-text'),
    tabAllCount: document.getElementById('tab-all-count'),
    tabPhotosCount: document.getElementById('tab-photos-count'),
    tabRemarksCount: document.getElementById('tab-remarks-count'),
    drawerViewTimeline: document.getElementById('drawer-view-timeline'),
    drawerViewPhotos: document.getElementById('drawer-view-photos'),
    photosGalleryGrid: document.getElementById('photos-gallery-grid'),
    drawerQuickChips: document.getElementById('drawer-quick-chips'),
    commentsList: document.getElementById('comments-list'),
    commentForm: document.getElementById('comment-form'),
    commentAuthorLabel: document.getElementById('comment-author-label'),
    commentInput: document.getElementById('comment-input'),

    // Lightbox Modal
    lightboxModal: document.getElementById('lightbox-modal'),
    lightboxImage: document.getElementById('lightbox-image'),
    lightboxCaption: document.getElementById('lightbox-caption'),
    btnLightboxClose: document.getElementById('btn-lightbox-close'),
    btnLightboxNewTab: document.getElementById('btn-lightbox-newtab'),

    // Confirmation Dialog Card Modal
    confirmModal: document.getElementById('confirm-modal'),
    confirmModalIcon: document.getElementById('confirm-modal-icon'),
    confirmModalTitle: document.getElementById('confirm-modal-title'),
    confirmModalMessage: document.getElementById('confirm-modal-message'),
    btnConfirmCancel: document.getElementById('btn-confirm-cancel'),
    btnConfirmOk: document.getElementById('btn-confirm-ok'),

    // Export Reports Modal
    btnOpenExport: document.getElementById('btn-open-export'),
    exportModal: document.getElementById('export-modal'),
    btnExportClose: document.getElementById('btn-export-close'),
    btnExportCancel: document.getElementById('btn-export-cancel'),
    exportScopeSelect: document.getElementById('export-scope-select'),
    exportTargetStore: document.getElementById('export-target-store'),
    exportItemCount: document.getElementById('export-item-count'),
    exportComplianceRate: document.getElementById('export-compliance-rate'),
    exportGeneratedBy: document.getElementById('export-generated-by'),
    btnExportPdf: document.getElementById('btn-export-pdf'),
    btnExportCsv: document.getElementById('btn-export-csv'),

    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message')
  };

  let toastTimeout = null;
  function showToast(message) {
    if (!el.toast) return;
    el.toastMessage.textContent = message;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 3500);
  }

  function showConfirmModal({ title, message, iconType = 'primary', okText = 'Confirm', okClass = 'btn-primary', onConfirm }) {
    if (!el.confirmModal) return;

    if (el.confirmModalTitle) el.confirmModalTitle.textContent = title;
    if (el.confirmModalMessage) el.confirmModalMessage.innerHTML = message;

    if (el.confirmModalIcon) {
      if (iconType === 'danger') {
        el.confirmModalIcon.className = 'confirm-modal-icon-wrapper danger';
        el.confirmModalIcon.innerHTML = `
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            <path d="M10 11v6"></path><path d="M14 11v6"></path>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
          </svg>
        `;
      } else {
        el.confirmModalIcon.className = 'confirm-modal-icon-wrapper';
        el.confirmModalIcon.innerHTML = `
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="1 4 1 10 7 10"></polyline>
            <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
          </svg>
        `;
      }
    }

    if (el.btnConfirmOk) {
      el.btnConfirmOk.textContent = okText;
      el.btnConfirmOk.className = `btn ${okClass}`;
      el.btnConfirmOk.onclick = () => {
        closeConfirmModal();
        if (typeof onConfirm === 'function') onConfirm();
      };
    }

    if (el.btnConfirmCancel) {
      el.btnConfirmCancel.onclick = () => {
        closeConfirmModal();
      };
    }

    el.confirmModal.classList.add('open');
    el.confirmModal.setAttribute('aria-hidden', 'false');
  }

  function closeConfirmModal() {
    if (!el.confirmModal) return;
    el.confirmModal.classList.remove('open');
    el.confirmModal.setAttribute('aria-hidden', 'true');
  }

  // =========================================================================
  // Multi-Account Real-Time Notification Center
  // =========================================================================

  function isNotificationRelevant(notif) {
    if (!notif) return false;
    if (isAdmin()) {
      return notif.target === 'admin' || notif.target === 'all';
    } else {
      const currentStore = state.auth.store;
      return notif.target === currentStore || notif.target === 'all';
    }
  }

  function sendAppNotification({ target, type, title, message, taskId, sender }) {
    const notif = {
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      target: target || 'all',
      type: type || 'task_updated',
      title: title || 'Task Alert',
      message: message || '',
      taskId: taskId || null,
      sender: sender || getCurrentUserLabel(),
      createdAt: new Date().toISOString(),
      readBy: []
    };

    state.notifications = state.notifications || [];
    state.notifications.unshift(notif);
    if (state.notifications.length > 50) state.notifications.pop();
    safeSetStorage(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(state.notifications));

    // Push to Firestore Cloud
    if (isFirebaseReady && db) {
      db.collection('notifications').doc(notif.id).set(notif).catch(e => console.warn('Notification sync note:', e));
    }

    renderNotifications();
  }

  function formatTimeAgo(isoStr) {
    if (!isoStr) return '';
    const diffMs = Date.now() - new Date(isoStr).getTime();
    const diffSec = Math.max(0, Math.floor(diffMs / 1000));
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  }

  function renderNotifications() {
    if (!el.notificationList) return;
    const userRoleOrStore = isAdmin() ? 'admin' : (state.auth.store || 'store');
    const relevantNotifs = (state.notifications || []).filter(isNotificationRelevant);

    const unreadNotifs = relevantNotifs.filter(n => !(n.readBy && n.readBy.includes(userRoleOrStore)));
    const unreadCount = unreadNotifs.length;

    if (el.notificationBadge) {
      if (unreadCount > 0) {
        el.notificationBadge.textContent = unreadCount > 9 ? '9+' : unreadCount;
        el.notificationBadge.classList.remove('hidden');
      } else {
        el.notificationBadge.classList.add('hidden');
      }
    }

    if (el.notificationUnreadPill) {
      el.notificationUnreadPill.textContent = `${unreadCount} new`;
    }

    if (relevantNotifs.length === 0) {
      el.notificationList.innerHTML = `
        <div class="notification-empty">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
          <span>No notifications yet</span>
        </div>
      `;
      return;
    }

    el.notificationList.innerHTML = relevantNotifs.map(n => {
      const isUnread = !(n.readBy && n.readBy.includes(userRoleOrStore));
      let iconClass = 'type-updated';
      let iconSvg = '📌';
      if (n.type === 'task_created') {
        iconClass = 'type-created';
        iconSvg = '➕';
      } else if (n.type === 'task_completed') {
        iconClass = 'type-completed';
        iconSvg = '✅';
      } else if (n.type === 'comment_added') {
        iconClass = 'type-comment';
        iconSvg = '💬';
      } else if (n.type === 'task_reopened') {
        iconClass = 'type-created';
        iconSvg = '🔄';
      }

      const timeAgo = formatTimeAgo(n.createdAt);

      return `
        <div class="notification-item ${isUnread ? 'unread' : ''}" onclick="window.assetApp.handleNotificationClick('${n.id}', '${n.taskId || ''}')">
          <div class="notification-icon-box ${iconClass}">${iconSvg}</div>
          <div class="notification-content">
            <div class="notification-item-title">${escapeHTML(n.title)}</div>
            <div class="notification-item-msg">${escapeHTML(n.message)}</div>
            <div class="notification-item-time">${timeAgo} • From ${escapeHTML(n.sender || 'System')}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function toggleNotificationDropdown() {
    if (!el.notificationDropdown) return;
    const isHidden = el.notificationDropdown.classList.contains('hidden');
    if (isHidden) {
      el.notificationDropdown.classList.remove('hidden');
      renderNotifications();
    } else {
      el.notificationDropdown.classList.add('hidden');
    }
  }

  function closeNotificationDropdown() {
    if (el.notificationDropdown) {
      el.notificationDropdown.classList.add('hidden');
    }
  }

  function markNotificationRead(notifId) {
    const notif = (state.notifications || []).find(n => n.id === notifId);
    if (!notif) return;
    const userRoleOrStore = isAdmin() ? 'admin' : (state.auth.store || 'store');
    notif.readBy = notif.readBy || [];
    if (!notif.readBy.includes(userRoleOrStore)) {
      notif.readBy.push(userRoleOrStore);
      safeSetStorage(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(state.notifications));
      if (isFirebaseReady && db) {
        db.collection('notifications').doc(notif.id).update({ readBy: notif.readBy }).catch(() => {});
      }
      renderNotifications();
    }
  }

  function markAllNotificationsRead() {
    const userRoleOrStore = isAdmin() ? 'admin' : (state.auth.store || 'store');
    (state.notifications || []).forEach(notif => {
      if (isNotificationRelevant(notif)) {
        notif.readBy = notif.readBy || [];
        if (!notif.readBy.includes(userRoleOrStore)) {
          notif.readBy.push(userRoleOrStore);
          if (isFirebaseReady && db) {
            db.collection('notifications').doc(notif.id).update({ readBy: notif.readBy }).catch(() => {});
          }
        }
      }
    });
    safeSetStorage(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(state.notifications));
    renderNotifications();
    showToast('All notifications marked as read');
  }

  function clearNotifications() {
    const userRoleOrStore = isAdmin() ? 'admin' : (state.auth.store || 'store');
    state.notifications = (state.notifications || []).filter(n => !isNotificationRelevant(n));
    safeSetStorage(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(state.notifications));
    renderNotifications();
    showToast('Notifications cleared');
  }

  function handleNotificationClick(notifId, taskId) {
    markNotificationRead(notifId);
    closeNotificationDropdown();
    if (taskId) {
      const task = state.tasks.find(t => t.id === taskId);
      if (task) {
        openCommentsDrawer(taskId);
      }
    }
  }

  // =========================================================================
  // 1-Click Audit & Compliance PDF and Excel/CSV Reports
  // =========================================================================

  function getExportDataset(scope = 'filtered') {
    const baseTasks = (isAdmin()
      ? state.tasks
      : state.tasks.filter(t => t.store === state.auth.store)).filter(t => !t.isDeleted);

    if (scope === 'filtered') {
      return getFilteredTasks();
    } else if (scope === 'completed') {
      return baseTasks.filter(t => t.status === 'Completed' || t.completedAt);
    } else if (scope === 'overdue') {
      return baseTasks.filter(t => t.status !== 'Completed' && !t.completedAt);
    }
    return baseTasks;
  }

  function updateExportPreview() {
    if (!el.exportModal) return;
    const scope = el.exportScopeSelect ? el.exportScopeSelect.value : 'filtered';
    const tasks = getExportDataset(scope);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'Completed' || t.completedAt).length;
    const rate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    if (el.exportItemCount) el.exportItemCount.textContent = `${totalTasks} items`;
    if (el.exportComplianceRate) el.exportComplianceRate.textContent = `${rate}% (${completedTasks} completed)`;
    if (el.exportTargetStore) {
      el.exportTargetStore.textContent = !isAdmin()
        ? state.auth.store
        : (state.filterStore === 'all' ? 'All Stores (Global)' : state.filterStore);
    }
    if (el.exportGeneratedBy) {
      el.exportGeneratedBy.textContent = getCurrentUserLabel();
    }
  }

  function openExportModal() {
    if (!el.exportModal) return;
    updateExportPreview();
    el.exportModal.classList.add('open');
    el.exportModal.setAttribute('aria-hidden', 'false');
  }

  function closeExportModal() {
    if (!el.exportModal) return;
    el.exportModal.classList.remove('open');
    el.exportModal.setAttribute('aria-hidden', 'true');
  }

  function exportToCSV() {
    const scope = el.exportScopeSelect ? el.exportScopeSelect.value : 'filtered';
    const tasks = getExportDataset(scope);

    if (tasks.length === 0) {
      alert('No tasks match the selected export scope.');
      return;
    }

    const headers = [
      'Task ID',
      'Asset Name',
      'Category',
      'Assigned Store',
      'Location',
      'Serial Number',
      'Maintenance Cycle',
      'Scheduled Due Date',
      'Completed Date',
      'Status',
      'Asset Condition',
      'Performed By (Staff Name)',
      'Estimated Value/Cost ($)',
      'Completion Remarks',
      'Verified Photo Evidence URL',
      'Total Remarks Logged'
    ];

    const rows = tasks.map(t => {
      const isComplete = t.status === 'Completed' || Boolean(t.completedAt);
      const commentsCount = (t.comments && t.comments.filter(c => !c.isDeleted).length) || 0;
      const latestPhoto = t.proofImage || (t.comments && [...t.comments].reverse().find(c => !c.isDeleted && c.proofImage)?.proofImage) || '';

      return [
        t.id,
        t.assetName,
        t.category,
        t.store,
        t.location,
        t.serialNumber || 'N/A',
        t.cycle,
        t.dueDate,
        t.completedAt || 'Pending',
        t.status,
        t.condition,
        t.completedBy || (isComplete ? 'Store Staff' : 'Not Completed'),
        t.estimatedCost != null ? `$${t.estimatedCost}` : '—',
        t.completionRemarks || '—',
        latestPhoto,
        commentsCount
      ].map(field => `"${String(field || '').replace(/"/g, '""')}"`);
    });

    const csvContent = '\uFEFF' + [headers.map(h => `"${h}"`).join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    const dateStamp = new Date().toISOString().split('T')[0];
    const storePrefix = !isAdmin() ? state.auth.store.replace(/\s+/g, '_') : 'AllStores';
    downloadLink.href = url;
    downloadLink.download = `AssetFlow_Audit_Report_${storePrefix}_${dateStamp}.csv`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(url);

    closeExportModal();
    showToast(`Downloaded CSV Audit Report (${tasks.length} items)`);
  }

  function generatePDFReport() {
    const scope = el.exportScopeSelect ? el.exportScopeSelect.value : 'filtered';
    const tasks = getExportDataset(scope);

    if (tasks.length === 0) {
      alert('No tasks match the selected export scope.');
      return;
    }

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'Completed' || t.completedAt).length;
    const overdueTasks = tasks.filter(t => t.status === 'Overdue').length;
    const complianceRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const excellentCount = tasks.filter(t => t.condition === 'Excellent').length;
    const goodCount = tasks.filter(t => t.condition === 'Good').length;
    const needsRepairCount = tasks.filter(t => t.condition === 'Needs Repair' || t.condition === 'Critical').length;

    const targetStoreText = !isAdmin() ? state.auth.store : (state.filterStore === 'all' ? 'All Stores (Global)' : state.filterStore);
    const dateFormatted = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

    let container = document.getElementById('audit-print-report-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'audit-print-report-container';
      document.body.appendChild(container);
    }

    const tableRowsHtml = tasks.map((t, idx) => {
      const isComplete = t.status === 'Completed' || Boolean(t.completedAt);
      const latestPhoto = t.proofImage || (t.comments && [...t.comments].reverse().find(c => !c.isDeleted && c.proofImage)?.proofImage) || '';
      const performer = t.completedBy || (isComplete ? 'Store Staff' : '—');
      const activeComments = (t.comments || []).filter(c => !c.isDeleted);
      const remarks = t.completionRemarks || (activeComments.length ? activeComments[activeComments.length - 1].text : '—');

      return `
        <tr>
          <td><strong>#${idx + 1}</strong></td>
          <td>
            <strong>${escapeHTML(t.assetName)}</strong>
            ${t.serialNumber ? `<br><small style="color: #64748B;">SN: ${escapeHTML(t.serialNumber)}</small>` : ''}
          </td>
          <td>${escapeHTML(t.category)}</td>
          <td>${escapeHTML(t.store)}<br><small style="color: #64748B;">${escapeHTML(t.location)}</small></td>
          <td>${escapeHTML(t.cycle)}</td>
          <td>${formatDateDisplay(t.dueDate)}</td>
          <td>${isComplete ? formatDateDisplay(t.completedAt) : '<span style="color: #DC2626;">Pending</span>'}</td>
          <td><strong style="color: #0F172A;">${escapeHTML(performer)}</strong></td>
          <td>
            <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-weight: 700; font-size: 10.5px; background: ${t.condition === 'Excellent' ? '#DCFCE7; color: #15803D' : (t.condition === 'Good' ? '#E0F2FE; color: #0369A1' : '#FEE2E2; color: #DC2626')};">
              ${escapeHTML(t.condition)}
            </span>
          </td>
          <td style="max-width: 180px; word-break: break-word;">${escapeHTML(remarks)}</td>
          <td style="text-align: center;">
            ${latestPhoto ? `<img src="${latestPhoto}" alt="Proof" class="audit-proof-thumb">` : '<span style="color: #94A3B8; font-size: 10px;">No photo</span>'}
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="audit-report-wrapper">
        <div class="audit-report-header">
          <div class="audit-report-brand">
            <div class="audit-report-brand-icon">AF</div>
            <div>
              <h1 class="audit-report-title">AssetFlow &bull; Maintenance &amp; Compliance Audit Report</h1>
              <p class="audit-report-subtitle">Official Equipment Preventive Maintenance Inspection Log &amp; Safety Compliance Record</p>
            </div>
          </div>
          <div class="audit-report-meta">
            <div><strong>Generated Date:</strong> ${dateFormatted}</div>
            <div><strong>Audited Facility:</strong> ${escapeHTML(targetStoreText)}</div>
            <div><strong>Report Generated By:</strong> ${escapeHTML(getCurrentUserLabel())}</div>
          </div>
        </div>

        <div class="audit-kpi-summary-box">
          <div class="audit-kpi-card">
            <div class="audit-kpi-label">Total Assets Inspected</div>
            <div class="audit-kpi-val">${totalTasks}</div>
          </div>
          <div class="audit-kpi-card">
            <div class="audit-kpi-label">Compliance / Completion Rate</div>
            <div class="audit-kpi-val" style="color: #10B981;">${complianceRate}%</div>
          </div>
          <div class="audit-kpi-card">
            <div class="audit-kpi-label">Overdue Maintenance</div>
            <div class="audit-kpi-val" style="color: ${overdueTasks > 0 ? '#DC2626' : '#10B981'};">${overdueTasks}</div>
          </div>
          <div class="audit-kpi-card">
            <div class="audit-kpi-label">Equipment Condition Rating</div>
            <div class="audit-kpi-val" style="font-size: 14px; margin-top: 6px;">
              <span style="color: #16A34A;">${excellentCount} Exc</span> &bull; 
              <span style="color: #0284C7;">${goodCount} Good</span> &bull; 
              <span style="color: #DC2626;">${needsRepairCount} Rep</span>
            </div>
          </div>
        </div>

        <table class="audit-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Asset &amp; Serial ID</th>
              <th>Category</th>
              <th>Store Location</th>
              <th>Cycle</th>
              <th>Scheduled</th>
              <th>Completed</th>
              <th>Performed By</th>
              <th>Condition</th>
              <th>Remarks / Work Done</th>
              <th>Proof Photo</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>

        <div class="audit-signoff-section">
          <div class="audit-signoff-box">
            <div class="audit-signoff-title">STORE MANAGER VERIFICATION SIGN-OFF</div>
            <div class="audit-signature-line"></div>
            <div class="audit-signature-meta">
              <span>Signature: __________________________</span>
              <span>Date: ____ / ____ / ________</span>
            </div>
          </div>
          <div class="audit-signoff-box">
            <div class="audit-signoff-title">COMPLIANCE AUDITOR / INSPECTOR SIGN-OFF</div>
            <div class="audit-signature-line"></div>
            <div class="audit-signature-meta">
              <span>Signature: __________________________</span>
              <span>Date: ____ / ____ / ________</span>
            </div>
          </div>
        </div>
      </div>
    `;

    closeExportModal();
    setTimeout(() => {
      window.print();
    }, 150);
  }

  // Populate dynamic store dropdowns
  function syncStoreOptions() {
    const storeNames = state.storeAccounts.map(s => s.name);

    if (storeNames.length === 0) {
      el.loginStoreSelect.innerHTML = `<option value="" disabled selected>No store branches configured</option>`;
      el.adminStoreQuickSwitch.innerHTML = `<option value="all">All Stores (Global)</option>`;
      el.filterStore.innerHTML = `<option value="all">All Stores</option>`;
      el.formStore.innerHTML = `<option value="" disabled selected>No stores available (Add store first)</option>`;
      return;
    }

    el.loginStoreSelect.innerHTML = storeNames.map(name =>
      `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`
    ).join('');

    el.adminStoreQuickSwitch.innerHTML = `
      <option value="all">All Stores (Global)</option>
      ${storeNames.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join('')}
    `;
    el.adminStoreQuickSwitch.value = state.filterStore;

    el.filterStore.innerHTML = `
      <option value="all">All Stores</option>
      ${storeNames.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join('')}
    `;
    el.filterStore.value = state.filterStore;

    el.formStore.innerHTML = `
      <option value="" disabled selected>Select Store Location...</option>
      ${storeNames.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join('')}
    `;
  }

  // Populate dynamic category options
  function syncCategoryOptions() {
    const currentFilter = el.filterCategory.value || 'all';
    el.filterCategory.innerHTML = `
      <option value="all">All Categories</option>
      ${state.categories.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('')}
    `;
    if (state.categories.includes(currentFilter) || currentFilter === 'all') {
      el.filterCategory.value = currentFilter;
    } else {
      el.filterCategory.value = 'all';
      state.filterCategory = 'all';
    }

    const currentFormVal = el.formCategory.value;
    el.formCategory.innerHTML = `
      <option value="" disabled selected>Select Category...</option>
      ${state.categories.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('')}
      <option value="__NEW_CUSTOM__">+ Add Custom Category...</option>
    `;
    if (currentFormVal && state.categories.includes(currentFormVal)) {
      el.formCategory.value = currentFormVal;
    }
  }

  function addCustomCategory(newCategoryName) {
    const trimmed = (newCategoryName || '').trim();
    if (!trimmed) {
      alert('Please enter a valid category name.');
      return false;
    }

    const existing = state.categories.find(c => c.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      el.formCategory.value = existing;
      showToast(`Selected existing category: ${existing}`);
      hideCustomCategoryInput();
      return true;
    }

    state.categories.push(trimmed);
    saveState();
    syncMetadataToCloud();
    syncCategoryOptions();
    el.formCategory.value = trimmed;
    hideCustomCategoryInput();
    showToast(`Added custom category: ${trimmed}`);
    return true;
  }

  function showCustomCategoryInput() {
    el.formCustomCategoryContainer.classList.remove('hidden');
    el.formCustomCategoryInput.value = '';
    el.formCustomCategoryInput.focus();
  }

  function hideCustomCategoryInput() {
    el.formCustomCategoryContainer.classList.add('hidden');
    el.formCustomCategoryInput.value = '';
    if (el.formCategory.value === '__NEW_CUSTOM__') {
      el.formCategory.value = state.categories[0] || '';
    }
  }

  // Populate dynamic condition options
  function syncConditionOptions() {
    const currentFormCond = el.formCondition.value;
    el.formCondition.innerHTML = `
      <option value="" disabled selected>Select Condition...</option>
      ${state.conditions.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('')}
      <option value="__NEW_CUSTOM_COND__">+ Add Custom Condition...</option>
    `;
    if (currentFormCond && state.conditions.includes(currentFormCond)) {
      el.formCondition.value = currentFormCond;
    } else {
      el.formCondition.value = state.conditions[0] || 'Good';
    }

    const currentCompCond = el.completionConditionSelect.value;
    el.completionConditionSelect.innerHTML = state.conditions.map(c =>
      `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`
    ).join('');
    if (currentCompCond && state.conditions.includes(currentCompCond)) {
      el.completionConditionSelect.value = currentCompCond;
    } else {
      el.completionConditionSelect.value = state.conditions[0] || 'Excellent';
    }
  }

  function addCustomCondition(newConditionName) {
    const trimmed = (newConditionName || '').trim();
    if (!trimmed) {
      alert('Please enter a valid condition name.');
      return false;
    }

    const existing = state.conditions.find(c => c.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      el.formCondition.value = existing;
      showToast(`Selected existing condition: ${existing}`);
      hideCustomConditionInput();
      return true;
    }

    state.conditions.push(trimmed);
    saveState();
    syncMetadataToCloud();
    syncConditionOptions();
    el.formCondition.value = trimmed;
    hideCustomConditionInput();
    showToast(`Added custom condition: ${trimmed}`);
    return true;
  }

  function showCustomConditionInput() {
    el.formCustomConditionContainer.classList.remove('hidden');
    el.formCustomConditionInput.value = '';
    el.formCustomConditionInput.focus();
  }

  function hideCustomConditionInput() {
    el.formCustomConditionContainer.classList.add('hidden');
    el.formCustomConditionInput.value = '';
    if (el.formCondition.value === '__NEW_CUSTOM_COND__') {
      el.formCondition.value = state.conditions[0] || '';
    }
  }

  // Filter tasks based on role, search, status, and dropdowns
  function getFilteredTasks() {
    return state.tasks.filter(task => {
      if (task.isDeleted) return false;
      if (!isAdmin()) {
        if (task.store !== state.auth.store) {
          return false;
        }
      }

      if (isAdmin() && state.filterStore !== 'all' && task.store !== state.filterStore) {
        return false;
      }

      const effectiveStatus = getTaskDisplayStatus(task);

      if (state.filterStatus !== 'all') {
        if (state.filterStatus === 'overdue' && effectiveStatus !== 'Overdue') return false;
        if (state.filterStatus === 'due-today' && effectiveStatus !== 'Due Today') return false;
        if (state.filterStatus === 'due-soon' && effectiveStatus !== 'Due Soon') return false;
        if (state.filterStatus === 'upcoming' && effectiveStatus !== 'Upcoming') return false;
      }

      if (state.filterCategory !== 'all' && task.category !== state.filterCategory) {
        return false;
      }

      if (state.searchQuery) {
        const q = state.searchQuery.toLowerCase();
        const matchName = (task.assetName || '').toLowerCase().includes(q);
        const matchSerial = (task.serialNumber || '').toLowerCase().includes(q);
        const matchStore = (task.store || '').toLowerCase().includes(q);
        const matchLocation = (task.location || '').toLowerCase().includes(q);
        const matchCategory = (task.category || '').toLowerCase().includes(q);
        const matchCondition = (task.condition || '').toLowerCase().includes(q);
        const matchDesc = (task.description || '').toLowerCase().includes(q);
        const matchRemarks = (task.completionRemarks || '').toLowerCase().includes(q);
        if (!matchName && !matchSerial && !matchStore && !matchLocation && !matchCategory && !matchCondition && !matchDesc && !matchRemarks) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (state.sortBy === 'custom') {
        return 0;
      } else if (state.sortBy === 'urgency') {
        const metaA = getStatusMeta(calculateTaskStatus(a));
        const metaB = getStatusMeta(calculateTaskStatus(b));
        if (metaA.rank !== metaB.rank) return metaA.rank - metaB.rank;
        return (a.dueDate || '').localeCompare(b.dueDate || '');
      } else if (state.sortBy === 'date-asc') {
        return (a.dueDate || '').localeCompare(b.dueDate || '');
      } else if (state.sortBy === 'date-desc') {
        return (b.dueDate || '').localeCompare(a.dueDate || '');
      } else if (state.sortBy === 'name-asc') {
        return (a.assetName || '').localeCompare(b.assetName || '');
      }
      return 0;
    });
  }

  // Update Header & KPI metrics & Sidebar
  function updateKPIsAndHeader() {
    const scopeTasks = state.tasks.filter(t => {
      if (t.isDeleted) return false;
      if (!isAdmin() && t.store !== state.auth.store) return false;
      if (isAdmin() && state.filterStore !== 'all' && t.store !== state.filterStore) return false;
      return true;
    });

    let total = scopeTasks.length;
    let overdue = 0;
    let dueToday = 0;
    let dueSoon = 0;
    let upcoming = 0;

    scopeTasks.forEach(t => {
      const effectiveStatus = getTaskDisplayStatus(t);
      if (effectiveStatus === 'Overdue') overdue++;
      else if (effectiveStatus === 'Due Today') dueToday++;
      else if (effectiveStatus === 'Due Soon') dueSoon++;
      else if (effectiveStatus === 'Upcoming') upcoming++;
    });

    // KPI Header counters
    if (el.countAll) el.countAll.textContent = total;
    if (el.countOverdue) el.countOverdue.textContent = overdue;
    if (el.countDueToday) el.countDueToday.textContent = dueToday;
    if (el.countDueSoon) el.countDueSoon.textContent = dueSoon;
    if (el.countUpcoming) el.countUpcoming.textContent = upcoming;

    // Sidebar Badge Counters
    if (el.sideCountAll) el.sideCountAll.textContent = total;
    if (el.sideCountOverdue) el.sideCountOverdue.textContent = overdue;
    if (el.sideCountDueToday) el.sideCountDueToday.textContent = dueToday;
    if (el.sideCountDueSoon) el.sideCountDueSoon.textContent = dueSoon;
    if (el.sideCountUpcoming) el.sideCountUpcoming.textContent = upcoming;

    el.kpiCards.forEach(card => {
      if (card.dataset.filterStatus === state.filterStatus) {
        card.classList.add('active');
      } else {
        card.classList.remove('active');
      }
    });

    // Sidebar link active state
    if (el.sidebarLinks) {
      el.sidebarLinks.forEach(link => {
        if (link.dataset.sidebarFilter === state.filterStatus) {
          link.classList.add('active');
        } else {
          link.classList.remove('active');
        }
      });
    }

    if (isAdmin()) {
      el.userDisplayName.textContent = 'Admin (Headquarters)';
      el.userRoleLabel.textContent = 'System Administrator';
      el.roleDot.style.backgroundColor = '#2563EB';
      if (el.mobileRoleDot) el.mobileRoleDot.style.backgroundColor = '#2563EB';
      el.adminStoreSwitcherWrapper.classList.remove('hidden');
      el.adminStoreQuickSwitch.value = state.filterStore;
      el.btnManageStores.classList.remove('hidden');
      if (el.btnRecycleBin) el.btnRecycleBin.classList.remove('hidden');
      if (el.filterItemRecycleBin) el.filterItemRecycleBin.classList.remove('hidden');
      el.btnCreateTask.classList.remove('hidden');
      el.filterStoreWrapper.classList.remove('hidden');

      const deletedTasksCount = state.tasks.filter(t => t.isDeleted).length;
      let deletedCommentsCount = 0;
      state.tasks.forEach(t => {
        (t.comments || []).forEach(c => {
          if (c.isDeleted) deletedCommentsCount++;
        });
      });
      const totalDeletedCount = deletedTasksCount + deletedCommentsCount;

      if (el.sideCountTrash) {
        el.sideCountTrash.textContent = totalDeletedCount;
        if (totalDeletedCount > 0) el.sideCountTrash.classList.remove('hidden');
        else el.sideCountTrash.classList.add('hidden');
      }
      if (el.recycleBinToolbarCount) {
        el.recycleBinToolbarCount.textContent = totalDeletedCount;
        if (totalDeletedCount > 0) el.recycleBinToolbarCount.classList.remove('hidden');
        else el.recycleBinToolbarCount.classList.add('hidden');
      }

      el.viewTitle.textContent = state.filterStore === 'all'
        ? 'All Stores Task Overview'
        : `${state.filterStore} — Tasks`;
      el.viewCaption.textContent = 'Admin Mode: Create, assign, edit, override status, manage store credentials, and review verification proofs in real-time.';
    } else {
      const storeName = state.auth.store || 'Store Account';
      const storeAccount = state.storeAccounts.find(s => s.name === storeName || s.code === storeName);

      const managerContact = (storeAccount && storeAccount.manager && storeAccount.manager.trim())
        ? storeAccount.manager.trim()
        : 'Store Staff / Operator';

      const storeCode = (storeAccount && storeAccount.code && storeAccount.code.trim())
        ? storeAccount.code.trim()
        : storeName;

      el.userDisplayName.textContent = managerContact;
      el.userRoleLabel.textContent = storeCode;
      el.roleDot.style.backgroundColor = '#10B981';
      if (el.mobileRoleDot) el.mobileRoleDot.style.backgroundColor = '#10B981';
      el.adminStoreSwitcherWrapper.classList.add('hidden');
      el.btnManageStores.classList.add('hidden');
      if (el.btnRecycleBin) el.btnRecycleBin.classList.add('hidden');
      if (el.filterItemRecycleBin) el.filterItemRecycleBin.classList.add('hidden');
      el.btnCreateTask.classList.add('hidden');
      el.filterStoreWrapper.classList.add('hidden');
      el.viewTitle.textContent = `${storeName} Workspace`;
      el.viewCaption.textContent = 'Store Mode: View assigned tasks, mark them complete with date, required photo proof & remarks, and post activity notes.';
    }

    if (state.filterStatus !== 'all') {
      el.activeFiltersBar.classList.remove('hidden');
      const meta = getStatusMeta(state.filterStatus === 'due-today' ? 'Due Today' : (state.filterStatus === 'due-soon' ? 'Due Soon' : (state.filterStatus.charAt(0).toUpperCase() + state.filterStatus.slice(1))));
      el.activeStatusTag.textContent = `Status: ${meta.label}`;
      el.activeStatusTag.className = `filter-pill ${meta.className}`;
    } else {
      el.activeFiltersBar.classList.add('hidden');
    }
  }

  // Render Task Grid Cards
  function renderGrid(tasks) {
    if (tasks.length === 0) {
      el.taskGrid.innerHTML = '';
      return;
    }

    el.taskGrid.innerHTML = tasks.map(task => {
      const status = getTaskDisplayStatus(task);
      const meta = getStatusMeta(status);
      const isComplete = (task.status === 'Completed' || Boolean(task.completedAt));
      const commentCount = (task.comments && task.comments.filter(c => !c.isDeleted).length) || 0;
      const condClass = getConditionClass(task.condition);

      const hasProof = Boolean(task.proofImage || (task.comments && task.comments.some(c => !c.isDeleted && c.proofImage)));
      const latestProof = task.proofImage || (task.comments && [...task.comments].reverse().find(c => !c.isDeleted && c.proofImage)?.proofImage);

      // Compute Next Maintenance Cycle indicator from specific scheduled date or cycle calculation
      let nextCycleMarkup = '';
      const nextCycleDate = (task.nextCycleDueDate && task.nextCycleDueDate > (task.dueDate || TODAY_STR))
        ? task.nextCycleDueDate
        : calculateNextCycleDate(task.dueDate || TODAY_STR, task.cycle);
      const hasNextCycle = Boolean(nextCycleDate && task.cycle !== 'One-Time Inspection');
      let nextMeta = null;

      if (hasNextCycle) {
        const nextStatus = calculateDateStatus(nextCycleDate);
        nextMeta = getStatusMeta(nextStatus);
        nextCycleMarkup = `
          <div class="next-cycle-strip" title="Next recurring maintenance scheduled: ${formatDateDisplay(nextCycleDate)}">
            <span class="next-cycle-label">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
              </svg>
              Next ${escapeHTML(task.cycle)}: <strong>${formatDateDisplay(nextCycleDate)}</strong>
            </span>
            <div style="display: flex; align-items: center; gap: 6px;">
              <span class="status-chip ${nextMeta.className}" style="font-size: 10.5px; padding: 2px 7px;">
                <span class="status-dot ${nextMeta.dotClass}"></span>
                ${nextMeta.label}
              </span>
              ${isComplete && !isAdmin() ? `
                <button type="button" class="btn-start-early-pill" onclick="window.assetApp.startNextCycleEarly('${task.id}')" title="Start upcoming maintenance cycle early">
                  ⚡ Start Early
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }

      const displayMeta = meta;

      return `
        <article class="task-card" draggable="true" data-id="${task.id}" data-task-id="${task.id}">
          <div>
            <div class="task-card-header">
              <div class="task-title-group">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="task-category-tag">${escapeHTML(task.category)}</span>
                  <span class="drag-handle-badge" title="Drag to reorder tasks">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/>
                      <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
                      <circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="19" r="1.5"/>
                    </svg>
                    <span>Drag</span>
                  </span>
                </div>
                <h3 class="task-asset-title">
                  ${escapeHTML(task.assetName)}
                  ${task.serialNumber ? `<span class="task-id-badge">#${escapeHTML(task.serialNumber)}</span>` : ''}
                </h3>
              </div>
              <span class="status-chip ${displayMeta.className}">
                <span class="status-dot ${displayMeta.dotClass}"></span>
                ${displayMeta.label}
              </span>
            </div>

            ${nextCycleMarkup}

            <div class="task-details-grid">
              <div class="meta-item">
                <span class="meta-label">Location</span>
                <span class="meta-value" title="${escapeHTML(task.location)}">${escapeHTML(task.location)}</span>
              </div>
              <div class="meta-item">
                <span class="meta-label">Assigned Store</span>
                <span class="meta-value" title="${escapeHTML(task.store)}">${escapeHTML(task.store)}</span>
              </div>
              <div class="meta-item">
                <span class="meta-label">${(task.status === 'Completed' && task.completedAt && task.cycle === 'One-Time Inspection') ? 'Completed Date' : 'Due Date'}</span>
                <span class="meta-value">${(task.status === 'Completed' && task.completedAt && task.cycle === 'One-Time Inspection') ? formatDateDisplay(task.completedAt) : formatDateDisplay(task.dueDate)}</span>
              </div>
              <div class="meta-item">
                <span class="meta-label">Cycle / Condition</span>
                <span class="meta-value" style="display: flex; align-items: center; gap: 4px; flex-wrap: wrap;">
                  ${escapeHTML(task.cycle)} • 
                  ${isAdmin() ? `
                    <select class="select-condition-inline ${condClass}" onchange="window.assetApp.updateTaskCondition('${task.id}', this.value)" title="Change condition (Admin)">
                      ${(state.conditions || []).map(cond => `
                        <option value="${escapeHTML(cond)}" ${cond === task.condition ? 'selected' : ''}>${escapeHTML(cond)}</option>
                      `).join('')}
                    </select>
                  ` : `
                    <span class="condition-tag ${condClass}">${escapeHTML(task.condition)}</span>
                  `}
                </span>
              </div>
            </div>

            ${hasProof ? `
              <div class="proof-thumbnail-badge" onclick="window.assetApp.openLightbox('${latestProof}', '${escapeHTML(task.assetName)} — Completion Proof')">
                <img src="${latestProof}" alt="Proof" class="proof-thumbnail-mini">
                <span>Verified Photo Proof Attached</span>
              </div>
            ` : ''}

            ${task.description ? `<div class="task-snippet" title="${escapeHTML(task.description)}">${escapeHTML(task.description)}</div>` : ''}
          </div>

          <div class="task-card-footer">
            <div class="task-footer-left">
              <button class="btn-comments-trigger" onclick="window.assetApp.openComments('${task.id}')" title="View & add remarks">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <span>${commentCount} ${commentCount === 1 ? 'Remark' : 'Remarks'}</span>
              </button>
            </div>

            <div class="task-footer-right">
              ${isComplete ? `
                ${isAdmin() ? `
                  <button class="btn btn-ghost btn-sm" onclick="window.assetApp.triggerTaskCompletion('${task.id}')" title="Reopen task (Admin only)">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="1 4 1 10 7 10"></polyline>
                      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                    </svg>
                    <span>Reopen</span>
                  </button>
                ` : ''}

                ${hasNextCycle && !isAdmin() ? `
                  <span class="completed-lock-badge" title="Completed on ${formatDateDisplay(task.completedAt)}">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                    Done (${formatDateDisplay(task.completedAt)})
                  </span>
                  <button class="btn btn-primary btn-sm btn-start-cycle" onclick="window.assetApp.startNextCycleEarly('${task.id}')" title="Start next maintenance cycle early">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <polygon points="5 3 19 12 5 21 5 3"></polygon>
                    </svg>
                    <span>Start Next Cycle</span>
                  </button>
                ` : !isAdmin() ? `
                  <span class="completed-lock-badge" title="Completed on ${formatDateDisplay(task.completedAt)}">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                    Done (${formatDateDisplay(task.completedAt)})
                  </span>
                ` : ''}
              ` : `
                <button class="btn btn-success btn-sm" onclick="window.assetApp.triggerTaskCompletion('${task.id}')" title="Specify completion date, photo proof & remarks">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  <span>Mark Done</span>
                </button>
              `}

              ${isAdmin() ? `
                <button class="btn btn-secondary btn-sm" onclick="window.assetApp.openEditModal('${task.id}')" title="Edit task details (Admin only)">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 20h9"></path>
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                  </svg>
                  <span>Edit</span>
                </button>
                <button class="btn btn-danger btn-sm" onclick="window.assetApp.deleteTask('${task.id}')" title="Delete this asset permanently (Admin only)">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                    <path d="M10 11v6"></path>
                    <path d="M14 11v6"></path>
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                  </svg>
                  <span>Delete</span>
                </button>
              ` : ''}
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  // Render Task Table View
  function renderTable(tasks) {
    const thDate = document.getElementById('th-table-date');
    if (thDate) {
      thDate.textContent = 'Due Date';
    }
    const thNextCycle = document.getElementById('th-table-next-cycle');
    if (thNextCycle) {
      thNextCycle.textContent = 'Next Cycle Date';
    }

    if (el.thSelectAll) {
      el.thSelectAll.style.display = isAdmin() ? 'table-cell' : 'none';
    }

    if (tasks.length === 0) {
      el.taskTableBody.innerHTML = '';
      updateBulkToolbar(tasks);
      return;
    }

    el.taskTableBody.innerHTML = tasks.map(task => {
      const status = getTaskDisplayStatus(task);
      const meta = getStatusMeta(status);
      const isComplete = (task.status === 'Completed' || Boolean(task.completedAt));
      const commentCount = (task.comments && task.comments.filter(c => !c.isDeleted).length) || 0;
      const condClass = getConditionClass(task.condition);

      const displayDueDate = task.dueDate || TODAY_STR;

      // Next Cycle Date strictly follows the displayed due date:
      let nextCycleDate = null;
      if (task.cycle && task.cycle !== 'One-Time Inspection') {
        if (task.nextCycleDueDate && task.nextCycleDueDate > displayDueDate) {
          nextCycleDate = task.nextCycleDueDate;
        } else {
          nextCycleDate = calculateNextCycleDate(displayDueDate, task.cycle);
        }
      }
      const hasNextCycle = Boolean(nextCycleDate && task.cycle !== 'One-Time Inspection');
      let nextMeta = null;
      let nextCycleCell = '—';
      if (hasNextCycle) {
        const nextStatus = calculateDateStatus(nextCycleDate);
        nextMeta = getStatusMeta(nextStatus);
        nextCycleCell = `
          <div><strong>${formatDateDisplay(nextCycleDate)}</strong></div>
          <div style="display:flex; align-items:center; gap:4px; margin-top:2px;">
            <span class="status-chip ${nextMeta.className}" style="font-size: 10px; padding: 1px 6px;">${nextMeta.label}</span>
          </div>
        `;
      } else {
        nextCycleCell = `<span style="color: var(--text-subtle);">One-Time</span>`;
      }

      const dateCellHtml = `
        <div><span style="font-weight:600; color:var(--text-main);">${formatDateDisplay(displayDueDate)}</span></div>
        <small style="color: var(--text-muted);">${escapeHTML(task.cycle)}</small>
      `;

      let conditionCellHtml = '';
      if (isAdmin()) {
        conditionCellHtml = `
          <select class="select-condition-inline ${condClass}" onchange="window.assetApp.updateTaskCondition('${task.id}', this.value)" title="Change condition (Admin)">
            ${(state.conditions || []).map(cond => `
              <option value="${escapeHTML(cond)}" ${cond === task.condition ? 'selected' : ''}>${escapeHTML(cond)}</option>
            `).join('')}
          </select>
        `;
      } else {
        conditionCellHtml = `<span class="condition-tag ${condClass}">${escapeHTML(task.condition)}</span>`;
      }

      const isTaskSelected = Boolean(state.selectedTaskIds && state.selectedTaskIds.has(task.id));
      const checkboxTd = isAdmin()
        ? `<td class="td-checkbox"><input type="checkbox" class="task-checkbox task-row-checkbox" data-task-id="${task.id}" ${isTaskSelected ? 'checked' : ''} onchange="window.assetApp.toggleTaskSelection('${task.id}', this.checked)"></td>`
        : '';

      return `
        <tr draggable="true" data-task-id="${task.id}" class="${isTaskSelected ? 'row-selected' : ''}">
          ${checkboxTd}
          <td>
            <span class="status-chip ${meta.className}">
              <span class="status-dot ${meta.dotClass}"></span>
              ${meta.label}
            </span>
          </td>
          <td>
            <strong>${escapeHTML(task.assetName)}</strong>
            ${task.serialNumber ? `<br><small class="task-id-badge">ID: ${escapeHTML(task.serialNumber)}</small>` : ''}
          </td>
          <td>${escapeHTML(task.category)}</td>
          <td>
            <div>${escapeHTML(task.store)}</div>
            <small style="color: var(--text-muted);">${escapeHTML(task.location)}</small>
          </td>
          <td>${dateCellHtml}</td>
          <td>${conditionCellHtml}</td>
          <td>${nextCycleCell}</td>
          <td>
            <button class="btn-comments-trigger" onclick="window.assetApp.openComments('${task.id}')">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
              <span>${commentCount}</span>
            </button>
          </td>
          <td>
            <div class="table-actions-cell">
              ${isAdmin() ? `
                <button class="btn btn-success btn-sm" onclick="window.assetApp.triggerTaskCompletion('${task.id}')" title="Complete maintenance cycle with photo proof">Done</button>
                <button class="btn btn-secondary btn-sm" onclick="window.assetApp.openEditModal('${task.id}')" title="Edit task details (Admin)">Edit</button>
                <button class="btn btn-danger btn-sm btn-icon-only" onclick="window.assetApp.deleteTask('${task.id}')" title="Move task to Recycle Bin (Admin)">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                    <path d="M10 11v6"></path>
                    <path d="M14 11v6"></path>
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                  </svg>
                </button>
              ` : `
                <button class="btn btn-success btn-sm" onclick="window.assetApp.triggerTaskCompletion('${task.id}')" title="Complete maintenance cycle with photo proof">
                  Done
                </button>
              `}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    updateBulkToolbar(tasks);
  }

  // =========================================================================
  // Bulk Actions Engine (Admin Only)
  // =========================================================================

  function updateBulkToolbar(visibleTasks = null) {
    if (!el.bulkActionsToolbar) return;

    if (!isAdmin()) {
      if (state.selectedTaskIds) state.selectedTaskIds.clear();
      el.bulkActionsToolbar.classList.add('hidden');
      if (el.selectAllTasks) {
        el.selectAllTasks.checked = false;
        el.selectAllTasks.indeterminate = false;
      }
      return;
    }

    const tasks = visibleTasks || getFilteredTasks();
    const visibleIds = tasks.map(t => t.id);
    const selectedVisible = visibleIds.filter(id => state.selectedTaskIds && state.selectedTaskIds.has(id));

    if (el.selectAllTasks) {
      el.selectAllTasks.checked = visibleIds.length > 0 && selectedVisible.length === visibleIds.length;
      el.selectAllTasks.indeterminate = selectedVisible.length > 0 && selectedVisible.length < visibleIds.length;
    }

    if (selectedVisible.length > 0) {
      el.bulkActionsToolbar.classList.remove('hidden');
      if (el.bulkSelectedCount) {
        el.bulkSelectedCount.textContent = selectedVisible.length;
      }
    } else {
      el.bulkActionsToolbar.classList.add('hidden');
    }
  }

  function toggleTaskSelection(taskId, isChecked) {
    if (!state.selectedTaskIds) state.selectedTaskIds = new Set();
    if (isChecked) {
      state.selectedTaskIds.add(taskId);
    } else {
      state.selectedTaskIds.delete(taskId);
    }

    const row = document.querySelector(`tr[data-task-id="${taskId}"]`);
    if (row) {
      if (isChecked) row.classList.add('row-selected');
      else row.classList.remove('row-selected');
    }

    updateBulkToolbar(getFilteredTasks());
  }

  function toggleSelectAll(isChecked) {
    if (!state.selectedTaskIds) state.selectedTaskIds = new Set();
    const visibleTasks = getFilteredTasks();

    visibleTasks.forEach(task => {
      if (isChecked) {
        state.selectedTaskIds.add(task.id);
      } else {
        state.selectedTaskIds.delete(task.id);
      }
    });

    document.querySelectorAll('.task-row-checkbox').forEach(cb => {
      cb.checked = isChecked;
      const row = cb.closest('tr');
      if (row) {
        if (isChecked) row.classList.add('row-selected');
        else row.classList.remove('row-selected');
      }
    });

    updateBulkToolbar(visibleTasks);
  }

  function clearSelection() {
    if (state.selectedTaskIds) state.selectedTaskIds.clear();
    document.querySelectorAll('.task-row-checkbox').forEach(cb => {
      cb.checked = false;
      const row = cb.closest('tr');
      if (row) row.classList.remove('row-selected');
    });
    if (el.selectAllTasks) {
      el.selectAllTasks.checked = false;
      el.selectAllTasks.indeterminate = false;
    }
    if (el.bulkActionsToolbar) el.bulkActionsToolbar.classList.add('hidden');
  }

  function applyBulkStatus() {
    if (!isAdmin()) return;
    const newStatus = el.bulkStatusSelect ? el.bulkStatusSelect.value : '';
    if (!newStatus) {
      alert('Please select a status from the dropdown to apply.');
      if (el.bulkStatusSelect) el.bulkStatusSelect.focus();
      return;
    }

    const visibleTasks = getFilteredTasks();
    const selectedTasks = visibleTasks.filter(t => state.selectedTaskIds && state.selectedTaskIds.has(t.id));

    if (selectedTasks.length === 0) {
      alert('No visible tasks selected. Please check at least one task row.');
      return;
    }

    const statusLabel = newStatus === 'auto'
      ? 'Auto (Calculate by Due Date)'
      : (newStatus === 'Completed' ? 'Mark as Completed' : newStatus);

    showConfirmModal({
      title: `Update Status for ${selectedTasks.length} Tasks?`,
      message: `Are you sure you want to change the status of <strong>${selectedTasks.length} selected task(s)</strong> to <strong>${escapeHTML(statusLabel)}</strong>?`,
      iconType: 'primary',
      okText: 'Apply Status',
      okClass: 'btn-primary',
      onConfirm: () => {
        selectedTasks.forEach(task => {
          if (newStatus === 'Completed') {
            task.status = 'Completed';
            task.completedAt = task.completedAt || TODAY_STR;
          } else if (newStatus === 'auto') {
            task.completedAt = null;
            task.status = calculateTaskStatus(task);
          } else {
            task.status = newStatus;
          }
          syncTaskToCloud(task);
        });

        saveState();
        clearSelection();
        render();
        showToast(`✓ Successfully updated status for ${selectedTasks.length} task(s).`);
        if (el.bulkStatusSelect) el.bulkStatusSelect.value = '';
      }
    });
  }

  function applyBulkDelete() {
    if (!isAdmin()) return;
    const visibleTasks = getFilteredTasks();
    const selectedTasks = visibleTasks.filter(t => state.selectedTaskIds && state.selectedTaskIds.has(t.id));

    if (selectedTasks.length === 0) {
      alert('No visible tasks selected to delete.');
      return;
    }

    showConfirmModal({
      title: `Move ${selectedTasks.length} Tasks to Recycle Bin?`,
      message: `Are you sure you want to move <strong>${selectedTasks.length} selected task(s)</strong> to the Recycle Bin?<br><br><small style="color: var(--text-muted);">These tasks will be removed from active lists and store accounts. You can restore them at any time from the Recycle Bin.</small>`,
      iconType: 'danger',
      okText: 'Move to Recycle Bin',
      okClass: 'btn-danger',
      onConfirm: () => {
        const nowIso = new Date().toISOString();
        const userLabel = getCurrentUserLabel();

        selectedTasks.forEach(task => {
          task.isDeleted = true;
          task.deletedAt = nowIso;
          task.deletedBy = userLabel;

          if (state.activeDrawerTaskId === task.id) {
            closeCommentsDrawer();
          }

          syncTaskToCloud(task);
        });

        saveState();
        clearSelection();
        render();
        if (el.recycleBinModal && el.recycleBinModal.classList.contains('open')) {
          renderRecycleBinModal();
        }
        showToast(`✓ Successfully moved ${selectedTasks.length} task(s) to Recycle Bin.`);
      }
    });
  }

  // =========================================================================
  // Interactive Calendar View Logic
  // =========================================================================
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function renderCalendar(tasks) {
    if (!el.calendarDaysGrid || !el.calendarMonthTitle) return;

    const year = state.calendarYear || 2026;
    const month = (state.calendarMonth !== undefined) ? state.calendarMonth : 7;

    el.calendarMonthTitle.textContent = `${MONTH_NAMES[month]} ${year}`;

    // First day of month (0 = Sun, 1 = Mon...) & total days count
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    // Map tasks by date YYYY-MM-DD (collecting both due dates and next cycle dates)
    const taskMap = {};
    const addCalendarEvent = (dateStr, eventObj) => {
      if (!dateStr) return;
      const cleanDate = String(dateStr).split('T')[0];
      if (!taskMap[cleanDate]) taskMap[cleanDate] = [];
      taskMap[cleanDate].push(eventObj);
    };

    tasks.forEach(t => {
      const isComplete = (t.status === 'Completed' || Boolean(t.completedAt));

      // 1. Primary Due Date Event
      const dueDate = t.dueDate ? String(t.dueDate).split('T')[0] : null;
      if (dueDate) {
        if (!isComplete) {
          const status = calculateDateStatus(dueDate);
          let pillClass = 'pill-upcoming';
          if (status === 'Overdue') pillClass = 'pill-overdue';
          else if (status === 'Due Today') pillClass = 'pill-due-today';
          else if (status === 'Due Soon') pillClass = 'pill-due-soon';

          addCalendarEvent(dueDate, {
            task: t,
            type: 'due',
            dateStr: dueDate,
            pillClass: pillClass,
            badgeText: 'Due',
            label: t.assetName,
            title: `${t.assetName} (${t.store}) • Due: ${formatDateDisplay(dueDate)} [${status}]`
          });
        }
      }

      // 2. Completed Date Event (if completed)
      if (isComplete && t.completedAt) {
        const compDate = String(t.completedAt).split('T')[0];
        addCalendarEvent(compDate, {
          task: t,
          type: 'completed',
          dateStr: compDate,
          pillClass: 'pill-completed',
          badgeText: '✓ Done',
          label: t.assetName,
          title: `${t.assetName} (${t.store}) • Completed on: ${formatDateDisplay(compDate)}`
        });
      }

      // 3. Next Recurring Maintenance Cycle Date Event (and upcoming cycle for completed tasks)
      if (t.cycle && t.cycle !== 'One-Time Inspection') {
        const baseDueDate = (isComplete && t.nextCycleDueDate && t.nextCycleDueDate > (t.completedAt || TODAY_STR))
          ? t.nextCycleDueDate
          : (t.dueDate || TODAY_STR);

        // If task was completed, also plot its upcoming active cycle due date
        if (isComplete && baseDueDate) {
          const cleanBaseDate = String(baseDueDate).split('T')[0];
          const compDate = t.completedAt ? String(t.completedAt).split('T')[0] : null;
          if (cleanBaseDate !== compDate) {
            const upcomingStatus = calculateDateStatus(cleanBaseDate);
            let pillClass = 'pill-upcoming';
            if (upcomingStatus === 'Overdue') pillClass = 'pill-overdue';
            else if (upcomingStatus === 'Due Today') pillClass = 'pill-due-today';
            else if (upcomingStatus === 'Due Soon') pillClass = 'pill-due-soon';

            addCalendarEvent(cleanBaseDate, {
              task: t,
              type: 'due',
              dateStr: cleanBaseDate,
              pillClass: pillClass,
              badgeText: 'Due',
              label: t.assetName,
              title: `${t.assetName} (${t.store}) • Upcoming Maintenance Due: ${formatDateDisplay(cleanBaseDate)} [${upcomingStatus}]`
            });
          }
        }

        // Calculate subsequent next cycle date (e.g. Feb 1, 2027)
        let nextCycleDate = null;
        if (t.nextCycleDueDate && t.nextCycleDueDate > baseDueDate) {
          nextCycleDate = t.nextCycleDueDate;
        } else {
          nextCycleDate = calculateNextCycleDate(baseDueDate, t.cycle);
        }

        if (nextCycleDate) {
          const cleanNextDate = String(nextCycleDate).split('T')[0];
          const nextStatus = calculateDateStatus(cleanNextDate);
          addCalendarEvent(cleanNextDate, {
            task: t,
            type: 'next-cycle',
            dateStr: cleanNextDate,
            pillClass: 'pill-next-cycle',
            badgeText: '🔄 Next',
            label: t.assetName,
            title: `${t.assetName} (${t.store}) • Next ${t.cycle} Maintenance: ${formatDateDisplay(cleanNextDate)} [${nextStatus}]`
          });
        }
      }
    });

    let gridHtml = '';

    // Previous month padding days
    for (let i = firstDay - 1; i >= 0; i--) {
      const prevDay = daysInPrevMonth - i;
      const prevDate = new Date(year, month - 1, prevDay);
      const y = prevDate.getFullYear();
      const m = String(prevDate.getMonth() + 1).padStart(2, '0');
      const d = String(prevDay).padStart(2, '0');
      const dateStr = `${y}-${m}-${d}`;
      const dayEvents = taskMap[dateStr] || [];

      gridHtml += renderCalendarDayCell(prevDay, dateStr, dayEvents, true, false);
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const y = year;
      const m = String(month + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      const dateStr = `${y}-${m}-${d}`;
      const isToday = (dateStr === TODAY_STR);
      const dayEvents = taskMap[dateStr] || [];

      gridHtml += renderCalendarDayCell(day, dateStr, dayEvents, false, isToday);
    }

    // Next month padding days to complete 35 or 42 grid cells
    const totalCellsSoFar = firstDay + daysInMonth;
    const totalCellsNeeded = totalCellsSoFar > 35 ? 42 : 35;
    const nextMonthPadding = totalCellsNeeded - totalCellsSoFar;

    for (let day = 1; day <= nextMonthPadding; day++) {
      const nextDate = new Date(year, month + 1, day);
      const y = nextDate.getFullYear();
      const m = String(nextDate.getMonth() + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      const dateStr = `${y}-${m}-${d}`;
      const dayEvents = taskMap[dateStr] || [];

      gridHtml += renderCalendarDayCell(day, dateStr, dayEvents, true, false);
    }

    el.calendarDaysGrid.innerHTML = gridHtml;
    bindCalendarCellEvents();
  }

  function renderCalendarDayCell(dayNum, dateStr, dayEvents, isOtherMonth, isToday) {
    const cellClass = `calendar-day-cell ${isOtherMonth ? 'other-month' : ''} ${isToday ? 'is-today' : ''}`;

    const taskPillsHtml = dayEvents.map(evt => {
      const t = evt.task;
      return `
        <div class="calendar-event-pill ${evt.pillClass}" draggable="true" data-task-id="${t.id}" data-event-type="${evt.type}" onclick="event.stopPropagation(); window.assetApp.openComments('${t.id}')" title="${escapeHTML(evt.title)}">
          <span class="pill-badge">${escapeHTML(evt.badgeText)}</span>
          <span class="pill-text">${escapeHTML(evt.label)}</span>
        </div>
      `;
    }).join('');

    const addBtnHtml = isAdmin() ? `
      <button type="button" class="btn-add-day-task" onclick="event.stopPropagation(); window.assetApp.createTaskForDate('${dateStr}')" title="Schedule asset task on ${formatDateDisplay(dateStr)}">+</button>
    ` : '';

    return `
      <div class="${cellClass}" data-calendar-date="${dateStr}">
        <div class="calendar-day-header">
          <span class="calendar-day-number">${dayNum}</span>
          ${addBtnHtml}
        </div>
        <div class="calendar-events-container">
          ${taskPillsHtml}
        </div>
      </div>
    `;
  }

  function bindCalendarCellEvents() {
    if (!el.calendarDaysGrid) return;
    const dayCells = el.calendarDaysGrid.querySelectorAll('.calendar-day-cell');
    dayCells.forEach(cell => {
      cell.addEventListener('dragover', (e) => {
        e.preventDefault();
        cell.classList.add('drag-over');
      });
      cell.addEventListener('dragleave', () => {
        cell.classList.remove('drag-over');
      });
      cell.addEventListener('drop', (e) => {
        e.preventDefault();
        cell.classList.remove('drag-over');
        const targetDate = cell.getAttribute('data-calendar-date');
        if (!targetDate || !draggedTaskId) return;

        const task = state.tasks.find(t => t.id === draggedTaskId);
        if (task) {
          if (draggedEventType === 'next-cycle') {
            task.nextCycleDueDate = targetDate;
            saveState();
            syncTaskToCloud(task);
            render();
            showToast(`Updated next maintenance cycle for "${task.assetName}" to ${formatDateDisplay(targetDate)}`);
          } else {
            task.dueDate = targetDate;
            if (task.status !== 'Completed') {
              task.status = calculateTaskStatus(task);
            }
            if (task.cycle && task.cycle !== 'One-Time Inspection') {
              task.nextCycleDueDate = calculateNextCycleDate(targetDate, task.cycle);
            }
            saveState();
            syncTaskToCloud(task);
            render();
            showToast(`Rescheduled "${task.assetName}" to ${formatDateDisplay(targetDate)}`);
          }
        }
      });
    });

    const pills = el.calendarDaysGrid.querySelectorAll('.calendar-event-pill');
    pills.forEach(pill => {
      pill.addEventListener('dragstart', (e) => {
        draggedTaskId = pill.getAttribute('data-task-id');
        draggedEventType = pill.getAttribute('data-event-type') || 'due';
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedTaskId);
        setTimeout(() => pill.classList.add('is-dragging'), 0);
      });
      pill.addEventListener('dragend', () => {
        pill.classList.remove('is-dragging');
        draggedTaskId = null;
        draggedEventType = null;
      });
    });
  }

  function createTaskForDate(dateStr) {
    if (!isAdmin()) return;
    openTaskModal();
    if (el.formDueDate) {
      el.formDueDate.value = dateStr;
      autoCalculateModalNextCycle();
    }
  }

  function prevCalendarMonth() {
    if (state.calendarMonth === 0) {
      state.calendarMonth = 11;
      state.calendarYear--;
    } else {
      state.calendarMonth--;
    }
    render();
  }

  function nextCalendarMonth() {
    if (state.calendarMonth === 11) {
      state.calendarMonth = 0;
      state.calendarYear++;
    } else {
      state.calendarMonth++;
    }
    render();
  }

  function goCalendarToday() {
    state.calendarYear = 2026;
    state.calendarMonth = 7;
    render();
  }

  // Render Main App
  function render() {
    if (!state.auth.isAuthenticated) {
      el.authView.classList.remove('hidden');
      el.appView.classList.add('hidden');
      return;
    }

    el.authView.classList.add('hidden');
    el.appView.classList.remove('hidden');

    updateKPIsAndHeader();
    const filteredTasks = getFilteredTasks();

    if (filteredTasks.length === 0 && state.viewMode !== 'calendar') {
      if (el.taskGrid) el.taskGrid.classList.add('hidden');
      el.taskTableWrapper.classList.add('hidden');
      if (el.taskCalendarWrapper) el.taskCalendarWrapper.classList.add('hidden');
      el.emptyState.classList.remove('hidden');
    } else {
      el.emptyState.classList.add('hidden');
      if (state.viewMode === 'calendar') {
        if (el.taskGrid) el.taskGrid.classList.add('hidden');
        el.taskTableWrapper.classList.add('hidden');
        if (el.taskCalendarWrapper) el.taskCalendarWrapper.classList.remove('hidden');
        renderCalendar(filteredTasks);
      } else {
        // Primary / Default: Table View Mode
        if (el.taskGrid) el.taskGrid.classList.add('hidden');
        el.taskTableWrapper.classList.remove('hidden');
        if (el.taskCalendarWrapper) el.taskCalendarWrapper.classList.add('hidden');
        renderTable(filteredTasks);
      }
    }

    renderNotifications();

    if (el.commentsDrawer && el.commentsDrawer.classList.contains('open') && state.activeDrawerTaskId) {
      const activeT = state.tasks.find(t => t.id === state.activeDrawerTaskId);
      if (activeT) refreshOpenDrawerView(activeT);
    }
  }

  // Login handler
  function login(role, storeName = null) {
    if (role === 'admin') {
      state.auth = {
        isAuthenticated: true,
        role: 'admin',
        store: null,
        username: 'admin',
        displayName: 'Admin (Headquarters)'
      };
      state.filterStore = 'all';
    } else {
      const selectedStore = storeName || el.loginStoreSelect.value;
      state.auth = {
        isAuthenticated: true,
        role: 'store',
        store: selectedStore,
        username: selectedStore,
        displayName: selectedStore
      };
      state.filterStore = 'all';
    }

    state.filterStatus = 'all';
    state.searchQuery = '';
    saveState();
    render();
    showToast(`Signed in as: ${state.auth.displayName}`);
  }

  // Logout handler
  function logout() {
    clearSelection();
    state.auth = {
      isAuthenticated: false,
      role: 'admin',
      store: null,
      username: '',
      displayName: ''
    };
    saveState();
    render();
    showToast('Signed out successfully');
  }

  // Sidebar toggle helpers
  function openSidebar() {
    if (el.sidebar) el.sidebar.classList.add('open');
    if (el.sidebarBackdrop) el.sidebarBackdrop.classList.add('open');
  }

  function closeSidebar() {
    if (el.sidebar) el.sidebar.classList.remove('open');
    if (el.sidebarBackdrop) el.sidebarBackdrop.classList.remove('open');
  }

  // =========================================================================
  // Store Credentials Management (Admin Only)
  // =========================================================================

  function openStoreManagementModal() {
    if (!isAdmin()) {
      alert('Only administrators can access Store Account credentials.');
      return;
    }
    renderStoreAccountsList();
    el.storeManagementModal.classList.add('open');
    el.storeManagementModal.setAttribute('aria-hidden', 'false');
    closeSidebar();
  }

  function closeStoreManagementModal() {
    el.storeManagementModal.classList.remove('open');
    el.storeManagementModal.setAttribute('aria-hidden', 'true');
  }

  function renderStoreAccountsList() {
    if (!state.storeAccounts) state.storeAccounts = [];

    // Ensure every store account has a unique ID
    state.storeAccounts.forEach((s, idx) => {
      if (!s.id) {
        s.id = 'store-' + Date.now() + '-' + idx + '-' + Math.random().toString(36).substring(2, 7);
      }
    });

    if (state.storeAccounts.length === 0) {
      el.storeAccountsTbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 24px;">
            No store branches configured yet. Use the form below to add your first store.
          </td>
        </tr>
      `;
      return;
    }

    el.storeAccountsTbody.innerHTML = state.storeAccounts.map((s) => `
      <tr data-store-id="${escapeHTML(s.id)}">
        <td>
          <input type="text" class="input-text input-sm" id="store-name-input-${escapeHTML(s.id)}" value="${escapeHTML(s.name)}" placeholder="Store Name" required style="min-width: 140px; font-weight: 600;">
        </td>
        <td>
          <input type="text" class="input-text input-sm" id="store-code-input-${escapeHTML(s.id)}" value="${escapeHTML(s.code || '')}" placeholder="Code" style="min-width: 80px; text-transform: uppercase;">
        </td>
        <td>
          <input type="text" class="input-text input-sm" id="store-manager-input-${escapeHTML(s.id)}" value="${escapeHTML(s.manager || '')}" placeholder="Manager / Contact" style="min-width: 150px;">
        </td>
        <td>
          <input type="text" class="input-text input-sm input-pin-inline" id="store-pin-input-${escapeHTML(s.id)}" value="${escapeHTML(s.pin || '1234')}" placeholder="PIN" maxlength="12">
        </td>
        <td>
          <div style="display: flex; gap: 6px; align-items: center;">
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.assetApp.updateStoreAccount('${escapeHTML(s.id)}')">
              Save
            </button>
            <button type="button" class="btn btn-danger-ghost btn-sm" onclick="window.assetApp.deleteStoreAccount('${escapeHTML(s.id)}')" title="Remove Store Branch">
              Delete
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  function updateStoreAccount(storeIdOrIndex) {
    if (!isAdmin()) return;

    let store = state.storeAccounts.find(s => s.id === String(storeIdOrIndex));
    if (!store && typeof storeIdOrIndex === 'number' && state.storeAccounts[storeIdOrIndex]) {
      store = state.storeAccounts[storeIdOrIndex];
    }
    if (!store && typeof storeIdOrIndex === 'string' && !isNaN(Number(storeIdOrIndex))) {
      store = state.storeAccounts[Number(storeIdOrIndex)];
    }

    if (!store) {
      alert('Error: Store account not found.');
      return;
    }

    const sid = store.id;
    const nameInput = document.getElementById(`store-name-input-${sid}`);
    const codeInput = document.getElementById(`store-code-input-${sid}`);
    const managerInput = document.getElementById(`store-manager-input-${sid}`);
    const pinInput = document.getElementById(`store-pin-input-${sid}`);

    if (!nameInput || !pinInput) {
      alert('Error: Could not locate store input fields.');
      return;
    }

    const newName = nameInput.value.trim();
    const newCode = codeInput ? codeInput.value.trim() : (store.code || '');
    const newManager = managerInput ? managerInput.value.trim() : (store.manager || '');
    const newPin = pinInput.value.trim();

    if (!newName) {
      alert('Store Name cannot be empty.');
      nameInput.focus();
      return;
    }

    if (!newPin) {
      alert('Access PIN cannot be empty.');
      pinInput.focus();
      return;
    }

    const duplicate = state.storeAccounts.some(s => s.id !== sid && s.name.toLowerCase() === newName.toLowerCase());
    if (duplicate) {
      alert(`A store branch with the name "${newName}" already exists.`);
      nameInput.focus();
      return;
    }

    const oldName = store.name;
    store.name = newName;
    store.code = newCode;
    store.manager = newManager;
    store.pin = newPin;

    if (oldName !== newName) {
      let updatedTaskCount = 0;
      state.tasks.forEach(t => {
        if (t.store === oldName) {
          t.store = newName;
          syncTaskToCloud(t);
          updatedTaskCount++;
        }
      });
      if (updatedTaskCount > 0) {
        cacheTasksSafely(state.tasks);
      }

      if (state.auth.store === oldName) {
        state.auth.store = newName;
        safeSetStorage(AUTH_STORAGE_KEY, JSON.stringify(state.auth));
      }
    }

    saveState();
    syncStoreToCloud(store);
    syncStoreOptions();
    renderStoreAccountsList();
    render();
    showToast(`Saved updated details for "${newName}"`);
  }

  function updateStorePin(storeIdOrIndex) {
    updateStoreAccount(storeIdOrIndex);
  }

  function deleteStoreAccount(storeIdOrIndex) {
    if (!isAdmin()) return;

    let index = state.storeAccounts.findIndex(s => s.id === String(storeIdOrIndex));
    if (index === -1 && typeof storeIdOrIndex === 'number') {
      index = storeIdOrIndex;
    }
    if (index === -1 && typeof storeIdOrIndex === 'string' && !isNaN(Number(storeIdOrIndex))) {
      index = Number(storeIdOrIndex);
    }

    const targetStore = state.storeAccounts[index];
    if (!targetStore) return;

    showConfirmModal({
      title: 'Delete Store Account?',
      message: `Are you sure you want to delete store branch <strong>"${escapeHTML(targetStore.name)}"</strong>?<br><br><small style="color: #DC2626;">Staff will no longer be able to log in to this store branch.</small>`,
      iconType: 'danger',
      okText: 'Delete Store',
      okClass: 'btn-danger',
      onConfirm: () => {
        const removedId = targetStore.id;
        state.storeAccounts.splice(index, 1);
        saveState();
        removeStoreFromCloud(removedId);
        syncStoreOptions();
        renderStoreAccountsList();
        render();
        showToast(`Store ${targetStore.name} removed.`);
      }
    });
  }

  function deleteTask(taskId) {
    if (!isAdmin()) return;
    const idx = state.tasks.findIndex(t => t.id === taskId);
    if (idx === -1) return;
    const task = state.tasks[idx];

    showConfirmModal({
      title: 'Move Task to Recycle Bin?',
      message: `Are you sure you want to move <strong>"${escapeHTML(task.assetName)}"</strong> (${escapeHTML(task.store)}) to the Recycle Bin?<br><br><small style="color: var(--text-muted);">This task will be removed from active lists and store accounts. You can restore it at any time from the Recycle Bin.</small>`,
      iconType: 'danger',
      okText: 'Move to Trash',
      okClass: 'btn-danger',
      onConfirm: () => {
        task.isDeleted = true;
        task.deletedAt = new Date().toISOString();
        task.deletedBy = getCurrentUserLabel();

        if (state.activeDrawerTaskId === taskId) {
          closeCommentsDrawer();
        }

        saveState();
        syncTaskToCloud(task);
        render();
        if (el.recycleBinModal && el.recycleBinModal.classList.contains('open')) {
          renderRecycleBinModal();
        }
        showToast(`Asset "${task.assetName}" moved to Recycle Bin.`);
      }
    });
  }

  // =========================================================================
  // Recycle Bin & Trash Recovery Operations (Admin Only)
  // =========================================================================

  function openRecycleBinModal() {
    if (!isAdmin()) return;
    if (!el.recycleBinModal) return;
    renderRecycleBinModal();
    el.recycleBinModal.classList.add('open');
    el.recycleBinModal.setAttribute('aria-hidden', 'false');
  }

  function closeRecycleBinModal() {
    if (!el.recycleBinModal) return;
    el.recycleBinModal.classList.remove('open');
    el.recycleBinModal.setAttribute('aria-hidden', 'true');
  }

  function switchRecycleBinTab(tabName) {
    state.recycleBinTab = tabName;
    renderRecycleBinModal();
  }

  function renderRecycleBinModal() {
    if (!el.recycleBinTbody) return;
    const deletedTasks = state.tasks.filter(t => t.isDeleted);
    const deletedComments = [];
    state.tasks.forEach(t => {
      (t.comments || []).forEach(c => {
        if (c.isDeleted) {
          deletedComments.push({ task: t, comment: c });
        }
      });
    });

    if (el.trashTasksCount) el.trashTasksCount.textContent = deletedTasks.length;
    if (el.trashCommentsCount) el.trashCommentsCount.textContent = deletedComments.length;

    const currentTab = state.recycleBinTab || 'tasks';

    if (el.tabTrashTasks) el.tabTrashTasks.classList.toggle('active', currentTab === 'tasks');
    if (el.tabTrashComments) el.tabTrashComments.classList.toggle('active', currentTab === 'comments');

    if (currentTab === 'tasks') {
      const count = deletedTasks.length;
      if (el.btnRestoreAllTrash) el.btnRestoreAllTrash.disabled = (count === 0);
      if (el.btnEmptyTrash) el.btnEmptyTrash.disabled = (count === 0);

      if (el.recycleBinThead) {
        el.recycleBinThead.innerHTML = `
          <tr>
            <th>Asset Name</th>
            <th>Store Branch</th>
            <th>Maintenance Cycle</th>
            <th>Deleted At</th>
            <th style="text-align: right;">Actions</th>
          </tr>
        `;
      }

      if (count === 0) {
        el.recycleBinTbody.innerHTML = `
          <tr>
            <td colspan="5">
              <div class="recycle-bin-empty-state">
                <svg class="recycle-bin-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
                <h4 style="margin: 0 0 6px 0; font-size: 15px; color: var(--text-main);">No Deleted Tasks</h4>
                <p style="margin: 0; font-size: 13px; color: var(--text-muted);">No deleted tasks in trash. Tasks moved to the trash can be safely restored here at any time.</p>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      el.recycleBinTbody.innerHTML = deletedTasks.map(task => {
        const deletedDateStr = task.deletedAt ? new Date(task.deletedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }) : 'Recently';

        return `
          <tr data-deleted-task-id="${escapeHTML(task.id)}">
            <td>
              <div style="font-weight: 600; color: var(--text-main);">${escapeHTML(task.assetName)}</div>
              <div style="font-size: 11.5px; color: var(--text-muted);">${escapeHTML(task.category || 'Equipment')} • SN: ${escapeHTML(task.serialNumber || 'N/A')}</div>
            </td>
            <td>
              <span class="store-badge">${escapeHTML(task.store)}</span>
            </td>
            <td>
              <div style="font-size: 12.5px; font-weight: 500;">${escapeHTML(task.cycle || 'Monthly')}</div>
              <div style="font-size: 11px; color: var(--text-muted);">Due: ${formatDateDisplay(task.dueDate)}</div>
            </td>
            <td>
              <div style="font-size: 12px; color: var(--text-main); font-weight: 500;">${escapeHTML(deletedDateStr)}</div>
              <div style="font-size: 11px; color: var(--text-muted);">By: ${escapeHTML(task.deletedBy || 'Admin')}</div>
            </td>
            <td style="text-align: right;">
              <div style="display: flex; gap: 8px; justify-content: flex-end; align-items: center;">
                <button type="button" class="btn btn-sm btn-restore" onclick="window.assetApp.restoreTask('${task.id}')" title="Restore task to active schedule">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="1 4 1 10 7 10"></polyline>
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                  </svg>
                  <span>Restore</span>
                </button>
                <button type="button" class="btn btn-danger-ghost btn-sm" onclick="window.assetApp.permanentlyDeleteTask('${task.id}')" title="Permanently delete task forever">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                  <span>Delete Forever</span>
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    } else {
      // COMMENTS TAB
      const count = deletedComments.length;
      if (el.btnRestoreAllTrash) el.btnRestoreAllTrash.disabled = (count === 0);
      if (el.btnEmptyTrash) el.btnEmptyTrash.disabled = (count === 0);

      if (el.recycleBinThead) {
        el.recycleBinThead.innerHTML = `
          <tr>
            <th>Asset &amp; Store</th>
            <th>Remark &amp; Author</th>
            <th>Evidence Photo</th>
            <th>Deleted At</th>
            <th style="text-align: right;">Actions</th>
          </tr>
        `;
      }

      if (count === 0) {
        el.recycleBinTbody.innerHTML = `
          <tr>
            <td colspan="5">
              <div class="recycle-bin-empty-state">
                <svg class="recycle-bin-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
                <h4 style="margin: 0 0 6px 0; font-size: 15px; color: var(--text-main);">No Deleted Remarks</h4>
                <p style="margin: 0; font-size: 13px; color: var(--text-muted);">No deleted remarks or comments in trash. Remarks deleted by admin can be safely restored here at any time.</p>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      el.recycleBinTbody.innerHTML = deletedComments.map(({ task, comment }) => {
        const deletedDateStr = comment.deletedAt ? new Date(comment.deletedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }) : 'Recently';

        const parsed = parseTimelineComment(comment, task);
        const remarkSnippet = parsed.remarks || parsed.message || comment.text || '—';
        const photoUrl = comment.proofImage || parsed.proofImage;

        return `
          <tr data-deleted-comment-id="${escapeHTML(comment.id)}">
            <td>
              <div style="font-weight: 600; color: var(--text-main);">${escapeHTML(task.assetName)}</div>
              <span class="store-badge" style="margin-top: 4px; display: inline-block;">${escapeHTML(task.store)}</span>
            </td>
            <td style="max-width: 240px;">
              <div style="font-size: 11px; font-weight: 600; color: var(--primary); margin-bottom: 2px;">
                ${escapeHTML(parsed.author || comment.author || 'Store Staff')}
                ${comment.isVerification ? '<span class="timeline-role-tag tag-verified" style="font-size: 9px; padding: 1px 4px; margin-left: 4px;">Verified</span>' : ''}
              </div>
              <div style="font-size: 12.5px; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHTML(remarkSnippet)}">
                "${escapeHTML(remarkSnippet)}"
              </div>
            </td>
            <td>
              ${photoUrl ? `
                <div style="cursor: pointer; display: inline-block;" onclick="window.assetApp.openLightbox('${photoUrl}', '${escapeHTML(task.assetName)} — Deleted Remark Photo')">
                  <img src="${photoUrl}" alt="Proof" style="width: 38px; height: 38px; border-radius: 4px; object-fit: cover; border: 1px solid var(--border-color); display: block;">
                </div>
              ` : '<span style="color: var(--text-muted); font-size: 12px;">—</span>'}
            </td>
            <td>
              <div style="font-size: 12px; color: var(--text-main); font-weight: 500;">${escapeHTML(deletedDateStr)}</div>
              <div style="font-size: 11px; color: var(--text-muted);">By: ${escapeHTML(comment.deletedBy || 'Admin')}</div>
            </td>
            <td style="text-align: right;">
              <div style="display: flex; gap: 8px; justify-content: flex-end; align-items: center;">
                <button type="button" class="btn btn-sm btn-restore" onclick="window.assetApp.restoreComment('${task.id}', '${comment.id}')" title="Restore remark back to task timeline">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="1 4 1 10 7 10"></polyline>
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                  </svg>
                  <span>Restore</span>
                </button>
                <button type="button" class="btn btn-danger-ghost btn-sm" onclick="window.assetApp.permanentlyDeleteComment('${task.id}', '${comment.id}')" title="Permanently delete remark forever">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                  <span>Delete Forever</span>
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  function restoreTask(taskId) {
    if (!isAdmin()) return;
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    task.isDeleted = false;
    delete task.deletedAt;
    delete task.deletedBy;

    saveState();
    syncTaskToCloud(task);

    // Notify the store account in realtime
    sendAppNotification({
      target: task.store,
      type: 'task_restored',
      title: 'Task Restored from Recycle Bin',
      message: `Admin restored maintenance task for "${task.assetName}" back to active schedule.`,
      taskId: task.id,
      sender: 'Admin (Headquarters)'
    });

    render();
    renderRecycleBinModal();
    showToast(`Restored "${task.assetName}" back to ${task.store} active tasks.`);
  }

  async function restoreComment(taskId, commentId) {
    if (!isAdmin()) return;
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    const localComment = (task.comments || []).find(c => c.id === commentId);
    if (!localComment) return;

    const applyRestore = (targetTask) => {
      const c = (targetTask.comments || []).find(item => item.id === commentId);
      if (!c) return null;
      c.isDeleted = false;
      delete c.deletedAt;
      delete c.deletedBy;
      if (c.proofImage && !targetTask.proofImage) {
        targetTask.proofImage = c.proofImage;
      }
      if (c.remarks && !targetTask.completionRemarks) {
        targetTask.completionRemarks = c.remarks;
      }
      return targetTask;
    };

    try {
      const committed = await mutateTaskInCloud(taskId, applyRestore, task);
      if (!committed) return;
      saveState();

      if (state.activeDrawerTaskId === taskId) {
        switchDrawerTab(state.drawerActiveTab || 'all');
      }
      render();
      updateKPIsAndHeader();
      renderRecycleBinModal();
      showToast(`Restored remark and photo back to "${committed.assetName}".`);
    } catch (err) {
      console.warn('Error restoring comment:', err);
      alert('Failed to sync restored remark to Cloud. Please check your connection and try again.');
    }
  }

  function permanentlyDeleteComment(taskId, commentId) {
    if (!isAdmin()) return;
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    const commentIdx = (task.comments || []).findIndex(c => c.id === commentId);
    if (commentIdx === -1) return;

    showConfirmModal({
      title: 'Permanently Delete Remark?',
      message: `Are you sure you want to permanently delete this remark?<br><br><small style="color: #DC2626;">This action cannot be undone and will permanently remove this remark and its attached image from both cloud and local databases.</small>`,
      iconType: 'danger',
      okText: 'Delete Forever',
      okClass: 'btn-danger',
      onConfirm: async () => {
        const applyPermanentDelete = (targetTask) => {
          const idx = (targetTask.comments || []).findIndex(c => c.id === commentId);
          if (idx === -1) return targetTask;
          const delProof = targetTask.comments[idx].proofImage;
          targetTask.comments.splice(idx, 1);

          if (delProof && targetTask.proofImage === delProof) {
            const remainingProof = (targetTask.comments || [])
              .filter(c => !c.isDeleted && c.proofImage)
              .reverse()[0]?.proofImage || null;
            targetTask.proofImage = remainingProof;
          }
          return targetTask;
        };

        try {
          const committed = await mutateTaskInCloud(taskId, applyPermanentDelete, task);
          if (!committed) return;
          saveState();

          if (state.activeDrawerTaskId === taskId) {
            switchDrawerTab(state.drawerActiveTab || 'all');
          }
          render();
          updateKPIsAndHeader();
          renderRecycleBinModal();
          showToast('Remark permanently deleted.');
        } catch (err) {
          console.warn('Error permanently deleting comment:', err);
          alert('Failed to permanently delete remark from Cloud. Please check your connection and try again.');
        }
      }
    });
  }

  function deleteCommentToRecycleBin(taskId, commentId) {
    if (!isAdmin()) return;
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    const comment = (task.comments || []).find(c => c.id === commentId);
    if (!comment) return;

    showConfirmModal({
      title: 'Move Remark to Recycle Bin?',
      message: `Are you sure you want to move this remark to the Recycle Bin?<br><br><small style="color: var(--text-muted);">This remark and its attached photo will be hidden from the active task activity log and can be restored at any time from the Recycle Bin.</small>`,
      iconType: 'danger',
      okText: 'Move to Trash',
      okClass: 'btn-danger',
      onConfirm: async () => {
        const deletedAt = new Date().toISOString();
        const deletedBy = getCurrentUserLabel();
        const applySoftDelete = (targetTask) => {
          const c = (targetTask.comments || []).find(item => item.id === commentId);
          if (!c) return targetTask;
          c.isDeleted = true;
          c.deletedAt = deletedAt;
          c.deletedBy = deletedBy;

          if (c.proofImage && (targetTask.proofImage === c.proofImage || !targetTask.proofImage)) {
            const remainingProof = (targetTask.comments || [])
              .filter(item => item.id !== commentId && !item.isDeleted && item.proofImage)
              .reverse()[0]?.proofImage || null;
            targetTask.proofImage = remainingProof;
          }
          if (c.remarks && targetTask.completionRemarks === c.remarks) {
            const remainingRemarks = (targetTask.comments || [])
              .filter(item => item.id !== commentId && !item.isDeleted && item.remarks)
              .reverse()[0]?.remarks || '';
            targetTask.completionRemarks = remainingRemarks;
          }
          return targetTask;
        };

        try {
          const committed = await mutateTaskInCloud(taskId, applySoftDelete, task);
          if (!committed) return;
          saveState();

          if (state.activeDrawerTaskId === taskId) {
            switchDrawerTab(state.drawerActiveTab || 'all');
          }
          render();
          updateKPIsAndHeader();
          if (el.recycleBinModal && el.recycleBinModal.classList.contains('open')) {
            renderRecycleBinModal();
          }
          showToast('Remark and uploaded image moved to Recycle Bin.');
        } catch (err) {
          console.warn('Error deleting comment to recycle bin:', err);
          alert('Failed to delete remark from Cloud. Please check your connection and try again.');
        }
      }
    });
  }

  function deletePhotoFromTask(taskId, commentId, encodedPhotoSrc) {
    if (!isAdmin()) return;
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const photoSrc = encodedPhotoSrc ? decodeURIComponent(encodedPhotoSrc) : null;

    showConfirmModal({
      title: 'Delete Uploaded Photo?',
      message: `Are you sure you want to delete this uploaded evidence photo from <strong>"${escapeHTML(task.assetName)}"</strong>?<br><br><small style="color: #DC2626;">The photo will be permanently deleted and removed from this asset across both Admin and Store accounts.</small>`,
      iconType: 'danger',
      okText: 'Delete Photo',
      okClass: 'btn-danger',
      onConfirm: () => {
        let modified = false;

        // 1. Remove from comment if commentId specified
        if (commentId && task.comments) {
          const comment = task.comments.find(c => c.id === commentId);
          if (comment && comment.proofImage) {
            comment.proofImage = null;
            comment.editedAt = new Date().toISOString();
            comment.editedBy = getCurrentUserLabel();
            modified = true;
          }
        }

        // 2. Remove from any comment matching photoSrc
        if (photoSrc && task.comments) {
          task.comments.forEach(c => {
            if (c.proofImage === photoSrc) {
              c.proofImage = null;
              c.editedAt = new Date().toISOString();
              c.editedBy = getCurrentUserLabel();
              modified = true;
            }
          });
        }

        // 3. Recompute or clear task.proofImage
        if (!photoSrc || task.proofImage === photoSrc || commentId) {
          const remainingProof = (task.comments || [])
            .filter(c => !c.isDeleted && c.proofImage && (!photoSrc || c.proofImage !== photoSrc))
            .reverse()[0]?.proofImage || null;
          task.proofImage = remainingProof;
          modified = true;
        }

        if (modified) {
          saveState();
          syncTaskToCloud(task);

          // Cross-notify the store account
          sendAppNotification({
            target: task.store,
            type: 'remark_updated',
            title: 'Evidence Photo Removed',
            message: `Admin removed an uploaded photo on task "${task.assetName}".`,
            taskId: task.id,
            sender: 'Admin (Headquarters)'
          });

          if (state.activeDrawerTaskId === taskId) {
            switchDrawerTab(state.drawerActiveTab || 'photos');
          }
          render();
          showToast(`Uploaded photo deleted and synced to ${task.store} account.`);
        }
      }
    });
  }

  function restoreAllDeletedTasks() {
    if (!isAdmin()) return;
    const currentTab = state.recycleBinTab || 'tasks';

    if (currentTab === 'comments') {
      let restoredCount = 0;
      state.tasks.forEach(task => {
        let taskChanged = false;
        (task.comments || []).forEach(c => {
          if (c.isDeleted) {
            c.isDeleted = false;
            delete c.deletedAt;
            delete c.deletedBy;
            taskChanged = true;
            restoredCount++;
          }
        });
        if (taskChanged) {
          syncTaskToCloud(task);
        }
      });
      if (restoredCount === 0) return;
      saveState();
      render();
      if (state.activeDrawerTaskId) {
        switchDrawerTab(state.drawerActiveTab || 'all');
      }
      renderRecycleBinModal();
      showToast(`Restored all ${restoredCount} remark(s) to active timelines.`);
      return;
    }

    const deletedTasks = state.tasks.filter(t => t.isDeleted);
    if (deletedTasks.length === 0) return;

    deletedTasks.forEach(task => {
      task.isDeleted = false;
      delete task.deletedAt;
      delete task.deletedBy;
      syncTaskToCloud(task);
      sendAppNotification({
        target: task.store,
        type: 'task_restored',
        title: 'Task Restored from Recycle Bin',
        message: `Admin restored maintenance task for "${task.assetName}" back to active schedule.`,
        taskId: task.id,
        sender: 'Admin (Headquarters)'
      });
    });

    saveState();
    render();
    renderRecycleBinModal();
    showToast(`Restored all ${deletedTasks.length} task(s) to active schedules.`);
  }

  function permanentlyDeleteTask(taskId) {
    if (!isAdmin()) return;
    const idx = state.tasks.findIndex(t => t.id === taskId);
    if (idx === -1) return;
    const task = state.tasks[idx];

    showConfirmModal({
      title: 'Permanently Delete Task?',
      message: `Are you sure you want to permanently delete <strong>"${escapeHTML(task.assetName)}"</strong> (${escapeHTML(task.store)})?<br><br><small style="color: #DC2626;">This action cannot be undone and will permanently erase this maintenance record from both cloud and local databases.</small>`,
      iconType: 'danger',
      okText: 'Delete Forever',
      okClass: 'btn-danger',
      onConfirm: () => {
        state.tasks.splice(idx, 1);
        saveState();
        removeTaskFromCloud(taskId);
        render();
        renderRecycleBinModal();
        showToast(`Asset "${task.assetName}" permanently deleted.`);
      }
    });
  }

  function emptyRecycleBin() {
    if (!isAdmin()) return;
    const currentTab = state.recycleBinTab || 'tasks';

    if (currentTab === 'comments') {
      let commentCount = 0;
      state.tasks.forEach(t => {
        (t.comments || []).forEach(c => {
          if (c.isDeleted) commentCount++;
        });
      });
      if (commentCount === 0) return;

      showConfirmModal({
        title: 'Empty Deleted Remarks?',
        message: `Are you sure you want to permanently delete all <strong>${commentCount}</strong> remark(s) in the Recycle Bin?<br><br><small style="color: #DC2626;">This cannot be undone. All deleted remarks will be purged forever.</small>`,
        iconType: 'danger',
        okText: 'Empty Remarks',
        okClass: 'btn-danger',
        onConfirm: () => {
          state.tasks.forEach(task => {
            if (task.comments && task.comments.length) {
              const beforeLen = task.comments.length;
              task.comments = task.comments.filter(c => !c.isDeleted);
              if (task.comments.length !== beforeLen) {
                syncTaskToCloud(task);
              }
            }
          });
          saveState();
          render();
          if (state.activeDrawerTaskId) {
            switchDrawerTab(state.drawerActiveTab || 'all');
          }
          renderRecycleBinModal();
          showToast(`Recycle Bin remarks emptied (${commentCount} permanently erased).`);
        }
      });
      return;
    }

    const count = state.tasks.filter(t => t.isDeleted).length;
    if (count === 0) return;

    showConfirmModal({
      title: 'Empty Recycle Bin Tasks?',
      message: `Are you sure you want to permanently delete all <strong>${count}</strong> task(s) in the Recycle Bin?<br><br><small style="color: #DC2626;">This cannot be undone. All deleted tasks will be purged from the database forever.</small>`,
      iconType: 'danger',
      okText: 'Empty Bin',
      okClass: 'btn-danger',
      onConfirm: () => {
        const toDelete = state.tasks.filter(t => t.isDeleted);
        state.tasks = state.tasks.filter(t => !t.isDeleted);
        toDelete.forEach(t => removeTaskFromCloud(t.id));
        saveState();
        render();
        renderRecycleBinModal();
        showToast(`Recycle Bin emptied (${count} tasks permanently erased).`);
      }
    });
  }

  function handleAddStoreSubmit(e) {
    e.preventDefault();
    if (!isAdmin()) return;

    const name = el.newStoreName.value.trim();
    const code = el.newStoreCode.value.trim();
    const manager = el.newStoreManager.value.trim();
    const pin = el.newStorePin.value.trim();

    if (!name || !code || !pin) {
      alert('Please fill in Store Name, Code, and Access PIN.');
      return;
    }

    // Check duplicate
    if (state.storeAccounts.some(s => s.name.toLowerCase() === name.toLowerCase())) {
      alert('A store branch with this name already exists.');
      return;
    }

    const newStore = {
      id: 'store-' + Date.now(),
      name,
      code,
      manager,
      pin,
      createdAt: new Date().toISOString()
    };

    state.storeAccounts.push(newStore);
    saveState();
    syncStoreToCloud(newStore);
    syncStoreOptions();
    renderStoreAccountsList();
    render();
    el.addStoreForm.reset();
    showToast(`Store "${name}" successfully added and saved to Cloud!`);
  }

  // =========================================================================
  // Task Completion Verification Workflow (With Date of Completion)
  // =========================================================================

  function triggerTaskCompletion(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    // Strict Permission Check: Store account must NOT be able to reopen asset task
    if (task.status === 'Completed' || task.completedAt) {
      if (!isAdmin()) {
        alert('Permission Denied: Store accounts cannot reopen completed tasks. Only an Administrator can reopen a completed task.');
        return;
      }

      showConfirmModal({
        title: 'Reopen Task?',
        message: `Are you sure you want to reopen <strong>"${escapeHTML(task.assetName)}"</strong> (${escapeHTML(task.store)})?<br><br><small style="color: var(--text-muted);">This will reset its completed status so the store can perform new maintenance, upload fresh photo verification, and update remarks.</small>`,
        iconType: 'primary',
        okText: 'Yes, Reopen Task',
        okClass: 'btn-primary',
        onConfirm: () => {
          task.completedAt = null;
          task.status = calculateTaskStatus(task);

          task.comments = task.comments || [];
          task.comments.push({
            id: 'c-' + Date.now(),
            author: getCurrentUserLabel(),
            role: isAdmin() ? 'admin' : 'store',
            text: `Task reopened by ${getCurrentUserLabel()}.`,
            timestamp: new Date().toISOString()
          });
          showToast(`Task reopened: ${task.assetName}`);
          saveState();
          syncTaskToCloud(task);

          // Notify Store that task has been reopened
          sendAppNotification({
            target: task.store,
            type: 'task_reopened',
            title: 'Task Reopened by Admin',
            message: `Admin reopened "${task.assetName}" at ${task.store} for a new maintenance cycle.`,
            taskId: task.id,
            sender: 'Admin (Headquarters)'
          });

          render();
          if (state.activeDrawerTaskId === taskId) {
            openCommentsDrawer(taskId);
          }
        }
      });
      return;
    }

    openCompletionModal(task);
  }

  // Start Next Recurring Maintenance Cycle Early (Store & Admin)
  function startNextCycleEarly(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const nextCycleDate = (task.nextCycleDueDate && (!task.dueDate || task.nextCycleDueDate > task.dueDate))
      ? task.nextCycleDueDate
      : calculateNextCycleDate(task.completedAt || task.dueDate || TODAY_STR, task.cycle);
    if (!nextCycleDate || task.cycle === 'One-Time Inspection') {
      alert('This task has no recurring maintenance cycle scheduled.');
      return;
    }

    const cycleName = task.cycle || 'Maintenance';
    const formattedDate = formatDateDisplay(nextCycleDate);

    const proceed = confirm(
      `Start the upcoming ${cycleName} cycle early for "${task.assetName}"?\n\n` +
      `• Scheduled Due Date: ${formattedDate}\n` +
      `• Assigned Store: ${task.store}\n\n` +
      `This will activate the new cycle so your store can perform maintenance and submit verification now.`
    );

    if (!proceed) return;

    const previousCompletedDate = task.completedAt || TODAY_STR;

    // 1. Advance task due date to the scheduled next cycle date
    task.dueDate = nextCycleDate;
    task.completedAt = null;
    task.completedTimestamp = null;
    task.completedBy = null;
    task.completionRemarks = null;

    // 2. Compute the subsequent next cycle due date after this one
    task.nextCycleDueDate = calculateNextCycleDate(nextCycleDate, task.cycle);

    // 3. Recalculate status for the new cycle
    task.status = calculateTaskStatus(task);

    // 4. Log activity remark
    task.comments = task.comments || [];
    task.comments.push({
      id: 'c-' + Date.now(),
      author: getCurrentUserLabel(),
      role: isAdmin() ? 'admin' : 'store',
      text: `🚀 Started next ${task.cycle} cycle early (Due: ${formattedDate}) by ${getCurrentUserLabel()}.\n(Previous cycle was completed on ${formatDateDisplay(previousCompletedDate)}).`,
      timestamp: new Date().toISOString()
    });

    saveState();
    syncTaskToCloud(task);
    render();

    showToast(`Started next ${cycleName} cycle (Due: ${formattedDate})! Submit verification when ready.`);

    // Open completion modal right away so the store can complete & verify immediately if they wish
    openCompletionModal(task);

    if (state.activeDrawerTaskId === taskId) {
      openCommentsDrawer(taskId);
    }
  }

  function openCompletionModal(task) {
    state.completingTaskId = task.id;
    state.completionAttachedImageData = null;
    state.completionAttachedImages = [];

    el.completionForm.reset();
    syncConditionOptions();

    el.completionTaskId.value = task.id;
    el.completionAssetName.textContent = task.assetName;
    el.completionAssetCategory.textContent = task.category;
    el.completionAssetLocation.textContent = `${task.store} • ${task.location}`;

    // Pre-fill completion date with today
    el.completionDateInput.value = TODAY_STR;

    const meta = getStatusMeta(task.status);
    el.completionStatusPill.textContent = meta.label;
    el.completionStatusPill.className = `status-chip ${meta.className}`;

    renderCompletionPreviews();

    if (el.completionStaffName) {
      el.completionStaffName.value = isAdmin() ? 'Admin (Headquarters)' : '';
    }
    el.completionRemarksInput.value = '';

    el.completionModal.classList.add('open');
    el.completionModal.setAttribute('aria-hidden', 'false');
    if (el.completionStaffName && !isAdmin()) {
      el.completionStaffName.focus();
    } else {
      el.completionRemarksInput.focus();
    }
  }

  function closeCompletionModal() {
    el.completionModal.classList.remove('open');
    el.completionModal.setAttribute('aria-hidden', 'true');
    state.completingTaskId = null;
    state.completionAttachedImageData = null;
    state.completionAttachedImages = [];
    renderCompletionPreviews();
  }

  function compressImage(file, maxDimension = 900, quality = 0.72) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > maxDimension) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            }
          } else {
            if (height > maxDimension) {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedDataUrl);
        };
        img.onerror = () => resolve(e.target.result);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  async function handleImageFileUpload(files) {
    if (!files) return;
    const fileList = (files instanceof FileList || Array.isArray(files)) ? Array.from(files) : [files];
    if (fileList.length === 0) return;

    for (const file of fileList) {
      if (!file.type || !file.type.startsWith('image/')) {
        alert(`File "${file.name || 'Selected file'}" is not an image (PNG, JPEG, WebP).`);
        continue;
      }

      try {
        const compressedDataUrl = await compressImage(file);
        if (compressedDataUrl) {
          addAttachedCompletionImage(compressedDataUrl);
        }
      } catch (err) {
        console.warn('Compression note:', err);
        const reader = new FileReader();
        reader.onload = function (e) {
          addAttachedCompletionImage(e.target.result);
        };
        reader.readAsDataURL(file);
      }
    }
  }

  function addAttachedCompletionImage(dataUrl) {
    if (!dataUrl) return;
    if (!state.completionAttachedImages) state.completionAttachedImages = [];
    state.completionAttachedImages.push(dataUrl);
    state.completionAttachedImageData = state.completionAttachedImages[0] || null;
    renderCompletionPreviews();
  }

  function removeCompletionImage(index) {
    if (!state.completionAttachedImages) return;
    state.completionAttachedImages.splice(index, 1);
    state.completionAttachedImageData = state.completionAttachedImages[0] || null;
    renderCompletionPreviews();
  }

  function removeAttachedCompletionImage() {
    state.completionAttachedImages = [];
    state.completionAttachedImageData = null;
    if (el.completionImageFile) el.completionImageFile.value = '';
    renderCompletionPreviews();
  }

  function renderCompletionPreviews() {
    const images = state.completionAttachedImages || [];
    if (!el.imagePreviewContainer || !el.uploadZonePrompt) return;

    if (images.length === 0) {
      el.imagePreviewContainer.classList.add('hidden');
      el.uploadZonePrompt.classList.remove('hidden');
      if (el.imagePreviewImg) el.imagePreviewImg.src = '';
      return;
    }

    el.uploadZonePrompt.classList.add('hidden');
    el.imagePreviewContainer.classList.remove('hidden');

    if (el.multiPreviewCount) {
      el.multiPreviewCount.textContent = `${images.length} ${images.length === 1 ? 'photo' : 'photos'} attached`;
    }

    if (el.imagePreviewGrid) {
      el.imagePreviewGrid.innerHTML = images.map((src, idx) => `
        <div class="preview-thumb-card" title="Attached photo #${idx + 1}">
          <img src="${src}" alt="Proof thumbnail #${idx + 1}" class="preview-thumb-img">
          <span class="preview-thumb-index">#${idx + 1}</span>
          <button type="button" class="btn-remove-thumb" onclick="window.assetApp.removeCompletionImage(${idx})" title="Remove this photo">
            ×
          </button>
        </div>
      `).join('');
    }

    if (el.imagePreviewImg) el.imagePreviewImg.src = images[0] || '';
  }

  function useSamplePhoto(sampleKey) {
    if (SAMPLE_PHOTOS[sampleKey]) {
      addAttachedCompletionImage(SAMPLE_PHOTOS[sampleKey]);
      showToast('Attached verification sample image');
    }
  }

  let isSubmittingCompletion = false;

  async function handleCompletionFormSubmit(e) {
    e.preventDefault();
    if (isSubmittingCompletion) return;

    const taskId = el.completionTaskId.value;
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const completionDate = el.completionDateInput.value;
    if (!completionDate) {
      alert('Please select the Date of Completion.');
      el.completionDateInput.focus();
      return;
    }

    const staffName = el.completionStaffName ? el.completionStaffName.value.trim() : '';
    if (!staffName) {
      alert('Please enter your name (staff member or technician who performed this work).');
      if (el.completionStaffName) el.completionStaffName.focus();
      return;
    }

    const remarks = el.completionRemarksInput.value.trim();
    if (!remarks) {
      alert('Please enter completion remarks describing the maintenance done.');
      el.completionRemarksInput.focus();
      return;
    }

    const attachedPhotos = (state.completionAttachedImages && state.completionAttachedImages.length)
      ? [...state.completionAttachedImages]
      : (state.completionAttachedImageData ? [state.completionAttachedImageData] : []);

    if (attachedPhotos.length === 0) {
      alert('Proof image is required before completing this task. Please attach or drop at least one equipment photo.');
      return;
    }

    const scheduledDate = task.dueDate || TODAY_STR;
    const condition = el.completionConditionSelect.value;
    const nowIso = new Date().toISOString();
    const proofUrl = attachedPhotos[0];

    // 1. Compute Next Maintenance Cycle due date from the scheduled date being completed
    const baseScheduledDate = task.dueDate || completionDate;
    const nextDate = (task.cycle && task.cycle !== 'One-Time Inspection')
      ? calculateNextCycleDate(baseScheduledDate, task.cycle)
      : null;
    let nextStatusText = '';
    if (nextDate && task.cycle !== 'One-Time Inspection') {
      const nextCycleStatus = calculateDateStatus(nextDate);
      const nextMeta = getStatusMeta(nextCycleStatus);
      nextStatusText = `\nNext ${task.cycle} Maintenance Scheduled: ${formatDateDisplay(nextDate)} (${nextMeta.label})`;
    }

    const verificationComment = {
      id: generateUniqueCommentId(),
      author: `${staffName} (${task.store})`,
      role: isAdmin() ? 'admin' : 'store',
      text: `✅ Maintenance Completed\nTask Scheduled Date: ${formatDateDisplay(scheduledDate)}\nCompleted on: ${formatDateDisplay(completionDate)} by ${staffName}\nNext Cycle Date: ${nextDate ? formatDateDisplay(nextDate) : 'None (One-Time)'}\nRemarks: ${remarks}`,
      remarks: remarks,
      scheduledDueDate: scheduledDate,
      completionDate: completionDate,
      nextCycleDueDate: nextDate || null,
      nextScheduleText: nextStatusText ? nextStatusText.trim() : '',
      proofImage: proofUrl,
      timestamp: nowIso,
      isVerification: true
    };
    if (attachedPhotos.length > 1) {
      verificationComment.proofImages = attachedPhotos;
    }

    const submitBtn = el.completionForm ? el.completionForm.querySelector('button[type="submit"]') : null;
    const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    isSubmittingCompletion = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';
    }

    try {
      const committedTask = await mutateTaskInCloud(taskId, (targetTask) => {
        targetTask.comments = targetTask.comments || [];
        if (!targetTask.comments.some(c => c.id === verificationComment.id)) {
          targetTask.comments.push(verificationComment);
        }

        if (nextDate && targetTask.cycle !== 'One-Time Inspection') {
          targetTask.dueDate = nextDate;
          targetTask.nextCycleDueDate = calculateNextCycleDate(nextDate, targetTask.cycle);
          targetTask.status = calculateDateStatus(nextDate);
          targetTask.completedAt = null;
          targetTask.completedBy = null;
        } else {
          targetTask.status = 'Upcoming';
          targetTask.completedAt = completionDate;
          targetTask.completedBy = staffName;
        }
        targetTask.condition = condition;
        targetTask.completionRemarks = remarks;
        targetTask.proofImage = proofUrl;
        delete targetTask.proofImages;
        return targetTask;
      }, task);

      if (!committedTask) return;

      saveState();

      // Notify Admin that task has been completed with photo verification
      sendAppNotification({
        target: 'admin',
        type: 'task_completed',
        title: 'Task Completed & Verified',
        message: `${staffName} (${committedTask.store}) completed maintenance on "${committedTask.assetName}" with verified photo proof.`,
        taskId: committedTask.id,
        sender: `${staffName} (${committedTask.store})`
      });

      closeCompletionModal();
      render();

      if (nextDate && committedTask.cycle !== 'One-Time Inspection') {
        const nextCycleStatus = calculateDateStatus(nextDate);
        const nextMeta = getStatusMeta(nextCycleStatus);
        showToast(`Task completed on ${formatDateDisplay(completionDate)}! Next ${committedTask.cycle} cycle: ${formatDateDisplay(nextDate)} (${nextMeta.label})`);
      } else {
        showToast(`Task marked completed on ${formatDateDisplay(completionDate)} with verified photo!`);
      }

      if (state.activeDrawerTaskId === taskId) {
        openCommentsDrawer(taskId);
      }
    } catch (err) {
      console.warn('Error completing task in cloud:', err);
      alert(getCloudSaveErrorMessage(err, 'save task completion'));
    } finally {
      isSubmittingCompletion = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
    }
  }

  // =========================================================================
  // Lightbox Image Viewer
  // =========================================================================

  function openLightbox(imageSrc, caption = 'Maintenance Photo Evidence') {
    if (!imageSrc) return;
    el.lightboxImage.src = imageSrc;
    el.lightboxCaption.textContent = caption;
    el.lightboxModal.classList.add('open');
    el.lightboxModal.setAttribute('aria-hidden', 'false');
  }

  function closeLightbox() {
    el.lightboxModal.classList.remove('open');
    el.lightboxModal.setAttribute('aria-hidden', 'true');
    setTimeout(() => {
      el.lightboxImage.src = '';
    }, 200);
  }

  // =========================================================================
  // Task Create / Edit Modal (Admin Only) with Specific Next Cycle Date & Custom Category & Custom Condition
  // =========================================================================

  function updateModalNextCyclePreview() {
    if (!el.formNextCycleDate || !el.formNextCycleStatusPreview) return;
    const dateVal = el.formNextCycleDate.value;
    if (!dateVal) {
      el.formNextCycleStatusPreview.textContent = 'Not Set';
      el.formNextCycleStatusPreview.className = 'status-chip chip-upcoming';
      return;
    }
    const status = calculateDateStatus(dateVal);
    const meta = getStatusMeta(status);
    el.formNextCycleStatusPreview.textContent = meta.label;
    el.formNextCycleStatusPreview.className = `status-chip ${meta.className}`;
  }

  function autoCalculateModalNextCycle() {
    const baseDate = el.formDueDate.value || TODAY_STR;
    const cycle = el.formCycle.value;
    const calculated = calculateNextCycleDate(baseDate, cycle);
    if (calculated) {
      el.formNextCycleDate.value = calculated;
    } else if (cycle === 'Custom Scheduled Date') {
      if (!el.formNextCycleDate.value || el.formNextCycleDate.value <= baseDate) {
        el.formNextCycleDate.value = calculateNextCycleDate(baseDate, 'Monthly') || baseDate;
      }
    } else {
      el.formNextCycleDate.value = '';
    }
    updateModalNextCyclePreview();
  }

  function openTaskModal(taskId = null) {
    if (!isAdmin()) {
      alert('Store accounts cannot edit task details or schedule tasks. Only Admins can modify tasks.');
      return;
    }

    if (state.storeAccounts.length === 0) {
      if (confirm('No store branches exist yet. Would you like to create a store branch first in Store Credentials?')) {
        openStoreManagementModal();
      }
      return;
    }

    el.taskForm.reset();
    hideCustomCategoryInput();
    hideCustomConditionInput();
    syncCategoryOptions();
    syncConditionOptions();
    closeSidebar();

    if (taskId) {
      const task = state.tasks.find(t => t.id === taskId);
      if (!task) return;
      el.modalTitle.textContent = 'Edit Asset Task';
      el.formTaskId.value = task.id;
      el.formAssetName.value = task.assetName || '';

      // Ensure category exists in list
      if (task.category && !state.categories.includes(task.category)) {
        state.categories.push(task.category);
        syncCategoryOptions();
        syncMetadataToCloud();
      }
      el.formCategory.value = task.category || '';

      // Ensure condition exists in list
      if (task.condition && !state.conditions.includes(task.condition)) {
        state.conditions.push(task.condition);
        syncConditionOptions();
        syncMetadataToCloud();
      }
      el.formCondition.value = task.condition || 'Good';

      el.formStore.value = task.store || '';
      el.formLocation.value = task.location || '';
      el.formDueDate.value = task.dueDate || '';
      el.formCycle.value = task.cycle || 'Monthly';
      el.formSerial.value = task.serialNumber || '';
      el.formCost.value = task.estimatedCost || '';
      el.formPriority.value = task.priority || 'Medium';
      el.formDescription.value = task.description || '';

      // Specific next cycle date set by admin or auto-computed
      if (task.nextCycleDueDate && (!task.dueDate || task.nextCycleDueDate > task.dueDate)) {
        el.formNextCycleDate.value = task.nextCycleDueDate;
      } else {
        const autoNext = calculateNextCycleDate(task.dueDate || TODAY_STR, task.cycle);
        el.formNextCycleDate.value = autoNext || '';
      }

      if (task.status === 'Completed') {
        el.formStatusOverride.value = 'Completed';
      } else {
        el.formStatusOverride.value = 'auto';
      }
    } else {
      el.modalTitle.textContent = 'Create Asset Task';
      el.formTaskId.value = '';
      el.formDueDate.value = TODAY_STR;
      el.formCycle.value = 'Monthly';
      el.formCondition.value = state.conditions[0] || 'Excellent';
      el.formPriority.value = 'Medium';
      el.formStatusOverride.value = 'auto';

      const autoNext = calculateNextCycleDate(TODAY_STR, 'Monthly');
      el.formNextCycleDate.value = autoNext || '';
    }

    updateModalNextCyclePreview();
    el.formStatusOverrideContainer.classList.remove('hidden');
    el.taskModal.classList.add('open');
    el.taskModal.setAttribute('aria-hidden', 'false');
    el.formAssetName.focus();
  }

  function closeTaskModal() {
    el.taskModal.classList.remove('open');
    el.taskModal.setAttribute('aria-hidden', 'true');
    hideCustomCategoryInput();
    hideCustomConditionInput();
  }

  // Helper: Detect if a comment is an automated system audit log
  function isTimelineSystemEvent(c) {
    if (!c || !c.text) return false;
    if (c.isSystemEvent || c.isSystemLog) return true;
    const text = c.text.trim();
    return (
      text.includes('Started next') && text.includes('cycle early') ||
      text.startsWith('Task created in category') ||
      text.startsWith('Auto-scheduled next cycle') ||
      text.startsWith('Task schedule modified by') ||
      text.startsWith('Task reassigned to')
    );
  }
  // Helper: Collect all unique verified proof photos from comments and task
  function getTimelinePhotos(task) {
    if (!task) return [];
    const allPhotos = [];
    if (task.comments && task.comments.length) {
      task.comments.forEach(c => {
        if (!c.isDeleted) {
          const imgs = (Array.isArray(c.proofImages) && c.proofImages.length)
            ? c.proofImages
            : (c.proofImage ? [c.proofImage] : []);
          imgs.forEach((imgSrc, imgIdx) => {
            if (!allPhotos.some(p => p.src === imgSrc && p.commentId === c.id)) {
              allPhotos.push({
                src: imgSrc,
                date: c.completionDate || c.timestamp || 'Recent',
                author: c.author || 'Store Inspector',
                remarks: c.remarks || (c.text && !c.text.startsWith('✅ Maintenance Completed') && !c.text.startsWith('Task Completed on') ? c.text : ''),
                timestamp: c.timestamp,
                commentId: c.id,
                photoIndex: imgIdx
              });
            }
          });
        }
      });
    }
    const taskPhotos = (Array.isArray(task.proofImages) && task.proofImages.length)
      ? task.proofImages
      : (task.proofImage ? [task.proofImage] : []);
    taskPhotos.forEach(pSrc => {
      if (!allPhotos.some(p => p.src === pSrc)) {
        allPhotos.unshift({
          src: pSrc,
          date: task.completedAt || task.completedTimestamp || 'Latest Cycle',
          author: task.completedBy || 'Store Inspector',
          remarks: task.completionRemarks || '',
          timestamp: task.completedAt || ''
        });
      }
    });
    return allPhotos;
  }

  // Helper: Update Drawer Tab Badges (active / non-deleted items only)
  function updateDrawerBadges(task) {
    if (!task) return;
    const allPhotos = getTimelinePhotos(task);
    const activeComments = (task.comments || []).filter(c => !c.isDeleted);
    const remarksOnly = activeComments.filter(c => !isTimelineSystemEvent(c));

    if (el.tabAllCount) el.tabAllCount.textContent = activeComments.length;
    if (el.tabPhotosCount) el.tabPhotosCount.textContent = allPhotos.length;
    if (el.tabRemarksCount) el.tabRemarksCount.textContent = remarksOnly.length;
  }

  // Helper: Parse structured details from a timeline comment
  function parseTimelineComment(c, task) {
    if (!c) return { isSys: true, text: '', timestamp: '' };
    const isSys = isTimelineSystemEvent(c);
    if (isSys) {
      return { isSys: true, text: c.text, timestamp: c.timestamp };
    }

    const rawText = (c.text || '').trim();
    const hasProof = Boolean(c.proofImage);
    const isVerification = Boolean(c.isVerification || hasProof || rawText.includes('Task Completed') || rawText.includes('Task Completed on'));

    if (!isVerification) {
      return {
        isSys: false,
        isVerification: false,
        author: c.author || (c.role === 'admin' ? 'Admin' : 'Store Staff'),
        role: c.role || 'store',
        message: rawText,
        proofImage: c.proofImage || null,
        timestamp: c.timestamp
      };
    }

    // Parse verification milestone details
    let completionDate = c.completionDate || (task && task.completedAt) || '';
    let remarks = c.remarks || '';
    let scheduledDueDate = c.scheduledDueDate || '';
    let nextCycleDateStr = c.nextCycleDueDate || '';

    if (!remarks || !scheduledDueDate || !nextCycleDateStr) {
      const lines = rawText.split('\n');
      lines.forEach(line => {
        const trimmed = line.trim();
        if (trimmed.includes('Task Scheduled Date:') || trimmed.includes('Task Date Sched:')) {
          scheduledDueDate = trimmed.replace(/.*(?:Task Scheduled Date|Task Date Sched):\s*/i, '').trim();
        } else if (trimmed.includes('Next Cycle Date:')) {
          nextCycleDateStr = trimmed.replace(/.*Next Cycle Date:\s*/i, '').trim();
        } else if (trimmed.includes('Remarks:')) {
          const idx = trimmed.indexOf('Remarks:');
          remarks = trimmed.substring(idx + 8).trim();
        } else if (trimmed.includes('Next') && trimmed.includes('Scheduled:')) {
          if (!nextCycleDateStr) nextCycleDateStr = trimmed.replace(/.*Scheduled:\s*/i, '').trim();
        } else if (!trimmed.startsWith('✅') && !trimmed.startsWith('Task Completed') && !trimmed.startsWith('Completed:')) {
          if (!remarks) remarks = trimmed;
        }
      });
    }

    if (!remarks && task && task.completionRemarks) {
      remarks = task.completionRemarks;
    }

    const photos = (Array.isArray(c.proofImages) && c.proofImages.length)
      ? c.proofImages
      : (c.proofImage ? [c.proofImage] : []);

    return {
      isSys: false,
      isVerification: true,
      author: c.author || (task && task.completedBy ? `${task.completedBy} (${task.store})` : (c.role === 'admin' ? 'Admin' : 'Store Staff')),
      role: c.role || 'store',
      scheduledDueDate: scheduledDueDate || (task && task.dueDate),
      completionDate: completionDate,
      nextCycleDateStr: nextCycleDateStr || c.nextScheduleText || '',
      remarks: remarks,
      proofImage: c.proofImage || (photos[0] || null),
      proofImages: photos,
      timestamp: c.timestamp,
      editedAt: c.editedAt,
      editedBy: c.editedBy
    };
  }

  // Toggle Instructions Accordion in Drawer
  function toggleDrawerInstructions() {
    if (!el.drawerInstructionsBox || !el.drawerInstructionsContent) return;
    const isOpen = el.drawerInstructionsBox.classList.contains('open');
    if (isOpen) {
      el.drawerInstructionsBox.classList.remove('open');
      el.drawerInstructionsContent.classList.add('hidden');
      if (el.drawerInstructionsToggle) el.drawerInstructionsToggle.setAttribute('aria-expanded', 'false');
    } else {
      el.drawerInstructionsBox.classList.add('open');
      el.drawerInstructionsContent.classList.remove('hidden');
      if (el.drawerInstructionsToggle) el.drawerInstructionsToggle.setAttribute('aria-expanded', 'true');
    }
  }

  // Render Preset Action Chips
  function renderDrawerQuickChips() {
    if (!el.drawerQuickChips) return;
    const adminChips = [
      '📌 Approved & Logged',
      '⚠️ Re-inspection Needed',
      '🔍 Upload Clearer Photo',
      '🛠️ Contractor Contacted',
      '💬 General Note'
    ];
    const storeChips = [
      '✅ Routine Clean Done',
      '⚠️ Replacement Part Needed',
      '📞 Contacting Technician',
      '⏳ Pending Manager Check',
      '📸 Proof Photo Uploaded'
    ];

    const chips = isAdmin() ? adminChips : storeChips;
    el.drawerQuickChips.innerHTML = chips.map(chip => `
      <button type="button" class="quick-chip" onclick="window.assetApp.insertQuickChipText('${escapeHTML(chip)}')">
        ${escapeHTML(chip)}
      </button>
    `).join('');
  }

  // Insert Quick Chip text into Comment Box
  function insertQuickChipText(chipText) {
    if (!el.commentInput) return;
    const current = el.commentInput.value.trim();
    if (!current) {
      el.commentInput.value = chipText + ' — ';
    } else {
      el.commentInput.value = current + ' | ' + chipText;
    }
    el.commentInput.focus();
  }

  // Switch Drawer Segmented Tabs
  function switchDrawerTab(tabName, options = {}) {
    state.drawerActiveTab = tabName;
    const tabBtns = document.querySelectorAll('.drawer-tab-btn');
    tabBtns.forEach(btn => {
      if (btn.dataset.tab === tabName) {
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
      } else {
        btn.classList.remove('active');
        btn.setAttribute('aria-selected', 'false');
      }
    });

    const task = state.tasks.find(t => t.id === state.activeDrawerTaskId);
    if (!task) return;

    updateDrawerBadges(task);

    if (tabName === 'photos') {
      if (el.drawerViewTimeline) el.drawerViewTimeline.classList.add('hidden');
      if (el.drawerViewPhotos) el.drawerViewPhotos.classList.remove('hidden');
      renderPhotosGallery(task, getTimelinePhotos(task));
    } else {
      if (el.drawerViewPhotos) el.drawerViewPhotos.classList.add('hidden');
      if (el.drawerViewTimeline) el.drawerViewTimeline.classList.remove('hidden');
      renderTimelineStream(task, tabName, options);
    }
  }

  function refreshOpenDrawerView(task) {
    if (!task) return;
    const status = getTaskDisplayStatus(task);
    const meta = getStatusMeta(status);
    if (el.drawerStatusBadge) {
      el.drawerStatusBadge.textContent = meta.label;
      el.drawerStatusBadge.className = `status-chip ${meta.className}`;
    }
    if (el.drawerDueBadge) {
      el.drawerDueBadge.textContent = (task.status === 'Completed' && task.completedAt && task.cycle === 'One-Time Inspection')
        ? `Completed: ${formatDateDisplay(task.completedAt)}`
        : `Due: ${formatDateDisplay(task.dueDate)}`;
    }
    if (el.drawerConditionBadge) el.drawerConditionBadge.textContent = `Condition: ${task.condition}`;
    if (el.drawerCycleBadge) el.drawerCycleBadge.textContent = `Cycle: ${task.cycle || 'Monthly'}`;

    switchDrawerTab(state.drawerActiveTab || 'all', { preserveScroll: true });
  }

  // Render Connected Activity Timeline Stream
  function renderTimelineStream(task, mode = 'all', options = {}) {
    if (!el.commentsList) return;
    const drawerBody = document.querySelector('.drawer-body');
    const prevScrollTop = drawerBody ? drawerBody.scrollTop : 0;
    const wasNearBottom = drawerBody
      ? (drawerBody.scrollHeight - drawerBody.scrollTop - drawerBody.clientHeight) < 60
      : true;
    const allComments = (task.comments || []).filter(c => !c.isDeleted);
    let displayComments = allComments;

    if (mode === 'remarks') {
      displayComments = allComments.filter(c => !isTimelineSystemEvent(c));
    }

    if (displayComments.length === 0) {
      const msg = mode === 'remarks'
        ? 'No remarks or discussions posted yet. Use the note box below to start a conversation.'
        : 'No activity logged yet for this asset task.';
      el.commentsList.innerHTML = `
        <div class="empty-timeline-state">
          <div class="empty-timeline-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
          </div>
          <div class="empty-timeline-text">${escapeHTML(msg)}</div>
        </div>
      `;
      return;
    }

    el.commentsList.innerHTML = displayComments.map(c => {
      const parsed = parseTimelineComment(c, task);

      // 1. Compact System Event Pill
      if (parsed.isSys) {
        let sysIcon = '🔄';
        if (parsed.text.includes('Task created')) sysIcon = '✨';
        else if (parsed.text.includes('early')) sysIcon = '🚀';

        return `
          <div class="timeline-system-pill">
            <div class="system-pill-content">
              <span class="system-pill-icon">${sysIcon}</span>
              <span class="system-pill-text">${escapeHTML(parsed.text)}</span>
              <span class="system-pill-time">• ${formatTimeDisplay(parsed.timestamp)}</span>
            </div>
          </div>
        `;
      }

      const isRoleAdmin = parsed.role === 'admin';
      const authorName = parsed.author;
      const initials = authorName.replace(/[^a-zA-Z0-9]/g, '').substring(0, 2).toUpperCase() || 'U';

      // 2. Verified Completion Milestone Card
      if (parsed.isVerification) {
        const photoUrl = parsed.proofImage;
        const compDateStr = parsed.completionDate ? formatDateDisplay(parsed.completionDate) : formatTimeDisplay(parsed.timestamp);

        return `
          <div class="timeline-item">
            <div class="timeline-avatar avatar-verified">
              ✓
            </div>
            <div class="timeline-card card-verified">
              <div class="timeline-card-header">
                <div class="timeline-author-info">
                  <span class="timeline-author-name">${escapeHTML(authorName)}</span>
                  <span class="timeline-role-tag tag-verified">Proof Verified ✓</span>
                  ${c.editedAt ? `<span class="timeline-edited-tag" title="Edited on ${formatTimeDisplay(c.editedAt)} by ${escapeHTML(c.editedBy || 'Admin')}">(Edited)</span>` : ''}
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="timeline-time">${formatTimeDisplay(parsed.timestamp)}</span>
                  ${isAdmin() ? `
                    <button type="button" class="btn-edit-comment" onclick="window.assetApp.openEditCommentModal('${task.id}', '${c.id}')" title="Edit remark & replace photo (Admin)">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                      <span>Edit</span>
                    </button>
                    <button type="button" class="btn-delete-comment" onclick="window.assetApp.deleteCommentToRecycleBin('${task.id}', '${c.id}')" title="Move remark to Recycle Bin (Admin)">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                      <span>Delete</span>
                    </button>
                  ` : ''}
                </div>
              </div>

              <!-- Structured Completion Summary Strip -->
              <div class="timeline-completion-strip">
                <div class="timeline-completion-row">
                  <span>📅 <strong>Task Date Sched:</strong></span>
                  <span class="highlight-date">${formatDateDisplay(parsed.scheduledDueDate || task.dueDate)}</span>
                </div>
                <div class="timeline-completion-row">
                  <span>✅ <strong>When Completed:</strong></span>
                  <span class="highlight-date">${compDateStr}</span>
                </div>
                ${(parsed.nextCycleDateStr || parsed.nextCycleInfo) ? `
                  <div class="timeline-next-schedule-row">
                    <span>🔄 <strong>Next Cycle Date:</strong></span>
                    <span class="highlight-date" style="color: #7C3AED; font-weight: 600;">${formatDateDisplay(parsed.nextCycleDateStr || parsed.nextCycleInfo)}</span>
                  </div>
                ` : ''}
              </div>

              <!-- Staff Remarks Box -->
              ${parsed.remarks ? `
                <div class="timeline-remarks-card">
                  <div class="timeline-remarks-label">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    </svg>
                    Remarks:
                  </div>
                  <div class="timeline-remarks-text">"${escapeHTML(parsed.remarks)}"</div>
                </div>
              ` : ''}

              <!-- Photo Proof Attached Preview -->
              ${parsed.proofImages && parsed.proofImages.length > 1 ? `
                <div class="timeline-proof-gallery">
                  ${parsed.proofImages.map((pUrl, pIdx) => `
                    <div class="timeline-gallery-item" onclick="window.assetApp.openLightbox('${pUrl}', '${escapeHTML(task.assetName)} — Verified Photo #${pIdx + 1} (${compDateStr})')" title="Click to view full image">
                      <img src="${pUrl}" alt="Photo #${pIdx + 1}" class="timeline-gallery-img">
                      <span class="timeline-gallery-badge">Photo #${pIdx + 1}</span>
                    </div>
                  `).join('')}
                </div>
              ` : photoUrl ? `
                <div class="timeline-proof-preview" onclick="window.assetApp.openLightbox('${photoUrl}', '${escapeHTML(task.assetName)} — Verified Photo Proof (${compDateStr})')">
                  <img src="${photoUrl}" alt="Verified Proof Thumbnail" class="timeline-proof-thumb">
                  <div class="timeline-proof-details">
                    <span class="timeline-proof-title">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                        <circle cx="8.5" cy="8.5" r="1.5"></circle>
                        <polyline points="21 15 16 10 5 21"></polyline>
                      </svg>
                      Verified Maintenance Photo
                    </span>
                    <span class="timeline-proof-sub">Completed on ${compDateStr}</span>
                    <span class="timeline-proof-cta">
                      <span>Click to view full image</span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                        <polyline points="12 5 19 12 12 19"></polyline>
                      </svg>
                    </span>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }

      // 3. Regular Note / Communication Comment
      const roleTagHtml = isRoleAdmin
        ? `<span class="timeline-role-tag tag-admin">Admin HQ</span>`
        : `<span class="timeline-role-tag tag-store">Store</span>`;
      const avatarClass = isRoleAdmin ? 'avatar-admin' : 'avatar-store';

      return `
        <div class="timeline-item">
          <div class="timeline-avatar ${avatarClass}">
            ${escapeHTML(initials)}
          </div>
          <div class="timeline-card">
            <div class="timeline-card-header">
              <div class="timeline-author-info">
                <span class="timeline-author-name">${escapeHTML(authorName)}</span>
                ${roleTagHtml}
                ${c.editedAt ? `<span class="timeline-edited-tag" title="Edited on ${formatTimeDisplay(c.editedAt)} by ${escapeHTML(c.editedBy || 'Admin')}">(Edited)</span>` : ''}
              </div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <span class="timeline-time">${formatTimeDisplay(parsed.timestamp)}</span>
                ${isAdmin() ? `
                  <button type="button" class="btn-edit-comment" onclick="window.assetApp.openEditCommentModal('${task.id}', '${c.id}')" title="Edit comment & replace photo (Admin)">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                    <span>Edit</span>
                  </button>
                  <button type="button" class="btn-delete-comment" onclick="window.assetApp.deleteCommentToRecycleBin('${task.id}', '${c.id}')" title="Move comment to Recycle Bin (Admin)">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                    <span>Delete</span>
                  </button>
                ` : ''}
              </div>
            </div>
            <p class="timeline-message">${escapeHTML(parsed.message)}</p>
            ${parsed.proofImages && parsed.proofImages.length > 1 ? `
              <div class="timeline-proof-gallery">
                ${parsed.proofImages.map((pUrl, pIdx) => `
                  <div class="timeline-gallery-item" onclick="window.assetApp.openLightbox('${pUrl}', '${escapeHTML(task.assetName)} — Attachment #${pIdx + 1}')" title="Click to view full image">
                    <img src="${pUrl}" alt="Attachment #${pIdx + 1}" class="timeline-gallery-img">
                    <span class="timeline-gallery-badge">#${pIdx + 1}</span>
                  </div>
                `).join('')}
              </div>
            ` : parsed.proofImage ? `
              <div class="timeline-proof-preview" onclick="window.assetApp.openLightbox('${parsed.proofImage}', '${escapeHTML(task.assetName)} — Photo Attachment')">
                <img src="${parsed.proofImage}" alt="Attachment Thumbnail" class="timeline-proof-thumb">
                <div class="timeline-proof-details">
                  <span class="timeline-proof-title">📸 Attached Image</span>
                  <span class="timeline-proof-cta">
                    <span>Click to view full image</span>
                  </span>
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    if (drawerBody) {
      if (options.preserveScroll && !wasNearBottom) {
        drawerBody.scrollTop = prevScrollTop;
      } else {
        drawerBody.scrollTop = drawerBody.scrollHeight;
      }
    }
  }

  // Render Visual Photos & Proofs Gallery
  function renderPhotosGallery(task, allPhotos) {
    if (!el.photosGalleryGrid) return;

    if (!allPhotos || allPhotos.length === 0) {
      el.photosGalleryGrid.innerHTML = `
        <div class="empty-timeline-state">
          <div class="empty-timeline-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
          </div>
          <div class="empty-timeline-text">No verified maintenance photos logged yet.</div>
          <div class="empty-timeline-sub">When store managers complete cycles with photo proof, they will appear here.</div>
        </div>
      `;
      return;
    }

    el.photosGalleryGrid.innerHTML = allPhotos.map((p, idx) => `
      <div class="photo-proof-card">
        <div class="photo-proof-img-wrap" onclick="window.assetApp.openLightbox('${p.src}', '${escapeHTML(task.assetName)} — Photo Proof (${formatDateDisplay(p.date)})')">
          <img src="${p.src}" alt="Maintenance Proof ${idx + 1}" class="photo-proof-card-img">
          <span class="photo-proof-cycle-badge">📸 Cycle Proof #${idx + 1}</span>
          <span class="photo-proof-zoom-hint">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              <line x1="11" y1="8" x2="11" y2="14"></line>
              <line x1="8" y1="11" x2="14" y2="11"></line>
            </svg>
            Click to Enlarge
          </span>
        </div>
        <div class="photo-proof-body">
          <div class="photo-proof-meta-row">
            <span class="photo-proof-inspector">👤 ${escapeHTML(p.author || 'Store Inspector')}</span>
            <span>📅 ${formatDateDisplay(p.date)}</span>
          </div>
          ${p.remarks ? `<div class="photo-proof-remarks">"${escapeHTML(p.remarks)}"</div>` : ''}
          ${isAdmin() ? `
            <div style="margin-top: 8px; display: flex; justify-content: flex-end; gap: 6px; flex-wrap: wrap;">
              ${p.commentId ? `
                <button type="button" class="btn btn-secondary btn-sm" onclick="window.assetApp.openEditCommentModal('${task.id}', '${p.commentId}')" style="font-size: 11px; padding: 2px 8px;">
                  ✏️ Replace Photo / Edit
                </button>
              ` : ''}
              <button type="button" class="btn btn-danger-ghost btn-sm" onclick="window.assetApp.deletePhotoFromTask('${task.id}', '${p.commentId || ''}', '${encodeURIComponent(p.src)}')" style="font-size: 11px; padding: 2px 8px;" title="Delete this uploaded photo">
                🗑️ Delete Photo
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    `).join('');
  }

  let closeDrawerTimer = null;

  // Open Comments & Timeline Drawer
  function openCommentsDrawer(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task || (task.isDeleted && !isAdmin())) return;

    if (closeDrawerTimer) {
      clearTimeout(closeDrawerTimer);
      closeDrawerTimer = null;
    }
    state.activeDrawerTaskId = taskId;
    const isComplete = task.status === 'Completed' || Boolean(task.completedAt);
    const nextCycleDate = (task.nextCycleDueDate && (!task.dueDate || task.nextCycleDueDate > task.dueDate))
      ? task.nextCycleDueDate
      : calculateNextCycleDate(task.dueDate || TODAY_STR, task.cycle);
    const hasNextCycle = Boolean(nextCycleDate && task.cycle !== 'One-Time Inspection');
    const nextStatus = hasNextCycle ? calculateDateStatus(nextCycleDate) : null;
    const nextMeta = nextStatus ? getStatusMeta(nextStatus) : null;

    const status = getTaskDisplayStatus(task);
    const meta = getStatusMeta(status);
    const displayMeta = meta;

    if (el.drawerAssetName) el.drawerAssetName.textContent = task.assetName;
    if (el.drawerAssetMeta) el.drawerAssetMeta.textContent = `${task.store} • ${task.serialNumber ? '#' + task.serialNumber : task.category}`;
    if (el.drawerStatusBadge) {
      el.drawerStatusBadge.textContent = displayMeta.label;
      el.drawerStatusBadge.className = `status-chip ${displayMeta.className}`;
    }
    if (el.drawerDueBadge) {
      el.drawerDueBadge.textContent = (task.status === 'Completed' && task.completedAt && task.cycle === 'One-Time Inspection')
        ? `Completed: ${formatDateDisplay(task.completedAt)}`
        : `Due: ${formatDateDisplay(task.dueDate)}`;
    }
    if (el.drawerConditionBadge) el.drawerConditionBadge.textContent = `Condition: ${task.condition}`;
    if (el.drawerCycleBadge) el.drawerCycleBadge.textContent = `Cycle: ${task.cycle || 'Monthly'}`;

    // Setup Instructions Accordion
    if (el.drawerInstructionsBox && el.drawerInstructionsText) {
      if (task.description) {
        el.drawerInstructionsText.textContent = task.description;
        el.drawerInstructionsBox.classList.remove('hidden');
        el.drawerInstructionsBox.classList.remove('open');
        if (el.drawerInstructionsContent) el.drawerInstructionsContent.classList.add('hidden');
        if (el.drawerInstructionsToggle) el.drawerInstructionsToggle.setAttribute('aria-expanded', 'false');
      } else {
        el.drawerInstructionsBox.classList.add('hidden');
      }
    }

    // Collect Photos & Comments for tab badges
    updateDrawerBadges(task);

    // Render Quick Action Chips & Posting Author
    renderDrawerQuickChips();
    if (el.commentAuthorLabel) el.commentAuthorLabel.textContent = getCurrentUserLabel();

    // Reset and switch to active tab
    const initialTab = state.drawerActiveTab || 'all';
    switchDrawerTab(initialTab);

    if (el.commentsDrawer) {
      el.commentsDrawer.classList.remove('hidden');
      setTimeout(() => {
        el.commentsDrawer.classList.add('open');
        el.commentsDrawer.setAttribute('aria-hidden', 'false');
      }, 10);
    }
    if (el.commentInput) el.commentInput.value = '';
  }

  function closeCommentsDrawer() {
    if (!el.commentsDrawer) return;
    el.commentsDrawer.classList.remove('open');
    el.commentsDrawer.setAttribute('aria-hidden', 'true');
    if (closeDrawerTimer) clearTimeout(closeDrawerTimer);
    closeDrawerTimer = setTimeout(() => {
      closeDrawerTimer = null;
      if (el.commentsDrawer.classList.contains('open')) return;
      el.commentsDrawer.classList.add('hidden');
      state.activeDrawerTaskId = null;
    }, 280);
  }

  // Form Submit (Create / Edit) - Admin Only
  function handleFormSubmit(e) {
    e.preventDefault();
    if (!isAdmin()) {
      alert('Permission denied. Only Admins can modify task configurations.');
      return;
    }

    const taskId = el.formTaskId.value.trim();
    const isEdit = Boolean(taskId);

    const assetName = el.formAssetName.value.trim();
    let category = el.formCategory.value;

    if (category === '__NEW_CUSTOM__') {
      const customInputVal = el.formCustomCategoryInput.value.trim();
      if (!customInputVal) {
        alert('Please enter a name for the custom category or select an existing one.');
        el.formCustomCategoryInput.focus();
        return;
      }
      addCustomCategory(customInputVal);
      category = customInputVal;
    }

    let condition = el.formCondition.value;
    if (condition === '__NEW_CUSTOM_COND__') {
      const customCondVal = el.formCustomConditionInput.value.trim();
      if (!customCondVal) {
        alert('Please enter a name for the custom asset condition or select an existing one.');
        el.formCustomConditionInput.focus();
        return;
      }
      addCustomCondition(customCondVal);
      condition = customCondVal;
    }

    const store = el.formStore.value;
    const location = el.formLocation.value.trim();
    const dueDate = el.formDueDate.value;
    const cycle = el.formCycle.value;
    let nextCycleDueDate = el.formNextCycleDate.value || null;
    if (cycle && cycle !== 'One-Time Inspection' && dueDate) {
      if (!nextCycleDueDate || nextCycleDueDate <= dueDate) {
        nextCycleDueDate = calculateNextCycleDate(dueDate, cycle);
      }
    }
    const serialNumber = el.formSerial.value.trim();
    const estimatedCost = el.formCost.value ? parseFloat(el.formCost.value) : null;
    const priority = el.formPriority.value;
    const statusOverride = el.formStatusOverride.value;
    const description = el.formDescription.value.trim();

    if (!assetName || !category || !store || !location || !dueDate || !condition) {
      alert('Please fill in all required fields marked with *');
      return;
    }

    if (isEdit) {
      const taskIndex = state.tasks.findIndex(t => t.id === taskId);
      if (taskIndex === -1) return;

      const existing = state.tasks[taskIndex];
      let newStatus = existing.status;

      if (statusOverride === 'Completed') {
        newStatus = 'Completed';
        existing.completedAt = existing.completedAt || TODAY_STR;
      } else if (statusOverride === 'auto') {
        existing.completedAt = null;
        newStatus = calculateTaskStatus({ dueDate });
      } else {
        newStatus = statusOverride;
      }

      const updatedTask = {
        ...existing,
        assetName,
        category,
        store,
        location,
        dueDate,
        cycle,
        nextCycleDueDate,
        condition,
        serialNumber,
        estimatedCost,
        priority,
        status: newStatus,
        description
      };

      state.tasks[taskIndex] = updatedTask;
      saveState();
      syncTaskToCloud(updatedTask);

      // Notify Store of Task Updates
      sendAppNotification({
        target: updatedTask.store,
        type: 'task_updated',
        title: 'Task Details Updated',
        message: `Admin updated maintenance specifications/schedule for "${updatedTask.assetName}".`,
        taskId: updatedTask.id,
        sender: 'Admin (Headquarters)'
      });

      showToast(`Updated task: ${assetName} (Synced to Cloud)`);
    } else {
      const newTask = {
        id: 'task-' + Date.now(),
        assetName,
        category,
        store,
        location,
        dueDate,
        cycle,
        nextCycleDueDate,
        condition,
        serialNumber,
        estimatedCost,
        priority,
        status: statusOverride === 'Completed' ? 'Completed' : calculateTaskStatus({ dueDate }),
        completedAt: statusOverride === 'Completed' ? TODAY_STR : null,
        description,
        comments: [
          {
            id: 'c-' + Date.now(),
            author: getCurrentUserLabel(),
            role: 'admin',
            text: `Task created in category "${category}" (${cycle} cycle${nextCycleDueDate ? ` • Next: ${formatDateDisplay(nextCycleDueDate)}` : ''}). Assigned to ${store}.`,
            timestamp: new Date().toISOString()
          }
        ]
      };

      state.tasks.unshift(newTask);
      saveState();
      syncTaskToCloud(newTask);

      // Notify Assigned Store of New Task
      sendAppNotification({
        target: newTask.store,
        type: 'task_created',
        title: 'New Maintenance Task Assigned',
        message: `Admin assigned new ${newTask.cycle} maintenance for "${newTask.assetName}" at ${newTask.store} (Due: ${formatDateDisplay(newTask.dueDate)}).`,
        taskId: newTask.id,
        sender: 'Admin (Headquarters)'
      });

      showToast(`New task created for ${store} (Synced to Cloud)`);
    }

    closeTaskModal();
    render();
  }

  // =========================================================================
  // Admin Edit Comment / Remark & Replace Evidence Photo Logic
  // =========================================================================

  function openEditCommentModal(taskId, commentId) {
    if (!isAdmin()) return;
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    const comment = (task.comments || []).find(c => c.id === commentId);
    if (!comment) return;

    if (el.editCommentTaskId) el.editCommentTaskId.value = taskId;
    if (el.editCommentId) el.editCommentId.value = commentId;

    const parsed = parseTimelineComment(comment, task);
    const authorRoleTag = comment.role === 'admin' ? 'Admin HQ' : `Store Staff (${task.store})`;
    if (el.editCommentAuthorLabel) el.editCommentAuthorLabel.textContent = `${parsed.author} • ${authorRoleTag}`;
    if (el.editCommentTimeLabel) el.editCommentTimeLabel.textContent = `Posted on: ${formatTimeDisplay(comment.timestamp)}`;

    // Set text
    if (el.editCommentTextInput) {
      if (parsed.isVerification) {
        el.editCommentTextInput.value = parsed.remarks || comment.text || '';
      } else {
        el.editCommentTextInput.value = comment.text || '';
      }
    }

    // Set image preview if present
    state.editCommentImageData = comment.proofImage || null;
    if (state.editCommentImageData) {
      if (el.editCommentImagePreview) el.editCommentImagePreview.src = state.editCommentImageData;
      if (el.editCommentImagePreviewWrapper) el.editCommentImagePreviewWrapper.classList.remove('hidden');
    } else {
      if (el.editCommentImagePreview) el.editCommentImagePreview.src = '';
      if (el.editCommentImagePreviewWrapper) el.editCommentImagePreviewWrapper.classList.add('hidden');
    }

    if (el.editCommentModal) {
      el.editCommentModal.classList.add('open');
      el.editCommentModal.setAttribute('aria-hidden', 'false');
    }
    if (el.editCommentTextInput) el.editCommentTextInput.focus();
  }

  function closeEditCommentModal() {
    if (!el.editCommentModal) return;
    el.editCommentModal.classList.remove('open');
    el.editCommentModal.setAttribute('aria-hidden', 'true');
    state.editCommentImageData = null;
    if (el.editCommentForm) el.editCommentForm.reset();
  }

  async function handleEditCommentImageUpload(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file (PNG, JPEG, WebP).');
      return;
    }
    try {
      const compressed = await compressImage(file);
      if (compressed) {
        state.editCommentImageData = compressed;
        if (el.editCommentImagePreview) el.editCommentImagePreview.src = compressed;
        if (el.editCommentImagePreviewWrapper) el.editCommentImagePreviewWrapper.classList.remove('hidden');
      }
    } catch (e) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        state.editCommentImageData = ev.target.result;
        if (el.editCommentImagePreview) el.editCommentImagePreview.src = ev.target.result;
        if (el.editCommentImagePreviewWrapper) el.editCommentImagePreviewWrapper.classList.remove('hidden');
      };
      reader.readAsDataURL(file);
    }
  }

  async function handleEditCommentFormSubmit(e) {
    e.preventDefault();
    if (!isAdmin()) return;

    const taskId = el.editCommentTaskId.value;
    const commentId = el.editCommentId.value;
    const newText = el.editCommentTextInput.value.trim();
    if (!newText) {
      alert('Please enter remark text.');
      return;
    }

    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    const existingComment = (task.comments || []).find(c => c.id === commentId);
    if (!existingComment) return;

    const newImage = state.editCommentImageData;
    const editedAt = new Date().toISOString();
    const editedBy = getCurrentUserLabel();

    try {
      const committedTask = await mutateTaskInCloud(taskId, (targetTask) => {
        const c = (targetTask.comments || []).find(item => item.id === commentId);
        if (!c) return null;
        const oldImage = c.proofImage;

        c.editedAt = editedAt;
        c.editedBy = editedBy;

        if (c.isVerification) {
          c.remarks = newText;
          c.proofImage = newImage;

          const schedDate = c.scheduledDueDate || targetTask.dueDate;
          const compDate = c.completionDate || targetTask.completedAt || TODAY_STR;
          const nextDate = c.nextCycleDueDate || targetTask.nextCycleDueDate;

          c.text = `✅ Maintenance Completed\nTask Scheduled Date: ${formatDateDisplay(schedDate)}\nCompleted on: ${formatDateDisplay(compDate)} by ${c.author || 'Staff'}\nNext Cycle Date: ${nextDate ? formatDateDisplay(nextDate) : 'None'}\nRemarks: ${newText}`;

          if (targetTask.proofImage === oldImage || !targetTask.proofImage) {
            targetTask.proofImage = newImage || (targetTask.comments || []).filter(item => item.id !== commentId && !item.isDeleted && item.proofImage).reverse()[0]?.proofImage || null;
          }
          targetTask.completionRemarks = newText;
        } else {
          c.text = newText;
          c.proofImage = newImage;
          if (oldImage && targetTask.proofImage === oldImage) {
            targetTask.proofImage = newImage || (targetTask.comments || []).filter(item => item.id !== commentId && !item.isDeleted && item.proofImage).reverse()[0]?.proofImage || null;
          }
        }
        return targetTask;
      }, task);

      if (!committedTask) return;
      saveState();

      // Cross-notify the store account that Admin updated remarks/proof
      sendAppNotification({
        target: committedTask.store,
        type: 'remark_updated',
        title: 'Remark / Proof Updated by Admin',
        message: `Admin updated remarks/evidence photo on "${committedTask.assetName}".`,
        taskId: committedTask.id,
        sender: 'Admin (Headquarters)'
      });

      closeEditCommentModal();

      if (state.activeDrawerTaskId === taskId) {
        switchDrawerTab(state.drawerActiveTab || 'all');
      }
      render();
      showToast(`Remark and photo updated & synced to ${committedTask.store} account.`);
    } catch (err) {
      console.warn('Error updating remark in cloud:', err);
      alert('Failed to update remark in Cloud. Please check your connection and try again.');
    }
  }

  let isSubmittingComment = false;

  // Handle Comment Submit
  async function handleCommentSubmit(e) {
    e.preventDefault();
    if (isSubmittingComment || !state.activeDrawerTaskId) return;

    const text = el.commentInput.value.trim();
    if (!text) return;

    const taskId = state.activeDrawerTaskId;
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const newComment = {
      id: generateUniqueCommentId(),
      author: getCurrentUserLabel(),
      role: isAdmin() ? 'admin' : 'store',
      text: text,
      timestamp: new Date().toISOString()
    };

    const submitBtn = el.commentForm ? el.commentForm.querySelector('button[type="submit"]') : null;
    const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    isSubmittingComment = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Posting...';
    }

    try {
      const committedTask = await mutateTaskInCloud(taskId, (targetTask) => {
        targetTask.comments = targetTask.comments || [];
        if (!targetTask.comments.some(c => c.id === newComment.id)) {
          targetTask.comments.push(newComment);
        }
        return targetTask;
      }, task);

      if (!committedTask) return;

      saveState();

      // Cross-notify (Store -> Admin or Admin -> Store)
      const targetRecipient = isAdmin() ? committedTask.store : 'admin';
      sendAppNotification({
        target: targetRecipient,
        type: 'comment_added',
        title: `New Remark on "${committedTask.assetName}"`,
        message: `${getCurrentUserLabel()}: "${text.length > 70 ? text.substring(0, 67) + '...' : text}"`,
        taskId: committedTask.id,
        sender: getCurrentUserLabel()
      });

      // Update tab badges & refresh active view
      updateDrawerBadges(committedTask);
      switchDrawerTab(state.drawerActiveTab || 'all');
      render();
      el.commentInput.value = '';
      showToast('Remark posted and synced to Cloud');
    } catch (err) {
      console.warn('Error posting comment to cloud:', err);
      alert(getCloudSaveErrorMessage(err, 'post remark'));
    } finally {
      isSubmittingComment = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
    }
  }

  // Update Asset Condition (Admin Only)
  async function updateTaskCondition(taskId, newCondition) {
    if (!isAdmin()) {
      alert('Permission denied. Only Admins can modify asset conditions.');
      return;
    }
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const oldCondition = task.condition;
    if (oldCondition === newCondition) return;

    const sysComment = {
      id: generateUniqueCommentId(),
      author: 'Admin (HQ Operations)',
      role: 'admin',
      isSystemEvent: true,
      text: `Admin updated condition from "${oldCondition}" to "${newCondition}".`,
      timestamp: new Date().toISOString()
    };

    try {
      await mutateTaskInCloud(taskId, (targetTask) => {
        targetTask.condition = newCondition;
        targetTask.comments = targetTask.comments || [];
        if (!targetTask.comments.some(c => c.id === sysComment.id)) {
          targetTask.comments.push(sysComment);
        }
        return targetTask;
      }, task);

      saveState();
      render();
      showToast(`Asset condition updated to "${newCondition}"`);
    } catch (err) {
      console.warn('Error updating condition in cloud:', err);
      alert(getCloudSaveErrorMessage(err, 'update asset condition'));
      render();
    }
  }

  // Event Listeners
  function bindEvents() {
    el.tabStoreLogin.addEventListener('click', () => {
      state.authTab = 'store';
      el.tabStoreLogin.classList.add('active');
      el.tabAdminLogin.classList.remove('active');
      el.storeLoginFields.classList.remove('hidden');
      el.adminLoginFields.classList.add('hidden');
      el.loginErrorMsg.classList.add('hidden');
      setTimeout(() => {
        if (el.loginStorePin) el.loginStorePin.focus();
      }, 50);
    });

    el.tabAdminLogin.addEventListener('click', () => {
      state.authTab = 'admin';
      el.tabAdminLogin.classList.add('active');
      el.tabStoreLogin.classList.remove('active');
      el.adminLoginFields.classList.remove('hidden');
      el.storeLoginFields.classList.add('hidden');
      el.loginErrorMsg.classList.add('hidden');
      setTimeout(() => {
        if (el.loginAdminPassword) el.loginAdminPassword.focus();
      }, 50);
    });

    el.loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      el.loginErrorMsg.classList.add('hidden');

      if (state.authTab === 'admin') {
        const user = (el.loginAdminUser.value || '').trim();
        const pass = (el.loginAdminPassword.value || '').trim();

        if (!user) {
          el.loginErrorMsg.textContent = 'Please enter admin username.';
          el.loginErrorMsg.classList.remove('hidden');
          el.loginAdminUser.focus();
          return;
        }

        if (!pass) {
          el.loginErrorMsg.textContent = 'Please enter admin password.';
          el.loginErrorMsg.classList.remove('hidden');
          el.loginAdminPassword.focus();
          return;
        }

        const validUser = (user.toLowerCase() === 'admin' || user.toLowerCase() === 'admin@assetflow.com');
        const validPass = (pass === 'admin010211');

        if (!validUser || !validPass) {
          el.loginErrorMsg.textContent = 'Incorrect admin username or password.';
          el.loginErrorMsg.classList.remove('hidden');
          return;
        }

        login('admin');
      } else {
        if (state.storeAccounts.length === 0) {
          el.loginErrorMsg.textContent = 'No store branches configured yet. Please switch to the "Admin Login" tab and log in as Admin to add store branches.';
          el.loginErrorMsg.classList.remove('hidden');
          return;
        }

        const storeName = el.loginStoreSelect.value;
        const pin = (el.loginStorePin.value || '').trim();
        const storeAccount = state.storeAccounts.find(s => s.name === storeName);

        if (!storeAccount) {
          el.loginErrorMsg.textContent = 'Store branch not found.';
          el.loginErrorMsg.classList.remove('hidden');
          return;
        }

        if (!pin) {
          el.loginErrorMsg.textContent = 'Please enter the store access PIN.';
          el.loginErrorMsg.classList.remove('hidden');
          el.loginStorePin.focus();
          return;
        }

        if (storeAccount.pin && pin !== storeAccount.pin) {
          el.loginErrorMsg.textContent = `Incorrect PIN for ${storeName}. Contact your Admin if forgotten.`;
          el.loginErrorMsg.classList.remove('hidden');
          return;
        }

        login('store', storeName);
      }
    });

    el.btnLogout.addEventListener('click', logout);

    // Sidebar Mobile Toggle
    if (el.btnToggleSidebar) {
      el.btnToggleSidebar.addEventListener('click', openSidebar);
    }
    if (el.btnCloseSidebar) {
      el.btnCloseSidebar.addEventListener('click', closeSidebar);
    }
    if (el.sidebarBackdrop) {
      el.sidebarBackdrop.addEventListener('click', closeSidebar);
    }

    // Sidebar Filter Links
    if (el.sidebarLinks) {
      el.sidebarLinks.forEach(link => {
        link.addEventListener('click', () => {
          const filter = link.dataset.sidebarFilter;
          state.filterStatus = filter;
          render();
          closeSidebar();
        });
      });
    }

    el.btnManageStores.addEventListener('click', openStoreManagementModal);
    el.btnStoreMgmtClose.addEventListener('click', closeStoreManagementModal);
    el.btnStoreMgmtDone.addEventListener('click', closeStoreManagementModal);
    el.storeManagementModal.addEventListener('click', (e) => {
      if (e.target === el.storeManagementModal) closeStoreManagementModal();
    });
    el.addStoreForm.addEventListener('submit', handleAddStoreSubmit);

    // Recycle Bin Event Listeners
    if (el.btnRecycleBin) el.btnRecycleBin.addEventListener('click', openRecycleBinModal);
    if (el.btnOpenRecycleBin) el.btnOpenRecycleBin.addEventListener('click', openRecycleBinModal);
    if (el.btnRecycleBinClose) el.btnRecycleBinClose.addEventListener('click', closeRecycleBinModal);
    if (el.btnRecycleBinDone) el.btnRecycleBinDone.addEventListener('click', closeRecycleBinModal);
    if (el.btnRestoreAllTrash) el.btnRestoreAllTrash.addEventListener('click', restoreAllDeletedTasks);
    if (el.btnEmptyTrash) el.btnEmptyTrash.addEventListener('click', emptyRecycleBin);
    if (el.tabTrashTasks) el.tabTrashTasks.addEventListener('click', () => switchRecycleBinTab('tasks'));
    if (el.tabTrashComments) el.tabTrashComments.addEventListener('click', () => switchRecycleBinTab('comments'));
    if (el.recycleBinModal) {
      el.recycleBinModal.addEventListener('click', (e) => {
        if (e.target === el.recycleBinModal) closeRecycleBinModal();
      });
    }

    // Edit Comment & Replace Image Event Listeners
    if (el.btnEditCommentClose) el.btnEditCommentClose.addEventListener('click', closeEditCommentModal);
    if (el.btnEditCommentCancel) el.btnEditCommentCancel.addEventListener('click', closeEditCommentModal);
    if (el.editCommentModal) {
      el.editCommentModal.addEventListener('click', (e) => {
        if (e.target === el.editCommentModal) closeEditCommentModal();
      });
    }
    if (el.editCommentForm) el.editCommentForm.addEventListener('submit', handleEditCommentFormSubmit);
    if (el.editCommentUploadZone) {
      el.editCommentUploadZone.addEventListener('click', () => {
        if (el.editCommentFileInput) el.editCommentFileInput.click();
      });
      el.editCommentUploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        el.editCommentUploadZone.style.borderColor = '#2563EB';
      });
      el.editCommentUploadZone.addEventListener('dragleave', () => {
        el.editCommentUploadZone.style.borderColor = '';
      });
      el.editCommentUploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        el.editCommentUploadZone.style.borderColor = '';
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          handleEditCommentImageUpload(e.dataTransfer.files[0]);
        }
      });
    }
    if (el.editCommentFileInput) {
      el.editCommentFileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          handleEditCommentImageUpload(e.target.files[0]);
        }
      });
    }
    if (el.btnEditCommentRemoveImage) {
      el.btnEditCommentRemoveImage.addEventListener('click', (e) => {
        e.stopPropagation();
        state.editCommentImageData = null;
        if (el.editCommentImagePreview) el.editCommentImagePreview.src = '';
        if (el.editCommentImagePreviewWrapper) el.editCommentImagePreviewWrapper.classList.add('hidden');
      });
    }

    el.adminStoreQuickSwitch.addEventListener('change', (e) => {
      state.filterStore = e.target.value;
      if (el.filterStore) el.filterStore.value = e.target.value;
      render();
    });

    el.kpiCards.forEach(card => {
      card.addEventListener('click', () => {
        const filter = card.dataset.filterStatus;
        if (state.filterStatus === filter) {
          state.filterStatus = 'all';
        } else {
          state.filterStatus = filter;
        }
        render();
      });
    });

    el.btnClearAllFilters.addEventListener('click', () => {
      state.filterStatus = 'all';
      render();
    });

    el.btnEmptyReset.addEventListener('click', () => {
      state.filterStatus = 'all';
      state.filterCategory = 'all';
      state.filterStore = 'all';
      state.searchQuery = '';
      el.filterCategory.value = 'all';
      el.filterStore.value = 'all';
      el.adminStoreQuickSwitch.value = 'all';
      el.searchInput.value = '';
      el.btnClearSearch.classList.add('hidden');
      render();
    });

    el.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.trim();
      if (state.searchQuery) {
        el.btnClearSearch.classList.remove('hidden');
      } else {
        el.btnClearSearch.classList.add('hidden');
      }
      render();
    });

    el.btnClearSearch.addEventListener('click', () => {
      el.searchInput.value = '';
      state.searchQuery = '';
      el.btnClearSearch.classList.add('hidden');
      render();
    });

    el.filterStore.addEventListener('change', (e) => {
      state.filterStore = e.target.value;
      el.adminStoreQuickSwitch.value = e.target.value;
      render();
    });

    el.filterCategory.addEventListener('change', (e) => {
      state.filterCategory = e.target.value;
      render();
    });

    el.sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      render();
    });

    if (el.viewToggleGrid) {
      el.viewToggleGrid.addEventListener('click', () => {
        state.viewMode = 'grid';
        el.viewToggleGrid.classList.add('active');
        if (el.viewToggleTable) el.viewToggleTable.classList.remove('active');
        if (el.viewToggleCalendar) el.viewToggleCalendar.classList.remove('active');
        render();
      });
    }

    if (el.viewToggleTable) {
      el.viewToggleTable.addEventListener('click', () => {
        state.viewMode = 'table';
        el.viewToggleTable.classList.add('active');
        if (el.viewToggleGrid) el.viewToggleGrid.classList.remove('active');
        if (el.viewToggleCalendar) el.viewToggleCalendar.classList.remove('active');
        render();
      });
    }

    // Bulk Actions Toolbar Listeners (Admin Only)
    if (el.selectAllTasks) {
      el.selectAllTasks.addEventListener('change', (e) => {
        toggleSelectAll(e.target.checked);
      });
    }
    if (el.btnBulkClearSelection) {
      el.btnBulkClearSelection.addEventListener('click', clearSelection);
    }
    if (el.btnBulkApplyStatus) {
      el.btnBulkApplyStatus.addEventListener('click', applyBulkStatus);
    }
    if (el.btnBulkDelete) {
      el.btnBulkDelete.addEventListener('click', applyBulkDelete);
    }

    if (el.viewToggleCalendar) {
      el.viewToggleCalendar.addEventListener('click', () => {
        state.viewMode = 'calendar';
        el.viewToggleCalendar.classList.add('active');
        if (el.viewToggleTable) el.viewToggleTable.classList.remove('active');
        if (el.viewToggleGrid) el.viewToggleGrid.classList.remove('active');
        render();
      });
    }

    if (el.btnCalendarPrev) el.btnCalendarPrev.addEventListener('click', prevCalendarMonth);
    if (el.btnCalendarNext) el.btnCalendarNext.addEventListener('click', nextCalendarMonth);
    if (el.btnCalendarToday) el.btnCalendarToday.addEventListener('click', goCalendarToday);

    el.btnCreateTask.addEventListener('click', () => {
      openTaskModal(null);
    });

    el.btnModalClose.addEventListener('click', closeTaskModal);
    el.btnModalCancel.addEventListener('click', closeTaskModal);
    el.taskModal.addEventListener('click', (e) => {
      if (e.target === el.taskModal) closeTaskModal();
    });
    el.taskForm.addEventListener('submit', handleFormSubmit);

    // Custom Category Event Listeners
    el.btnToggleCustomCategory.addEventListener('click', () => {
      showCustomCategoryInput();
    });

    el.formCategory.addEventListener('change', (e) => {
      if (e.target.value === '__NEW_CUSTOM__') {
        showCustomCategoryInput();
      } else {
        hideCustomCategoryInput();
      }
    });

    el.btnSaveCustomCategory.addEventListener('click', () => {
      addCustomCategory(el.formCustomCategoryInput.value);
    });

    el.btnCancelCustomCategory.addEventListener('click', () => {
      hideCustomCategoryInput();
    });

    el.formCustomCategoryInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addCustomCategory(el.formCustomCategoryInput.value);
      } else if (e.key === 'Escape') {
        hideCustomCategoryInput();
      }
    });

    // Custom Condition Event Listeners
    el.btnToggleCustomCondition.addEventListener('click', () => {
      showCustomConditionInput();
    });

    el.formCondition.addEventListener('change', (e) => {
      if (e.target.value === '__NEW_CUSTOM_COND__') {
        showCustomConditionInput();
      } else {
        hideCustomConditionInput();
      }
    });

    el.btnSaveCustomCondition.addEventListener('click', () => {
      addCustomCondition(el.formCustomConditionInput.value);
    });

    el.btnCancelCustomCondition.addEventListener('click', () => {
      hideCustomConditionInput();
    });

    el.formCustomConditionInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addCustomCondition(el.formCustomConditionInput.value);
      } else if (e.key === 'Escape') {
        hideCustomConditionInput();
      }
    });

    // Live calculations and change handlers in task modal
    el.formDueDate.addEventListener('change', () => {
      if (!el.formNextCycleDate.value || el.formCycle.value !== 'Custom Scheduled Date') {
        autoCalculateModalNextCycle();
      }
    });

    el.formCycle.addEventListener('change', () => {
      autoCalculateModalNextCycle();
    });

    el.formNextCycleDate.addEventListener('input', () => {
      updateModalNextCyclePreview();
    });

    el.btnAutoCalcCycle.addEventListener('click', () => {
      autoCalculateModalNextCycle();
      showToast('Recalculated next cycle date.');
    });

    // Completion Modal controls
    el.btnCompletionModalClose.addEventListener('click', closeCompletionModal);
    el.btnCompletionModalCancel.addEventListener('click', closeCompletionModal);
    el.completionModal.addEventListener('click', (e) => {
      if (e.target === el.completionModal) closeCompletionModal();
    });
    el.completionForm.addEventListener('submit', handleCompletionFormSubmit);

    // Image Upload Zone click & drop
    el.imageUploadZone.addEventListener('click', (e) => {
      if (e.target.closest('#btn-remove-image') || e.target.closest('.btn-remove-thumb') || e.target.closest('.preview-thumb-card')) return;
      el.completionImageFile.click();
    });

    if (el.btnAddMorePhotos) {
      el.btnAddMorePhotos.addEventListener('click', (e) => {
        e.stopPropagation();
        el.completionImageFile.click();
      });
    }

    el.completionImageFile.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) {
        handleImageFileUpload(e.target.files);
      }
    });

    el.imageUploadZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      el.imageUploadZone.style.borderColor = '#2563EB';
    });

    el.imageUploadZone.addEventListener('dragleave', () => {
      el.imageUploadZone.style.borderColor = '';
    });

    el.imageUploadZone.addEventListener('drop', (e) => {
      e.preventDefault();
      el.imageUploadZone.style.borderColor = '';
      if (e.dataTransfer.files && e.dataTransfer.files.length) {
        handleImageFileUpload(e.dataTransfer.files);
      }
    });

    el.btnRemoveImage.addEventListener('click', (e) => {
      e.stopPropagation();
      removeAttachedCompletionImage();
    });

    // Lightbox Modal
    if (el.btnLightboxClose) el.btnLightboxClose.addEventListener('click', closeLightbox);
    if (el.btnLightboxNewTab) {
      el.btnLightboxNewTab.addEventListener('click', () => {
        if (el.lightboxImage && el.lightboxImage.src) {
          const win = window.open();
          if (win) {
            const captionText = el.lightboxCaption ? el.lightboxCaption.textContent : 'AssetFlow Photo Proof';
            win.document.write(`<!DOCTYPE html><html><head><title>${captionText}</title><style>body{margin:0;background:#090D16;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif;color:#fff;}img{max-width:96vw;max-height:92vh;object-fit:contain;border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,0.6);}p{margin-top:12px;font-size:14px;color:#94a3b8;}</style></head><body><img src="${el.lightboxImage.src}"><p>${captionText}</p></body></html>`);
            win.document.close();
          }
        }
      });
    }
    if (el.lightboxModal) {
      el.lightboxModal.addEventListener('click', (e) => {
        if (e.target === el.lightboxModal) closeLightbox();
      });
    }

    // Drawer controls
    if (el.btnDrawerClose) el.btnDrawerClose.addEventListener('click', closeCommentsDrawer);
    if (el.commentsDrawer) {
      el.commentsDrawer.addEventListener('click', (e) => {
        if (e.target === el.commentsDrawer) closeCommentsDrawer();
      });
    }
    if (el.commentForm) el.commentForm.addEventListener('submit', handleCommentSubmit);

    // Drawer Tabs Event Listeners
    const drawerTabBtns = document.querySelectorAll('.drawer-tab-btn');
    drawerTabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        switchDrawerTab(btn.dataset.tab);
      });
    });

    // Drawer Instructions Accordion
    if (el.drawerInstructionsToggle) {
      el.drawerInstructionsToggle.addEventListener('click', toggleDrawerInstructions);
    }

    // Ctrl+Enter or Cmd+Enter to post comment quickly
    if (el.commentInput) {
      el.commentInput.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          if (el.commentForm) {
            el.commentForm.requestSubmit ? el.commentForm.requestSubmit() : handleCommentSubmit(e);
          }
        }
      });
    }

    // Confirmation Modal
    if (el.confirmModal) {
      el.confirmModal.addEventListener('click', (e) => {
        if (e.target === el.confirmModal) closeConfirmModal();
      });
    }

    // Notification Center Event Listeners
    if (el.btnNotificationBell) {
      el.btnNotificationBell.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleNotificationDropdown();
      });
    }

    if (el.btnMarkAllRead) {
      el.btnMarkAllRead.addEventListener('click', (e) => {
        e.stopPropagation();
        markAllNotificationsRead();
      });
    }

    if (el.btnClearNotifications) {
      el.btnClearNotifications.addEventListener('click', (e) => {
        e.stopPropagation();
        clearNotifications();
      });
    }

    if (el.notificationDropdown) {
      el.notificationDropdown.addEventListener('click', (e) => {
        e.stopPropagation();
      });
    }

    document.addEventListener('click', () => {
      closeNotificationDropdown();
    });

    // Export Reports Event Listeners
    if (el.btnOpenExport) {
      el.btnOpenExport.addEventListener('click', openExportModal);
    }
    if (el.btnExportClose) {
      el.btnExportClose.addEventListener('click', closeExportModal);
    }
    if (el.btnExportCancel) {
      el.btnExportCancel.addEventListener('click', closeExportModal);
    }
    if (el.exportScopeSelect) {
      el.exportScopeSelect.addEventListener('change', updateExportPreview);
    }
    if (el.btnExportCsv) {
      el.btnExportCsv.addEventListener('click', exportToCSV);
    }
    if (el.btnExportPdf) {
      el.btnExportPdf.addEventListener('click', generatePDFReport);
    }
    if (el.exportModal) {
      el.exportModal.addEventListener('click', (e) => {
        if (e.target === el.exportModal) closeExportModal();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (el.lightboxModal && el.lightboxModal.classList.contains('open')) {
          closeLightbox();
          return;
        }
        if (el.confirmModal && el.confirmModal.classList.contains('open')) {
          closeConfirmModal();
          return;
        }
        if (el.exportModal && el.exportModal.classList.contains('open')) {
          closeExportModal();
          return;
        }
        if (el.editCommentModal && el.editCommentModal.classList.contains('open')) {
          closeEditCommentModal();
          return;
        }
        if (el.recycleBinModal && el.recycleBinModal.classList.contains('open')) {
          closeRecycleBinModal();
          return;
        }
        if (el.storeManagementModal && el.storeManagementModal.classList.contains('open')) {
          closeStoreManagementModal();
          return;
        }
        if (el.completionModal && el.completionModal.classList.contains('open')) {
          closeCompletionModal();
          return;
        }
        if (el.taskModal && el.taskModal.classList.contains('open')) {
          closeTaskModal();
          return;
        }
        if (el.notificationDropdown && !el.notificationDropdown.classList.contains('hidden')) {
          closeNotificationDropdown();
          return;
        }
        if (el.commentsDrawer && el.commentsDrawer.classList.contains('open')) {
          closeCommentsDrawer();
          return;
        }
        closeSidebar();
      }
    });
  }

  let draggedTaskId = null;
  let draggedEventType = null;

  function setupTaskDragAndDrop() {
    const grid = el.taskGrid;
    const tableBody = el.taskTableBody;

    function handleDragStart(e) {
      const item = e.target.closest('[data-task-id]');
      if (!item) return;
      draggedTaskId = item.getAttribute('data-task-id');
      draggedEventType = item.getAttribute('data-event-type') || 'due';
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggedTaskId);
      setTimeout(() => item.classList.add('is-dragging'), 0);
    }

    function handleDragEnd(e) {
      const item = e.target.closest('[data-task-id]');
      if (item) item.classList.remove('is-dragging');
      document.querySelectorAll('.is-dragging').forEach(elem => elem.classList.remove('is-dragging'));
      draggedTaskId = null;
      draggedEventType = null;
    }

    function handleDragOver(e) {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'move';
      }
    }

    function handleDrop(e) {
      e.preventDefault();
      const dropTarget = e.target.closest('[data-task-id]');
      if (!dropTarget || !draggedTaskId) return;

      const targetTaskId = dropTarget.getAttribute('data-task-id');
      if (!targetTaskId || targetTaskId === draggedTaskId) return;

      const draggedIdx = state.tasks.findIndex(t => t.id === draggedTaskId);
      const targetIdx = state.tasks.findIndex(t => t.id === targetTaskId);

      if (draggedIdx !== -1 && targetIdx !== -1) {
        const [movedTask] = state.tasks.splice(draggedIdx, 1);
        state.tasks.splice(targetIdx, 0, movedTask);

        state.sortBy = 'custom';
        if (el.sortSelect) el.sortSelect.value = 'custom';

        saveState();
        state.tasks.forEach(t => syncTaskToCloud(t));
        render();
        showToast('Task reordered & saved to Cloud!');
      }
    }

    [grid, tableBody].forEach(container => {
      if (!container) return;
      container.addEventListener('dragstart', handleDragStart);
      container.addEventListener('dragend', handleDragEnd);
      container.addEventListener('dragover', handleDragOver);
      container.addEventListener('drop', handleDrop);
    });
  }

  function init() {
    loadState();
    syncStoreOptions();
    syncCategoryOptions();
    syncConditionOptions();
    bindEvents();
    setupTaskDragAndDrop();
    startRealtimeSystemClock();
    render();
    setupCloudRealtimeListeners();
  }

  // Global interface for onclick actions
  window.assetApp = {
    openEditModal: openTaskModal,
    openComments: openCommentsDrawer,
    switchDrawerTab: switchDrawerTab,
    insertQuickChipText: insertQuickChipText,
    toggleDrawerInstructions: toggleDrawerInstructions,
    triggerTaskCompletion: triggerTaskCompletion,
    startNextCycleEarly: startNextCycleEarly,
    useSamplePhoto: useSamplePhoto,
    removeCompletionImage: removeCompletionImage,
    openLightbox: openLightbox,
    updateStoreAccount: updateStoreAccount,
    updateStorePin: updateStorePin,
    deleteStoreAccount: deleteStoreAccount,
    deleteTask: deleteTask,
    openRecycleBin: openRecycleBinModal,
    closeRecycleBin: closeRecycleBinModal,
    restoreTask: restoreTask,
    restoreAllDeletedTasks: restoreAllDeletedTasks,
    permanentlyDeleteTask: permanentlyDeleteTask,
    emptyRecycleBin: emptyRecycleBin,
    deleteCommentToRecycleBin: deleteCommentToRecycleBin,
    restoreComment: restoreComment,
    permanentlyDeleteComment: permanentlyDeleteComment,
    deletePhotoFromTask: deletePhotoFromTask,
    switchRecycleBinTab: switchRecycleBinTab,
    openEditCommentModal: openEditCommentModal,
    closeEditCommentModal: closeEditCommentModal,
    updateTaskCondition: updateTaskCondition,
    addCustomCategory: addCustomCategory,
    addCustomCondition: addCustomCondition,
    createTaskForDate: createTaskForDate,
    handleNotificationClick: handleNotificationClick,
    markNotificationRead: markNotificationRead,
    markAllNotificationsRead: markAllNotificationsRead,
    clearNotifications: clearNotifications,
    openExportModal: openExportModal,
    closeExportModal: closeExportModal,
    exportToCSV: exportToCSV,
    generatePDFReport: generatePDFReport,
    toggleTaskSelection: toggleTaskSelection,
    toggleSelectAll: toggleSelectAll,
    clearSelection: clearSelection,
    applyBulkStatus: applyBulkStatus,
    applyBulkDelete: applyBulkDelete
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
