(() => {
  const DATA = window.BIWA_DATA;
  const SVC = window.BIWA_SERVICES;
  const STORAGE_KEY = 'biwacademy_state_v2';
  const CONFIG_KEY = 'biwacademy_cloud_config_v2';

  // Konfigurasi Cloud & AI lokal perangkat
  function loadConfig() {
    try {
      return JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
    } catch { return {}; }
  }
  function saveConfig(cfg) {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  }

  function createDefaultState() {
    return {
      profile: {
        displayName: 'biwaa',
        avatarUrl: '',
        dailyGoalMinutes: 45,
        targetToefl: 600,
        notifications: true,
        customMemeUrls: []
      },
      classes: JSON.parse(JSON.stringify(DATA.DEFAULT_CLASSES)),
      quizHistory: [],
      favoriteQuestions: [],
      mandarin: {
        xp: 0,
        completedTopics: [],
        srs: {}, // { vocabId: { level: 0..5, nextReview: timestamp } }
        favoriteVocab: [],
        mistakes: []
      },
      toefl: {
        history: [],
        mistakes: [],
        favorites: [],
        completedLessons: []
      },
      pomodoro: {
        focusMin: 25,
        shortMin: 5,
        longMin: 15,
        mode: 'focus', // focus | short | long | stopwatch
        category: 'My Classes',
        running: false,
        endTimestamp: null,
        remainingSec: 25 * 60,
        stopwatchStartedAt: null,
        stopwatchElapsedSec: 0,
        completedFocusCount: 0,
        sessions: [] // { date, category, minutes }
      },
      notes: JSON.parse(JSON.stringify(DATA.DEFAULT_NOTES)),
      activityLog: {}, // { 'YYYY-MM-DD': minutes }
      quizzesSinceReward: 0,
      favoriteMotivations: [],
      achievements: ['First Step 🍬']
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const def = createDefaultState();
      return {
        ...def,
        ...parsed,
        profile: { ...def.profile, ...(parsed.profile || {}) },
        mandarin: { ...def.mandarin, ...(parsed.mandarin || {}) },
        toefl: { ...def.toefl, ...(parsed.toefl || {}) },
        pomodoro: { ...def.pomodoro, ...(parsed.pomodoro || {}) }
      };
    } catch {
      return createDefaultState();
    }
  }

  let cloudConfig = loadConfig();
  let state = loadState();
  let currentUser = null; // Supabase user atau null (Mode Lokal)
  let syncStatus = 'local'; // local | syncing | synced | error
  let syncTimer = null;
  let deferredInstallPrompt = null;

  // Ephemeral UI State
  let ui = {
    mobileSidebarOpen: false,
    searchQuery: '',
    aiDrawerOpen: false,
    aiMessages: [{ role: 'assistant', content: 'Halo! Aku AI Tutor BIWACADEMY 🎀 Ada materi HACCP, Mandarin, atau TOEFL yang mau dibahas? Aku siap bantu jelaskan atau kasih petunjuk tanpa langsung membocorkan jawaban!' }],
    aiLoading: false,
    quickNotesOpen: false,
    motivationModal: null, // { cardIndex }
    activeQuizSession: null,
    activeMandarinTab: 'curriculum',
    activeMandarinChapter: 'ch1',
    activeToeflTab: 'learning',
    activeToeflSim: null,
    activeQuizEditor: null, // { classId, quizId }
    aiGeneratorPreview: null,
    notesFilter: 'Semua',
    notesSearch: '',
    selectedNoteId: state.notes[0]?.id || null,
    authModalOpen: false
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    render();
  });

  function todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function addStudyMinutes(mins) {
    const k = todayKey();
    state.activityLog[k] = (state.activityLog[k] || 0) + mins;
  }

  function calculateStreak() {
    let streak = 0;
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const key = d.toISOString().slice(0, 10);
      if ((state.activityLog[key] || 0) > 0) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else if (i === 0) {
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function saveState(triggerCloud = true) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (triggerCloud && currentUser && SVC.getSupabase()) {
      syncStatus = 'syncing';
      updateSyncBadge();
      clearTimeout(syncTimer);
      syncTimer = setTimeout(async () => {
        try {
          await SVC.pushWorkspace(currentUser.id, state.profile.displayName, state.profile.avatarUrl, state);
          syncStatus = 'synced';
        } catch (err) {
          console.error(err);
          syncStatus = 'error';
        }
        updateSyncBadge();
      }, 1200);
    }
  }

  function updateSyncBadge() {
    const el = document.getElementById('sync-badge');
    if (!el) return;
    const map = {
      local: '<span class="text-xs px-2.5 py-1 rounded-full bg-pink-100 text-cocoa font-bold">💾 Mode Lokal</span>',
      syncing: '<span class="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold">⏳ Menyimpan Cloud...</span>',
      synced: '<span class="text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">☁️ Tersinkron Cloud</span>',
      error: '<span class="text-xs px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-bold">⚠️ Gagal Sync</span>'
    };
    el.innerHTML = map[syncStatus] || map.local;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function renderCandyLogo(sizeClass = 'text-2xl') {
    const letters = 'BIWACADEMY'.split('');
    const colors = ['#EC4899', '#F472B6', '#A78BFA', '#FB7185', '#F59E0B', '#EC4899', '#8B5CF6', '#F472B6', '#FB7185', '#EC4899'];
    return `<span class="candy-logo ${sizeClass}">${letters
      .map((l, i) => `<span class="candy-letter" style="color:${colors[i]}">${l}</span>`)
      .join('')}</span>`;
  }

  // Router
  function getRoute() {
    const hash = window.location.hash || '#dashboard';
    const clean = hash.replace(/^#/, '');
    const parts = clean.split('/');
    return { page: parts[0] || 'dashboard', param: parts[1] || null };
  }

  function navigate(hash) {
    window.location.hash = hash;
    ui.mobileSidebarOpen = false;
  }

  window.addEventListener('hashchange', render);

  // Global Interval: Pomodoro & Quiz/TOEFL Timers (Akurat berbasis Timestamp!)
  setInterval(() => {
    let needTickUpdate = false;

    // 1. Pomodoro Tick
    const p = state.pomodoro;
    if (p.running) {
      if (p.mode === 'stopwatch' && p.stopwatchStartedAt) {
        p.stopwatchElapsedSec = Math.floor((Date.now() - p.stopwatchStartedAt) / 1000);
      } else if (p.endTimestamp) {
        const rem = Math.ceil((p.endTimestamp - Date.now()) / 1000);
        if (rem <= 0) {
          p.running = false;
          p.endTimestamp = null;
          p.remainingSec = 0;
          SVC.playChime();
          if (p.mode === 'focus') {
            p.completedFocusCount++;
            p.sessions.unshift({ date: new Date().toISOString(), category: p.category, minutes: p.focusMin });
            addStudyMinutes(p.focusMin);
            if (!state.achievements.includes('Pomodoro Hero 🍅')) state.achievements.push('Pomodoro Hero 🍅');
            const nextMode = p.completedFocusCount % 4 === 0 ? 'long' : 'short';
            p.mode = nextMode;
            p.remainingSec = (nextMode === 'long' ? p.longMin : p.shortMin) * 60;
          } else {
            p.mode = 'focus';
            p.remainingSec = p.focusMin * 60;
          }
          saveState();
          if (state.profile.notifications && 'Notification' in window && Notification.permission === 'granted') {
            new Notification('BIWACADEMY Pomodoro', { body: 'Sesi selesai! Waktunya lanjut atau istirahat sebentar 🍬' });
          }
          render();
          return;
        } else {
          p.remainingSec = rem;
        }
      }
      const mini = document.getElementById('mini-pomo-time');
      const mainPomo = document.getElementById('main-pomo-time');
      const displayVal = p.mode === 'stopwatch' ? formatMMSS(p.stopwatchElapsedSec) : formatMMSS(p.remainingSec);
      if (mini) mini.textContent = displayVal;
      if (mainPomo) mainPomo.textContent = displayVal;
    }

    // 2. Quiz Timer Tick
    const q = ui.activeQuizSession;
    if (q && q.mode === 'exam' && !q.finished && q.endTimestamp) {
      const rem = Math.ceil((q.endTimestamp - Date.now()) / 1000);
      q.remainingSec = Math.max(0, rem);
      const qTimerEl = document.getElementById('quiz-timer-display');
      if (qTimerEl) {
        qTimerEl.textContent = formatMMSS(q.remainingSec);
        if (q.remainingSec <= 60) qTimerEl.parentElement.classList.add('animate-pulse', 'bg-rose-100', 'text-rose-700');
      }
      if (q.remainingSec <= 0) {
        submitActiveQuiz(true);
        needTickUpdate = true;
      }
    }

    // 3. TOEFL Simulation Timer Tick
    const sim = ui.activeToeflSim;
    if (sim && !sim.finished && sim.sectionEndTimestamp) {
      const rem = Math.ceil((sim.sectionEndTimestamp - Date.now()) / 1000);
      sim.remainingSec = Math.max(0, rem);
      const simTimerEl = document.getElementById('toefl-sim-timer');
      if (simTimerEl) simTimerEl.textContent = formatMMSS(sim.remainingSec);
      if (sim.remainingSec <= 0) {
        advanceToeflSimulationSection(true);
        needTickUpdate = true;
      }
    }

    if (needTickUpdate) render();
  }, 1000);

  // Helper Cari Kelas & Kuis
  function findQuizById(quizId) {
    for (const cls of state.classes) {
      const q = cls.quizzes.find((item) => item.id === quizId);
      if (q) return { cls, quiz: q };
    }
    return null;
  }

  function getTotalQuizzesCount() {
    return state.classes.reduce((acc, c) => acc + c.quizzes.length, 0);
  }

  function getTotalStudyMinutes() {
    return Object.values(state.activityLog).reduce((a, b) => a + b, 0);
  }

  function getTotalQuestionsAnswered() {
    return state.quizHistory.reduce((a, h) => a + (h.total || 0), 0) +
      state.toefl.history.reduce((a, h) => a + (h.totalQuestions || 0), 0);
  }

  function getClassProgress(cls) {
    if (!cls.quizzes.length) return 0;
    const attempted = new Set(state.quizHistory.filter((h) => h.classId === cls.id).map((h) => h.quizId));
    return Math.round((attempted.size / cls.quizzes.length) * 100);
  }

  function getQuizBestScore(quizId) {
    const scores = state.quizHistory.filter((h) => h.quizId === quizId).map((h) => h.percent);
    return scores.length ? Math.max(...scores) : null;
  }

  // Mulai Kuis
  function startQuiz(quizId, modeOverride = null) {
    const found = findQuizById(quizId);
    if (!found || !found.quiz.questions.length) {
      alert('Kuis belum memiliki pertanyaan.');
      return;
    }
    const mode = modeOverride || found.quiz.mode || 'practice';
    const durSec = (found.quiz.timerMinutes || 15) * 60;
    ui.activeQuizSession = {
      classId: found.cls.id,
      quizId: found.quiz.id,
      title: found.quiz.title,
      mode,
      currentIndex: 0,
      answers: {}, // { qIndex: number | number[] | string }
      finished: false,
      result: null,
      startedAt: Date.now(),
      remainingSec: durSec,
      endTimestamp: mode === 'exam' ? Date.now() + durSec * 1000 : null
    };
    navigate(`#play/${quizId}`);
  }

  function submitActiveQuiz(autoByTimeout = false) {
    const sess = ui.activeQuizSession;
    if (!sess || sess.finished) return;
    const found = findQuizById(sess.quizId);
    if (!found) return;
    const questions = found.quiz.questions;
    let correct = 0;
    const breakdown = questions.map((q, idx) => {
      const userAns = sess.answers[idx];
      let isCorrect = false;
      if (q.type === 'multi') {
        const expected = [...(q.answerIndices || [])].sort().join(',');
        const actual = Array.isArray(userAns) ? [...userAns].sort().join(',') : '';
        isCorrect = expected !== '' && expected === actual;
      } else if (q.type === 'short') {
        const clean = String(userAns || '').trim().toUpperCase();
        const accepted = (q.acceptedAnswers || [q.answerText || '']).map((s) => s.toUpperCase());
        isCorrect = clean !== '' && accepted.includes(clean);
      } else {
        isCorrect = userAns === q.answerIndex;
      }
      if (isCorrect) correct++;
      return { question: q, userAns, isCorrect };
    });

    const percent = Math.round((correct / questions.length) * 100);
    const spentMin = Math.max(1, Math.round((Date.now() - sess.startedAt) / 60000));
    addStudyMinutes(spentMin);

    sess.finished = true;
    sess.result = { correct, total: questions.length, percent, breakdown, autoByTimeout };

    state.quizHistory.unshift({
      id: 'hist-' + Date.now(),
      classId: found.cls.id,
      classTitle: found.cls.title,
      quizId: found.quiz.id,
      quizTitle: found.quiz.title,
      correct,
      total: questions.length,
      percent,
      mode: sess.mode,
      date: new Date().toISOString()
    });

    if (percent >= 80 && !state.achievements.includes('Quiz Star ⭐')) {
      state.achievements.push('Quiz Star ⭐');
    }

    state.quizzesSinceReward = (state.quizzesSinceReward || 0) + 1;
    if (state.quizzesSinceReward >= 3) {
      state.quizzesSinceReward = 0;
      ui.motivationModal = { cardIndex: Math.floor(Math.random() * DATA.MOTIVATION_CARDS.length) };
    }
    saveState();
    render();
  }

  // AI Tutor Actions
  function getCurrentLearningContext() {
    const { page } = getRoute();
    if (page === 'play' && ui.activeQuizSession) {
      const found = findQuizById(ui.activeQuizSession.quizId);
      const q = found?.quiz.questions[ui.activeQuizSession.currentIndex];
      if (q) {
        return `Pengguna sedang mengerjakan kuis "${found.quiz.title}" (${found.cls.title}). Soal saat ini: "${q.question}". Pilihan: ${(q.options || []).join(' | ')}. Jangan langsung membocorkan kunci jawaban kecuali pengguna memintanya setelah mencoba, berikan petunjuk dan konsepnya.`;
      }
    }
    if (page === 'mandarin') return 'Pengguna sedang berada di modul Mandarin Learning (belajar Pinyin, nada 声调, Hanzi, kosakata, dan grammar).';
    if (page === 'toefl') return 'Pengguna sedang belajar persiapan TOEFL ITP (Listening, Structure & Written Expression, Reading) dengan target skor 600.';
    return 'Pengguna sedang belajar di platform BIWACADEMY.';
  }

  async function sendAIMessage(promptText) {
    if (!promptText.trim() || ui.aiLoading) return;
    ui.aiMessages.push({ role: 'user', content: promptText.trim() });
    ui.aiLoading = true;
    render();

    const sys = `Kamu adalah AI Tutor BIWACADEMY yang ramah, suportif, dan jelas dalam Bahasa Indonesia. ${getCurrentLearningContext()} Jika materi berkaitan dengan HACCP/keamanan pangan, berikan contoh nyata di industri pangan bila relevan. Untuk Mandarin, sertakan Hanzi, Pinyin bernada, dan arti.`;

    try {
      const reply = await SVC.callAI(cloudConfig, sys, ui.aiMessages.slice(-8), 0.5);
      ui.aiMessages.push({ role: 'assistant', content: reply });
    } catch (err) {
      ui.aiMessages.push({
        role: 'assistant',
        content: `⚠️ ${err.message}\n\nTips: Buka menu **Settings → Integrasi AI** untuk memasukkan Gemini API Key atau Endpoint Supabase Edge Function Anda.`
      });
    }
    ui.aiLoading = false;
    render();
  }

  // Render Sidebar
  function renderSidebar() {
    const { page } = getRoute();
    const menus = [
      { id: 'dashboard', icon: '🏠', label: 'Dashboard' },
      { id: 'classes', icon: '📚', label: 'My Classes' },
      { id: 'all-quizzes', icon: '📝', label: 'All Quizzes' },
      { id: 'mandarin', icon: '🏮', label: 'Mandarin Learning' },
      { id: 'toefl', icon: '🎓', label: 'TOEFL ITP' },
      { id: 'ai-tutor', icon: '🎀', label: 'AI Tutor' },
      { id: 'ai-quiz', icon: '✨', label: 'Create Quiz with AI' },
      { id: 'pomodoro', icon: '🍅', label: 'Pomodoro' },
      { id: 'notes', icon: '📒', label: 'My Notes' },
      { id: 'stats', icon: '📊', label: 'Progress & Statistics' },
      { id: 'settings', icon: '⚙️', label: 'Settings' }
    ];

    const navHtml = menus
      .map((m) => {
        const active = page === m.id || (m.id === 'classes' && (page === 'class' || page === 'play'));
        return `<button onclick="window.BIWA_APP.go('#${m.id}')" class="w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-left text-sm font-bold transition ${
          active ? 'bg-babyPink text-strawberryDark shadow-sm' : 'text-cocoa/80 hover:bg-pink-50'
        }"><span class="text-base">${m.icon}</span><span>${m.label}</span></button>`;
      })
      .join('');

    return `
      <aside class="fixed inset-y-0 left-0 z-40 w-64 bg-white/95 backdrop-blur border-r border-pink-100 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
        ui.mobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
      }">
        <div class="p-4 overflow-y-auto flex-1">
          <div class="flex items-center justify-between mb-5 px-1">
            <a href="#dashboard" class="flex items-center gap-2">${renderCandyLogo('text-xl')}</a>
            <button onclick="window.BIWA_APP.toggleSidebar(false)" class="lg:hidden text-cocoa/60 hover:text-strawberry text-xl">✕</button>
          </div>
          <nav class="space-y-1">${navHtml}</nav>
        </div>

        <div class="p-3 border-t border-pink-100 bg-blush/60 space-y-2">
          <div class="flex items-center justify-between px-1" id="sync-badge"></div>
          <div class="flex items-center gap-2.5 p-2 rounded-2xl bg-white border border-pink-100">
            <div class="w-9 h-9 rounded-full bg-babyPink flex items-center justify-center overflow-hidden shrink-0">
              ${state.profile.avatarUrl ? `<img src="${escapeHtml(state.profile.avatarUrl)}" class="w-full h-full object-cover"/>` : `<div class="w-7 h-7">${DATA.MASCOT_SVGS.momonga}</div>`}
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-sm font-extrabold truncate">${escapeHtml(state.profile.displayName)}</div>
              <div class="text-[11px] text-cocoa/60 truncate">${currentUser ? escapeHtml(currentUser.email) : 'Mode Lokal (Belum Login)'}</div>
            </div>
            <button onclick="window.BIWA_APP.openAuth()" title="Akun & Cloud" class="text-xs px-2 py-1 rounded-xl bg-babyPink text-strawberryDark font-bold">
              ${currentUser ? 'Akun' : 'Login'}
            </button>
          </div>
        </div>
      </aside>
      ${ui.mobileSidebarOpen ? `<div onclick="window.BIWA_APP.toggleSidebar(false)" class="fixed inset-0 bg-cocoa/30 z-30 lg:hidden"></div>` : ''}
    `;
  }

  // Top Header Bar (Mobile menu + Mini Pomodoro + Quick Notes + Motivation + Install PWA)
  function renderTopBar() {
    const p = state.pomodoro;
    const pTime = p.mode === 'stopwatch' ? formatMMSS(p.stopwatchElapsedSec) : formatMMSS(p.remainingSec);
    return `
      <header class="sticky top-0 z-20 bg-white/80 backdrop-blur border-b border-pink-100 px-4 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-3">
          <button onclick="window.BIWA_APP.toggleSidebar(true)" class="lg:hidden px-3 py-1.5 rounded-xl bg-babyPink text-strawberryDark font-bold">☰</button>
          <span class="hidden sm:inline text-xs font-bold px-3 py-1 rounded-full bg-lavender text-lavenderText">✨ Target TOEFL: ${state.profile.targetToefl} • Streak ${calculateStreak()} hari 🔥</span>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="window.BIWA_APP.go('#pomodoro')" class="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-babyPink/80 hover:bg-babyPink text-strawberryDark text-xs font-extrabold border border-pink-200">
            <span>🍅</span><span id="mini-pomo-time">${pTime}</span>
          </button>
          <button onclick="window.BIWA_APP.toggleQuickNotes()" class="px-3 py-1.5 rounded-full bg-peach/80 hover:bg-peach text-amber-900 text-xs font-extrabold">📒 Quick Note</button>
          <button onclick="window.BIWA_APP.showMotivation()" class="px-3 py-1.5 rounded-full bg-lavender/80 hover:bg-lavender text-lavenderText text-xs font-extrabold">🍬 Motivasi</button>
          ${deferredInstallPrompt ? `<button onclick="window.BIWA_APP.installPWA()" class="px-3 py-1.5 rounded-full bg-strawberry text-white text-xs font-extrabold">📲 Install App</button>` : ''}
        </div>
      </header>
    `;
  }

  // ==================== DASHBOARD ====================
  function renderDashboard() {
    const todayMins = state.activityLog[todayKey()] || 0;
    const goalPct = Math.min(100, Math.round((todayMins / (state.profile.dailyGoalMinutes || 45)) * 100));
    const totalQ = getTotalQuizzesCount();
    const overallProgress = state.classes.length ? Math.round(state.classes.reduce((a, c) => a + getClassProgress(c), 0) / state.classes.length) : 0;
    const latestNote = state.notes[0];
    const recentQuiz = state.quizHistory[0];
    const latestToefl = state.toefl.history[0];

    // Kalender belajar 14 hari terakhir
    const calDays = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = d.toISOString().slice(0, 10);
      const mins = state.activityLog[k] || 0;
      calDays.push({ label: d.getDate(), mins, key: k });
    }

    return `
      <div class="space-y-6">
        <!-- Greeting + Maskot -->
        <div class="candy-card p-6 bg-gradient-to-r from-white via-blush to-lavender/40 flex flex-col md:flex-row items-center justify-between gap-4">
          <div class="flex items-center gap-4">
            <div class="w-16 h-16 shrink-0 float-buddy">${DATA.MASCOT_SVGS.momonga}</div>
            <div>
              <h1 class="text-2xl sm:text-3xl font-candy font-bold text-cocoa">Halo, ${escapeHtml(state.profile.displayName)}! 🍭</h1>
              <p class="text-sm text-cocoa/75 mt-1">Selamat datang di personal study room kamu. "It'll work out somehow — ei ei oh!"</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button onclick="window.BIWA_APP.createClassPrompt()" class="candy-btn px-4 py-2.5 bg-strawberry hover:bg-strawberryDark text-white text-sm shadow-sm">+ Kelas Baru</button>
            <button onclick="window.BIWA_APP.go('#ai-quiz')" class="candy-btn px-4 py-2.5 bg-lavender text-lavenderText hover:bg-purple-200 text-sm">✨ Create Quiz with AI</button>
          </div>
        </div>

        <!-- 3 Kartu Utama Besar -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div onclick="window.BIWA_APP.go('#classes')" class="candy-card candy-card-hover p-6 cursor-pointer bg-gradient-to-br from-white to-babyPink/50">
            <div class="flex items-center justify-between mb-3">
              <span class="text-3xl">📚</span>
              <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-babyPink text-strawberryDark">${state.classes.length} Kelas</span>
            </div>
            <h2 class="text-xl font-candy font-bold">MY CLASSES</h2>
            <p class="text-sm text-cocoa/70 mt-1">Kelola mata kuliah, kuis interaktif, & kelas HACCP bawaan.</p>
            <div class="mt-4 text-xs font-extrabold text-strawberryDark">Buka Kelas →</div>
          </div>

          <div onclick="window.BIWA_APP.go('#mandarin')" class="candy-card candy-card-hover p-6 cursor-pointer bg-gradient-to-br from-white to-peach/60">
            <div class="flex items-center justify-between mb-3">
              <span class="text-3xl">🏮</span>
              <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">${state.mandarin.xp} XP · Lv.${Math.floor(state.mandarin.xp / 100) + 1}</span>
            </div>
            <h2 class="text-xl font-candy font-bold">MANDARIN LEARNING</h2>
            <p class="text-sm text-cocoa/70 mt-1">Pinyin, 4 nada 声调, Hanzi, flashcard SRS, audio & latihan HSK.</p>
            <div class="mt-4 text-xs font-extrabold text-amber-700">Belajar Mandarin →</div>
          </div>

          <div onclick="window.BIWA_APP.go('#toefl')" class="candy-card candy-card-hover p-6 cursor-pointer bg-gradient-to-br from-white to-lavender/60">
            <div class="flex items-center justify-between mb-3">
              <span class="text-3xl">🎓</span>
              <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-lavender text-lavenderText">${latestToefl ? `Skor ${latestToefl.totalScore}` : 'Target 600'}</span>
            </div>
            <h2 class="text-xl font-candy font-bold">TOEFL ITP PREPARATION</h2>
            <p class="text-sm text-cocoa/70 mt-1">Learning Mode, Drill Section, & Full Simulation (Target 600).</p>
            <div class="mt-4 text-xs font-extrabold text-lavenderText">Persiapan TOEFL →</div>
          </div>
        </div>

        <!-- Ringkasan Statistik -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          ${[
            { val: state.classes.length, label: 'Kelas', color: 'text-strawberryDark' },
            { val: totalQ, label: 'Kuis', color: 'text-strawberryDark' },
            { val: `${getTotalStudyMinutes()}m`, label: 'Waktu Belajar', color: 'text-lavenderText' },
            { val: getTotalQuestionsAnswered(), label: 'Soal Dikerjakan', color: 'text-cocoa' },
            { val: `${calculateStreak()} Hari`, label: 'Daily Streak 🔥', color: 'text-amber-600' },
            { val: `${overallProgress}%`, label: 'Progres Kelas', color: 'text-strawberryDark' }
          ].map((s) => `
            <div class="candy-card p-4">
              <div class="text-2xl font-extrabold ${s.color}">${s.val}</div>
              <div class="text-xs font-bold text-cocoa/65 mt-1">${s.label}</div>
            </div>
          `).join('')}
        </div>

        <!-- Target Harian, Kalender Belajar, Mini Pomodoro & Catatan Terakhir -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div class="candy-card p-5 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="font-extrabold text-base">🎯 Target Belajar Harian</h3>
              <span class="text-xs font-bold text-strawberryDark">${todayMins}/${state.profile.dailyGoalMinutes} menit</span>
            </div>
            <div class="w-full h-3 bg-pink-100 rounded-full overflow-hidden">
              <div class="h-full bg-gradient-to-r from-strawberry to-lavenderText rounded-full transition-all" style="width:${goalPct}%"></div>
            </div>
            <div>
              <div class="text-xs font-bold text-cocoa/60 mb-2">📅 Kalender Belajar (14 Hari Terakhir)</div>
              <div class="grid grid-cols-7 gap-1.5">
                ${calDays.map((d) => `
                  <div title="${d.key}: ${d.mins} menit" class="h-8 rounded-lg flex items-center justify-center text-[11px] font-bold ${
                    d.mins >= 30 ? 'bg-strawberry text-white' : d.mins > 0 ? 'bg-softPink text-cocoa' : 'bg-pink-50 text-cocoa/40'
                  }">${d.label}</div>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="candy-card p-5 flex flex-col justify-between">
            <div>
              <h3 class="font-extrabold text-base mb-2">🍅 BIWA Pomodoro</h3>
              <div class="flex items-center gap-3 bg-blush p-3 rounded-2xl border border-pink-100">
                <div class="w-12 h-12 shrink-0">${DATA.MASCOT_SVGS.chiikawa}</div>
                <div>
                  <div class="text-2xl font-candy font-bold text-strawberryDark">${formatMMSS(state.pomodoro.mode === 'stopwatch' ? state.pomodoro.stopwatchElapsedSec : state.pomodoro.remainingSec)}</div>
                  <div class="text-xs text-cocoa/70">Mode: ${state.pomodoro.mode.toUpperCase()} · ${state.pomodoro.category}</div>
                </div>
              </div>
            </div>
            <div class="flex gap-2 mt-4">
              <button onclick="window.BIWA_APP.togglePomodoro()" class="flex-1 candy-btn py-2 bg-strawberry text-white text-sm">${state.pomodoro.running ? 'Pause' : 'Start Fokus'}</button>
              <button onclick="window.BIWA_APP.go('#pomodoro')" class="candy-btn px-4 py-2 bg-pink-50 text-cocoa text-sm border border-pink-200">Atur</button>
            </div>
          </div>

          <div class="candy-card p-5 flex flex-col justify-between space-y-3">
            <div>
              <div class="flex items-center justify-between mb-2">
                <h3 class="font-extrabold text-base">📒 Catatan & Aktivitas</h3>
                <button onclick="window.BIWA_APP.go('#notes')" class="text-xs font-bold text-strawberryDark hover:underline">Semua</button>
              </div>
              ${latestNote ? `
                <div class="p-3 rounded-2xl bg-blush border border-pink-100">
                  <div class="text-xs font-extrabold text-strawberryDark">${escapeHtml(latestNote.title)}</div>
                  <p class="text-xs text-cocoa/75 line-clamp-2 mt-1">${escapeHtml(latestNote.content)}</p>
                </div>
              ` : '<p class="text-xs text-cocoa/60">Belum ada catatan.</p>'}
              <div class="mt-2 text-xs text-cocoa/75">
                <strong>Aktivitas terakhir:</strong> ${recentQuiz ? `${escapeHtml(recentQuiz.quizTitle)} (${recentQuiz.percent}%)` : 'Belum mengerjakan kuis'}
              </div>
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${state.achievements.map((a) => `<span class="text-[11px] font-bold px-2.5 py-1 rounded-full bg-lavender text-lavenderText">${escapeHtml(a)}</span>`).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== MY CLASSES & ALL QUIZZES ====================
  function renderClassesPage() {
    const q = ui.searchQuery.toLowerCase();
    const filtered = state.classes.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.quizzes.some((qz) => qz.title.toLowerCase().includes(q))
    );

    return `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 class="text-2xl font-candy font-bold">My Classes 📚</h1>
            <p class="text-sm text-cocoa/70">Kelola mata kuliah, bank soal, dan progres belajarmu.</p>
          </div>
          <button onclick="window.BIWA_APP.createClassPrompt()" class="candy-btn px-4 py-2.5 bg-strawberry hover:bg-strawberryDark text-white text-sm">+ Kelas Baru</button>
        </div>

        <input type="text" value="${escapeHtml(ui.searchQuery)}" oninput="window.BIWA_APP.setSearch(this.value)" placeholder="Cari kelas atau kuis..." class="w-full px-4 py-3 rounded-2xl bg-white border border-pink-200 focus:outline-none focus:ring-2 focus:ring-strawberry text-sm" />

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          ${filtered.map((cls) => {
            const prog = getClassProgress(cls);
            return `
              <div class="candy-card candy-card-hover p-5 flex flex-col justify-between">
                <div>
                  <h2 onclick="window.BIWA_APP.go('#class/${cls.id}')" class="text-lg font-extrabold underline decoration-pink-300 cursor-pointer hover:text-strawberryDark">${escapeHtml(cls.title)}</h2>
                  <p class="text-xs text-cocoa/70 mt-2 line-clamp-3">${escapeHtml(cls.description)}</p>
                  <div class="text-xs font-bold text-cocoa/75 mt-3">${cls.quizzes.length} kuis · progres ${prog}%</div>
                  <div class="w-full h-2.5 bg-pink-100 rounded-full overflow-hidden mt-2">
                    <div class="h-full bg-gradient-to-r from-strawberry to-lavenderText rounded-full" style="width:${prog}%"></div>
                  </div>
                </div>
                <div class="flex gap-2 mt-4">
                  <button onclick="window.BIWA_APP.go('#class/${cls.id}')" class="candy-btn px-4 py-2 bg-strawberry text-white text-xs">Buka</button>
                  <button onclick="window.BIWA_APP.editClassPrompt('${cls.id}')" class="candy-btn px-3 py-2 bg-white border border-pink-200 text-xs">Edit</button>
                  <button onclick="window.BIWA_APP.deleteClass('${cls.id}')" class="candy-btn px-3 py-2 bg-white border border-rose-200 text-rose-600 text-xs">Hapus</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderClassDetailPage(classId) {
    const cls = state.classes.find((c) => c.id === classId);
    if (!cls) return `<div class="candy-card p-6">Kelas tidak ditemukan. <button onclick="window.BIWA_APP.go('#classes')" class="underline text-strawberryDark">Kembali</button></div>`;

    if (ui.activeQuizEditor && ui.activeQuizEditor.classId === classId) {
      return renderQuizEditor(cls, ui.activeQuizEditor.quizId);
    }

    return `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button onclick="window.BIWA_APP.go('#classes')" class="text-xs font-bold text-lavenderText hover:underline">← Semua kelas</button>
            <h1 class="text-2xl font-candy font-bold mt-1">${escapeHtml(cls.title)}</h1>
            <p class="text-sm text-cocoa/70 mt-1">${escapeHtml(cls.description)}</p>
          </div>
          <div class="flex gap-2">
            <button onclick="window.BIWA_APP.createQuizPrompt('${cls.id}')" class="candy-btn px-4 py-2.5 bg-strawberry text-white text-sm">+ Kuis Baru</button>
            <button onclick="window.BIWA_APP.go('#ai-quiz')" class="candy-btn px-4 py-2.5 bg-lavender text-lavenderText text-sm">✨ Generate AI</button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          ${cls.quizzes.map((qz) => {
            const best = getQuizBestScore(qz.id);
            return `
              <div class="candy-card candy-card-hover p-5 flex flex-col justify-between">
                <div>
                  <h3 class="text-lg font-extrabold">${escapeHtml(qz.title)}</h3>
                  <p class="text-xs text-cocoa/70 mt-1.5">${escapeHtml(qz.description)}</p>
                  <div class="flex flex-wrap gap-1.5 mt-3">
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-lavender text-lavenderText">${escapeHtml(qz.difficulty || 'Sedang')}</span>
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-lavender text-lavenderText">${qz.questions.length} soal</span>
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-lavender text-lavenderText">${qz.timerMinutes || 15} menit</span>
                  </div>
                  <div class="text-xs font-bold text-cocoa/75 mt-3">Nilai terbaik: ${best !== null ? `${best}%` : 'belum dikerjakan'}</div>
                </div>
                <div class="flex flex-wrap gap-2 mt-4">
                  <button onclick="window.BIWA_APP.startQuiz('${qz.id}', 'practice')" class="candy-btn px-3.5 py-2 bg-strawberry text-white text-xs">Latihan</button>
                  <button onclick="window.BIWA_APP.startQuiz('${qz.id}', 'exam')" class="candy-btn px-3.5 py-2 bg-lavender text-lavenderText text-xs">Ujian (Timer)</button>
                  <button onclick="window.BIWA_APP.openQuizEditor('${cls.id}', '${qz.id}')" class="candy-btn px-3 py-2 bg-white border border-pink-200 text-xs">Edit Soal</button>
                  <button onclick="window.BIWA_APP.duplicateQuiz('${cls.id}', '${qz.id}')" class="candy-btn px-3 py-2 bg-white border border-pink-200 text-xs">Gandakan</button>
                  <button onclick="window.BIWA_APP.deleteQuiz('${cls.id}', '${qz.id}')" class="candy-btn px-3 py-2 bg-white border border-rose-200 text-rose-600 text-xs">Hapus</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderQuizEditor(cls, quizId) {
    const qz = cls.quizzes.find((q) => q.id === quizId);
    if (!qz) { ui.activeQuizEditor = null; return ''; }

    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button onclick="window.BIWA_APP.closeQuizEditor()" class="text-sm font-bold text-lavenderText hover:underline">← Kembali ke ${escapeHtml(cls.title)}</button>
          <button onclick="window.BIWA_APP.addQuestionToQuiz('${cls.id}', '${qz.id}')" class="candy-btn px-4 py-2 bg-strawberry text-white text-xs">+ Tambah Soal</button>
        </div>

        <div class="candy-card p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div class="md:col-span-2">
            <label class="text-xs font-bold">Judul Kuis</label>
            <input value="${escapeHtml(qz.title)}" onchange="window.BIWA_APP.updateQuizMeta('${cls.id}','${qz.id}','title',this.value)" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm"/>
          </div>
          <div>
            <label class="text-xs font-bold">Kesulitan</label>
            <select onchange="window.BIWA_APP.updateQuizMeta('${cls.id}','${qz.id}','difficulty',this.value)" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm">
              ${['Mudah', 'Sedang', 'Sulit'].map((d) => `<option ${qz.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="text-xs font-bold">Timer (menit)</label>
            <input type="number" min="1" max="180" value="${qz.timerMinutes || 15}" onchange="window.BIWA_APP.updateQuizMeta('${cls.id}','${qz.id}','timerMinutes',Number(this.value))" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm"/>
          </div>
        </div>

        <div class="space-y-3">
          ${qz.questions.map((q, idx) => `
            <div class="candy-card p-4 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-babyPink text-strawberryDark">Soal #${idx + 1} (${q.type.toUpperCase()})</span>
                <div class="flex gap-1.5">
                  <button onclick="window.BIWA_APP.moveQuestion('${cls.id}','${qz.id}',${idx},-1)" class="px-2 py-1 text-xs rounded-lg bg-pink-50">↑</button>
                  <button onclick="window.BIWA_APP.moveQuestion('${cls.id}','${qz.id}',${idx},1)" class="px-2 py-1 text-xs rounded-lg bg-pink-50">↓</button>
                  <button onclick="window.BIWA_APP.deleteQuestion('${cls.id}','${qz.id}',${idx})" class="px-2 py-1 text-xs rounded-lg bg-rose-50 text-rose-600">Hapus</button>
                </div>
              </div>
              <textarea onchange="window.BIWA_APP.updateQuestionField('${cls.id}','${qz.id}',${idx},'question',this.value)" rows="2" class="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm">${escapeHtml(q.question)}</textarea>
              ${q.type === 'short' ? `
                <div>
                  <label class="text-xs font-bold">Kunci Isian Singkat:</label>
                  <input value="${escapeHtml(q.answerText || '')}" onchange="window.BIWA_APP.updateQuestionField('${cls.id}','${qz.id}',${idx},'answerText',this.value)" class="w-full mt-1 px-3 py-1.5 rounded-xl border border-pink-200 text-sm"/>
                </div>
              ` : `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  ${(q.options || []).map((opt, oi) => `
                    <div class="flex items-center gap-2">
                      <input type="${q.type === 'multi' ? 'checkbox' : 'radio'}" name="ans-${qz.id}-${idx}" ${
                        q.type === 'multi' ? ((q.answerIndices || []).includes(oi) ? 'checked' : '') : q.answerIndex === oi ? 'checked' : ''
                      } onchange="window.BIWA_APP.toggleCorrectOption('${cls.id}','${qz.id}',${idx},${oi})" />
                      <input value="${escapeHtml(opt)}" onchange="window.BIWA_APP.updateOptionText('${cls.id}','${qz.id}',${idx},${oi},this.value)" class="flex-1 px-2.5 py-1.5 rounded-xl border border-pink-100 text-xs"/>
                    </div>
                  `).join('')}
                </div>
              `}
              <input value="${escapeHtml(q.explanation || '')}" placeholder="Pembahasan..." onchange="window.BIWA_APP.updateQuestionField('${cls.id}','${qz.id}',${idx},'explanation',this.value)" class="w-full px-3 py-1.5 rounded-xl border border-pink-100 text-xs bg-blush/50"/>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderAllQuizzesPage() {
    const all = [];
    state.classes.forEach((cls) => cls.quizzes.forEach((qz) => all.push({ cls, qz })));
    return `
      <div class="space-y-4">
        <h1 class="text-2xl font-candy font-bold">All Quizzes 📝</h1>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${all.map(({ cls, qz }) => `
            <div class="candy-card p-5 flex flex-col justify-between">
              <div>
                <div class="text-[11px] font-bold text-lavenderText">${escapeHtml(cls.title)}</div>
                <h3 class="font-extrabold text-base mt-1">${escapeHtml(qz.title)}</h3>
                <div class="text-xs text-cocoa/65 mt-1">${qz.questions.length} soal · ${qz.timerMinutes || 15} menit · ${qz.difficulty || 'Sedang'}</div>
              </div>
              <div class="flex gap-2 mt-4">
                <button onclick="window.BIWA_APP.startQuiz('${qz.id}', 'practice')" class="flex-1 candy-btn py-2 bg-strawberry text-white text-xs">Latihan</button>
                <button onclick="window.BIWA_APP.startQuiz('${qz.id}', 'exam')" class="flex-1 candy-btn py-2 bg-lavender text-lavenderText text-xs">Ujian</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // ==================== SISTEM PENGERJAAN KUIS ====================
  function renderQuizPlayPage(quizId) {
    if (!ui.activeQuizSession || ui.activeQuizSession.quizId !== quizId) {
      startQuiz(quizId, 'practice');
      return '';
    }
    const sess = ui.activeQuizSession;
    const found = findQuizById(quizId);
    if (!found) return '<div class="candy-card p-6">Kuis tidak ditemukan.</div>';
    const questions = found.quiz.questions;

    // Halaman Hasil Kuis
    if (sess.finished && sess.result) {
      const r = sess.result;
      return `
        <div class="space-y-5 max-w-4xl mx-auto">
          <div class="candy-card p-6 text-center space-y-3 bg-gradient-to-b from-white to-blush">
            <div class="w-20 h-20 mx-auto float-buddy">${DATA.MASCOT_SVGS.chiikawa}</div>
            <h1 class="text-2xl font-candy font-bold">${r.autoByTimeout ? 'Waktu Habis! Kuis Dikumpulkan' : 'Kuis Selesai! 🎉'}</h1>
            <div class="text-5xl font-candy font-bold text-strawberryDark">${r.percent}%</div>
            <p class="text-sm font-bold text-cocoa/75">Benar: ${r.correct} dari ${r.total} soal · Salah: ${r.total - r.correct}</p>
            <div class="flex flex-wrap justify-center gap-2 pt-2">
              <button onclick="window.BIWA_APP.startQuiz('${quizId}', '${sess.mode}')" class="candy-btn px-5 py-2.5 bg-strawberry text-white text-sm">Ulangi Kuis</button>
              <button onclick="window.BIWA_APP.go('#class/${found.cls.id}')" class="candy-btn px-5 py-2.5 bg-lavender text-lavenderText text-sm">Kembali ke Kelas</button>
            </div>
          </div>

          <div class="space-y-3">
            <h2 class="text-lg font-extrabold">Pembahasan Lengkap</h2>
            ${r.breakdown.map((b, i) => `
              <div class="candy-card p-4 border-l-4 ${b.isCorrect ? 'border-l-emerald-400' : 'border-l-rose-400'}">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-extrabold ${b.isCorrect ? 'text-emerald-700' : 'text-rose-600'}">Soal ${i + 1} · ${b.isCorrect ? '✅ Benar' : '❌ Salah'}</span>
                </div>
                <p class="text-sm font-bold mt-1">${escapeHtml(b.question.question)}</p>
                <div class="text-xs text-cocoa/80 mt-2">
                  <strong>Jawaban benar:</strong> ${
                    b.question.type === 'short'
                      ? escapeHtml(b.question.answerText)
                      : b.question.type === 'multi'
                      ? (b.question.answerIndices || []).map((ix) => escapeHtml(b.question.options[ix])).join(', ')
                      : escapeHtml(b.question.options[b.question.answerIndex])
                  }
                </div>
                ${b.question.explanation ? `<div class="text-xs bg-blush p-2.5 rounded-xl mt-2 text-cocoa/85">💡 ${escapeHtml(b.question.explanation)}</div>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    const q = questions[sess.currentIndex];
    const answeredCount = Object.keys(sess.answers).filter((k) => {
      const v = sess.answers[k];
      return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '';
    }).length;
    const progressPct = Math.round(((sess.currentIndex + 1) / questions.length) * 100);
    const curAns = sess.answers[sess.currentIndex];

    return `
      <div class="max-w-4xl mx-auto space-y-4 relative pb-16">
        <!-- Header Soal & Timer -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 class="text-2xl font-candy font-bold">Soal ${sess.currentIndex + 1} dari ${questions.length}</h1>
            <div class="text-xs text-cocoa/70 font-bold">${escapeHtml(found.quiz.title)} · ${answeredCount} terjawab · Mode ${sess.mode === 'exam' ? 'Ujian' : 'Latihan'}</div>
          </div>
          ${sess.mode === 'exam' ? `
            <div class="px-4 py-2 rounded-2xl bg-lavender text-lavenderText font-extrabold text-lg flex items-center gap-2 shadow-sm">
              <span>⏰</span><span id="quiz-timer-display">${formatMMSS(sess.remainingSec)}</span>
            </div>
          ` : `<span class="px-3 py-1.5 rounded-full bg-babyPink text-strawberryDark text-xs font-extrabold">Practice Mode (Tanpa Timer)</span>`}
        </div>

        <div class="w-full h-2.5 bg-pink-100 rounded-full overflow-hidden">
          <div class="h-full bg-gradient-to-r from-strawberry to-lavenderText transition-all" style="width:${progressPct}%"></div>
        </div>

        <!-- Kotak Pertanyaan -->
        <div class="candy-card p-6 space-y-4">
          <p class="text-base sm:text-lg font-bold leading-relaxed">${escapeHtml(q.question)}</p>

          ${q.type === 'short' ? `
            <input type="text" value="${escapeHtml(curAns || '')}" oninput="window.BIWA_APP.answerShort(${sess.currentIndex}, this.value)" placeholder="Ketik jawaban singkat di sini..." class="w-full px-4 py-3 rounded-2xl border-2 border-pink-200 focus:border-strawberry focus:outline-none text-sm font-bold" />
          ` : `
            <div class="space-y-2.5">
              ${(q.options || []).map((opt, oi) => {
                const selected = q.type === 'multi' ? Array.isArray(curAns) && curAns.includes(oi) : curAns === oi;
                const letter = String.fromCharCode(65 + oi);
                return `
                  <button onclick="window.BIWA_APP.answerOption(${sess.currentIndex}, ${oi}, '${q.type}')" class="w-full text-left px-4 py-3.5 rounded-2xl border-2 transition flex items-center gap-3 text-sm font-bold ${
                    selected ? 'bg-babyPink border-strawberry text-strawberryDark shadow-sm' : 'bg-white border-pink-100 hover:border-pink-300'
                  }">
                    <span class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold ${selected ? 'bg-strawberry text-white' : 'bg-pink-50 text-cocoa'}">${letter}</span>
                    <span>${escapeHtml(opt)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          `}
        </div>

        <!-- Navigasi -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex gap-2">
            <button onclick="window.BIWA_APP.jumpQuiz(${sess.currentIndex - 1})" ${sess.currentIndex === 0 ? 'disabled' : ''} class="candy-btn px-4 py-2.5 bg-white border border-pink-200 text-xs disabled:opacity-40">← Sebelumnya</button>
            <button onclick="window.BIWA_APP.jumpQuiz(${sess.currentIndex + 1})" ${sess.currentIndex === questions.length - 1 ? 'disabled' : ''} class="candy-btn px-4 py-2.5 bg-white border border-pink-200 text-xs disabled:opacity-40">Berikutnya →</button>
          </div>
          <div class="flex gap-2">
            <button onclick="window.BIWA_APP.go('#class/${found.cls.id}')" class="candy-btn px-4 py-2.5 bg-white border border-pink-200 text-xs">Batalkan</button>
            <button onclick="window.BIWA_APP.submitQuiz()" class="candy-btn px-5 py-2.5 bg-strawberry hover:bg-strawberryDark text-white text-xs shadow-sm">Kumpulkan</button>
          </div>
        </div>

        <!-- Grid Nomor Soal -->
        <div class="candy-card p-4">
          <div class="flex flex-wrap gap-2">
            ${questions.map((_, idx) => {
              const v = sess.answers[idx];
              const isAns = Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '';
              const isCur = idx === sess.currentIndex;
              return `
                <button onclick="window.BIWA_APP.jumpQuiz(${idx})" class="w-9 h-9 rounded-xl text-xs font-extrabold border-2 transition ${
                  isCur ? 'border-lavenderText ring-2 ring-lavender' : 'border-pink-100'
                } ${isAns ? 'bg-softPink text-cocoa' : 'bg-white text-cocoa/70'}">${idx + 1}</button>
              `;
            }).join('')}
          </div>
          <div class="text-[11px] text-cocoa/60 mt-3 font-bold">Pink = sudah dijawab · Putih = belum · Bingkai ungu = sedang dikerjakan</div>
        </div>

        <!-- Floating Tanya AI -->
        <button onclick="window.BIWA_APP.toggleAIDrawer(true)" class="fixed bottom-5 right-5 z-30 candy-btn px-5 py-3 bg-strawberry hover:bg-strawberryDark text-white shadow-xl flex items-center gap-2 text-sm">
          <span>🎀</span><span>Tanya AI</span>
        </button>
      </div>
    `;
  }

  // ==================== MANDARIN LEARNING ====================
  function renderMandarinPage() {
    const level = Math.floor(state.mandarin.xp / 100) + 1;
    const tabs = [
      { id: 'curriculum', label: '📖 Kurikulum & Bab' },
      { id: 'vocab', label: '🃏 Flashcard & Kosakata' },
      { id: 'pronounce', label: '🔊 Pelafalan & Nada' },
      { id: 'quiz', label: '🎯 Drill & Quiz' }
    ];

    const currentChapter = DATA.MANDARIN_CHAPTERS.find((c) => c.id === ui.activeMandarinChapter) || DATA.MANDARIN_CHAPTERS[0];

    let bodyHtml = '';
    if (ui.activeMandarinTab === 'curriculum') {
      bodyHtml = `
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div class="space-y-2">
            ${DATA.MANDARIN_CHAPTERS.map((ch) => `
              <button onclick="window.BIWA_APP.selectMandarinChapter('${ch.id}')" class="w-full text-left p-4 rounded-2xl border-2 transition ${
                ch.id === currentChapter.id ? 'bg-babyPink border-strawberry' : 'bg-white border-pink-100 hover:bg-blush'
              }">
                <div class="text-xs font-extrabold text-strawberryDark">${ch.number}</div>
                <div class="font-extrabold text-sm">${escapeHtml(ch.title)}</div>
                <div class="text-xs text-cocoa/65 mt-0.5">${escapeHtml(ch.subtitle)}</div>
              </button>
            `).join('')}
          </div>
          <div class="lg:col-span-2 space-y-4">
            ${currentChapter.topics.map((tp) => {
              const done = state.mandarin.completedTopics.includes(tp.id);
              return `
                <div class="candy-card p-5 space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <h3 class="font-extrabold text-base">${escapeHtml(tp.title)}</h3>
                    <button onclick="window.BIWA_APP.completeMandarinTopic('${tp.id}')" class="text-xs px-3 py-1 rounded-full font-bold ${done ? 'bg-emerald-100 text-emerald-700' : 'bg-babyPink text-strawberryDark'}">${done ? '✅ Selesai' : 'Tandai Selesai (+15 XP)'}</button>
                  </div>
                  <p class="text-sm text-cocoa/80 leading-relaxed">${escapeHtml(tp.content)}</p>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${tp.examples.map((ex) => `
                      <div class="p-3 rounded-2xl bg-blush border border-pink-100 flex items-center justify-between gap-2">
                        <div>
                          <div class="text-lg font-extrabold text-strawberryDark">${escapeHtml(ex.hanzi)}</div>
                          <div class="text-xs font-bold text-lavenderText">${escapeHtml(ex.pinyin)}</div>
                          <div class="text-xs text-cocoa/75">${escapeHtml(ex.meaning)}</div>
                        </div>
                        <button onclick="window.BIWA_APP.speakZh('${escapeHtml(ex.hanzi)}')" class="w-9 h-9 rounded-full bg-white border border-pink-200 flex items-center justify-center hover:bg-babyPink" title="Dengarkan">🔊</button>
                      </div>
                    `).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (ui.activeMandarinTab === 'vocab') {
      const dueVocab = DATA.MANDARIN_VOCAB.filter((v) => !state.mandarin.srs[v.id] || state.mandarin.srs[v.id].nextReview <= Date.now());
      const activeVocab = dueVocab[0] || DATA.MANDARIN_VOCAB[0];
      const masteredCount = Object.values(state.mandarin.srs).filter((s) => s.level >= 2).length;
      bodyHtml = `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div class="candy-card p-6 text-center space-y-4">
            <div class="flex justify-between text-xs font-bold text-cocoa/70">
              <span>Spaced Repetition Flashcard</span>
              <span>Dikuasai: ${masteredCount}/${DATA.MANDARIN_VOCAB.length}</span>
            </div>
            <div class="p-6 rounded-3xl bg-gradient-to-b from-blush to-white border border-pink-100 space-y-2">
              <div class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-lavender text-lavenderText inline-block">${activeVocab.category}</div>
              <div class="text-5xl font-extrabold text-strawberryDark pt-2">${activeVocab.hanzi}</div>
              <div class="text-lg font-bold text-lavenderText">${activeVocab.pinyin}</div>
              <div class="text-base font-extrabold text-cocoa">${activeVocab.meaning}</div>
              <div class="text-xs text-cocoa/70 pt-1">${activeVocab.example}</div>
              <div class="flex justify-center gap-2 pt-2">
                <button onclick="window.BIWA_APP.speakZh('${activeVocab.hanzi}')" class="candy-btn px-4 py-1.5 bg-white border border-pink-200 text-xs">🔊 Dengarkan</button>
                <button onclick="window.BIWA_APP.toggleFavVocab('${activeVocab.id}')" class="candy-btn px-4 py-1.5 bg-white border border-pink-200 text-xs">${state.mandarin.favoriteVocab.includes(activeVocab.id) ? '💖 Favorit' : '🤍 Simpan'}</button>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2">
              <button onclick="window.BIWA_APP.rateVocab('${activeVocab.id}', 0)" class="candy-btn py-2 bg-rose-100 text-rose-700 text-xs">Ulangi Lagi</button>
              <button onclick="window.BIWA_APP.rateVocab('${activeVocab.id}', 1)" class="candy-btn py-2 bg-amber-100 text-amber-800 text-xs">Agak Ingat</button>
              <button onclick="window.BIWA_APP.rateVocab('${activeVocab.id}', 3)" class="candy-btn py-2 bg-emerald-100 text-emerald-700 text-xs">Hafal! (+10 XP)</button>
            </div>
          </div>

          <div class="candy-card p-5 space-y-3 max-h-[460px] overflow-y-auto">
            <h3 class="font-extrabold text-base">Daftar Kosakata (${DATA.MANDARIN_VOCAB.length})</h3>
            ${DATA.MANDARIN_VOCAB.map((v) => `
              <div class="flex items-center justify-between p-2.5 rounded-2xl bg-blush/70 border border-pink-100">
                <div>
                  <span class="font-extrabold text-strawberryDark">${v.hanzi}</span>
                  <span class="text-xs font-bold text-lavenderText ml-2">${v.pinyin}</span>
                  <div class="text-xs text-cocoa/75">${v.meaning}</div>
                </div>
                <button onclick="window.BIWA_APP.speakZh('${v.hanzi}')" class="px-2.5 py-1 rounded-xl bg-white border border-pink-200 text-xs">🔊</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (ui.activeMandarinTab === 'pronounce') {
      const pairs = [
        ['妈 mā (Nada 1)', '妈'], ['麻 má (Nada 2)', '麻'], ['马 mǎ (Nada 3)', '马'], ['骂 mà (Nada 4)', '骂'],
        ['早 zǎo (lidah datar)', '早'], ['找 zhǎo (lidah tekuk)', '找'], ['四 sì (s)', '四'], ['是 shì (sh)', '是']
      ];
      bodyHtml = `
        <div class="candy-card p-6 space-y-4">
          <h3 class="font-extrabold text-lg">Latihan 4 Nada & Bunyi Mirip (z/c/s vs zh/ch/sh)</h3>
          <p class="text-sm text-cocoa/75">Klik tombol audio untuk mendengar pelafalan Mandarin native (Web Speech zh-CN) lalu tirukan!</p>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            ${pairs.map(([label, char]) => `
              <button onclick="window.BIWA_APP.speakZh('${char}')" class="p-4 rounded-2xl bg-blush hover:bg-babyPink border border-pink-200 text-center space-y-1 transition">
                <div class="text-2xl font-extrabold text-strawberryDark">${char}</div>
                <div class="text-xs font-bold">${label}</div>
                <div class="text-xs text-lavenderText">🔊 Putar</div>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="space-y-4">
          <div class="candy-card p-5 flex items-center justify-between">
            <div>
              <h3 class="font-extrabold text-base">Interactive Mandarin Drill & Mini Quiz</h3>
              <p class="text-xs text-cocoa/70">Campuran Pinyin, 声调, Hanzi, Grammar 是, & Listening Audio.</p>
            </div>
            <span class="text-xs font-bold px-3 py-1 rounded-full bg-rose-50 text-rose-700">Kesalahan tersimpan: ${state.mandarin.mistakes.length}</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${DATA.MANDARIN_QUIZ_BANK.map((mq, i) => `
              <div class="candy-card p-5 space-y-3" id="mquiz-${mq.id}">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-extrabold text-lavenderText">Soal ${i + 1} · ${mq.kind.toUpperCase()}</span>
                  ${mq.audioText ? `<button onclick="window.BIWA_APP.speakZh('${mq.audioText}')" class="px-3 py-1 rounded-full bg-babyPink text-strawberryDark text-xs font-bold">🔊 Putar Audio</button>` : ''}
                </div>
                <p class="text-sm font-bold">${escapeHtml(mq.prompt)}</p>
                <div class="space-y-1.5">
                  ${mq.options.map((opt, oi) => `
                    <button onclick="window.BIWA_APP.answerMandarinQuiz('${mq.id}', ${oi}, ${mq.answerIndex}, '${escapeHtml(mq.explain).replace(/'/g, "\\'")}')" class="w-full text-left px-3 py-2 rounded-xl border border-pink-100 hover:bg-babyPink text-xs font-bold">${escapeHtml(opt)}</button>
                  `).join('')}
                </div>
                <div id="mres-${mq.id}" class="text-xs hidden"></div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    return `
      <div class="space-y-5">
        <div class="candy-card p-5 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-white to-peach/50">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 shrink-0">${DATA.MASCOT_SVGS.hachiware}</div>
            <div>
              <h1 class="text-2xl font-candy font-bold">Mandarin Learning 🏮</h1>
              <p class="text-xs font-bold text-cocoa/70">Level ${level} · ${state.mandarin.xp} XP · ${state.mandarin.completedTopics.length} Topik Selesai</p>
            </div>
          </div>
          <button onclick="window.BIWA_APP.toggleAIDrawer(true)" class="candy-btn px-4 py-2 bg-strawberry text-white text-xs">🎀 Tanya AI Mandarin</button>
        </div>

        <div class="flex flex-wrap gap-2">
          ${tabs.map((t) => `
            <button onclick="window.BIWA_APP.setMandarinTab('${t.id}')" class="candy-btn px-4 py-2 text-xs ${
              ui.activeMandarinTab === t.id ? 'bg-strawberry text-white' : 'bg-white border border-pink-200 text-cocoa'
            }">${t.label}</button>
          `).join('')}
        </div>

        ${bodyHtml}
      </div>
    `;
  }

  // ==================== TOEFL ITP PREPARATION (TARGET 600) ====================
  function renderToeflPage() {
    const latest = state.toefl.history[0];
    const targetPct = latest ? Math.min(100, Math.round(((latest.totalScore - 310) / (state.profile.targetToefl - 310)) * 100)) : 0;

    if (ui.activeToeflSim) {
      return renderToeflSimulation();
    }

    const tabs = [
      { id: 'learning', label: '📖 Learning Mode' },
      { id: 'drill', label: '⚡ Drill Mode' },
      { id: 'sim', label: '🏆 Full Simulation (310–677)' },
      { id: 'analysis', label: '📈 Score Analysis' }
    ];

    let body = '';
    if (ui.activeToeflTab === 'learning') {
      body = `
        <div class="space-y-5">
          ${['listening', 'structure', 'reading'].map((sec) => `
            <div class="candy-card p-5 space-y-3">
              <h2 class="text-lg font-candy font-bold text-strawberryDark uppercase">${sec === 'listening' ? '1. Listening Comprehension' : sec === 'structure' ? '2. Structure & Written Expression' : '3. Reading Comprehension'}</h2>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                ${DATA.TOEFL_LESSONS[sec].map((ls) => `
                  <div class="p-4 rounded-2xl bg-blush/80 border border-pink-100 space-y-1.5">
                    <div class="font-extrabold text-sm">${escapeHtml(ls.title)}</div>
                    <div class="text-xs font-bold text-lavenderText">Pola: ${escapeHtml(ls.formula)}</div>
                    <p class="text-xs text-cocoa/80">${escapeHtml(ls.strategy)}</p>
                    <div class="text-[11px] bg-white p-2 rounded-xl border border-pink-100"><strong>Contoh:</strong> ${escapeHtml(ls.example)}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (ui.activeToeflTab === 'drill') {
      const allDrills = [
        ...DATA.TOEFL_BANK.listening.map((q) => ({ ...q, sec: 'Listening' })),
        ...DATA.TOEFL_BANK.structure.map((q) => ({ ...q, sec: 'Structure/WE' })),
        ...DATA.TOEFL_BANK.reading.map((q) => ({ ...q, sec: 'Reading' }))
      ];
      body = `
        <div class="space-y-4">
          ${allDrills.map((q, i) => `
            <div class="candy-card p-5 space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-lavender text-lavenderText">${q.sec} · ${q.part} · ${q.topic}</span>
                ${q.speaker1 ? `<button onclick="window.BIWA_APP.playToeflAudio('${q.id}')" class="px-3 py-1 rounded-full bg-babyPink text-strawberryDark text-xs font-bold">🔊 Putar Audio Percakapan</button>` : ''}
              </div>
              ${q.passage ? `<div class="p-3 rounded-2xl bg-blush text-xs leading-relaxed border border-pink-100">${escapeHtml(q.passage)}</div>` : ''}
              <p class="text-sm font-bold">${i + 1}. ${escapeHtml(q.question)}</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${q.options.map((opt, oi) => `
                  <button onclick="window.BIWA_APP.answerToeflDrill('${q.id}', ${oi}, ${q.answerIndex}, '${escapeHtml(q.explain).replace(/'/g, "\\'")}')" class="text-left px-3 py-2 rounded-xl border border-pink-100 hover:bg-babyPink text-xs font-bold">${String.fromCharCode(65 + oi)}. ${escapeHtml(opt)}</button>
                `).join('')}
              </div>
              <div id="tdrill-${q.id}" class="text-xs hidden"></div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (ui.activeToeflTab === 'sim') {
      body = `
        <div class="candy-card p-6 space-y-4 max-w-3xl">
          <h2 class="text-xl font-candy font-bold">Simulasi TOEFL ITP Level 1 🎓</h2>
          <p class="text-sm text-cocoa/80">Format 3 Section berurutan dengan timer terpisah. Setelah waktu section habis atau berlanjut ke section berikutnya, Anda tidak bisa kembali ke section sebelumnya.</p>
          <div class="overflow-x-auto">
            <table class="w-full text-xs border border-pink-100 rounded-xl overflow-hidden">
              <thead class="bg-babyPink text-cocoa font-extrabold">
                <tr><th class="p-2.5 text-left">Section</th><th class="p-2.5">Format Resmi ITP</th><th class="p-2.5">Waktu Resmi</th></tr>
              </thead>
              <tbody class="divide-y divide-pink-100 bg-white">
                <tr><td class="p-2.5 font-bold">1. Listening Comprehension</td><td class="p-2.5 text-center">50 soal</td><td class="p-2.5 text-center">35 menit</td></tr>
                <tr><td class="p-2.5 font-bold">2. Structure & Written Expression</td><td class="p-2.5 text-center">40 soal</td><td class="p-2.5 text-center">25 menit</td></tr>
                <tr><td class="p-2.5 font-bold">3. Reading Comprehension</td><td class="p-2.5 text-center">50 soal</td><td class="p-2.5 text-center">55 menit</td></tr>
              </tbody>
            </table>
          </div>
          <div class="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <strong>Catatan Transparan:</strong> Bank soal simulasi bawaan berisi sampel soal terkurasi tiap section (Listening, Structure/WE, Reading) dengan timer proporsional/penuh & konversi ke skala estimasi 310–677. Skor adalah <strong>estimasi latihan, bukan skor resmi ETS</strong>.
          </div>
          <button onclick="window.BIWA_APP.startToeflSimulation()" class="candy-btn px-6 py-3 bg-strawberry hover:bg-strawberryDark text-white text-sm shadow">Mulai Simulasi Sekarang 🚀</button>
        </div>
      `;
    } else {
      body = `
        <div class="space-y-4">
          <div class="candy-card p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="font-extrabold text-base">🎯 Progres Menuju Target Skor ${state.profile.targetToefl}</h3>
              <span class="text-xs font-bold px-3 py-1 rounded-full bg-lavender text-lavenderText">Estimasi Latihan (Non-Resmi ETS)</span>
            </div>
            <div class="text-3xl font-candy font-bold text-strawberryDark">${latest ? `${latest.totalScore} / 677` : 'Belum ada simulasi'}</div>
            <div class="w-full h-3 bg-pink-100 rounded-full overflow-hidden">
              <div class="h-full bg-gradient-to-r from-strawberry to-lavenderText" style="width:${Math.max(5, targetPct)}%"></div>
            </div>
          </div>
          <div class="candy-card p-5 space-y-2">
            <h3 class="font-extrabold text-base">Riwayat Simulasi TOEFL</h3>
            ${state.toefl.history.length ? state.toefl.history.map((h) => `
              <div class="p-3 rounded-2xl bg-blush flex flex-wrap items-center justify-between gap-2 text-xs">
                <div><strong>${new Date(h.date).toLocaleString('id-ID')}</strong> · L:${h.s1} | S:${h.s2} | R:${h.s3}</div>
                <div class="font-extrabold text-strawberryDark text-sm">Skor: ${h.totalScore}</div>
              </div>
            `).join('') : '<p class="text-xs text-cocoa/60">Belum ada riwayat simulasi.</p>'}
          </div>
        </div>
      `;
    }

    return `
      <div class="space-y-5">
        <div class="candy-card p-5 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-white to-lavender/50">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 shrink-0">${DATA.MASCOT_SVGS.usagi}</div>
            <div>
              <h1 class="text-2xl font-candy font-bold">TOEFL ITP Preparation 🎓</h1>
              <p class="text-xs font-bold text-cocoa/70">Target Skor: ${state.profile.targetToefl} · Listening, Structure/WE, & Reading</p>
            </div>
          </div>
          <button onclick="window.BIWA_APP.toggleAIDrawer(true)" class="candy-btn px-4 py-2 bg-strawberry text-white text-xs">🎀 Tanya AI TOEFL</button>
        </div>

        <div class="flex flex-wrap gap-2">
          ${tabs.map((t) => `
            <button onclick="window.BIWA_APP.setToeflTab('${t.id}')" class="candy-btn px-4 py-2 text-xs ${
              ui.activeToeflTab === t.id ? 'bg-strawberry text-white' : 'bg-white border border-pink-200 text-cocoa'
            }">${t.label}</button>
          `).join('')}
        </div>

        ${body}
      </div>
    `;
  }

  function renderToeflSimulation() {
    const sim = ui.activeToeflSim;
    const secNames = ['Listening Comprehension', 'Structure & Written Expression', 'Reading Comprehension'];
    const secKeys = ['listening', 'structure', 'reading'];
    const curKey = secKeys[sim.sectionIndex];
    const items = DATA.TOEFL_BANK[curKey];

    return `
      <div class="max-w-4xl mx-auto space-y-4">
        <div class="candy-card p-4 flex flex-wrap items-center justify-between gap-2 bg-white">
          <div>
            <div class="text-xs font-bold text-lavenderText">Section ${sim.sectionIndex + 1} dari 3 (Terkunci saat lanjut)</div>
            <h2 class="text-lg font-candy font-bold">${secNames[sim.sectionIndex]}</h2>
          </div>
          <div class="px-4 py-2 rounded-2xl bg-babyPink text-strawberryDark font-extrabold">
            ⏰ <span id="toefl-sim-timer">${formatMMSS(sim.remainingSec)}</span>
          </div>
        </div>

        <div class="space-y-4">
          ${items.map((q, idx) => {
            const ansKey = `${curKey}-${idx}`;
            const chosen = sim.answers[ansKey];
            return `
              <div class="candy-card p-5 space-y-3">
                ${q.speaker1 ? `<button onclick="window.BIWA_APP.playToeflAudio('${q.id}')" class="px-3 py-1.5 rounded-full bg-babyPink text-strawberryDark text-xs font-bold">🔊 Putar Audio Soal ${idx + 1}</button>` : ''}
                ${q.passage ? `<div class="p-3 rounded-2xl bg-blush text-xs leading-relaxed">${escapeHtml(q.passage)}</div>` : ''}
                <p class="text-sm font-bold">${idx + 1}. ${escapeHtml(q.question)}</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  ${q.options.map((opt, oi) => `
                    <button onclick="window.BIWA_APP.selectSimAnswer('${ansKey}', ${oi})" class="text-left px-3 py-2.5 rounded-xl border-2 text-xs font-bold ${
                      chosen === oi ? 'bg-babyPink border-strawberry text-strawberryDark' : 'bg-white border-pink-100'
                    }">${String.fromCharCode(65 + oi)}. ${escapeHtml(opt)}</button>
                  `).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="flex justify-end gap-2">
          <button onclick="window.BIWA_APP.cancelToeflSim()" class="candy-btn px-4 py-2.5 bg-white border border-pink-200 text-xs">Batalkan</button>
          <button onclick="window.BIWA_APP.nextToeflSimSection()" class="candy-btn px-5 py-2.5 bg-strawberry text-white text-sm">
            ${sim.sectionIndex < 2 ? 'Kunci & Lanjut ke Section Berikutnya →' : 'Selesaikan Simulasi & Lihat Skor 🎯'}
          </button>
        </div>
      </div>
    `;
  }

  // ==================== AI QUIZ GENERATOR (PDF / WORD / TEXT) ====================
  function renderAIQuizGeneratorPage() {
    const aiReady = SVC.isAIConfigured(cloudConfig);
    return `
      <div class="max-w-4xl mx-auto space-y-5">
        <div class="candy-card p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 class="text-2xl font-candy font-bold">Create Quiz with AI ✨</h1>
            <p class="text-xs text-cocoa/75 mt-1">Upload PDF, Word (.docx), atau paste soal/materi untuk diubah menjadi kuis interaktif.</p>
          </div>
          <span class="text-xs font-extrabold px-3 py-1.5 rounded-full ${aiReady ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}">
            ${aiReady ? '🟢 AI API Terhubung' : '🟡 AI API Belum Diatur (Mode Smart Parser Lokal aktif)'}
          </span>
        </div>

        <div class="candy-card p-5 space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="text-xs font-bold">Simpan ke Kelas</label>
              <select id="gen-class" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm">
                ${state.classes.map((c) => `<option value="${c.id}">${escapeHtml(c.title)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="text-xs font-bold">Mode Pembuatan</label>
              <select id="gen-mode" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm">
                <option value="preserve">Gunakan Soal Asli dari Teks (Pertahankan redaksi & kunci)</option>
                <option value="generate">Generate Soal Baru dari Materi (AI)</option>
              </select>
            </div>
            <div>
              <label class="text-xs font-bold">Jenis Soal</label>
              <select id="gen-qtype" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm">
                <option value="mixed">Campuran (PG, True/False, Isian)</option>
                <option value="mcq">Pilihan Ganda</option>
                <option value="tf">True / False</option>
              </select>
            </div>
            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="text-xs font-bold">Jumlah</label>
                <input id="gen-count" type="number" min="1" max="50" value="5" class="w-full mt-1 px-2.5 py-2 rounded-xl border border-pink-200 text-sm"/>
              </div>
              <div>
                <label class="text-xs font-bold">Sulit</label>
                <select id="gen-diff" class="w-full mt-1 px-2 py-2 rounded-xl border border-pink-200 text-xs">
                  <option>Mudah</option><option selected>Sedang</option><option>Sulit</option>
                </select>
              </div>
              <div>
                <label class="text-xs font-bold">Menit</label>
                <input id="gen-timer" type="number" min="1" value="15" class="w-full mt-1 px-2.5 py-2 rounded-xl border border-pink-200 text-sm"/>
              </div>
            </div>
          </div>

          <div>
            <label class="text-xs font-bold block mb-1">Upload PDF / Word (.docx) / TXT</label>
            <input type="file" accept=".pdf,.docx,.txt,.md" onchange="window.BIWA_APP.handleQuizFileUpload(this)" class="block w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-babyPink file:text-strawberryDark file:font-bold"/>
            <div id="gen-file-status" class="text-xs text-lavenderText font-bold mt-1"></div>
          </div>

          <div>
            <label class="text-xs font-bold block mb-1">Atau Copy-Paste Teks Soal / Materi Pembelajaran</label>
            <textarea id="gen-source-text" rows="6" placeholder="Tempel soal bernomor (1. ... A. ... B. ... Kunci: A) atau materi kuliah..." class="w-full px-3 py-2.5 rounded-2xl border border-pink-200 text-sm"></textarea>
          </div>

          <div class="flex flex-wrap gap-2">
            <button onclick="window.BIWA_APP.runQuizGenerator()" class="candy-btn px-5 py-2.5 bg-strawberry hover:bg-strawberryDark text-white text-sm">✨ Proses & Preview Soal</button>
          </div>
        </div>

        ${ui.aiGeneratorPreview ? `
          <div class="candy-card p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-extrabold text-lg">Preview Hasil (${ui.aiGeneratorPreview.questions.length} soal)</h2>
              <button onclick="window.BIWA_APP.saveGeneratedQuiz()" class="candy-btn px-5 py-2 bg-emerald-500 text-white text-sm">💾 Simpan Kuis ke Kelas</button>
            </div>
            <input id="gen-quiz-title" value="${escapeHtml(ui.aiGeneratorPreview.title)}" class="w-full px-3 py-2 rounded-xl border border-pink-200 font-bold text-sm"/>
            ${ui.aiGeneratorPreview.questions.map((q, i) => `
              <div class="p-3.5 rounded-2xl bg-blush border border-pink-100 space-y-1.5">
                <div class="flex justify-between text-xs font-bold">
                  <span>#${i + 1} ${q.needsVerification ? '<span class="text-amber-700">(⚠️ Perlu Verifikasi Kunci)</span>' : ''}</span>
                  <button onclick="window.BIWA_APP.removePreviewQ(${i})" class="text-rose-600">Hapus</button>
                </div>
                <input value="${escapeHtml(q.question)}" onchange="window.BIWA_APP.editPreviewQ(${i}, this.value)" class="w-full px-2.5 py-1.5 rounded-xl border border-pink-200 text-xs font-bold"/>
                <div class="text-xs text-cocoa/80">${(q.options || []).map((o, oi) => `${oi === q.answerIndex ? '✅ ' : ''}${String.fromCharCode(65 + oi)}. ${escapeHtml(o)}`).join(' | ')}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  // ==================== AI TUTOR PAGE & DRAWER ====================
  function renderAIChatBox() {
    const aiReady = SVC.isAIConfigured(cloudConfig);
    return `
      <div class="flex flex-col h-full">
        <div class="flex items-center justify-between pb-3 border-b border-pink-100">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8">${DATA.MASCOT_SVGS.momonga}</div>
            <div>
              <div class="font-extrabold text-sm">Tanya AI Tutor 🎀</div>
              <div class="text-[11px] ${aiReady ? 'text-emerald-600' : 'text-amber-700'} font-bold">${aiReady ? 'Terhubung ke AI API' : 'Butuh Konfigurasi API di Settings'}</div>
            </div>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto py-3 space-y-2.5 max-h-[55vh]">
          ${ui.aiMessages.map((m) => `
            <div class="flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}">
              <div class="max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs whitespace-pre-wrap leading-relaxed ${
                m.role === 'user' ? 'bg-strawberry text-white' : 'bg-blush border border-pink-100 text-cocoa'
              }">${escapeHtml(m.content)}</div>
            </div>
          `).join('')}
          ${ui.aiLoading ? '<div class="text-xs font-bold text-lavenderText animate-pulse">AI sedang berpikir... ✨</div>' : ''}
        </div>
        <div class="pt-2 space-y-2 border-t border-pink-100">
          <div class="flex flex-wrap gap-1.5">
            ${['Kasih petunjuk tanpa bocorkan jawaban', 'Jelaskan dengan bahasa sederhana', 'Berikan contoh industri pangan'].map((chip) => `
              <button onclick="window.BIWA_APP.askAI('${chip}')" class="text-[11px] px-2.5 py-1 rounded-full bg-pink-50 hover:bg-babyPink text-cocoa font-bold">${chip}</button>
            `).join('')}
          </div>
          <form onsubmit="event.preventDefault(); const inp=this.querySelector('input'); window.BIWA_APP.askAI(inp.value); inp.value='';" class="flex gap-2">
            <input type="text" placeholder="Tanyakan materi apa saja..." class="flex-1 px-3 py-2 rounded-xl border border-pink-200 text-xs focus:outline-none focus:ring-2 focus:ring-strawberry"/>
            <button type="submit" class="candy-btn px-4 py-2 bg-strawberry text-white text-xs">Kirim</button>
          </form>
        </div>
      </div>
    `;
  }

  function renderAITutorPage() {
    return `
      <div class="max-w-3xl mx-auto candy-card p-6 min-h-[75vh] flex flex-col">
        ${renderAIChatBox()}
      </div>
    `;
  }

  // ==================== BIWA POMODORO ====================
  function renderPomodoroPage() {
    const p = state.pomodoro;
    const display = p.mode === 'stopwatch' ? formatMMSS(p.stopwatchElapsedSec) : formatMMSS(p.remainingSec);
    return `
      <div class="max-w-3xl mx-auto space-y-5">
        <div class="candy-card p-6 text-center space-y-5 bg-gradient-to-b from-white to-blush">
          <div class="w-20 h-20 mx-auto float-buddy">${DATA.MASCOT_SVGS.chiikawa}</div>
          <h1 class="text-2xl font-candy font-bold">BIWA Pomodoro Study Timer 🍅</h1>
          <div class="flex flex-wrap justify-center gap-2">
            ${[['focus', `Focus (${p.focusMin}m)`], ['short', `Short Break (${p.shortMin}m)`], ['long', `Long Break (${p.longMin}m)`], ['stopwatch', 'Stopwatch']].map(([id, lbl]) => `
              <button onclick="window.BIWA_APP.setPomoMode('${id}')" class="candy-btn px-3.5 py-1.5 text-xs ${p.mode === id ? 'bg-strawberry text-white' : 'bg-white border border-pink-200'}">${lbl}</button>
            `).join('')}
          </div>
          <div id="main-pomo-time" class="text-6xl font-candy font-bold text-strawberryDark">${display}</div>
          <div class="flex justify-center items-center gap-2">
            <label class="text-xs font-bold">Kategori:</label>
            <select onchange="window.BIWA_APP.setPomoCategory(this.value)" class="px-3 py-1.5 rounded-xl border border-pink-200 text-xs font-bold">
              ${['My Classes', 'Mandarin Learning', 'TOEFL ITP'].map((c) => `<option ${p.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="flex justify-center gap-3">
            <button onclick="window.BIWA_APP.togglePomodoro()" class="candy-btn px-6 py-3 bg-strawberry text-white text-sm">${p.running ? '⏸ Pause' : '▶ Start / Resume'}</button>
            <button onclick="window.BIWA_APP.resetPomodoro()" class="candy-btn px-5 py-3 bg-white border border-pink-200 text-sm">🔄 Reset</button>
          </div>
          <div class="text-xs font-bold text-cocoa/70">Sesi Fokus Selesai: ${p.completedFocusCount} (Long break otomatis tiap 4 sesi)</div>
        </div>

        <div class="candy-card p-5 grid grid-cols-3 gap-3">
          <div><label class="text-xs font-bold">Focus (menit)</label><input type="number" min="1" value="${p.focusMin}" onchange="window.BIWA_APP.updatePomoDuration('focusMin', this.value)" class="w-full mt-1 px-3 py-1.5 rounded-xl border border-pink-200 text-sm"/></div>
          <div><label class="text-xs font-bold">Short Break</label><input type="number" min="1" value="${p.shortMin}" onchange="window.BIWA_APP.updatePomoDuration('shortMin', this.value)" class="w-full mt-1 px-3 py-1.5 rounded-xl border border-pink-200 text-sm"/></div>
          <div><label class="text-xs font-bold">Long Break</label><input type="number" min="1" value="${p.longMin}" onchange="window.BIWA_APP.updatePomoDuration('longMin', this.value)" class="w-full mt-1 px-3 py-1.5 rounded-xl border border-pink-200 text-sm"/></div>
        </div>
      </div>
    `;
  }

  // ==================== PERSONAL NOTES ====================
  function renderNotesPage() {
    const filtered = state.notes.filter((n) => {
      const matchCat = ui.notesFilter === 'Semua' || (ui.notesFilter === 'Favorit' ? n.favorite : n.category === ui.notesFilter);
      const q = ui.notesSearch.toLowerCase();
      return matchCat && (n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q));
    });
    const active = state.notes.find((n) => n.id === ui.selectedNoteId) || filtered[0] || null;
    const bgMap = { pink: 'bg-babyPink/50', lavender: 'bg-lavender/50', peach: 'bg-peach/50', white: 'bg-white' };

    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h1 class="text-2xl font-candy font-bold">Personal Notes 📒</h1>
          <button onclick="window.BIWA_APP.createNote()" class="candy-btn px-4 py-2 bg-strawberry text-white text-xs">+ Catatan Baru</button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div class="candy-card p-4 space-y-3">
            <input type="text" value="${escapeHtml(ui.notesSearch)}" oninput="window.BIWA_APP.setNotesSearch(this.value)" placeholder="Cari catatan..." class="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs"/>
            <div class="flex flex-wrap gap-1">
              ${['Semua', 'Favorit', 'My Classes', 'Mandarin', 'TOEFL', 'Personal'].map((c) => `
                <button onclick="window.BIWA_APP.setNotesFilter('${c}')" class="px-2.5 py-1 rounded-full text-[11px] font-bold ${ui.notesFilter === c ? 'bg-strawberry text-white' : 'bg-pink-50'}">${c}</button>
              `).join('')}
            </div>
            <div class="space-y-2 max-h-[55vh] overflow-y-auto">
              ${filtered.map((n) => `
                <div onclick="window.BIWA_APP.selectNote('${n.id}')" class="p-3 rounded-2xl border cursor-pointer ${active?.id === n.id ? 'border-strawberry bg-babyPink/60' : 'border-pink-100 bg-white'}">
                  <div class="flex justify-between text-xs font-extrabold"><span>${escapeHtml(n.title)}</span><span>${n.favorite ? '💖' : ''}</span></div>
                  <div class="text-[11px] text-cocoa/60 mt-0.5">${n.category}</div>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="lg:col-span-2 candy-card p-5 ${bgMap[active?.color || 'white']}">
            ${active ? `
              <div class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <input value="${escapeHtml(active.title)}" oninput="window.BIWA_APP.updateNote('${active.id}', 'title', this.value)" class="flex-1 text-lg font-extrabold bg-transparent border-b border-pink-200 focus:outline-none"/>
                  <div class="flex gap-1.5">
                    <button onclick="window.BIWA_APP.updateNote('${active.id}', 'favorite', ${!active.favorite})" class="px-2.5 py-1 rounded-xl bg-white text-xs">${active.favorite ? '💖' : '🤍'}</button>
                    <button onclick="window.BIWA_APP.deleteNote('${active.id}')" class="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-600 text-xs">Hapus</button>
                  </div>
                </div>
                <div class="flex flex-wrap gap-2 text-xs">
                  <select onchange="window.BIWA_APP.updateNote('${active.id}', 'category', this.value)" class="px-2.5 py-1 rounded-xl bg-white border border-pink-200">
                    ${['My Classes', 'Mandarin', 'TOEFL', 'Personal'].map((c) => `<option ${active.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                  </select>
                  <select onchange="window.BIWA_APP.updateNote('${active.id}', 'color', this.value)" class="px-2.5 py-1 rounded-xl bg-white border border-pink-200">
                    ${[['white', 'Putih'], ['pink', 'Pink'], ['lavender', 'Lavender'], ['peach', 'Peach']].map(([v, l]) => `<option value="${v}" ${active.color === v ? 'selected' : ''}>${l}</option>`).join('')}
                  </select>
                  <button onclick="window.BIWA_APP.appendNoteSnippet('${active.id}', '\\n- [ ] ')" class="px-2.5 py-1 rounded-xl bg-white border border-pink-200 font-bold">+ Checklist</button>
                  <button onclick="window.BIWA_APP.appendNoteSnippet('${active.id}', '\\n• ')" class="px-2.5 py-1 rounded-xl bg-white border border-pink-200 font-bold">+ Bullet</button>
                </div>
                <textarea oninput="window.BIWA_APP.updateNote('${active.id}', 'content', this.value)" rows="12" class="w-full p-3 rounded-2xl bg-white/80 border border-pink-100 text-sm leading-relaxed focus:outline-none">${escapeHtml(active.content)}</textarea>
                <div class="text-[11px] text-cocoa/60 font-bold">✅ Autosave aktif · Terakhir diubah: ${new Date(active.updatedAt).toLocaleString('id-ID')}</div>
              </div>
            ` : '<p class="text-sm text-cocoa/60">Pilih atau buat catatan baru.</p>'}
          </div>
        </div>
      </div>
    `;
  }

  // ==================== PROGRESS & STATISTICS ====================
  function renderStatsPage() {
    const attempts = state.quizHistory.length;
    const avg = attempts ? Math.round(state.quizHistory.reduce((a, h) => a + h.percent, 0) / attempts) : 0;
    return `
      <div class="space-y-5">
        <h1 class="text-2xl font-candy font-bold">Progress & Statistics 📊</h1>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="candy-card p-5"><div class="text-3xl font-extrabold text-strawberryDark">${attempts}</div><div class="text-xs font-bold text-cocoa/70 mt-1">Percobaan Kuis</div></div>
          <div class="candy-card p-5"><div class="text-3xl font-extrabold text-strawberryDark">${avg}%</div><div class="text-xs font-bold text-cocoa/70 mt-1">Rata-rata Nilai</div></div>
          <div class="candy-card p-5"><div class="text-3xl font-extrabold text-lavenderText">${state.mandarin.xp} XP</div><div class="text-xs font-bold text-cocoa/70 mt-1">Mandarin XP</div></div>
        </div>

        <div class="candy-card p-5 space-y-3">
          <h2 class="font-extrabold text-base">Progres Per Kelas</h2>
          ${state.classes.map((c) => {
            const p = getClassProgress(c);
            return `
              <div>
                <div class="flex justify-between text-xs font-bold mb-1"><span>${escapeHtml(c.title)}</span><span>${p}%</span></div>
                <div class="w-full h-2.5 bg-pink-100 rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-strawberry to-lavenderText" style="width:${p}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="candy-card p-5 space-y-2.5">
          <h2 class="font-extrabold text-base">Riwayat Pengerjaan Kuis</h2>
          ${state.quizHistory.length ? state.quizHistory.slice(0, 15).map((h) => `
            <div class="p-3 rounded-2xl bg-blush flex items-center justify-between text-xs">
              <div><strong>${escapeHtml(h.quizTitle)}</strong><div class="text-cocoa/60">${new Date(h.date).toLocaleString('id-ID')} · ${h.correct}/${h.total}</div></div>
              <span class="font-extrabold text-strawberryDark text-sm">${h.percent}%</span>
            </div>
          `).join('') : '<p class="text-xs text-cocoa/60">Belum ada riwayat pengerjaan.</p>'}
        </div>
      </div>
    `;
  }

  // ==================== SETTINGS & INTEGRATIONS ====================
  function renderSettingsPage() {
    return `
      <div class="max-w-3xl mx-auto space-y-5">
        <h1 class="text-2xl font-candy font-bold">Settings & Cloud Sync ⚙️</h1>

        <div class="candy-card p-5 space-y-3">
          <h2 class="font-extrabold text-base">Profil Belajar</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label class="text-xs font-bold">Nama Tampilan</label><input value="${escapeHtml(state.profile.displayName)}" onchange="window.BIWA_APP.updateProfile('displayName', this.value)" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm"/></div>
            <div><label class="text-xs font-bold">URL Foto Profil (opsional)</label><input value="${escapeHtml(state.profile.avatarUrl)}" onchange="window.BIWA_APP.updateProfile('avatarUrl', this.value)" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm"/></div>
            <div><label class="text-xs font-bold">Target Belajar Harian (menit)</label><input type="number" value="${state.profile.dailyGoalMinutes}" onchange="window.BIWA_APP.updateProfile('dailyGoalMinutes', Number(this.value))" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm"/></div>
            <div><label class="text-xs font-bold">Target Skor TOEFL</label><input type="number" value="${state.profile.targetToefl}" onchange="window.BIWA_APP.updateProfile('targetToefl', Number(this.value))" class="w-full mt-1 px-3 py-2 rounded-xl border border-pink-200 text-sm"/></div>
          </div>
        </div>

        <div class="candy-card p-5 space-y-3">
          <h2 class="font-extrabold text-base">☁️ Supabase Cloud Database (Sinkron Antar Perangkat)</h2>
          <p class="text-xs text-cocoa/70">Masukkan URL & Anon Key project Supabase Anda (lihat file <code>supabase-schema.sql</code>) agar login & cloud sync aktif di HP dan PC.</p>
          <input id="cfg-sb-url" value="${escapeHtml(cloudConfig.supabaseUrl || '')}" placeholder="https://xxxx.supabase.co" class="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs"/>
          <input id="cfg-sb-key" value="${escapeHtml(cloudConfig.supabaseKey || '')}" placeholder="Supabase Anon Public Key" class="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs"/>
          <h2 class="font-extrabold text-base pt-2">🤖 Konfigurasi AI API (AI Tutor & Quiz Generator)</h2>
          <input id="cfg-ai-endpoint" value="${escapeHtml(cloudConfig.aiEndpoint || '')}" placeholder="Supabase Edge Function URL (Disarankan, mis: https://xxxx.supabase.co/functions/v1/biwa-ai)" class="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs"/>
          <input id="cfg-gemini-key" type="password" value="${escapeHtml(cloudConfig.geminiKey || '')}" placeholder="Atau Gemini API Key pribadi (hanya disimpan lokal di browser ini)" class="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs"/>
          <button onclick="window.BIWA_APP.saveCloudSettings()" class="candy-btn px-5 py-2.5 bg-strawberry text-white text-xs">Simpan Konfigurasi & Hubungkan</button>
        </div>

        <div class="candy-card p-5 space-y-3">
          <h2 class="font-extrabold text-base">🎀 Kustomisasi URL Stiker / Meme Motivasi Chiikawa Sendiri</h2>
          <p class="text-xs text-cocoa/70">Tambahkan link gambar meme/stiker milik Anda pribadi (1 URL per baris) untuk tampil di halaman Reward Motivasi.</p>
          <textarea onchange="window.BIWA_APP.updateCustomMemes(this.value)" rows="3" placeholder="https://..." class="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs">${escapeHtml((state.profile.customMemeUrls || []).join('\n'))}</textarea>
        </div>
      </div>
    `;
  }

  // ==================== MODALS: MOTIVATION, AUTH, QUICK NOTES, AI DRAWER ====================
  function renderMotivationModal() {
    if (!ui.motivationModal) return '';
    const card = DATA.MOTIVATION_CARDS[ui.motivationModal.cardIndex % DATA.MOTIVATION_CARDS.length];
    const customImgs = state.profile.customMemeUrls || [];
    const customImg = customImgs.length ? customImgs[ui.motivationModal.cardIndex % customImgs.length] : null;
    return `
      <div class="fixed inset-0 z-50 bg-cocoa/40 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="candy-card max-w-md w-full p-6 text-center space-y-4 bg-gradient-to-b from-white to-blush">
          <div class="text-xs font-extrabold px-3 py-1 rounded-full bg-babyPink text-strawberryDark inline-block">✨ Chiikawa Study Reward ✨</div>
          ${customImg ? `<img src="${escapeHtml(customImg)}" class="w-48 h-48 object-contain mx-auto rounded-2xl border border-pink-200 bg-white"/>` : `<div class="w-28 h-28 mx-auto float-buddy">${DATA.MASCOT_SVGS[card.mascot]}</div>`}
          <blockquote class="text-lg font-candy font-bold text-strawberryDark">"${escapeHtml(card.english)}"</blockquote>
          <p class="text-xs font-bold text-cocoa/80">${escapeHtml(card.indonesian)}</p>
          <div class="p-3 rounded-2xl bg-white border border-pink-100 text-xs text-left">📘 <strong>Kosakata:</strong> ${escapeHtml(card.vocab)}</div>
          <div class="flex flex-wrap justify-center gap-2">
            <button onclick="window.BIWA_APP.nextMotivation()" class="candy-btn px-4 py-2 bg-lavender text-lavenderText text-xs">Next Meme 🔄</button>
            <button onclick="window.BIWA_APP.saveFavMotivation('${card.id}')" class="candy-btn px-4 py-2 bg-white border border-pink-200 text-xs">${state.favoriteMotivations.includes(card.id) ? '💖 Tersimpan' : '🤍 Favorit'}</button>
            <button onclick="window.BIWA_APP.closeMotivation()" class="candy-btn px-5 py-2 bg-strawberry text-white text-xs">Continue Learning →</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderAuthModal() {
    if (!ui.authModalOpen) return '';
    return `
      <div class="fixed inset-0 z-50 bg-cocoa/40 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="candy-card max-w-md w-full p-6 space-y-4">
          <div class="flex justify-between items-center">
            <h2 class="text-xl font-candy font-bold">Akun & Cloud Sync ☁️</h2>
            <button onclick="window.BIWA_APP.closeAuth()" class="text-lg">✕</button>
          </div>
          ${!SVC.getSupabase() ? `<div class="p-3 rounded-xl bg-amber-50 text-xs text-amber-800">Isi Supabase URL & Key di menu <strong>Settings</strong> terlebih dahulu untuk mengaktifkan Login Cloud.</div>` : ''}
          ${currentUser ? `
            <div class="p-3 rounded-2xl bg-blush text-xs space-y-1">
              <div><strong>Email:</strong> ${escapeHtml(currentUser.email)}</div>
              <div><strong>User ID:</strong> ${escapeHtml(currentUser.id)}</div>
            </div>
            <button onclick="window.BIWA_APP.logoutSupabase()" class="w-full candy-btn py-2.5 bg-rose-500 text-white text-sm">Logout</button>
          ` : `
            <div class="space-y-2.5">
              <input id="auth-email" type="email" placeholder="Email" class="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm"/>
              <input id="auth-pass" type="password" placeholder="Password (min 6 karakter)" class="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm"/>
              <div class="grid grid-cols-2 gap-2">
                <button onclick="window.BIWA_APP.loginSupabase()" class="candy-btn py-2.5 bg-strawberry text-white text-xs">Login</button>
                <button onclick="window.BIWA_APP.registerSupabase()" class="candy-btn py-2.5 bg-lavender text-lavenderText text-xs">Register Baru</button>
              </div>
              <button onclick="window.BIWA_APP.loginGoogle()" class="w-full candy-btn py-2 bg-white border border-pink-200 text-xs">🌐 Login dengan Google</button>
              <button onclick="window.BIWA_APP.forgotPassword()" class="w-full text-xs text-lavenderText font-bold hover:underline">Lupa Password?</button>
              <div id="auth-msg" class="text-xs font-bold text-strawberryDark"></div>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderAIDrawer() {
    if (!ui.aiDrawerOpen) return '';
    return `
      <div class="fixed inset-0 z-50 flex justify-end bg-cocoa/30 backdrop-blur-[1px]">
        <div class="w-full max-w-md bg-white h-full p-5 shadow-2xl flex flex-col">
          <div class="flex justify-end mb-1"><button onclick="window.BIWA_APP.toggleAIDrawer(false)" class="text-xs font-bold px-3 py-1 rounded-full bg-pink-50">✕ Tutup</button></div>
          <div class="flex-1 overflow-hidden">${renderAIChatBox()}</div>
        </div>
      </div>
    `;
  }

  function renderQuickNotesDrawer() {
    if (!ui.quickNotesOpen) return '';
    return `
      <div class="fixed bottom-4 right-4 z-50 w-80 candy-card p-4 shadow-2xl space-y-2 border-2 border-pink-200">
        <div class="flex justify-between items-center">
          <span class="text-xs font-extrabold text-strawberryDark">📒 Quick Note (Autosave)</span>
          <button onclick="window.BIWA_APP.toggleQuickNotes()" class="text-xs">✕</button>
        </div>
        <input id="qn-title" placeholder="Judul catatan..." class="w-full px-2.5 py-1.5 rounded-xl border border-pink-200 text-xs font-bold"/>
        <textarea id="qn-body" rows="4" placeholder="Tulis poin penting saat belajar..." class="w-full px-2.5 py-1.5 rounded-xl border border-pink-200 text-xs"></textarea>
        <button onclick="window.BIWA_APP.saveQuickNote()" class="w-full candy-btn py-2 bg-strawberry text-white text-xs">Simpan ke My Notes</button>
      </div>
    `;
  }

  // ==================== MAIN RENDER ====================
  function render() {
    const { page, param } = getRoute();
    let content = '';
    if (page === 'dashboard') content = renderDashboard();
    else if (page === 'classes') content = renderClassesPage();
    else if (page === 'class') content = renderClassDetailPage(param);
    else if (page === 'all-quizzes') content = renderAllQuizzesPage();
    else if (page === 'play') content = renderQuizPlayPage(param);
    else if (page === 'mandarin') content = renderMandarinPage();
    else if (page === 'toefl') content = renderToeflPage();
    else if (page === 'ai-tutor') content = renderAITutorPage();
    else if (page === 'ai-quiz') content = renderAIQuizGeneratorPage();
    else if (page === 'pomodoro') content = renderPomodoroPage();
    else if (page === 'notes') content = renderNotesPage();
    else if (page === 'stats') content = renderStatsPage();
    else if (page === 'settings') content = renderSettingsPage();
    else content = renderDashboard();

    document.getElementById('app').innerHTML = `
      <div class="min-h-screen flex">
        ${renderSidebar()}
        <div class="flex-1 lg:ml-64 flex flex-col min-w-0">
          ${renderTopBar()}
          <main class="p-4 sm:p-6 lg:p-8 flex-1">${content}</main>
        </div>
      </div>
      ${renderAIDrawer()}
      ${renderQuickNotesDrawer()}
      ${renderMotivationModal()}
      ${renderAuthModal()}
    `;
    updateSyncBadge();
  }

  // ==================== PUBLIC API HANDLERS ====================
  window.BIWA_APP = {
    go: navigate,
    toggleSidebar: (v) => { ui.mobileSidebarOpen = v; render(); },
    setSearch: (v) => { ui.searchQuery = v; render(); },
    installPWA: async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      render();
    },

    // Class & Quiz CRUD
    createClassPrompt: () => {
      const title = prompt('Nama Kelas / Mata Kuliah baru:');
      if (!title) return;
      const desc = prompt('Deskripsi singkat kelas:') || 'Kelas pembelajaran pribadi';
      state.classes.push({ id: 'cls-' + Date.now(), title, description: desc, quizzes: [], createdAt: new Date().toISOString() });
      saveState();
      render();
    },
    editClassPrompt: (id) => {
      const cls = state.classes.find((c) => c.id === id);
      if (!cls) return;
      const t = prompt('Edit nama kelas:', cls.title);
      if (t !== null && t.trim()) cls.title = t.trim();
      const d = prompt('Edit deskripsi:', cls.description);
      if (d !== null) cls.description = d;
      saveState();
      render();
    },
    deleteClass: (id) => {
      if (!confirm('Hapus kelas ini beserta seluruh kuisnya?')) return;
      state.classes = state.classes.filter((c) => c.id !== id);
      saveState();
      render();
    },
    createQuizPrompt: (classId) => {
      const cls = state.classes.find((c) => c.id === classId);
      if (!cls) return;
      const title = prompt('Judul Kuis baru:');
      if (!title) return;
      const qz = {
        id: 'qz-' + Date.now(),
        title,
        description: 'Kuis baru siap diisi soal',
        difficulty: 'Sedang',
        timerMinutes: 15,
        mode: 'practice',
        questions: [{ id: 'q-' + Date.now(), type: 'mcq', question: 'Contoh pertanyaan pertama...', options: ['Opsi A', 'Opsi B', 'Opsi C', 'Opsi D'], answerIndex: 0, explanation: 'Tambahkan pembahasan di sini.' }]
      };
      cls.quizzes.push(qz);
      saveState();
      ui.activeQuizEditor = { classId, quizId: qz.id };
      render();
    },
    duplicateQuiz: (classId, quizId) => {
      const cls = state.classes.find((c) => c.id === classId);
      const qz = cls?.quizzes.find((q) => q.id === quizId);
      if (!qz) return;
      const copy = JSON.parse(JSON.stringify(qz));
      copy.id = 'qz-' + Date.now();
      copy.title += ' (Salinan)';
      cls.quizzes.push(copy);
      saveState();
      render();
    },
    deleteQuiz: (classId, quizId) => {
      if (!confirm('Hapus kuis ini?')) return;
      const cls = state.classes.find((c) => c.id === classId);
      if (cls) cls.quizzes = cls.quizzes.filter((q) => q.id !== quizId);
      saveState();
      render();
    },
    openQuizEditor: (classId, quizId) => { ui.activeQuizEditor = { classId, quizId }; render(); },
    closeQuizEditor: () => { ui.activeQuizEditor = null; render(); },
    updateQuizMeta: (classId, quizId, field, val) => {
      const qz = state.classes.find((c) => c.id === classId)?.quizzes.find((q) => q.id === quizId);
      if (qz) { qz[field] = val; saveState(); }
    },
    addQuestionToQuiz: (classId, quizId) => {
      const qz = state.classes.find((c) => c.id === classId)?.quizzes.find((q) => q.id === quizId);
      if (!qz) return;
      const kind = prompt('Pilih tipe soal: mcq / tf / multi / short', 'mcq') || 'mcq';
      const q = kind === 'tf'
        ? { id: 'q-' + Date.now(), type: 'tf', question: 'Pernyataan Benar/Salah...', options: ['True', 'False'], answerIndex: 0, explanation: '' }
        : kind === 'short'
        ? { id: 'q-' + Date.now(), type: 'short', question: 'Pertanyaan isian singkat...', answerText: 'Jawaban', explanation: '' }
        : { id: 'q-' + Date.now(), type: kind === 'multi' ? 'multi' : 'mcq', question: 'Pertanyaan baru...', options: ['Opsi A', 'Opsi B', 'Opsi C', 'Opsi D'], answerIndex: 0, answerIndices: [0], explanation: '' };
      qz.questions.push(q);
      saveState();
      render();
    },
    moveQuestion: (classId, quizId, idx, dir) => {
      const qz = state.classes.find((c) => c.id === classId)?.quizzes.find((q) => q.id === quizId);
      if (!qz) return;
      const target = idx + dir;
      if (target < 0 || target >= qz.questions.length) return;
      [qz.questions[idx], qz.questions[target]] = [qz.questions[target], qz.questions[idx]];
      saveState();
      render();
    },
    deleteQuestion: (classId, quizId, idx) => {
      const qz = state.classes.find((c) => c.id === classId)?.quizzes.find((q) => q.id === quizId);
      if (qz) { qz.questions.splice(idx, 1); saveState(); render(); }
    },
    updateQuestionField: (classId, quizId, idx, field, val) => {
      const q = state.classes.find((c) => c.id === classId)?.quizzes.find((qz) => qz.id === quizId)?.questions[idx];
      if (q) { q[field] = val; saveState(); }
    },
    updateOptionText: (classId, quizId, idx, oi, val) => {
      const q = state.classes.find((c) => c.id === classId)?.quizzes.find((qz) => qz.id === quizId)?.questions[idx];
      if (q && q.options) { q.options[oi] = val; saveState(); }
    },
    toggleCorrectOption: (classId, quizId, idx, oi) => {
      const q = state.classes.find((c) => c.id === classId)?.quizzes.find((qz) => qz.id === quizId)?.questions[idx];
      if (!q) return;
      if (q.type === 'multi') {
        q.answerIndices = q.answerIndices || [];
        q.answerIndices = q.answerIndices.includes(oi) ? q.answerIndices.filter((x) => x !== oi) : [...q.answerIndices, oi];
      } else {
        q.answerIndex = oi;
      }
      saveState();
    },

    // Quiz Player
    startQuiz,
    answerOption: (qIdx, oi, type) => {
      const s = ui.activeQuizSession;
      if (!s) return;
      if (type === 'multi') {
        const prev = Array.isArray(s.answers[qIdx]) ? s.answers[qIdx] : [];
        s.answers[qIdx] = prev.includes(oi) ? prev.filter((x) => x !== oi) : [...prev, oi];
      } else {
        s.answers[qIdx] = oi;
      }
      render();
    },
    answerShort: (qIdx, val) => {
      if (ui.activeQuizSession) ui.activeQuizSession.answers[qIdx] = val;
    },
    jumpQuiz: (idx) => {
      if (ui.activeQuizSession) { ui.activeQuizSession.currentIndex = idx; render(); }
    },
    submitQuiz: () => submitActiveQuiz(false),

    // Mandarin
    setMandarinTab: (t) => { ui.activeMandarinTab = t; render(); },
    selectMandarinChapter: (id) => { ui.activeMandarinChapter = id; render(); },
    completeMandarinTopic: (id) => {
      if (!state.mandarin.completedTopics.includes(id)) {
        state.mandarin.completedTopics.push(id);
        state.mandarin.xp += 15;
        addStudyMinutes(5);
        saveState();
        render();
      }
    },
    speakZh: (txt) => SVC.speakText(txt, 'zh-CN', 0.85, 1.0),
    toggleFavVocab: (id) => {
      state.mandarin.favoriteVocab = state.mandarin.favoriteVocab.includes(id)
        ? state.mandarin.favoriteVocab.filter((x) => x !== id)
        : [...state.mandarin.favoriteVocab, id];
      saveState();
      render();
    },
    rateVocab: (id, quality) => {
      const prev = state.mandarin.srs[id] || { level: 0 };
      const nextLv = quality === 0 ? 0 : Math.min(5, prev.level + quality);
      const waitMs = quality === 0 ? 1000 * 30 : nextLv * 1000 * 60 * 60 * 12;
      state.mandarin.srs[id] = { level: nextLv, nextReview: Date.now() + waitMs };
      if (quality >= 2) state.mandarin.xp += 10;
      saveState();
      render();
    },
    answerMandarinQuiz: (qid, chosen, correct, explain) => {
      const el = document.getElementById(`mres-${qid}`);
      if (!el) return;
      el.classList.remove('hidden');
      if (chosen === correct) {
        state.mandarin.xp += 5;
        el.innerHTML = `<span class="text-emerald-700 font-bold">✅ Benar! (+5 XP)</span> ${escapeHtml(explain)}`;
      } else {
        if (!state.mandarin.mistakes.includes(qid)) state.mandarin.mistakes.push(qid);
        el.innerHTML = `<span class="text-rose-600 font-bold">❌ Kurang tepat.</span> ${escapeHtml(explain)}`;
      }
      saveState();
    },

    // TOEFL
    setToeflTab: (t) => { ui.activeToeflTab = t; render(); },
    playToeflAudio: (id) => {
      const item = DATA.TOEFL_BANK.listening.find((x) => x.id === id);
      if (item) SVC.speakDialogue(item.speaker1, item.speaker2);
    },
    answerToeflDrill: (qid, chosen, correct, explain) => {
      const el = document.getElementById(`tdrill-${qid}`);
      if (!el) return;
      el.classList.remove('hidden');
      if (chosen === correct) {
        el.innerHTML = `<span class="text-emerald-700 font-bold">✅ Benar!</span> ${escapeHtml(explain)}`;
      } else {
        if (!state.toefl.mistakes.includes(qid)) state.toefl.mistakes.push(qid);
        el.innerHTML = `<span class="text-rose-600 font-bold">❌ Salah.</span> ${escapeHtml(explain)}`;
      }
      saveState();
    },
    startToeflSimulation: () => {
      const durations = [35 * 60, 25 * 60, 55 * 60];
      ui.activeToeflSim = {
        sectionIndex: 0,
        answers: {},
        startedAt: Date.now(),
        remainingSec: durations[0],
        sectionEndTimestamp: Date.now() + durations[0] * 1000
      };
      render();
    },
    selectSimAnswer: (key, oi) => {
      if (ui.activeToeflSim) { ui.activeToeflSim.answers[key] = oi; render(); }
    },
    cancelToeflSim: () => { ui.activeToeflSim = null; render(); },
    nextToeflSimSection: () => advanceToeflSimulationSection(false),

    // AI
    toggleAIDrawer: (v) => { ui.aiDrawerOpen = v; render(); },
    askAI: sendAIMessage,
    handleQuizFileUpload: async (input) => {
      const file = input.files?.[0];
      if (!file) return;
      const statusEl = document.getElementById('gen-file-status');
      if (statusEl) statusEl.textContent = '⏳ Mengekstrak teks dokumen...';
      try {
        const text = await SVC.extractDocumentText(file);
        document.getElementById('gen-source-text').value = text;
        if (statusEl) statusEl.textContent = `✅ Berhasil ekstrak ${text.length} karakter dari ${file.name}`;
      } catch (err) {
        if (statusEl) statusEl.textContent = `❌ ${err.message}`;
      }
    },
    runQuizGenerator: async () => {
      const raw = document.getElementById('gen-source-text')?.value.trim();
      if (!raw) return alert('Tempel teks atau upload file terlebih dahulu.');
      const classId = document.getElementById('gen-class').value;
      const mode = document.getElementById('gen-mode').value;
      const qtype = document.getElementById('gen-qtype').value;
      const count = Number(document.getElementById('gen-count').value) || 5;
      const diff = document.getElementById('gen-diff').value;
      const timer = Number(document.getElementById('gen-timer').value) || 15;

      if (SVC.isAIConfigured(cloudConfig)) {
        try {
          const prompt = `Ubah teks berikut menjadi JSON array berisi tepat maksimal ${count} soal kuis (format JSON murni tanpa markdown). Mode: ${mode === 'preserve' ? 'PERTAHANKAN redaksi soal, pilihan, dan kunci jawaban asli jika teks sudah berisi soal' : 'BUAT soal latihan baru dari materi ini'}. Tipe soal: ${qtype}. Setiap item WAJIB berformat: {"type":"mcq|tf","question":"...","options":["..."],"answerIndex":0,"explanation":"...","needsVerification":false}.\n\nTEKS:\n${raw.slice(0, 12000)}`;
          const resText = await SVC.callAI(cloudConfig, 'Kamu adalah generator kuis JSON akurat.', [{ role: 'user', content: prompt }], 0.2);
          const jsonMatch = resText.match(/\[[\s\S]*\]/);
          if (!jsonMatch) throw new Error('AI tidak mengembalikan format JSON.');
          const qs = JSON.parse(jsonMatch[0]);
          ui.aiGeneratorPreview = { classId, title: 'Kuis AI Baru', difficulty: diff, timerMinutes: timer, questions: qs };
          render();
          return;
        } catch (err) {
          alert(`Gagal memakai AI API (${err.message}). Mencoba Smart Parser lokal...`);
        }
      }

      const localQs = SVC.parseNumberedQuestionsLocally(raw);
      if (!localQs.length) {
        alert('Format soal bernomor tidak terdeteksi oleh Parser Lokal, dan AI API belum dikonfigurasi di Settings.');
        return;
      }
      ui.aiGeneratorPreview = { classId, title: 'Kuis Hasil Import', difficulty: diff, timerMinutes: timer, questions: localQs.slice(0, count) };
      render();
    },
    editPreviewQ: (i, val) => { if (ui.aiGeneratorPreview) ui.aiGeneratorPreview.questions[i].question = val; },
    removePreviewQ: (i) => { if (ui.aiGeneratorPreview) { ui.aiGeneratorPreview.questions.splice(i, 1); render(); } },
    saveGeneratedQuiz: () => {
      const pv = ui.aiGeneratorPreview;
      if (!pv || !pv.questions.length) return;
      const cls = state.classes.find((c) => c.id === pv.classId) || state.classes[0];
      const title = document.getElementById('gen-quiz-title')?.value || pv.title;
      cls.quizzes.push({
        id: 'qz-' + Date.now(),
        title,
        description: 'Dibuat dengan Create Quiz with AI',
        difficulty: pv.difficulty,
        timerMinutes: pv.timerMinutes,
        mode: 'practice',
        questions: pv.questions
      });
      ui.aiGeneratorPreview = null;
      saveState();
      navigate(`#class/${cls.id}`);
    },

    // Pomodoro
    setPomoMode: (mode) => {
      const p = state.pomodoro;
      p.running = false;
      p.endTimestamp = null;
      p.stopwatchStartedAt = null;
      p.mode = mode;
      if (mode === 'focus') p.remainingSec = p.focusMin * 60;
      else if (mode === 'short') p.remainingSec = p.shortMin * 60;
      else if (mode === 'long') p.remainingSec = p.longMin * 60;
      else p.stopwatchElapsedSec = 0;
      saveState();
      render();
    },
    setPomoCategory: (cat) => { state.pomodoro.category = cat; saveState(); },
    togglePomodoro: () => {
      const p = state.pomodoro;
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
      if (p.running) {
        p.running = false;
        p.endTimestamp = null;
        p.stopwatchStartedAt = null;
      } else {
        p.running = true;
        if (p.mode === 'stopwatch') p.stopwatchStartedAt = Date.now() - p.stopwatchElapsedSec * 1000;
        else p.endTimestamp = Date.now() + p.remainingSec * 1000;
      }
      saveState();
      render();
    },
    resetPomodoro: () => {
      window.BIWA_APP.setPomoMode(state.pomodoro.mode);
    },
    updatePomoDuration: (field, val) => {
      state.pomodoro[field] = Math.max(1, Number(val) || 1);
      if (!state.pomodoro.running && state.pomodoro.mode === 'focus' && field === 'focusMin') {
        state.pomodoro.remainingSec = state.pomodoro.focusMin * 60;
      }
      saveState();
      render();
    },

    // Notes & Quick Notes
    createNote: () => {
      const n = { id: 'n-' + Date.now(), title: 'Catatan Baru', category: 'Personal', color: 'pink', favorite: false, content: '', updatedAt: new Date().toISOString() };
      state.notes.unshift(n);
      ui.selectedNoteId = n.id;
      saveState();
      render();
    },
    selectNote: (id) => { ui.selectedNoteId = id; render(); },
    setNotesFilter: (f) => { ui.notesFilter = f; render(); },
    setNotesSearch: (s) => { ui.notesSearch = s; render(); },
    updateNote: (id, field, val) => {
      const n = state.notes.find((x) => x.id === id);
      if (n) { n[field] = val; n.updatedAt = new Date().toISOString(); saveState(); if (field !== 'content' && field !== 'title') render(); }
    },
    appendNoteSnippet: (id, snip) => {
      const n = state.notes.find((x) => x.id === id);
      if (n) { n.content += snip; n.updatedAt = new Date().toISOString(); saveState(); render(); }
    },
    deleteNote: (id) => {
      state.notes = state.notes.filter((x) => x.id !== id);
      if (ui.selectedNoteId === id) ui.selectedNoteId = state.notes[0]?.id || null;
      saveState();
      render();
    },
    toggleQuickNotes: () => { ui.quickNotesOpen = !ui.quickNotesOpen; render(); },
    saveQuickNote: () => {
      const t = document.getElementById('qn-title')?.value.trim() || 'Quick Note';
      const b = document.getElementById('qn-body')?.value.trim();
      if (!b) return;
      state.notes.unshift({ id: 'n-' + Date.now(), title: t, category: 'Personal', color: 'peach', favorite: false, content: b, updatedAt: new Date().toISOString() });
      ui.quickNotesOpen = false;
      saveState();
      render();
    },

    // Motivation
    showMotivation: () => { ui.motivationModal = { cardIndex: Math.floor(Math.random() * DATA.MOTIVATION_CARDS.length) }; render(); },
    nextMotivation: () => { if (ui.motivationModal) { ui.motivationModal.cardIndex++; render(); } },
    saveFavMotivation: (id) => {
      state.favoriteMotivations = state.favoriteMotivations.includes(id) ? state.favoriteMotivations.filter((x) => x !== id) : [...state.favoriteMotivations, id];
      saveState();
      render();
    },
    closeMotivation: () => { ui.motivationModal = null; render(); },

    // Settings & Auth
    updateProfile: (field, val) => { state.profile[field] = val; saveState(); render(); },
    updateCustomMemes: (txt) => {
      state.profile.customMemeUrls = txt.split('\n').map((s) => s.trim()).filter(Boolean);
      saveState();
    },
    saveCloudSettings: async () => {
      cloudConfig = {
        supabaseUrl: document.getElementById('cfg-sb-url').value.trim(),
        supabaseKey: document.getElementById('cfg-sb-key').value.trim(),
        aiEndpoint: document.getElementById('cfg-ai-endpoint').value.trim(),
        geminiKey: document.getElementById('cfg-gemini-key').value.trim()
      };
      saveConfig(cloudConfig);
      await bootstrapSupabase();
      alert('Konfigurasi disimpan!');
      render();
    },
    openAuth: () => { ui.authModalOpen = true; render(); },
    closeAuth: () => { ui.authModalOpen = false; render(); },
    loginSupabase: async () => {
      const sb = SVC.getSupabase();
      if (!sb) return;
      const email = document.getElementById('auth-email').value.trim();
      const password = document.getElementById('auth-pass').value;
      const { error } = await sb.auth.signInWithPassword({ email, password });
      document.getElementById('auth-msg').textContent = error ? error.message : 'Berhasil login!';
      if (!error) { ui.authModalOpen = false; await handleUserSession(); }
    },
    registerSupabase: async () => {
      const sb = SVC.getSupabase();
      if (!sb) return;
      const email = document.getElementById('auth-email').value.trim();
      const password = document.getElementById('auth-pass').value;
      const { error } = await sb.auth.signUp({ email, password });
      document.getElementById('auth-msg').textContent = error ? error.message : 'Registrasi berhasil! Cek email verifikasi jika diaktifkan.';
    },
    loginGoogle: async () => {
      const sb = SVC.getSupabase();
      if (sb) await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href } });
    },
    forgotPassword: async () => {
      const sb = SVC.getSupabase();
      const email = document.getElementById('auth-email').value.trim();
      if (!sb || !email) return alert('Isi email terlebih dahulu.');
      const { error } = await sb.auth.resetPasswordForEmail(email);
      document.getElementById('auth-msg').textContent = error ? error.message : 'Link reset password dikirim ke email!';
    },
    logoutSupabase: async () => {
      const sb = SVC.getSupabase();
      if (sb) await sb.auth.signOut();
      currentUser = null;
      syncStatus = 'local';
      ui.authModalOpen = false;
      render();
    }
  };

  function advanceToeflSimulationSection(byTimeout) {
    const sim = ui.activeToeflSim;
    if (!sim) return;
    if (sim.sectionIndex < 2) {
      sim.sectionIndex++;
      const durations = [35 * 60, 25 * 60, 55 * 60];
      sim.remainingSec = durations[sim.sectionIndex];
      sim.sectionEndTimestamp = Date.now() + sim.remainingSec * 1000;
      render();
      return;
    }
    // Hitung Skor Akhir TOEFL ITP
    const calcAcc = (key) => {
      const items = DATA.TOEFL_BANK[key];
      const ok = items.filter((q, i) => sim.answers[`${key}-${i}`] === q.answerIndex).length;
      return ok / items.length;
    };
    const s1 = DATA.convertToeflSectionScore(calcAcc('listening'), 'listening');
    const s2 = DATA.convertToeflSectionScore(calcAcc('structure'), 'structure');
    const s3 = DATA.convertToeflSectionScore(calcAcc('reading'), 'reading');
    const totalScore = DATA.calculateToeflTotal(s1, s2, s3);

    state.toefl.history.unshift({
      date: new Date().toISOString(),
      s1, s2, s3, totalScore,
      totalQuestions: DATA.TOEFL_BANK.listening.length + DATA.TOEFL_BANK.structure.length + DATA.TOEFL_BANK.reading.length
    });
    addStudyMinutes(Math.max(1, Math.round((Date.now() - sim.startedAt) / 60000)));
    ui.activeToeflSim = null;
    ui.activeToeflTab = 'analysis';
    saveState();
    alert(`Simulasi Selesai${byTimeout ? ' (Waktu Habis)' : ''}!\nEstimasi Skor TOEFL ITP: ${totalScore} (L:${s1}, S:${s2}, R:${s3})`);
    render();
  }

  async function handleUserSession() {
    const sb = SVC.getSupabase();
    if (!sb) return;
    const { data } = await sb.auth.getUser();
    currentUser = data?.user || null;
    if (currentUser) {
      try {
        const remote = await SVC.pullWorkspace(currentUser.id);
        if (remote?.state && Object.keys(remote.state).length) {
          state = { ...createDefaultState(), ...remote.state };
          saveState(false);
        } else {
          await SVC.pushWorkspace(currentUser.id, state.profile.displayName, state.profile.avatarUrl, state);
        }
        syncStatus = 'synced';
      } catch (e) {
        syncStatus = 'error';
      }
    }
    render();
  }

  async function bootstrapSupabase() {
    if (cloudConfig.supabaseUrl && cloudConfig.supabaseKey) {
      SVC.initSupabase(cloudConfig.supabaseUrl, cloudConfig.supabaseKey);
      await handleUserSession();
    }
  }

  // Init App
  render();
  bootstrapSupabase();
})();
