// Recovery build. A stored payload from a newer version is never overwritten
// by the ordinary app, which leaves the phone locked and unable to read its
// own data. This module gives that state a way out without losing anything:
// the newer payload is copied to its own key first, it can be exported
// unchanged, and an older backup the user picks can replace it after a
// confirmation that names what is in the file and what it will replace.
const Recovery = {
  NEWER_KEY: STORAGE_KEY + '.newer',
  start() {
    if (!Storage._locked) return;
    this.keep();
    this.panel();
  },
  keep() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw !== null) localStorage.setItem(this.NEWER_KEY, raw);
    } catch (_) {}
  },
  newerRaw() {
    try {return localStorage.getItem(this.NEWER_KEY) || localStorage.getItem(STORAGE_KEY);}
    catch (_) {return null;}
  },
  count(raw) {
    try {
      const p = JSON.parse(raw);
      const habits = Array.isArray(p?.habits) ? p.habits : (Array.isArray(p?.core?.habits) ? p.core.habits : []);
      return {habits: habits.length, days: habits.reduce((sum, h) => sum + Object.keys(h?.completions || {}).length, 0)};
    } catch (_) {return {habits: 0, days: 0};}
  },
  version(p) {
    const v = Number(p?.core?.schemaVersion ?? p?.schemaVersion ?? p?.version);
    return Number.isFinite(v) ? v : null;
  },
  panel() {
    const main = document.getElementById('main-content');
    if (!main || document.getElementById('recoveryPanel')) return;
    const now = this.count(this.newerRaw());
    const box = document.createElement('section');
    box.className = 'panel';
    box.id = 'recoveryPanel';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'استرجاع البيانات');
    box.innerHTML = `<b>بياناتك من إصدار أحدث</b>
      <p id="recoveryHeld">على هذا الجهاز ${UI.ar ? UI.ar(now.habits) : now.habits} عادة و${now.days} يوم مسجّل من إصدار أحدث، ولم تُمسّ. هذا إصدار الاسترجاع 1.0.32.</p>
      <p>يمكنك تصدير بيانات الإصدار الأحدث كما هي للقراءة فقط، أو استعادة نسخة احتياطية أقدم أخذتها من 1.0.30. الاستعادة تحفظ نسخة كاملة من بيانات الإصدار الأحدث على هذا الجهاز قبل أي كتابة.</p>
      <div class="chip-row">
        <button type="button" class="chip" id="recoveryExportNewer">تصدير بيانات الإصدار الأحدث</button>
        <button type="button" class="chip plan-chip" id="recoveryPick">استعادة نسخة أقدم…</button>
        <button type="button" class="chip" id="recoveryBringNewer">إرجاع بيانات الإصدار الأحدث</button>
      </div>
      <input type="file" id="recoveryFile" accept=".json,application/json" style="display:none">
      <p id="recoveryStatus" role="status"></p>`;
    main.prepend(box);
    box.querySelector('#recoveryExportNewer').addEventListener('click', () => this.exportNewer());
    box.querySelector('#recoveryPick').addEventListener('click', () => box.querySelector('#recoveryFile').click());
    box.querySelector('#recoveryFile').addEventListener('change', e => this.read(e.target));
    box.querySelector('#recoveryBringNewer').addEventListener('click', () => this.bringNewer());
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
    const raw = this.newerRaw();
    if (raw === null) {this.status('لا توجد نسخة محفوظة لتصديرها.'); return;}
    this.download(raw, `habits-newer-${DateUtils.todayStr()}.json`);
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
    const held = this.count(this.newerRaw());
    const days = habits.reduce((sum, h) => sum + Object.keys(h?.completions || {}).length, 0);
    const dialog = document.createElement('dialog');
    dialog.id = 'recoveryConfirm';
    dialog.innerHTML = `<h2 id="recoveryConfirmTitle">استعادة نسخة أقدم</h2>
      <dl class="decision-counts">
        <div><dt>في الملف</dt><dd>${habits.length} عادة، ${days} يوم مسجّل</dd></div>
        <div><dt>البيانات الحالية</dt><dd>${held.habits} عادة، ${held.days} يوم مسجّل</dd></div>
      </dl>
      <p role="alert">الاستعادة تستبدل البيانات المعروضة الآن ببيانات الملف. سنحفظ نسخة كاملة من بيانات الإصدار الأحدث على هذا الجهاز أولاً، ويمكنك تصديرها بعد ذلك.</p>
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
    UI.toast('تم استرجاع نسختك. بيانات الإصدار الأحدث محفوظة على هذا الجهاز.', 'success');
  },
  bringNewer() {
    const raw = this.newerRaw();
    if (raw === null) {this.status('لا توجد نسخة محفوظة للإرجاع.'); return;}
    localStorage.setItem(STORAGE_KEY, raw);
    Storage._locked = false;
    location.reload();
  }
};
