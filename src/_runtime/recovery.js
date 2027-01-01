// Recovery build. A stored payload from a newer version is never overwritten
// by the ordinary app, which leaves the phone locked and unable to read its
// own data. This module gives that state a way out without losing anything:
// the newer payload (core and all four journals) is copied to its own key
// first, it can be exported unchanged, and an older backup the user picks can
// replace it after a confirmation that names what is in the file and what it
// will replace. The copy is never restored silently, and it can be put back or
// removed from Settings for as long as it exists.
// The panel never states a version of its own: the build carries it, read when the
// panel is drawn (version.js may load after this module).
const recoveryVersion = () => (typeof self !== 'undefined' && self.APP_VERSION) ? self.APP_VERSION : '';
const Recovery = {
  NEWER_KEY: STORAGE_KEY + '.newer',
  FORMAT: 'habits-pro-retained-1',
  BACKUP: 'habits-pro-isolated-backup-1',
  start() {
    if (Storage._locked) {
      this.keep();
      this.panel();
    }
    // A retained copy is offered, never applied: a live core the app can read
    // always wins over the copy.
    if (this.retained()) this.row();
    // The settings sheet is re-rendered as the app runs, so the entry is put
    // back each time it is opened while the copy still exists.
    document.addEventListener('click', e => {
      if (e.target.closest?.('#settingsBtn') && this.retained()) setTimeout(() => this.row(), 60);
    });
  },
  keys() {
    return {core: STORAGE_KEY, ...ReleaseData.journalKeys()};
  },
  // Only a core the app cannot read is worth keeping. A readable live core is
  // the user's current data and is never replaced by the copy.
  newer() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) return null;
      const parsed = JSON.parse(raw);
      const from = Number(parsed?.schemaVersion) || SCHEMA_VERSION;
      return from > SCHEMA_VERSION ? parsed : null;
    } catch (_) {return null;}
  },
  keep() {
    const core = this.newer();
    if (!core) return false;
    const journals = {};
    for (const [name, key] of Object.entries(ReleaseData.journalKeys())) {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;
      try {journals[name] = JSON.parse(raw);} catch (_) {journals[name] = raw;}
    }
    try {
      localStorage.setItem(this.NEWER_KEY, JSON.stringify({format: this.FORMAT, keptAt: new Date().toISOString(), core, journals}));
      return true;
    } catch (_) {return false;}
  },
  retained() {
    try {
      const raw = localStorage.getItem(this.NEWER_KEY);
      if (raw === null) return null;
      const held = JSON.parse(raw);
      return held && held.core && typeof held.core === 'object' ? held : null;
    } catch (_) {return null;}
  },
  count(held) {
    const habits = Array.isArray(held?.core?.habits) ? held.core.habits : (Array.isArray(held?.habits) ? held.habits : []);
    return {habits: habits.length, days: habits.reduce((sum, h) => sum + Object.keys(h?.completions || {}).length, 0)};
  },
  version(p) {
    const v = Number(p?.core?.schemaVersion ?? p?.schemaVersion ?? p?.version);
    return Number.isFinite(v) ? v : null;
  },
  panel() {
    const version = recoveryVersion();
    const main = document.getElementById('main-content');
    if (!main || document.getElementById('recoveryPanel')) return;
    const held = this.retained();
    const now = this.count(held);
    const box = document.createElement('section');
    box.className = 'panel';
    box.id = 'recoveryPanel';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'استرجاع البيانات');
    box.innerHTML = `<b>بياناتك من إصدار أحدث</b>
      <p id="recoveryHeld">على هذا الجهاز ${now.habits} عادة و${now.days} يوم مسجّل من إصدار أحدث، ولم تُمسّ. هذا إصدار الاسترجاع <bdi data-latin-digits>${version}</bdi>.</p>
      <p>يمكنك تصدير بيانات الإصدار الأحدث كما هي للقراءة فقط، أو استعادة نسخة احتياطية أقدم من إصدار سابق. الاستعادة تحفظ نسخة كاملة من بيانات الإصدار الأحدث — العادات والسجلات الأربعة — على هذا الجهاز قبل أي كتابة.</p>
      <div class="chip-row">
        <button type="button" class="chip" id="recoveryExportNewer">تصدير بيانات الإصدار الأحدث</button>
        <button type="button" class="chip plan-chip" id="recoveryPick">استعادة نسخة أقدم…</button>
      </div>
      <input type="file" id="recoveryFile" accept=".json,application/json" style="display:none">
      <p id="recoveryStatus" role="status"></p>`;
    main.prepend(box);
    box.querySelector('#recoveryExportNewer').addEventListener('click', () => this.exportNewer());
    box.querySelector('#recoveryPick').addEventListener('click', () => box.querySelector('#recoveryFile').click());
    box.querySelector('#recoveryFile').addEventListener('change', e => this.read(e.target));
  },
  // Reachable for as long as the copy exists, including after a restore, so a
  // restore is never a one-way door.
  row() {
    const section = document.getElementById('settingsBackup');
    if (!section || document.getElementById('recoveryHeldRow')) return;
    const held = this.retained();
    if (!held) return;
    const now = this.count(held);
    const row = document.createElement('div');
    row.className = 'settings-row';
    row.id = 'recoveryHeldRow';
    row.innerHTML = `<div class="settings-row-left"><div><span class="settings-row-label">نسخة الإصدار الأحدث محفوظة</span><div class="field-hint" id="recoveryHeldNote">${now.habits} عادة و${now.days} يوم مسجّل. يمكنك إرجاعها أو حذفها بعد تصديرها.</div></div></div>
      <div class="chip-row"><button type="button" class="chip" id="recoveryBringBack">إرجاع بيانات الإصدار الأحدث</button><button type="button" class="chip" id="recoveryForget">حذف النسخة المحفوظة</button></div>`;
    const anchor = document.getElementById('importRow');
    if (anchor?.parentNode) anchor.parentNode.insertBefore(row, anchor);
    else section.append(row);
    row.querySelector('#recoveryBringBack').addEventListener('click', () => this.bringNewer());
    row.querySelector('#recoveryForget').addEventListener('click', () => this.forget());
  },
  status(text) {
    const el = document.getElementById('recoveryStatus');
    if (el) el.textContent = text;
  },
  download(text, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'}));
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  exportNewer() {
    const held = this.retained();
    if (!held) {this.status('لا توجد نسخة محفوظة لتصديرها.'); return;}
    this.download(JSON.stringify({format: this.BACKUP, core: held.core, journals: held.journals || {}}), `habits-newer-${DateUtils.todayStr()}.json`);
    this.status('تم تصدير بيانات الإصدار الأحدث كما هي.');
  },
  async read(input) {
    const file = input?.files?.[0];
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      const v = this.version(payload);
      const habits = Array.isArray(payload?.habits) ? payload.habits : payload?.core?.habits;
      if (!Array.isArray(habits)) throw Error('shape');
      if (v !== null && v > SCHEMA_VERSION) throw Error('newer');
      this.confirm(payload, habits);
    } catch (e) {
      this.status(e?.message === 'newer'
        ? 'هذا ملف من إصدار أحدث، ولا يمكن استرجاعه في إصدار الاسترجاع.'
        : 'الملف غير صالح أو غير مدعوم. لم تتغيّر بياناتك.');
    } finally {
      if (input) input.value = '';
    }
  },
  confirm(payload, habits) {
    const held = this.count(this.retained());
    const days = habits.reduce((sum, h) => sum + Object.keys(h?.completions || {}).length, 0);
    const dialog = document.createElement('dialog');
    dialog.id = 'recoveryConfirm';
    dialog.innerHTML = `<h2 id="recoveryConfirmTitle">استعادة نسخة أقدم</h2>
      <dl class="decision-counts">
        <div><dt>في الملف</dt><dd>${habits.length} عادة، ${days} يوم مسجّل</dd></div>
        <div><dt>البيانات الحالية</dt><dd>${held.habits} عادة، ${held.days} يوم مسجّل</dd></div>
      </dl>
      <p role="alert">الاستعادة تستبدل البيانات المعروضة الآن ببيانات الملف. سنحفظ نسخة كاملة من بيانات الإصدار الأحدث — العادات والسجلات الأربعة — على هذا الجهاز أولاً، ويمكنك إرجاعها من الإعدادات بعد ذلك.</p>
      <div class="chip-row"><button type="button" class="chip" id="recoveryCancel">إلغاء</button><button type="button" class="chip plan-chip" id="recoveryGo">استعادة الآن</button></div>
      <p id="recoveryConfirmStatus" role="status"></p>`;
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('#recoveryCancel').addEventListener('click', () => {dialog.close(); dialog.remove();});
    dialog.querySelector('#recoveryGo').addEventListener('click', () => {
      try {
        this.restore(payload);
        dialog.close();
        dialog.remove();
      } catch (e) {
        dialog.querySelector('#recoveryConfirmStatus').textContent = 'تعذّرت الاستعادة. لم تتغيّر بياناتك.';
      }
    });
  },
  restore(payload) {
    this.keep();
    const core = payload?.core && typeof payload.core === 'object' ? payload.core : payload;
    const journals = payload?.journals && typeof payload.journals === 'object' ? payload.journals : {};
    const next = structuredClone(core);
    delete next.format;
    delete next.journals;
    if (!Number.isFinite(Number(next.schemaVersion))) next.schemaVersion = SCHEMA_VERSION;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    for (const [name, key] of Object.entries(ReleaseData.journalKeys())) {
      if (journals[name] !== undefined) localStorage.setItem(key, JSON.stringify(journals[name]));
    }
    Storage._locked = false;
    Storage.load();
    Notifications.scheduleAll();
    UI.render();
    document.getElementById('recoveryPanel')?.remove();
    this.row();
    UI.toast('تم استرجاع نسختك. بيانات الإصدار الأحدث محفوظة ويمكنك إرجاعها من الإعدادات.', 'success');
  },
  bringNewer() {
    const held = this.retained();
    if (!held) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(held.core));
    for (const [name, key] of Object.entries(ReleaseData.journalKeys())) {
      if (held.journals?.[name] !== undefined) localStorage.setItem(key, JSON.stringify(held.journals[name]));
    }
    Storage._locked = false;
    location.reload();
  },
  forget() {
    const held = this.retained();
    if (!held) return;
    const dialog = document.createElement('dialog');
    dialog.id = 'recoveryForgetConfirm';
    const now = this.count(held);
    dialog.innerHTML = `<h2>حذف النسخة المحفوظة</h2>
      <p role="alert">ستُحذف نسخة الإصدار الأحدث (${now.habits} عادة، ${now.days} يوم مسجّل) من هذا الجهاز نهائيًا. صدّرها أولًا إن كنت تحتاجها.</p>
      <div class="chip-row"><button type="button" class="chip" id="recoveryForgetCancel">إلغاء</button><button type="button" class="chip plan-chip" id="recoveryForgetGo">حذف</button></div>`;
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('#recoveryForgetCancel').addEventListener('click', () => {dialog.close(); dialog.remove();});
    dialog.querySelector('#recoveryForgetGo').addEventListener('click', () => {
      try {localStorage.removeItem(this.NEWER_KEY);} catch (_) {}
      document.getElementById('recoveryHeldRow')?.remove();
      dialog.close();
      dialog.remove();
      UI.toast('حُذفت النسخة المحفوظة.', 'success');
    });
  }
};
