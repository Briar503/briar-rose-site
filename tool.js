(() => {
  'use strict';

  // --- CONSTANTS & CONFIGURATION ---
  const DB_NAME = 'GRC_Assessment_DB';
  const DB_VERSION = 20; // Matches legacy IndexedDB v2 (2 * 10 = 20) for returning-user compatibility
  const DEFAULT_FRAMEWORK = 'nist_csf_2';

  const FRAMEWORK_DEFINITIONS = {
    nist_csf_2: {
      id: 'nist_csf_2',
      name: 'NIST CSF 2.0',
      shortName: 'NIST CSF 2.0',
      description: 'NIST Cybersecurity Framework (CSF) 2.0 — outcome-focused subcategories across 6 functions (Govern, Identify, Protect, Detect, Respond, Recover) and 22 categories.',
      itemLabel: 'Subcategories',
      groupLabel: 'Categories',
      script: 'nistcsf2questions.js'
    },
    nist_800_171: {
      id: 'nist_800_171',
      name: 'NIST SP 800-171 Rev. 3',
      shortName: 'SP 800-171r3',
      description: 'NIST Special Publication 800-171 Revision 3 — baseline security requirements across 17 families for protecting Controlled Unclassified Information (CUI) in nonfederal systems.',
      itemLabel: 'Requirements',
      groupLabel: 'Families',
      script: 'nist800-171r3-questions.js'
    },
    nist_800_172: {
      id: 'nist_800_172',
      name: 'NIST SP 800-172 Rev. 3',
      shortName: 'SP 800-172r3',
      description: 'NIST Special Publication 800-172 Revision 3 — enhanced security requirements supplementing SP 800-171 Rev. 3 for critical programs and High Value Assets facing Advanced Persistent Threats (APTs).',
      itemLabel: 'Enhanced Requirements',
      groupLabel: 'Families',
      script: 'nist800-172questions.js'
    }
  };

  const LEGACY_FRAMEWORK_MAP = {
    nistcsf2: 'nist_csf_2',
    'nist800-171r3': 'nist_800_171',
    'nist800-172': 'nist_800_172'
  };

  // Exact ordered array [1, 2, 3, 4, 5, 0 (N/A)] — avoids Object.entries numeric-key ordering quirk
  const MATURITY_LEVELS = [
    {
      score: 1,
      shortLabel: '1: Ad Hoc',
      label: 'Ad Hoc',
      selectedClass: 'maturity-btn-selected bg-rose-700 text-white border border-rose-800',
      chartClass: 'bg-rose-700 text-white',
      badgeClass: 'bg-rose-700 text-white'
    },
    {
      score: 2,
      shortLabel: '2: Repeatable',
      label: 'Repeatable',
      selectedClass: 'maturity-btn-selected bg-orange-700 text-white border border-orange-800',
      chartClass: 'bg-orange-700 text-white',
      badgeClass: 'bg-orange-700 text-white'
    },
    {
      score: 3,
      shortLabel: '3: Defined',
      label: 'Defined',
      selectedClass: 'maturity-btn-selected bg-amber-700 text-white border border-amber-800',
      chartClass: 'bg-amber-700 text-white',
      badgeClass: 'bg-amber-700 text-white'
    },
    {
      score: 4,
      shortLabel: '4: Managed',
      label: 'Managed',
      selectedClass: 'maturity-btn-selected bg-sky-700 text-white border border-sky-800',
      chartClass: 'bg-sky-700 text-white',
      badgeClass: 'bg-sky-700 text-white'
    },
    {
      score: 5,
      shortLabel: '5: Optimized',
      label: 'Optimized',
      selectedClass: 'maturity-btn-selected bg-emerald-700 text-white border border-emerald-800',
      chartClass: 'bg-emerald-700 text-white',
      badgeClass: 'bg-emerald-700 text-white'
    },
    {
      score: 0,
      shortLabel: 'N/A',
      label: 'N/A',
      selectedClass: 'maturity-btn-selected bg-slate-600 text-white border border-slate-700',
      chartClass: 'bg-slate-600 text-white',
      badgeClass: 'bg-slate-600 text-white'
    }
  ];

  const MATURITY_BY_SCORE = new Map(MATURITY_LEVELS.map(level => [level.score, level]));
  const UNSELECTED_MATURITY_CLASS = 'bg-slate-200 text-slate-800 border border-slate-300 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600 dark:hover:bg-slate-600';

  const IMPACT_LEVELS = ['Critical', 'Major', 'Moderate', 'Minor'];
  const LIKELIHOOD_LEVELS = ['Remote', 'Unlikely', 'Possible', 'Likely', 'Certain'];

  const IMPACT_WEIGHTS = { Minor: 1, Moderate: 2, Major: 3, Critical: 4 };
  const LIKELIHOOD_WEIGHTS = { Remote: 1, Unlikely: 2, Possible: 3, Likely: 4, Certain: 5 };

  const IMPACT_PILL_CLASSES = {
    Minor: 'bg-sky-700 text-white',
    Moderate: 'bg-amber-700 text-white',
    Major: 'bg-orange-700 text-white',
    Critical: 'bg-rose-700 text-white',
    'Not Set': 'bg-slate-600 text-white'
  };

  const LIKELIHOOD_PILL_CLASSES = {
    Remote: 'bg-emerald-700 text-white',
    Unlikely: 'bg-sky-700 text-white',
    Possible: 'bg-amber-700 text-white',
    Likely: 'bg-orange-700 text-white',
    Certain: 'bg-rose-700 text-white',
    'Not Set': 'bg-slate-600 text-white'
  };

  const NAV_GROUPS = [
    {
      heading: 'Overview',
      items: [{ icon: 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z', name: 'Home', panelId: 'about-panel' }]
    },
    {
      heading: 'Setup',
      items: [{ icon: 'M4 7h7m4 0h5M4 17h4m4 0h8M15 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM12 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z', name: 'Assessment & Data', panelId: 'assessment-info-panel' }]
    },
    {
      heading: 'Assess',
      items: [{ icon: 'M8 5H5v16h14V5h-3M8 3h8v4H8zM8 13l3 3 5-5', name: 'Questionnaire', panelId: 'questionnaire-panel', badgeId: 'nav-assessed-badge' }]
    },
    {
      heading: 'Analyze',
      items: [
        { icon: 'M4 4v16h17M8 15h5M8 11h12M8 7h8', name: 'Control Maturity', panelId: 'maturity-panel' },
        { icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', name: 'Risk Heat Map', panelId: 'heatmap-panel' }
      ]
    },
    {
      heading: 'Report',
      items: [
        { icon: 'M5 22V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0', name: 'Gaps Report', panelId: 'report-panel', badgeId: 'nav-gaps-badge' },
        { icon: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6', name: 'Full Report', panelId: 'full-report-panel' }
      ]
    }
  ];

  // --- FRAMEWORK REGISTRATION (Per-ID Promise Map) ---
  const frameworkRegistry = new Map();
  const frameworkWaiters = new Map();

  window.registerFramework = function registerFramework(id, data) {
    if (!id || !data) return;
    frameworkRegistry.set(id, data);
    const waiters = frameworkWaiters.get(id);
    if (waiters) {
      frameworkWaiters.delete(id);
      waiters.forEach(({ resolve, timerId }) => {
        clearTimeout(timerId);
        resolve(data);
      });
    }
  };

  function loadFrameworkScript(frameworkId) {
    const normalizedId = normalizeFrameworkId(frameworkId);
    if (!normalizedId || !FRAMEWORK_DEFINITIONS[normalizedId]) {
      return Promise.reject(new Error(`Framework '${frameworkId}' not found.`));
    }
    if (frameworkRegistry.has(normalizedId)) {
      return Promise.resolve(frameworkRegistry.get(normalizedId));
    }

    const framework = FRAMEWORK_DEFINITIONS[normalizedId];
    return new Promise((resolve, reject) => {
      const timerId = setTimeout(() => {
        const list = frameworkWaiters.get(normalizedId) || [];
        const remaining = list.filter(entry => entry.resolve !== resolve);
        if (remaining.length > 0) frameworkWaiters.set(normalizedId, remaining);
        else frameworkWaiters.delete(normalizedId);
        reject(new Error(`Timed out loading framework script: ${framework.script}`));
      }, 15000);

      const waiters = frameworkWaiters.get(normalizedId) || [];
      waiters.push({ resolve, reject, timerId });
      frameworkWaiters.set(normalizedId, waiters);

      const existingScript = document.querySelector(`script[data-framework-id="${CSS.escape(normalizedId)}"]`);
      if (existingScript) return;

      const script = document.createElement('script');
      script.src = framework.script;
      script.dataset.frameworkScript = 'true';
      script.dataset.frameworkId = normalizedId;
      script.onerror = () => {
        script.remove();
        const pending = frameworkWaiters.get(normalizedId);
        if (pending) {
          frameworkWaiters.delete(normalizedId);
          pending.forEach(entry => {
            clearTimeout(entry.timerId);
            entry.reject(new Error(`Failed to load script: ${framework.script}`));
          });
        }
      };
      document.head.appendChild(script);
    });
  }

  // --- SAFE STORAGE & NATIVE INDEXEDDB WRAPPER ---
  const memoryPrefStore = new Map();
  let idbInstance = null;
  let useMemoryDB = false;
  const memoryDB = {
    questions: new Map(),
    answers: new Map(),
    metadata: new Map()
  };

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryPrefStore.has(key) ? memoryPrefStore.get(key) : null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      memoryPrefStore.set(key, String(value));
    }
  }

  function storageRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      memoryPrefStore.delete(key);
    }
  }

  function openDatabase() {
    if (idbInstance) return Promise.resolve(idbInstance);
    if (useMemoryDB) return Promise.resolve(null);
    if (!('indexedDB' in window) || !window.indexedDB) {
      useMemoryDB = true;
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains('questions')) {
            db.createObjectStore('questions', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('answers')) {
            db.createObjectStore('answers', { keyPath: 'questionId' });
          }
          if (!db.objectStoreNames.contains('metadata')) {
            db.createObjectStore('metadata', { keyPath: 'key' });
          }
        };
        request.onsuccess = (event) => {
          idbInstance = event.target.result;
          idbInstance.onversionchange = () => {
            if (idbInstance) {
              idbInstance.close();
              idbInstance = null;
            }
          };
          resolve(idbInstance);
        };
        request.onerror = () => {
          useMemoryDB = true;
          showToast('IndexedDB unavailable — using temporary session memory.', 'warning', 4500);
          resolve(null);
        };
        request.onblocked = () => {
          useMemoryDB = true;
          showToast('Browser database blocked — using temporary session memory.', 'warning', 4500);
          resolve(null);
        };
      } catch {
        useMemoryDB = true;
        showToast('Browser storage restricted — using temporary session memory.', 'warning', 4500);
        resolve(null);
      }
    });
  }

  function idbRequestToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function idbTxComplete(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  async function dbGetAll(storeName) {
    const db = await openDatabase();
    if (!db) return Array.from(memoryDB[storeName].values());
    const tx = db.transaction(storeName, 'readonly');
    return idbRequestToPromise(tx.objectStore(storeName).getAll());
  }

  async function dbGet(storeName, key) {
    const db = await openDatabase();
    if (!db) return memoryDB[storeName].get(key);
    const tx = db.transaction(storeName, 'readonly');
    return idbRequestToPromise(tx.objectStore(storeName).get(key));
  }

  async function dbPut(storeName, value) {
    const db = await openDatabase();
    if (!db) {
      const key = storeName === 'questions' ? value.id : storeName === 'answers' ? value.questionId : value.key;
      memoryDB[storeName].set(key, value);
      return;
    }
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    return idbTxComplete(tx);
  }

  async function dbDelete(storeName, key) {
    const db = await openDatabase();
    if (!db) {
      memoryDB[storeName].delete(key);
      return;
    }
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    return idbTxComplete(tx);
  }

  async function dbReplaceAll({ questions, answers, metadataEntries }) {
    const db = await openDatabase();
    if (!db) {
      memoryDB.questions.clear();
      memoryDB.answers.clear();
      memoryDB.metadata.clear();
      questions.forEach(q => memoryDB.questions.set(q.id, q));
      answers.forEach(a => memoryDB.answers.set(a.questionId, a));
      metadataEntries.forEach(m => memoryDB.metadata.set(m.key, m));
      return;
    }
    const tx = db.transaction(['questions', 'answers', 'metadata'], 'readwrite');
    const qStore = tx.objectStore('questions');
    const aStore = tx.objectStore('answers');
    const mStore = tx.objectStore('metadata');
    qStore.clear();
    aStore.clear();
    mStore.clear();
    questions.forEach(q => qStore.put(q));
    answers.forEach(a => aStore.put(a));
    metadataEntries.forEach(m => mStore.put(m));
    return idbTxComplete(tx);
  }

  async function dbClearAssessment(keepFrameworkId) {
    const db = await openDatabase();
    if (!db) {
      memoryDB.answers.clear();
      memoryDB.metadata.clear();
      if (keepFrameworkId) memoryDB.metadata.set('frameworkId', { key: 'frameworkId', value: keepFrameworkId });
      return;
    }
    const tx = db.transaction(['answers', 'metadata'], 'readwrite');
    tx.objectStore('answers').clear();
    const mStore = tx.objectStore('metadata');
    mStore.clear();
    if (keepFrameworkId) mStore.put({ key: 'frameworkId', value: keepFrameworkId });
    return idbTxComplete(tx);
  }

  // --- APPLICATION STATE ---
  let activeFrameworkId = DEFAULT_FRAMEWORK;
  let activeFrameworkMeta = { ...FRAMEWORK_DEFINITIONS[DEFAULT_FRAMEWORK] };
  let activePanelId = 'about-panel';

  let allQuestionsCache = [];
  let allAnswersCache = [];
  let questionMap = new Map();
  let questionOrderMap = new Map();
  let answerMap = new Map();
  let metadataCache = new Map();

  const dirtyPanels = new Set(['questionnaire-panel']);
  const pendingFieldWrites = new Map();
  const pendingMetadataWrites = new Map();
  const answerWriteQueues = new Map();

  let pendingFrameworkSwitchId = null;
  let confirmActionHandler = null;
  let toastTimeout = null;

  const viewSettings = {
    questionnaire: {
      filters: { searchTerm: '', family: 'all', maturity: 'all', isGap: 'all' },
      sort: { by: 'order', direction: 'asc' }
    },
    gapsReport: {
      filters: { family: 'all', impact: 'all', likelihood: 'all' },
      sort: { by: 'risk', direction: 'desc' }
    },
    fullReport: {
      gapsSort: { by: 'risk', direction: 'desc' },
      implementedSort: { by: 'order', direction: 'asc' }
    }
  };

  // --- UTILITIES ---
  function escapeHTML(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeFrameworkId(id) {
    if (!id || typeof id !== 'string') return null;
    const trimmed = id.trim();
    if (LEGACY_FRAMEWORK_MAP[trimmed]) return LEGACY_FRAMEWORK_MAP[trimmed];
    if (FRAMEWORK_DEFINITIONS[trimmed]) return trimmed;
    return null;
  }

  function normalizeQuestionId(questionId, frameworkId) {
    if (typeof questionId !== 'string') return '';
    const trimmed = questionId.trim();
    if (frameworkId === 'nist_800_172') {
      const legacyMatch = /^(\d+)\.(\d+)\.(\d+)([a-zA-Z])$/.exec(trimmed);
      if (legacyMatch) {
        const [, p1, p2, p3, suffix] = legacyMatch;
        return `${p1.padStart(2, '0')}.${p2.padStart(2, '0')}.${p3.padStart(2, '0')}${suffix.toUpperCase()}`;
      }
    }
    return trimmed;
  }

  function inferFrameworkId(data) {
    const direct = normalizeFrameworkId(data.frameworkId) || normalizeFrameworkId(data.metadata?.frameworkId);
    if (direct) return direct;
    const sampleIds = [
      ...(Array.isArray(data.questions) ? data.questions.slice(0, 15).map(q => q?.id) : []),
      ...(Array.isArray(data.answers) ? data.answers.slice(0, 15).map(a => a?.questionId) : [])
    ].filter(id => typeof id === 'string');

    for (const id of sampleIds) {
      if (/^(GV|ID|PR|DE|RS|RC)\./i.test(id)) return 'nist_csf_2';
      if (/^\d{1,2}\.\d{1,2}\.\d{1,2}[eE]$/.test(id)) return 'nist_800_172';
      if (/^\d{2}\.\d{2}\.\d{2}$/.test(id)) return 'nist_800_171';
    }
    return activeFrameworkId || DEFAULT_FRAMEWORK;
  }

  function getCanonicalFamilies(questions) {
    const seen = new Set();
    const families = [];
    const sorted = [...questions].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity));
    for (const q of sorted) {
      if (q.family && !seen.has(q.family)) {
        seen.add(q.family);
        families.push(q.family);
      }
    }
    return families;
  }

  function getRiskScore(impact, likelihood) {
    const iw = IMPACT_WEIGHTS[impact] || 0;
    const lw = LIKELIHOOD_WEIGHTS[likelihood] || 0;
    return iw > 0 && lw > 0 ? iw * lw : 0;
  }

  function getRiskTier(impact, likelihood) {
    const score = getRiskScore(impact, likelihood);
    if (score >= 12) {
      return {
        tier: 4,
        score,
        label: 'Critical',
        pillClass: 'bg-rose-700 text-white',
        cellClass: 'bg-rose-700 text-white',
        zoneClass: 'bg-rose-100/75 dark:bg-rose-950/40 text-slate-600 dark:text-slate-400 border border-rose-200/70 dark:border-rose-900/50'
      };
    }
    if (score >= 8) {
      return {
        tier: 3,
        score,
        label: 'High',
        pillClass: 'bg-orange-700 text-white',
        cellClass: 'bg-orange-700 text-white',
        zoneClass: 'bg-orange-100/75 dark:bg-orange-950/40 text-slate-600 dark:text-slate-400 border border-orange-200/70 dark:border-orange-900/50'
      };
    }
    if (score >= 4) {
      return {
        tier: 2,
        score,
        label: 'Moderate',
        pillClass: 'bg-amber-700 text-white',
        cellClass: 'bg-amber-700 text-white',
        zoneClass: 'bg-amber-100/75 dark:bg-amber-950/40 text-slate-600 dark:text-slate-400 border border-amber-200/70 dark:border-amber-900/50'
      };
    }
    if (score >= 1) {
      return {
        tier: 1,
        score,
        label: 'Low',
        pillClass: 'bg-sky-700 text-white',
        cellClass: 'bg-sky-700 text-white',
        zoneClass: 'bg-sky-100/75 dark:bg-sky-950/40 text-slate-600 dark:text-slate-400 border border-sky-200/70 dark:border-sky-900/50'
      };
    }
    return {
      tier: 0,
      score: 0,
      label: 'Unrated',
      pillClass: 'bg-slate-600 text-white',
      cellClass: 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100',
      zoneClass: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
    };
  }

  function showToast(message, variant = 'default', durationMs = 2200) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    clearTimeout(toastTimeout);

    toast.textContent = message;
    toast.classList.remove(
      'bg-slate-900', 'text-white', 'dark:bg-slate-100', 'dark:text-slate-900',
      'bg-emerald-700', 'bg-red-700', 'bg-amber-700'
    );

    if (variant === 'error') {
      toast.classList.add('bg-red-700', 'text-white');
    } else if (variant === 'warning') {
      toast.classList.add('bg-amber-700', 'text-white');
    } else if (variant === 'success') {
      toast.classList.add('bg-emerald-700', 'text-white');
    } else {
      toast.classList.add('bg-slate-900', 'text-white', 'dark:bg-slate-100', 'dark:text-slate-900');
    }

    toast.classList.remove('opacity-0', 'translate-y-4');
    toastTimeout = setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-4');
    }, durationMs);
  }

  function rebuildCaches(questions, answers, metadataEntries) {
    allQuestionsCache = [...questions].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity));
    allAnswersCache = answers.map(a => ({ ...a }));
    questionMap = new Map(allQuestionsCache.map(q => [q.id, q]));
    questionOrderMap = new Map(allQuestionsCache.map(q => [q.id, q.order ?? Infinity]));
    answerMap = new Map(allAnswersCache.map(a => [a.questionId, a]));
    if (metadataEntries) {
      metadataCache = new Map(metadataEntries.map(m => [m.key, m.value]));
    }
  }

  function isAnswerEmpty(ans) {
    if (!ans) return true;
    const hasScore = ans.maturityScore !== undefined && ans.maturityScore !== null;
    const hasGap = Boolean(ans.isGap);
    const hasImpl = Boolean(ans.implementationDescription && ans.implementationDescription.trim());
    const hasRem = Boolean(ans.remediation && ans.remediation.trim());
    const hasImpact = Boolean(ans.impact);
    const hasLikelihood = Boolean(ans.likelihood);
    return !hasScore && !hasGap && !hasImpl && !hasRem && !hasImpact && !hasLikelihood;
  }

  function isControlAssessed(answer) {
    if (!answer) return false;
    return answer.maturityScore !== undefined || Boolean(answer.isGap);
  }

  function computeSummaryStats(questions, answers) {
    const localAnswerMap = answers === allAnswersCache ? answerMap : new Map(answers.map(a => [a.questionId, a]));
    let implemented = 0;
    let gaps = 0;
    let na = 0;

    for (const q of questions) {
      const a = localAnswerMap.get(q.id);
      if (!a) continue;
      if (a.maturityScore === 0) {
        na += 1;
      } else if (a.isGap) {
        gaps += 1;
      } else if (a.maturityScore !== undefined && a.maturityScore !== null) {
        implemented += 1;
      }
    }

    const total = questions.length;
    const assessed = implemented + gaps + na;
    const remaining = Math.max(0, total - assessed);
    const pct = total > 0 ? Math.round((assessed / total) * 100) : 0;

    return { total, assessed, remaining, implemented, gaps, na, pct };
  }

  function hasExistingAssessmentData() {
    if (allAnswersCache.some(a => !isAnswerEmpty(a))) return true;
    const metaFields = ['assessmentName', 'assessedBy', 'assessmentDate'];
    return metaFields.some(k => {
      const val = metadataCache.get(k);
      return typeof val === 'string' && val.trim().length > 0;
    });
  }

  // --- PERSISTENCE & ZERO-DATA-LOSS FLUSHING ---
  function persistAnswerField(questionId, field, value) {
    let record = answerMap.get(questionId);
    if (!record) {
      record = { questionId };
      answerMap.set(questionId, record);
      allAnswersCache.push(record);
    }

    if (value === undefined) {
      delete record[field];
    } else {
      record[field] = value;
    }

    if (field === 'maturityScore' && value === 0) {
      record.isGap = false;
    }

    const shouldDelete = isAnswerEmpty(record);
    if (shouldDelete) {
      answerMap.delete(questionId);
      const idx = allAnswersCache.findIndex(a => a.questionId === questionId);
      if (idx > -1) allAnswersCache.splice(idx, 1);
    }

    const snapshot = shouldDelete ? null : { ...record };
    const previous = answerWriteQueues.get(questionId) || Promise.resolve();
    const next = previous
      .catch(() => {})
      .then(() => (snapshot ? dbPut('answers', snapshot) : dbDelete('answers', questionId)));

    answerWriteQueues.set(questionId, next);
    return next;
  }

  async function persistMetadataField(field, value) {
    metadataCache.set(field, value);
    await dbPut('metadata', { key: field, value });
  }

  async function flushPendingWrites() {
    const tasks = [];

    for (const [key, entry] of pendingFieldWrites.entries()) {
      clearTimeout(entry.timerId);
      pendingFieldWrites.delete(key);
      tasks.push(persistAnswerField(entry.questionId, entry.field, entry.value));
    }

    for (const [field, entry] of pendingMetadataWrites.entries()) {
      clearTimeout(entry.timerId);
      pendingMetadataWrites.delete(field);
      tasks.push(persistMetadataField(field, entry.value));
    }

    await Promise.all([
      ...tasks,
      ...Array.from(answerWriteQueues.values()).map(p => p.catch(() => {}))
    ]);

    if (tasks.length > 0) {
      updateKPIsAndBadges();
    }
  }

  // --- INITIALIZATION ---
  document.addEventListener('DOMContentLoaded', async () => {
    const storedFramework = storageGet('selectedFramework');
    let selectedFrameworkId = normalizeFrameworkId(storedFramework) || DEFAULT_FRAMEWORK;
    if (storedFramework && storedFramework !== selectedFrameworkId) {
      storageSet('selectedFramework', selectedFrameworkId);
    }

    try {
      await openDatabase();
      const dbFramework = await dbGet('metadata', 'frameworkId');
      if (dbFramework?.value) {
        const normalizedDbId = normalizeFrameworkId(dbFramework.value);
        if (normalizedDbId && !storedFramework) {
          selectedFrameworkId = normalizedDbId;
        }
      }

      populateFrameworkSelector(selectedFrameworkId);
      const frameworkData = await loadFrameworkScript(selectedFrameworkId);
      await seedDatabaseIfNeeded(frameworkData, selectedFrameworkId);

      setupTabs();
      setupEventListeners();
      setupThemeToggle();
      setupMobileDrawer();
      setupDialogDismissals();

      await refreshFromDB();
    } catch (error) {
      console.error('Failed to initialize framework:', error);
      const main = document.getElementById('main-panel');
      if (main) {
        main.innerHTML = `
          <div class="glass-panel p-8 rounded-xl text-center text-rose-700 dark:text-rose-300">
            <h2 class="text-2xl font-bold">Error Loading Framework</h2>
            <p class="mt-2 text-sm">Could not load the required framework script. Ensure all framework files are present alongside tool.html.</p>
          </div>`;
      }
    }
  });

  function populateFrameworkSelector(currentId) {
    const selectElement = document.getElementById('framework-select');
    if (!selectElement) return;
    selectElement.innerHTML = Object.entries(FRAMEWORK_DEFINITIONS)
      .map(([id, fw]) => `<option value="${escapeHTML(id)}" ${id === currentId ? 'selected' : ''}>${escapeHTML(fw.name)}</option>`)
      .join('');
  }

  async function seedDatabaseIfNeeded(frameworkData, frameworkId) {
    activeFrameworkId = frameworkId;
    activeFrameworkMeta = { ...FRAMEWORK_DEFINITIONS[frameworkId], ...frameworkData };

    const dbFramework = await dbGet('metadata', 'frameworkId');
    const existingQuestions = await dbGetAll('questions');
    const existingDbFwId = normalizeFrameworkId(dbFramework?.value);

    if (!existingDbFwId || existingDbFwId !== frameworkId || existingQuestions.length === 0) {
      await dbReplaceAll({
        questions: frameworkData.questions,
        answers: [],
        metadataEntries: [{ key: 'frameworkId', value: frameworkId }]
      });
    } else if (dbFramework.value !== frameworkId) {
      await dbPut('metadata', { key: 'frameworkId', value: frameworkId });
    }
  }

  async function refreshFromDB() {
    const [questions, answers, metadataEntries] = await Promise.all([
      dbGetAll('questions'),
      dbGetAll('answers'),
      dbGetAll('metadata')
    ]);

    rebuildCaches(questions, answers, metadataEntries);
    dirtyPanels.add('questionnaire-panel');

    updateFrameworkUI();
    renderMetadataInputs();
    populateFilterDropdowns();
    updateKPIsAndBadges();
    updateHomeCTA();
    renderActivePanel();
  }

  // --- THEME & MOBILE DRAWER ---
  function setupThemeToggle() {
    const btn = document.getElementById('theme-toggle');
    const darkIcon = document.getElementById('theme-toggle-dark-icon');
    const lightIcon = document.getElementById('theme-toggle-light-icon');
    if (!btn || !darkIcon || !lightIcon) return;

    function syncThemeUI(isDark) {
      darkIcon.classList.toggle('hidden', isDark);
      lightIcon.classList.toggle('hidden', !isDark);
      btn.setAttribute('aria-pressed', String(isDark));
    }

    syncThemeUI(document.documentElement.classList.contains('dark'));

    btn.addEventListener('click', () => {
      const nextDark = !document.documentElement.classList.contains('dark');
      document.documentElement.classList.toggle('dark', nextDark);
      storageSet('theme', nextDark ? 'dark' : 'light');
      syncThemeUI(nextDark);
    });
  }

  function openMobileMenu() {
    const sidebar = document.getElementById('sidebar-nav');
    const backdrop = document.getElementById('mobile-backdrop');
    const btn = document.getElementById('mobile-menu-button');
    if (!sidebar || !backdrop || !btn) return;
    sidebar.classList.remove('-translate-x-full');
    backdrop.classList.remove('hidden');
    btn.setAttribute('aria-expanded', 'true');
    document.getElementById('mobile-menu-close')?.focus();
  }

  function closeMobileMenu() {
    const sidebar = document.getElementById('sidebar-nav');
    const backdrop = document.getElementById('mobile-backdrop');
    const btn = document.getElementById('mobile-menu-button');
    if (!sidebar || !backdrop || !btn) return;
    if (sidebar.contains(document.activeElement)) btn.focus({ preventScroll: true });
    sidebar.classList.add('-translate-x-full');
    backdrop.classList.add('hidden');
    btn.setAttribute('aria-expanded', 'false');
  }

  function setupMobileDrawer() {
    const openBtn = document.getElementById('mobile-menu-button');
    const closeBtn = document.getElementById('mobile-menu-close');
    const backdrop = document.getElementById('mobile-backdrop');
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        const isClosed = document.getElementById('sidebar-nav')?.classList.contains('-translate-x-full');
        if (isClosed) openMobileMenu();
        else closeMobileMenu();
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', closeMobileMenu);
    if (backdrop) backdrop.addEventListener('click', closeMobileMenu);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMobileMenu();
    });
  }

  // --- DIALOG HELPERS ---
  function setupDialogDismissals() {
    const dialogs = document.querySelectorAll('dialog.tool-dialog');
    dialogs.forEach(dialog => {
      dialog.addEventListener('click', (e) => {
        const rect = dialog.getBoundingClientRect();
        const clickedInDialog = (
          rect.top <= e.clientY && e.clientY <= rect.top + rect.height &&
          rect.left <= e.clientX && e.clientX <= rect.left + rect.width
        );
        if (!clickedInDialog) {
          if (dialog.id === 'framework-change-modal') {
            pendingFrameworkSwitchId = null;
          }
          dialog.close('cancel');
        }
      });
    });

    document.getElementById('modal-close-btn')?.addEventListener('click', () => {
      document.getElementById('heatmap-modal')?.close('cancel');
    });

    document.getElementById('framework-modal-close-btn')?.addEventListener('click', () => {
      pendingFrameworkSwitchId = null;
      document.getElementById('framework-change-modal')?.close('cancel');
    });

    document.getElementById('cancel-framework-change-btn')?.addEventListener('click', () => {
      pendingFrameworkSwitchId = null;
      document.getElementById('framework-change-modal')?.close('cancel');
    });

    document.getElementById('confirm-framework-change-btn')?.addEventListener('click', async () => {
      const targetId = pendingFrameworkSwitchId;
      pendingFrameworkSwitchId = null;
      document.getElementById('framework-change-modal')?.close('confirm');
      if (targetId) {
        await performFrameworkSwitch(targetId);
      }
    });

    const confirmDialog = document.getElementById('confirm-modal');
    const closeConfirm = () => {
      confirmActionHandler = null;
      confirmDialog?.close('cancel');
    };
    document.getElementById('confirm-modal-close-btn')?.addEventListener('click', closeConfirm);
    document.getElementById('confirm-modal-cancel-btn')?.addEventListener('click', closeConfirm);
    document.getElementById('confirm-modal-accept-btn')?.addEventListener('click', async () => {
      const handler = confirmActionHandler;
      confirmActionHandler = null;
      confirmDialog?.close('confirm');
      if (handler) await handler();
    });
  }

  function openConfirmDialog({ title, message, confirmLabel = 'Confirm', onConfirm }) {
    const dialog = document.getElementById('confirm-modal');
    if (!dialog) return;
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;
    document.getElementById('confirm-modal-accept-btn').textContent = confirmLabel;
    confirmActionHandler = onConfirm;
    dialog.showModal();
  }

  // --- NAVIGATION & LAZY TAB SWITCHING ---
  function setupTabs() {
    const container = document.getElementById('tabs-container');
    if (!container) return;

    container.innerHTML = NAV_GROUPS.map(group => `
      <div>
        <p class="nav-group">${escapeHTML(group.heading)}</p>
        <ul class="space-y-1">
          ${group.items.map(item => `
            <li>
              <a href="#${escapeHTML(item.panelId)}" data-panel-id="${escapeHTML(item.panelId)}"
                class="nav-tab-link">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${item.icon}"/></svg>
                <span>${escapeHTML(item.name)}</span>
                ${item.badgeId ? `<span id="${escapeHTML(item.badgeId)}" class="nav-count">0</span>` : ''}
              </a>
            </li>
          `).join('')}
        </ul>
      </div>
    `).join('');

    container.addEventListener('click', (e) => {
      const link = e.target.closest('a[data-panel-id]');
      if (!link) return;
      e.preventDefault();
      switchToTab(link.dataset.panelId);
    });

    switchToTab('about-panel');
  }

  function switchToTab(panelId) {
    flushPendingWrites();
    activePanelId = panelId;

    const allPanelIds = NAV_GROUPS.flatMap(g => g.items.map(i => i.panelId));
    allPanelIds.forEach(id => {
      document.getElementById(id)?.classList.toggle('hidden', id !== panelId);
    });

    const dashboard = document.getElementById('dashboard');
    if (dashboard) {
      const hideDashboard = panelId === 'about-panel' || panelId === 'full-report-panel';
      dashboard.classList.toggle('hidden', hideDashboard);
    }

    document.querySelectorAll('#tabs-container a[data-panel-id]').forEach(link => {
      const isActive = link.dataset.panelId === panelId;
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    if (window.matchMedia('(width < 64rem)').matches) {
      closeMobileMenu();
    }

    renderActivePanel();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderActivePanel() {
    switch (activePanelId) {
      case 'about-panel':
        updateHomeCTA();
        break;
      case 'assessment-info-panel':
        renderMetadataInputs();
        updateFrameworkUI();
        break;
      case 'questionnaire-panel':
        if (dirtyPanels.has('questionnaire-panel')) {
          renderQuestions();
          dirtyPanels.delete('questionnaire-panel');
        }
        break;
      case 'maturity-panel':
        renderMaturityChart();
        break;
      case 'heatmap-panel':
        renderHeatMap();
        break;
      case 'report-panel':
        renderGapsReport();
        break;
      case 'full-report-panel':
        renderFullReport();
        break;
      default:
        break;
    }
  }

  // --- EVENT LISTENERS ---
  function setupEventListeners() {
    document.getElementById('home-start-btn')?.addEventListener('click', () => {
      switchToTab('questionnaire-panel');
    });

    document.getElementById('load-sample-btn')?.addEventListener('click', () => {
      if (hasExistingAssessmentData()) {
        openConfirmDialog({
          title: 'Load Sample Assessment?',
          message: 'Loading the sample assessment will replace your current answers and assessment details with an 18-control NIST CSF 2.0 public-sector example.',
          confirmLabel: 'Load Sample',
          onConfirm: loadSampleAssessment
        });
      } else {
        loadSampleAssessment();
      }
    });

    const frameworkSelect = document.getElementById('framework-select');
    frameworkSelect?.addEventListener('change', async (event) => {
      const targetId = normalizeFrameworkId(event.target.value);
      if (!targetId || targetId === activeFrameworkId) return;

      await flushPendingWrites();
      if (hasExistingAssessmentData()) {
        pendingFrameworkSwitchId = targetId;
        event.target.value = activeFrameworkId;
        document.getElementById('framework-change-modal')?.showModal();
      } else {
        await performFrameworkSwitch(targetId);
      }
    });

    // Questionnaire interactions (in-place patching, zero data loss)
    const questionnaireContainer = document.getElementById('questionnaire-container');
    questionnaireContainer?.addEventListener('click', handleMaturityClick);
    questionnaireContainer?.addEventListener('input', handleTextareaInput);
    questionnaireContainer?.addEventListener('change', handleQuestionnaireChange);
    questionnaireContainer?.addEventListener('focusout', handleQuestionnaireFocusOut);

    // Assessment metadata inputs
    const infoPanel = document.getElementById('assessment-info-panel');
    infoPanel?.addEventListener('input', handleMetadataInput);
    infoPanel?.addEventListener('focusout', handleMetadataFocusOut);

    // Data management
    document.getElementById('export-assessment-btn')?.addEventListener('click', exportAssessment);
    document.getElementById('import-assessment-input')?.addEventListener('change', importAssessment);
    document.getElementById('clear-assessment-btn')?.addEventListener('click', () => {
      openConfirmDialog({
        title: 'Start New Assessment?',
        message: 'This will permanently clear all answers and assessment details for the active framework. Continue?',
        confirmLabel: 'Clear Assessment',
        onConfirm: clearAssessment
      });
    });

    // Analytics & Drill-downs
    document.getElementById('maturity-chart-container')?.addEventListener('click', handleMaturityChartClick);
    document.getElementById('heatmap-container')?.addEventListener('click', handleHeatmapClick);
    document.getElementById('heatmap-unrated-banner')?.addEventListener('click', handleUnratedBannerClick);

    document.getElementById('modal-content')?.addEventListener('click', (e) => {
      const item = e.target.closest('.modal-gap-item');
      if (!item) return;
      const questionId = item.dataset.questionId;
      document.getElementById('heatmap-modal')?.close('select');
      jumpToQuestionnaireControl(questionId);
    });

    document.getElementById('gaps-report-container')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.edit-in-questionnaire-btn');
      if (!btn) return;
      jumpToQuestionnaireControl(btn.dataset.questionId);
    });

    // Full report print button (delegated, no inline onclick)
    document.getElementById('full-report-panel')?.addEventListener('click', (e) => {
      if (e.target.closest('#print-report-btn')) {
        window.print();
      }
    });

    // Filters & Reset
    const debouncedSearchFilter = createSingleDebounce(() => applyQuestionnaireFilters(), 220);
    document.getElementById('q-search')?.addEventListener('input', debouncedSearchFilter);
    document.getElementById('q-family-filter')?.addEventListener('change', () => applyQuestionnaireFilters());
    document.getElementById('q-maturity-filter')?.addEventListener('change', () => applyQuestionnaireFilters());
    document.getElementById('q-gap-filter')?.addEventListener('change', () => applyQuestionnaireFilters());
    document.getElementById('q-sort')?.addEventListener('change', () => applyQuestionnaireFilters());
    document.getElementById('q-reset-filters-btn')?.addEventListener('click', () => {
      resetQuestionnaireFilters();
      renderQuestions();
      dirtyPanels.delete('questionnaire-panel');
    });

    document.getElementById('gaps-report-filters')?.addEventListener('change', () => {
      const settings = viewSettings.gapsReport;
      settings.filters.family = document.getElementById('gaps-family-filter').value;
      settings.filters.impact = document.getElementById('gaps-impact-filter').value;
      settings.filters.likelihood = document.getElementById('gaps-likelihood-filter').value;
      const [by, direction] = document.getElementById('gaps-sort').value.split('-');
      settings.sort = { by, direction };
      renderGapsReport();
    });

    // Flush pending writes on visibility hidden / pagehide
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushPendingWrites();
      }
    });
    window.addEventListener('pagehide', () => {
      flushPendingWrites();
    });
  }

  function createSingleDebounce(fn, delay) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  // --- FRAMEWORK SWITCHING ---
  async function performFrameworkSwitch(targetId) {
    try {
      await flushPendingWrites();
      const fwData = await loadFrameworkScript(targetId);
      storageSet('selectedFramework', targetId);
      activeFrameworkId = targetId;
      activeFrameworkMeta = { ...FRAMEWORK_DEFINITIONS[targetId], ...fwData };

      await dbReplaceAll({
        questions: fwData.questions,
        answers: [],
        metadataEntries: [{ key: 'frameworkId', value: targetId }]
      });

      resetQuestionnaireFilters();
      resetGapsFilters();
      await refreshFromDB();
      showToast(`Switched to ${activeFrameworkMeta.shortName}`, 'success');
    } catch (error) {
      console.error('Failed to switch framework:', error);
      showToast('Could not switch framework.', 'error');
    }
  }

  // --- HEADER, BADGES, HOME CTA, & KPI DASHBOARD ---
  function updateFrameworkUI() {
    const fwBadge = document.getElementById('header-framework-badge');
    if (fwBadge) fwBadge.textContent = activeFrameworkMeta.shortName || activeFrameworkMeta.name;

    const fwDesc = document.getElementById('framework-description');
    if (fwDesc) fwDesc.textContent = activeFrameworkMeta.description || '';

    const fwSelect = document.getElementById('framework-select');
    if (fwSelect) fwSelect.value = activeFrameworkId;

    const groupLabel = activeFrameworkMeta.groupLabel || 'Families';
    const singularGroup = groupLabel === 'Categories' ? 'Category' : 'Family';
    const qFamilyLabel = document.getElementById('q-family-filter-label');
    if (qFamilyLabel) qFamilyLabel.textContent = singularGroup;
    const gapsFamilyLabel = document.getElementById('gaps-family-filter-label');
    if (gapsFamilyLabel) gapsFamilyLabel.textContent = singularGroup;

    const maturityHeading = document.getElementById('maturity-heading');
    if (maturityHeading) {
      maturityHeading.textContent = `Control Maturity by ${singularGroup}`;
    }

    updateHeaderTitle();
  }

  function updateHeaderTitle() {
    const titleEl = document.getElementById('header-assessment-title');
    if (!titleEl) return;
    const rawName = metadataCache.get('assessmentName');
    const cleanName = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : 'Untitled Assessment';
    titleEl.textContent = cleanName;
  }

  function updateHomeCTA() {
    const btn = document.getElementById('home-start-btn');
    if (!btn) return;
    const hasAnswers = allAnswersCache.some(a => !isAnswerEmpty(a));
    btn.textContent = hasAnswers ? 'Resume assessment →' : 'Start assessment →';
  }

  function updateKPIsAndBadges() {
    const stats = computeSummaryStats(allQuestionsCache, allAnswersCache);

    const assessedEl = document.getElementById('assessed-controls');
    if (assessedEl) assessedEl.textContent = `${stats.assessed} / ${stats.total}`;

    const barEl = document.getElementById('assessed-progress-bar');
    if (barEl) barEl.style.width = `${stats.pct}%`;

    const remainingEl = document.getElementById('remaining-controls');
    if (remainingEl) remainingEl.textContent = `${stats.remaining} Remaining`;

    const implEl = document.getElementById('implemented-controls');
    if (implEl) implEl.textContent = String(stats.implemented);

    const gapsEl = document.getElementById('identified-gaps');
    if (gapsEl) gapsEl.textContent = String(stats.gaps);

    const naEl = document.getElementById('na-controls');
    if (naEl) naEl.textContent = String(stats.na);

    const navAssessed = document.getElementById('nav-assessed-badge');
    if (navAssessed) navAssessed.textContent = `${stats.assessed}/${stats.total}`;

    const navGaps = document.getElementById('nav-gaps-badge');
    if (navGaps) navGaps.textContent = String(stats.gaps);

    updateHomeCTA();
    updateFamilyDropdownCounts();
  }

  function populateFilterDropdowns() {
    const families = getCanonicalFamilies(allQuestionsCache);
    const groupLabel = activeFrameworkMeta.groupLabel || 'Families';

    const qFamilySelect = document.getElementById('q-family-filter');
    const gapsFamilySelect = document.getElementById('gaps-family-filter');
    if (!qFamilySelect || !gapsFamilySelect) return;

    const currentQFamily = viewSettings.questionnaire.filters.family;
    const currentGapsFamily = viewSettings.gapsReport.filters.family;

    const familyStats = computeFamilyAssessedMap();

    qFamilySelect.innerHTML = [
      `<option value="all">All ${escapeHTML(groupLabel)}</option>`,
      ...families.map(family => {
        const st = familyStats.get(family) || { assessed: 0, total: 0 };
        return `<option value="${escapeHTML(family)}">${escapeHTML(family)} (${st.assessed}/${st.total})</option>`;
      })
    ].join('');

    gapsFamilySelect.innerHTML = [
      `<option value="all">All ${escapeHTML(groupLabel)}</option>`,
      ...families.map(family => `<option value="${escapeHTML(family)}">${escapeHTML(family)}</option>`)
    ].join('');

    qFamilySelect.value = families.includes(currentQFamily) ? currentQFamily : 'all';
    gapsFamilySelect.value = families.includes(currentGapsFamily) ? currentGapsFamily : 'all';
  }

  function computeFamilyAssessedMap() {
    const map = new Map();
    for (const q of allQuestionsCache) {
      if (!map.has(q.family)) map.set(q.family, { assessed: 0, total: 0 });
      const entry = map.get(q.family);
      entry.total += 1;
      if (isControlAssessed(answerMap.get(q.id))) {
        entry.assessed += 1;
      }
    }
    return map;
  }

  function updateFamilyDropdownCounts() {
    const qFamilySelect = document.getElementById('q-family-filter');
    if (!qFamilySelect) return;
    const familyStats = computeFamilyAssessedMap();
    Array.from(qFamilySelect.options).forEach(opt => {
      if (opt.value === 'all') return;
      const st = familyStats.get(opt.value);
      if (st) {
        opt.textContent = `${opt.value} (${st.assessed}/${st.total})`;
      }
    });
  }

  function renderMetadataInputs() {
    const fields = ['assessmentName', 'assessedBy', 'assessmentDate'];
    fields.forEach(field => {
      const input = document.querySelector(`[data-field="${field}"]`);
      if (input) {
        const val = metadataCache.get(field);
        input.value = typeof val === 'string' ? val : '';
      }
    });
  }

  // --- QUESTIONNAIRE FILTERING, RENDERING, & IN-PLACE PATCHING ---
  function applyQuestionnaireFilters() {
    const settings = viewSettings.questionnaire;
    settings.filters.searchTerm = (document.getElementById('q-search')?.value || '').trim().toLowerCase();
    settings.filters.family = document.getElementById('q-family-filter')?.value || 'all';
    settings.filters.maturity = document.getElementById('q-maturity-filter')?.value || 'all';
    settings.filters.isGap = document.getElementById('q-gap-filter')?.value || 'all';
    const [by, direction] = (document.getElementById('q-sort')?.value || 'order-asc').split('-');
    settings.sort = { by, direction };
    renderQuestions();
    dirtyPanels.delete('questionnaire-panel');
  }

  function resetQuestionnaireFilters() {
    viewSettings.questionnaire.filters = { searchTerm: '', family: 'all', maturity: 'all', isGap: 'all' };
    viewSettings.questionnaire.sort = { by: 'order', direction: 'asc' };

    const searchEl = document.getElementById('q-search');
    const famEl = document.getElementById('q-family-filter');
    const matEl = document.getElementById('q-maturity-filter');
    const gapEl = document.getElementById('q-gap-filter');
    const sortEl = document.getElementById('q-sort');

    if (searchEl) searchEl.value = '';
    if (famEl) famEl.value = 'all';
    if (matEl) matEl.value = 'all';
    if (gapEl) gapEl.value = 'all';
    if (sortEl) sortEl.value = 'order-asc';
  }

  function resetGapsFilters() {
    viewSettings.gapsReport.filters = { family: 'all', impact: 'all', likelihood: 'all' };
    viewSettings.gapsReport.sort = { by: 'risk', direction: 'desc' };

    const famEl = document.getElementById('gaps-family-filter');
    const impEl = document.getElementById('gaps-impact-filter');
    const likEl = document.getElementById('gaps-likelihood-filter');
    const sortEl = document.getElementById('gaps-sort');

    if (famEl) famEl.value = 'all';
    if (impEl) impEl.value = 'all';
    if (likEl) likEl.value = 'all';
    if (sortEl) sortEl.value = 'risk-desc';
  }

  function getCardBorderClass(answer) {
    if (answer?.isGap) return 'border-l-4 border-l-rose-600 dark:border-l-rose-500';
    if (answer?.maturityScore === 0) return 'border-l-4 border-l-slate-400 dark:border-l-slate-500';
    if (answer?.maturityScore !== undefined && answer.maturityScore !== null) {
      return 'border-l-4 border-l-emerald-600 dark:border-l-emerald-500';
    }
    return 'border-l-4 border-l-transparent';
  }

  function renderQuestions() {
    const container = document.getElementById('questionnaire-container');
    if (!container) return;

    const filters = viewSettings.questionnaire.filters;
    let filtered = allQuestionsCache.filter(q => {
      const answer = answerMap.get(q.id);
      if (filters.searchTerm) {
        const haystack = `${q.id} ${q.title || ''} ${q.assessment_question || ''} ${q.family || ''}`.toLowerCase();
        if (!haystack.includes(filters.searchTerm)) return false;
      }
      if (filters.family !== 'all' && q.family !== filters.family) return false;
      if (filters.isGap === 'yes' && !answer?.isGap) return false;
      if (filters.isGap === 'no' && answer?.isGap) return false;
      if (filters.maturity !== 'all') {
        const score = answer?.maturityScore;
        if (filters.maturity === 'unanswered' && score !== undefined) return false;
        if (filters.maturity !== 'unanswered' && (score === undefined || String(score) !== filters.maturity)) return false;
      }
      return true;
    });

    const sortable = filtered.map(q => ({
      ...(answerMap.get(q.id) || {}),
      questionId: q.id,
      question: q
    }));
    sortItems(sortable, viewSettings.questionnaire.sort, questionOrderMap);
    filtered = sortable.map(item => item.question);

    const countEl = document.getElementById('q-results-count');
    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} of ${allQuestionsCache.length}`;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="glass-panel rounded-xl p-8 text-center">
          <p class="text-slate-600 dark:text-slate-300 italic">No controls match the current filters.</p>
          <button type="button" id="q-empty-reset-btn"
            class="mt-4 px-4 py-2 text-sm font-semibold rounded-lg bg-rose-800 hover:bg-rose-900 text-white cursor-pointer">
            Reset Filters
          </button>
        </div>`;
      container.querySelector('#q-empty-reset-btn')?.addEventListener('click', () => {
        resetQuestionnaireFilters();
        renderQuestions();
      });
      return;
    }

    container.innerHTML = filtered.map(q => buildQuestionCardHTML(q, answerMap.get(q.id))).join('');
  }

  function buildQuestionCardHTML(q, answer) {
    const {
      maturityScore,
      implementationDescription = '',
      remediation = '',
      impact = '',
      likelihood = '',
      isGap = false
    } = answer || {};

    const isNA = maturityScore === 0;
    const effectiveGap = isNA ? false : Boolean(isGap);
    const borderClass = getCardBorderClass({ maturityScore, isGap: effectiveGap });

    const maturityButtonsHTML = MATURITY_LEVELS.map(level => {
      const selected = level.score === maturityScore;
      const cls = selected ? level.selectedClass : UNSELECTED_MATURITY_CLASS;
      return `<button type="button" data-question-id="${escapeHTML(q.id)}" data-score="${level.score}" aria-pressed="${selected ? 'true' : 'false'}" class="maturity-btn ${cls} px-3.5 py-2 rounded-md font-semibold transition-all duration-150 text-xs sm:text-sm cursor-pointer">${escapeHTML(level.shortLabel)}</button>`;
    }).join('');

    const escapedId = escapeHTML(q.id);
    return `
      <article class="glass-panel p-6 rounded-xl shadow-md mb-4 transition-all duration-200 ${borderClass}" data-card-id="${escapedId}">
        <p class="text-xs font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300">${escapeHTML(q.family)} / ${escapedId}</p>
        <h3 class="mt-1 text-xl font-bold text-slate-900 dark:text-white">${escapeHTML(q.title)}</h3>
        <p class="mt-2 text-base text-slate-700 dark:text-slate-200">${escapeHTML(q.assessment_question)}</p>

        <div class="mt-5">
          <p class="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">Control Maturity Score</p>
          <div class="flex flex-wrap items-center gap-2.5" role="group" aria-label="Control maturity score for ${escapedId}">
            ${maturityButtonsHTML}
          </div>
        </div>

        <div class="mt-5">
          <label for="implementation-${escapedId}" class="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">Implementation Description</label>
          <textarea id="implementation-${escapedId}" data-question-id="${escapedId}" data-field="implementationDescription"
            class="notes-textarea w-full bg-slate-100 dark:bg-slate-700/50 text-slate-900 dark:text-slate-100 p-3 rounded-md border border-slate-300 dark:border-slate-600 focus:ring-2 focus:ring-rose-500 text-sm"
            rows="4"
            placeholder="Describe the current implementation, evidence, artifacts, and any compensating controls...">${escapeHTML(implementationDescription)}</textarea>
        </div>

        <div class="mt-5">
          <label for="isGap-${escapedId}" class="gap-toggle-label inline-flex items-center ${isNA ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}">
            <span class="relative inline-block">
              <input type="checkbox" id="isGap-${escapedId}" data-question-id="${escapedId}" class="gap-toggle-input sr-only" ${effectiveGap ? 'checked' : ''} ${isNA ? 'disabled' : ''}>
              <span class="bg block w-14 h-8 bg-slate-300 dark:bg-slate-600 rounded-full shadow-inner transition-colors"></span>
              <span class="dot absolute w-6 h-6 bg-white rounded-full shadow left-1 top-1"></span>
            </span>
            <span class="gap-toggle-text ml-3 text-slate-700 dark:text-slate-200 font-medium text-sm">Identify as Gap${isNA ? ' (disabled for N/A)' : ''}</span>
          </label>
        </div>

        <div id="remediation-container-${escapedId}" class="mt-5 border-t border-slate-200 dark:border-slate-700 pt-5 ${effectiveGap ? '' : 'hidden'}">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label for="impact-${escapedId}" class="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">Impact Rating</label>
              <select id="impact-${escapedId}" data-question-id="${escapedId}" data-field="impact"
                class="rating-select w-full bg-slate-100 dark:bg-slate-700/50 text-slate-900 dark:text-slate-100 p-2.5 rounded-md border border-slate-300 dark:border-slate-600 focus:ring-2 focus:ring-rose-500 text-sm">
                <option value="" ${impact === '' ? 'selected' : ''} disabled>Select Impact</option>
                <option value="Minor" ${impact === 'Minor' ? 'selected' : ''}>Minor</option>
                <option value="Moderate" ${impact === 'Moderate' ? 'selected' : ''}>Moderate</option>
                <option value="Major" ${impact === 'Major' ? 'selected' : ''}>Major</option>
                <option value="Critical" ${impact === 'Critical' ? 'selected' : ''}>Critical</option>
              </select>
            </div>
            <div>
              <label for="likelihood-${escapedId}" class="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">Likelihood Rating</label>
              <select id="likelihood-${escapedId}" data-question-id="${escapedId}" data-field="likelihood"
                class="rating-select w-full bg-slate-100 dark:bg-slate-700/50 text-slate-900 dark:text-slate-100 p-2.5 rounded-md border border-slate-300 dark:border-slate-600 focus:ring-2 focus:ring-rose-500 text-sm">
                <option value="" ${likelihood === '' ? 'selected' : ''} disabled>Select Likelihood</option>
                <option value="Remote" ${likelihood === 'Remote' ? 'selected' : ''}>Remote</option>
                <option value="Unlikely" ${likelihood === 'Unlikely' ? 'selected' : ''}>Unlikely</option>
                <option value="Possible" ${likelihood === 'Possible' ? 'selected' : ''}>Possible</option>
                <option value="Likely" ${likelihood === 'Likely' ? 'selected' : ''}>Likely</option>
                <option value="Certain" ${likelihood === 'Certain' ? 'selected' : ''}>Certain</option>
              </select>
            </div>
          </div>
          <label for="remediation-${escapedId}" class="block text-sm font-medium text-rose-700 dark:text-rose-400 mb-1.5">Recommended Remediation (POA&amp;M)</label>
          <textarea id="remediation-${escapedId}" data-question-id="${escapedId}" data-field="remediation"
            class="notes-textarea w-full bg-slate-100 dark:bg-slate-700/50 text-slate-900 dark:text-slate-100 p-3 rounded-md border border-rose-300 dark:border-rose-500/50 focus:ring-2 focus:ring-rose-500 text-sm"
            rows="3" placeholder="Define actionable milestones, owner, and target completion date...">${escapeHTML(remediation)}</textarea>
        </div>
      </article>`;
  }

  function patchQuestionCard(questionId) {
    const container = document.getElementById('questionnaire-container');
    if (!container) return;
    const card = container.querySelector(`[data-card-id="${CSS.escape(questionId)}"]`);
    if (!card) return;

    const answer = answerMap.get(questionId) || {};
    const score = answer.maturityScore;
    const isNA = score === 0;
    const isGap = !isNA && Boolean(answer.isGap);

    // Update left border
    card.classList.remove(
      'border-l-rose-600', 'dark:border-l-rose-500',
      'border-l-slate-400', 'dark:border-l-slate-500',
      'border-l-emerald-600', 'dark:border-l-emerald-500',
      'border-l-transparent'
    );
    getCardBorderClass({ maturityScore: score, isGap }).split(' ').forEach(cls => {
      if (cls) card.classList.add(cls);
    });

    // Update maturity buttons
    card.querySelectorAll('.maturity-btn').forEach(btn => {
      const btnScore = Number.parseInt(btn.dataset.score, 10);
      const level = MATURITY_BY_SCORE.get(btnScore);
      const selected = btnScore === score;
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      btn.className = `maturity-btn ${selected ? level.selectedClass : UNSELECTED_MATURITY_CLASS} px-3.5 py-2 rounded-md font-semibold transition-all duration-150 text-xs sm:text-sm cursor-pointer`;
    });

    // Update gap toggle & remediation container
    const gapInput = card.querySelector('.gap-toggle-input');
    const gapLabel = card.querySelector('.gap-toggle-label');
    const gapLabelText = gapLabel?.querySelector('.gap-toggle-text');
    const remContainer = document.getElementById(`remediation-container-${questionId}`);

    if (gapInput) {
      gapInput.disabled = isNA;
      gapInput.checked = isGap;
    }
    if (gapLabel) {
      gapLabel.classList.toggle('opacity-50', isNA);
      gapLabel.classList.toggle('cursor-not-allowed', isNA);
      gapLabel.classList.toggle('cursor-pointer', !isNA);
    }
    if (gapLabelText) {
      gapLabelText.textContent = `Identify as Gap${isNA ? ' (disabled for N/A)' : ''}`;
    }
    if (remContainer) {
      remContainer.classList.toggle('hidden', !isGap);
    }
  }

  // --- QUESTIONNAIRE EVENT HANDLERS ---
  async function handleMaturityClick(event) {
    const btn = event.target.closest('.maturity-btn');
    if (!btn) return;

    const questionId = btn.dataset.questionId;
    const clickedScore = Number.parseInt(btn.dataset.score, 10);
    const current = answerMap.get(questionId);
    const nextScore = current?.maturityScore === clickedScore ? undefined : clickedScore;

    await persistAnswerField(questionId, 'maturityScore', nextScore);
    patchQuestionCard(questionId);
    updateKPIsAndBadges();
    showToast('Saved');
  }

  async function handleQuestionnaireChange(event) {
    const target = event.target;
    if (target.matches('.gap-toggle-input')) {
      if (target.disabled) return;
      const questionId = target.dataset.questionId;
      await persistAnswerField(questionId, 'isGap', target.checked);
      patchQuestionCard(questionId);
      updateKPIsAndBadges();
      showToast('Saved');
      return;
    }

    // <select> (impact, likelihood) MUST save immediately on change — NO debounce
    if (target.matches('.rating-select')) {
      const questionId = target.dataset.questionId;
      const field = target.dataset.field;
      await persistAnswerField(questionId, field, target.value);
      updateKPIsAndBadges();
      showToast('Saved');
    }
  }

  function handleTextareaInput(event) {
    const target = event.target;
    if (!target.matches('.notes-textarea')) return;

    const questionId = target.dataset.questionId;
    const field = target.dataset.field;
    const value = target.value;
    const key = `${questionId}:${field}`;

    const existing = pendingFieldWrites.get(key);
    if (existing) clearTimeout(existing.timerId);

    const timerId = setTimeout(async () => {
      pendingFieldWrites.delete(key);
      await persistAnswerField(questionId, field, value);
      updateKPIsAndBadges();
      showToast('Saved');
    }, 400);

    pendingFieldWrites.set(key, { questionId, field, value, timerId });
  }

  async function handleQuestionnaireFocusOut(event) {
    const target = event.target;
    if (!target.matches('.notes-textarea')) return;
    const key = `${target.dataset.questionId}:${target.dataset.field}`;
    const pending = pendingFieldWrites.get(key);
    if (pending) {
      clearTimeout(pending.timerId);
      pendingFieldWrites.delete(key);
      await persistAnswerField(pending.questionId, pending.field, pending.value);
      updateKPIsAndBadges();
      showToast('Saved');
    }
  }

  function handleMetadataInput(event) {
    const target = event.target.closest('.metadata-input');
    if (!target) return;
    const field = target.dataset.field;
    const value = target.value;

    metadataCache.set(field, value);
    if (field === 'assessmentName') updateHeaderTitle();

    const existing = pendingMetadataWrites.get(field);
    if (existing) clearTimeout(existing.timerId);

    const timerId = setTimeout(async () => {
      pendingMetadataWrites.delete(field);
      await persistMetadataField(field, value);
      if (activePanelId === 'full-report-panel') renderFullReport();
      showToast('Saved');
    }, 300);

    pendingMetadataWrites.set(field, { value, timerId });
  }

  async function handleMetadataFocusOut(event) {
    const target = event.target.closest('.metadata-input');
    if (!target) return;
    const field = target.dataset.field;
    const pending = pendingMetadataWrites.get(field);
    if (pending) {
      clearTimeout(pending.timerId);
      pendingMetadataWrites.delete(field);
      await persistMetadataField(field, pending.value);
      if (activePanelId === 'full-report-panel') renderFullReport();
      showToast('Saved');
    }
  }

  // --- SCROLL & JUMP HELPERS ---
  function jumpToQuestionnaireControl(questionId, filterOverrides = null) {
    resetQuestionnaireFilters();
    if (filterOverrides) {
      Object.assign(viewSettings.questionnaire.filters, filterOverrides);
      if (filterOverrides.family) {
        const famEl = document.getElementById('q-family-filter');
        if (famEl) famEl.value = filterOverrides.family;
      }
      if (filterOverrides.isGap) {
        const gapEl = document.getElementById('q-gap-filter');
        if (gapEl) gapEl.value = filterOverrides.isGap;
      }
    }

    dirtyPanels.add('questionnaire-panel');
    switchToTab('questionnaire-panel');

    if (questionId) {
      requestAnimationFrame(() => scrollToQuestion(questionId));
    }
  }

  function scrollToQuestion(questionId) {
    const card = document.querySelector(`[data-card-id="${CSS.escape(questionId)}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('ring-2', 'ring-rose-500');
    setTimeout(() => card.classList.remove('ring-2', 'ring-rose-500'), 2000);
  }

  // --- CONTROL MATURITY CHART ---
  function buildMaturityLegendHTML() {
    const items = [
      ...MATURITY_LEVELS.map(level => `
        <span class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
          <span class="w-3.5 h-3.5 rounded-sm ${level.chartClass}" aria-hidden="true"></span>
          <span>${escapeHTML(level.shortLabel)}</span>
        </span>`),
      `<span class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
        <span class="w-3.5 h-3.5 rounded-sm bg-slate-300 dark:bg-slate-700 border border-slate-400 dark:border-slate-500" aria-hidden="true"></span>
        <span>Unanswered</span>
      </span>`
    ];
    return items.join('');
  }

  function buildMaturityChartHTML(questions, answers, { interactive = true } = {}) {
    const localAnswerMap = answers === allAnswersCache ? answerMap : new Map(answers.map(a => [a.questionId, a]));
    const families = getCanonicalFamilies(questions);

    return families.map(family => {
      const familyQuestions = questions.filter(q => q.family === family);
      const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 0: 0, unanswered: 0 };

      for (const q of familyQuestions) {
        const answer = localAnswerMap.get(q.id);
        if (answer && answer.maturityScore !== undefined && counts[answer.maturityScore] !== undefined) {
          counts[answer.maturityScore] += 1;
        } else {
          counts.unanswered += 1;
        }
      }

      const assessedCount = familyQuestions.length - counts.unanswered;
      const segments = [];

      for (const level of MATURITY_LEVELS) {
        const count = counts[level.score];
        if (count > 0) {
          const pct = (count / familyQuestions.length) * 100;
          const label = `${level.shortLabel}: ${count} control${count === 1 ? '' : 's'}`;
          if (interactive) {
            segments.push(
              `<button type="button" class="${level.chartClass} h-full cursor-pointer hover:opacity-90 focus-visible:outline-2 focus-visible:outline-white transition-opacity" style="width: ${pct}%" title="${escapeHTML(label)}" aria-label="${escapeHTML(`Filter ${family} by ${level.shortLabel} (${count} controls)`)}" data-family="${escapeHTML(family)}" data-score="${level.score}"></button>`
            );
          } else {
            segments.push(
              `<div class="${level.chartClass} h-full" style="width: ${pct}%" title="${escapeHTML(label)}"></div>`
            );
          }
        }
      }

      if (counts.unanswered > 0) {
        const pct = (counts.unanswered / familyQuestions.length) * 100;
        const label = `Unanswered: ${counts.unanswered} control${counts.unanswered === 1 ? '' : 's'}`;
        segments.push(
          `<div class="bg-slate-300 dark:bg-slate-800 h-full" style="width: ${pct}%" title="${escapeHTML(label)}"></div>`
        );
      }

      return `
        <div class="maturity-row mb-4">
          <div class="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
            <h3 class="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">${escapeHTML(family)}</h3>
            <span class="text-xs font-medium text-slate-600 dark:text-slate-300">${assessedCount} / ${familyQuestions.length} assessed</span>
          </div>
          <div class="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-7 flex overflow-hidden border border-slate-300/70 dark:border-slate-600">
            ${segments.join('')}
          </div>
        </div>`;
    }).join('');
  }

  function renderMaturityChart() {
    const legendEl = document.getElementById('maturity-legend');
    const container = document.getElementById('maturity-chart-container');
    if (!container) return;
    if (legendEl) legendEl.innerHTML = buildMaturityLegendHTML();
    container.innerHTML = buildMaturityChartHTML(allQuestionsCache, allAnswersCache, { interactive: true });
  }

  function handleMaturityChartClick(event) {
    const target = event.target.closest('[data-family][data-score]');
    if (!target) return;
    const family = target.dataset.family;
    const score = Number.parseInt(target.dataset.score, 10);
    if (!family || Number.isNaN(score)) return;

    const firstMatch = allQuestionsCache.find(q => {
      if (q.family !== family) return false;
      const ans = answerMap.get(q.id);
      return ans?.maturityScore === score;
    });

    jumpToQuestionnaireControl(firstMatch ? firstMatch.id : null, { family });
  }

  // --- RISK HEAT MAP ---
  function buildHeatMapLegendHTML() {
    const tiers = [
      { label: 'Low (1–3)', cls: 'bg-sky-700 text-white' },
      { label: 'Moderate (4–7)', cls: 'bg-amber-700 text-white' },
      { label: 'High (8–11)', cls: 'bg-orange-700 text-white' },
      { label: 'Critical (12–20)', cls: 'bg-rose-700 text-white' }
    ];
    return `
      <div class="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700 dark:text-slate-200">
        <span class="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Risk Tiers:</span>
        ${tiers.map(t => `
          <span class="inline-flex items-center gap-1.5">
            <span class="w-3.5 h-3.5 rounded-sm ${t.cls}" aria-hidden="true"></span>
            <span>${escapeHTML(t.label)}</span>
          </span>`).join('')}
      </div>`;
  }

  function getUnratedGaps(questions, answers) {
    const localQuestionMap = questions === allQuestionsCache ? questionMap : new Map(questions.map(q => [q.id, q]));
    return answers.filter(a => {
      if (!a.isGap || !localQuestionMap.has(a.questionId)) return false;
      return !IMPACT_WEIGHTS[a.impact] || !LIKELIHOOD_WEIGHTS[a.likelihood];
    });
  }

  function buildHeatMapHTML(questions, answers, { interactive = true } = {}) {
    const localQuestionMap = questions === allQuestionsCache ? questionMap : new Map(questions.map(q => [q.id, q]));
    const heatmapData = new Map();
    for (const impact of IMPACT_LEVELS) {
      const row = new Map();
      for (const likelihood of LIKELIHOOD_LEVELS) {
        row.set(likelihood, []);
      }
      heatmapData.set(impact, row);
    }

    for (const ans of answers) {
      if (!ans.isGap) continue;
      const q = localQuestionMap.get(ans.questionId);
      if (q && IMPACT_WEIGHTS[ans.impact] && LIKELIHOOD_WEIGHTS[ans.likelihood]) {
        heatmapData.get(ans.impact).get(ans.likelihood).push(q);
      }
    }

    const headerCells = LIKELIHOOD_LEVELS.map(l =>
      `<th scope="col" class="p-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 text-center">${escapeHTML(l)}</th>`
    ).join('');

    const bodyRows = IMPACT_LEVELS.map((impact, rowIdx) => {
      const yAxisCell = rowIdx === 0
        ? `<th scope="rowgroup" rowspan="${IMPACT_LEVELS.length}" class="w-8 p-1 align-middle text-center"><span class="impact-axis text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Impact</span></th>`
        : '';

      const cells = LIKELIHOOD_LEVELS.map(likelihood => {
        const cellGaps = heatmapData.get(impact).get(likelihood);
        const count = cellGaps.length;
        const tierInfo = getRiskTier(impact, likelihood);
        const colorCls = count > 0 ? tierInfo.cellClass : tierInfo.zoneClass;

        if (interactive && count > 0) {
          return `
            <td class="heatmap-cell h-16 sm:h-20 rounded-lg transition-transform duration-150">
              <button type="button" data-impact="${escapeHTML(impact)}" data-likelihood="${escapeHTML(likelihood)}" data-count="${count}"
                aria-label="${escapeHTML(`${impact} Impact, ${likelihood} Likelihood (${tierInfo.label} Risk): ${count} gap${count === 1 ? '' : 's'}`)}"
                class="heatmap-cell-btn w-full h-full flex flex-col items-center justify-center font-bold rounded-lg cursor-pointer ${colorCls}">
                <span class="text-lg leading-none">${count}</span>
                <span class="text-[10px] font-medium opacity-90 mt-1">${escapeHTML(tierInfo.label)}</span>
              </button>
            </td>`;
        }

        return `
          <td class="h-16 sm:h-20 rounded-lg">
            <div class="w-full h-full flex flex-col items-center justify-center rounded-lg ${colorCls}">
              <span class="text-base font-bold leading-none">${count > 0 ? count : '–'}</span>
              ${count > 0 ? `<span class="text-[10px] font-medium opacity-90 mt-1">${escapeHTML(tierInfo.label)}</span>` : ''}
            </div>
          </td>`;
      }).join('');

      return `
        <tr>
          ${yAxisCell}
          <th scope="row" class="p-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 text-right w-24">${escapeHTML(impact)}</th>
          ${cells}
        </tr>`;
    }).join('');

    return `
      <table class="risk-grid border-separate table-fixed">
        <thead>
          <tr>
            <th scope="col" class="w-8"></th>
            <th scope="col" class="w-24"></th>
            <th scope="colgroup" colspan="${LIKELIHOOD_LEVELS.length}" class="pb-1 text-center text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Likelihood</th>
          </tr>
          <tr>
            <th scope="col" class="w-8"></th>
            <th scope="col" class="w-24"></th>
            ${headerCells}
          </tr>
        </thead>
        <tbody>
          ${bodyRows}
        </tbody>
      </table>`;
  }

  function renderHeatMap() {
    const bannerEl = document.getElementById('heatmap-unrated-banner');
    const legendEl = document.getElementById('heatmap-legend');
    const container = document.getElementById('heatmap-container');
    if (!container) return;

    const unratedGaps = getUnratedGaps(allQuestionsCache, allAnswersCache);
    if (bannerEl) {
      if (unratedGaps.length > 0) {
        bannerEl.className = 'mb-5 p-4 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3';
        bannerEl.innerHTML = `
          <p class="text-sm text-amber-900 dark:text-amber-100">
            <strong>${unratedGaps.length}</strong> identified gap${unratedGaps.length === 1 ? ' is' : 's are'} missing an Impact or Likelihood rating and cannot be plotted on the matrix yet.
          </p>
          <button type="button" id="unrated-gaps-filter-btn"
            class="shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white cursor-pointer">
            Filter Questionnaire to Gaps →
          </button>`;
      } else {
        bannerEl.className = 'hidden mb-6';
        bannerEl.innerHTML = '';
      }
    }

    if (legendEl) legendEl.innerHTML = buildHeatMapLegendHTML();
    container.innerHTML = buildHeatMapHTML(allQuestionsCache, allAnswersCache, { interactive: true });
  }

  function handleUnratedBannerClick(event) {
    if (!event.target.closest('#unrated-gaps-filter-btn')) return;
    const unrated = getUnratedGaps(allQuestionsCache, allAnswersCache);
    const firstId = unrated[0]?.questionId || null;
    jumpToQuestionnaireControl(firstId, { isGap: 'yes' });
  }

  function handleHeatmapClick(event) {
    const btn = event.target.closest('.heatmap-cell-btn');
    if (!btn) return;
    const impact = btn.dataset.impact;
    const likelihood = btn.dataset.likelihood;

    const matchingGaps = allAnswersCache.filter(
      a => a.isGap && a.impact === impact && a.likelihood === likelihood && questionMap.has(a.questionId)
    );
    if (matchingGaps.length === 0) return;

    sortItems(matchingGaps, { by: 'order', direction: 'asc' }, questionOrderMap);

    const tierInfo = getRiskTier(impact, likelihood);
    const titleEl = document.getElementById('modal-title');
    const contentEl = document.getElementById('modal-content');
    const dialog = document.getElementById('heatmap-modal');
    if (!titleEl || !contentEl || !dialog) return;

    titleEl.textContent = `${impact} Impact / ${likelihood} Likelihood — ${tierInfo.label} Risk (${matchingGaps.length})`;
    contentEl.innerHTML = matchingGaps.map(gap => {
      const q = questionMap.get(gap.questionId);
      if (!q) return '';
      return `
        <button type="button" class="w-full text-left p-3.5 hover:bg-slate-100 dark:hover:bg-slate-700/70 rounded-lg cursor-pointer modal-gap-item border-b border-slate-200 dark:border-slate-700/60 last:border-b-0 transition-colors"
          data-question-id="${escapeHTML(q.id)}">
          <p class="font-semibold text-rose-900 dark:text-rose-100">${escapeHTML(q.id)}: ${escapeHTML(q.title)}</p>
          <p class="text-sm text-slate-600 dark:text-slate-300 mt-1">${escapeHTML(q.gap_description)}</p>
        </button>`;
    }).join('');

    dialog.showModal();
  }

  // --- SORTING ---
  function sortItems(items, sortConfig, orderMap) {
    const { by, direction } = sortConfig;
    items.sort((a, b) => {
      if (by === 'risk') {
        const scoreA = getRiskScore(a.impact, a.likelihood);
        const scoreB = getRiskScore(b.impact, b.likelihood);
        if (scoreA !== scoreB) return direction === 'asc' ? scoreA - scoreB : scoreB - scoreA;

        const impA = IMPACT_WEIGHTS[a.impact] || 0;
        const impB = IMPACT_WEIGHTS[b.impact] || 0;
        if (impA !== impB) return impB - impA;

        const likA = LIKELIHOOD_WEIGHTS[a.likelihood] || 0;
        const likB = LIKELIHOOD_WEIGHTS[b.likelihood] || 0;
        if (likA !== likB) return likB - likA;

        return (orderMap.get(a.questionId) ?? Infinity) - (orderMap.get(b.questionId) ?? Infinity);
      }

      let valA;
      let valB;
      switch (by) {
        case 'maturity':
          valA = a.maturityScore ?? -1;
          valB = b.maturityScore ?? -1;
          break;
        case 'impact':
          valA = IMPACT_WEIGHTS[a.impact] || 0;
          valB = IMPACT_WEIGHTS[b.impact] || 0;
          break;
        case 'likelihood':
          valA = LIKELIHOOD_WEIGHTS[a.likelihood] || 0;
          valB = LIKELIHOOD_WEIGHTS[b.likelihood] || 0;
          break;
        case 'order':
        default:
          valA = orderMap.get(a.questionId) ?? Infinity;
          valB = orderMap.get(b.questionId) ?? Infinity;
          break;
      }

      if (valA < valB) return direction === 'asc' ? -1 : 1;
      if (valA > valB) return direction === 'asc' ? 1 : -1;
      return (orderMap.get(a.questionId) ?? Infinity) - (orderMap.get(b.questionId) ?? Infinity);
    });
  }

  // --- GAPS REPORT ---
  function renderGapsReport() {
    const container = document.getElementById('gaps-report-container');
    if (!container) return;

    const filters = viewSettings.gapsReport.filters;
    let gapAnswers = allAnswersCache.filter(a => a.isGap && questionMap.has(a.questionId));

    if (filters.family !== 'all') {
      gapAnswers = gapAnswers.filter(a => questionMap.get(a.questionId)?.family === filters.family);
    }
    if (filters.impact !== 'all') {
      gapAnswers = gapAnswers.filter(a => (a.impact || 'Not Set') === filters.impact);
    }
    if (filters.likelihood !== 'all') {
      gapAnswers = gapAnswers.filter(a => (a.likelihood || 'Not Set') === filters.likelihood);
    }

    sortItems(gapAnswers, viewSettings.gapsReport.sort, questionOrderMap);

    if (gapAnswers.length === 0) {
      container.innerHTML = '<div class="glass-panel p-8 rounded-xl text-center text-slate-600 dark:text-slate-300 italic">No identified gaps match the current filters.</div>';
      return;
    }

    container.innerHTML = gapAnswers.map(answer => {
      const q = questionMap.get(answer.questionId);
      if (!q) return '';

      const impact = answer.impact || 'Not Set';
      const likelihood = answer.likelihood || 'Not Set';
      const riskTier = getRiskTier(impact, likelihood);
      const maturityInfo = answer.maturityScore !== undefined ? MATURITY_BY_SCORE.get(answer.maturityScore) : null;
      const maturityBadge = maturityInfo
        ? `<span class="px-2.5 py-1 rounded-full text-xs font-bold ${maturityInfo.badgeClass}">${escapeHTML(maturityInfo.shortLabel)}</span>`
        : '<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-600 text-white">Not Scored</span>';

      const currentState = answer.implementationDescription && answer.implementationDescription.trim()
        ? answer.implementationDescription
        : 'No current observations recorded.';
      const remediation = answer.remediation && answer.remediation.trim()
        ? answer.remediation
        : 'No remediation plan documented.';

      return `
        <article class="glass-panel border-l-4 border-l-rose-600 dark:border-l-rose-500 p-6 rounded-r-xl shadow-md">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p class="text-xs font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300">${escapeHTML(q.family)} / ${escapeHTML(q.id)}</p>
              <h3 class="text-xl font-bold text-slate-900 dark:text-white mt-1">${escapeHTML(q.title)}</h3>
            </div>
            <button type="button" data-question-id="${escapeHTML(q.id)}"
              class="edit-in-questionnaire-btn shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-900 dark:bg-rose-700 dark:hover:bg-rose-600 text-white cursor-pointer">
              Edit in Questionnaire →
            </button>
          </div>

          <div class="mt-4 flex flex-wrap items-center gap-3 text-xs">
            <span class="px-2.5 py-1 rounded-full font-bold ${riskTier.pillClass}">${escapeHTML(riskTier.label)} Risk${riskTier.score > 0 ? ` (${riskTier.score})` : ''}</span>
            <div><span class="font-semibold text-slate-600 dark:text-slate-400">Impact:</span> <span class="px-2.5 py-1 rounded-full font-bold ${IMPACT_PILL_CLASSES[impact] || IMPACT_PILL_CLASSES['Not Set']}">${escapeHTML(impact)}</span></div>
            <div><span class="font-semibold text-slate-600 dark:text-slate-400">Likelihood:</span> <span class="px-2.5 py-1 rounded-full font-bold ${LIKELIHOOD_PILL_CLASSES[likelihood] || LIKELIHOOD_PILL_CLASSES['Not Set']}">${escapeHTML(likelihood)}</span></div>
            <div><span class="font-semibold text-slate-600 dark:text-slate-400">Maturity:</span> ${maturityBadge}</div>
          </div>

          <div class="mt-4 space-y-3 text-sm">
            <div>
              <p class="font-semibold text-slate-700 dark:text-slate-300">Current State / Observations</p>
              <p class="mt-1 text-slate-700 dark:text-slate-200 whitespace-pre-wrap">${escapeHTML(currentState)}</p>
            </div>
            <div class="pt-3 border-t border-slate-200 dark:border-slate-700">
              <p class="font-semibold text-slate-700 dark:text-slate-300">Risk Context</p>
              <p class="mt-1 text-slate-700 dark:text-slate-200">${escapeHTML(q.gap_description)}</p>
            </div>
            <div class="pt-3 border-t border-slate-200 dark:border-slate-700">
              <p class="font-semibold text-rose-700 dark:text-rose-400">Recommended Remediation (POA&amp;M)</p>
              <p class="mt-1 text-slate-700 dark:text-slate-200 whitespace-pre-wrap">${escapeHTML(remediation)}</p>
            </div>
          </div>
        </article>`;
    }).join('');
  }

  // --- FULL REPORT (No Duplicate DOM IDs, Escaped Output) ---
  function renderFullReport() {
    const container = document.getElementById('full-report-panel');
    if (!container) return;

    const stats = computeSummaryStats(allQuestionsCache, allAnswersCache);
    const assessmentName = metadataCache.get('assessmentName') || 'Untitled Assessment';
    const assessedBy = metadataCache.get('assessedBy') || 'N/A';
    const assessmentDate = metadataCache.get('assessmentDate') || 'N/A';

    const gapAnswers = allAnswersCache.filter(a => a.isGap && questionMap.has(a.questionId));
    sortItems(gapAnswers, viewSettings.fullReport.gapsSort, questionOrderMap);

    const implementedAnswers = allAnswersCache.filter(
      a => a.maturityScore !== undefined && a.maturityScore !== 0 && !a.isGap && questionMap.has(a.questionId)
    );
    sortItems(implementedAnswers, viewSettings.fullReport.implementedSort, questionOrderMap);

    const naAnswers = allAnswersCache.filter(a => a.maturityScore === 0 && questionMap.has(a.questionId));
    sortItems(naAnswers, { by: 'order', direction: 'asc' }, questionOrderMap);

    const unratedGaps = getUnratedGaps(allQuestionsCache, allAnswersCache);

    const maturityOverviewHTML = buildMaturityChartHTML(allQuestionsCache, allAnswersCache, { interactive: false });
    const maturityLegendHTML = buildMaturityLegendHTML();
    const heatmapOverviewHTML = buildHeatMapHTML(allQuestionsCache, allAnswersCache, { interactive: false });
    const heatmapLegendHTML = buildHeatMapLegendHTML();

    const gapsSectionHTML = gapAnswers.length > 0 ? `
      <div class="print-break-before mt-10">
        <h2 class="text-2xl sm:text-3xl font-bold mb-6">Identified Gaps Details (${gapAnswers.length})</h2>
        ${gapAnswers.map(answer => {
          const q = questionMap.get(answer.questionId);
          const impact = answer.impact || 'Not Set';
          const likelihood = answer.likelihood || 'Not Set';
          const riskTier = getRiskTier(impact, likelihood);
          const maturityLabel = answer.maturityScore !== undefined ? (MATURITY_BY_SCORE.get(answer.maturityScore)?.shortLabel || 'Not Set') : 'Not Scored';
          const observations = answer.implementationDescription && answer.implementationDescription.trim()
            ? answer.implementationDescription
            : 'No current observations recorded.';
          const remediation = answer.remediation && answer.remediation.trim()
            ? answer.remediation
            : 'No remediation plan documented.';

          return `
            <div class="print-no-break mb-5 border border-slate-300 dark:border-slate-600 rounded-lg p-5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="font-bold text-base text-rose-700 dark:text-rose-300">${escapeHTML(q.family)} / ${escapeHTML(q.id)} — ${escapeHTML(q.title)}</p>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${riskTier.pillClass}">${escapeHTML(riskTier.label)} Risk${riskTier.score > 0 ? ` (${riskTier.score})` : ''}</span>
              </div>
              <div class="mt-3 flex flex-wrap gap-4 text-xs">
                <span><strong>Impact:</strong> ${escapeHTML(impact)}</span>
                <span><strong>Likelihood:</strong> ${escapeHTML(likelihood)}</span>
                <span><strong>Maturity:</strong> ${escapeHTML(maturityLabel)}</span>
              </div>
              <div class="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 text-sm space-y-2">
                <div>
                  <p class="font-semibold">Current State / Observations:</p>
                  <p class="whitespace-pre-wrap">${escapeHTML(observations)}</p>
                </div>
                <div>
                  <p class="font-semibold">Risk Context:</p>
                  <p>${escapeHTML(q.gap_description)}</p>
                </div>
                <div>
                  <p class="font-semibold">Recommended Remediation (POA&amp;M):</p>
                  <p class="whitespace-pre-wrap">${escapeHTML(remediation)}</p>
                </div>
              </div>
            </div>`;
        }).join('')}
      </div>` : '';

    const implementedSectionHTML = implementedAnswers.length > 0 ? `
      <div class="print-break-before mt-10">
        <h2 class="text-2xl sm:text-3xl font-bold mb-6">Implemented Controls Details (${implementedAnswers.length})</h2>
        ${implementedAnswers.map(answer => {
          const q = questionMap.get(answer.questionId);
          const maturityLabel = MATURITY_BY_SCORE.get(answer.maturityScore)?.shortLabel || 'Not Set';
          const implDesc = answer.implementationDescription && answer.implementationDescription.trim()
            ? answer.implementationDescription
            : 'No description provided.';

          return `
            <div class="print-no-break mb-5 border border-slate-300 dark:border-slate-600 rounded-lg p-5">
              <p class="font-bold text-base text-slate-900 dark:text-slate-100">${escapeHTML(q.family)} / ${escapeHTML(q.id)} — ${escapeHTML(q.title)}</p>
              <p class="mt-1.5 text-sm text-slate-700 dark:text-slate-300">${escapeHTML(q.assessment_question)}</p>
              <div class="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 text-sm space-y-2">
                <p><strong>Maturity Score:</strong> ${escapeHTML(maturityLabel)}</p>
                <div>
                  <p class="font-semibold">Implementation Description:</p>
                  <p class="whitespace-pre-wrap">${escapeHTML(implDesc)}</p>
                </div>
              </div>
            </div>`;
        }).join('')}
      </div>` : '';

    const naSectionHTML = naAnswers.length > 0 ? `
      <div class="print-break-before mt-10">
        <h2 class="text-2xl sm:text-3xl font-bold mb-6">Not Applicable Controls (${naAnswers.length})</h2>
        ${naAnswers.map(answer => {
          const q = questionMap.get(answer.questionId);
          const rationale = answer.implementationDescription && answer.implementationDescription.trim()
            ? answer.implementationDescription
            : 'Marked as Not Applicable (out of scope).';
          return `
            <div class="print-no-break mb-4 border border-slate-300 dark:border-slate-600 rounded-lg p-4 text-sm">
              <p class="font-bold text-slate-900 dark:text-slate-100">${escapeHTML(q.family)} / ${escapeHTML(q.id)} — ${escapeHTML(q.title)}</p>
              <p class="mt-1.5 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">${escapeHTML(rationale)}</p>
            </div>`;
        }).join('')}
      </div>` : '';

    container.innerHTML = `
      <div class="glass-panel p-6 sm:p-8 rounded-xl print-force-light">
        <div class="flex flex-wrap items-center justify-between gap-4 mb-6 no-print">
          <span class="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">Print-ready assessment summary</span>
          <button type="button" id="print-report-btn"
            class="action">
            Print This Report
          </button>
        </div>

        <div class="print-no-break">
          <p class="text-center text-xs font-bold uppercase tracking-widest text-rose-800 dark:text-rose-300 mb-2">${escapeHTML(activeFrameworkMeta.name)}</p>
          <h1 class="text-3xl sm:text-4xl font-bold text-center mb-2">GRC Assessment Report</h1>
          <h2 class="text-xl sm:text-2xl text-center text-slate-600 dark:text-slate-300 mb-8">${escapeHTML(assessmentName)}</h2>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8 text-sm border border-slate-200 dark:border-slate-700 rounded-lg p-4">
            <div><strong>Framework:</strong> ${escapeHTML(activeFrameworkMeta.name)}</div>
            <div><strong>Assessed By:</strong> ${escapeHTML(assessedBy)}</div>
            <div><strong>Assessment Date:</strong> ${escapeHTML(assessmentDate)}</div>
          </div>

          <div class="report-metrics grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
            <div class="border border-slate-300 dark:border-slate-600 p-4 rounded-lg text-center">
              <p class="font-sans text-xs uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">Assessed</p>
              <p class="text-2xl font-serif font-bold mt-1">${stats.assessed} / ${stats.total}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">${stats.remaining} Remaining</p>
            </div>
            <div class="border border-slate-300 dark:border-slate-600 p-4 rounded-lg text-center">
              <p class="font-sans text-xs uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">Implemented</p>
              <p class="text-2xl font-serif font-bold text-emerald-700 dark:text-emerald-400 mt-1">${stats.implemented}</p>
            </div>
            <div class="border border-slate-300 dark:border-slate-600 p-4 rounded-lg text-center">
              <p class="font-sans text-xs uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">Identified Gaps</p>
              <p class="text-2xl font-serif font-bold text-rose-700 dark:text-rose-400 mt-1">${stats.gaps}</p>
            </div>
            <div class="border border-slate-300 dark:border-slate-600 p-4 rounded-lg text-center">
              <p class="font-sans text-xs uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">Not Applicable</p>
              <p class="text-2xl font-serif font-bold text-slate-600 dark:text-slate-300 mt-1">${stats.na}</p>
            </div>
          </div>
        </div>

        <div class="report-summary">
          <h2 class="text-2xl sm:text-3xl font-bold mb-4">Executive Summary</h2>
          <h3 class="text-xl font-semibold mb-3">Control Maturity Overview</h3>
          <div class="flex flex-wrap gap-3 mb-4">${maturityLegendHTML}</div>
          <div class="space-y-4 mb-10">${maturityOverviewHTML}</div>

          <div class="print-no-break">
            <h3 class="text-xl font-semibold mb-3">Risk Heat Map</h3>
            <div class="mb-3">${heatmapLegendHTML}</div>
            ${unratedGaps.length > 0 ? `<p class="mb-3 text-sm text-amber-800 dark:text-amber-300">Note: ${unratedGaps.length} identified gap${unratedGaps.length === 1 ? ' is' : 's are'} missing Impact or Likelihood ratings and ${unratedGaps.length === 1 ? 'is' : 'are'} not plotted below.</p>` : ''}
            <div class="overflow-x-auto">${heatmapOverviewHTML}</div>
          </div>
        </div>

        ${gapsSectionHTML}
        ${implementedSectionHTML}
        ${naSectionHTML}
      </div>`;
  }

  // --- DATA MANAGEMENT: EXPORT, IMPORT, CLEAR, SAMPLE ---
  async function exportAssessment() {
    try {
      await flushPendingWrites();
      const [metadata, answers, questions] = await Promise.all([
        dbGetAll('metadata'),
        dbGetAll('answers'),
        dbGetAll('questions')
      ]);

      const metadataObj = metadata.reduce((obj, item) => {
        obj[item.key] = item.value;
        return obj;
      }, {});

      const exportData = {
        metadata: metadataObj,
        answers,
        questions,
        frameworkId: metadataObj.frameworkId || activeFrameworkId
      };

      const rawName = metadataObj.assessmentName || 'grc-assessment';
      const safeFileBase = String(rawName).trim().replace(/[^a-zA-Z0-9_-]+/g, '_') || 'grc-assessment';
      const fileName = `${safeFileBase}_${new Date().toISOString().split('T')[0]}.json`;

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Assessment exported', 'success');
    } catch (error) {
      console.error('Failed to export assessment:', error);
      showToast('Failed to export assessment file.', 'error');
    }
  }

  async function importAssessment(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      await flushPendingWrites();
      const text = await file.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error('Selected file is not valid JSON.');
      }

      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('Invalid assessment file structure.');
      }
      if (!Array.isArray(data.questions) || !Array.isArray(data.answers) || !data.metadata || typeof data.metadata !== 'object' || Array.isArray(data.metadata)) {
        throw new Error('Assessment JSON must include questions array, answers array, and metadata object.');
      }

      const targetFrameworkId = inferFrameworkId(data);
      const frameworkData = await loadFrameworkScript(targetFrameworkId);
      const canonicalIds = new Set(frameworkData.questions.map(q => q.id));

      // Normalize imported question IDs and decide whether canonical framework questions cover them
      const normalizedImportedQuestions = data.questions
        .filter(q => q && typeof q.id === 'string')
        .map(q => ({
          ...q,
          id: normalizeQuestionId(q.id, targetFrameworkId)
        }));

      const allMatchCanonical = normalizedImportedQuestions.length > 0 &&
        normalizedImportedQuestions.every(q => canonicalIds.has(q.id));

      const finalQuestions = allMatchCanonical
        ? frameworkData.questions
        : normalizedImportedQuestions.map((q, idx) => ({
            id: q.id,
            order: typeof q.order === 'number' ? q.order : idx + 1,
            family: typeof q.family === 'string' ? q.family : 'General',
            title: typeof q.title === 'string' ? q.title : q.id,
            assessment_question: typeof q.assessment_question === 'string' ? q.assessment_question : '',
            gap_description: typeof q.gap_description === 'string' ? q.gap_description : ''
          }));

      const validQuestionIds = new Set(finalQuestions.map(q => q.id));
      const sanitizedAnswers = [];
      for (const rawAns of data.answers) {
        if (!rawAns || typeof rawAns.questionId !== 'string') continue;
        const qId = normalizeQuestionId(rawAns.questionId, targetFrameworkId);
        if (!validQuestionIds.has(qId)) continue;

        const score = typeof rawAns.maturityScore === 'number' && MATURITY_BY_SCORE.has(rawAns.maturityScore)
          ? rawAns.maturityScore
          : undefined;
        const isGap = score === 0 ? false : Boolean(rawAns.isGap);

        const ans = { questionId: qId };
        if (score !== undefined) ans.maturityScore = score;
        if (isGap) ans.isGap = true;
        if (typeof rawAns.implementationDescription === 'string' && rawAns.implementationDescription) {
          ans.implementationDescription = rawAns.implementationDescription;
        }
        if (typeof rawAns.remediation === 'string' && rawAns.remediation) {
          ans.remediation = rawAns.remediation;
        }
        if (typeof rawAns.impact === 'string' && IMPACT_WEIGHTS[rawAns.impact]) {
          ans.impact = rawAns.impact;
        }
        if (typeof rawAns.likelihood === 'string' && LIKELIHOOD_WEIGHTS[rawAns.likelihood]) {
          ans.likelihood = rawAns.likelihood;
        }
        if (!isAnswerEmpty(ans)) sanitizedAnswers.push(ans);
      }

      const allowedMetadataKeys = ['assessmentName', 'assessedBy', 'assessmentDate'];
      const metadataEntries = [{ key: 'frameworkId', value: targetFrameworkId }];
      for (const key of allowedMetadataKeys) {
        if (typeof data.metadata[key] === 'string') {
          metadataEntries.push({ key, value: data.metadata[key] });
        }
      }

      storageSet('selectedFramework', targetFrameworkId);
      activeFrameworkId = targetFrameworkId;
      activeFrameworkMeta = { ...FRAMEWORK_DEFINITIONS[targetFrameworkId], ...frameworkData };

      await dbReplaceAll({
        questions: finalQuestions,
        answers: sanitizedAnswers,
        metadataEntries
      });

      resetQuestionnaireFilters();
      resetGapsFilters();
      await refreshFromDB();
      showToast(`Imported ${sanitizedAnswers.length} control record(s) into ${activeFrameworkMeta.shortName}`, 'success', 3200);
    } catch (error) {
      console.error('Failed to import assessment:', error);
      showToast(error.message || 'Invalid assessment file.', 'error', 4000);
    } finally {
      event.target.value = '';
    }
  }

  async function clearAssessment() {
    await flushPendingWrites();
    await dbClearAssessment(activeFrameworkId);
    resetQuestionnaireFilters();
    resetGapsFilters();
    await refreshFromDB();
    showToast('Assessment cleared', 'success');
  }

  // --- SAMPLE PUBLIC-SECTOR ASSESSMENT (18 NIST CSF 2.0 CONTROLS) ---
  async function loadSampleAssessment() {
    try {
      await flushPendingWrites();
      const targetId = 'nist_csf_2';
      const fwData = await loadFrameworkScript(targetId);

      storageSet('selectedFramework', targetId);
      activeFrameworkId = targetId;
      activeFrameworkMeta = { ...FRAMEWORK_DEFINITIONS[targetId], ...fwData };

      const sampleAnswers = [
        // Implemented (Maturity 2-5, not flagged as gap) — 9 controls
        {
          questionId: 'GV.OC-01',
          maturityScore: 4,
          isGap: false,
          implementationDescription: 'Cybersecurity charter aligns directly to the agency strategic plan and statutory public-service obligations; reviewed annually by the CIO and Executive Steering Committee.'
        },
        {
          questionId: 'GV.OC-03',
          maturityScore: 4,
          isGap: false,
          implementationDescription: 'Legal and Compliance maintain a regulatory register tracking CJIS, HIPAA, state breach notification statutes, and public records retention mandates.'
        },
        {
          questionId: 'GV.PO-01',
          maturityScore: 3,
          isGap: false,
          implementationDescription: 'Enterprise Information Security Policy Suite v4.2 published on the agency intranet with mandatory annual employee acknowledgment.'
        },
        {
          questionId: 'ID.AM-01',
          maturityScore: 3,
          isGap: false,
          implementationDescription: 'MDM and CMDB track 98% of agency laptops, servers, and network appliances; automated discovery runs daily on core VLANs.'
        },
        {
          questionId: 'PR.AA-03',
          maturityScore: 5,
          isGap: false,
          implementationDescription: 'Phishing-resistant FIDO2 MFA enforced across SSO, VPN, and administrative consoles for 100% of workforce and contractor accounts.'
        },
        {
          questionId: 'PR.DS-02',
          maturityScore: 4,
          isGap: false,
          implementationDescription: 'TLS 1.3 enforced on all public portals and internal APIs; IPSec site-to-site tunnels connect regional field offices.'
        },
        {
          questionId: 'PR.PS-02',
          maturityScore: 3,
          isGap: false,
          implementationDescription: 'Monthly OS and third-party patch windows achieve 95% compliance within 14 days; critical CVEs follow an expedited 72-hour SLA.'
        },
        {
          questionId: 'DE.CM-01',
          maturityScore: 2,
          isGap: false,
          implementationDescription: 'Perimeter firewall telemetry and DNS sinkhole logs are monitored during business hours; automated alerting rules cover known C2 indicators.'
        },
        {
          questionId: 'RS.MA-01',
          maturityScore: 3,
          isGap: false,
          implementationDescription: 'Agency Incident Response Plan tested twice yearly with tabletop exercises involving Communications, Legal, and State SOC liaisons.'
        },

        // Not Applicable (0) — 2 controls
        {
          questionId: 'PR.AA-06',
          maturityScore: 0,
          isGap: false,
          implementationDescription: 'Not Applicable: Agency workloads are hosted exclusively in FedRAMP High GovCloud regions; physical facility access controls are inherited from the cloud provider.'
        },
        {
          questionId: 'PR.IR-02',
          maturityScore: 0,
          isGap: false,
          implementationDescription: 'Not Applicable: No agency-operated data centers remain on premises; environmental protections (HVAC, fire suppression, power) are fully inherited.'
        },

        // Identified Gaps (Low, Moderate, High, Critical) — 7 controls
        {
          questionId: 'GV.SC-05',
          maturityScore: 1,
          isGap: true,
          impact: 'Critical',
          likelihood: 'Likely',
          implementationDescription: 'Procurement templates include general confidentiality terms, but legacy SaaS renewals lack 24-hour incident notification and right-to-audit clauses.',
          remediation: '1. Adopt standard State C-SCRM contract addendum with Procurement by Q2.\n2. Remediate top 10 Tier-1 vendor agreements during upcoming renewal cycle.\nOwner: Procurement & GRC Lead.'
        },
        {
          questionId: 'ID.RA-01',
          maturityScore: 2,
          isGap: true,
          impact: 'Critical',
          likelihood: 'Possible',
          implementationDescription: 'Authenticated vulnerability scanning covers datacenter VMs weekly, but remote field-office laptops on split-tunnel VPN are only scanned sporadically.',
          remediation: 'Deploy agent-based continuous vulnerability assessment across all field-office endpoints and integrate findings into ticketing workflows within 60 days.'
        },
        {
          questionId: 'PR.AA-05',
          maturityScore: 2,
          isGap: true,
          impact: 'Major',
          likelihood: 'Likely',
          implementationDescription: 'Quarterly privileged access reviews are tracked via spreadsheets; 14 legacy service accounts lack documented business owners.',
          remediation: 'Onboard all privileged and service accounts into PAM vault with automated 90-day recertification and rotation.'
        },
        {
          questionId: 'PR.DS-11',
          maturityScore: 2,
          isGap: true,
          impact: 'Major',
          likelihood: 'Possible',
          implementationDescription: 'Core relational databases replicate to immutable object storage, while regional grant-tracking file shares rely on standard snapshots.',
          remediation: 'Migrate grant file shares to immutable, cross-region backup policy and test isolated restore procedures.'
        },
        {
          questionId: 'DE.AE-03',
          maturityScore: 1,
          isGap: true,
          impact: 'Moderate',
          likelihood: 'Likely',
          implementationDescription: 'EDR alerts, identity sign-in anomalies, and cloud audit trails are reviewed in separate consoles without automated correlation.',
          remediation: 'Ingest Entra ID, EDR, and cloud audit logs into centralized SIEM and enable cross-source correlation rules.'
        },
        {
          questionId: 'RC.RP-03',
          maturityScore: 2,
          isGap: true,
          impact: 'Moderate',
          likelihood: 'Possible',
          implementationDescription: 'Database snapshot checksums are verified quarterly, but infrastructure-as-code and firewall configuration backups are not test-restored.',
          remediation: 'Add automated monthly integrity verification and sandbox restore drills for network and IaC configuration backups.'
        },
        {
          questionId: 'GV.RM-07',
          maturityScore: 1,
          isGap: true,
          impact: 'Minor',
          likelihood: 'Unlikely',
          implementationDescription: 'Risk register captures threats and vulnerabilities but does not systematically document positive modernization opportunities.',
          remediation: 'Add an "Opportunity / Modernization Benefit" section to the quarterly ERM review template.'
        }
      ];

      const metadataEntries = [
        { key: 'frameworkId', value: targetId },
        { key: 'assessmentName', value: 'State Agency FY26 Cybersecurity Posture Review (Sample)' },
        { key: 'assessedBy', value: 'Briar Schreiber, CISSP' },
        { key: 'assessmentDate', value: '2026-12-01' }
      ];

      await dbReplaceAll({
        questions: fwData.questions,
        answers: sampleAnswers,
        metadataEntries
      });

      resetQuestionnaireFilters();
      resetGapsFilters();
      await refreshFromDB();
      showToast('Loaded 18-control NIST CSF 2.0 sample assessment', 'success', 3200);
    } catch (error) {
      console.error('Failed to load sample assessment:', error);
      showToast('Could not load sample assessment.', 'error');
    }
  }
})();
