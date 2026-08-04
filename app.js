/* ============================================
   عاداتي برو v3.0 — Application Logic
   ============================================ */
  (function() {
    'use strict';

    /* ============================================
       عاداتي برو v3.0 — 17 ميزة متقدمة
       ============================================ */
    
    // Remove loading skeleton when DOM is ready
    window.addEventListener('DOMContentLoaded', function() {
      const loadingEl = document.getElementById('app-loading');
      if (loadingEl) {
        loadingEl.style.opacity = '0';
        loadingEl.style.transition = 'opacity 0.3s ease';
        setTimeout(() => loadingEl.remove(), 300);
      }
    });

    const STORAGE_KEY = 'loopHabitTracker.v3';
    const SETTINGS_KEY = 'loopHabitTracker.settings';
    const COLORS = [
      { name: 'أزرق', value: 'var(--blue)' }, { name: 'أخضر', value: 'var(--green)' },
      { name: 'برتقالي', value: 'var(--orange)' }, { name: 'أحمر', value: 'var(--red)' },
      { name: 'بنفسجي', value: 'var(--purple)' }, { name: 'وردي', value: 'var(--pink)' },
      { name: 'سماوي', value: 'var(--teal)' }, { name: 'نيلي', value: 'var(--indigo)' }
    ];
    const WEEKDAY_LABELS = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
    const WEEKDAY_FULL = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const MONTHS_SHORT = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];
    const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

    // Achievements definitions
    const ACHIEVEMENTS = [
      { id: 'first_habit', icon: '🌱', title: 'البداية', desc: 'أضف عادتك الأولى', check: (s) => s.habits.length >= 1 },
      { id: 'five_habits', icon: '📚', title: 'مكتبة', desc: '5 عادات نشطة', check: (s) => s.habits.length >= 5 },
      { id: 'streak_7', icon: '🔥', title: 'أسبوع كامل', desc: 'سلسلة 7 أيام', check: (s, ctx) => ctx.maxStreak >= 7 },
      { id: 'streak_30', icon: '🏆', title: 'بطل', desc: 'سلسلة 30 يوم', check: (s, ctx) => ctx.maxStreak >= 30 },
      { id: 'streak_100', icon: '💎', title: 'أسطورة', desc: 'سلسلة 100 يوم', check: (s, ctx) => ctx.maxStreak >= 100 },
      { id: 'streak_365', icon: '⭐', title: 'سنة كاملة', desc: 'سلسلة 365 يوم', check: (s, ctx) => ctx.maxStreak >= 365 },
      { id: 'total_100', icon: '💯', title: 'مئة', desc: '100 إكمال', check: (s, ctx) => ctx.totalCompletions >= 100 },
      { id: 'total_500', icon: '🎖️', title: 'محترف', desc: '500 إكمال', check: (s, ctx) => ctx.totalCompletions >= 500 },
      { id: 'total_1000', icon: '👑', title: 'الملك', desc: '1000 إكمال', check: (s, ctx) => ctx.totalCompletions >= 1000 },
      { id: 'perfect_day', icon: '✨', title: 'يوم مثالي', desc: 'أكمل كل عادات اليوم', check: (s, ctx) => ctx.perfectDays >= 1 },
      { id: 'perfect_week', icon: '🌟', title: 'أسبوع ذهبي', desc: '7 أيام مثالية', check: (s, ctx) => ctx.perfectDays >= 7 },
      { id: 'strong_habit', icon: '💪', title: 'قوي', desc: 'عادة بقوة 90%+', check: (s, ctx) => ctx.maxStrength >= 90 },
      { id: 'skip_master', icon: '⏭️', title: 'متوازن', desc: 'استخدم Skip Day 5 مرات', check: (s, ctx) => ctx.totalSkips >= 5 },
      { id: 'journal keeper', icon: '📝', title: 'كاتب', desc: '10 ملاحظات', check: (s, ctx) => ctx.totalJournals >= 10 },
      { id: 'early_bird', icon: '🌅', title: 'مبكر النشاط', desc: 'أكمل قبل 9 صباحاً', check: (s, ctx) => ctx.earlyCompletes >= 1 },
      { id: 'night_owl', icon: '🦉', title: 'سهار', desc: 'أكمل بعد 10 مساءً', check: (s, ctx) => ctx.lateCompletes >= 1 },
      { id: 'variety', icon: '🎨', title: 'منوّع', desc: '3 ألوان مختلفة', check: (s) => new Set(s.habits.map(h => h.color)).size >= 3 },
      { id: 'consistent', icon: '📅', title: 'منتظم', desc: '10 أيام متتالية بأي عادة', check: (s, ctx) => ctx.maxStreak >= 10 }
    ];

    const State = {
      habits: [],
      editingHabitId: null,
      detailHabitId: null,
      pendingDayAction: null,
      activeFilter: 'all',
      sortMode: 'streak',
      currentView: 'home',
      formDraft: {
        color: COLORS[1].value, scheduleType: 'daily', weeklyDays: [0,1,2,3,4,5,6],
        frequency: 3, hType: 'normal', target: 8, unit: 'أكواب', stack: '', reminder: ''
      },
      unlockedAchievements: new Set()
    };

    const Settings = {
      data: { theme: 'auto', sound: true, haptic: true },
      load() {
        try {
          const raw = localStorage.getItem(SETTINGS_KEY);
          if (raw) this.data = { ...this.data, ...JSON.parse(raw) };
        } catch(e) {}
      },
      save() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.data)); } catch(e) {} },
      apply() {
        if (this.data.theme === 'auto') {
          document.documentElement.removeAttribute('data-theme');
        } else {
          document.documentElement.setAttribute('data-theme', this.data.theme);
        }
      }
    };

    // ---------- DateUtils ----------
    const DateUtils = {
      format(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      },
      parse(str) { const [y, m, d] = str.split('-').map(Number); return new Date(y, m - 1, d); },
      addDays(date, days) { const d = new Date(date); d.setDate(d.getDate() + days); return d; },
      isSameDay(a, b) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); },
      isToday(date) { return this.isSameDay(date, new Date()); },
      todayStr() { return this.format(new Date()); },
      startOfDay(date) { return new Date(date.getFullYear(), date.getMonth(), date.getDate()); },
      formatArabic(date) { return `${WEEKDAY_FULL[date.getDay()]}، ${date.getDate()} ${MONTHS[date.getMonth()]}`; },
      greeting() {
        const h = new Date().getHours();
        if (h < 5) return 'ليلة هادئة';
        if (h < 12) return 'صباح الخير';
        if (h < 17) return 'نهارك سعيد';
        if (h < 21) return 'مساء الخير';
        return 'ليلة هادئة';
      }
    };

    // ---------- Storage ----------
    const Storage = {
      _saveTimer: null,
      load() {
        try {
          // Migration from v2
          const v2raw = localStorage.getItem('loopHabitTracker.v2');
          if (v2raw && !localStorage.getItem(STORAGE_KEY)) {
            const v2 = JSON.parse(v2raw);
            if (Array.isArray(v2.habits)) {
              State.habits = v2.habits.map(this.normalizeHabit);
              this.saveNow();
              localStorage.removeItem('loopHabitTracker.v2');
              return;
            }
          }
          const raw = localStorage.getItem(STORAGE_KEY);
          if (!raw) return;
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.habits)) State.habits = parsed.habits.map(this.normalizeHabit);
          if (Array.isArray(parsed.unlockedAchievements)) State.unlockedAchievements = new Set(parsed.unlockedAchievements);
        } catch (e) { console.error('فشل تحميل البيانات:', e); }
      },
      normalizeHabit(h) {
        return {
          id: h.id || generateId(),
          name: h.name || 'عادة',
          color: h.color || COLORS[1].value,
          createdAt: h.createdAt || Date.now(),
          hType: h.hType || 'normal',
          target: h.target || 1,
          unit: h.unit || '',
          stack: h.stack || '',
          reminder: h.reminder || '',
          schedule: {
            type: (h.schedule && h.schedule.type) || 'daily',
            days: (h.schedule && Array.isArray(h.schedule.days)) ? h.schedule.days : [0,1,2,3,4,5,6],
            frequency: (h.schedule && h.schedule.frequency) || 3
          },
          completions: (h.completions && typeof h.completions === 'object') ? h.completions : {},
          journals: (h.journals && typeof h.journals === 'object') ? h.journals : {}
        };
      },
      // Debounced save - coalesces multiple rapid mutations into a single write
      save() {
        clearTimeout(this._saveTimer);
        this._saveTimer = setTimeout(() => this.saveNow(), 150);
      },
      // Force immediate save (used before export, beforeunload, etc.)
      saveNow() {
        clearTimeout(this._saveTimer);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            habits: State.habits,
            unlockedAchievements: Array.from(State.unlockedAchievements)
          }));
        } catch (e) {
          console.error('فشل حفظ البيانات:', e);
          UI.toast('تعذّر الحفظ', 'error');
        }
      },
      exportJSON() {
        const data = JSON.stringify({ habits: State.habits, exportedAt: new Date().toISOString(), version: 3 }, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `habits-backup-${DateUtils.todayStr()}.json`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      exportCSV() {
        let csv = '\uFEFFالهوية,اسم العادة,اللون,التاريخ,الحالة,القيمة,ملاحظة\n';
        State.habits.forEach(h => {
          Object.keys(h.completions).sort().forEach(date => {
            const status = h.completions[date];
            const journal = (h.journals && h.journals[date]) || '';
            const journalEsc = '"' + journal.replace(/"/g, '""') + '"';
            const nameEsc = '"' + h.name.replace(/"/g, '""') + '"';
            csv += `${h.id},${nameEsc},${h.color},${date},${status},1,${journalEsc}\n`;
          });
        });
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `habits-${DateUtils.todayStr()}.csv`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      importJSON(file, cb) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const parsed = JSON.parse(e.target.result);
            if (!Array.isArray(parsed.habits)) throw new Error('بنية الملف غير صحيحة');
            State.habits = parsed.habits.map(Storage.normalizeHabit);
            Storage.saveNow(); cb(true);
          } catch (err) { cb(false); }
        };
        reader.readAsText(file);
      },
      importLoopDB(file, cb) {
        // Loop exports as JSON via its backup feature
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const parsed = JSON.parse(e.target.result);
            const habits = parsed.habits || parsed;
            if (!Array.isArray(habits)) throw new Error('بنية Loop غير صحيحة');
            const mapped = habits.map(h => ({
              id: generateId(),
              name: h.name || 'مستوردة',
              color: COLORS[Math.floor(Math.random() * COLORS.length)].value,
              createdAt: Date.now(),
              hType: 'normal',
              schedule: {
                type: 'daily',
                days: [0,1,2,3,4,5,6],
                frequency: 7
              },
              completions: {},
              journals: {}
            }));
            // Try to map repetitions
            if (parsed.repetitions && Array.isArray(parsed.repetitions)) {
              parsed.repetitions.forEach(r => {
                const habitIdx = habits.findIndex(h => h.id === r.habit);
                if (habitIdx >= 0) {
                  mapped[habitIdx].completions[r.timestamp.substring(0,10)] = 'completed';
                }
              });
            }
            State.habits = State.habits.concat(mapped);
            Storage.saveNow(); cb(true, mapped.length);
          } catch (err) { cb(false, 0); }
        };
        reader.readAsText(file);
      }
    };

    function generateId() { return 'h_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }
    function escapeHtml(str) { const div = document.createElement('div'); div.textContent = str; return div.innerHTML; }

    // ---------- Haptics & Sounds ----------
    const Feedback = {
      haptic(pattern) {
        if (!Settings.data.haptic) return;
        if (navigator.vibrate) navigator.vibrate(pattern);
      },
      playSound(type) {
        if (!Settings.data.sound) return;
        try {
          const ctx = this._ctx || (this._ctx = new (window.AudioContext || window.webkitAudioContext)());
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g); g.connect(ctx.destination);
          if (type === 'complete') {
            o.frequency.setValueAtTime(880, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
            g.gain.setValueAtTime(0.15, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
            o.start(); o.stop(ctx.currentTime + 0.15);
          } else if (type === 'undo') {
            o.frequency.setValueAtTime(440, ctx.currentTime);
            o.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.1);
            g.gain.setValueAtTime(0.1, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
            o.start(); o.stop(ctx.currentTime + 0.12);
          } else if (type === 'achievement') {
            // Celebration sound for achievements
            [523, 659, 784, 1047].forEach((freq, i) => {
              setTimeout(() => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.2, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
                osc.start();
                osc.stop(ctx.currentTime + 0.3);
              }, i * 100);
            });
          }
        } catch(e) {}
      },
      
      // Confetti celebration effect
      celebrate(colors = ['#007AFF', '#34C759', '#FF9500', '#FF3B30', '#AF52DE', '#FF2D55']) {
        const container = document.createElement('div');
        container.className = 'confetti-container';
        document.body.appendChild(container);
        
        const pieces = 50;
        for (let i = 0; i < pieces; i++) {
          const piece = document.createElement('div');
          piece.className = 'confetti-piece';
          piece.style.left = Math.random() * 100 + '%';
          piece.style.animationDelay = Math.random() * 0.5 + 's';
          piece.style.animationDuration = (Math.random() * 2 + 2) + 's';
          piece.style.background = colors[Math.floor(Math.random() * colors.length)];
          piece.style.width = (Math.random() * 10 + 5) + 'px';
          piece.style.height = (Math.random() * 10 + 5) + 'px';
          piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
          container.appendChild(piece);
          
          // Remove after animation
          setTimeout(() => piece.remove(), 4000);
        }
        
        // Cleanup container
        setTimeout(() => container.remove(), 4500);
      },
      
      // Show achievement badge
      showAchievement(icon = '🏆', title = 'إنجاز جديد!') {
        const overlay = document.createElement('div');
        overlay.className = 'celebration-overlay';
        document.body.appendChild(overlay);
        
        const badge = document.createElement('div');
        badge.className = 'achievement-badge';
        badge.innerHTML = `<svg viewBox="0 0 24 24"><path d=\"M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z\" fill=\"currentColor\" stroke=\"none\"/></svg>`;
        badge.style.position = 'fixed';
        badge.style.top = '50%';
        badge.style.left = '50%';
        badge.style.transform = 'translate(-50%, -50%)';
        badge.style.zIndex = '99999';
        document.body.appendChild(badge);
        
        this.playSound('achievement');
        this.celebrate();
        
        setTimeout(() => {
          badge.remove();
          overlay.remove();
        }, 2000);
      }
    };

    // ---------- Habits Logic ----------
    const Habits = {
      // Cache layer (memoization) - invalidated on any mutation
      _cache: new WeakMap(),
      _cacheInvalid: true,

      _invalidateCache() {
        this._cache = new WeakMap();
        this._cacheInvalid = false;
      },

      _getCached(habit, key, computer) {
        if (this._cacheInvalid) this._invalidateCache();
        let entry = this._cache.get(habit);
        if (!entry) {
          entry = {};
          this._cache.set(habit, entry);
        }
        if (entry[key] === undefined) {
          entry[key] = computer();
        }
        return entry[key];
      },

      create(data) {
        const habit = {
          id: generateId(),
          name: (data.name || '').trim() || 'عادة جديدة',
          color: data.color || COLORS[1].value,
          createdAt: Date.now(),
          hType: data.hType || 'normal',
          target: data.target || 1,
          unit: data.unit || '',
          stack: data.stack || '',
          reminder: data.reminder || '',
          schedule: {
            type: data.scheduleType || 'daily',
            days: data.weeklyDays || [0,1,2,3,4,5,6],
            frequency: data.frequency || 3
          },
          completions: {},
          journals: {}
        };
        State.habits.push(habit);
        this._invalidateCache();
        Storage.save();
        return habit;
      },
      update(id, data) {
        const h = this.getById(id); if (!h) return;
        if (data.name !== undefined) h.name = (data.name || '').trim() || h.name;
        if (data.color) h.color = data.color;
        if (data.hType) h.hType = data.hType;
        if (data.target !== undefined) h.target = Math.max(1, data.target);
        if (data.unit !== undefined) h.unit = data.unit;
        if (data.stack !== undefined) h.stack = data.stack;
        if (data.reminder !== undefined) h.reminder = data.reminder;
        if (data.scheduleType) h.schedule.type = data.scheduleType;
        if (data.weeklyDays) h.schedule.days = [...data.weeklyDays];
        if (data.frequency !== undefined) h.schedule.frequency = Math.max(1, Math.min(7, data.frequency));
        this._invalidateCache();
        Storage.save();
      },
      delete(id) {
        State.habits = State.habits.filter(h => h.id !== id);
        this._invalidateCache();
        Storage.save();
      },
      getById(id) { return State.habits.find(h => h.id === id); },
      getCompletion(habit, dateStr) { return habit.completions[dateStr] || null; },
      setCompletion(habit, dateStr, status) {
        if (status === null) delete habit.completions[dateStr];
        else habit.completions[dateStr] = status;
        this._invalidateCache();
        Storage.save();
      },
      setQuantValue(habit, dateStr, value) {
        if (value <= 0) delete habit.completions[dateStr];
        else habit.completions[dateStr] = value;
        this._invalidateCache();
        Storage.save();
      },
      toggle(habit, dateStr) {
        if (habit.hType === 'quant') {
          // For quant, set to target
          const current = this.getCompletion(habit, dateStr);
          this.setQuantValue(habit, dateStr, current ? 0 : habit.target);
          // Celebration for completing quant habit
          if (!current && habit.target > 0) {
            setTimeout(() => {
              Feedback.celebrate();
              Feedback.haptic(50);
            }, 100);
          }
          return;
        }
        if (habit.hType === 'negative') {
          // For negative: "completed" means AVOIDED the bad habit
          const current = this.getCompletion(habit, dateStr);
          this.setCompletion(habit, dateStr, current === 'completed' ? null : 'completed');
          // Celebration for avoiding bad habit
          if (current !== 'completed') {
            setTimeout(() => {
              Feedback.celebrate();
              Feedback.haptic(50);
            }, 100);
          }
          return;
        }
        const current = this.getCompletion(habit, dateStr);
        this.setCompletion(habit, dateStr, current === 'completed' ? null : 'completed');
        // Celebration for completing normal habit
        if (current !== 'completed') {
          setTimeout(() => {
            Feedback.celebrate();
            Feedback.haptic(50);
          }, 100);
        }
      },
      isQuantComplete(habit, dateStr) {
        const v = this.getCompletion(habit, dateStr);
        return typeof v === 'number' && v >= habit.target;
      },
      isScheduled(habit, date) {
        const s = habit.schedule;
        if (s.type === 'daily') return true;
        if (s.type === 'weekly') return s.days.includes(date.getDay());
        if (s.type === 'frequency') {
          // Rolling window: count completions in last 6 days (excluding today).
          // Today is scheduled only if user hasn't yet reached the weekly target.
          // This prevents breaking streaks on rest days after target is met.
          if (date > new Date() && !DateUtils.isToday(date)) return false; // future
          let count = 0;
          for (let i = 1; i <= 6; i++) {
            const d = DateUtils.addDays(date, -i);
            const status = this.getCompletion(habit, DateUtils.format(d));
            if (status === 'completed' || status === 'skipped') count++;
          }
          return count < s.frequency;
        }
        return true;
      },
      scheduleLabel(habit) {
        const s = habit.schedule;
        if (s.type === 'daily') return 'كل يوم';
        if (s.type === 'weekly') {
          if (s.days.length === 7) return 'كل يوم';
          if (s.days.length === 0) return 'غير مجدولة';
          return s.days.map(d => WEEKDAY_LABELS[d]).join('، ');
        }
        if (s.type === 'frequency') return `${s.frequency} مرات أسبوعياً`;
        return '';
      },
      typeLabel(habit) {
        if (habit.hType === 'quant') return `كمية (${habit.target} ${habit.unit})`;
        if (habit.hType === 'negative') return 'سلبية';
        return 'عادية';
      },
      calculateStreak(habit) {
        return this._getCached(habit, 'streak', () => this._computeStreak(habit));
      },
      _computeStreak(habit) {
        const today = DateUtils.startOfDay(new Date());
        const createdDate = DateUtils.startOfDay(new Date(habit.createdAt));
        const startDate = createdDate > today ? today : createdDate;

        const isDone = (date) => {
          const dateStr = DateUtils.format(date);
          const status = this.getCompletion(habit, dateStr);
          if (habit.hType === 'quant') return typeof status === 'number' && status >= habit.target;
          return status === 'completed' || status === 'skipped';
        };

        let best = 0, running = 0, cursor = new Date(startDate), safety = 0;
        while (cursor <= today && safety < 5000) {
          safety++;
          if (this.isScheduled(habit, cursor)) {
            const isToday = DateUtils.isSameDay(cursor, today);
            if (isDone(cursor)) { running++; if (running > best) best = running; }
            else if (isToday && !this.getCompletion(habit, DateUtils.format(cursor))) { /* pending */ }
            else { running = 0; }
          }
          cursor = DateUtils.addDays(cursor, 1);
        }

        let current = 0; cursor = new Date(today); safety = 0;
        while (safety < 5000) {
          safety++;
          if (cursor < startDate) break;
          if (this.isScheduled(habit, cursor)) {
            const isToday = DateUtils.isSameDay(cursor, today);
            if (isDone(cursor)) current++;
            else if (isToday && !this.getCompletion(habit, DateUtils.format(cursor))) { /* pending */ }
            else break;
          }
          cursor = DateUtils.addDays(cursor, -1);
        }
        return { current, best };
      },
      calculateStrength(habit) {
        return this._getCached(habit, 'strength', () => this._computeStrength(habit));
      },
      _computeStrength(habit) {
        const ALPHA = 0.35, MAX_DAYS = 90;
        const today = DateUtils.startOfDay(new Date());
        let weightedSum = 0, totalWeight = 0, weight = 1;
        let cursor = new Date(today);
        for (let i = 0; i < MAX_DAYS; i++) {
          if (this.isScheduled(habit, cursor)) {
            const dateStr = DateUtils.format(cursor);
            const status = this.getCompletion(habit, dateStr);
            let score = 0;
            if (habit.hType === 'quant') {
              if (typeof status === 'number') score = Math.min(1, status / habit.target);
              else if (status === 'skipped') score = 1;
            } else {
              score = (status === 'completed' || status === 'skipped') ? 1 : 0;
            }
            weightedSum += weight * score;
            totalWeight += weight;
            weight *= (1 - ALPHA);
            if (weight < 0.001) break;
          }
          cursor = DateUtils.addDays(cursor, -1);
          const created = DateUtils.startOfDay(new Date(habit.createdAt));
          if (cursor < created) break;
        }
        if (totalWeight === 0) return 0;
        return Math.round(Math.pow(weightedSum / totalWeight, 0.7) * 100);
      },
      dailyStats() {
        const today = new Date();
        const todayStr = DateUtils.todayStr();
        let scheduled = 0, done = 0;
        State.habits.forEach(h => {
          if (this.isScheduled(h, today)) {
            scheduled++;
            const status = this.getCompletion(h, todayStr);
            const isDone = h.hType === 'quant' ? (typeof status === 'number' && status >= h.target) : (status === 'completed' || status === 'skipped');
            if (isDone) done++;
          }
        });
        return { scheduled, done, pending: scheduled - done, percent: scheduled ? Math.round((done / scheduled) * 100) : 0 };
      },
      totalCompletions() {
        let total = 0, skips = 0;
        State.habits.forEach(h => {
          Object.values(h.completions).forEach(s => {
            if (s === 'completed' || s === 'skipped' || typeof s === 'number') total++;
            if (s === 'skipped') skips++;
          });
        });
        return { total, skips };
      },
      totalJournals() {
        let total = 0;
        State.habits.forEach(h => { if (h.journals) total += Object.keys(h.journals).length; });
        return total;
      },
      bestStreakAcross() {
        let best = 0, max = 0;
        State.habits.forEach(h => {
          const s = this.calculateStreak(h);
          if (s.best > best) best = s.best;
          if (s.current > max) max = s.current;
        });
        return { best, current: max };
      },
      maxStrength() {
        let max = 0;
        State.habits.forEach(h => {
          const s = this.calculateStrength(h);
          if (s > max) max = s;
        });
        return max;
      },
      countPerfectDays() {
        // Count days where all scheduled habits were completed
        const dayMap = {};
        State.habits.forEach(h => {
          const created = DateUtils.startOfDay(new Date(h.createdAt));
          Object.keys(h.completions).forEach(dateStr => {
            if (!dayMap[dateStr]) dayMap[dateStr] = { scheduled: 0, done: 0 };
          });
        });
        // For each habit, mark scheduled days
        State.habits.forEach(h => {
          const created = DateUtils.startOfDay(new Date(h.createdAt));
          const today = new Date();
          let cursor = new Date(created);
          while (cursor <= today) {
            if (this.isScheduled(h, cursor)) {
              const dateStr = DateUtils.format(cursor);
              if (!dayMap[dateStr]) dayMap[dateStr] = { scheduled: 0, done: 0 };
              dayMap[dateStr].scheduled++;
              const status = this.getCompletion(h, dateStr);
              const isDone = h.hType === 'quant' ? (typeof status === 'number' && status >= h.target) : (status === 'completed' || status === 'skipped');
              if (isDone) dayMap[dateStr].done++;
            }
            cursor = DateUtils.addDays(cursor, 1);
          }
        });
        let perfect = 0;
        Object.values(dayMap).forEach(d => { if (d.scheduled > 0 && d.done === d.scheduled) perfect++; });
        return perfect;
      },
      earlyLateCompletes() {
        // Estimate based on createdAt timestamps — simplified
        let early = 0, late = 0;
        State.habits.forEach(h => {
          Object.entries(h.completions).forEach(([date, status]) => {
            if (status === 'completed') {
              // We don't store completion time, so use habit.createdAt mod as a proxy
              // For accuracy we'd need to store timestamp; let's check journal timestamps if any
              // Skip for now — return 0
            }
          });
        });
        return { early, late };
      },
      isCompletedToday(habit) {
        const todayStr = DateUtils.todayStr();
        const status = this.getCompletion(habit, todayStr);
        if (habit.hType === 'quant') return typeof status === 'number' && status >= habit.target;
        return status === 'completed';
      },
      getDisplayList() {
        let list = [...State.habits];
        const today = new Date();
        const todayStr = DateUtils.todayStr();
        if (State.activeFilter !== 'all') {
          list = list.filter(h => {
            const strength = this.calculateStrength(h);
            const scheduled = this.isScheduled(h, today);
            const status = this.getCompletion(h, todayStr);
            const isDone = h.hType === 'quant' ? (typeof status === 'number' && status >= h.target) : (status === 'completed' || status === 'skipped');
            switch (State.activeFilter) {
              case 'today': return scheduled;
              case 'pending': return scheduled && !isDone;
              case 'strong': return strength >= 70;
              case 'weak': return strength < 40;
              default: return true;
            }
          });
        }
        list.sort((a, b) => {
          switch (State.sortMode) {
            case 'streak': return this.calculateStreak(b).current - this.calculateStreak(a).current;
            case 'strength': return this.calculateStrength(b) - this.calculateStrength(a);
            case 'name': return a.name.localeCompare(b.name, 'ar');
            case 'created': return b.createdAt - a.createdAt;
            default: return 0;
          }
        });
        return list;
      }
    };

    // ---------- Analytics Module (NEW) ----------
    const Analytics = {
      weeklyInsights() {
        const today = new Date();
        const todayStr = DateUtils.todayStr();
        const days = [];
        let thisWeekDone = 0, thisWeekTotal = 0, lastWeekDone = 0, lastWeekTotal = 0;

        for (let i = 6; i >= 0; i--) {
          const date = DateUtils.addDays(today, -i);
          const dateStr = DateUtils.format(date);
          const dayLabel = WEEKDAY_LABELS[date.getDay()];
          let scheduled = 0, done = 0;
          State.habits.forEach(h => {
            if (Habits.isScheduled(h, date)) {
              scheduled++;
              const status = Habits.getCompletion(h, dateStr);
              const isDone = h.hType === 'quant' ? (typeof status === 'number' && status >= h.target) : (status === 'completed' || status === 'skipped');
              if (isDone) done++;
            }
          });
          thisWeekDone += done;
          thisWeekTotal += scheduled;
          days.push({ label: dayLabel, value: scheduled ? Math.round((done/scheduled)*100) : 0, done, scheduled, isToday: i === 0 });
        }
        // Last week
        for (let i = 7; i < 14; i++) {
          const date = DateUtils.addDays(today, -i);
          const dateStr = DateUtils.format(date);
          State.habits.forEach(h => {
            if (Habits.isScheduled(h, date)) {
              lastWeekTotal++;
              const status = Habits.getCompletion(h, dateStr);
              const isDone = h.hType === 'quant' ? (typeof status === 'number' && status >= h.target) : (status === 'completed' || status === 'skipped');
              if (isDone) lastWeekDone++;
            }
          });
        }
        const thisPct = thisWeekTotal ? Math.round((thisWeekDone/thisWeekTotal)*100) : 0;
        const lastPct = lastWeekTotal ? Math.round((lastWeekDone/lastWeekTotal)*100) : 0;
        const trend = thisPct - lastPct;
        const peakDay = days.reduce((p, c) => c.value > p.value ? c : p, days[0]);
        return { days, thisPct, lastPct, trend, peakDay, thisWeekDone, thisWeekTotal };
      },

      topHabits(limit) {
        return State.habits.map(h => {
          const streak = Habits.calculateStreak(h);
          const strength = Habits.calculateStrength(h);
          return { habit: h, streak, strength };
        }).sort((a, b) => b.streak.current - a.streak.current).slice(0, limit || 5);
      },

      // Correlation analysis: which habits tend to be done together?
      correlations() {
        const habits = State.habits.filter(h => h.hType !== 'negative');
        if (habits.length < 2) return [];
        const pairs = [];
        for (let i = 0; i < habits.length; i++) {
          for (let j = i + 1; j < habits.length; j++) {
            const corr = this.computeCorrelation(habits[i], habits[j]);
            if (corr !== null && Math.abs(corr) > 0.3) {
              pairs.push({ a: habits[i], b: habits[j], value: corr });
            }
          }
        }
        return pairs.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 5);
      },

      computeCorrelation(h1, h2) {
        // Get all dates where either was scheduled in last 60 days
        const today = new Date();
        const dates = [];
        for (let i = 0; i < 60; i++) {
          const d = DateUtils.addDays(today, -i);
          if (Habits.isScheduled(h1, d) && Habits.isScheduled(h2, d)) {
            dates.push(DateUtils.format(d));
          }
        }
        if (dates.length < 10) return null; // need at least 10 scheduled days
        let both = 0, only1 = 0, only2 = 0, neither = 0;
        dates.forEach(d => {
          const s1 = Habits.getCompletion(h1, d);
          const s2 = Habits.getCompletion(h2, d);
          const d1 = s1 === 'completed' || s1 === 'skipped';
          const d2 = s2 === 'completed' || s2 === 'skipped';
          if (d1 && d2) both++;
          else if (d1) only1++;
          else if (d2) only2++;
          else neither++;
        });
        // Require at least 3 completions per habit to be meaningful
        if (both + only1 < 3 || both + only2 < 3) return null;
        // Phi coefficient
        const n = dates.length;
        const numerator = (both * neither) - (only1 * only2);
        const denom = Math.sqrt((both + only1) * (both + only2) * (neither + only1) * (neither + only2));
        if (denom === 0) return 0;
        return numerator / denom;
      }
    };

    // ---------- Garden Module (NEW) ----------
    const Garden = {
      getStage(streak) {
        if (streak >= 100) return { name: 'شجرة أسطورية', leaves: 28, color: '#FFD700', stage: 5 };
        if (streak >= 30) return { name: 'شجرة مثمرة', leaves: 20, color: '#34C759', stage: 4 };
        if (streak >= 14) return { name: 'شجرة فتية', leaves: 14, color: '#34C759', stage: 3 };
        if (streak >= 7) return { name: 'شتلة صغيرة', leaves: 8, color: '#5AC8FA', stage: 2 };
        if (streak >= 3) return { name: 'برعم أخضر', leaves: 4, color: '#AFC865', stage: 1 };
        if (streak >= 1) return { name: 'بذرة نابتة', leaves: 2, color: '#C7C7CC', stage: 0.5 };
        return { name: 'بذرة', leaves: 0, color: '#8E8E93', stage: 0 };
      },

      renderSVG(streak, habitColor) {
        const stage = this.getStage(streak);
        const leaves = stage.leaves;
        const color = habitColor || stage.color;
        let leafEls = '';
        for (let i = 0; i < leaves; i++) {
          const angle = (i / leaves) * Math.PI * 2;
          const layer = Math.floor(i / 6);
          const radius = 35 + layer * 18;
          const cx = 100 + Math.cos(angle) * radius * 0.7;
          const cy = 90 - layer * 20 + Math.sin(angle) * radius * 0.4;
          const size = 12 - layer * 1.5;
          leafEls += `<ellipse cx="${cx}" cy="${cy}" rx="${size}" ry="${size * 0.7}" fill="${color}" opacity="${0.7 + layer * 0.1}" transform="rotate(${(angle * 180 / Math.PI)} ${cx} ${cy})"/>`;
        }
        const trunkHeight = 30 + stage.stage * 8;
        return `<svg class="garden-svg" viewBox="0 0 200 180" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="100" cy="170" rx="50" ry="6" fill="rgba(0,0,0,0.15)"/>
          <rect x="95" y="${160 - trunkHeight}" width="10" height="${trunkHeight}" fill="#8B4513" rx="2"/>
          ${leafEls}
          ${stage.stage >= 4 ? `<circle cx="80" cy="60" r="6" fill="#FF3B30"/><circle cx="120" cy="55" r="5" fill="#FF9500"/><circle cx="100" cy="45" r="6" fill="#FFCC00"/>` : ''}
          ${stage.stage >= 5 ? `<text x="100" y="30" text-anchor="middle" font-size="24">👑</text>` : ''}
        </svg>`;
      }
    };

    // ---------- Notifications Module (NEW) ----------
    const Notifications = {
      async requestPermission() {
        if (!('Notification' in window)) return false;
        if (Notification.permission === 'granted') return true;
        if (Notification.permission === 'denied') return false;
        const result = await Notification.requestPermission();
        return result === 'granted';
      },
      scheduleAll() {
        // Cancel existing
        this.cancelAll();
        if (!('Notification' in window) || Notification.permission !== 'granted') return;
        // Schedule for next 7 days
        const today = new Date();
        for (let i = 0; i < 7; i++) {
          const date = DateUtils.addDays(today, i);
          State.habits.forEach(h => {
            if (h.reminder && Habits.isScheduled(h, date)) {
              const [h_, m_] = h.reminder.split(':').map(Number);
              const fireTime = new Date(date);
              fireTime.setHours(h_, m_, 0, 0);
              if (fireTime > new Date()) {
                const delay = fireTime.getTime() - Date.now();
                const timer = setTimeout(() => {
                  this.show(h.name, `حان وقت: ${h.name}`);
                }, delay);
                this._timers.push(timer);
              }
            }
          });
        }
      },
      _timers: [],
      cancelAll() {
        this._timers.forEach(t => clearTimeout(t));
        this._timers = [];
      },
      show(title, body) {
        try {
          new Notification(title, { body, icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="%2334C759"/></svg>' });
          Feedback.haptic([30, 50, 30]);
        } catch(e) {}
      }
    };

    // ---------- Achievements Module (NEW) ----------
    const Achievements = {
      check() {
        const total = Habits.totalCompletions();
        const bestStreak = Habits.bestStreakAcross();
        const ctx = {
          maxStreak: bestStreak.current,
          totalCompletions: total.total,
          totalSkips: total.skips,
          totalJournals: Habits.totalJournals(),
          maxStrength: Habits.maxStrength(),
          perfectDays: Habits.countPerfectDays(),
          earlyCompletes: 0,
          lateCompletes: 0
        };
        const newlyUnlocked = [];
        ACHIEVEMENTS.forEach(a => {
          if (!State.unlockedAchievements.has(a.id) && a.check(State, ctx)) {
            State.unlockedAchievements.add(a.id);
            newlyUnlocked.push(a);
          }
        });
        if (newlyUnlocked.length > 0) {
          Storage.saveNow();
          newlyUnlocked.forEach((a, index) => {
            setTimeout(() => {
              // Show enhanced achievement notification with celebration
              UI.showAchievement(`🏆 ${a.title}`, a.desc || 'أحسنت!');
              Feedback.playSound('achievement');
              Feedback.celebrate();
            }, index * 800);
          });
        }
      },
      getAll() {
        const total = Habits.totalCompletions();
        const bestStreak = Habits.bestStreakAcross();
        const ctx = {
          maxStreak: bestStreak.current,
          totalCompletions: total.total,
          totalSkips: total.skips,
          totalJournals: Habits.totalJournals(),
          maxStrength: Habits.maxStrength(),
          perfectDays: Habits.countPerfectDays(),
          earlyCompletes: 0,
          lateCompletes: 0
        };
        return ACHIEVEMENTS.map(a => ({
          ...a,
          unlocked: State.unlockedAchievements.has(a.id) || a.check(State, ctx)
        }));
      }
    };

    // ---------- Exporter for Share Image (NEW) ----------
    const ShareImage = {
      async generate(habit) {
        const streak = Habits.calculateStreak(habit);
        const strength = Habits.calculateStrength(habit);
        const canvas = document.createElement('canvas');
        canvas.width = 1080; canvas.height = 1080;
        const ctx = canvas.getContext('2d');

        // Background gradient
        const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
        grad.addColorStop(0, '#1a1a2e');
        grad.addColorStop(1, '#16213e');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1080, 1080);

        // Decorative circles
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 8; i++) {
          ctx.beginPath();
          ctx.arc(Math.random() * 1080, Math.random() * 1080, Math.random() * 80 + 40, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // App title
        ctx.fillStyle = '#8E8E93';
        ctx.font = '600 36px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('عاداتي برو', 540, 120);

        // Habit name
        ctx.fillStyle = '#fff';
        ctx.font = '800 64px -apple-system, sans-serif';
        ctx.fillText(habit.name.length > 25 ? habit.name.substring(0, 25) + '…' : habit.name, 540, 240);

        // Streak number HUGE
        ctx.fillStyle = '#FF9500';
        ctx.font = '900 320px -apple-system, sans-serif';
        ctx.fillText(streak.current, 540, 600);

        // Streak label
        ctx.fillStyle = '#fff';
        ctx.font = '600 56px -apple-system, sans-serif';
        ctx.fillText('🔥 يوم متتالي', 540, 700);

        // Stats row
        ctx.font = '500 32px -apple-system, sans-serif';
        ctx.fillStyle = '#8E8E93';
        ctx.fillText(`أطول سلسلة: ${streak.best}    •    قوة العادة: ${strength}%`, 540, 800);

        // Date
        ctx.font = '400 28px -apple-system, sans-serif';
        ctx.fillText(DateUtils.formatArabic(new Date()), 540, 920);

        // Footer
        ctx.fillStyle = '#48484A';
        ctx.font = '500 24px -apple-system, sans-serif';
        ctx.fillText('متتبع العادات الاحترافي', 540, 980);

        return canvas;
      },
      
      // Enhanced share with celebration
      async shareWithCelebration(habit) {
        try {
          const canvas = await this.generate(habit);
          const dataUrl = canvas.toDataURL('image/png');
          
          // Show celebration before sharing
          Feedback.celebrate();
          Feedback.playSound('achievement');
          
          // Try to share natively
          if (navigator.share && navigator.canShare) {
            const blob = await fetch(dataUrl).then(r => r.blob());
            const file = new File([blob], 'habit-progress.png', { type: 'image/png' });
            await navigator.share({
              files: [file],
              title: `تقدمي في ${habit.name}`,
              text: `أنا أحقق تقدمًا رائعًا في "${habit.name}" على عاداتي برو!`
            });
            UI.toast('تمت المشاركة بنجاح!', 'success');
          } else {
            // Fallback: download image
            const link = document.createElement('a');
            link.href = dataUrl;
            link.download = `habit-${habit.name.replace(/\s+/g, '-')}-${Date.now()}.png`;
            link.click();
            UI.toast('تم حفظ الصورة!', 'success');
          }
        } catch (err) {
          console.error('Share error:', err);
          UI.toast('فشلت المشاركة', 'error');
        }
      }
      async share(habit) {
        const canvas = await this.generate(habit);
        canvas.toBlob(async (blob) => {
          const file = new File([blob], `streak-${habit.name}.png`, { type: 'image/png' });
          if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
              await navigator.share({ files: [file], title: `سلسلة ${habit.name}`, text: `${streak.current} يوم متتالي! 🔥` });
            } catch(e) {}
          } else {
            // Fallback: download
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = `streak-${habit.name}.png`;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            UI.toast('تم حفظ الصورة ✓', 'success');
          }
        }, 'image/png');
      }
    };

    // ---------- UI Module ----------
    const UI = {
      el(id) { return document.getElementById(id); },
      
      // Enhanced toast notification system with multiple toasts support
      toast(msg, type = 'info') {
        const container = this.el('toastContainer');
        if (!container) return;
        
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icons = {
          success: '✓',
          error: '✕',
          warning: '⚠',
          info: 'ℹ'
        };
        
        toast.innerHTML = `
          <div class="toast-icon">${icons[type] || icons.info}</div>
          <span class="toast-message">${escapeHtml(msg)}</span>
          <button class="toast-close" aria-label="إغلاق">✕</button>
        `;
        
        container.appendChild(toast);
        
        // Close button functionality
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => {
          toast.style.animation = 'slide-up-fade 0.3s reverse';
          setTimeout(() => toast.remove(), 300);
        });
        
        // Celebration effect for achievements and successes
        if (type === 'success' || msg.includes('🏆') || msg.includes('إنجاز') || msg.includes('تهانينا')) {
          Feedback.haptic(50);
          Feedback.celebrate();
        } else if (type === 'error') {
          Feedback.haptic([30, 50, 30]);
        }
        
        // Auto-remove after delay
        const duration = type === 'error' ? 4000 : 2500;
        setTimeout(() => {
          if (toast.parentNode) {
            toast.style.animation = 'slide-up-fade 0.3s reverse';
            setTimeout(() => toast.remove(), 300);
          }
        }, duration);
      },
      
      // Toast with an action button (e.g., "تراجع"). Stays visible for 5s.
      toastWithAction(msg, actionLabel, actionCallback, type = 'info') {
        const container = this.el('toastContainer');
        if (!container) return;
        
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        toast.innerHTML = `
          <div class="toast-icon">${type === 'success' ? '✓' : 'ℹ'}</div>
          <span class="toast-message">${escapeHtml(msg)}</span>
          <button class="toast-action">${escapeHtml(actionLabel)}</button>
        `;
        
        container.appendChild(toast);
        
        const actionBtn = toast.querySelector('.toast-action');
        actionBtn.addEventListener('click', () => {
          actionCallback();
          toast.style.animation = 'slide-up-fade 0.3s reverse';
          setTimeout(() => toast.remove(), 300);
        });
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
          if (toast.parentNode) {
            toast.style.animation = 'slide-up-fade 0.3s reverse';
            setTimeout(() => toast.remove(), 300);
          }
        }, 5000);
      },
      
      // Show achievement badge with celebration
      showAchievement(title, description) {
        this.toast(`🏆 ${title}`, 'success');
        Feedback.showAchievement();
        
        // Optional: Show browser notification
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('🏆 إنجاز جديد!', {
            body: title + (description ? ' - ' + description : ''),
            icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="%23FFD60A"/><text x="12" y="16" text-anchor="middle" font-size="12" fill="white">🏆</text></svg>'
          });
        }
      },
      
      // Legacy triggerConfetti (kept for backward compatibility)
      triggerConfetti() {
        Feedback.celebrate();
      },
      render() {
        this.renderHeader();
        this.renderFilters();
        this.renderView();
        Achievements.check();
      },
      renderHeader() {
        this.el('greetingLabel').textContent = DateUtils.greeting();
        const stats = Habits.dailyStats();
        this.el('headerDate').textContent = DateUtils.formatArabic(new Date());
        if (stats.scheduled === 0) this.el('greetingTitle').textContent = 'أضف عادتك الأولى';
        else if (stats.done === stats.scheduled) this.el('greetingTitle').textContent = 'أحسنت! أكملت كل عاداتك';
        else if (stats.percent >= 50) this.el('greetingTitle').textContent = 'تقدم رائع اليوم';
        else this.el('greetingTitle').textContent = 'عاداتك بانتظارك';
        this.el('statDone').textContent = stats.done;
        this.el('statPending').textContent = stats.pending;
        this.el('statBestStreak').textContent = Habits.bestStreakAcross().best;
        const circumference = 2 * Math.PI * 25;
        const offset = circumference - (stats.percent / 100) * circumference;
        this.el('progressRing').style.strokeDashoffset = offset;
        this.el('progressText').textContent = stats.percent + '%';
      },
      renderFilters() {
        const today = new Date();
        const todayStr = DateUtils.todayStr();
        const counts = { all: 0, today: 0, pending: 0, strong: 0, weak: 0 };
        State.habits.forEach(h => {
          counts.all++;
          const scheduled = Habits.isScheduled(h, today);
          const status = Habits.getCompletion(h, todayStr);
          const isDone = h.hType === 'quant' ? (typeof status === 'number' && status >= h.target) : (status === 'completed' || status === 'skipped');
          if (scheduled) counts.today++;
          if (scheduled && !isDone) counts.pending++;
          const strength = Habits.calculateStrength(h);
          if (strength >= 70) counts.strong++;
          if (strength < 40) counts.weak++;
        });
        this.el('countAll').textContent = counts.all;
        this.el('countToday').textContent = counts.today;
        this.el('countPending').textContent = counts.pending;
        this.el('countStrong').textContent = counts.strong;
        this.el('countWeak').textContent = counts.weak;
        document.querySelectorAll('.filter-chip').forEach(chip => {
          chip.classList.toggle('active', chip.dataset.filter === State.activeFilter);
        });
      },
      renderView() {
        const view = State.currentView;
        const filters = this.el('filters');
        const fab = this.el('fabBtn');
        const homeView = this.el('homeView');
        const otherView = this.el('otherView');
        if (view === 'home') {
          homeView.style.display = 'block';
          otherView.style.display = 'none';
          otherView.innerHTML = '';
          filters.style.display = 'flex';
          fab.style.display = 'flex';
          this.renderList();
        } else {
          homeView.style.display = 'none';
          otherView.style.display = 'block';
          filters.style.display = 'none';
          fab.style.display = 'none';
          if (view === 'focus') this.renderFocusView();
          else if (view === 'insights') this.renderInsightsView();
          else if (view === 'garden') this.renderGardenView();
          else if (view === 'achievements') this.renderAchievementsView();
        }
        document.querySelectorAll('.nav-item').forEach(n => {
          const isActive = n.dataset.view === view;
          n.classList.toggle('active', isActive);
          n.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
      },
      renderList() {
        const list = this.el('habitList');
        const listHeader = this.el('listHeader');
        const habits = Habits.getDisplayList();
        if (State.habits.length === 0) {
          listHeader.style.display = 'none';
          list.innerHTML = `<div class="empty-state"><div class="empty-illustration"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div><div class="empty-title">ابدأ رحلتك</div><div class="empty-text">اضغط على زر + لإضافة عادتك الأولى. التغييرات الصغيرة يومياً تصنع فرقاً كبيراً.</div></div>`;
          return;
        }
        if (habits.length === 0) {
          listHeader.style.display = 'none';
          list.innerHTML = `<div class="empty-state"><div class="empty-illustration" style="background:linear-gradient(135deg, var(--text-3), var(--text-2));"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></div><div class="empty-title">لا توجد عادات</div><div class="empty-text">لا توجد عادات مطابقة للفلتر الحالي.</div></div>`;
          return;
        }
        listHeader.style.display = 'flex';
        list.innerHTML = habits.map((h, i) => this.renderHabitCard(h, i)).join('');
      },
      renderHabitCard(habit, index) {
        const streak = Habits.calculateStreak(habit);
        const strength = Habits.calculateStrength(habit);
        const strengthColor = strength >= 70 ? 'var(--green)' : strength >= 40 ? 'var(--orange)' : 'var(--red)';
        const streakClass = streak.current === 0 ? '' : streak.current >= 7 ? 'fire' : 'active';
        const today = new Date();
        let daysHtml = '';
        for (let i = 6; i >= 0; i--) {
          const date = DateUtils.addDays(today, -i);
          daysHtml += this.renderDayCell(habit, date);
        }
        const completedToday = Habits.isCompletedToday(habit);
        let cardClass = 'habit-card';
        if (completedToday) cardClass += ' completed-today';
        if (habit.hType === 'quant') cardClass += ' is-quant';
        if (habit.hType === 'negative') cardClass += ' negative';

        // Tags
        let tagsHtml = '';
        if (habit.hType === 'quant') tagsHtml += `<span class="habit-tag quant">كمية</span>`;
        if (habit.hType === 'negative') tagsHtml += `<span class="habit-tag neg">سلبية</span>`;
        if (habit.stack) tagsHtml += `<span class="habit-tag stack">🔗 ${escapeHtml(habit.stack)}</span>`;

        // Quant progress today
        let quantHtml = '';
        if (habit.hType === 'quant') {
          const todayStr = DateUtils.todayStr();
          const v = Habits.getCompletion(habit, todayStr);
          const value = typeof v === 'number' ? v : 0;
          const pct = Math.min(100, (value / habit.target) * 100);
          quantHtml = `<div class="quant-progress">
            <div class="quant-progress-header">
              <span class="quant-progress-value">${value}<span style="color:var(--text-2); font-size:13px; font-weight:500;"> / ${habit.target} ${escapeHtml(habit.unit || '')}</span></span>
              <span class="quant-progress-target">${Math.round(pct)}%</span>
            </div>
            <div class="quant-progress-bar"><div class="quant-progress-fill" style="width:${pct}%"></div></div>
          </div>`;
        }

        return `<div class="${cardClass}" data-habit-id="${habit.id}" style="animation-delay:${index * 0.04}s; --habit-color:${habit.color}">
          <div class="habit-card-header" data-action="open-detail" data-habit-id="${habit.id}">
            <div class="habit-icon-circle"></div>
            <div class="habit-info">
              <div class="habit-name">${escapeHtml(habit.name)}</div>
              <div class="habit-meta">
                <span>${Habits.scheduleLabel(habit)}</span>
                <span class="habit-meta-dot"></span>
                <span>قوة ${strength}%</span>
                ${tagsHtml ? '<span class="habit-meta-dot"></span>' + tagsHtml : ''}
              </div>
            </div>
            <div class="streak-badge ${streakClass}"><span>🔥</span><span>${streak.current}</span></div>
          </div>
          ${quantHtml}
          <div class="habit-strength">
            <div class="strength-track"><div class="strength-fill" style="width:${strength}%; background:${strengthColor};"></div></div>
            <div class="strength-percent">${strength}%</div>
          </div>
          <div class="day-grid">${daysHtml}</div>
        </div>`;
      },
      renderDayCell(habit, date) {
        const dateStr = DateUtils.format(date);
        const status = Habits.getCompletion(habit, dateStr);
        const scheduled = Habits.isScheduled(habit, date);
        const isToday = DateUtils.isToday(date);
        const isFuture = date > new Date() && !isToday;
        let classes = 'day-cell';
        let quantMark = '';
        if (habit.hType === 'quant') {
          if (typeof status === 'number' && status >= habit.target) {
            classes += ' completed quant';
            quantMark = `<span class="quant-mark">${status}</span>`;
          } else if (typeof status === 'number') {
            classes += ' completed quant';
            quantMark = `<span class="quant-mark">${status}</span>`;
          }
        } else {
          if (status === 'completed') classes += ' completed';
          else if (status === 'skipped') classes += ' skipped';
        }
        if (!scheduled) classes += ' not-scheduled';
        if (isToday) classes += ' today';
        if (isFuture) classes += ' future';
        return `<div class="${classes}" data-action="toggle-day" data-habit-id="${habit.id}" data-date="${dateStr}">
          <div class="day-cell-label">${WEEKDAY_LABELS[date.getDay()]}</div>
          <div class="day-cell-num">${date.getDate()}</div>
          ${quantMark}
          <svg class="check-icon" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </div>`;
      },

      // ===== Focus View (NEW) =====
      renderFocusView() {
        const today = new Date();
        const todayStr = DateUtils.todayStr();
        const scheduled = State.habits.filter(h => Habits.isScheduled(h, today));
        const container = this.el('otherView');
        if (scheduled.length === 0) {
          container.innerHTML = `<div class="focus-view"><div class="focus-intro"><div class="focus-intro-title">يوم راحة</div><div class="focus-intro-sub">لا توجد عادات مجدولة اليوم</div></div></div>`;
          return;
        }
        const items = scheduled.map(h => {
          const status = Habits.getCompletion(h, todayStr);
          const isDone = h.hType === 'quant' ? (typeof status === 'number' && status >= h.target) : (status === 'completed');
          let extra = '';
          if (h.hType === 'quant') {
            const v = typeof status === 'number' ? status : 0;
            extra = `<div class="focus-quant">
              <button class="focus-quant-btn" data-action="quant-dec" data-habit-id="${h.id}">−</button>
              <div class="focus-quant-value">${v} / ${h.target} ${escapeHtml(h.unit || '')}</div>
              <button class="focus-quant-btn" data-action="quant-inc" data-habit-id="${h.id}">+</button>
            </div>`;
          }
          return `<div class="focus-item ${isDone ? 'done' : ''}" style="--habit-color:${h.color}" data-habit-id="${h.id}">
            <div class="focus-checkbox" data-action="focus-toggle" data-habit-id="${h.id}">
              <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <div class="focus-info">
              <div class="focus-name">${escapeHtml(h.name)}</div>
              <div class="focus-meta">${Habits.scheduleLabel(h)} • ${Habits.typeLabel(h)}</div>
              ${extra}
            </div>
          </div>`;
        }).join('');
        container.innerHTML = `<div class="focus-view">
          <div class="focus-intro">
            <div class="focus-intro-title">ركز على اليوم</div>
            <div class="focus-intro-sub">${scheduled.length} عادة بانتظارك</div>
          </div>
          ${items}
        </div>`;
      },

      // ===== Insights View (NEW) =====
      renderInsightsView() {
        const insights = Analytics.weeklyInsights();
        const top = Analytics.topHabits(5);
        const correlations = Analytics.correlations();
        const trendClass = insights.trend > 0 ? 'up' : insights.trend < 0 ? 'down' : 'same';
        const trendArrow = insights.trend > 0 ? '↑' : insights.trend < 0 ? '↓' : '→';

        const bars = insights.days.map(d => {
          const height = Math.max(4, d.value * 1.0);
          const isPeak = d === insights.peakDay;
          return `<div class="insight-bar ${isPeak ? 'peak' : ''}" style="height:${height}%">
            <div class="insight-bar-value">${d.value}</div>
            <div class="insight-bar-label">${d.label}</div>
          </div>`;
        }).join('');

        const topRows = top.map((t, i) => {
          const colors = ['var(--yellow)', 'var(--text-3)', 'var(--orange)', 'var(--purple)', 'var(--blue)'];
          return `<div class="insight-row">
            <div class="insight-row-icon" style="background:${colors[i]}22; color:${colors[i]};">${i+1}</div>
            <div class="insight-row-info">
              <div class="insight-row-name">${escapeHtml(t.habit.name)}</div>
              <div class="insight-row-meta">قوة ${t.strength}% • أطول سلسلة ${t.streak.best}</div>
            </div>
            <div class="insight-row-value" style="color:var(--orange)">🔥 ${t.streak.current}</div>
          </div>`;
        }).join('');

        const corrRows = correlations.length === 0
          ? `<div style="text-align:center; color:var(--text-2); padding:20px; font-size:13px;">لا توجد بيانات كافية لتحليل الارتباطات. استخدم التطبيق لأسبوع آخر على الأقل.</div>`
          : correlations.map(c => {
              const pct = Math.round(Math.abs(c.value) * 100);
              const cls = c.value > 0.5 ? 'strong' : c.value > 0.3 ? 'medium' : 'weak';
              const sign = c.value > 0 ? '+' : '';
              return `<div class="correlation-row">
                <div class="corr-strength ${cls}">${sign}${pct}%</div>
                <div class="corr-info">عندما تُكمل <strong>${escapeHtml(c.a.name)}</strong>، تميل لإكمال <strong>${escapeHtml(c.b.name)}</strong> في نفس اليوم.</div>
              </div>`;
            }).join('');

        this.el('otherView').innerHTML = `<div class="insights-container">
          <div class="insight-card">
            <div class="insight-card-title">إنجاز هذا الأسبوع</div>
            <div class="insight-hero">
              <div class="insight-hero-number">${insights.thisPct}%</div>
              <div class="insight-hero-label">${insights.thisWeekDone} من ${insights.thisWeekTotal} عادة مكتملة</div>
              <div class="insight-hero-trend ${trendClass}">${trendArrow} ${Math.abs(insights.trend)}% عن الأسبوع الماضي</div>
            </div>
          </div>
          <div class="insight-card">
            <div class="insight-card-title">الأسبوع حسب اليوم</div>
            <div class="insight-bars" style="margin-top:24px; margin-bottom:24px;">${bars}</div>
          </div>
          <div class="insight-card">
            <div class="insight-card-title">أفضل العادات</div>
            ${topRows || '<div style="text-align:center; color:var(--text-2); padding:20px;">لا توجد بيانات</div>'}
          </div>
          <div class="insight-card">
            <div class="insight-card-title">روابط بين العادات</div>
            ${corrRows}
            <div style="font-size:11px; color:var(--text-2); margin-top:12px; line-height:1.5; padding:8px 10px; background:var(--card-2); border-radius:8px;">
              ℹ️ هذه الارتباطات استكشافية وقد لا تكون سببية. تحتاج لـ 10 أيام بيانات على الأقل لكل عادة.
            </div>
          </div>
        </div>`;
      },

      // ===== Garden View (NEW) =====
      renderGardenView() {
        if (State.habits.length === 0) {
          this.el('otherView').innerHTML = `<div class="empty-state"><div class="empty-illustration" style="background:linear-gradient(135deg, var(--green), var(--mint));"><svg viewBox="0 0 24 24"><path d="M12 22V8M12 8c0-3 2-5 5-5s5 2 5 5-2 5-5 5h-5z"/></svg></div><div class="empty-title">حديقتك فارغة</div><div class="empty-text">أضف عادات لتنمو فيها الأشجار وتزدهر مع كل يوم إكمال.</div></div>`;
          return;
        }
        const trees = State.habits.map(h => {
          const streak = Habits.calculateStreak(h);
          const stage = Garden.getStage(streak.current);
          const svg = Garden.renderSVG(streak.current, h.color);
          return `<div class="garden-tree-card" data-action="open-detail" data-habit-id="${h.id}">
            <div class="garden-tree-header">
              <div class="garden-tree-name">${escapeHtml(h.name)}</div>
              <div class="garden-tree-stats">🔥 ${streak.current} يوم • ${stage.name}</div>
            </div>
            <div class="garden-svg-wrap">${svg}</div>
            <div class="garden-stage">${stage.name}</div>
          </div>`;
        }).join('');
        this.el('otherView').innerHTML = `<div class="garden-container">${trees}</div>`;
      },

      // ===== Achievements View (NEW) =====
      renderAchievementsView() {
        const all = Achievements.getAll();
        const unlocked = all.filter(a => a.unlocked).length;
        const cards = all.map(a => `
          <div class="achievement-card ${a.unlocked ? '' : 'locked'}">
            <div class="achievement-icon">${a.icon}</div>
            <div class="achievement-title">${a.title}</div>
            <div class="achievement-desc">${a.desc}</div>
          </div>
        `).join('');
        this.el('otherView').innerHTML = `<div class="achievements-container">
          <div class="insight-card" style="text-align:center; padding:24px;">
            <div class="insight-hero-number" style="font-size:48px;">${unlocked}/${all.length}</div>
            <div class="insight-hero-label" style="margin-top:8px;">إنجازات مفتوحة</div>
          </div>
          <div class="achievements-grid">${cards}</div>
        </div>`;
      },

      // ===== Editor =====
      openEditor(habitId) {
        State.editingHabitId = habitId;
        if (habitId) {
          const h = Habits.getById(habitId);
          if (!h) return;
          this.el('editorTitle').textContent = 'تعديل العادة';
          this.el('deleteSection').style.display = 'block';
          State.formDraft = {
            name: h.name, color: h.color, scheduleType: h.schedule.type,
            weeklyDays: [...h.schedule.days], frequency: h.schedule.frequency,
            hType: h.hType, target: h.target, unit: h.unit, stack: h.stack, reminder: h.reminder
          };
        } else {
          this.el('editorTitle').textContent = 'عادة جديدة';
          this.el('deleteSection').style.display = 'none';
          State.formDraft = { color: COLORS[1].value, scheduleType: 'daily', weeklyDays: [0,1,2,3,4,5,6], frequency: 3, hType: 'normal', target: 8, unit: 'أكواب', stack: '', reminder: '', name: '' };
        }
        this.renderEditor();
        this.el('editorOverlay').classList.add('active');
        setTimeout(() => this.el('habitNameInput').focus(), 350);
      },
      renderEditor() {
        this.el('habitNameInput').value = State.formDraft.name || '';
        this.el('stackInput').value = State.formDraft.stack || '';
        this.el('reminderInput').value = State.formDraft.reminder || '';
        this.el('targetValue').textContent = State.formDraft.target;
        this.el('unitInput').value = State.formDraft.unit || '';
        this.el('colorGrid').innerHTML = COLORS.map(c => `<div class="color-swatch ${c.value === State.formDraft.color ? 'selected' : ''}" style="background:${c.value}" data-color="${c.value}"></div>`).join('');
        document.querySelectorAll('#habitTypeSegmented .segmented-btn').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.htype === State.formDraft.hType);
        });
        this.el('quantOptions').style.display = State.formDraft.hType === 'quant' ? 'block' : 'none';
        document.querySelectorAll('#scheduleSegmented .segmented-btn').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.type === State.formDraft.scheduleType);
        });
        this.el('weeklyOptions').style.display = State.formDraft.scheduleType === 'weekly' ? 'block' : 'none';
        this.el('frequencyOptions').style.display = State.formDraft.scheduleType === 'frequency' ? 'block' : 'none';
        this.el('weekdayGrid').innerHTML = WEEKDAY_LABELS.map((label, idx) => `<button class="weekday-btn ${State.formDraft.weeklyDays.includes(idx) ? 'selected' : ''}" data-day="${idx}">${label}</button>`).join('');
        this.el('freqValue').textContent = State.formDraft.frequency;
        this.el('targetMinus').disabled = State.formDraft.target <= 1;
      },
      closeEditor() { this.el('editorOverlay').classList.remove('active'); State.editingHabitId = null; },
      saveEditor() {
        const name = this.el('habitNameInput').value.trim();
        if (!name) { UI.toast('اكتب اسم العادة أولاً', 'error'); return; }
        State.formDraft.unit = this.el('unitInput').value.trim();
        State.formDraft.stack = this.el('stackInput').value.trim();
        State.formDraft.reminder = this.el('reminderInput').value;
        const draft = { ...State.formDraft, name };
        if (State.editingHabitId) {
          Habits.update(State.editingHabitId, draft);
          UI.toast('تم تحديث العادة ✓', 'success');
        } else {
          Habits.create(draft);
          UI.toast('تم إنشاء العادة ✓', 'success');
        }
        // Schedule reminders if needed
        if (draft.reminder) Notifications.scheduleAll();
        this.closeEditor(); this.render();
      },

      // ===== Detail =====
      openDetail(habitId) {
        const h = Habits.getById(habitId); if (!h) return;
        State.detailHabitId = habitId;
        this.el('detailName').textContent = h.name;
        this.el('detailHeroIcon').style.background = h.color;
        this.el('detailSchedule').textContent = 'التكرار: ' + Habits.scheduleLabel(h) + ' • ' + Habits.typeLabel(h);
        const streak = Habits.calculateStreak(h);
        const strength = Habits.calculateStrength(h);
        this.el('statCurrent').textContent = streak.current;
        this.el('statBest').textContent = streak.best;
        this.el('statStrength').textContent = strength + '%';
        this.renderHeatmap(h);
        this.renderRecentDays(h);
        this.renderJournal(h);
        this.el('detailOverlay').classList.add('active');
      },
      closeDetail() { this.el('detailOverlay').classList.remove('active'); State.detailHabitId = null; this.render(); },
      renderHeatmap(habit) {
        const WEEKS = 13;
        const today = new Date();
        const todayDay = today.getDay();
        const startDate = DateUtils.addDays(today, -((WEEKS - 1) * 7 + todayDay));
        let monthLabelsHtml = '';
        let lastMonth = -1;
        for (let week = 0; week < WEEKS; week++) {
          const date = DateUtils.addDays(startDate, week * 7);
          const m = date.getMonth();
          if (m !== lastMonth) { monthLabelsHtml += `<span>${MONTHS_SHORT[m]}</span>`; lastMonth = m; }
          else { monthLabelsHtml += `<span></span>`; }
        }
        this.el('monthLabels').innerHTML = monthLabelsHtml;
        let html = '';
        for (let day = 0; day < 7; day++) {
          html += '<div class="heatmap-row">';
          for (let week = 0; week < WEEKS; week++) {
            const date = DateUtils.addDays(startDate, week * 7 + day);
            const dateStr = DateUtils.format(date);
            const isFuture = date > today && !DateUtils.isSameDay(date, today);
            const isScheduled = Habits.isScheduled(habit, date);
            const status = Habits.getCompletion(habit, dateStr);
            let cls = 'heatmap-cell';
            if (isFuture) cls += ' future';
            else if (status === 'skipped') cls += ' skipped';
            else if (habit.hType === 'quant' && typeof status === 'number') {
              if (status >= habit.target) cls += ' level-4';
              else if (status >= habit.target * 0.5) cls += ' level-3';
              else cls += ' level-2';
            }
            else if (status === 'completed') cls += ' level-4';
            else if (!isScheduled) cls += ' level-0';
            else cls += ' level-1';
            html += `<div class="${cls}" title="${dateStr}"></div>`;
          }
          html += '</div>';
        }
        const heatmap = this.el('heatmap');
        heatmap.innerHTML = html;
        heatmap.style.setProperty('--habit-color', habit.color);
        // Update legend cells to use the habit's color
        const legend = this.el('heatmapLegend');
        if (legend) {
          legend.querySelectorAll('.legend-mid').forEach(cell => {
            cell.style.background = habit.color;
          });
        }
      },
      renderRecentDays(habit) {
        const today = new Date();
        let html = '';
        for (let i = 0; i < 7; i++) {
          const date = DateUtils.addDays(today, -i);
          const dateStr = DateUtils.format(date);
          const status = Habits.getCompletion(habit, dateStr);
          const scheduled = Habits.isScheduled(habit, date);
          const dateLabel = i === 0 ? 'اليوم' : (i === 1 ? 'أمس' : DateUtils.formatArabic(date));
          let statusLabel = 'غير مجدول', statusClass = '';
          if (scheduled) {
            if (habit.hType === 'quant') {
              if (typeof status === 'number') {
                statusLabel = `${status} / ${habit.target} ${habit.unit || ''}`;
                if (status >= habit.target) { statusLabel += ' ✓'; statusClass = 'completed'; }
              } else if (i === 0) statusLabel = 'بانتظار الإكمال';
              else statusLabel = '✗ غير مكتمل';
            } else if (status === 'completed') { statusLabel = '✓ مكتمل'; statusClass = 'completed'; }
            else if (status === 'skipped') { statusLabel = '⏭ يوم راحة'; statusClass = 'skipped'; }
            else if (i === 0) statusLabel = 'بانتظار الإكمال';
            else statusLabel = '✗ غير مكتمل';
          }
          const completeActive = (habit.hType === 'quant' ? false : status === 'completed') ? 'active complete' : '';
          const skipActive = status === 'skipped' ? 'active skip' : '';
          html += `<div class="recent-day-row">
            <div class="recent-day-info">
              <div class="recent-day-date">${dateLabel}</div>
              <div class="recent-day-status ${statusClass}">${statusLabel}</div>
            </div>
            <div class="recent-day-actions">
              <button class="action-pill ${completeActive}" data-action="set-status" data-habit-id="${habit.id}" data-date="${dateStr}" data-status="completed">✓</button>
              <button class="action-pill ${skipActive}" data-action="set-status" data-habit-id="${habit.id}" data-date="${dateStr}" data-status="skipped">⏭</button>
            </div>
          </div>`;
        }
        this.el('recentDaysList').innerHTML = html;
      },
      renderJournal(habit) {
        const todayStr = DateUtils.todayStr();
        const todayEntry = habit.journals && habit.journals[todayStr] ? habit.journals[todayStr] : '';
        this.el('journalInput').value = todayEntry;
        // History
        const dates = habit.journals ? Object.keys(habit.journals).sort().reverse().filter(d => d !== todayStr).slice(0, 5) : [];
        if (dates.length === 0) {
          this.el('journalHistory').innerHTML = '';
          return;
        }
        const historyHtml = dates.map(d => {
          const date = DateUtils.parse(d);
          const label = DateUtils.isToday(date) ? 'اليوم' : DateUtils.formatArabic(date);
          return `<div class="journal-entry">
            <div class="journal-entry-date">${label}</div>
            <div class="journal-entry-text">${escapeHtml(habit.journals[d])}</div>
          </div>`;
        }).join('');
        this.el('journalHistory').innerHTML = `<div class="modal-label" style="margin-top:14px;">سجل الملاحظات</div>${historyHtml}`;
      },
      saveJournal() {
        if (!State.detailHabitId) return;
        const h = Habits.getById(State.detailHabitId);
        if (!h) return;
        const text = this.el('journalInput').value.trim();
        const todayStr = DateUtils.todayStr();
        if (!h.journals) h.journals = {};
        if (text) h.journals[todayStr] = text;
        else delete h.journals[todayStr];
        Storage.save();
      },

      // ===== Settings =====
      openSettings() {
        this.el('statHabitsCount').textContent = State.habits.length;
        this.el('statTotalCompletions').textContent = Habits.totalCompletions().total;
        // Theme options
        document.querySelectorAll('.theme-option').forEach(opt => {
          opt.classList.toggle('selected', opt.dataset.theme === Settings.data.theme);
        });
        this.el('soundToggle').classList.toggle('on', Settings.data.sound);
        this.el('hapticToggle').classList.toggle('on', Settings.data.haptic);
        this.el('settingsOverlay').classList.add('active');
      },
      closeSettings() { this.el('settingsOverlay').classList.remove('active'); },

      showActionSheet(habitId, dateStr) {
        State.pendingDayAction = { habitId, dateStr };
        const h = Habits.getById(habitId); if (!h) return;
        const status = Habits.getCompletion(h, dateStr);
        this.el('actionComplete').textContent = status === 'completed' ? '✓ مكتمل (إلغاء)' : '✓ إكمال';
        this.el('actionSkip').textContent = status === 'skipped' ? '⏭ يوم راحة (إلغاء)' : '⏭ تخطي اليوم';
        this.el('dayActionSheet').classList.add('active');
      },
      hideActionSheet() { this.el('dayActionSheet').classList.remove('active'); State.pendingDayAction = null; },
      showSortMenu() {
        const labels = { streak: 'حسب السلسلة', strength: 'حسب القوة', name: 'حسب الاسم', created: 'الأحدث' };
        this.el('sortLabel').textContent = labels[State.sortMode];
        document.querySelectorAll('.sort-option').forEach(opt => {
          opt.classList.toggle('selected', opt.dataset.sort === State.sortMode);
        });
        this.el('sortMenu').classList.add('active');
      },
      hideSortMenu() { this.el('sortMenu').classList.remove('active'); }
    };

    // ---------- Events ----------
    const Events = {
      init() {
        this.on('click', '#fabBtn', () => UI.openEditor(null));
        this.on('click', '#settingsBtn', () => UI.openSettings());
        this.on('click', '#settingsClose', () => UI.closeSettings());
        this.on('click', '#exportRow', () => { Storage.exportJSON(); UI.toast('تم تصدير JSON ✓', 'success'); });
        this.on('click', '#exportCsvRow', () => { Storage.exportCSV(); UI.toast('تم تصدير CSV ✓', 'success'); });
        this.on('click', '#importRow', () => this.el('importFile').click());
        this.on('click', '#importLoopRow', () => this.el('importLoopFile').click());
        this.on('change', '#importFile', (e) => {
          const file = e.target.files[0]; if (!file) return;
          Storage.importJSON(file, (ok) => {
            if (ok) { UI.toast('تم الاستيراد بنجاح ✓', 'success'); UI.render(); UI.closeSettings(); }
            else { UI.toast('فشل الاستيراد', 'error'); }
            e.target.value = '';
          });
        });
        this.on('change', '#importLoopFile', (e) => {
          const file = e.target.files[0]; if (!file) return;
          Storage.importLoopDB(file, (ok, count) => {
            if (ok) { UI.toast(`تم استيراد ${count} عادة من Loop ✓`, 'success'); UI.render(); UI.closeSettings(); }
            else { UI.toast('فشل استيراد Loop', 'error'); }
            e.target.value = '';
          });
        });

        // Theme picker
        this.on('click', '.theme-option', (e) => {
          Settings.data.theme = e.target.closest('.theme-option').dataset.theme;
          Settings.save(); Settings.apply();
          document.querySelectorAll('.theme-option').forEach(o => o.classList.toggle('selected', o.dataset.theme === Settings.data.theme));
        });
        // Toggles
        this.on('click', '#soundToggle', () => {
          Settings.data.sound = !Settings.data.sound;
          Settings.save();
          UI.el('soundToggle').classList.toggle('on', Settings.data.sound);
        });
        this.on('click', '#hapticToggle', () => {
          Settings.data.haptic = !Settings.data.haptic;
          Settings.save();
          UI.el('hapticToggle').classList.toggle('on', Settings.data.haptic);
          if (Settings.data.haptic) Feedback.haptic(30);
        });

        // Editor
        this.on('click', '#editorCancel', () => UI.closeEditor());
        this.on('click', '#editorSave', () => UI.saveEditor());
        this.on('click', '#editorDelete', () => {
          if (State.editingHabitId && confirm('هل أنت متأكد من حذف هذه العادة؟ سيتم حفظها مؤقتاً ويمكنك التراجع خلال 5 ثوانٍ.')) {
            const deletedHabit = Habits.getById(State.editingHabitId);
            Habits.delete(State.editingHabitId);
            UI.closeEditor(); UI.render();
            UI.toastWithAction('تم حذف العادة', 'تراجع', () => {
              if (deletedHabit) {
                State.habits.push(deletedHabit);
                Habits._invalidateCache();
                Storage.save();
                UI.render();
                UI.toast('تم استرجاع العادة ✓', 'success');
              }
            });
          }
        });
        this.on('input', '#habitNameInput', (e) => { State.formDraft.name = e.target.value; });
        this.on('input', '#unitInput', (e) => { State.formDraft.unit = e.target.value; });
        this.on('input', '#stackInput', (e) => { State.formDraft.stack = e.target.value; });
        this.on('change', '#reminderInput', (e) => { State.formDraft.reminder = e.target.value; });
        this.on('click', '#colorGrid .color-swatch', (e) => { State.formDraft.color = e.target.dataset.color; UI.renderEditor(); });
        this.on('click', '#habitTypeSegmented .segmented-btn', (e) => { State.formDraft.hType = e.target.dataset.htype; UI.renderEditor(); });
        this.on('click', '#scheduleSegmented .segmented-btn', (e) => { State.formDraft.scheduleType = e.target.dataset.type; UI.renderEditor(); });
        this.on('click', '#weekdayGrid .weekday-btn', (e) => {
          const day = parseInt(e.target.dataset.day, 10);
          const arr = State.formDraft.weeklyDays;
          const idx = arr.indexOf(day);
          if (idx >= 0) arr.splice(idx, 1); else arr.push(day);
          arr.sort(); UI.renderEditor();
        });
        this.on('click', '#freqMinus', () => { if (State.formDraft.frequency > 1) { State.formDraft.frequency--; UI.renderEditor(); } });
        this.on('click', '#freqPlus', () => { if (State.formDraft.frequency < 7) { State.formDraft.frequency++; UI.renderEditor(); } });
        this.on('click', '#targetMinus', () => { if (State.formDraft.target > 1) { State.formDraft.target--; UI.renderEditor(); } });
        this.on('click', '#targetPlus', () => { if (State.formDraft.target < 999) { State.formDraft.target++; UI.renderEditor(); } });

        // Detail
        this.on('click', '#detailClose', () => UI.closeDetail());
        this.on('click', '#detailEdit', () => {
          if (State.detailHabitId) {
            UI.saveJournal();
            UI.el('detailOverlay').classList.remove('active');
            setTimeout(() => UI.openEditor(State.detailHabitId), 200);
          }
        });
        this.on('input', '#journalInput', () => { /* save on close */ });
        this.on('click', '#shareStreakBtn', () => {
          if (State.detailHabitId) {
            const h = Habits.getById(State.detailHabitId);
            ShareImage.share(h);
          }
        });

        // Action sheet
        this.on('click', '#actionComplete', () => this.handleAction('completed'));
        this.on('click', '#actionSkip', () => this.handleAction('skipped'));
        this.on('click', '#actionClear', () => this.handleAction(null));
        this.on('click', '#actionCancel', () => UI.hideActionSheet());

        // Filters
        this.on('click', '.filter-chip', (e) => {
          State.activeFilter = e.target.closest('.filter-chip').dataset.filter;
          UI.render();
        });

        // Sort
        this.on('click', '#sortBtn', () => UI.showSortMenu());
        this.on('click', '.sort-option', (e) => {
          State.sortMode = e.target.closest('.sort-option').dataset.sort;
          UI.hideSortMenu(); UI.render();
        });

        // Bottom nav
        this.on('click', '.nav-item', (e) => {
          State.currentView = e.target.closest('.nav-item').dataset.view;
          UI.renderView();
          UI.renderHeader();
        });

        // Long-press for day cells
        const list = UI.el('habitList');
        this.attachLongPress(list, '[data-action="toggle-day"]', (cell) => {
          UI.showActionSheet(cell.dataset.habitId, cell.dataset.date);
        });

        // Close modals on overlay click
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
          overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
              if (overlay.id === 'detailOverlay') UI.saveJournal();
              overlay.classList.remove('active');
              if (overlay.id === 'detailOverlay') { State.detailHabitId = null; UI.render(); }
              else if (overlay.id === 'editorOverlay') { State.editingHabitId = null; }
            }
          });
        });

        document.addEventListener('click', (e) => {
          const menu = UI.el('sortMenu');
          if (menu.classList.contains('active') && !menu.contains(e.target) && !e.target.closest('#sortBtn')) UI.hideSortMenu();
          const sheet = UI.el('dayActionSheet');
          if (sheet.classList.contains('active') && !sheet.contains(e.target) && !e.target.closest('[data-action="toggle-day"]')) UI.hideActionSheet();
        }, true);

        // Main click delegation
        document.addEventListener('click', (e) => {
          const dayCell = e.target.closest('[data-action="toggle-day"]');
          if (dayCell) {
            const habitId = dayCell.dataset.habitId;
            const dateStr = dayCell.dataset.date;
            const habit = Habits.getById(habitId); if (!habit) return;
            const date = DateUtils.parse(dateStr);
            if (date > new Date() && !DateUtils.isToday(date)) { UI.toast('لا يمكن تفعيل يوم مستقبلي', 'error'); return; }
            Habits.toggle(habit, dateStr);
            const wasCompleted = Habits.isCompletedToday(habit) && DateUtils.isToday(date);
            if (wasCompleted) { Feedback.haptic(15); Feedback.playSound('complete'); }
            else { Feedback.haptic(8); Feedback.playSound('undo'); }
            UI.render();
            return;
          }
          // Focus view toggles
          const focusToggle = e.target.closest('[data-action="focus-toggle"]');
          if (focusToggle) {
            const habit = Habits.getById(focusToggle.dataset.habitId);
            if (habit) {
              Habits.toggle(habit, DateUtils.todayStr());
              const done = Habits.isCompletedToday(habit);
              if (done) { Feedback.haptic(15); Feedback.playSound('complete'); }
              else { Feedback.haptic(8); Feedback.playSound('undo'); }
              UI.renderView(); UI.renderHeader();
            }
            return;
          }
          const quantInc = e.target.closest('[data-action="quant-inc"]');
          if (quantInc) {
            const habit = Habits.getById(quantInc.dataset.habitId);
            if (habit) {
              const todayStr = DateUtils.todayStr();
              const v = typeof Habits.getCompletion(habit, todayStr) === 'number' ? Habits.getCompletion(habit, todayStr) : 0;
              Habits.setQuantValue(habit, todayStr, v + 1);
              Feedback.haptic(8); Feedback.playSound('complete');
              UI.renderView(); UI.renderHeader();
            }
            return;
          }
          const quantDec = e.target.closest('[data-action="quant-dec"]');
          if (quantDec) {
            const habit = Habits.getById(quantDec.dataset.habitId);
            if (habit) {
              const todayStr = DateUtils.todayStr();
              const v = typeof Habits.getCompletion(habit, todayStr) === 'number' ? Habits.getCompletion(habit, todayStr) : 0;
              Habits.setQuantValue(habit, todayStr, Math.max(0, v - 1));
              Feedback.haptic(8);
              UI.renderView(); UI.renderHeader();
            }
            return;
          }
          const detailTrigger = e.target.closest('[data-action="open-detail"]');
          if (detailTrigger) { UI.openDetail(detailTrigger.dataset.habitId); return; }
          const statusBtn = e.target.closest('[data-action="set-status"]');
          if (statusBtn) {
            const habitId = statusBtn.dataset.habitId;
            const dateStr = statusBtn.dataset.date;
            const newStatus = statusBtn.dataset.status;
            const habit = Habits.getById(habitId); if (!habit) return;
            const current = Habits.getCompletion(habit, dateStr);
            Habits.setCompletion(habit, dateStr, current === newStatus ? null : newStatus);
            Feedback.haptic(15);
            UI.openDetail(habitId);
            return;
          }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
          if (e.target.matches('input, textarea')) return;
          if (e.metaKey || e.ctrlKey) {
            if (e.key === 'n') { e.preventDefault(); UI.openEditor(null); }
          }
          if (e.key === 'Escape') {
            document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
            UI.hideSortMenu(); UI.hideActionSheet();
          }
        });

        document.addEventListener('visibilitychange', () => { if (!document.hidden) UI.render(); });
      },
      on(type, selector, handler) {
        document.addEventListener(type, (e) => {
          const el = e.target.closest(selector);
          if (el) handler.call(el, e);
        });
      },
      el(id) { return document.getElementById(id); },
      handleAction(status) {
        if (!State.pendingDayAction) return;
        const { habitId, dateStr } = State.pendingDayAction;
        const habit = Habits.getById(habitId); if (!habit) return;
        const date = DateUtils.parse(dateStr);
        if (date > new Date() && !DateUtils.isToday(date)) { UI.toast('لا يمكن تعديل يوم مستقبلي', 'error'); UI.hideActionSheet(); return; }
        const current = Habits.getCompletion(habit, dateStr);
        Habits.setCompletion(habit, dateStr, current === status ? null : status);
        Feedback.haptic(15);
        UI.hideActionSheet(); UI.render();
      },
      attachLongPress(container, selector, callback) {
        let timer = null, triggered = false, startX = 0, startY = 0;
        const start = (e) => {
          const target = e.target.closest(selector); if (!target) return;
          triggered = false;
          const touch = e.touches ? e.touches[0] : e;
          startX = touch.clientX; startY = touch.clientY;
          timer = setTimeout(() => {
            triggered = true;
            if (navigator.vibrate) navigator.vibrate(20);
            callback(target);
          }, 450);
        };
        const move = (e) => {
          if (!timer) return;
          const touch = e.touches ? e.touches[0] : e;
          if (Math.abs(touch.clientX - startX) > 10 || Math.abs(touch.clientY - startY) > 10) { clearTimeout(timer); timer = null; }
        };
        const end = (e) => {
          if (timer) { clearTimeout(timer); timer = null; }
          if (triggered) { e.preventDefault(); e.stopPropagation(); triggered = false; }
        };
        container.addEventListener('touchstart', start, { passive: true });
        container.addEventListener('touchmove', move, { passive: true });
        container.addEventListener('touchend', end);
        container.addEventListener('touchcancel', end);
        container.addEventListener('contextmenu', (e) => {
          const target = e.target.closest(selector);
          if (target) { e.preventDefault(); callback(target); }
        });
      }
    };

    // ---------- Boot ----------
    Settings.load();
    Settings.apply();
    Storage.load();
    Events.init();
    UI.render();
    
    // Schedule reminders on load
    Notifications.scheduleAll();
    
    // Request notification permission (non-blocking)
    if ('Notification' in window && Notification.permission === 'default') {
      // Ask for permission on first user interaction
      document.addEventListener('click', () => {
        Notification.requestPermission().then(permission => {
          console.log('🔔 Notification permission:', permission);
        });
      }, { once: true });
    }

    // Flush pending writes when the page is hidden or unloaded
    // (prevents data loss with debounced saves)
    window.addEventListener('beforeunload', () => Storage.saveNow());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) Storage.saveNow();
    });

  })();
