(function() {
'use strict';
/* ============================================================
00 - الثوابت والحالة العامة والإعدادات وأدوات التاريخ
- في هذا الفرع أسماء مفاتيح اصطناعية منفصلة عمداً عن النسخة الحية
- State: الحالة الحية في الذاكرة (العادات + الإنجازات المفتوحة + حالة الواجهة)
- Settings: إعدادات المظهر والصوت والاهتزاز
- DateUtils: تواريخ بصيغة YYYY-MM-DD بالتوقيت المحلي
============================================================ */
// Readiness default profile. The previous release namespace is never read implicitly.
const RELEASE_STAGE = true;
const ACTIVATION_LINK_OPT_IN = false;
const COMPAT_OPT_IN = false;
const GATE1_OPT_IN = false;
const BRIDGE_OPT_IN = false;
const STABILIZE_OPT_IN = true;
const TRACKS_OPT_IN = true;
const CONNECT_OPT_IN = true;
const FLEX_OPT_IN = true;
const RESCUE_OPT_IN = true;
const DATA_PREFIX = 'habitsProductionV2';
const STORAGE_KEY = `${DATA_PREFIX}.v3`;
const SETTINGS_KEY = `${DATA_PREFIX}.settings`;
const DRAFT_KEY = `${DATA_PREFIX}.draft`; // مسودة محرر العادة المفتوح (مفتاح إضافي، مفاتيح البيانات لم تتغير)
const COLORS = [
  { name: 'أزرق', value: 'var(--blue)' }, { name: 'أخضر', value: 'var(--green)' },
  { name: 'برتقالي', value: 'var(--orange)' }, { name: 'أحمر', value: 'var(--red)' },
  { name: 'بنفسجي', value: 'var(--purple)' }, { name: 'وردي', value: 'var(--pink)' },
  { name: 'سماوي', value: 'var(--teal)' }, { name: 'نيلي', value: 'var(--indigo)' }
];
const WEEKDAY_LABELS = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
// ترتيب العرض: الأسبوع عندك يبدأ السبت (القيم هي getDay: الأحد 0 إلى السبت 6)
const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5];
const arabicDigits = v => String(v).replace(/[0-9]/g, x => '٠١٢٣٤٥٦٧٨٩'[x]);
const arabicTimeLabel = t => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(t || ''); if (!m) return ''; const h = Number(m[1]); return `${arabicDigits((h % 12) || 12)}:${arabicDigits(m[2])} ${h < 12 ? 'ص' : 'م'}`; };
// UI-only count forms. Read-only display, not used by scheduling or analytics.
const UI_COUNTS = {
  day:['يوم','يومان','يومين','أيام','يوماً'], week:['أسبوع','أسبوعان','أسبوعين','أسابيع','أسبوعاً'], habit:['عادة','عادتان','عادتين','عادات','عادةً'],
  step:['خطوة','خطوتان','خطوتين','خطوات','خطوةً'], time:['مرة','مرتان','مرتين','مرات','مرةً']
};
function uiCount(n, unit, oblique=false) {
  const f=UI_COUNTS[unit], tail=n%100;
  if(n===1)return f[0]+' '+(['day','week'].includes(unit)?'واحد':'واحدة');
  if(n===2)return f[oblique?2:1];
  return `${n} ${n===0||tail>=3&&tail<=10?f[3]:tail>=11?f[4]:f[0]}`;
}
// Shared text format for progress readouts. Numeric values and calculations are unchanged.
const progressOutOf = (current, total, unit = '') => `${current} من ${total}${unit ? ' ' + unit : ''}`;
const trackGoalUnits = {
  'أيام':['يوم','أيام','يوماً'], 'مرات':['مرة','مرات','مرةً'],
  'أسباب':['سبب','أسباب','سبباً'], 'مقاومات':['مقاومة','مقاومات','مقاومةً'],
  'مراجعات':['مراجعة','مراجعات','مراجعةً'], 'إكمالات':['إكمال','إكمالات','إكمالاً']
};
function trackGoalUnit(total, unit) {
  const tail = total % 100;
  return trackGoalUnits[unit]?.[tail >= 3 && tail <= 10 ? 1 : tail >= 11 ? 2 : 0] || unit;
}
const VI_ICONS={'leaf': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4c-9 0-15 5-15 11 0 3 2 5 5 5 6 0 11-6 10-16ZM4 21l11-11"/></svg>', 'shield': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c-5-3-8-6-8-12V5l8-3 8 3v5c0 6-3 9-8 12Z"/><path d="M12 7v9m-4-7 8 5m0-5-8 5"/></svg>', 'strength': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m2 15 6-5 4 3 8-8m-5 0h5v5M3 20h18"/></svg>', 'book': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1m0-14c3-2 6-2 9-1v14c-3-1-6-1-9 1Zm0 0v14"/></svg>', 'drop': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z"/><path d="M9 16a3 3 0 0 0 3 3"/></svg>', 'wave': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 13c3 0 3-4 6-4s3 4 6 4 3-4 6-4h2M2 18c3 0 3-4 6-4s3 4 6 4 3-4 6-4h2"/></svg>', 'clock': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></svg>', 'steps': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h5v-5h5v-5h5V5h2M4 15h1m4-5h1m4-5h1"/></svg>', 'check': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>', 'medal': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="15" r="6"/><path d="m7 10-3-6h5l3 5m5 1 3-6h-5l-3 5m-2 6 1 1 3-3"/></svg>', 'diamond': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h8l4 5-8 10-8-10Zm-4 5h16m-11 0 3 10 3-10m-7-5 1 5m7-5-1 5"/></svg>', 'flame': '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c-4 0-7-3-7-7 0-3 1-5 4-7 0 3 1 4 2 4 2-2 3-6 2-10 4 3 6 7 6 12 0 5-3 8-7 8Z"/><path d="M12 22c-2 0-3-1.5-3-3s1-2.5 3-4c2 1.5 3 2.5 3 4s-1 3-3 3Z"/></svg>'};

const HABIT_TYPE_ICON={normal:'book',quant:'drop',negative:'wave',window:'clock'};
const habitTypeIcon=habit=>VI_ICONS[HABIT_TYPE_ICON[habit&&habit.hType]]||VI_ICONS.leaf;const viHabitCount=n=>[null,null,null,'ثلاث عادات','أربع عادات','خمس عادات','ست عادات','سبع عادات','ثماني عادات','تسع عادات','عشر عادات'][n] || uiCount(n,'habit');
const WEEKDAY_FULL = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS_SHORT = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

const State = {
  habits: [],
  editingHabitId: null,
  detailHabitId: null,
  detailDay: null,
  pendingDayAction: null,
  activeFilter: 'all',
  sortMode: 'streak',
  currentView: 'home',
  formDraft: {
    color: COLORS[1].value, scheduleType: 'daily', weeklyDays: [0,1,2,3,4,5,6],
    frequency: 3, hType: 'normal', target: 8, unit: 'أكواب', stack: '', reminders: []
  },
  unlockedAchievements: new Set(),
  moods: {},    // مزاج اليوم: { 'YYYY-MM-DD': 1..5 }
  reviews: {},  // المراجعة الأسبوعية: { 'تاريخ الجمعة': { a, b, c } }
  domains: [],  // Stage 4: custom habit domains: [{ id, label }] — the five presets live in code
  dayNotes: {}, // Stage 4: one short note per day in the general data: { 'YYYY-MM-DD': text }
  archive: [],  // Stage 4: deleted habits, so deleting one changes no earlier number
  deleted: [],  // Stage 4: [{id, at, revived?}] — an id, a time, nothing else. A permanent delete must not return through sync.
  goal: null    // Stage 5: the cumulative goal {target, setAt}, real data and the reason for schema 8. The arrival date is derived, never stored.
};

/* أجزاء يقدر المستخدم يخفيها: مصدر واحد للإعداد والعرض والمزامنة. الإخفاء عرض فقط، البيانات ما بتتأثر */
const HIDE_OPTIONS = [
  { key: 'hideGarden', label: 'إخفاء الحديقة', sel: '.nav-item[data-view="garden"]' },
  { key: 'hideAchievements', label: 'إخفاء الإنجازات', sel: '.nav-item[data-view="achievements"]' },
  { key: 'hideShare', label: 'إخفاء زر المشاركة', sel: '#shareStreakBtn' },
  { key: 'hideQr', label: 'إخفاء رمز QR', sel: '#syncQrRow, #syncQrBox' }
];
const Settings = {
  defaults: { theme: 'auto', sound: true, haptic: true, riskAlert: true, hideGarden: false, hideAchievements: false, hideShare: false, hideQr: false },
  data: {}, persisted: {},
  valid(input) {
    const out={};
    if (!input || typeof input!=='object' || Array.isArray(input)) return out;
    if (['auto','light','dark','amoled'].includes(input.theme)) out.theme=input.theme;
    for (const k of ['sound','haptic','riskAlert',...HIDE_OPTIONS.map(o=>o.key)]) if (typeof input[k]==='boolean') out[k]=input[k];
    if (Number.isFinite(input.lastExport) && input.lastExport>=0) out.lastExport=input.lastExport;
    return out;
  },
  load() {
    this.persisted={};
    try {const latest=this.latest();this.appliedRaw=latest.storedRaw;this.appliedChoices=latest.choiceStamp;this.persisted=latest.saved;this.data=latest.data;}
    catch(_) {this.data={...this.defaults};}
  },
  savedText(patch) {
    let existing={};
    try {const raw=JSON.parse(this.appliedRaw||'null');if(raw && typeof raw==='object' && !Array.isArray(raw))existing=raw;}catch(_){}
    return JSON.stringify({...existing,...patch});
  },
  coreFields(data) {const out=this.valid(data);delete out.lastExport;return out;},
  fields() {return Object.keys(this.defaults);},
  choiceKey(field) {return DATA_PREFIX+'.preferenceChoice.'+field;},
  resetKey: DATA_PREFIX+'.preferenceRestoreCutoff',
  parse(raw) {try{return JSON.parse(raw||'null');}catch(_){return null;}},
  choiceRaws() {return Object.fromEntries(this.fields().map(field=>[field,localStorage.getItem(this.choiceKey(field))]));},
  resetChoices() {return this.parse(localStorage.getItem(this.resetKey))||{};},
  latest() {
    const storedRaw=localStorage.getItem(SETTINGS_KEY),coreRaw=localStorage.getItem(STORAGE_KEY),resetRaw=localStorage.getItem(this.resetKey),choices=this.choiceRaws();
    const core=this.parse(coreRaw),stored=this.parse(storedRaw),reset=this.parse(resetRaw)||{};
    const saved=this.valid(stored);
    for(const [field,raw] of Object.entries(choices)) {
      const choice=this.parse(raw);
      if(raw===reset[field] || !choice || typeof choice.id!=='string')continue;
      Object.assign(saved,this.coreFields({[field]:choice.value}));
    }
    return {storedRaw,choiceStamp:JSON.stringify([resetRaw,choices]),saved,data:{...this.defaults,...this.coreFields(core?.settings),...saved}};
  },
  refresh() {this.load();this.apply();},
  mirrorKey: DATA_PREFIX+'.settingsMirrorPending',
  beginMirror(record) {if (localStorage.getItem(this.mirrorKey)!==null) throw Error('settings-pending');localStorage.setItem(this.mirrorKey,JSON.stringify(record));},
  recoverMirror() {
    try {
      const raw=localStorage.getItem(this.mirrorKey);if(!raw)return true;
      if(localStorage.getItem(DATA_PREFIX+'.restorePending')!==null)return false;
      const {expected,before,after,resetBefore,resetAfter}=JSON.parse(raw);
      const fields=Object.entries(this.coreFields(expected));
      if(!fields.length||(before!==null&&typeof before!=='string')||typeof after!=='string')return false;
      // Before a restore can change a preference, the compatible core is first saved
      // with the prior effective preference. A five-key rollback therefore cannot look committed.
      const restored=this.coreFields(this.parse(localStorage.getItem(STORAGE_KEY))?.settings);
      const current=localStorage.getItem(SETTINGS_KEY),committed=fields.every(([field,value])=>restored[field]===value);
      if(committed && current===before) localStorage.setItem(SETTINGS_KEY,after);
      else if(!committed && current===after) {
        if(before===null)localStorage.removeItem(SETTINGS_KEY);else localStorage.setItem(SETTINGS_KEY,before);
      }
      const resetRaw=localStorage.getItem(this.resetKey);
      if(typeof resetAfter==='string' && (resetBefore===null||typeof resetBefore==='string')) {
        if(committed && resetRaw===resetBefore) localStorage.setItem(this.resetKey,resetAfter);
        else if(!committed && resetRaw===resetAfter) {
          if(resetBefore===null)localStorage.removeItem(this.resetKey);else localStorage.setItem(this.resetKey,resetBefore);
        }
      }
      localStorage.removeItem(this.mirrorKey);return true;
    }catch(_){return false;}
  },
  patch(field,value) {
    try {
      if (localStorage.getItem(this.mirrorKey)!==null || localStorage.getItem(DATA_PREFIX+'.restorePending')!==null) throw Error('settings-pending');
      const latest=this.latest(),patch=this.coreFields({[field]:value});
      if (!Object.hasOwn(patch,field) || (typeof value==='boolean' && latest.data[field]!==this.data[field])) throw Error('settings-changed');
      // Exactly one field write. An older tab cannot erase it by re-projecting core preferences.
      localStorage.setItem(this.choiceKey(field),JSON.stringify({id:generateId(),value}));
    } catch(_) {try {this.refresh();}catch(_){}return false;}
    this.refresh();return true;
  },
  matchesSaved() {
    try {return this.appliedRaw===localStorage.getItem(SETTINGS_KEY) && this.appliedChoices===JSON.stringify([localStorage.getItem(this.resetKey),this.choiceRaws()]);}
    catch(_){return false;}
  },
  save() { try {if(!this.matchesSaved())return false;const raw=this.savedText(this.data);localStorage.setItem(SETTINGS_KEY,raw);this.appliedRaw=raw;this.persisted=this.valid(this.data);return true;} catch(e) {return false;} },
  apply() {
    if (this.data.theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', this.data.theme);
    HIDE_OPTIONS.forEach(o => document.querySelectorAll(o.sel).forEach(el => { el.style.display = this.data[o.key] ? 'none' : ''; }));
  }
};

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
  formatArabic(date) { return `${WEEKDAY_FULL[date.getDay()]}، ${String(date.getDate()).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d])} ${MONTHS[date.getMonth()]}`; },
  greeting() {
    const h = new Date().getHours();
    if (h < 5) return 'ليلة هادئة';
    if (h < 12) return 'صباح الخير';
    if (h < 17) return 'نهارك سعيد';
    if (h < 21) return 'مساء الخير';
    return 'ليلة هادئة';
  }
};

const SCHEMA_VERSION = 8; // 8: الهدف التراكمي (المرحلة 5) — حقل واحد افتراضي، لا إعادة حساب. 7: مجالات العادات، المدة المقدرة، أسباب التخطي، ملاحظة اليوم، أرشيف العادات. 6: خطط الإنقاذ والتجميد. 5: إيقاف مؤقت، تكديس، مزاج، مراجعة أسبوعية. 4: تسجيلات متعددة، تذكيرات متعددة، جداول جديدة، حد أقصى، مؤقت
const LEGACY_KEY_V2 = `${DATA_PREFIX}.v2`;
const BACKUP_KEY = `${DATA_PREFIX}.v3.backup`;
// معرّفات الإنجازات القديمة التي تغيّرت (المسافة في المعرّف كانت خطأ)
const ACHIEVEMENT_ID_FIX = { 'journal keeper': 'journal_keeper' };

/* ============================================================
01 - التخزين: التحميل مع الترحيل الآمن، الحفظ، التصدير والاستيراد
- القفل Storage._locked: لو البيانات تالفة أو من إصدار أحدث، لا نكتب فوقها أبداً
- تُحفظ نسخة من التالف في ".corrupt" قبل أي كتابة
- شكل البيانات في habitsProductionV2.v3: { schemaVersion, habits[], unlockedAchievements[] }
- حقول العادة الاختيارية (الإصدار 4): multi/perDay/logs (تسجيلات متعددة)، reminders[]،
  schedule.interval/anchor/monthDays، qMode ('atLeast'|'atMost')، timer/timerStart (مؤقت)
============================================================ */
/* مسودة المحرر: تُحفظ مع كل تعديل وتُمسح عند الحفظ أو الإلغاء، وتُستعاد بعد إعادة التحميل.
   ملاحظة الجورنال تُحفظ تلقائياً في العادة نفسها أثناء الكتابة (انظر UI.saveJournal) */
const Drafts = {
  saveEditor() {
    const h=State.habits.find(x=>x.id===State.editingHabitId);
    if (QuantitySlice.enabled() && QuantitySlice.canPresent(h,State.formDraft.hType) && h.hType!==State.formDraft.hType) return;
    try {
      const editingId=State.editingHabitId || null, form=State.formDraft;
      const prev=this.owned ? JSON.parse(this.owned) : null;
      if (prev?.editingId===editingId && Phase1.same(prev.form,form)) return;
      const next=JSON.stringify({ editingId, form, ts: Date.now() });
      localStorage.setItem(DRAFT_KEY,next); this.owned=next;
    } catch (e) {}
  },
  releaseEditor() { this.owned=null; },
  adoptEditor(draft) {
    try {
      const raw=localStorage.getItem(DRAFT_KEY);
      if (raw && Phase1.same(JSON.parse(raw),draft)) { this.owned=raw; return true; }
    } catch (_) {}
    return false;
  },
  clearOwnedEditor() {
    try { if (this.owned && localStorage.getItem(DRAFT_KEY)===this.owned) localStorage.removeItem(DRAFT_KEY); } catch (_) {}
    this.releaseEditor();
  },
  read() { try { const r = localStorage.getItem(DRAFT_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
};
// Local preview only. The original bridge remains limited to its two fixture cases.
const HABIT_TYPES = ['normal','quant','negative','window'];
// Stage 4 (schema 7): a habit's domain. Five presets with stable ids, plus
// domains the user adds (their ids live in the core, next to the habits). A
// habit stores the id, never the Arabic label, so renaming a label later cannot
// rewrite stored data. Existing habits default to `personal` on migration; an
// id whose custom domain was deleted is left as it is and shown as unclassified,
// never silently reassigned.
const DOMAIN_LABELS = {study:'دراسة', health:'صحة', religion:'دين', work:'عمل', personal:'شخصي'};
const HABIT_DOMAIN_IDS = Object.keys(DOMAIN_LABELS);
const DEFAULT_DOMAIN = 'personal';
const DOMAIN_MAX = 40;
// Stage 4: why a day was skipped. A fixed short list stored by id, one tap at
// skip time. These record skips; they are never treated as excuses or as
// completions, and a skip with no reason stays a skip.
// `none` is the user's explicit "no reason" choice. A skip with no recorded
// reason at all is a different thing and is counted separately as such.
const SKIP_LABELS = {time:'ضيق وقت', tired:'تعب', sick:'مرض', travel:'سفر', busy:'انشغال', forgot:'نسيان', none:'بلا سبب (اختيار)'};
const SKIP_REASON_IDS = Object.keys(SKIP_LABELS);
const DAY_NOTE_MAX = 200;
const ARCHIVE_CAP = 200;
// One numeral system on screen: every count the user reads is Arabic-Indic.
const arDigits = v => String(v).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

// «المزاج»: وجه مرسوم لكل مستوى (١–٥)، خط واحد بألوان «ورق».
// نفس الدالة تُستخدم في الرئيسية وشاشة المزاج وكتلة الأنماط في الإحصائيات.
const moodFaceSvg = level => {
  const l = Math.min(5, Math.max(1, Number(level) || 3));
  const eyes = l === 5
    ? '<path d="M15.5 21 q4.5 -4.5 9 0"/><path d="M23.5 21 q4.5 -4.5 9 0"/>'
    : '<circle cx="18" cy="20.5" r="1.7" fill="currentColor" stroke="none"/><circle cx="30" cy="20.5" r="1.7" fill="currentColor" stroke="none"/>';
  const mouth = {1:'M14.5 34.5 q9.5 -9 19 0',2:'M16 32.5 q8 -5 16 0',3:'M16.5 31.5 h15',4:'M16 29 q8 6 16 0',5:'M14 28 q10 10 20 0'}[l];
  return `<svg class="mood-face" viewBox="0 0 48 48" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="18"/>${eyes}<path d="${mouth}"/></svg>`;
};
// A screen built from many small renderers is swept once after it is drawn, so
// a count that a template forgets to convert cannot stay Latin. Elements that
// must keep Latin digits (the build number) opt out with data-latin-digits.
// The paper scale is five steps. Anything a renderer sets between them is
// snapped to the nearest step, so one screen cannot drift into a dozen sizes.
const TYPE_STEPS = [11, 13, 16, 22, 44];
// One sweep over the screen, in two phases: read every computed size first, then
// write the ones that need snapping. Interleaving the two forced a style
// recalculation per element and made this the most expensive step of a render.
const snapType = root => {
  const host = root || document.body; if (!host || !host.querySelectorAll) return;
  const els = host.querySelectorAll('body *');
  const hasKeep = !!host.querySelector('[data-keep-type]');
  const pending = [];
  for (const el of els) {
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'svg' || tag === 'SVG' || tag === 'PATH') continue;
    // Already snapped by an earlier sweep: the inline size is !important, so its
    // computed size cannot have changed since. Re-reading it is pure cost.
    if (el.style.fontSize) continue;
    let hasText = false;
    for (let n = el.firstChild; n; n = n.nextSibling) { if (n.nodeType === 3 && n.textContent.trim()) { hasText = true; break; } }
    if (!hasText) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (!size) continue;
    let best = TYPE_STEPS[0];
    for (const step of TYPE_STEPS) if (Math.abs(step - size) < Math.abs(best - size)) best = step;
    if (Math.abs(best - size) > 0.01) pending.push([el, best]);
  }
  for (const [el, best] of pending) {
    if (hasKeep && el.closest('[data-keep-type]')) continue;
    el.style.setProperty('font-size', best + 'px', 'important');
  }
};
// What the user typed is shown exactly as typed: the numeral rule belongs to the
// values the app computes, never to a habit name, an item, a journal entry or a
// day note. Those are recognised two ways - by the container they sit in, and by
// being exactly one of the user's own strings - so a name like «Z1» keeps its
// Latin digit on every screen while the figures around it still localise.
const USER_TEXT_SELECTOR = '[data-user-text],.journal-entry,.day-note,.habit-name,.detail-hero-name,.stat-habit-name,.paper-strength-name,.frozen-row-name,.focus-name';
const userStrings = () => {
  const set = new Set();
  const add = v => { const t = String(v ?? '').trim(); if (t && /[0-9%]/.test(t)) set.add(t); };
  const habits = (typeof State !== 'undefined' && State.habits) || [];
  for (const h of habits) {
    add(h.name); add(h.trigger); add(h.alternative); add(h.identity); add(h.stack);
    if (h.journals) for (const k in h.journals) add(h.journals[k]);
    if (Array.isArray(h.items)) for (const it of h.items) add(it && it.name);
  }
  const notes = (typeof State !== 'undefined' && State.dayNotes) || {};
  for (const k in notes) add(notes[k]);
  return set;
};
const localizeDigits = (root, preset) => {
  const host = root || document.body; if (!host || !host.ownerDocument) return;
  // One query for "does this screen hold any user text at all" is far cheaper
  // than an ancestor walk on every text node.
  const hasUserNodes = !!host.querySelector(USER_TEXT_SELECTOR);
  const mine = hasUserNodes ? (preset || userStrings()) : null;
  const walk = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, { acceptNode(n) {
    if (!/[0-9%]/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
    const holder = n.parentElement;
    if (hasUserNodes && holder && holder.closest && holder.closest(USER_TEXT_SELECTOR)) return NodeFilter.FILTER_REJECT;
    if (mine && mine.size && mine.has(n.nodeValue.trim())) return NodeFilter.FILTER_REJECT;
    for (let p = holder; p && p !== host.parentElement; p = p.parentElement) {
      const tag = p.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') return NodeFilter.FILTER_REJECT;
      if (p.hasAttribute('data-latin-digits')) return NodeFilter.FILTER_REJECT;
    }
    return NodeFilter.FILTER_ACCEPT;
  } });
  const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  nodes.forEach(n => { n.nodeValue = arDigits(n.nodeValue).replace(/%/g, '٪'); });
};
const gate1Fields = {normal:['multi','perDay','itemsText'], quant:['target','unit','qMode','timer','ramp'], negative:['trigger','alternative','taper'], window:['windowFrom','windowTo','windowReminder']};
const QuantitySlice = {
  enabled() { return (BRIDGE_OPT_IN || GATE1_OPT_IN || ACTIVATION_LINK_OPT_IN) && window.APP_BUILD === 'phase1-isolated'; },
  pair(h) { return h?.id === 'synthetic-quantity' ? ['quant','normal'] : []; },
  shared(h) { return this.enabled() && (GATE1_OPT_IN && ['synthetic-matrix','synthetic-quantity'].includes(h?.id) || ACTIVATION_LINK_OPT_IN && ['synthetic-matrix','synthetic-quantity'].includes(h?.id)); },
  canPresent(h,target) {
    if (ACTIVATION_LINK_OPT_IN) {
      const [source,destination]=this.pair(h);
      return this.shared(h) && h.hType===source && target===destination;
    }
    if (this.shared(h)) return HABIT_TYPES.includes(h?.hType) && HABIT_TYPES.includes(target) && target!==h.hType;
    const [source,destination]=this.pair(h);
    return this.enabled() && !!source && h?.hType===source && target===destination;
  },
  date(d) { return typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && DateUtils.format(DateUtils.parse(d)) === d; },
  marker(h) {
    const m=this.enabled() && h?.quantitySlice, [source,target]=this.pair(h);
    const allowed=this.shared(h) ? m?.shared===true && HABIT_TYPES.includes(m.source) && HABIT_TYPES.includes(m.target) && m.source!==m.target && m.targetConfig : source && m?.source===source && m?.target===target;
    return m && allowed && m.v===1 && this.date(m.cutover) && m.before && m.late && m.undo && Array.isArray(m.review) && Array.isArray(m.erased) && Array.isArray(m.nextItems) ? m : null;
  },
  view(h,d) { const m=this.marker(h); return m?.active && d<m.cutover ? {...h,...m.before,hType:m.source} : h; },
  provenance(h,d) {
    const m=this.marker(h);
    return m?.active && m.source==='quant' && d<m.cutover && Object.keys(m.before.targetEpochs).length && !Object.keys(m.before.targetEpochs).some(k=>k<=d) ? 'unknown-original-target' : 'stored-definition';
  },
  blocksLegacyWrite(h,d) { const m=this.marker(h); return !!m && (m.erased.includes(d) || (m.active ? d<m.cutover : d>=m.cutover)); },
  resultDays(h) { return [...new Set([...Object.keys(h.completions),...Object.keys(this.marker(h)?.late || {})])]; },
  cutover() { return DateUtils.format(DateUtils.addDays(DateUtils.parse(DateUtils.todayStr()),1)); },
  eligible(h,f,base) {
    if (this.shared(h)) return this.sharedEligible(h,f,base);
    if (!this.enabled() || !h || Storage._locked) return false;
    const [source,target]=this.pair(h);
    if (!source || h.hType!==source || f.hType!==target || h.schedule.type!=='daily' || h.reminders.length || h.windowReminder || h.timer || h.ramp || h.items.length || h.multi || (source==='quant' && h.qMode!=='atLeast')) return false;
    if (Object.keys(base).some(k=>k!=='hType' && !Phase1.same(f[k],base[k]))) return false;
    return target==='normal';
  },
  sharedEligible(h,f,base) {
    if (!this.canPresent(h,f.hType) || Storage._locked || h.schedule.type!=='daily' || h.reminders.length || h.windowReminder || h.ramp || h.timer && !h.timerStart) return false;
    const allowed=new Set(['hType',...gate1Fields[f.hType]]);
    if (Object.keys(base).some(k=>!allowed.has(k) && !Phase1.same(f[k],base[k]))) return false;
    if (f.hType==='quant') return ['atLeast','atMost'].includes(f.qMode) && Number.isFinite(Number(f.target)) && Number(f.target)>0 && Number(f.target)<=99999 && f.unit.length<=40 && !f.timer && !f.ramp;
    if (f.hType==='negative') return f.trigger.length<=120 && f.alternative.length<=120 && f.taper===null;
    if (f.hType==='window') return [f.windowFrom,f.windowTo].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) && f.windowFrom!==f.windowTo && !f.windowReminder;
    return !f.multi && !f.itemsText.length;
  },
  config(f,day) {
    if (f.hType==='quant') return {target:Number(f.target),unit:f.unit,qMode:f.qMode,targetEpochs:{[day]:Number(f.target)}};
    if (f.hType==='negative') return {trigger:f.trigger,alternative:f.alternative};
    if (f.hType==='window') return {windowFrom:f.windowFrom,windowTo:f.windowTo,windowReminder:false};
    return {};
  },
  prepareShared(h,f,base,day) {
    if (!this.sharedEligible(h,f,base)) return 'unsupported';
    const m=this.marker(h);
    if (m?.active) return 'effective';
    if (State.habits.some(x=>x.timerStart)) return 'timer';
    if (day!==(m?.cutover || this.cutover())) return 'outdated';
    if (this.oldSlotOpen(h,day)) return 'window';
    const config=this.config(f,day), next=structuredClone(h);
    if (m) {
      if (DateUtils.todayStr()<day) return 'pending';
      if (DateUtils.todayStr()!==day || f.hType!==m.target || !Phase1.same(config,m.targetConfig)) return 'outdated';
      Object.assign(next,{hType:m.target,multi:false,perDay:1,items:[],qMode:'atLeast',timer:false,timerStart:null,windowReminder:false},structuredClone(m.targetConfig));
      next.quantitySlice.active=true;
      return {next,outcome:'activated'};
    }
    const typed=['completions','minis','times','recordAt','prevPartial','journals','logs','checks','relapses'];
    if (typed.some(k=>Object.keys(h[k]||{}).some(d=>d>=day))) return 'unsupported';
    const before=Object.fromEntries(['unit','target','qMode','targetEpochs','items','multi','perDay','windowFrom','windowTo','windowReminder','trigger','alternative','taper','taperStart'].map(k=>[k,structuredClone(h[k])]));
    next.quantitySlice={v:1,shared:true,source:h.hType,target:f.hType,cutover:day,active:false,oldEpoch:`${h.id}:${h.hType}`,newEpoch:`${h.id}:${f.hType}:${day}`,before,targetConfig:config,nextItems:config.items||[],late:{},undo:{},review:[],erased:[]};
    return {next,outcome:'scheduled'};
  },
  scheduleShared(h,f,base,day) {
    if (ACTIVATION_LINK_OPT_IN) return 'unsupported';
    const v=this.prepareShared(h,f,base,day);
    return typeof v==='string' ? v : Storage.saveBridge(h,v.next) ? v.outcome : 'storage';
  },
  async finishLinked(h,f,base,day) {
    const api=window.HabitsActivationProof;
    if (!ACTIVATION_LINK_OPT_IN || !api?.enabled || !this.shared(h)) return 'unsupported';
    const v=this.prepareShared(h,f,base,day);
    if (typeof v==='string') return v;
    const original=JSON.stringify(h), m=this.marker(h);
    if (v.outcome==='scheduled') {
      const head=await api.head();
      if (!Number.isSafeInteger(head?.revision) || head.revision<1) return 'unsupported';
      v.next.quantitySlice.link={account:api.account,expectedRevision:head.revision};
    } else {
      if (!Number.isSafeInteger(m.link?.expectedRevision) || m.link.expectedRevision<1 || m.link.account!==api.account) return 'unsupported';
      const receipt=await api.activate({habitId:h.id,source:m.source,target:m.target,day},m.link.expectedRevision);
      if (receipt?.revision!==m.link.expectedRevision+1 || typeof receipt.replay!=='boolean') return 'unconfirmed';
      v.next.quantitySlice.link={...m.link,committedRevision:receipt.revision};
    }
    if (JSON.stringify(h)!==original || UI._bridgeLinkBusy!==true || State.editingHabitId!==h.id) return 'unconfirmed';
    return Storage.saveBridge(h,v.next) ? v.outcome : 'storage';
  },
  cancelShared(h) {
    const m=this.marker(h);
    if (!this.shared(h) || !m || m.active || DateUtils.todayStr()>=m.cutover) return false;
    const next=structuredClone(h); delete next.quantitySlice;
    return Storage.saveBridge(h,next,{dropPending:true});
  },
  oldSlotOpen(h,cutover) {
    if (h.hType!=='window') return false;
    const slot=Habits.windowSlot(h);
    return slot.open && slot.key<cutover;
  },
  finish(h,f,base,expectedCutover) {
    if (this.shared(h)) return this.scheduleShared(h,f,base,expectedCutover);
    if (!this.eligible(h,f,base)) return 'unsupported';
    if (State.habits.some(x=>x.timerStart)) return 'timer';
    const m=this.marker(h);
    const cutover=m?.cutover || this.cutover();
    if (cutover!==expectedCutover) return 'outdated';
    if (this.oldSlotOpen(h,cutover)) return 'window';
    const [source,target]=this.pair(h), next=structuredClone(h);
    if (m) {
      if (m.active || DateUtils.todayStr()<cutover) return 'pending';
      if (DateUtils.todayStr()!==cutover) return 'outdated';
      if (!Phase1.same(m.nextItems.map(i=>i.name),[])) return 'outdated';
      next.quantitySlice.active=true; next.hType=target; next.items=structuredClone(m.nextItems);
      next.qMode='atLeast';
      return Storage.saveBridge(h,next) ? 'activated' : 'storage';
    }
    const typed=['completions','minis','times','recordAt','prevPartial','journals','logs','checks','relapses'];
    if (typed.some(k=>Object.keys(h[k]||{}).some(d=>d>=cutover))) return 'unsupported';
    const before={unit:h.unit,target:h.target,qMode:h.qMode,targetEpochs:{...h.targetEpochs},windowFrom:h.windowFrom,windowTo:h.windowTo,items:[]};
    const nextItems=[];
    next.quantitySlice={v:1,source,target,cutover,active:false,oldEpoch:`${h.id}:${source}`,newEpoch:`${h.id}:${target}:${cutover}`,before,nextItems,late:{},undo:{},review:[],erased:[]};
    return Storage.saveBridge(h,next) ? 'scheduled' : 'storage';
  },
  exactUndo(h,d,id) {
    const m=this.marker(h);
    if (!m?.active || m.source!=='quant' || !this.date(d) || d>=m.cutover || m.erased.includes(d) || m.undo[d] || m.late[d] || id!==`legacy:${h.id}:${d}` || !Habits.quantDone(h,h.completions[d],d)) return false;
    const prior=h.prevPartial[d];
    if (!(Number.isFinite(prior) && prior>0 && prior<Habits.targetOn(h,d))) return false;
    const next=structuredClone(h); next.quantitySlice.undo[d]={undoOf:id,value:prior}; return Storage.saveBridge(h,next);
  },
  acceptOld(h,{id,epoch,day,amount,status,recordedAt,observedAt}={}) {
    const m=this.marker(h);
    if (!m?.active || epoch!==m.oldEpoch || typeof id!=='string' || !/^[\w-]{1,60}$/.test(id) || !this.date(day) || day<Habits._createdStr(h) || !Number.isSafeInteger(recordedAt)) return 'invalid';
    const slot=m.source==='window' && Number.isSafeInteger(observedAt) ? Habits.windowSlot({...h,...m.before},new Date(observedAt)) : null;
    const body=m.source==='window' && amount===undefined && status==='completed' && slot?.open && slot.key===day ? {status,observedAt}
      : m.source==='quant' && status===undefined && Number.isFinite(amount) && amount>0 && amount<=99999 ? {amount} : null;
    if (!body) return 'invalid';
    if (m.erased.includes(day)) return 'purged';
    if (m.review.some(x=>x.id===id) || Object.values(m.late).some(x=>x.id===id)) return 'duplicate';
    const next=structuredClone(h), updated=next.quantitySlice;
    if (day>=m.cutover) {
      if (m.review.length>=25) return 'review-full';
      updated.review.push({id,epoch,day,...body,recordedAt,reason:'old-epoch-on-new-day'});
      return Storage.saveBridge(h,next)?'rejected-to-review':'storage';
    }
    if (Object.hasOwn(h.completions,day) || h.logs?.[day] || h.checks?.[day] || h.minis?.[day] || m.late[day] || m.undo[day]) return 'old-slot-occupied';
    updated.late[day]={id,epoch,...body,recordedAt};
    return Storage.saveBridge(h,next)?'accepted-old-period':'storage';
  },
  purgeDay(h,d) {
    const m=this.marker(h);
    if (!m?.active || !this.date(d) || m.erased.includes(d)) return false;
    const next=structuredClone(h), updated=next.quantitySlice;
    for (const k of ['completions','minis','times','recordAt','prevPartial','journals','logs','checks','relapses']) delete next[k]?.[d];
    delete updated.late[d]; delete updated.undo[d]; updated.review=updated.review.filter(x=>x.day!==d);
    updated.erased.push(d); return Storage.saveBridge(h,next);
  }
};

// Phase 2 is loopback-only. The local rescue journal does not change the v6
// habit/backup format or any server, adapter or production storage key.
const Rescue = {
  key: `${DATA_PREFIX}.rescue`,
  read() {
    if (!RESCUE_OPT_IN) return {};
    try {
      const raw=localStorage.getItem(this.key);
      if (this.raw===raw) return this.parsed;
      const data=JSON.parse(raw || '{}');
      this.raw=raw;this.parsed=data && typeof data==='object' && !Array.isArray(data)?data:null;
      return this.parsed;
    } catch (_) { return null; }
  },
  forHabit(h) { const data=this.read();return data && Object.hasOwn(data,h.id)?data[h.id]:{}; },
  write(h, update) {
    if (!RESCUE_OPT_IN || Storage._locked) return false;
    try {
      const data = this.read(); if (!data) return false;
      const row = Object.hasOwn(data,h.id) ? structuredClone(data[h.id]) : {};
      if (!update(row)) return false;
      const next={...data,[h.id]:row}, raw=JSON.stringify(next);
      localStorage.setItem(this.key,raw);
      this.raw=raw;this.parsed=next;
      Habits._invalidateCache();
      return true;
    } catch (_) { return false; }
  },
  history(h) {
    const row=this.forHabit(h);
    return !!(Object.keys(row.days || {}).length || row.urges?.length || row.plans?.length);
  },
  threshold(h,d) {
    const max=Habits.targetOn(h,d), configured=this.forHabit(h).threshold;
    return Number.isFinite(configured) && configured>0 && configured<max ? configured : max/2;
  },
  setThreshold(h,d,value) {
    if (h.hType!=='quant' || h.qMode==='atMost' || !Habits.liteEligible(h) || !Number.isFinite(value) || value<=0 || value>=Habits.targetOn(h,d)) return false;
    return this.write(h,row=>{row.threshold=value;return true;});
  },
  quantity(h,d) { return this.forHabit(h).days?.[d]?.at(-1) || { amount:0, marked:false }; },
  editQuantity(h,d,action,value) {
    if (h.hType!=='quant' || !Habits.liteEligible(h) || !Habits.canLogMini(h,d) || Habits.isDoneOn(h,d)) return false;
    return this.write(h,row=>{
      const days=row.days ||= {}, stack=days[d] ||= [];
      if (action==='undo') {
        if (!stack.length) return false;
        stack.pop(); if (!stack.length) delete days[d]; return true;
      }
      const prev=stack.at(-1)?.amount || 0;
      const next=action==='add' ? prev+value : value;
      if (!Number.isFinite(next) || next<0 || next>99999) return false;
      const amount=Number(next.toFixed(6)); if (prev===amount) return false;
      const marked=amount>=this.threshold(h,d);
      const at=stack.at(-1)?.marked && marked?stack.at(-1)?.at || Date.now():Date.now();
      stack.push({amount,marked,...(TRACKS_OPT_IN?{at}:{})});
      return true;
    });
  },
  activeMini(h,d) { return h.hType==='quant' && this.quantity(h,d).marked; },
  events(h) { const raw=this.forHabit(h).urges, events=Array.isArray(raw)?raw.filter(e=>e && typeof e==='object'):[];return CONNECT_OPT_IN?events.filter(e=>!e.deleted):events; },
  byDay: new WeakMap(),
  outcomesOn(h,d) {
    if (!RESCUE_OPT_IN || h.hType!=='negative') return null;
    const events=this.forHabit(h).urges;if (!Array.isArray(events)) return null;
    let index=this.byDay.get(events);
    if (!index) {
      index=new Map();
      for (const e of events) {
        if (!e || (CONNECT_OPT_IN && e.deleted)) continue;
        if (e.result==='slipped') index.set(e.day,'slipped');
        else if (e.result==='resisted' && !index.has(e.day)) index.set(e.day,'completed');
      }
      this.byDay.set(events,index);
    }
    return index.get(d) || null;
  },
  lastSlip(h,d) { return this.events(h).findLast(e=>e.day===d && e.result==='slipped'); },
  record(h,session,result,reason='',prep='') {
    if (h.hType!=='negative' || !['resisted','slipped'].includes(result) || session.d!==DateUtils.todayStr() || Habits.isPaused(h) || !Habits.isScheduled(h,new Date())) return false;
    return this.write(h,row=>{
      const events=row.urges ||= [];
      if (events.some(e=>e.id===session.sessionId)) return false;
      events.push({ id:session.sessionId, day:session.d, at:Date.now(), result, ...(result==='slipped'?{reason,prep}:{}) });
      return true;
    });
  },
  updateSlip(h,id,reason,prep) {
    return this.write(h,row=>{
      const e=row.urges?.find(e=>e.id===id && e.result==='slipped' && !e.deleted); if (!e) return false;
      if (reason!==undefined) e.reason=reason; e.prep=prep; return true;
    });
  },
  deleteSlip(h,id) {
    if (!CONNECT_OPT_IN) return false;
    return this.write(h,row=>{const event=row.urges?.find(e=>e.id===id && e.result==='slipped' && !e.deleted);if (!event) return false;event.deleted=Date.now();return true;});
  },
  rate(h,date=new Date()) {
    // The owner specified successful days out of 30, not successful urges.
    // Multiple outcomes stay distinct in the journal but qualify a day only once.
    let resisted=0,slipped=0,total=0;
    for (let i=0;i<30;i++) {
      const cursor=DateUtils.addDays(date,-i), day=DateUtils.format(cursor);
      if (!Habits.existedOn(h,cursor) || !Habits.isScheduled(h,cursor) || Habits.isPausedOn(h,day)) continue;
      const outcome=Habits.getCompletion(h,day);
      if (outcome==='skipped') continue;
      total++;
      if (outcome==='completed') resisted++;
      else if (outcome==='slipped') slipped++;
    }
    return {resisted,slipped,total,percent:total?Math.round(100*resisted/total):null};
  },
  savePlan(h,next) {
    if (!RESCUE_OPT_IN || h.taper===next) return true;
    // A revision starts tomorrow; an already recorded amount for today does not move.
    const start=DateUtils.format(DateUtils.addDays(new Date(),1));
    return this.write(h,row=>{
      const plans=row.plans ||= [];
      if (!plans.length) plans.push({start:h.taperStart || Habits._createdStr(h),allow:h.taper ?? null});
      const prior=plans.find(e=>e.start===start);
      if (prior) prior.allow=next; else plans.push({start,allow:next});
      return true;
    });
  },
  allowance(h,d) {
    const current=this.forHabit(h).plans?.filter(p=>p.start<=d).at(-1);
    const policy=current || {start:h.taperStart,allow:h.taper};
    if (!policy.start || policy.start>d || policy.allow==null) return 0;
    const week=x=>Habits._weekStart(DateUtils.parse(x));
    return Math.max(0,policy.allow-Math.round((week(d)-week(policy.start))/(7*86400000)));
  },
  slipDates(h) {
    return new Set([...Object.entries(h.completions).filter(([,v])=>v==='slipped').map(([d])=>d),...this.events(h).filter(e=>e.result==='slipped').map(e=>e.day)]);
  },
  usedThisWeek(h,d,dates=this.slipDates(h)) {
    const first=Habits._weekStart(DateUtils.parse(d));
    let n=0;for (let i=0;i<7;i++) { const day=DateUtils.format(DateUtils.addDays(first,i));if (day<=d && dates.has(day)) n++; }
    return n;
  },
  streaks(h,date=new Date()) {
    const today=DateUtils.format(date), slips=this.slipDates(h);
    let clean=0, plan=0;
    const start=DateUtils.startOfDay(new Date(h.createdAt));
    for (let cursor=new Date(start),i=0; cursor<=date && i<5000; cursor=DateUtils.addDays(cursor,1),i++) {
      const d=DateUtils.format(cursor);
      if (!Habits.isScheduled(h,cursor) || Habits.isPausedOn(h,d)) continue;
      if (slips.has(d)) {
        clean=0; plan=this.usedThisWeek(h,d,slips)<=this.allowance(h,d)?plan+1:0;
      } else if (Habits.getCompletion(h,d)==='completed') { clean++; plan++; }
      else if (d!==today && Habits.dayState(h,d)!=='rest') { clean=0;plan=0; }
    }
    return {clean,plan};
  }
};

// Phase 3 policies are client-only and use a synthetic, isolated journal.
const Flex = {
  key:`${DATA_PREFIX}.flex`,
  read() {
    try {
      const raw=localStorage.getItem(this.key);
      if (raw===this.raw) return this.model;
      const parsed=JSON.parse(raw || '{}');
      this.raw=raw;this.model=parsed && typeof parsed==='object' && !Array.isArray(parsed)?parsed:null;
      return this.model;
    } catch (_) { return null; }
  },
  row(h) { const rows=this.read()?.rows;return rows && Object.hasOwn(rows,h.id)?rows[h.id]:{}; },
  write(fn) {
    if (!FLEX_OPT_IN || Storage._locked) return false;
    try {
      const cur=this.read();if (!cur) return false;
      const next=structuredClone(cur);if (!fn(next)) return false;
      const raw=JSON.stringify(next);localStorage.setItem(this.key,raw);this.raw=raw;this.model=next;
      Habits._invalidateCache();return true;
    } catch (_) { return false; }
  },
  writeRow(h,fn) {
    return this.write(root=>{
      root.rows ||= {};
      const row=Object.hasOwn(root.rows,h.id)?root.rows[h.id]:{};
      if (!fn(row)) return false;
      Object.defineProperty(root.rows,h.id,{value:row,enumerable:true,configurable:true,writable:true});return true;
    });
  },
  shift(d,n) { return DateUtils.format(DateUtils.addDays(DateUtils.parse(d),n)); },
  validDay(d) { return typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && DateUtils.format(DateUtils.parse(d))===d; },
  inMorning(now=new Date()) { return now.getHours()<12; },
  mode(h) { return this.row(h).mode || 'manual'; },
  setMode(h,mode) {
    if (!['manual','auto','strict'].includes(mode) || mode===this.mode(h)) return false;
    return this.writeRow(h,r=>{r.mode=mode;return true;});
  },
  vacationPeriods() { return this.read()?.periods || []; },
  covers(h,d) {
    return (CONNECT_OPT_IN && Connect.frozen(h,d)) || this.vacationPeriods().some(p=>d>=p.effective && d<=p.end && (!p.ended || d<=p.ended) && (p.scope==='all' || p.habits.includes(h.id)));
  },
  createVacation({kind,start,length,scope,habits=[]},now=new Date()) {
    const today=DateUtils.format(now);
    if (!['vacation','sick'].includes(kind) || !this.validDay(start) || !Number.isInteger(length) || length<1 || length>14 || !['all','selected'].includes(scope)) return false;
    const end=this.shift(start,length-1),effective=start<today?today:start;
    if (end<effective || (scope==='selected' && (!habits.length || habits.some(id=>!Habits.getById(id))))) return false;
    habits=scope==='all'?[]:[...new Set(habits)].sort();
    return this.write(root=>{
      const periods=root.periods ||= [];
      if (periods.some(p=>!p.ended && p.kind===kind && p.start===start && p.end===end && p.scope===scope && JSON.stringify(p.habits)===JSON.stringify(habits))) return false;
      periods.push({id:generateId(),kind,start,effective,end,scope,habits});return true;
    });
  },
  // التمديد يوم واحد، والحد ١٤ يوم للسقف نفسه
  extendVacation(id,now=new Date()) {
    const today=DateUtils.format(now);
    return this.write(root=>{
      const p=root.periods?.find(x=>x.id===id);
      if (!p || p.ended || p.end<today) return false;
      if (this.daysBetween(p.effective,p.end)+1>14) return false;
      p.end=this.shift(p.end,1);return true;
    });
  },
  daysBetween(a,b) { return Math.round((DateUtils.parse(b)-DateUtils.parse(a))/864e5)+1; },
  // تعديل فترة شغالة: نفس الحقول، ونفس القواعد
  updateVacation(id,{kind,start,length,scope,habits=[]},now=new Date()) {
    const today=DateUtils.format(now);
    if (!['vacation','sick'].includes(kind) || !this.validDay(start) || !Number.isInteger(length) || length<1 || length>14 || !['all','selected'].includes(scope)) return false;
    const end=this.shift(start,length-1),effective=start<today?today:start;
    if (end<effective || (scope==='selected' && (!habits.length || habits.some(id=>!Habits.getById(id))))) return false;
    habits=scope==='all'?[]:[...new Set(habits)].sort();
    return this.write(root=>{
      const p=root.periods?.find(x=>x.id===id);
      if (!p || p.ended) return false;
      const clash=root.periods.some(x=>x.id!==id && !x.ended && x.kind===kind && x.start===start && x.end===end && x.scope===scope && JSON.stringify(x.habits)===JSON.stringify(habits));
      if (clash) return false;
      p.kind=kind;p.start=start;p.effective=effective;p.end=end;p.scope=scope;p.habits=habits;return true;
    });
  },
  morningEnabled() { return this.read()?.morning!==false; },
  setMorning(on) { return this.write(r=>{r.morning=!!on;return true;}); },
  endVacation(id,now=new Date()) {
    const today=DateUtils.format(now);
    return this.write(root=>{
      const p=root.periods?.find(x=>x.id===id);
      if (!p || p.ended || today>=p.end) return false;
      // Today keeps its neutral treatment; ending a future period cancels all its dates.
      p.ended=today;return true;
    });
  },
  freezeOn(h,d) { return this.row(h).freezes?.[d] || null; },
  available(h,d=DateUtils.todayStr()) {
    let earned=0,credits=0,progress=0;
    const used=this.row(h).freezes || {};
    const first=DateUtils.startOfDay(new Date(h.createdAt)), last=DateUtils.parse(d);
    for (let cursor=new Date(first),i=0;cursor<=last && i<10000;cursor=DateUtils.addDays(cursor,1),i++) {
      const day=DateUtils.format(cursor), state=Habits.dayState(h,day,true);
      if (state==='done' && !this.covers(h,day) && Habits.isScheduled(h,cursor) && !Habits.isPausedOn(h,day)) {
        if (++progress===14) { if (credits<2) {credits++;earned++;} progress=0; }
      }
      if (Object.hasOwn(used,day) && state!=='done' && state!=='mini' && !this.covers(h,day)) credits=Math.max(0,credits-1);
    }
    return {credits,progress,earned};
  },
  qualifies(h,d) {
    if (h.schedule.type==='frequency' || !Habits.existedOn(h,DateUtils.parse(d)) || !Habits.isScheduled(h,DateUtils.parse(d)) || Habits.isPausedOn(h,d)) return false;
    if (Habits.getCompletion(h,d)==='skipped') return false;
    return Habits.dayState(h,d,true)==='missed';
  },
  canFreeze(h,d,now=new Date()) {
    const nowKey=DateUtils.format(now);
    return this.inMorning(now) && d===this.shift(nowKey,-1) && this.mode(h)!=='strict' && !this.freezeOn(h,d) && this.qualifies(h,d) && this.available(h,d).credits>0;
  },
  freeze(h,d,source,now=new Date()) {
    if (!['auto','manual'].includes(source) || (source==='auto' && this.mode(h)!=='auto') || !this.canFreeze(h,d,now)) return false;
    return this.writeRow(h,row=>{
      const days=row.freezes ||= {};if (days[d]) return false;
      days[d]={source,at:now.getTime()};return true;
    });
  },
  recovery(h,d) { const event=this.row(h).recoveries?.[d];return event && !event.superseded?event:null; },
  canRecover(h,d,now=new Date()) {
    return this.inMorning(now) && this.read()?.morning!==false && d===this.shift(DateUtils.format(now),-1) && !this.recovery(h,d) && !this.freezeOn(h,d) && this.qualifies(h,d) && Habits.getCompletion(h,d)!=='slipped';
  },
  recover(h,d,value,now=new Date()) {
    if (!this.canRecover(h,d,now)) return false;
    const quantitative=h.hType==='quant', amount=quantitative?value:'completed';
    if (quantitative && (!Number.isFinite(amount) || amount<0 || amount>99999 || !Habits.quantDone(h,amount,d))) return false;
    return this.writeRow(h,row=>{
      const days=row.recoveries ||= {};if (days[d] && !days[d].superseded) return false;
      days[d]={source:'morning-recovery',at:now.getTime(),amount,...(days[d]?{previous:days[d]}:{})};return true;
    });
  },
  supersedeRecovery(h,d) {
    if (!this.recovery(h,d)) return true;
    return this.writeRow(h,row=>{row.recoveries[d].superseded=Date.now();return true;});
  },
  risk(h,now=new Date()) {
    const d=DateUtils.format(now),miss=this.shift(d,-1),state=Habits.dayState(h,d,true);
    return this.qualifies(h,miss) && Habits.existedOn(h,now) && Habits.isScheduled(h,now) && !Habits.isPausedOn(h,d) && state!=='rest' && !this.row(h).comebacks?.[d] ? {day:d,miss,state} : null;
  },
  reconcile(now=new Date()) {
    if (!FLEX_OPT_IN || this.busy) return;
    this.busy=true;
    try {
      const today=DateUtils.format(now), prior=this.shift(today,-1);
      for (const h of State.habits) {
        if (this.mode(h)==='auto') this.freeze(h,prior,'auto',now);
        const risk=this.risk(h,now);
        if (!risk || !['done','mini'].includes(risk.state)) continue;
        this.writeRow(h,row=>{
          const events=row.comebacks ||= {};if (events[today]) return false;
          events[today]={miss:risk.miss,outcome:risk.state,at:now.getTime(),source:'never-miss-twice'};return true;
        });
      }
    } finally {this.busy=false;}
  },
  week(h,start,through) {
    const stop=this.shift(start,6),dates=[];
    let available=0,full=0,mini=0;
    for (let i=0;i<7;i++) {
      const d=this.shift(start,i),date=DateUtils.parse(d);
      if (!Habits.existedOn(h,date) || Habits.isPausedOn(h,d) || Habits.getCompletion(h,d)==='skipped') continue;
      available++;
      if (d>through) continue;
      const state=Habits.dayState(h,d,true);
      if (state==='done') {full++;dates.push(d);} else if (state==='mini') {mini++;dates.push(d);}
    }
    const target=Math.min(h.schedule.frequency,available);
    return {start,stop,target,full,mini,days:full+mini,points:full+mini/2,closed:stop<through,dates};
  },
  weekly(h,now=new Date(),honest=false) {
    const today=DateUtils.format(now), opening=DateUtils.format(Habits._weekStart(new Date(h.createdAt))), current=DateUtils.format(Habits._weekStart(now));
    let completed=0,closed=0,best=0,running=0;
    for (let start=opening,i=0;start<=current && i<1429;start=this.shift(start,7),i++) {
      const w=this.week(h,start,today);
      if (!w.target) continue;
      const valid=honest?w.dates.filter(d=>!Habits.isLateRecord(h,d)):w.dates;
      const meets=valid.length>=w.target;
      if (w.closed) {closed++; if (meets) completed++;}
      if (meets) {running+=Math.min(1,valid.reduce((points,d)=>points+(Habits.dayState(h,d,true)==='mini'?0.5:1),0)/w.target);best=Math.max(best,running);}
      else if (w.closed) running=0;
    }
    return {...this.week(h,current,today),completed,closed,percent:closed?Math.round(100*completed/closed):null,current:running,best};
  }
};

// Connected views project the primary habit and rescue events instead of recording a second copy.
const Connect = {
  key:`${DATA_PREFIX}.connected`,
  read() {
    if (!CONNECT_OPT_IN) return null;
    try {
      const raw=localStorage.getItem(this.key);
      if (raw===this.raw) return this.data;
      const data=JSON.parse(raw || '{}');
      this.raw=raw;this.data=data && typeof data==='object' && !Array.isArray(data)?data:null;
      return this.data;
    } catch (_) { return null; }
  },
  write(fn) {
    if (!CONNECT_OPT_IN || Storage._locked) return false;
    try {
      const current=this.read();if (!current) return false;
      const data=structuredClone(current);if (!fn(data)) return false;
      const raw=JSON.stringify(data);localStorage.setItem(this.key,raw);this.raw=raw;this.data=data;
      Habits._invalidateCache();return true;
    } catch (_) { return false; }
  },
  moodOrder(d=DateUtils.todayStr()) {return this.read()?.focus?.[d]===true;},
  setMoodOrder(on,d=DateUtils.todayStr()) {return this.write(root=>{(root.focus ||= {})[d]=on;return true;});},
  lowMood(d=DateUtils.todayStr()) {return [1,2].includes(State.moods[d]);},
  identity(h,context,d=DateUtils.todayStr()) {
    if (!CONNECT_OPT_IN || !h.identity || !['focus','skip','urge'].includes(context)) return '';
    const key=JSON.stringify([d,context,h.id]);
    return this.write(root=>{const seen=root.identity ||= {};if (seen[key]) return false;seen[key]=true;return true;}) ? h.identity : '';
  },
  chainGroups(list) {
    const ids=new Set(list.map(h=>h.id));
    return Habits.orderStacked(list).filter(h=>!ids.has(h.after)).map(root=>{
      const seen=new Set();let steps=[];
      const walk=h=>{if (seen.has(h.id)) return;seen.add(h.id);steps.push(h);list.filter(x=>x.after===h.id).forEach(walk);};
      walk(root);return steps;
    }).filter(g=>g.length>1);
  },
  events(h,d=DateUtils.todayStr()) {
    const start=Flex.shift(d,-6),rows=[];
    for (let day=start;day<=d;day=Flex.shift(day,1)) {
      if (Habits.dayState(h,day)==='mini') {
        const qty=Rescue.quantity(h,day);
        rows.push({id:`${h.id}:${day}:mini`,habit:h.id,day,type:'mini',source:'two-minute',...(h.hType==='quant'?{amount:qty.amount}:{at:h.minis[day]})});
      }
    }
    if (h.hType==='negative') for (const e of Rescue.events(h)) {
      if (e.day<start || e.day>d || e.result!=='slipped') continue;
      rows.push({id:e.id,habit:h.id,day:e.day,type:'slip',source:'urge-wave',reason:e.reason || ''});
    }
    // Legacy manual daily slips are another primary source; no duplicate for an urge on that date.
    if (h.hType==='negative') for (const [day,status] of Object.entries(h.completions)) {
      if (status==='slipped' && day>=start && day<=d && !rows.some(e=>e.type==='slip' && e.day===day)) rows.push({id:`${h.id}:${day}:daily-slip`,habit:h.id,day,type:'slip',source:'daily-log',reason:h.relapses?.[day]?.reason || ''});
    }
    return rows;
  },
  summary(list=State.habits,d=DateUtils.todayStr()) {
    const events=list.flatMap(h=>this.events(h,d)), slips=events.filter(e=>e.type==='slip'), reasons=new Map();
    for (const e of slips) {const key=e.reason || 'بدون سبب';reasons.set(key,(reasons.get(key)||0)+1);}
    return {events,mini:events.filter(e=>e.type==='mini').length,slips:slips.length,reasons:[...reasons.entries()].map(([reason,count])=>({reason,count,rate:Math.round(100*count/slips.length)}))};
  },
  actions() {const list=this.read()?.actions;return Array.isArray(list)?list.filter(a=>a && typeof a==='object' && typeof a.start==='string'):[];},
  latest(h,type,d=DateUtils.todayStr()) {
    return this.actions().findLast(a=>a.habit===h.id && a.type===type && a.start<=d && (!a.end || d<=a.end) && (!a.until || d<=a.until));
  },
  tiny(h) {const v=this.latest(h,'mini')?.value;return typeof v==='string'?v:h.tiny;},
  reminders(h,d) {const a=this.latest(h,'reminder',d);return Array.isArray(a?.next)?a.next:null;},
  target(h,d) {const v=this.latest(h,'goal',d)?.value;return Number.isFinite(v)&&v>0?v:undefined;},
  frozen(h,d) {return !!this.latest(h,'week',d);},
  preview(h,type,value,now=new Date()) {
    if (!h || !CONNECT_OPT_IN || !['goal','mini','reminder','week'].includes(type)) return null;
    const today=DateUtils.format(now),tomorrow=Flex.shift(today,1);let before,next;
    if (type==='goal') {
      before=Habits.targetOn(h,tomorrow);value=Number(value);
      if (h.hType!=='quant' || h.qMode==='atMost' || h.ramp || !Number.isFinite(value) || value<=0 || value>=before) return null;
    } else if (type==='mini') {
      before=this.tiny(h) || '';value=String(value || '').trim().slice(0,120);
      if (h.hType==='negative' || h.qMode==='atMost' || !value || value===before) return null;
    } else if (type==='reminder') {
      const prev=Habits.reminderTimes(h);before=prev.join('، ');value=String(value || '');
      if (h.hType==='window' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) || value===prev[0] || prev.slice(1).includes(value)) return null;
      next=[value,...prev.slice(1)].sort();
    } else {
      const weeks=Number(value);
      if (!Number.isInteger(weeks) || weeks<1 || weeks>8) return null;
      before='حسب الجدول العادي';value=weeks;
      var label=`راحة لمدة ${weeks===1?'أسبوع':weeks===2?'أسبوعين':`${weeks} أسابيع`}`;
    }
    const start=type==='goal'||type==='week'?tomorrow:today;
    return {type,habit:h.id,before,value,start,...(next?{next}:{}),...(type==='week'?{end:Flex.shift(start,value*7-1),weeks:value,label}:{})};
  },
  commit(p,now=new Date()) {
    if (!p || !UI.reviewKey().open) return false;
    const h=Habits.getById(p.habit),checked=this.preview(h,p.type,p.value,now);
    if (!checked || JSON.stringify(checked)!==JSON.stringify(p)) return false;
    return this.write(root=>{
      const a=root.actions ||= [];
      if (a.some(x=>!x.reverted && x.habit===p.habit && x.type===p.type && x.start===p.start && x.value===p.value)) return false;
      a.push({...p,id:generateId(),saved:now.getTime()});return true;
    });
  },
  undo(id,now=new Date()) {
    const today=DateUtils.format(now);
    return this.write(root=>{
      const a=root.actions?.find(x=>x.id===id);
      if (!a || a.reverted || (a.type==='week' && today>=a.end)) return false;
      a.reverted=now.getTime();
      a.until=['week','goal'].includes(a.type)&&today>=a.start?today:Flex.shift(today,-1);
      return true;
    });
  }
};

// Stage 4: the archive. Deleting a habit removes it from the list, reminders and
// the live model; the archive keeps the day-by-day outcome it had, so every
// figure the statistics screen showed before the deletion stays the same.
// The record is deliberately small: a one-letter state per judged day, plus the
// recorded skip reasons. Rest and neutral days are not stored: they are outside
// every denominator.
const HabitArchive = {
  cap: ARCHIVE_CAP,
  dayCap: 1500,
  codes: {complete:'c', mini:'m', partial:'p', fail:'f', none:'n'},
  code(state) {return this.codes[state] || '';},
  day: d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d),
  domain(v) {return (typeof v === 'string' && v.trim()) ? v.trim().slice(0, DOMAIN_MAX) : DEFAULT_DOMAIN;},
  minutes(v) {const n=Number(v);return Number.isInteger(n) && n>0 && n<=600 ? n : null;},
  // Read the habit's judged days from the same engine the statistics screen
  // reads, for that habit alone, over its own life.
  entry(h) {
    const today=DateUtils.todayStr();
    const born=DateUtils.format(new Date(h.createdAt));
    const days={}, skips={};
    try {
      const span=Math.min(this.dayCap, Math.max(1, Math.round((DateUtils.parse(today)-DateUtils.parse(born))/86400000)+1));
      const subject={h, life: (typeof TrustedBadges!=='undefined' ? TrustedBadges.life(h, TrustedBadges.read()) : null)};
      const model=StatsDecision.build({now:Date.now(), today, days:span, end:StatsDecision.shift(today,1), includeOpen:true, year:true,
        subjects:[subject], flex:(typeof Flex!=='undefined'?Flex.read():null)||{}, connected:(typeof Connect!=='undefined'?Connect.read():null)||{}, rescue:(typeof Rescue!=='undefined'?Rescue.read():null)||{}});
      const rec=model.byHabit.get(h.id);
      if (rec) for (const [d,r] of rec.records) {const code=this.code(r.state); if (code) days[d]=code;}
    } catch (_) {}
    for (const [d,reason] of Object.entries(h.skipReasons || {})) if (days[d] && Object.hasOwn(SKIP_LABELS, reason)) skips[d]=reason;
    return {id:h.id, name:String(h.name||'').slice(0,60), domain:this.domain(h.domain), minutes:this.minutes(h.minutes), createdAt:Number(h.createdAt)||0, deletedAt:Date.now(), days, skips,
      habit:structuredClone(h)};
  },
  clean(list) {
    const out=[];
    for (const e of Array.isArray(list)?list:[]) {
      if (!e || typeof e!=='object' || !/^[0-9a-zA-Z_-]{1,120}$/.test(String(e.id||''))) continue;
      const days={};
      if (e.days && typeof e.days==='object' && !Array.isArray(e.days)) for (const [d,c] of Object.entries(e.days)) if (this.day(d) && /^[cmpfn]$/.test(String(c))) days[d]=String(c);
      const skips={};
      if (e.skips && typeof e.skips==='object' && !Array.isArray(e.skips)) for (const [d,r] of Object.entries(e.skips)) if (days[d] && Object.hasOwn(SKIP_LABELS,r)) skips[d]=r;
      const keys=Object.keys(days).sort();
      const habit=(e.habit && typeof e.habit==='object' && e.habit.id===String(e.id)) ? structuredClone(e.habit) : null;
      out.push({id:String(e.id), name:String(e.name||'').slice(0,60), domain:this.domain(e.domain), minutes:this.minutes(e.minutes), habit,
        createdAt:Number.isFinite(e.createdAt)?e.createdAt:0, deletedAt:Number.isFinite(e.deletedAt)?e.deletedAt:0,
        days:keys.length>this.dayCap?Object.fromEntries(keys.slice(-this.dayCap).map(d=>[d,days[d]])):days, skips});
    }
    return out.slice(-this.cap);
  },
  has(id) {return State.archive.some(e=>e.id===id);},
  add(h) {
    if (!h || !h.id || this.has(h.id)) return false;
    // Every archived habit is recorded, even one with no judged day: the name,
    // the domain and the record itself are what make it recoverable.
    const entry=this.entry(h);
    State.archive=[...State.archive,entry].slice(-this.cap);
    return true;
  },
  remove(id) {State.archive=State.archive.filter(e=>e.id!==id);},
  // Bring an archived habit back with every field it had. The day outcomes the
  // archive read are the habit's own stored maps, so nothing is reconstructed.
  restore(id) {
    const entry=State.archive.find(e=>e.id===id);
    if (!entry || !entry.habit || State.habits.some(h=>h.id===id)) return false;
    const habit=Storage.normalizeHabit(structuredClone(entry.habit));
    State.habits.push(habit);
    State.archive=State.archive.filter(e=>e.id!==id);
    Habits._invalidateCache();
    if (!Storage.saveNow()) {State.habits=State.habits.filter(h=>h.id!==id); State.archive.push(entry); Habits._invalidateCache(); return false;}
    return true;
  },
  // Sum the archived outcomes inside a range. Same codes as the live model, so
  // a deleted habit's days add up exactly as they did before it was deleted.
  days(from, through) {
    const out=new Map();
    for (const e of State.archive) {
      for (const [d,c] of Object.entries(e.days)) {
        if (d<from || d>through) continue;
        const row=out.get(d) || {scheduled:0, done:0, mini:0};
        row.scheduled++; if (c==='c') row.done++; else if (c==='m') row.mini++;
        out.set(d,row);
      }
    }
    return out;
  },
  entries(from, through) {
    return State.archive.map(e=>{
      const days=Object.entries(e.days).filter(([d])=>d>=from && d<=through);
      if (!days.length) return null;
      const done=days.filter(([,c])=>c==='c').length, mini=days.filter(([,c])=>c==='m').length;
      return {id:e.id, name:e.name, domain:e.domain, minutes:e.minutes, scheduled:days.length, done, mini,
        skips:Object.entries(e.skips).filter(([d])=>d>=from && d<=through).map(([,r])=>r)};
    }).filter(Boolean);
  }
};

const Storage = {
  _saveTimer: null,
  _savePending: false,
  _lastAppliedCoreRaw:undefined,
  matchesAppliedCore() {
    try {return !this._locked && this._lastAppliedCoreRaw===localStorage.getItem(STORAGE_KEY);}
    catch (_) {return false;}
  },
  representsSavedCore() {return !this._savePending && this.matchesAppliedCore();},
  rebasePendingPreferences() {
    if(this._locked||!this._savePending)return false;
    try {
      const raw=localStorage.getItem(STORAGE_KEY),prev=JSON.parse(this._lastAppliedCoreRaw),next=JSON.parse(raw);
      if(!prev||!next||Array.isArray(prev)||Array.isArray(next))return false;
      delete prev.settings;delete next.settings;
      if(JSON.stringify(prev)!==JSON.stringify(next))return false;
      this._lastAppliedCoreRaw=raw;return true;
    }catch(_){return false;}
  },
  _commitCore(model) {
    const matched=this.matchesAppliedCore();
    if (model.settings) {const {saved}=Settings.latest();model.settings={...model.settings,...Settings.coreFields(saved)};}
    const raw=JSON.stringify(model);
    localStorage.setItem(STORAGE_KEY,raw);
    // A write elsewhere in the legacy app does not authenticate an already stale view.
    this._lastAppliedCoreRaw=matched?raw:undefined;
  },
  _locked: false, // true عند وجود بيانات من إصدار أحدث: لا نكتب فوقها
  // تحميل مع ترحيل آمن: كل إصدار يُحوَّل إلى SCHEMA_VERSION قبل استخدامه
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        const v2raw = localStorage.getItem(LEGACY_KEY_V2);
        if (v2raw !== null) {
          this._lastAppliedCoreRaw=null;
          this._apply(this._migrate(JSON.parse(v2raw), 2));
          this.saveNow();
          localStorage.removeItem(LEGACY_KEY_V2);
        } else this._lastAppliedCoreRaw=null;
        return;
      }
      const parsed = JSON.parse(raw);
      const from = Number(parsed.schemaVersion) || SCHEMA_VERSION;
      if (from > SCHEMA_VERSION) {
        this._locked = true;
        setTimeout(() => UI.toast('بياناتك من إصدار أحدث — حدّث التطبيق لتجنب فقدانها', 'error'), 800);
        return;
      }
      const next=this._migrate(parsed,from);
      // Keep a valid previously stored order on unrelated editor saves. Old-style
      // imports and explicit reminder edits still use the existing canonical order.
      const originals=Array.isArray(parsed.habits)?parsed.habits:[];
      next.habits.forEach((h,i)=>{
        const raw=originals[i]?.reminders;
        if (originals[i]?.id===h.id && Array.isArray(raw) && raw.length===h.reminders.length && Phase1.same([...raw].sort(),h.reminders)) h.reminders=[...raw];
      });
      this._apply(next);
      this._lastAppliedCoreRaw=raw;
    } catch (e) {
      console.error('فشل تحميل البيانات:', e);
      // نحفظ نسخة من البيانات التالفة قبل أي كتابة جديدة
      try {
        const bad = localStorage.getItem(STORAGE_KEY);
        if (bad !== null) { localStorage.setItem(STORAGE_KEY + '.corrupt', bad); if (localStorage.getItem(BACKUP_KEY) === null) localStorage.setItem(BACKUP_KEY, bad); }
        this._locked = true;
        setTimeout(() => UI.toast('تعذّرت قراءة بياناتك. حفظناها كما هي ولن نكتب فوقها. استرجع النسخة الاحتياطية من الإعدادات', 'error'), 800);
      } catch (err) {}
    }
  },
  // Stage 5: the cumulative goal is the only new core data in schema 8. It is one
  // target over the completed days of every habit; nothing derived is stored, so
  // the migration adds a field and recomputes nothing.
  normalizeGoal(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const target = Math.round(Number(v.target));
    if (!Number.isInteger(target) || target < 1 || target > 100000) return null;
    const setAt = typeof v.setAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.setAt) ? v.setAt : null;
    return { target, setAt };
  },
  _migrate(data, fromVersion) {
    if (!data || typeof data !== 'object') throw new Error('بنية البيانات غير صحيحة');
    const gone = new Set(Storage.goneIds(data.deleted));
    const habits = Array.isArray(data.habits) ? data.habits.filter(h => !gone.has(h?.id)).map(h => Storage.normalizeHabit(h)) : [];
    const ach = Array.isArray(data.unlockedAchievements)
      ? data.unlockedAchievements.map(id => ACHIEVEMENT_ID_FIX[id] || id)
      : [];
    return {habits,unlockedAchievements:ach,moods:data.moods,reviews:data.reviews,
      dayNotes:data.dayNotes,archive:data.archive,domains:data.domains,deleted:data.deleted,goal:this.normalizeGoal(data.goal),
      ...(STABILIZE_OPT_IN?{settings:data.settings}:{}),schemaVersion:SCHEMA_VERSION,fromVersion};
  },
  // بيانات عامة غير مرتبطة بعادة معينة (المزاج والمراجعات): مصدر واحد للحفظ والتصدير والمزامنة
  // بيانات إضافية تُحفظ وتُصدَّر وتتزامن. الإعدادات (الثيم والأصوات) تتبع صاحبها لتلفون جديد. الرقم السري محلي ولا يدخل هنا
  extras() { return { moods: State.moods, reviews: State.reviews, dayNotes: State.dayNotes, archive: State.archive, domains: State.domains, deleted: State.deleted, goal: State.goal, settings: { theme: Settings.data.theme, sound: Settings.data.sound, haptic: Settings.data.haptic, riskAlert: Settings.data.riskAlert, ...Object.fromEntries(HIDE_OPTIONS.map(o => [o.key, Settings.data[o.key]])) } }; },
  applyExtras(d, explicit = false) {
    const moods = {}, reviews = {};
    if (d && d.moods && typeof d.moods === 'object') Object.keys(d.moods).forEach(k => { const v = Number(d.moods[k]); if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isInteger(v) && v >= 1 && v <= 5) moods[k] = v; });
    if (d && d.reviews && typeof d.reviews === 'object') Object.keys(d.reviews).forEach(k => {
      const r = d.reviews[k];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !r || typeof r !== 'object') return;
      reviews[k] = { a: String(r.a || '').slice(0, 600), b: String(r.b || '').slice(0, 600), c: String(r.c || '').slice(0, 600) };
    });
    // Stage 4: the general daily note and the habit archive travel with the core
    // so export, import, merge and sync carry them like the mood journal.
    const dayNotes = {};
    let truncated = Number(d && d.notesCut) || 0;
    if (d && d.dayNotes && typeof d.dayNotes === 'object' && !Array.isArray(d.dayNotes)) Object.keys(d.dayNotes).forEach(k => {
      const raw = String(d.dayNotes[k] ?? '').trim();
      const v = raw.slice(0, DAY_NOTE_MAX);
      if (raw.length > DAY_NOTE_MAX) truncated++;
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v) dayNotes[k] = v;
    });
    // A note longer than the cap is cut visibly, never silently.
    if (truncated) Storage.reportNoteCuts(truncated);
    State.dayNotes = dayNotes;
    State.archive = HabitArchive.clean(d && d.archive);
    // Custom domains only. A preset id is never stored here, so the five labels
    // can be reworded in code without touching any profile.
    const domains = [];
    if (Array.isArray(d && d.domains)) for (const x of d.domains) {
      const id = typeof x?.id === 'string' ? x.id.trim() : '';
      const label = typeof x?.label === 'string' ? x.label.trim().slice(0, 20) : '';
      if (/^d_[0-9a-zA-Z]{4,20}$/.test(id) && label && !HABIT_DOMAIN_IDS.includes(id) && !domains.some(y => y.id === id)) domains.push({ id, label });
    }
    State.domains = domains.slice(0, 12);
    // Deletion markers are an id and a time, nothing else: no name, no domain, no
    // record, so a marker can never describe the habit it removed. The newest
    // marker for an id wins, which is what lets a deliberate restore override one.
    State.deleted = Storage.markers(d && d.deleted).slice(-200);
    State.moods = moods; State.reviews = reviews;
    State.goal = this.normalizeGoal(d && d.goal);
    const incoming=Settings.valid(d?.settings);delete incoming.lastExport;
    if (explicit) {Settings.data={...Settings.data,...incoming};Settings.save();}
    else Settings.data={...Settings.defaults,...incoming,...Settings.persisted};
    Settings.apply();
  },
  // [{id, at, revived?}] from either the stored form or a plain id list.
  markers(list) {
    const map = new Map();
    for (const x of Array.isArray(list) ? list : []) {
      const id = typeof x === 'string' ? x : (typeof x?.id === 'string' ? x.id : '');
      if (!/^[0-9a-zA-Z_-]{1,120}$/.test(id)) continue;
      const at = Number.isFinite(x?.at) ? x.at : 0;
      const rev = Number.isInteger(x?.rev) && x.rev > 0 ? x.rev : 0;
      const revived = typeof x === 'object' && x.revived === true;
      const prev = map.get(id);
      const next = {id, at, rev, ...(revived ? {revived:true} : {})};
      if (!prev) {map.set(id, next); continue;}
      // The revision decides, not the clock: a device whose clock is behind can
      // still record a restore that beats every marker either side has seen.
      // At equal revisions a restore beats a delete, deterministically: a clock
      // that runs fast or slow can never win the tie, so the outcome does not
      // depend on whose device stamped it.
      const newer = rev !== prev.rev ? rev > prev.rev : (revived && !prev.revived) ? true : (!revived && prev.revived) ? false : at > prev.at;
      if (newer) map.set(id, next);
      else if (rev === prev.rev && at === prev.at && revived && !prev.revived) prev.revived = true;
    }
    return [...map.values()];
  },
  // One above every revision either side has seen for this id.
  nextRev(...lists) {
    let top = 0;
    for (const list of lists) for (const m of this.markers(list)) top = Math.max(top, m.rev || 0);
    return top + 1;
  },
  // Two devices' markers, newest per id. A deletion and a later deliberate
  // restore converge on whichever happened last.
  mergedMarkers(a, b) {
    return this.markers([...(Array.isArray(a)?a:[]), ...(Array.isArray(b)?b:[])]);
  },
  // «قُصّت ملاحظتان» لا «قُصّت ٢ ملاحظات»: صيغة العدد في العربية على ما تقرأه العين
  reportNoteCuts(n) {
    if (!n) return;
    setTimeout(() => UI.toast(`قُصّت ${this.noteCutLabel(n)} إلى ${arDigits(DAY_NOTE_MAX)} حرفًا عند الاستيراد.`, 'info'), 900);
  },
  noteCutLabel(n) {
    if (n === 1) return 'ملاحظة واحدة';
    if (n === 2) return 'ملاحظتان';
    if (n <= 10) return `${arDigits(n)} ملاحظات`;
    return `${arDigits(n)} ملاحظة`;
  },
  goneIds(list) {return this.markers(list).filter(x => !x.revived).map(x => x.id);},
  dedupeIds(list) {
    const seen = new Set();
    list.forEach(h => { if (seen.has(h.id)) h.id = generateId(); seen.add(h.id); });
    return list;
  },
  _apply(model) {
    State.habits = this.dedupeIds(model.habits);
    State.unlockedAchievements = new Set(model.unlockedAchievements);
    this.applyExtras(model);
  },
  normalizeHabit(h) {
    const hType = HABIT_TYPES.includes(h.hType) ? h.hType : 'normal';
    // Legacy routine records become normal checklists. Their stored day outcome
    // and per-item marks are independent evidence; do not infer either on load.
    const preserveItemHistory = h.hType === 'routine' || (hType === 'normal' && h.preserveItemHistory === true);
    const sch = (h.schedule && typeof h.schedule === 'object') ? h.schedule : {};
    const type = ['daily', 'weekly', 'frequency', 'interval', 'monthdays'].includes(sch.type) ? sch.type : 'daily';
    const days = Array.isArray(sch.days) ? sch.days.filter(x => Number.isInteger(x) && x >= 0 && x <= 6) : [];
    const monthDays = Array.isArray(sch.monthDays) ? [...new Set(sch.monthDays.filter(x => Number.isInteger(x) && x >= 1 && x <= 32))].sort((a, b) => a - b) : [];
    const interval = (Number.isInteger(Number(sch.interval)) && Number(sch.interval) >= 2 && Number(sch.interval) <= 60) ? Number(sch.interval) : 2;
    const createdAt = h.createdAt || Date.now();
    // التذكيرات: قائمة أوقات HH:MM. العادات القديمة كان لها تذكير واحد في الحقل reminder
    const rawRem = Array.isArray(h.reminders) ? h.reminders : (h.reminder ? [h.reminder] : []);
    const reminders = [...new Set(rawRem.filter(t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort();
    const completions = (h.completions && typeof h.completions === 'object') ? { ...h.completions } : {};
    // التسجيلات المتعددة: تُقبل فقط للعادة العادية. ويجب أن يوافق كل يوم له تسجيلات حالة الإكمال
    // قائمة البنود (مثلاً الصلوات الخمس): للعادة العادية فقط، وتتعارض مع التسجيلات المتعددة (البنود تغلب)
    const items = [];
    if (hType === 'normal' && Array.isArray(h.items)) {
      h.items.forEach(it => {
        const name = it && typeof it.name === 'string' ? it.name.trim().slice(0, 40) : '';
        if (name && items.length < 12 && !items.some(x => x.name === name)) items.push({ id: (typeof it.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(it.id) && !items.some(x => x.id === it.id)) ? it.id : generateId(), name });
      });
    }
    const checks = {};
    const slice = QuantitySlice.marker(h);
    if ((items.length || preserveItemHistory) && h.checks && typeof h.checks === 'object') {
      Object.keys(h.checks).forEach(d => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Array.isArray(h.checks[d])) return;
        if (preserveItemHistory) {
          // Keep orphan IDs too: the history can flag a missing definition, not
          // claim it knows which item was checked.
          checks[d] = h.checks[d].filter(id => typeof id === 'string');
        } else {
          const ids = items.map(x => x.id).filter(id => h.checks[d].includes(id));
          if (ids.length) checks[d] = ids;
        }
      });
      // اليوم يكتمل فقط لو كل البنود مؤشّرة
      if (!preserveItemHistory) Object.keys(checks).forEach(d => {
        if(slice?.active && d<slice.cutover) return;
        const done = checks[d].length === items.length;
        if (done && completions[d] !== 'completed') completions[d] = 'completed';
        else if (!done && completions[d] === 'completed') delete completions[d];
      });
    }
    const multi = hType === 'normal' && !preserveItemHistory && h.multi === true && !items.length;
    const perDay = (Number.isInteger(Number(h.perDay)) && Number(h.perDay) >= 1 && Number(h.perDay) <= 20) ? Number(h.perDay) : 1;
    if (slice?.shared && slice.active && h.checks && typeof h.checks==='object') {
      const oldIds=new Set(slice.before.items.map(i=>i.id));
      for (const [d,entries] of Object.entries(h.checks)) if (QuantitySlice.date(d) && d<slice.cutover && Array.isArray(entries) && entries.every(id=>oldIds.has(id))) checks[d]=[...entries];
    }
    const logs = {};
    if (h.logs && typeof h.logs === 'object') {
      Object.keys(h.logs).forEach(d => {
        const arr = h.logs[d];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Array.isArray(arr)) return;
        const clean = arr.filter(t => typeof t === 'number' && isFinite(t)).slice(0, 100);
        if (clean.length) logs[d] = clean;
      });
    }
    if (multi) {
      Object.keys(logs).forEach(d => {
        const done = logs[d].length >= perDay;
        if (done && completions[d] !== 'completed') completions[d] = 'completed';
        else if (!done && completions[d] === 'completed') delete completions[d];
      });
    }
    const map = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? Object.fromEntries(Object.entries(v).filter(([k]) => /^\d{4}-\d{2}-\d{2}$/.test(k))) : {};
    const time = (v, fallback) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback;
    const short = (v) => typeof v === 'string' ? v.trim().slice(0, 120) : '';
    return {
      ...(QuantitySlice.date(h.revivedAt) ? {revivedAt:h.revivedAt} : {}),
      energy: [1, 2, 3].includes(Number(h.energy)) ? Number(h.energy) : 2,
      trigger: short(h.trigger), alternative: short(h.alternative),
      windowFrom: time(h.windowFrom, '06:00'), windowTo: time(h.windowTo, '08:00'), windowReminder: h.windowReminder === true,
      ramp: Math.max(0, Math.min(999, Math.trunc(Number(h.ramp) || 0))),
      rampChecked: typeof h.rampChecked === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.rampChecked) ? h.rampChecked : '',
      targetEpochs: Object.fromEntries(Object.entries(map(h.targetEpochs)).filter(([d,v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(v) && v > 0)),
      taper: h.taper !== null && h.taper !== undefined && h.taper !== '' && /^[0-7]$/.test(h.taper) ? Number(h.taper) : null,
      taperStart: typeof h.taperStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.taperStart) ? h.taperStart : '',
      minis: Object.fromEntries(Object.entries(map(h.minis)).filter(([, v]) => Number.isFinite(v) && v > 0)),
      relapses: Object.fromEntries(Object.entries(map(h.relapses)).filter(([d,v]) => completions[d] === 'slipped' && v && typeof v === 'object').map(([d,v]) => [d,{ reason: short(v.reason), prep: short(v.prep), at: Number.isFinite(v.at) ? v.at : 0 }])),
      id: (typeof h.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(h.id)) ? h.id : generateId(),
      name: h.name || 'عادة',
      color: safeColor(h.color || COLORS[1].value),
      createdAt,
      hType,
      target: (Number(h.target) > 0 && isFinite(Number(h.target))) ? Number(h.target) : 1,
      unit: h.unit || '',
      // العادة الكمية: على الأقل (الافتراضي) أو على الأكثر (حد لا تتجاوزه). المؤقت يضيف دقائق لعادة "على الأقل"
      qMode: (hType === 'quant' && h.qMode === 'atMost') ? 'atMost' : 'atLeast',
      timer: hType === 'quant' && h.qMode !== 'atMost' && h.timer === true,
      timerStart: (hType === 'quant' && h.timer === true && h.qMode !== 'atMost' && Number(h.timerStart) > 0) ? Number(h.timerStart) : null,
      multi, perDay: multi ? perDay : 1,
      logs: multi ? logs : slice?.shared && slice.active ? Object.fromEntries(Object.entries(logs).filter(([d])=>d<slice.cutover)) : {},
      items, checks,
      ...(preserveItemHistory ? {preserveItemHistory:true} : {}),
      // Stage 4: domain, estimated minutes and recorded skip reasons. Each one
      // is whitelisted here, or the first reload would drop it.
      domain: (typeof h.domain === 'string' && h.domain.trim()) ? h.domain.trim().slice(0, DOMAIN_MAX) : DEFAULT_DOMAIN,
      minutes: (Number.isInteger(Number(h.minutes)) && Number(h.minutes) > 0 && Number(h.minutes) <= 600) ? Number(h.minutes) : null,
      skipReasons: Object.fromEntries(Object.entries(map(h.skipReasons)).filter(([d, v]) => typeof v === 'string' && Object.hasOwn(SKIP_LABELS, v))),
      stack: h.stack || '',
      // التكديس: after = معرّف عادة «مرساة» (بعد ما تنجزها تذكّرك بهذي). tiny = نسخة الدقيقتين. identity = «أنا شخص...»
      after: (typeof h.after === 'string' && h.after !== h.id) ? h.after.slice(0, 60) : '',
      tiny: String(h.tiny || '').slice(0, 120),
      identity: String(h.identity || '').slice(0, 120),
      reminders,
      // فترات الإيقاف المؤقت: [من، إلى] بتاريخ YYYY-MM-DD، و«إلى» null = ما زالت موقوفة
      pauses: (Array.isArray(h.pauses) ? h.pauses : []).filter(p => Array.isArray(p) && /^\d{4}-\d{2}-\d{2}$/.test(p[0]) && (p[1] === null || /^\d{4}-\d{2}-\d{2}$/.test(p[1]))).map(p => [p[0], p[1]]).slice(-50),
      schedule: {
        type,
        days: days.length ? days : [0,1,2,3,4,5,6],
        frequency: Math.max(1, Math.min(7, Number(sch.frequency) || 3)),
        interval,
        // يوم بداية العد لعادة "كل N أيام"
        anchor: (typeof sch.anchor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sch.anchor)) ? sch.anchor : DateUtils.format(new Date(createdAt)),
        monthDays: monthDays.length ? monthDays : [1]
      },
      completions,
      journals: (h.journals && typeof h.journals === 'object') ? h.journals : {},
      times: (h.times && typeof h.times === 'object') ? h.times : {},
      recordAt: (h.recordAt && typeof h.recordAt === 'object') ? h.recordAt : {},
      // التقدم الجزئي قبل الإكمال بالضغطة، لنرجعه لو أُلغي الإكمال (عادات كمية)
      prevPartial: (h.prevPartial && typeof h.prevPartial === 'object') ? h.prevPartial : {},
      ...(QuantitySlice.marker(h)?.v === 1 ? {quantitySlice: structuredClone(h.quantitySlice)} : {})
    };
  },
  save() {
    clearTimeout(this._saveTimer);
    this._savePending=true;
    this._saveTimer = setTimeout(() => this.saveNow(), 150);
  },
  // Commit a fixture-only replacement with one storage write, then update the in-memory record.
  saveBridge(h,next,{dropPending=false}={}) {
    const m=QuantitySlice.marker(h);
    const cancelAllowed=dropPending && QuantitySlice.shared(h) && m && !m.active && DateUtils.todayStr()<m.cutover && !next.quantitySlice;
    if (this._locked || !QuantitySlice.enabled() || (!QuantitySlice.marker(next) && !cancelAllowed) || Habits.getById(h.id)!==h) return false;
    const prospective=State.habits.map(x=>x===h?next:x);
    try {
      this._commitCore({schemaVersion:SCHEMA_VERSION,habits:prospective,unlockedAchievements:[...State.unlockedAchievements],...this.extras()});
    } catch (_) { return false; }
    if (cancelAllowed) delete h.quantitySlice;
    Object.assign(h,next); Habits._invalidateCache();
    return true;
  },
  installCompatSnapshot(habits) {
    if (!COMPAT_OPT_IN || !window.HabitsCompat?.enabled || this._locked || !Array.isArray(habits)) return false;
    const allowed=new Set(['synthetic-quantity','synthetic-matrix','synthetic-old','synthetic-kept','synthetic-new','synthetic-other']);
    if(habits.some(h=>!h || !allowed.has(h.id)) || new Set(habits.map(h=>h.id)).size!==habits.length) return false;
    try {
      const next=habits.map(h=>this.normalizeHabit(structuredClone(h)));
      this._commitCore({schemaVersion:SCHEMA_VERSION,habits:next,unlockedAchievements:[...State.unlockedAchievements],...this.extras()});
      clearTimeout(this._saveTimer);this._saveTimer=null;this._savePending=false;
      State.habits=next;Habits._invalidateCache();return true;
    } catch (_) { return false; }
  },
  saveNow() {
    clearTimeout(this._saveTimer);this._saveTimer=null;
    if (State.currentView==='garden') {
      const sameCore=this.matchesAppliedCore();
      if (!sameCore && !this.rebasePendingPreferences()) return false;
      if (!sameCore || !Settings.matchesSaved()) {if(!this._savePending)return false;Settings.refresh();}
    }
    if (this._locked) return false;
    try {
      this._commitCore({
        schemaVersion: SCHEMA_VERSION,
        habits: State.habits,
        unlockedAchievements: Array.from(State.unlockedAchievements),
        ...this.extras()
      });
      this._savePending=false;
      queueMicrotask(() => {DailyRefresh.resumeGardenWork();Notifications.syncRisk();window.phase1Suggestions?.resumeGarden();});
      // Signal successful persistence; the history view never reads optimistic marks.
      if (ItemHistory.dialog()?.open) queueMicrotask(() => ItemHistory.refresh());
      if (State.currentView==='insights') queueMicrotask(() => StatsPanel.refreshCommitted());
      if (State.currentView==='garden') queueMicrotask(() => {if(State.currentView==='garden') Garden.render();});
      return true;
    } catch (e) {
      console.error('فشل حفظ البيانات:', e);
      UI.toast('تعذّر الحفظ', 'error');return false;
    }
  },
  exportJSON() {
    this.saveNow();
    Settings.data.lastExport = Date.now(); Settings.save();
    const data = JSON.stringify({ habits: State.habits, unlockedAchievements: Array.from(State.unlockedAchievements), ...this.extras(), exportedAt: new Date().toISOString(), version: SCHEMA_VERSION }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `habits-backup-${DateUtils.todayStr()}.json`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  // إصلاح: سطر جديد صريح \n بدل سطر فعلي داخل نص الاقتباس الواحد (كان خطأ نحويًا)
  exportCSV() {
    this.saveNow();
    let csv = '\uFEFFالهوية,اسم العادة,اللون,التاريخ,الحالة,القيمة,ملاحظة\n';
    State.habits.forEach(h => {
      Object.keys(h.completions).sort().forEach(date => {
        const status = h.completions[date];
        const journal = (h.journals && h.journals[date]) || '';
        const journalEsc = '"' + journal.replace(/"/g, '""') + '"';
        const nameEsc = '"' + h.name.replace(/"/g, '""') + '"';
        const isNum = typeof status === 'number';
        const st = isNum ? (Habits.quantDone(h, status, date) ? 'completed' : (h.qMode === 'atMost' ? 'exceeded' : 'partial')) : status;
        // القيمة: العادة الكمية قيمتها، والعادة المتعددة عدد تسجيلات اليوم، وغير ذلك 1
        const value = isNum ? status : (Habits.isMulti(h) ? Habits.logCount(h, date) : 1);
        csv += `${h.id},${nameEsc},${h.color},${date},${st},${value},${journalEsc}\n`;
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
        if (Number(parsed.version || parsed.schemaVersion) > SCHEMA_VERSION) throw new Error('ملف من إصدار أحدث');
        // نسخة احتياطية تلقائية من البيانات الحالية قبل الاستبدال
        try { const prev = localStorage.getItem(STORAGE_KEY); if (prev !== null) localStorage.setItem(BACKUP_KEY, prev); } catch(e) {}
        State.habits = parsed.habits.map(h => Storage.normalizeHabit(h));
        if (Array.isArray(parsed.unlockedAchievements)) {
          // حكم المجلس: إنجازات الملف تُعاد مراجعتها على البيانات المستوردة — ما لا يتحقق منها يُهمل (لا فتح بملف واحد)
          const ctx = Achievements._buildCtx();
          parsed.unlockedAchievements.map(id => ACHIEVEMENT_ID_FIX[id] || id).forEach(id => {
            const a = ACHIEVEMENTS.find(x => x.id === id);
            if (a && (a.retired || a.check(State, ctx))) State.unlockedAchievements.add(id);
          });
        }
        Storage.applyExtras(parsed,true);
        Storage.saveNow(); cb(true);
      } catch (err) { cb(false); }
    };
    reader.onerror = () => cb(false);
    reader.readAsText(file);
  },
  // يقبل ملفاً أو عدة ملفات (Habits.csv مع Checkmarks.csv يعطيان النوع والتكرار والأرقام والتاريخ)
  // يحلّل ملفات Loop ويحسب النتيجة بدون أي كتابة: يستخدمه «الميزان» قبل الحفظ
  parseLoopDB(files, cb) {
    this._loopDupDays = 0;
    files = Array.from(files);
    const read = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res({ name: f.name, text: String(r.result) }); r.onerror = rej; r.readAsText(f); });
    Promise.all(files.map(read)).then(list => {
      try {
        if (list.some(f => /\.db$/i.test(f.name))) throw new Error('ملف .db غير مدعوم — صدّر من تطبيق Loop بصيغة JSON أو CSV');
        let mapped;
        const first = list[0].text.trim();
        if (list.length === 1 && (first.startsWith('{') || first.startsWith('['))) {
          const json = JSON.parse(first);
          // ملف تصدير «عاداتي برو» نفسه: لا يُستورد من هنا (كان يكرّر كل العادات)
          if (this._isOwnExport(json)) { cb(false, 0, 'own'); return; }
          mapped = this._parseLoopJSON(json);
        } else mapped = this._parseLoopCSVs(list.map(f => f.text));
        if (!mapped.length) throw new Error('لا توجد عادات صالحة');
        // لا نضيف عادة اسمها موجود عندك (أو مكرر داخل الملف)
        // Loop files can carry a numeric reading too: the same check runs here so
        // an invalid amount never reaches storage through this path either.
        const loopDropped = ReleaseData.dropBadReadings(mapped);
        const seen = new Set(State.habits.map(h => this._nameKey(h.name)));
        const fresh = mapped.filter(m => { const k = this._nameKey(m.name); if (seen.has(k)) return false; seen.add(k); return true; });
        const skipped = mapped.length - fresh.length;
        if (!fresh.length) { cb(false, 0, 'dup'); return; }
        cb(true, fresh.length, skipped, loopDropped || 0, fresh, list.map(f => f.name), this._loopDupDays || 0);
        return;
      } catch (err) { cb(false, 0, 'bad'); }
    }).catch(() => cb(false, 0));
  },
  // الكتابة بعد موافقة «الميزان»: نفس النسخة الكاملة والمعاملة المستخدمة في استرجاع JSON
  importLoopFresh(fresh, cb) {
    try {
      if (STABILIZE_OPT_IN) {
        const before=ReleaseData.snapshot(), next=structuredClone(before);
        next.core.habits=this.dedupeIds(next.core.habits.concat(fresh.map(m => this.normalizeHabit(m))));
        ReleaseData.apply(before,next);
      } else {
        try { const prev = localStorage.getItem(STORAGE_KEY); if (prev !== null) localStorage.setItem(BACKUP_KEY, prev); } catch (e) {}
        State.habits = this.dedupeIds(State.habits.concat(fresh.map(m => Storage.normalizeHabit(m))));
        Storage.saveNow();
      }
      cb(true, fresh.length);
    } catch (_) { cb(false, 0, 'loop-backup'); }
  },
  importLoopDB(files, cb) {
    this.parseLoopDB(files, (ok, count, skipped, dropped, fresh) => {
      if (!ok) { cb(ok, count, skipped); return; }
      this.importLoopFresh(fresh, (done, n, err) => cb(done, n, err || (skipped || undefined)));
    });
  },
  _nameKey(name) { return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase(); },
  // شكل تصدير التطبيق: كائن فيه habits[] كل عادة لها schedule وcompletions، مع exportedAt أو version
  _isOwnExport(json) {
    return !!json && !Array.isArray(json) && Array.isArray(json.habits) && json.habits.length > 0
      && (json.exportedAt !== undefined || json.version !== undefined)
      && json.habits.every(h => h && typeof h.schedule === 'object' && h.schedule && typeof h.completions === 'object');
  },
  // العادة المستوردة تبدأ من أقدم يوم في سجلها (لا يوجد سجل قبل ولادة العادة)
  _anchorCreatedAt(mapped) {
    mapped.forEach(m => {
      const ks = Object.keys(m.completions).sort();
      if (ks.length) { const t = DateUtils.parse(ks[0]).getTime(); if (t < m.createdAt) m.createdAt = t; }
    });
    return mapped;
  },
  _parseLoopJSON(parsed) {
    const habits = parsed.habits || parsed;
    if (!Array.isArray(habits)) return [];
    const loopIds = {};
    const mapped = habits.filter(h => h && h.name).map(h => ({
      id: generateId(),
      name: String(h.name),
      color: COLORS[Math.floor(Math.random() * COLORS.length)].value,
      createdAt: h.createdAt ? (new Date(h.createdAt).getTime() || Date.now()) : Date.now(),
      hType: 'normal', target: 1, unit: '', stack: '', reminders: [],
      schedule: { type: 'daily', days: [0,1,2,3,4,5,6], frequency: 7 },
      completions: {}, journals: {}, times: {}
    }));
    habits.filter(h => h && h.name).forEach((h, i) => { if (h.id !== undefined) loopIds[String(h.id)] = mapped[i]; });
    if (Array.isArray(parsed.repetitions)) {
      parsed.repetitions.forEach(r => {
        if (!r || !r.timestamp) return;
        const target = loopIds[String(r.habit)];
        if (!target) return;
        const ts = Number(r.timestamp);
        const key = Number.isFinite(ts) && ts > 1e9 ? DateUtils.format(new Date(ts)) : String(r.timestamp).substring(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(key)) target.completions[key] = 'completed';
      });
    }
    // بدء العادة من أقدم يوم مسجّل حتى لا تضيع السلاسل القديمة
    return this._anchorCreatedAt(mapped);
  },
  _splitCsv(l) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) { if (ch === '"') { if (l[i+1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else { if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; }
    }
    out.push(cur); return out;
  },
  // قيمة خلية Loop. نص (YES_MANUAL, YES_AUTO, NO, UNKNOWN, SKIP) أو أرقام قديمة (2 يدوي، 1 تلقائي من التكرار، 0 لا، -1 مجهول، 3 تخطي).
  // المحسوب «تم» هو اليدوي فقط (التلقائي أيام ما سجّلها أحد)، والتخطي يبقى تخطياً. للعادة الرقمية: الرقم نفسه لو أكبر من صفر
  _loopCell(raw, numeric) {
    const t = String(raw == null ? '' : raw).trim().toUpperCase();
    if (numeric) { const n = parseFloat(t.replace(',', '.')); return (isFinite(n) && n > 0) ? n : (t === 'SKIP' || t === '3' ? 'skipped' : null); }
    if (t === 'YES_MANUAL' || t === '2') return 'completed';
    if (t === 'SKIP' || t === 'SKIPPED' || t === '3') return 'skipped';
    return null;
  },
  // Habits.csv: النوع والتكرار والوحدة والهدف واللون. يعيد { الاسم: بيانات } أو null لو الملف مو جدول عادات
  _parseLoopHabitsTable(lines) {
    const head = this._splitCsv(lines[0]).map(h => h.trim());
    const col = n => head.findIndex(h => h.toLowerCase() === n.toLowerCase());
    const iName = col('Name'); if (iName < 0 || (col('FrequencyNumerator') < 0 && col('NumRepetitions') < 0)) return null;
    const iType = col('Type'), iNum = Math.max(col('FrequencyNumerator'), col('NumRepetitions')), iDen = Math.max(col('FrequencyDenominator'), col('Interval'));
    const iColor = col('Color'), iUnit = col('Unit'), iTT = col('Target Type'), iTV = col('Target Value'), iArch = col('Archived?');
    const out = [];
    out.archived = [];
    const archived = out.archived;
    for (let li = 1; li < lines.length; li++) {
      const c = this._splitCsv(lines[li]);
      const name = (c[iName] || '').trim(); if (!name) continue;
      if (iArch >= 0 && /^true$/i.test((c[iArch] || '').trim())) { archived.push(name); continue; } // العادات المؤرشفة ما تُستورد
      const type = iType >= 0 ? (c[iType] || '').trim().toUpperCase() : 'YES_NO';
      const num = parseInt(c[iNum], 10) || 1, den = parseInt(c[iDen], 10) || 1;
      out.push({ name, numeric: type === 'NUMERICAL', unit: iUnit >= 0 ? (c[iUnit] || '').trim() : '',
        target: iTV >= 0 ? parseFloat(c[iTV]) : NaN, atMost: iTT >= 0 && /MOST/i.test(c[iTT] || ''),
        color: iColor >= 0 ? (c[iColor] || '').trim() : '', num, den });
    }
    return out;
  },
  // تكرار Loop (مرات num كل den يوم) إلى جدول التطبيق: يومي، كل N أيام، أو عدد مرات بالأسبوع
  _loopSchedule(num, den) {
    if (num === 1 && den === 1) return { type: 'daily' };
    if (num === 1 && den >= 2 && den <= 60 && den !== 7) return { type: 'interval', interval: den };
    return { type: 'frequency', frequency: Math.max(1, Math.min(7, Math.round(num * 7 / den))) };
  },
  // الشكل الجانبي: Date ثم عمود لكل عادة (Checkmarks.csv). يعيد byName أو null لو الملف بشكل ثاني
  _parseLoopWide(lines, meta) {
    const head = this._splitCsv(lines[0]).map(h => h.trim());
    if (head[0].toLowerCase() !== 'date' || head.length < 2) return null;
    const dateRe = /^\d{4}-\d{1,2}-\d{1,2}$/;
    const byName = {};
    const cols = head.map((h, i) => ({ i, name: h })).filter(c => c.i > 0 && c.name && c.name.toLowerCase() !== 'notes' && c.name.toLowerCase() !== 'value');
    if (head.length === 3 && /^value$/i.test(head[1])) return null; // ملف عادة واحدة (Date,Value,Notes): الاسم غير معروف
    cols.forEach(c => { byName[c.name] = {}; });
    for (let li = 1; li < lines.length; li++) {
      const r = this._splitCsv(lines[li]); const d = (r[0] || '').trim(); if (!dateRe.test(d)) continue;
      const p = d.split('-'); const key = p[0] + '-' + p[1].padStart(2, '0') + '-' + p[2].padStart(2, '0');
      cols.forEach(c => { const v = this._loopCell(r[c.i], !!(meta[c.name] && meta[c.name].numeric)); if (v !== null) { if (Object.prototype.hasOwnProperty.call(byName[c.name], key)) this._loopDupDays = (this._loopDupDays || 0) + 1; byName[c.name][key] = v; } });
    }
    return byName;
  },
  // الأشكال القديمة: التواريخ أعمدة وكل صف عادة، أو صف لكل (تاريخ، عادة)
  _parseLoopLegacy(lines) {
    const dateRe = /^\d{4}-\d{1,2}-\d{1,2}$/;
    const pad = s => { const p = s.split('-'); return p[0] + '-' + p[1].padStart(2,'0') + '-' + p[2].padStart(2,'0'); };
    const byName = {};
    const head = this._splitCsv(lines[0]);
    const dateCols = head.map((h, i) => dateRe.test(h.trim()) ? i : -1).filter(i => i >= 0);
    if (dateCols.length) {
      for (let li = 1; li < lines.length; li++) {
        const cols = this._splitCsv(lines[li]);
        const name = (cols[0] || '').trim(); if (!name) continue;
        byName[name] = byName[name] || {};
        dateCols.forEach(i => { const v = this._loopCell(cols[i], false); if (v !== null) byName[name][pad(head[i].trim())] = v; });
      }
    } else {
      lines.forEach(line => {
        const cols = this._splitCsv(line);
        if (cols.length < 2) return;
        const d = (cols[0] || '').trim();
        if (!dateRe.test(d)) return;
        const name = (cols[1] || '').trim(); if (!name) return;
        byName[name] = byName[name] || {};
        if (Object.prototype.hasOwnProperty.call(byName[name], pad(d))) this._loopDupDays = (this._loopDupDays || 0) + 1;
        byName[name][pad(d)] = 'completed';
      });
    }
    return byName;
  },
  // ملفات CSV من Loop (واحد أو أكثر): جدول العادات يعطي النوع والتكرار، وجدول الأيام يعطي السجل
  _parseLoopCSVs(texts) {
    const metaList = [], parsed = [];
    texts.forEach(t => {
      const lines = t.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim() !== '');
      if (lines.length) parsed.push(lines);
    });
    const archivedNames = new Set();
    parsed.forEach(lines => { const m = this._parseLoopHabitsTable(lines); if (m) { metaList.push(...m); m.archived.forEach(n => archivedNames.add(n)); } });
    const meta = {}; metaList.forEach(m => { meta[m.name] = m; });
    const byName = {};
    parsed.forEach(lines => {
      if (this._parseLoopHabitsTable(lines)) return;
      const w = this._parseLoopWide(lines, meta) || this._parseLoopLegacy(lines);
      Object.keys(w).forEach(n => { byName[n] = Object.assign(byName[n] || {}, w[n]); });
    });
    const names = [...new Set([...metaList.map(m => m.name), ...Object.keys(byName)])].filter(n => !archivedNames.has(n));
    return this._anchorCreatedAt(names.map(name => {
      const m = meta[name];
      const sch = m ? this._loopSchedule(m.num, m.den) : { type: 'daily' };
      const color = (m && /^#[0-9a-fA-F]{6}$/.test(m.color)) ? m.color : COLORS[Math.floor(Math.random() * COLORS.length)].value;
      const base = {
        id: generateId(), name, color, createdAt: Date.now(),
        hType: m && m.numeric ? 'quant' : 'normal',
        target: (m && m.numeric && m.target > 0) ? m.target : 1, unit: m ? m.unit : '', stack: '', reminders: [],
        qMode: m && m.numeric && m.atMost ? 'atMost' : 'atLeast',
        schedule: { type: sch.type, days: [0,1,2,3,4,5,6], frequency: sch.frequency || 7, interval: sch.interval || 2 },
        completions: byName[name] || {}, journals: {}, times: {}
      };
      return base;
    }));
  }
};

/* ============================================================
02 - دوال مساعدة (معرّف، تهريب HTML، لون آمن) والتغذية الراجعة (اهتزاز، صوت، احتفال)
============================================================ */
function generateId() { return 'h_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }
function escapeHtml(str) { const div = document.createElement('div'); div.textContent = str; return div.innerHTML; }
// حماية: اللون يُدخل في سمة style، فنسمح فقط بصيغ ألوان آمنة (مثل var(--blue) أو #hex)
function escapeAttr(s) { return escapeHtml(String(s)).replace(/"/g, '&quot;'); }
function safeColor(c) { return (typeof c === 'string' && /^[#a-zA-Z0-9(),.\s%\-]+$/.test(c)) ? c : 'var(--green)'; }

const Feedback = {
  haptic(pattern, enabled = Settings.data.haptic) {
    if (!enabled) return;
    if (navigator.vibrate) { try { navigator.vibrate(pattern); } catch(e) {} }
  },
  playSound(type) {
    if (!Settings.data.sound) return;
    try {
      const ctx = this._ctx || (this._ctx = new (window.AudioContext || window.webkitAudioContext)());
      if (ctx.state === 'suspended') ctx.resume();
      if (type === 'complete') {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.frequency.setValueAtTime(880, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
        g.gain.setValueAtTime(0.15, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        o.start(); o.stop(ctx.currentTime + 0.15);
      } else if (type === 'undo') {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.frequency.setValueAtTime(440, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.1);
        g.gain.setValueAtTime(0.1, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
        o.start(); o.stop(ctx.currentTime + 0.12);
      } else if (type === 'achievement') {
        [523, 659, 784, 1047].forEach((freq, i) => {
          setTimeout(() => {
            try {
              const osc = ctx.createOscillator(), gain = ctx.createGain();
              osc.connect(gain); gain.connect(ctx.destination);
              osc.frequency.value = freq;
              gain.gain.setValueAtTime(0.2, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
              osc.start(); osc.stop(ctx.currentTime + 0.3);
            } catch(e) {}
          }, i * 100);
        });
      }
    } catch(e) {}
  },
  celebrate(colors = ['#007AFF', '#34C759', '#FF9500', '#FF3B30', '#AF52DE', '#FF2D55']) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
      setTimeout(() => piece.remove(), 4000);
    }
    setTimeout(() => container.remove(), 4500);
  },
  showAchievement() {
    const overlay = document.createElement('div');
    overlay.className = 'celebration-overlay';
    document.body.appendChild(overlay);
    const badge = document.createElement('div');
    badge.className = 'achievement-badge';
    badge.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="currentColor" stroke="none"/></svg>';
    badge.style.position = 'fixed';
    badge.style.top = '50%';
    badge.style.left = '50%';
    badge.style.transform = 'translate(-50%, -50%)';
    badge.style.zIndex = '99999';
    document.body.appendChild(badge);
    this.playSound('achievement');
    this.celebrate();
    setTimeout(() => { badge.remove(); overlay.remove(); }, 2000);
  }
};

/* ============================================================
03 - منطق العادات (المصدر الوحيد للحقيقة)
- dayState: القاعدة الوحيدة لحالة اليوم: done | rest | pending | missed | before
  * before: يوم قبل إنشاء العادة. لا يُحسب ولا يُسجَّل فيه شي (السجلات القديمة تبقى محفوظة وتُتجاهل)
  * rest (تخطي مجاني): يوم راحة محايد. لا يكسر السلسلة ولا يزيد القوة ولا يُحسب منتظراً ولا منجزاً
  * التخطي الزائد عن يومين لكل 7 أيام يُحسب missed
  * pending: اليوم الحالي بلا إنجاز بعد (لا يكسر السلسلة قبل نهاية اليوم)
- isDoneOn = (dayState === 'done'). كل الشاشات تقرأ من هنا
- العادة السلبية: النجاح هو اليوم الذي ضغطت فيه «صمدت» فقط. اليوم بلا تسجيل ليس نجاحاً
- الأسابيع من السبت إلى الجمعة للعادات "X مرات أسبوعياً"
- السلسلة والقوة تُحسبان هنا فقط ثم تُخزَّنان مؤقتاً في _cache
- التسجيلات المتعددة (multi): الحالة تبقى في completions (مكتمل أو لا) وتُحسب منها السلسلة والإحصائيات،
  وlogs[date] قائمة التسجيلات. اليوم مكتمل لما يصل عدد التسجيلات إلى perDay (الافتراضي 1: مرة تكمل اليوم)
  ويُحسب يوماً واحداً مهما زادت التسجيلات. لا يوجد مسار آخر يكتب الحالة لهذه العادات (انظر _syncLogs)
- الكمية: على الأقل (qMode atLeast) تكتمل عند بلوغ الهدف ويمكن تجاوزه. على الأكثر (atMost) تنجح ما دامت القيمة ≤ الحد
============================================================ */
/* حزم جاهزة: كل حزمة تُضاف بخطوة واحدة، والعادات فيها مربوطة بالتكديس (كل عادة بعد اللي قبلها) */
const STARTER_PACKS = [
  { id: 'morning', icon: '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 19h18M5 16a7 7 0 0 1 14 0M12 3v3M4 8l2 2m14-2-2 2"/></svg>', title: 'صباح هادئ', habits: [
    { name: 'كوب ماء', formerName: 'كوب موية', color: COLORS[0].value, tiny: 'رشفة واحدة', reminders: ['07:00'] },
    { name: 'تمدد خفيف', color: COLORS[1].value, tiny: 'تمدد ٣٠ ثانية' },
    { name: 'ترتيب السرير', color: COLORS[2].value, tiny: 'سوِّ غطاء السرير' } ] },
  { id: 'study', icon: '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 6v15M3 5c4-1 7 0 9 2 2-2 5-3 9-2v13c-4-1-7 0-9 2-2-2-5-3-9-2z"/></svg>', title: 'تركيز ودراسة', habits: [
    { name: 'مراجعة', color: COLORS[4].value, hType: 'quant', target: 25, unit: 'دقيقة', timer: true, tiny: 'افتح الكتاب فقط' },
    { name: 'قراءة', color: COLORS[7].value, hType: 'quant', target: 10, unit: 'صفحة', tiny: 'صفحة واحدة' },
    { name: 'الاستعداد للغد', formerName: 'تجهيز بكرة', color: COLORS[6].value, tiny: 'جهّز الحقيبة وراجع المواعيد', reminders: ['21:30'] } ] },
  { id: 'health', icon: '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20 4 12a4.5 4.5 0 0 1 6.4-6.4L12 7l1.6-1.4A4.5 4.5 0 0 1 20 12z"/><path d="M4 12h4l2-3 3 6 2-3h5"/></svg>', title: 'صحة', habits: [
    { name: 'مشي', color: COLORS[1].value, hType: 'quant', target: 20, unit: 'دقيقة', tiny: 'ارتدِ الحذاء واخرج' },
    { name: 'شرب الماء', formerName: 'شرب الموية', color: COLORS[0].value, multi: true, perDay: 6 },
    { name: 'النوم مبكراً', formerName: 'نوم بدري', color: COLORS[4].value, tiny: 'أبعد الهاتف عن السرير', reminders: ['22:30'] } ] }
];

/* قوالب جاهزة في محرر العادة: تملأ النموذج وتترك التعديل للمستخدم. شكل الحقول مثل defaultDraft */
const HABIT_TEMPLATES = [
  { id: 'fajr', icon: '🌅', title: 'صلاة الفجر', fields: { name: 'صلاة الفجر في وقتها', tiny: 'قم وتوضأ فقط' } },
  { id: 'prayers', icon: '🕌', title: 'الصلوات الخمس', fields: { name: 'الصلوات الخمس', itemsText: 'الفجر\nالظهر\nالعصر\nالمغرب\nالعشاء' } },
  { id: 'quran', icon: '📖', title: 'ورد القرآن', fields: { name: 'ورد القرآن', hType: 'quant', target: 1, unit: 'جزء', tiny: 'افتح المصحف واقرأ صفحة' } },
  { id: 'walk', icon: '🚶', title: 'مشي', fields: { name: 'مشي', hType: 'quant', target: 20, unit: 'دقيقة', timer: true, tiny: 'ارتدِ الحذاء واخرج' } },
  { id: 'sleep', icon: '🌙', title: 'النوم مبكراً', fields: { name: 'النوم قبل الساعة 10', reminders: ['21:45'], tiny: 'أبعد الهاتف عن السرير' } },
  { id: 'weekly', icon: '🏆', title: 'تحدي أسبوعي', fields: { name: 'تحدي الأسبوع', scheduleType: 'frequency', frequency: 3 } }
];
/* وحدات جاهزة للعادة الكمية، ومعها أزرار الإضافة السريعة على البطاقة */
const UNIT_PRESETS = ['ثانية', 'دقيقة', 'صفحة', 'جزء', 'كوب', 'كم', 'مرة'];

const Habits = {
  _cache: new WeakMap(),
  _cacheInvalid: true,
  _invalidateCache() {
    StatsPanel.invalidate();
    this._cache = new WeakMap();
    this._cacheInvalid = false;
  },
  _getCached(habit, key, computer) {
    if (this._cacheInvalid) this._invalidateCache();
    let entry = this._cache.get(habit);
    if (!entry) { entry = {}; this._cache.set(habit, entry); }
    if (entry[key] === undefined) entry[key] = computer();
    return entry[key];
  },
  create(data, staged = false) {
    const habit = {
      id: generateId(),
      name: (data.name || '').trim() || 'عادة جديدة',
      color: data.color || COLORS[1].value,
      createdAt: this._startMs(data) || Date.now(),
      hType: HABIT_TYPES.includes(data.hType) ? data.hType : 'normal',
      target: data.target || 1,
      unit: data.unit || '',
      stack: data.stack || '',
      after: data.after || '', tiny: data.tiny || '', identity: data.identity || '',
      reminders: data.reminders || [],
      multi: false, perDay: 1, logs: {},
      qMode: 'atLeast', timer: false, timerStart: null,
      schedule: {
        type: data.scheduleType || 'daily',
        days: data.weeklyDays || [0,1,2,3,4,5,6],
        frequency: data.frequency || 3,
        interval: data.intervalDays || 2,
        anchor: this._startMs(data) ? data.startDate : DateUtils.todayStr(),
        monthDays: data.monthDays || [1]
      },
      completions: {},
      journals: {},
      times: {},
      recordAt: {}
    };
    // نمرّرها على normalizeHabit ليطبّق قواعد الحقول (التسجيلات المتعددة للعادة العادية فقط وغيرها)
    Object.assign(habit, Storage.normalizeHabit({ ...habit, ...this._optionFields(data) }));
    if (habit.ramp && habit.hType === 'quant') this.startRamp(habit,habit.target);
    if (habit.taper !== null) habit.taperStart = DateUtils.todayStr();
    State.habits.push(habit);
    if (!staged) {
      if (TRACKS_OPT_IN) TrustedBadges.noteCreate(habit);
      this._invalidateCache();Storage.save();
    }
    return habit;
  },
  // تاريخ البداية المطلوب بالملي ثانية، أو null لو غير صالح/مستقبلي. التاريخ لا يتجاوز أول يوم مسجّل فيه
  _startMs(data, completions) {
    if (!data.startDate || !/^\d{4}-\d{2}-\d{2}$/.test(data.startDate) || data.startDate > DateUtils.todayStr()) return null;
    const first = Object.keys(completions || {}).sort()[0];
    return DateUtils.parse(first && first < data.startDate ? first : data.startDate).getTime();
  },
  // Record-bearing days, including partial or written-only history.
  recordedDates(h) {
    const fields=['completions','prevPartial','checks','logs','minis','relapses','times','recordAt','journals','skipReasons'];
    const days=fields.flatMap(k=>Object.keys(h[k] || {}));
    if (RESCUE_OPT_IN) days.push(...Object.keys(Rescue.forHabit(h).days || {}),...Rescue.events(h).map(e=>e.day));
    if (FLEX_OPT_IN) days.push(...Object.keys(Flex.row(h).recoveries || {}).filter(d=>Flex.recovery(h,d)));
    return [...new Set(days.filter(d=>QuantitySlice.date(d)))].sort();
  },
  // Save a sparse editor patch. Never normalize an entire existing record on save.
  update(id, data) {
    const h = this.getById(id);
    if (!h || (Object.hasOwn(data, 'hType') && !HABIT_TYPES.includes(data.hType))) return false;
    if (data.hType && data.hType !== h.hType && (QuantitySlice.marker(h) || this.typeChangeRisk(h))) return false;
    const oldType=h.hType, oldTarget=h.target, oldRamp=h.ramp, oldStart=this._createdStr(h), oldTrack=TRACKS_OPT_IN?TrustedBadges.captureOld(h):null;
    const effectiveTarget=oldType==='quant'?this.targetOn(h):oldTarget;
    const history=data.startDate ? this.recordedDates(h) : [];
    if (data.startDate && history[0] && data.startDate>history[0]) return false;
    if (RESCUE_OPT_IN && h.hType==='negative' && Object.hasOwn(data,'taper') && !Rescue.savePlan(h,data.taper)) return false;
    const direct = ['name','color','hType','target','unit','stack','after','tiny','identity','reminders','domain','minutes',
      'multi','perDay','qMode','timer','items','energy','trigger','alternative','ramp','taper',
      'windowFrom','windowTo','windowReminder'];
    for (const k of direct) if (Object.hasOwn(data,k)) h[k] = data[k];
    if (data.taper !== undefined) h.taperStart = data.taper === null ? '' : DateUtils.todayStr();
    const sm=this._startMs(data,h.completions);
    if (sm!==null) {
      h.createdAt=sm;
      // With history keep the original cadence; a clean habit can move both dates.
      if (!history.length && !h.pauses?.length && !h.revivedAt) h.schedule.anchor=this._createdStr(h);
    }
    const scheduleKeys = { scheduleType:'type', weeklyDays:'days', frequency:'frequency', intervalDays:'interval', monthDays:'monthDays' };
    for (const [k,v] of Object.entries(scheduleKeys)) if (Object.hasOwn(data,k)) h.schedule[v] = data[k];
    if (data.timer === false) h.timerStart = null;
    const targetChanged=Object.hasOwn(data,'target') && h.target!==effectiveTarget;
    const rampChanged=h.ramp!==oldRamp;
    if (h.hType==='quant' && oldType!=='quant') {
      h.targetEpochs={};
      h.rampChecked='';
      if (h.ramp) this.startRamp(h,h.target);
    } else if (h.hType==='quant' && (targetChanged || rampChanged)) {
      if (!Object.keys(h.targetEpochs).length) h.targetEpochs[oldStart]=oldTarget;
      this.startRamp(h,targetChanged?h.target:effectiveTarget);
      if (STABILIZE_OPT_IN) StablePolicies.stopRaises(h);
    }
    if (oldType==='quant' && h.hType!=='quant') {
      // Target settings alone aren't recorded days and must not leak into a later type change.
      h.targetEpochs={};
      h.rampChecked='';
      if (STABILIZE_OPT_IN) StablePolicies.stopRaises(h);
    }
    if (oldTrack) TrustedBadges.noteUpdate(h,oldTrack);
    this._invalidateCache(); Storage.save();
    return true;
  },
  typeChangeRisk(h) {
    return Boolean(this.recordedDates(h).length || (RESCUE_OPT_IN && Rescue.history(h)) || h.pauses?.length || h.timerStart);
  },
  // حقول الخيارات التي تمر عبر normalizeHabit (أوّل ما يُحفظ المحرر)
  _optionFields(data) {
    const o = {};
    ['multi', 'perDay', 'qMode', 'timer', 'items', 'energy', 'trigger', 'alternative', 'ramp', 'taper', 'windowFrom', 'windowTo', 'windowReminder', 'domain', 'minutes'].forEach(k => { if (data[k] !== undefined) o[k] = data[k]; });
    if (data.hType) o.hType = data.hType;
    return o;
  },
  // إضافة حزمة: تتخطى العادات الموجودة بنفس الاسم وتربط كل عادة بما قبلها
  addPack(packId, atomic = false) {
    const pack = STARTER_PACKS.find(p => p.id === packId); if (!pack) return 0;
    const before=atomic?[...State.habits]:null,provisional=[];
    let prev = null, added = 0;
    pack.habits.forEach(({formerName, ...d}) => {
      const ex = State.habits.find(h => h.name === d.name || (formerName && h.name === formerName));
      if (ex) { prev = ex; return; }
      prev = this.create({ ...d, after: prev ? prev.id : '' },atomic);
      if (atomic) provisional.push(prev);
      added++;
    });
    if (atomic && added) {
      if (!Storage.saveNow()) {State.habits=before;this._invalidateCache();return -1;}
      if (TRACKS_OPT_IN) for (const habit of provisional) TrustedBadges.noteCreate(habit);
      this._invalidateCache();
    }
    return added;
  },
  // «لا تفوّتها مرتين»: فاتت أمس وما اتسجلت اليوم
  missedYesterday(h) {
    if (h.hType === 'negative') return false;
    const y = DateUtils.addDays(new Date(), -1), now = new Date();
    if (FLEX_OPT_IN) { const risk=Flex.risk(h,now);return !!risk && risk.state==='pending'; }
    return this.countsOn(h, y) && this.dayState(h, DateUtils.format(y)) === 'missed' &&
      this.isScheduled(h, now) && this.dayState(h, DateUtils.todayStr()) === 'pending';
  },
  // السلسلة في خطر: 3 أيام أو أكثر واليوم لسه ما اتسجل
  atRisk(h) {
    if (h.hType === 'negative' || !this.isScheduled(h, new Date())) return false;
    return this.dayState(h, DateUtils.todayStr()) === 'pending' && this.calculateStreak(h).current >= 3;
  },
  atRiskList() { return State.habits.filter(h => this.atRisk(h)); },
  nudgeText(h) {
    if (this.atRisk(h)) return `طول سلسلتك بالأيام: ${this.calculateStreak(h).current}. سجّل اليوم لتواصلها.`;
    if (this.missedYesterday(h)) return 'فاتتك هذه العادة أمس. سجّلها اليوم كي لا تفوتك مرتين.';
    return '';
  },
  delete(id) {
    const previous=State.habits;
    if (TRACKS_OPT_IN) {const h=this.getById(id);if (!h || !TrustedBadges.retire(h)) return false;}
    const removed=this.getById(id);
    const archived=removed ? HabitArchive.add(removed) : false;
    State.habits=previous.filter(h=>h.id!==id);
    this._invalidateCache();
    if (!TRACKS_OPT_IN) {Storage.save();return true;}
    if (Storage.saveNow()) return true;
    State.habits=previous;this._invalidateCache();
    if (archived) {HabitArchive.remove(id);Storage.save();}
    return false;
  },
  // Stage 4: permanent delete. The user asked for this habit's records to be
  // gone, so they go: the habit record and its archive entry. Unlocked
  // achievements and the backup files the user already holds are untouched.
  purge(id) {
    const habit=this.getById(id);
    if (!habit) {
      // Already archived: the record is the archive entry, so a permanent delete
      // removes that and leaves the same marker.
      if (!HabitArchive.has(id)) return false;
      State.archive=State.archive.filter(e=>e.id!==id);
      State.deleted=[...Storage.markers(State.deleted).filter(x=>x.id!==id),{id, at:Date.now(), rev:Storage.nextRev(State.deleted)}].slice(-200);
      if (Storage.saveNow()) {this.purgeJournals(id); return true;}
      return false;
    }
    const previous=State.habits, previousArchive=State.archive, previousDeleted=State.deleted;
    State.habits=previous.filter(h=>h.id!==id);
    HabitArchive.remove(id);
    State.deleted=[...Storage.markers(State.deleted).filter(x=>x.id!==id),{id, at:Date.now(), rev:Storage.nextRev(State.deleted)}].slice(-200);
    this._invalidateCache();
    if (!Storage.saveNow()) {State.habits=previous; State.archive=previousArchive; State.deleted=previousDeleted; this._invalidateCache(); return false;}
    this.purgeJournals(id);
    return true;
  },
  // A permanent delete takes the habit's keyed entries out of the four journals
  // too, so nothing about it is retrievable from this profile. Earned badges stay
  // earned: unlocked achievements are not revoked, and backup files the user
  // already holds are not touched.
  purgeJournals(id) {
    try {
      if (RESCUE_OPT_IN) Rescue.write({id}, row => {for (const k of Object.keys(row)) delete row[k]; return true;});
    } catch (_) {}
    try {
      if (FLEX_OPT_IN) Flex.write(root => {
        if (root.rows) delete root.rows[id];
        if (Array.isArray(root.periods)) root.periods = root.periods.filter(p => {
          if (Array.isArray(p?.habits) && p.habits.includes(id)) p.habits = p.habits.filter(x => x !== id);
          return !(Array.isArray(p?.habits) && !p.habits.length && p.scope !== 'all');
        });
        return true;
      });
    } catch (_) {}
    try {
      if (CONNECT_OPT_IN) Connect.write(root => {
        if (Array.isArray(root.actions)) root.actions = root.actions.filter(a => a?.habit !== id);
        if (Array.isArray(root.raises)) root.raises = root.raises.filter(r => r?.habit !== id);
        return true;
      });
    } catch (_) {}
    try {
      // The retirement snapshot keeps a full copy of the habit, name included;
      // a permanent delete takes it out as well. Earned badges stay earned.
      if (TRACKS_OPT_IN) TrustedBadges.write(root => {
        if (root.life) delete root.life[id];
        if (root.retired) delete root.retired[id];
        return true;
      });
    } catch (_) {}
  },
  getById(id) { return State.habits.find(h => h.id === id); },
  getCompletion(habit, dateStr) {
    const m = QuantitySlice.marker(habit);
    if (m?.erased.includes(dateStr)) return null;
    if (m?.undo[dateStr]) return m.undo[dateStr].value;
    const morning=FLEX_OPT_IN && Flex.recovery(habit,dateStr);
    const v = morning ? morning.amount : m?.late[dateStr]?.status ?? m?.late[dateStr]?.amount ?? habit.completions[dateStr];
    if (RESCUE_OPT_IN && habit.hType==='negative') {
      const outcome=Rescue.outcomesOn(habit,dateStr);
      if (outcome==='slipped' || (outcome && v!=='slipped')) return outcome;
    }
    return v === undefined ? null : v;
  },
  windowSlot(h, instant = new Date()) {
    if (STABILIZE_OPT_IN) return StablePolicies.slot(h,instant);
    const hm = `${String(instant.getHours()).padStart(2,'0')}:${String(instant.getMinutes()).padStart(2,'0')}`;
    const overnight = h.windowFrom > h.windowTo;
    const open = overnight ? hm >= h.windowFrom || hm <= h.windowTo : hm >= h.windowFrom && hm <= h.windowTo;
    const date = overnight && hm <= h.windowTo ? DateUtils.addDays(instant, -1) : instant;
    return { date, key: DateUtils.format(date), open };
  },
  windowLabel(h) { return `${h.windowFrom} – ${h.windowTo}`; },
  canWindowMark(h, d) {
    if (h.hType !== 'window') return true;
    const slot = this.windowSlot(h);
    return slot.open && slot.key === d && this.isScheduled(h, slot.date) && this.existedOn(h, slot.date) && !this.isPausedOn(h, d);
  },
  orderedSavedReminders(h) { return [...(h.reminders || [])].sort(); },
  reminderTimes(h,d=DateUtils.todayStr()) {
    if (CONNECT_OPT_IN) {const override=Connect.reminders(h,d);if (override) return override;}
    if (h.hType !== 'window') return this.orderedSavedReminders(h);
    return h.windowReminder ? [h.windowFrom] : [];
  },
  liteEligible(h) { return (CONNECT_OPT_IN?Connect.tiny(h):h.tiny) && h.hType !== 'negative' && (RESCUE_OPT_IN || h.hType !== 'window') && h.qMode !== 'atMost'; },
  canLogMini(h,d) {
    const day=DateUtils.parse(d);
    return !QuantitySlice.blocksLegacyWrite(h,d) && this.liteEligible(h) && d===DateUtils.todayStr() && !this.isPaused(h) && this.isScheduled(h,day) && (!RESCUE_OPT_IN || (this.existedOn(h,day) && this.canWindowMark(h,d))) && this.getCompletion(h,d)!=='skipped';
  },
  toggleMini(h, d) {
    if (RESCUE_OPT_IN && h.hType==='quant') return false;
    if (!this.canLogMini(h,d)) return false;
    if (h.minis[d]) delete h.minis[d];
    else if (this.getCompletion(h, d) !== 'skipped' && !this.isDoneOn(h, d)) h.minis[d] = Date.now();
    else return false;
    this._invalidateCache(); Storage.save();
    return true;
  },
  taperStatus(h, date = new Date()) {
    if (h.taper === null || !h.taperStart) return null;
    const w = this._weekStart(date), base = this._weekStart(DateUtils.parse(h.taperStart));
    const el = Math.max(0, Math.round((w - base) / (7 * 86400000)));
    const k = DateUtils.format(w), end = DateUtils.format(DateUtils.addDays(w, 7));
    return { allowed: Math.max(0, h.taper - el), slips: Object.entries(h.completions).filter(([d,v]) => d >= k && d < end && v === 'slipped').length };
  },
  setCompletion(habit, dateStr, status) {
    if (QuantitySlice.blocksLegacyWrite(habit,dateStr)) return false;
    if (this.dayState(habit, dateStr) === 'before') return false; // لا تسجيل قبل إنشاء العادة
    if (status === 'completed' && habit.hType === 'window' && !this.canWindowMark(habit, dateStr)) return false;
    if (FLEX_OPT_IN && !Flex.supersedeRecovery(habit,dateStr)) return false;
    if (status !== 'slipped' && habit.relapses) delete habit.relapses[dateStr];
    if (status === 'skipped' && habit.minis) delete habit.minis[dateStr];
    // Stage 4: the reason is stored with the skip, and a day that is no longer
    // skipped never keeps one.
    if (status !== 'skipped' && habit.skipReasons) delete habit.skipReasons[dateStr];
    if (status === null) delete habit.completions[dateStr];
    else habit.completions[dateStr] = status;
    // العادة المتعددة: أي حالة غير «مكتمل» تمسح تسجيلات اليوم. «مكتمل» بلا تسجيلات يعني اليوم كله (يُحسب من perDay)
    if (status !== 'completed' && habit.logs) delete habit.logs[dateStr];
    // إصلاح: تسجيل وقت الإكمال لتفعيل إنجازَي early_bird و night_owl
    if (status === 'completed' && (dateStr === DateUtils.todayStr() || habit.hType === 'window')) {
      habit.times = habit.times || {};
      if (!habit.times[dateStr]) habit.times[dateStr] = Date.now();
    }
    this._recordSource(habit, dateStr);
    this._invalidateCache();
    Storage.save();
    return true;
  },
  setQuantValue(habit, dateStr, value) {
    if ((QuantitySlice.marker(habit)?.active && habit.hType!=='quant') || QuantitySlice.blocksLegacyWrite(habit,dateStr)) return false;
    if (this.dayState(habit, dateStr) === 'before') return false;
    if (FLEX_OPT_IN && !Flex.supersedeRecovery(habit,dateStr)) return false;
    if (habit.prevPartial) delete habit.prevPartial[dateStr]; // أي تعديل يدوي ينسي الجزئي المحفوظ
    const keepZero = habit.qMode === 'atMost' && value === 0; // في «على الأكثر» الصفر تسجيل صحيح (ما تجاوزت)
    if (value < 0 || (value === 0 && !keepZero)) delete habit.completions[dateStr];
    else {
      habit.completions[dateStr] = value;
      if (this.quantDone(habit, value, dateStr) && dateStr === DateUtils.todayStr()) {
        habit.times = habit.times || {};
        if (!habit.times[dateStr]) habit.times[dateStr] = Date.now();
      }
    }
    this._recordSource(habit, dateStr);
    this._invalidateCache();
    Storage.save();
    return true;
  },
  // المسار الوحيد لإكمال/إلغاء إكمال عادة كمية بضغطة واحدة.
  // جزئي ← يكمل للهدف مع تذكّر الجزئي. إلغاء الإكمال ← يرجع للجزئي السابق (لا يمسحه). يعيد: كانت مكتملة؟
  toggleQuantComplete(habit, dateStr) {
    if ((QuantitySlice.marker(habit)?.active && habit.hType!=='quant') || QuantitySlice.blocksLegacyWrite(habit,dateStr)) return false;
    const current = this.getCompletion(habit, dateStr);
    const wasDone = typeof current === 'number' && this.quantDone(habit, current, dateStr);
    if (habit.qMode === 'atMost') {
      // على الأكثر: الإكمال بالضغطة يسجّل صفراً (التزمت بالحد). إلغاؤه يمسح التسجيل
      this.setQuantValue(habit, dateStr, wasDone ? -1 : 0);
      return wasDone;
    }
    const prev = habit.prevPartial && habit.prevPartial[dateStr];
    if (wasDone) {
      const restore = (typeof prev === 'number' && prev > 0 && prev < this.targetOn(habit,dateStr)) ? prev : 0;
      this.setQuantValue(habit, dateStr, restore);
    } else {
      this.setQuantValue(habit, dateStr, this.targetOn(habit,dateStr));
      if (typeof current === 'number' && current > 0) { habit.prevPartial = habit.prevPartial || {}; habit.prevPartial[dateStr] = current; Storage.save(); }
    }
    return wasDone;
  },
  // وحدة المؤقت: ثواني لو وحدة العادة بالثواني، وإلا دقائق (كان يسجّل بالدقائق دائماً فتضيع عادة هدفها ثواني)
  timerInSeconds(habit) { return /ثاني|ثوان|ثوا/.test(habit.unit || ''); },
  // مؤقت عادة كمية (ثواني أو دقائق): بدء/إيقاف. وقت البدء يُحفظ مع العادة فيستمر لو أُغلق التطبيق
  timerToggle(habit) {
    if (!habit.timer) return null;
    const today = DateUtils.todayStr();
    if (habit.timerStart) {
      const sec = this.timerInSeconds(habit);
      const min = Math.round((Date.now() - habit.timerStart) / (sec ? 1000 : 60000));
      habit.timerStart = null;
      Storage.save();
      if (min >= 1) {
        const cur = this.getCompletion(habit, today);
        const wasDone = this.quantDone(habit, cur);
        this.setQuantValue(habit, today, Math.min(99999, (typeof cur === 'number' ? cur : 0) + min));
        if (!wasDone && this.isQuantComplete(habit, today)) setTimeout(() => { Feedback.celebrate(); Feedback.haptic(50); }, 100);
      }
      return { added: min, label: sec ? 'ثانية' : 'دقيقة' };
    }
    habit.timerStart = Date.now();
    Storage.save();
    return { running: true };
  },
  // زيادة قيمة اليوم بمقدار delta (أو ضبطها بـ setTo). يعيد { value, justDone }
  addQuant(habit, dateStr, delta, setTo) {
    const cur = this.getCompletion(habit, dateStr);
    const wasDone = this.quantDone(habit, cur, dateStr);
    const base = typeof cur === 'number' ? cur : 0;
    const next = Math.max(0, Math.min(99999, setTo !== undefined ? setTo : base + delta));
    this.setQuantValue(habit, dateStr, (next === 0 && habit.qMode !== 'atMost') ? -1 : next);
    return { value: next, justDone: !wasDone && this.quantDone(habit, next, dateStr) };
  },
  // قيم القائمة المنسدلة: من 1 إلى ضعف الهدف (بخطوة تكبر مع الهدف الكبير، بحد أقصى ~20 خيار) مع الهدف نفسه دائماً
  quantOptions(habit) {
    const target=CONNECT_OPT_IN?this.targetOn(habit):habit.target;
    const max=Math.max(2,Math.ceil(target*2));
    const step=Math.max(1,Math.ceil(max/20));
    const set=new Set([target]);
    for (let n = step; n <= max; n += step) set.add(n);
    return [...set].sort((a, b) => a - b);
  },
  quickAdds(habit) { const target=CONNECT_OPT_IN?this.targetOn(habit):habit.target;return [...new Set([1,5,Math.max(1,Math.round(target/2))])]; },
  // خطوة العادة الكمية: 1، وللأهداف الكبيرة عُشر الهدف
  quantStep(habit) { const target=CONNECT_OPT_IN?this.targetOn(habit):habit.target;return target>20?Math.max(1,Math.round(target/10)):1; },
  tapQuant(habit, dateStr) {
    const cur = this.getCompletion(habit, dateStr);
    const v = typeof cur === 'number' ? cur : 0;
    const wasDone = this.quantDone(habit, cur, dateStr);
    const next = Math.min(99999, v + this.quantStep(habit));
    this.setQuantValue(habit, dateStr, next);
    if (habit.qMode === 'atMost') {
      if (next > this.targetOn(habit,dateStr)) UI.toast('تجاوزت الحد الأقصى', 'error');
    } else if (!wasDone && next >= this.targetOn(habit,dateStr)) setTimeout(() => { Feedback.celebrate(); Feedback.haptic(50); }, 100);
    return true;
  },
  toggle(habit, dateStr) {
    if (this.isChecklist(habit)) {
      // زر ✓ العام: يكمل كل البنود، أو يمسحها كلها لو اليوم مكتمل
      const r = this.setChecked(habit, dateStr, this.checkedIds(habit, dateStr).length === habit.items.length ? [] : habit.items.map(i => i.id));
      if (r && r.justDone) setTimeout(() => { Feedback.celebrate(); Feedback.haptic(50); }, 100);
      return;
    }
    if (this.isMulti(habit)) {
      const before = this.logCount(habit, dateStr);
      if (!this.addLog(habit, dateStr)) return;
      if (before < habit.perDay && this.logCount(habit, dateStr) >= habit.perDay) setTimeout(() => { Feedback.celebrate(); Feedback.haptic(50); }, 100);
      return;
    }
    if (habit.hType === 'quant') {
      const wasDone = this.toggleQuantComplete(habit, dateStr);
      if (wasDone === false && habit.target > 0 && this.isQuantComplete(habit, dateStr)) {
        setTimeout(() => { Feedback.celebrate(); Feedback.haptic(50); }, 100);
      }
      return;
    }
    if (habit.hType === 'negative') {
      // بلا تسجيل ← صمدت. أي تسجيل موجود ← يلغي (الضغط الثاني يلغي دائماً)
      const cur = this.getCompletion(habit, dateStr);
      const next = (cur === null) ? 'completed' : null;
      this.setCompletion(habit, dateStr, next);
      if (next === 'completed') setTimeout(() => { Feedback.celebrate(); Feedback.haptic(50); }, 100);
      return;
    }
    const current = this.getCompletion(habit, dateStr);
    if (!this.setCompletion(habit, dateStr, current === 'completed' ? null : 'completed')) {
      if (habit.hType === 'window') UI.toast('سجّل داخل وقت النافذة','info');
      return;
    }
    if (current !== 'completed') {
      setTimeout(() => { Feedback.celebrate(); Feedback.haptic(50); }, 100);
    }
  },
  // ---- قائمة بنود (عادة عادية لها items) ----
  isChecklist(habit) { return habit.hType === 'normal' && Array.isArray(habit.items) && habit.items.length > 0; },
  // البنود المؤشّرة في يوم. يوم «مكتمل» بلا قائمة (قديم أو من زر ✓) يُعدّ كل بنوده مؤشّرة
  checkedIds(habit, dateStr) {
    const dayHabit=QuantitySlice.view(habit,dateStr), c = habit.checks?.[dateStr];
    if (FLEX_OPT_IN && Flex.recovery(habit,dateStr)) return dayHabit.items.map(i=>i.id);
    if (Array.isArray(c)) return dayHabit.items.map(i => i.id).filter(id => c.includes(id));
    return !habit.preserveItemHistory && this.getCompletion(habit,dateStr) === 'completed' ? dayHabit.items.map(i => i.id) : [];
  },
  // المسار الوحيد لتغيير البنود المؤشّرة: يكتب checks ثم يوائم الإكمال. يعيد { done, justDone } أو null
  setChecked(habit, dateStr, ids) {
    if (QuantitySlice.blocksLegacyWrite(habit,dateStr)) return null;
    if (!this.isChecklist(habit) || this.dayState(habit, dateStr) === 'before') return null;
    if (FLEX_OPT_IN && !Flex.supersedeRecovery(habit,dateStr)) return null;
    const wasDone = habit.completions[dateStr] === 'completed';
    const valid = habit.items.map(i => i.id).filter(id => ids.includes(id));
    habit.checks = habit.checks || {};
    const orphan = habit.preserveItemHistory && Array.isArray(habit.checks[dateStr])
      ? habit.checks[dateStr].filter(id => !habit.items.some(i => i.id === id)) : [];
    if (valid.length || orphan.length) habit.checks[dateStr] = [...valid, ...orphan];
    else delete habit.checks[dateStr];
    const done = valid.length === habit.items.length;
    if (done) {
      habit.completions[dateStr] = 'completed';
      if (dateStr === DateUtils.todayStr()) { habit.times = habit.times || {}; if (!habit.times[dateStr]) habit.times[dateStr] = Date.now(); }
    } else {
      if (wasDone || (valid.length && habit.completions[dateStr] === 'skipped')) { delete habit.completions[dateStr]; if (habit.times) delete habit.times[dateStr]; }
    }
    this._recordSource(habit, dateStr);
    this._invalidateCache(); Storage.save();
    return { done, justDone: done && !wasDone };
  },
  toggleItem(habit, dateStr, itemId) {
    const cur = this.checkedIds(habit, dateStr);
    return this.setChecked(habit, dateStr, cur.includes(itemId) ? cur.filter(x => x !== itemId) : [...cur, itemId]);
  },
  // ---- التسجيلات المتعددة في اليوم ----
  isMulti(habit) { return habit.multi === true && habit.hType === 'normal'; },
  // عدد تسجيلات اليوم. يوم «مكتمل» بلا قائمة تسجيلات (قديم أو من زر ✓) يُعدّ مكتملاً بكامل perDay
  logCount(habit, dateStr) {
    const l = habit.logs && habit.logs[dateStr];
    if (Array.isArray(l)) return l.length;
    return habit.completions[dateStr] === 'completed' ? (habit.perDay || 1) : 0;
  },
  // أوقات التسجيلات (ms). -1 = بلا وقت (يوم سابق أُضيف يدوياً)
  logEntries(habit, dateStr) {
    const l = habit.logs && habit.logs[dateStr];
    return Array.isArray(l) ? l : [];
  },
  // المسار الوحيد لمواءمة completions مع logs لعادة متعددة
  _syncLogs(habit, dateStr) {
    const l = habit.logs && habit.logs[dateStr];
    const n = Array.isArray(l) ? l.length : 0;
    if (n === 0 && habit.logs) delete habit.logs[dateStr];
    if (n >= (habit.perDay || 1)) {
      habit.completions[dateStr] = 'completed';
      if (dateStr === DateUtils.todayStr()) {
        habit.times = habit.times || {};
        if (!habit.times[dateStr]) habit.times[dateStr] = Date.now();
      }
    } else if (habit.completions[dateStr] === 'completed') {
      delete habit.completions[dateStr];
      if (habit.times) delete habit.times[dateStr];
    }
  },
  // يضيف تسجيلاً لليوم. يعيد false لو غير مسموح
  addLog(habit, dateStr) {
    if (!this.isMulti(habit) || this.dayState(habit, dateStr) === 'before') return false;
    habit.logs = habit.logs || {};
    let arr = habit.logs[dateStr];
    // يوم مكتمل بلا قائمة (قديم أو من ✓): نحوّله إلى تسجيلات بلا وقت قبل الإضافة حتى لا يضيع شي
    if (!Array.isArray(arr)) arr = habit.completions[dateStr] === 'completed' ? new Array(habit.perDay || 1).fill(-1) : [];
    if (arr.length >= 50) { UI.toast('وصلت الحد الأقصى لتسجيلات اليوم', 'error'); return false; }
    if (habit.completions[dateStr] === 'skipped') delete habit.completions[dateStr]; // التسجيل يلغي التخطي
    arr = arr.concat(dateStr === DateUtils.todayStr() ? Date.now() : -1);
    habit.logs[dateStr] = arr;
    this._syncLogs(habit, dateStr);
    this._recordSource(habit, dateStr);
    this._invalidateCache(); Storage.save();
    return true;
  },
  // يحذف آخر تسجيل (أو تسجيلاً بعينه). يعيد false لو لا يوجد
  removeLog(habit, dateStr, index) {
    if (!this.isMulti(habit)) return false;
    habit.logs = habit.logs || {};
    let arr = habit.logs[dateStr];
    if (!Array.isArray(arr)) arr = habit.completions[dateStr] === 'completed' ? new Array(habit.perDay || 1).fill(-1) : [];
    if (!arr.length) return false;
    arr = arr.slice();
    arr.splice(index === undefined ? arr.length - 1 : index, 1);
    habit.logs[dateStr] = arr;
    this._syncLogs(habit, dateStr);
    this._recordSource(habit, dateStr);
    this._invalidateCache(); Storage.save();
    return true;
  },
  // ---- العادة الكمية ----
  // القاعدة الوحيدة لنجاح قيمة كمية: على الأقل ≥ الهدف، على الأكثر ≤ الحد
  startRamp(h, target) {
    const now = new Date();
    h.targetEpochs[DateUtils.format(now)] = target;
    // A partial setup week never raises the goal.
    h.rampChecked = DateUtils.format(this._weekStart(now));
  },
  targetOn(h, d = DateUtils.todayStr()) {
    if (STABILIZE_OPT_IN) {const goal=StablePolicies.rampTarget(h,d);if (goal!==undefined) return goal;}
    if (CONNECT_OPT_IN) {const goal=Connect.target(h,d);if (goal!==undefined) return goal;}
    h = QuantitySlice.view(h,d);
    const dates = Object.keys(h.targetEpochs || {}).sort();
    for (let i = dates.length - 1; i >= 0; i--) if (dates[i] <= d) return h.targetEpochs[dates[i]];
    return dates.length ? h.targetEpochs[dates[0]] : h.target;
  },
  advanceTargets(now = new Date()) {
    if (STABILIZE_OPT_IN) {StablePolicies.evaluateRaises(now);return;}
    const current = this._weekStart(now);
    let changed = false;
    for (const h of State.habits) {
      if (h.hType !== 'quant' || h.qMode === 'atMost' || !h.ramp || !h.rampChecked) continue;
      let next = DateUtils.addDays(DateUtils.parse(h.rampChecked), 7);
      for (let i = 0; next < current && i < 800; next = DateUtils.addDays(next,7), i++) {
        const start = DateUtils.format(next), end = DateUtils.addDays(next,7);
        const keys = Array.from({ length:7 }, (_,j) => DateUtils.addDays(next,j)).filter(d => this.existedOn(h,d) && !this.isPausedOn(h,DateUtils.format(d)) && (h.schedule.type === 'frequency' || this.isScheduled(h,d)));
        const n = keys.filter(d => this.isQuantComplete(h,DateUtils.format(d)) && !this.isLateRecord(h,DateUtils.format(d))).length;
        const required = h.schedule.type === 'frequency' ? h.schedule.frequency : keys.length;
        if (required > 0 && n >= required) {
          const effective = DateUtils.format(end);
          if (h.targetEpochs[effective] === undefined) h.targetEpochs[effective] = Math.min(99999, this.targetOn(h,DateUtils.format(DateUtils.addDays(end,-1))) + h.ramp);
        }
        h.rampChecked = start;
        changed = true;
      }
      const target = this.targetOn(h,DateUtils.format(now));
      if (target !== h.target) { h.target = target; changed = true; }
    }
    if (changed) { this._invalidateCache(); Storage.save(); }
  },
  quantDone(habit, v, dateStr) {
    if (typeof v !== 'number') return false;
    const target = this.targetOn(habit,dateStr);
    const type = QuantitySlice.view(habit,dateStr || DateUtils.todayStr());
    if (QuantitySlice.marker(habit) && type.hType !== 'quant') return false;
    return type.qMode === 'atMost' ? v <= target : v >= target;
  },
  // إصلاح: دالة موحّدة لـ"مكتمل؟" — التخطي يُحتسب مكتملًا في كل المكانات،
  // والكمية تُقاس رقميًا. كانت هناك 6 نسخ متضاربة من هذا الشرط.
  // يوم الراحة مجاني فقط إن كان قبله أقل من يومي راحة في آخر 6 أيام، وإلا يُحتسب ناقصاً
  existedOn(habit, date) { return date >= DateUtils.startOfDay(new Date(habit.createdAt)); },
  // ---- الإيقاف المؤقت: أيام الإيقاف محايدة (مثل يوم الراحة): لا تكسر السلسلة ولا تُحسب ولا تصل تذكيرات ----
  isPausedOn(habit, dateStr) {
    if (FLEX_OPT_IN && Flex.covers(habit,dateStr)) return true;
    if ((habit.pauses || []).some(p => dateStr >= p[0] && (p[1] === null || dateStr <= p[1]))) return true;
    const f = this._frozenSince(habit);
    return f !== '' && dateStr >= f; // نافذة التجميد محايدة من لحظة دخوله
  },
  isManuallyPaused(habit) { return (habit.pauses || []).some(p => p[1] === null); },
  isPaused(habit) { return this.isManuallyPaused(habit) || this.isFrozen(habit) || (FLEX_OPT_IN && Flex.covers(habit,DateUtils.todayStr())); },
  // «التجميد» (حكم المجلس بند 11 وقرارا محمد 10 ديسمبر): عادة عمرها 30+ يوم ومرّ عليها 30 يوماً
  // بلا أي تسجيل (أي إدخال في completions — مكتمل أو تخطٍّ أو زلة أو رقم — يُعتد به مهما كان
  // مصدره) تدخل التجميد: تختفي من القوائم النشطة، أيامها منذ لحظة التجميد محايدة مثل الإيقاف
  // المؤقت، وترجع تلقائياً بأول تسجيل جديد أو بطلب الاسترجاع المحفوظ. فتُحسب
  // بالمنطق نفسه على كل الأجهزة فلا تتعارض مع المزامنة.
  _frozenSince(habit) {
    return this._getCached(habit, 'frzSince', () => {
      const DAY = 86400000;
      const today = DateUtils.startOfDay(new Date());
      const created = DateUtils.startOfDay(new Date(habit.createdAt));
      if (today - created < 30 * DAY) return '';
      let last = created.getTime();
      const dates=Object.keys(habit.completions);
      if (FLEX_OPT_IN) dates.push(...Object.keys(Flex.row(habit).recoveries || {}).filter(d=>Flex.recovery(habit,d)));
      if (FLEX_OPT_IN && Flex.covers(habit,DateUtils.todayStr())) return '';
      if (RESCUE_OPT_IN) dates.push(...Object.keys(habit.minis || {}),...Rescue.events(habit).map(e=>e.day),...Object.keys(Rescue.forHabit(habit).days || {}));
      for (const d of dates) {
        const t = DateUtils.startOfDay(DateUtils.parse(d)).getTime();
        if (t > last) last = t;
      }
      if (habit.revivedAt) { const t = DateUtils.startOfDay(DateUtils.parse(habit.revivedAt)).getTime(); if (t > last) last = t; }
      const since = new Date(last + 30 * DAY);
      return since <= today ? DateUtils.format(since) : '';
    });
  },
  isFrozen(habit) { return this._frozenSince(habit) !== ''; },
  pause(habit) {
    if (this.isPaused(habit)) return;
    habit.pauses = habit.pauses || [];
    habit.pauses.push([DateUtils.todayStr(), null]);
    this._invalidateCache(); Storage.save();
  },
  resume(habit) {
    const open = (habit.pauses || []).find(p => p[1] === null);
    if (!open) return;
    const today = DateUtils.todayStr();
    // لو أُوقفت واستُؤنفت في اليوم نفسه نحذف الفترة، وإلا تنتهي أمس فيعود اليوم عادياً
    if (open[0] >= today) habit.pauses = habit.pauses.filter(p => p !== open);
    else open[1] = DateUtils.format(DateUtils.addDays(new Date(), -1));
    this._invalidateCache(); Storage.save();
  },
  // كم يوم راحة مجاني بقي (القاعدة: يومان في أي 6 أيام قبل اليوم)
  restLeft(habit, dateStr) {
    const d = DateUtils.parse(dateStr);
    let n = 0;
    for (let i = 1; i <= 6; i++) {
      if (this.getCompletion(habit, DateUtils.format(DateUtils.addDays(d, -i))) === 'skipped') n++;
    }
    return Math.max(0, 2 - n);
  },
  anchorOf(habit) { return habit.after ? this.getById(habit.after) : null; },
  dependentsOf(habit) { return State.habits.filter(h => h.after === habit.id); },
  // ترتيب اليوم: كل عادة تابعة تأتي مباشرة بعد مرساتها
  orderStacked(list) {
    const ids = new Set(list.map(h => h.id));
    const out = [], placed = new Set();
    const place = (h) => {
      if (placed.has(h.id)) return;
      placed.add(h.id); out.push(h);
      list.filter(d => d.after === h.id).forEach(place);
    };
    list.filter(h => !h.after || !ids.has(h.after)).forEach(place);
    list.forEach(place); // احتياط لأي دائرة
    return out;
  },
  activeCount() { return State.habits.filter(h => !this.isPaused(h)).length; },
  // تشغيل سلسلة العادات المترابطة المجدولة لليوم من وضع التركيز.
  linkedChain(root) {
    const today = new Date(), out = [], seen = new Set();
    const walk = (h) => { if (seen.has(h.id)) return; seen.add(h.id); out.push(h); this.dependentsOf(h).forEach(walk); };
    walk(root);
    return out.filter(h => this.isScheduled(h, today) && !this.isPaused(h));
  },
  linkedSessions() {
    const today = new Date(), ts = DateUtils.todayStr();
    return State.habits
      .filter(h => !this.anchorOf(h) && this.dependentsOf(h).length && this.isScheduled(h, today) && !this.isPaused(h))
      .map(root => { const steps = this.linkedChain(root); return { root, steps, pending: steps.filter(s => !this.isDoneOn(s, ts)).length }; })
      .filter(r => r.steps.length >= 2 && r.pending > 0);
  },
  // مدة الخطوة: لو العادة بالدقائق فهدفها، وإلا نسخة الدقيقتين
  stepMinutes(h) { return (h.hType === 'quant' && /دقيق/.test(h.unit || '')) ? Math.max(1, Number(h.target) || 2) : 2; },
  _skipIsFree(habit, dateStr) {
    const d = DateUtils.parse(dateStr);
    let n = 0;
    for (let i = 1; i <= 6; i++) {
      if (this.getCompletion(habit, DateUtils.format(DateUtils.addDays(d, -i))) === 'skipped') n++;
    }
    return n < 2;
  },
  // القاعدة الوحيدة لحالة اليوم (انظر أعلى الملف)
  _createdStr(habit) {
    if (habit._cs === undefined || habit._csFor !== habit.createdAt) {
      Object.defineProperty(habit, '_cs', { value: DateUtils.format(new Date(habit.createdAt)), writable: true, enumerable: false, configurable: true });
      Object.defineProperty(habit, '_csFor', { value: habit.createdAt, writable: true, enumerable: false, configurable: true });
    }
    return habit._cs;
  },
  dayState(habit, dateStr, rawFlex=false) {
    habit = QuantitySlice.view(habit,dateStr);
    if (dateStr < this._createdStr(habit)) return 'before'; // YYYY-MM-DD تُقارَن نصّياً
    const s = this.getCompletion(habit, dateStr);
    if (s === 'skipped') return this._skipIsFree(habit, dateStr) ? 'rest' : 'missed';
    const done = habit.hType === 'quant' ? this.quantDone(habit, s, dateStr) : s === 'completed';
    if (done) return 'done';
    if (habit.minis?.[dateStr] || (RESCUE_OPT_IN && Rescue.activeMini(habit,dateStr))) return 'mini';
    if (this.isPausedOn(habit, dateStr)) return 'rest'; // موقوفة مؤقتاً: يوم محايد
    if (FLEX_OPT_IN && !rawFlex && Flex.freezeOn(habit,dateStr)) return 'rest';
    if (FLEX_OPT_IN && habit.schedule.type==='frequency') return 'pending';
    // على الأكثر: قيمة فوق الحد فشل فوري (لا يُنتظر نهاية اليوم)
    if (habit.hType === 'quant' && habit.qMode === 'atMost' && typeof s === 'number') return 'missed';
    if (habit.hType === 'window' && s !== 'slipped') {
      if (STABILIZE_OPT_IN) return Date.now()<StablePolicies.bounds(habit,dateStr)[1]?'pending':'missed';
      const now = new Date(), today = DateUtils.todayStr();
      const slot = this.windowSlot(habit, now);
      if (slot.key === dateStr && slot.open) return 'pending';
      const [hr, min] = habit.windowTo.split(':').map(Number);
      const end = DateUtils.parse(dateStr);
      if (habit.windowFrom > habit.windowTo) end.setDate(end.getDate() + 1);
      end.setHours(hr, min + 1, 0, 0);
      if (now < end) return 'pending';
    } else if (dateStr === DateUtils.todayStr() && s !== 'slipped') return 'pending';
    return 'missed';
  },
  isDoneOn(habit, dateStr) { return this.dayState(habit, dateStr) === 'done'; },
  // ختم مصدر التسجيل (حكم المجلس — التمييز لا المنع): يُستدعى بعد كل كتابة إكمال من الواجهة.
  // يوم مكتمل بلا ختم يُختم الآن؛ يوم لم يعد مكتملاً يفقد ختمه ووقته (إصلاح «مبكر النشاط» عند الإلغاء).
  _recordSource(habit, dateStr) {
    habit.recordAt = habit.recordAt || {};
    if (this.dayState(habit, dateStr) === 'done') {
      if (typeof habit.recordAt[dateStr] !== 'number') habit.recordAt[dateStr] = Date.now();
    } else {
      delete habit.recordAt[dateStr];
      if (habit.times) delete habit.times[dateStr];
    }
    window.phase1Suggestions?.record(habit,dateStr);
  },
  // يوم «مزروع»: خُتم بعد أكثر من 48 ساعة من نهاية يومه. يُستبعد من مقاييس الإنجازات فقط،
  // ويبقى في السلسلة والقوة والإحصائيات المعروضة (التصحيح الصادق يبقى ممكناً). بلا ختم = صادق.
  isLateRecord(habit, dateStr) {
    const r = QuantitySlice.marker(habit)?.late[dateStr]?.recordedAt ?? habit.recordAt?.[dateStr];
    if (typeof r !== 'number') return false;
    return r > DateUtils.parse(dateStr).getTime() + 72 * 3600 * 1000;
  },
  // عائلة «صامد» (حكم المجلس): أيام مقاومة العادات السلبية — عدّاد تراكمي يبقى بعد الزلة، لا سلسلة مهددة بالصفر
  resistedDays(honest) {
    let n = 0;
    State.habits.forEach(h => {
      if (h.hType !== 'negative' && !QuantitySlice.marker(h)?.shared) return;
      Object.keys(h.completions).forEach(d => {
        if (QuantitySlice.view(h,d).hType==='negative' && this.dayState(h, d) === 'done' && !(honest && this.isLateRecord(h, d))) n++;
      });
    });
    return n;
  },
  // عائلة «مثابر»: أيام بلغت فيها عادة كمية هدفها
  quantDoneDays(honest) {
    let n = 0;
    State.habits.forEach(h => {
      if (h.hType !== 'quant' && !QuantitySlice.marker(h)) return;
      QuantitySlice.resultDays(h).forEach(d => {
        const v = this.getCompletion(h,d);
        if (typeof v === 'number' && this.quantDone(h, v, d) && !(honest && this.isLateRecord(h, d))) n++;
      });
    });
    return n;
  },
  // عائلة «منتظم»: نسبة الالتزام في آخر 30 يوماً (أيام مجدولة غير محايدة، بلا المزروع). مقياس الإنجازات فهو صادق دائماً
  adherence30() {
    const today = DateUtils.startOfDay(new Date());
    let sched = 0, done = 0;
    State.habits.forEach(h => {
      for (let i = 0; i < 30; i++) {
        const d = DateUtils.addDays(today, -i);
        if (!this.existedOn(h, d) || !this.isScheduled(h, d)) continue;
        const ds = DateUtils.format(d);
        const st = this.dayState(h, ds);
        if (st === 'rest' || st === 'pending') continue;
        sched++;
        if (st === 'done' && !this.isLateRecord(h, ds)) done++;
      }
    });
    return sched ? Math.round((done / sched) * 100) : 0;
  },
  // «العودة»: إكمال خلال يومين من كسر سلسلة 7+ أيام (يومي/أيام محددة/فترات؛ جدول التكرار الأسبوعي سلسلته أسابيع فلا يدخل)
  comebacks() {
    let n = 0;
    const today = DateUtils.startOfDay(new Date());
    State.habits.forEach(h => {
      if (h.schedule.type === 'frequency') return;
      const created = DateUtils.startOfDay(new Date(h.createdAt));
      let run = 0, armedAt = null, safety = 0;
      for (let cursor = new Date(created); cursor <= today && safety < 5000; cursor = DateUtils.addDays(cursor, 1), safety++) {
        if (!this.isScheduled(h, cursor)) continue;
        const ds = DateUtils.format(cursor);
        let st = this.dayState(h, ds);
        if (st === 'done' && this.isLateRecord(h, ds)) st = 'missed'; // المزروع لا يبني سلسلة ولا عودة
        if (st === 'done') {
          if (armedAt && (cursor - armedAt) <= 2 * 86400000) n++;
          armedAt = null;
          run++;
        } else if (st === 'rest' || st === 'pending') {
          // محايد
        } else {
          if (run >= 7) armedAt = cursor;
          run = 0;
        }
      }
    });
    return n;
  },
  // يوم يدخل في الحساب: مجدول وموجود والعادة ليست في يوم راحة
  countsOn(habit, date) {
    if (STABILIZE_OPT_IN && habit.hType==='window' && this.dayState(habit,DateUtils.format(date))==='pending') return false;
    if (FLEX_OPT_IN && habit.schedule.type==='frequency') {
      const day=DateUtils.format(date), st=this.dayState(habit,day);
      return (st==='done' || st==='mini') && !this.isPausedOn(habit,day);
    }
    return this.isScheduled(habit,date) && this.existedOn(habit,date) && this.dayState(habit,DateUtils.format(date))!=='rest';
  },
  isQuantComplete(habit, dateStr) {
    const v = this.getCompletion(habit, dateStr);
    return this.quantDone(habit, v, dateStr);
  },
  isScheduled(habit, date) {
    const s = habit.schedule;
    if (s.type === 'daily') return true;
    if (s.type === 'weekly') return s.days.includes(date.getDay());
    if (s.type === 'interval') {
      // كل N أيام من يوم البداية (الأيام تُقارن بـ UTC حتى لا يخرّبها تغيير التوقيت الصيفي)
      const a = (s.anchor || this._createdStr(habit)).split('-').map(Number);
      const d0 = Date.UTC(a[0], a[1] - 1, a[2]);
      const d1 = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
      const diff = Math.round((d1 - d0) / 86400000);
      return ((diff % s.interval) + s.interval) % s.interval === 0;
    }
    if (s.type === 'monthdays') {
      const dom = date.getDate();
      const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      return s.monthDays.includes(dom) || (s.monthDays.includes(32) && dom === last);
    }
    if (s.type === 'frequency') {
      if (date > new Date() && !DateUtils.isToday(date)) return false;
      // الأسبوع من السبت إلى الجمعة. بعد بلوغ الهدف تختفي العادة لبقية الأسبوع
      return this._weekDoneBefore(habit, date) < s.frequency;
    }
    return true;
  },
  _weekStart(date) { return DateUtils.addDays(DateUtils.startOfDay(date), -((date.getDay() + 1) % 7)); },
  _weekDoneBefore(habit, date) {
    const ws = this._weekStart(date);
    const d0 = DateUtils.startOfDay(date);
    let real = 0;
    for (let d = new Date(ws); d < d0; d = DateUtils.addDays(d, 1)) {
      if (this.isDoneOn(habit, DateUtils.format(d))) real++;
    }
    return real;
  },
  _computeWeeklyStreak(habit, honest) {
    if (FLEX_OPT_IN) { const {current,best}=honest?Flex.weekly(habit,new Date(),true):this._getCached(habit,`flex-week-${DateUtils.todayStr()}`,()=>Flex.weekly(habit));return {current,best}; }
    const f = habit.schedule.frequency;
    const today = DateUtils.startOfDay(new Date());
    const first = this._weekStart(new Date(habit.createdAt));
    const thisWeek = this._weekStart(today);
    let best = 0, running = 0, safety = 0;
    for (let w = new Date(first); w <= thisWeek && safety < 800; w = DateUtils.addDays(w, 7), safety++) {
      let n = 0, qualified = 0, rest = 0;
      for (let i = 0; i < 7; i++) {
        const d = DateUtils.addDays(w, i);
        if (d > today) break;
        const ds = DateUtils.format(d);
        const st = this.dayState(habit, ds);
        if ((st === 'done' || st === 'mini') && !(honest && this.isLateRecord(habit,ds))) {
          n += RESCUE_OPT_IN && st==='mini' ? 0.5 : 1;qualified++;
        } else if (st==='rest') rest++;
      }
      const createdDay = DateUtils.startOfDay(new Date(habit.createdAt));
      let avail = 0;
      for (let i = 0; i < 7; i++) { const d = DateUtils.addDays(w, i); if (d >= createdDay && d <= today) avail++; }
      avail -= rest; // أيام الراحة المجانية لا تُطلب فيها إنجازات
      if (avail <= 0) continue; // أسبوع كله راحة: محايد
      const need = Math.max(1, Math.min(f, avail));
      const isThis = w.getTime() === thisWeek.getTime();
      if (qualified >= need) { running+=Math.min(1,n/need);if (running>best) best=running; }
      else if (!isThis) running = 0;
    }
    return { current: running, best };
  },
  scheduleLabel(habit) {
    const s = habit.schedule;
    if (s.type === 'daily') return 'كل يوم';
    if (s.type === 'weekly') {
      if (s.days.length === 7) return 'كل يوم';
      if (s.days.length === 0) return 'غير مجدولة';
      return WEEK_ORDER.filter(d => s.days.includes(d)).map(d => WEEKDAY_LABELS[d]).join('، ');
    }
    if (s.type === 'frequency') return `${uiCount(s.frequency,'time')} أسبوعياً`;
    if (s.type === 'interval') return `كل ${uiCount(s.interval,'day',true)}`;
    if (s.type === 'monthdays') {
      const list = s.monthDays.map(d => d === 32 ? 'آخر يوم' : d).join('، ');
      return 'أيام الشهر: ' + list;
    }
    return '';
  },
  typeLabel(habit) {
    if (habit.hType === 'quant') {
      if (habit.timer) return `مؤقت (${STABILIZE_OPT_IN?this.targetOn(habit):habit.target} ${escapeHtml(habit.unit)})`;
      return habit.qMode === 'atMost' ? `كمية (حد أقصى ${habit.target} ${escapeHtml(habit.unit)})` : `كمية (${habit.target} ${escapeHtml(habit.unit)})`;
    }
    if (habit.hType === 'negative') return 'سلبية';
    if (habit.hType === 'window') return 'نافذة زمنية';
    if (this.isMulti(habit)) return habit.perDay > 1 ? `عادية (${uiCount(habit.perDay,'time')} باليوم)` : 'عادية (أكثر من مرة باليوم)';
    return 'عادية';
  },
  calculateStreak(habit, honest) {
    // honest = مقياس الإنجازات (اليوم المزروع ناقص). لا يمر بالكاش حتى لا يلوّث عرض الواجهة
    return honest ? this._computeStreak(habit, true) : this._getCached(habit, 'streak', () => this._computeStreak(habit));
  },
  _computeStreak(habit, honest) {
    if (habit.schedule.type === 'frequency') return this._computeWeeklyStreak(habit, honest);
    const today = DateUtils.startOfDay(new Date());
    const createdDate = DateUtils.startOfDay(new Date(habit.createdAt));
    const startDate = createdDate > today ? today : createdDate;
    let best = 0, running = 0, prevRun = 0, cursor = new Date(startDate), safety = 0;
    while (cursor <= today && safety < 5000) {
      safety++;
      if (this.isScheduled(habit, cursor)) {
        const dateStr = DateUtils.format(cursor);
        let st = this.dayState(habit, dateStr);
        if (honest && st === 'done' && this.isLateRecord(habit, dateStr)) st = 'missed';
        if (st === 'done' || st === 'mini') { running += RESCUE_OPT_IN && st==='mini' ? 0.5 : 1; if (running > best) best = running; }
        else if (st === 'rest' || st === 'pending') { /* محايد: راحة أو اليوم لم ينتهِ */ }
        else { if (running > 0) prevRun = running; running = 0; }
      }
      cursor = DateUtils.addDays(cursor, 1);
    }
    let current = 0; cursor = new Date(today); safety = 0;
    while (safety < 5000) {
      safety++;
      if (cursor < startDate) break;
      if (this.isScheduled(habit, cursor)) {
        const dateStr = DateUtils.format(cursor);
        let st = this.dayState(habit, dateStr);
        if (honest && st === 'done' && this.isLateRecord(habit, dateStr)) st = 'missed';
        if (st === 'done' || st === 'mini') current += RESCUE_OPT_IN && st==='mini' ? 0.5 : 1;
        else if (st === 'rest' || st === 'pending') { /* محايد */ }
        else break;
      }
      cursor = DateUtils.addDays(cursor, -1);
    }
    // previous: طول آخر سلسلة انقطعت (تستعملها الحديقة: الشجرة تذبل ولا ترجع بذرة من يوم فايت)
    return { current, best, previous: current > 0 ? 0 : prevRun };
  },
  calculateStrength(habit, honest) {
    if (FLEX_OPT_IN && habit.schedule.type==='frequency') return (honest?Flex.weekly(habit,new Date(),true):this._getCached(habit,`flex-week-${DateUtils.todayStr()}`,()=>Flex.weekly(habit))).percent ?? 0;
    return honest ? this._computeStrength(habit, true) : this._getCached(habit, 'strength', () => this._computeStrength(habit));
  },
  _computeStrength(habit, honest) {
    // نافذة حقيقية ~90 يوماً: وزن اليوم المجدول n = (1-ALPHA)^n. مع 0.075 يصير الوزن أقل من 0.001 عند اليوم ~90.
    // (القيمة القديمة 0.35 كانت تقطع النافذة عند ~17 يوماً مجدولاً رغم الثابت MAX_DAYS = 90)
    const ALPHA = 0.075, MAX_DAYS = 90;
    const today = DateUtils.startOfDay(new Date());
    let weightedSum = 0, totalWeight = 0, weight = 1;
    let cursor = new Date(today);
    for (let i = 0; i < MAX_DAYS; i++) {
      if (this.isScheduled(habit, cursor)) {
        const dateStr = DateUtils.format(cursor);
        const status = this.getCompletion(habit, dateStr);
        const dayHabit = QuantitySlice.view(habit,dateStr);
        const st = this.dayState(habit, dateStr);
        // يوم الراحة واليوم الحالي غير المنجز: محايدان، لا وزن لهما
        if (st !== 'rest' && !(st==='pending' && (i===0 || STABILIZE_OPT_IN && habit.hType==='window'))) {
          // المصداقية (حكم المجلس): اليوم المزروع (خُتم متأخراً) لا يكسب قوة في مقياس الإنجاز
          const late = honest && this.isLateRecord(habit, dateStr);
          let score = 0, unreadable = false;
          if (st === 'done' && !late) score = 1;
          else if (st === 'mini') score = 0.5;
          else if (!late && dayHabit.hType === 'quant' && dayHabit.qMode !== 'atMost' && typeof status === 'number') {
            // A stored amount that is negative or not a number is not a reading:
            // the day carries no weight at all, the same way an unproven day does,
            // so it can neither score nor drag the weighted sum below zero.
            if (!Number.isFinite(status) || status < 0) unreadable = true;
            else {
              const target = this.targetOn(habit,dateStr);
              score = (Number.isFinite(target) && target > 0) ? Math.max(0, Math.min(1, status / target)) : 0;
            }
          }
          else if (!late && dayHabit.hType === 'normal' && dayHabit.multi && dayHabit.perDay > 1) score = Math.min(1, Habits.logCount(dayHabit, dateStr) / dayHabit.perDay);
          if (!unreadable) {
            weightedSum += weight * score;
            totalWeight += weight;
            weight *= (1 - ALPHA);
            if (weight < 0.001) break;
          }
        }
      }
      cursor = DateUtils.addDays(cursor, -1);
      const created = DateUtils.startOfDay(new Date(habit.createdAt));
      if (cursor < created) break;
    }
    if (totalWeight === 0) return 0;
    const ratio = weightedSum / totalWeight;
    // A strength that is not a finite number is no strength at all: never NaN.
    if (!Number.isFinite(ratio)) return 0;
    return Math.round(Math.pow(Math.max(0, ratio), 0.7) * 100);
  },
  dailyStats() {
    const today = new Date();
    const todayStr = DateUtils.todayStr();
    let scheduled = 0, done = 0, rest = 0;
    State.habits.forEach(h => {
      if (!this.isScheduled(h, today)) return;
      const st = this.dayState(h, todayStr);
      if (st === 'rest') { rest++; return; } // يوم راحة: خارج الحساب
      scheduled++;
      if (st === 'done') done++;
    });
    return { scheduled, done, rest, pending: scheduled - done, percent: scheduled ? Math.round((done / scheduled) * 100) : 0 };
  },
  totalCompletions(honest) {
    let total = 0, skips = 0;
    State.habits.forEach(h => {
      QuantitySlice.resultDays(h).forEach(d => {
        const s = this.getCompletion(h,d);
        // المصداقية (حكم المجلس): إنجازات الإكمال التراكمي تحسب الأيام المجدولة فقط وتستبعد المزروع
        if (honest && s !== 'skipped' && (!this.isScheduled(h, DateUtils.parse(d)) || this.isLateRecord(h, d))) return;
        if (s === 'completed' || (typeof s === 'number' && this.quantDone(h, s, d))) total++;
        if (s === 'skipped') skips++;
      });
    });
    return { total, skips };
  },
  totalJournals() {
    // حكم المجلس: أيام مميزة فيها ملاحظة غير فارغة، لا عدداً خاماً (يومان بدفترين كانا يُحسبان ٢)
    const days = new Set();
    State.habits.forEach(h => {
      if (h.journals) Object.keys(h.journals).forEach(d => { if (typeof h.journals[d] === 'string' && h.journals[d].trim()) days.add(d); });
    });
    return days.size;
  },
  bestStreakAcross(honest) {
    let best = 0, max = 0;
    State.habits.forEach(h => {
      const s = this.calculateStreak(h, honest);
      if (s.best > best) best = s.best;
      if (s.current > max) max = s.current;
    });
    return { best, current: max };
  },
  maxStrength() {
    // حكم المجلس (إصلاح «قوي» — الإصلاح في المقام): الإنجاز يتطلب عادة عمرها 14 يوماً منقضية على الأقل
    // (على المنقضي لا المجدول حتى لا تُستبعد العادة الأسبوعية — شرط QA)، وقوة محسوبة بلا أيام مزروعة
    let max = 0;
    const now = Date.now();
    State.habits.forEach(h => {
      if (now - new Date(h.createdAt).getTime() < 14 * 24 * 3600 * 1000) return;
      const s = this.calculateStrength(h, true);
      if (s > max) max = s;
    });
    return max;
  },
  // يرجع { count, bestRun }: عدد الأيام المثالية وأطول تتابع منها
  perfectDayStats(honest) {
    const dayMap = {};
    State.habits.forEach(h => {
      const created = DateUtils.startOfDay(new Date(h.createdAt));
      const today = new Date();
      let cursor = new Date(created), safety = 0;
      while (cursor <= today && safety < 5000) {
        safety++;
        if (this.countsOn(h, cursor)) {
          const dateStr = DateUtils.format(cursor);
          if (!dayMap[dateStr]) dayMap[dateStr] = { scheduled: 0, done: 0 };
          dayMap[dateStr].scheduled++;
          if (this.isDoneOn(h, dateStr) && !(honest && this.isLateRecord(h, dateStr))) dayMap[dateStr].done++;
        }
        cursor = DateUtils.addDays(cursor, 1);
      }
    });
    // يوم مثالي: كل عاداته المجدولة اتنجزت، وعدد عاداته 3 أو أكثر (عادة واحدة ما تعتبر يوماً مثالياً)
    const perfectDates = Object.keys(dayMap).filter(k => dayMap[k].scheduled >= 3 && dayMap[k].done === dayMap[k].scheduled).sort();
    let run = 0, best = 0, prev = null;
    perfectDates.forEach(k => {
      const d = DateUtils.parse(k);
      run = (prev && DateUtils.format(DateUtils.addDays(prev, 1)) === k) ? run + 1 : 1;
      if (run > best) best = run;
      prev = d;
    });
    return { count: perfectDates.length, bestRun: best };
  },
  // إصلاح: كانت تُعيد 0 دائمًا — الآن تُحسب فعليًا من خريطة الأوقات
  earlyLateCompletes() {
    // حكم المجلس (إصلاح «مبكر النشاط» في مسار القراءة): الاشتقاق من تقاطع الوقت والإكمال الفعلي —
    // سجل الوقت اليتيم (بعد إلغاء الإكمال) واليوم المزروع لا يُحسبان
    let early = 0, late = 0;
    State.habits.forEach(h => {
      if (!h.times) return;
      Object.keys(h.times).forEach(d => {
        if (this.dayState(h, d) !== 'done' || this.isLateRecord(h, d)) return;
        const hour = new Date(h.times[d]).getHours();
        if (hour < 9) early++;
        else if (hour >= 22) late++;
      });
    });
    return { early, late };
  },
  isCompletedToday(habit) {
    return this.isDoneOn(habit, DateUtils.todayStr());
  },
  getDisplayList() {
    let list = [...State.habits].filter(h => !this.isFrozen(h)); // المجمدة لها قسمها أسفل القائمة
    const today = new Date();
    const todayStr = DateUtils.todayStr();
    if (State.activeFilter !== 'all') {
      list = list.filter(h => {
        const strength = this.calculateStrength(h);
        const scheduled = this.isScheduled(h, today);
        const isDone = this.isDoneOn(h, todayStr);
        switch (State.activeFilter) {
          case 'today': return scheduled;
          case 'pending': return scheduled && !isDone && this.dayState(h, todayStr) !== 'rest';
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

/* ============================================================
04 - التذكيرات المحلية (تعمل والتطبيق مفتوح). التذكيرات الخلفية الحقيقية في push.js
============================================================ */
const Notifications = {
  _timers: [],_riskTimers: [],_riskStamp: '',
  async requestPermission() {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    try {
      const result = await Notification.requestPermission();
      return result === 'granted';
    } catch(e) { return false; }
  },
  scheduleAll() {
    this.cancelReminders();this.syncRisk();
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const date = DateUtils.addDays(today, i);
      State.habits.forEach(h => {
        const reminders = Habits.reminderTimes(h,DateUtils.format(date));
        if (!reminders.length) return;
        if (Habits.isPausedOn(h, DateUtils.format(date))) return;
        // إصلاح: عادات "X/أسبوع" كانت تُستبعد من التذكيرات المستقبلية
        const scheduled = h.schedule.type === 'frequency' ? true : Habits.isScheduled(h, date);
        if (!scheduled) return;
        reminders.forEach(rem => {
          const parts = String(rem).split(':').map(Number);
          // حماية من توقيت غير صالح (NaN) كان يطلق إشعارًا فوريًا
          if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return;
          const fireTime = new Date(date);
          fireTime.setHours(parts[0], parts[1], 0, 0);
          if (fireTime > new Date()) {
            const delay = fireTime.getTime() - Date.now();
            const habitId = h.id;
            const timer = setTimeout(() => {
              // التحقق أن العادة ما زالت موجودة ومجدولة وقت الإطلاق
              if (State.currentView==='garden' && !Storage.representsSavedCore()) return;
              const habit = Habits.getById(habitId);
              if (!habit) return;
              const st = Habits.dayState(habit, DateUtils.todayStr());
              if ((st === 'done' && habit.hType !== 'negative') || st === 'rest' || (FLEX_OPT_IN && Habits.isPausedOn(habit,DateUtils.todayStr()))) return;
              if (habit.schedule.type === 'frequency' || Habits.isScheduled(habit, new Date())) {
                this.show('عاداتي برو 🔔', `حان وقت: ${habit.name}`);
              }
            }, delay);
            this._timers.push(timer);
          }
        });
      });
    }
  },
  syncRisk() {
    try {
      const granted='Notification' in window && Notification.permission==='granted';
      const today=DateUtils.todayStr();
      const enabled=granted && Storage.representsSavedCore() && Settings.latest().data.riskAlert;
      const stamp=today+'|'+Number(enabled);
      if (stamp===this._riskStamp) return;
      this.cancelRisk();this._riskStamp=stamp;
      if(!enabled)return;
      for(let i=0;i<7;i++) {
        const at=DateUtils.addDays(new Date(),i);at.setHours(20,30,0,0);
        const forDay=DateUtils.format(at),delay=at.getTime()-Date.now();
        if(delay>0)this._riskTimers.push(setTimeout(()=>{
          try {
            if (Notification.permission!=='granted' || forDay!==DateUtils.todayStr() || !Storage.representsSavedCore()) return;
            const live=Settings.latest().data;
            if(!live.riskAlert)return;
            const list=Habits.atRiskList();
            if(list.length)this.show('عاداتي برو 🔥',`سلسلتك معرّضة للانقطاع: ${list.slice(0,3).map(x=>x.name).join('، ')}`,live.haptic);
          } catch(_) {}
        },delay));
      }
    } catch(_) {this.cancelRisk();}
  },
  cancelRisk() {this._riskTimers.forEach(t=>clearTimeout(t));this._riskTimers=[];this._riskStamp='';},
  cancelAll() {this.cancelReminders();this.cancelRisk();},
  cancelReminders() {
    this._timers.forEach(t => clearTimeout(t));
    this._timers = [];
  },
  show(title, body, haptic = Settings.data.haptic) {
    try {
      new Notification(title, { body });
      Feedback.haptic([30, 50, 30],haptic);
    } catch(e) {}
  }
};

/* ============================================================
05 - التحليلات، الحديقة، الإنجازات، مشاركة الصورة
============================================================ */
// retired: إنجاز متقاعد (يكافئ سلوكاً ضعيفاً أو مكرر). ما يُفتح من جديد ويظل ظاهراً لمن فتحه
// إنجازات مقياسية (حكم المجلس): metric = حقل في سياق الإنجازات و goal = الهدف، و check يُشتق منهما — مصدر واحد
const metricAch = (id, icon, title, desc, metric, goal, level) => ({ id, icon, title, desc, metric, goal, level, check: (s, ctx) => ctx[metric] >= goal });

const ACHIEVEMENTS = [
  metricAch('first_habit', '🌱', 'البداية', 'أضف عادتك الأولى', 'habitsCount', 1),
  metricAch('five_habits', '📚', 'مكتبة', '5 عادات بدأت تسجل فيها', 'habitsStarted', 5),
  metricAch('streak_7', '🔥', 'أسبوع كامل', 'سلسلة 7 أيام', 'maxStreak', 7, 'bronze'),
  metricAch('streak_14', '🔥', 'أسبوعان', 'سلسلة 14 يوم', 'maxStreak', 14, 'bronze'),
  metricAch('streak_21', '🔥', 'ثلاثة أسابيع', 'سلسلة 21 يوم', 'maxStreak', 21, 'bronze'),
  metricAch('streak_30', '🏆', 'بطل', 'سلسلة 30 يوم', 'maxStreak', 30, 'silver'),
  metricAch('streak_45', '⚡', 'عزيمة', 'سلسلة 45 يوم', 'maxStreak', 45, 'silver'),
  metricAch('streak_60', '🏆', 'شهران', 'سلسلة 60 يوم', 'maxStreak', 60, 'silver'),
  metricAch('streak_75', '☄️', 'ثبات', 'سلسلة 75 يوم', 'maxStreak', 75, 'silver'),
  metricAch('streak_100', '💎', 'أسطورة', 'سلسلة 100 يوم', 'maxStreak', 100, 'gold'),
  metricAch('streak_365', '⭐', 'سنة كاملة', 'سلسلة 365 يوم', 'maxStreak', 365, 'gold'),
  metricAch('total_100', '💯', 'مئة', '100 إكمال', 'totalCompletions', 100, 'bronze'),
  metricAch('total_250', '🎯', 'مئتان وخمسون', '250 إكمال', 'totalCompletions', 250, 'bronze'),
  metricAch('total_500', '🎖️', 'محترف', '500 إكمال', 'totalCompletions', 500, 'bronze'),
  metricAch('total_1000', '👑', 'الملك', '1000 إكمال', 'totalCompletions', 1000, 'silver'),
  metricAch('total_2000', '🏅', 'ألفان', '2000 إكمال', 'totalCompletions', 2000, 'gold'),
  metricAch('perfect_day', '✨', 'يوم مثالي', 'أكمل كل عادات اليوم (3 عادات أو أكثر)', 'perfectDays', 1),
  // حكم المجلس: الأسبوع الذهبي بالإجمالي (نموذج Duolingo) لا بالتتابع — يوم الراحة المحايد لا يكسره
  metricAch('perfect_week', '🌟', 'أسبوع ذهبي', '7 أيام مثالية مجموعها', 'perfectDays', 7),
  metricAch('strong_habit', '💪', 'قوي', 'عادة عمرها 14+ يوم بقوة 90%+', 'maxStrength', 90),
  // عائلات الأنواع (حكم المجلس — إجابة 6: قواعد مختلفة لكل نوع عادة) + إنجاز التعافي
  metricAch('resist_7', '🛡️', 'صامد', 'قاوم عادة سلبية 7 مرات', 'resistedTotal', 7),
  metricAch('resist_30', '🪨', 'صخرة', 'قاوم عادة سلبية 30 مرة', 'resistedTotal', 30),
  metricAch('quant_30', '📈', 'مثابر', 'أكمل عادة كمية 30 مرة', 'quantTotal', 30),
  metricAch('regular80', '🗓️', 'منتظم', 'التزام 80% أو أكثر في آخر 30 يوم', 'adherence30', 80),
  metricAch('comeback', '🔄', 'العودة', 'أكملت خلال يومين من كسر سلسلة 7+ أيام', 'comebacks', 1),
  { id: 'skip_master', retired: true, icon: '⏭️', title: 'متوازن', desc: 'استخدم تخطي اليوم 5 مرات', check: (s, ctx) => ctx.totalSkips >= 5 },
  metricAch('journal_keeper', '📝', 'كاتب', 'ملاحظات في 10 أيام مختلفة', 'totalJournals', 10),
  metricAch('early_bird', '🌅', 'مبكر النشاط', 'أكمل قبل 9 صباحاً', 'earlyCompletes', 1),
  { id: 'night_owl', retired: true, icon: '🦉', title: 'سهار', desc: 'أكمل بعد 10 مساءً', check: (s, ctx) => ctx.lateCompletes >= 1 },
  { id: 'variety', retired: true, icon: '🎨', title: 'منوّع', desc: '3 ألوان مختلفة', check: (s) => new Set(s.habits.map(h => h.color)).size >= 3 },
  { id: 'consistent', retired: true, icon: '📅', title: 'منتظم', desc: '10 أيام متتالية بأي عادة', check: (s, ctx) => ctx.maxStreak >= 10 }
];

// Phase 5: project the active, dated records. A receipt prevents repeat notifications;
// it does not qualify a badge. Only the old IDs are grandfathered independently.
const AchievementTracks = {
  commitment:'التأسيس والالتزام', recovery:'التعافي والمرونة', mastery:'القوة والإقلاع', volume:'الإنجازات الكاملة'
};
const LegacyTrackMap = {
  first_habit:['commitment','start'], five_habits:['commitment'],
  streak_7:['commitment','streak',7], streak_14:['commitment','streak',7],
  streak_21:['commitment','streak',21], streak_30:['commitment','streak',21],
  streak_45:['commitment','streak',45], streak_60:['commitment','streak',45], streak_75:['commitment','streak',45],
  streak_100:['commitment','streak',90], streak_365:['commitment','streak',90],
  total_100:['volume','volume',100], total_250:['volume','volume',100], total_500:['volume','volume',500],
  total_1000:['volume','volume',1000], total_2000:['volume','volume',2000],
  perfect_day:['mastery'],perfect_week:['mastery'],strong_habit:['mastery'],resist_7:['mastery'],resist_30:['mastery'],quant_30:['volume'],
  regular80:['commitment'],comeback:['recovery'],journal_keeper:['recovery'],early_bird:['mastery'],
  skip_master:['recovery'],night_owl:['mastery'],variety:['commitment'],consistent:['commitment','streak',7]
};
const EarnedBadges = [
  ['start','commitment','البداية','سجّل أول إكمال كامل أو مصغّر لعادة مجدولة.',[1],'أيام'],
  ['streak','commitment','سلسلة الالتزام','أكمل أياماً مجدولة متتالية في عادة واحدة. المصغّرة تحفظ السلسلة، والراحة والتجميد لا يزيدانها ولا يقطعانها.',[7,21,45,90],'أيام'],
  ['noTwo','recovery','لا يومين','مرّ بـ30 يوماً مجدولاً في عادة واحدة بلا فوات يومين مجدولين متتاليين. الراحة والتجميد لا يدخلان في العد.',[30],'أيام'],
  ['mini','recovery','بطل الدقيقتين','أكمل نسخة الدقيقتين في 5 تواريخ مختلفة. يُحسب التاريخ مرة واحدة.',[5],'أيام'],
  ['fast','recovery','عودة أسرع','ارجع بإكمال كامل أو مصغّر خلال 24 ساعة من بداية الانقطاع، 3 مرّات.',[3],'مرات'],
  ['honest','recovery','صادق مع نفسه','سجّل سبباً في 3 أحداث زلّة مسجّلة. السبب الفارغ لا يُحسب.',[3],'أسباب'],
  ['wave','mastery','تجاوز الموجة','سجّل 5 مقاومات ناجحة من زر موجة الرغبة.',[5],'مقاومات'],
  ['engineer','mastery','مهندس العادات','أكمل العادتين المرتبطتين إكمالاً كاملاً معاً في 7 أيام مجدولة متتالية بعد الربط.',[7],'أيام'],
  ['observer','mastery','مراقب الذات','جاوب على أسئلة 4 مراجعات جمعة كاملة. كل مراجعة تحسب مرة واحدة.',[4],'مراجعات'],
  ['mood','mastery','صائد الارتباط','سجّل مزاجك في 14 تاريخاً مختلفاً. هذا عدّ لأيام التسجيل، وليس دليلاً على سبب أو تأثير.',[14],'أيام'],
  ['volume','volume','رصيد الإكمال','سجّل إكمالات كاملة في أيام مجدولة. يبدأ حساب العادة بعد إكمالها في يومين مختلفين، وتدخل عندها أيامها الكاملة السابقة.',[100,500,1000,2000],'إكمالات']
];
const TrustedBadges = {
  key:`${DATA_PREFIX}.achievementEvents`,
  hour:3600000,
  read() {
    try {
      const raw=localStorage.getItem(this.key);
      if (this.raw===raw) return this.model;
      const parsed=JSON.parse(raw || '{}');
      this.raw=raw;this.model=parsed && typeof parsed==='object' && !Array.isArray(parsed)?parsed:null;
      return this.model;
    } catch (_) {return null;}
  },
  write(fn) {
    if (!TRACKS_OPT_IN || Storage._locked) return false;
    try {
      const prior=this.read(); if (!prior) return false;
      const data=structuredClone(prior); if (!fn(data)) return false;
      const raw=JSON.stringify(data);localStorage.setItem(this.key,raw);this.model=data;this.raw=raw;return true;
    } catch (_) {return false;}
  },
  date(d) {return typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && DateUtils.format(DateUtils.parse(d))===d;},
  milliseconds(t) {return Number.isFinite(t) && t>0 && t<=8640000000000000;},
  life(h,model=this.read()) {return model?.life && Object.hasOwn(model.life,h.id)?model.life[h.id] || {}:{};},
  noteCreate(h,now=Date.now()) {
    return this.write(m=>{(m.life ||= {})[h.id]={born:now,schedules:[{from:DateUtils.format(new Date(now)),value:structuredClone(h.schedule)}],links:[{at:now,to:h.after || ''}],...(h.hType==='quant'?{goals:[{at:now,mode:h.qMode,target:h.target}]}:{})};return true;});
  },
  captureOld(h) {return {after:h.after || '',schedule:structuredClone(h.schedule),type:h.hType,mode:h.qMode,target:h.target};},
  noteUpdate(h,old,now=Date.now()) {
    const changedSchedule=JSON.stringify(old.schedule)!==JSON.stringify(h.schedule);
    const changedLink=(h.after || '')!==old.after;
    const changedGoal=h.hType==='quant' && (h.target!==old.target || h.qMode!==old.mode || h.hType!==old.type);
    if (!changedSchedule && !changedLink && !changedGoal) return false;
    const day=DateUtils.format(new Date(now));
    return this.write(m=>{
      const life=(m.life ||= {})[h.id] ||= {};
      if (changedSchedule) {
        const list=life.schedules ||= [{from:Habits._createdStr(h),value:old.schedule}];
        list.push({from:day,value:structuredClone(h.schedule)});
      }
      if (changedLink) (life.links ||= []).push({at:now,to:h.after || ''});
      if (changedGoal) {
        const g=life.goals ||= old.type==='quant'?[{at:Math.min(now,h.createdAt),mode:old.mode,target:old.target}]:[];
        g.push({at:now,mode:h.qMode,target:h.target});
      }
      return true;
    });
  },
  observeLinks(now=Date.now()) {
    const m=this.read();if (!m) return false;
    const unknown=State.habits.filter(h=>h.after && !this.life(h,m).links?.length);
    if (!unknown.length) return false;
    return this.write(root=>{for (const h of unknown) {const r=(root.life ||= {})[h.id] ||= {};r.links=[{at:now,to:h.after}];}return true;});
  },
  retire(h,now=Date.now()) {
    return this.write(m=>{(m.retired ||= {})[h.id]={at:now,habit:structuredClone(h)};return true;});
  },
  // The active record wins if the removal was undone. Originals and the retirement
  // snapshot are preserved; no events can accrue to the snapshot after its cutoff.
  subjects(now,model) {
    const byId=new Map(State.habits.map(h=>[h.id,{h,until:now,deleted:false}]));
    for (const [id,r] of Object.entries(model?.retired || {})) {
      if (!byId.has(id) && r?.habit?.id===id && r.habit.schedule && this.milliseconds(r.at) && r.at<=now) byId.set(id,{h:r.habit,until:r.at,deleted:true});
    }
    return byId;
  },
  scheduled(h,d,date,life) {
    const shadow=(Array.isArray(life.schedules)?life.schedules:[]).findLast(e=>this.date(e?.from) && e.from<=d && e.value)?.value;
    const s=shadow || h.schedule;
    if (s.type==='frequency') return 'frequency';
    return Habits.isScheduled(shadow?{id:h.id,createdAt:h.createdAt,schedule:s}:h,date)?'dated':'';
  },
  quantityFull(h,d,stamp,life) {
    const amount=Habits.getCompletion(h,d);
    if (!Number.isFinite(amount)) return false;
    const slot=stamp ?? +DateUtils.parse(d);
    const old=(Array.isArray(life.goals)?life.goals:[]).findLast(x=>this.milliseconds(x?.at) && x.at<=slot && Number.isFinite(x.target));
    const override=(STABILIZE_OPT_IN?StablePolicies.rampTarget(h,d):undefined) ?? Connect.target(h,d);
    const target=override ?? (Object.keys(h.targetEpochs || {}).length?Habits.targetOn(h,d):old?.target ?? h.target);
    return (old?.mode ?? h.qMode)==='atMost'?amount<=target:amount>=target;
  },
  end(h,d) {
    if (h.hType!=='window') return +DateUtils.parse(Flex.shift(d,1));
    if (STABILIZE_OPT_IN) return StablePolicies.bounds(h,d)[1];
    const hours=h.windowTo.split(':').map(Number), end=DateUtils.parse(d);
    if (h.windowFrom>h.windowTo) end.setDate(end.getDate()+1);
    end.setHours(hours[0],hours[1]+1,0,0);
    return +end;
  },
  moment(t,d,born,until,deadline) {
    return this.milliseconds(t) && t>=born && t>=+DateUtils.parse(d) && t<=until && t<=deadline;
  },
  project(row,model) {
    const {h,until,deleted}=row, life=this.life(h,model);
    const born=this.milliseconds(life.born)?Math.max(h.createdAt,life.born):h.createdAt;
    const activeDays=new Map(), urgeDays=new Map(), waves=new Set(), reasons=new Set();
    if (!this.milliseconds(born) || born>until) return {activeDays,waves,reasons,volume:0,eligible:false,streak:0,noTwo:0,fast:0};
    for (const e of Rescue.events(h)) {
      if (!e?.id || e.cancelled || e.canceled || e.undone || !this.date(e.day) || !this.moment(e.at,e.day,born,until,+DateUtils.parse(Flex.shift(e.day,1))-1)) continue;
      const day=urgeDays.get(e.day) || [];day.push(e);urgeDays.set(e.day,day);
    }
    let full=0,fast=0,streak=0,noTwo=0,run=0,safe=0,miss=false,breakAt=null;
    const endDay=DateUtils.format(new Date(until)),day0=DateUtils.format(new Date(born));
    for (let d=day0,i=0;d<=endDay && i<20000;d=Flex.shift(d,1),i++) {
      const date=DateUtils.parse(d),when=this.scheduled(h,d,date,life);
      if (!when || Flex.covers(h,d) || h.pauses?.some(([a,b])=>d>=a && (!b || d<=b)) || Flex.freezeOn(h,d) || (Habits.getCompletion(h,d)==='skipped' && Habits._skipIsFree(h,d))) continue;
      const events=h.hType==='negative'?urgeDays.get(d) || []:[];
      const seen=new Set();
      for (const e of events) {
        const id=String(e.id);if (seen.has(id)) continue;seen.add(id);
        if (e.result==='resisted') waves.add(id);
        if (e.result==='slipped' && typeof e.reason==='string' && e.reason.trim()) reasons.add(id);
      }
      if (h.hType==='negative' && h.completions[d]==='slipped' && !events.some(e=>e.result==='slipped')) {
        const r=h.relapses?.[d];
        if (typeof r?.reason==='string' && r.reason.trim() && (!r.at || this.moment(r.at,d,born,until,+DateUtils.parse(Flex.shift(d,3))))) reasons.add(`daily:${d}`);
      }
      const end=this.end(h,d), late=+DateUtils.parse(Flex.shift(d,3));
      const recovery=Flex.recovery(h,d), outcome=Habits.dayState(h,d,true);
      const validResists=events.filter(e=>e.result==='resisted'), hasSlip=events.some(e=>e.result==='slipped') || h.completions[d]==='slipped';
      const rawStamp=QuantitySlice.marker(h)?.late[d]?.recordedAt ?? recovery?.at ?? h.recordAt?.[d] ?? h.times?.[d];
      const singleStamp=(rawStamp==null && !recovery) || this.moment(rawStamp,d,born,until,late);
      const allStamps=[h.recordAt?.[d],h.times?.[d]].filter(t=>t!=null);
      const validStamps=allStamps.every(t=>this.moment(t,d,born,until,late));
      const multiOK=!Habits.isMulti(h) || !h.logs?.[d] || h.logs[d].filter(t=>t===-1 || this.moment(t,d,born,until,late)).length>=h.perDay;
      const native=h.completions[d];
      const hasFull=h.hType==='negative' ? !hasSlip && (validResists.length>0 || (native==='completed' && singleStamp && validStamps))
        : (h.hType==='quant'?this.quantityFull(h,d,rawStamp,life):outcome==='done') && singleStamp && validStamps && multiOK;
      const miniStamp=h.hType==='quant'?(Rescue.quantity(h,d).at ?? null):h.minis?.[d];
      const marked=h.hType==='quant' ? Rescue.activeMini(h,d) && Habits.getCompletion(h,d)!=='skipped' : outcome==='mini';
      const hasMini=!hasFull && marked && (miniStamp==null?h.hType==='quant' && !deleted && d>day0:this.moment(miniStamp,d,born,until,late));
      const at=hasFull ? (h.hType==='negative' && validResists.length ? Math.min(...validResists.map(e=>e.at)) : rawStamp ?? null) : (hasMini?miniStamp:null);
      const ended=end<=until;
      if (!hasFull && !hasMini && !ended && !hasSlip) continue;
      activeDays.set(d,{kind:hasFull?'full':hasMini?'mini':'miss',at,when});
      if (hasFull) full++;
      if (when==='frequency') continue; // weekly goals have no daily misses or day streaks
      if (hasFull || hasMini) {
        if (breakAt!==null && this.milliseconds(at) && at>=breakAt && at-breakAt<=24*this.hour) fast++;
        breakAt=null;miss=false;run++;safe++;
        streak=Math.max(streak,run);noTwo=Math.max(noTwo,safe);
      } else {
        if (breakAt===null) {
          const explicit=events.find(e=>e.result==='slipped');
          breakAt=explicit?.at ?? end;
        }
        run=0;safe=miss?1:safe+1;miss=true;
        if (safe>1) noTwo=Math.max(noTwo,safe);
      }
    }
    return {activeDays,waves,reasons,volume:full>=2?full:0,eligible:!deleted || full>=2,streak,noTwo,fast};
  },
  stacks(subjects,projection,model,now) {
    let best=0;
    for (const [id,{h}] of subjects) {
      const child=projection.get(id),links=this.life(h,model).links;
      if (!child?.eligible || !Array.isArray(links)) continue;
      const history=links.filter(e=>this.milliseconds(e?.at) && e.at<=now && typeof e.to==='string').sort((a,b)=>a.at-b.at);
      for (let j=0;j<history.length;j++) {
        const {at,to}=history[j], anchor=projection.get(to);
        if (to===id || !anchor?.eligible) continue;
        const from=DateUtils.format(new Date(at)), end=history[j+1]?.at;
        const until=end?DateUtils.format(new Date(end)):null;
        let run=0;
        for (const [d,c] of child.activeDays) {
          if (d<from || until && d>until) continue;
          const a=anchor.activeDays.get(d);
          if (!a || a.when!=='dated' || c.when!=='dated') continue;
          if (d===from && (!a.at || a.at<at || !c.at || c.at<at)) continue;
          if (until && d===until && (!a.at || a.at>=end || !c.at || c.at>=end)) continue;
          run=a.kind==='full' && c.kind==='full'?run+1:0;
          best=Math.max(best,run);
        }
      }
    }
    return best;
  },
  measure(now=new Date()) {
    const today=DateUtils.format(now), model=this.read(), subjects=this.subjects(+now,model), p=new Map();
    const v={start:0,streak:0,noTwo:0,mini:0,fast:0,honest:0,wave:0,engineer:0,observer:0,mood:0,volume:0}, miniDays=new Set();
    for (const [id,row] of subjects) {
      const q=this.project(row,model);p.set(id,q);if (!q.eligible) continue;
      v.streak=Math.max(v.streak,q.streak);v.noTwo=Math.max(v.noTwo,q.noTwo);v.fast+=q.fast;
      v.honest+=q.reasons.size;v.wave+=q.waves.size;v.volume+=q.volume;
      for (const [d,e] of q.activeDays) if (e.kind!=='miss') {v.start=1;if(e.kind==='mini')miniDays.add(d);}
    }
    v.mini=miniDays.size;v.engineer=this.stacks(subjects,p,model,+now);
    v.observer=Object.entries(State.reviews).filter(([d,r])=>this.date(d) && d<=today && DateUtils.parse(d).getDay()===5 && ['a','b','c'].every(k=>typeof r?.[k]==='string' && r[k].trim())).length;
    v.mood=Object.entries(State.moods).filter(([d,n])=>this.date(d) && d<=today && Number.isInteger(n) && n>=1 && n<=5).length;
    return v;
  },
  legacy() {
    return ACHIEVEMENTS.filter(a=>State.unlockedAchievements.has(a.id) && Object.hasOwn(LegacyTrackMap,a.id)).map(a=>({id:a.id,title:a.title,desc:a.desc,track:LegacyTrackMap[a.id][0]}));
  },
  getAll(now=new Date()) {
    const raw=this.measure(now), old=this.legacy();
    return EarnedBadges.map(([id,track,title,desc,goals,unit])=>{
      const inherited=old.map(a=>LegacyTrackMap[a.id]).filter(a=>a[1]===id);
      const credited=inherited.length?Math.max(...inherited.map(a=>a[2] || 1)):0;
      const reached=goals.filter(n=>raw[id]>=n), retained=goals.filter(n=>credited>=n);
      return {id,track,title,desc,unit,goals,cur:raw[id],reached,retained,level:Math.max(reached.length,retained.length),unlocked:reached.length>0 || retained.length>0};
    });
  },
  check() {
    const now=Date.now();
    this.observeLinks(now);
    const unlocks=this.getAll(new Date(now)).flatMap(a=>a.reached.filter(n=>!a.retained.includes(n)).map(n=>`${a.id}:${n}`));
    const prior=this.read()?.receipts || {};
    const pending=unlocks.filter(id=>!Object.hasOwn(prior,id));
    if (!pending.length || !Storage.saveNow()) return;
    this.write(m=>{
      const receipts=m.receipts ||= {};
      for (const id of pending) if (!Object.hasOwn(receipts,id)) receipts[id]=now;
      return true;
    });
  }
};

// Phase 6 native data operations are reachable only on the private loopback preview.
// The relay test uses a synthetic profile pair; this module never loads production Sync.
const mzNum = v => { const s = String(v ?? '').replace(/[\u0660-\u0669]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))); const n = Number(s); return Number.isFinite(n) ? n : null; };
const mzDelta = (a, b) => { const x = mzNum(a), y = mzNum(b); if (x === null || y === null || x === y) return ''; const d = y - x; return `<span class="mz-delta${d > 0 ? ' up' : ' down'}">${d > 0 ? '+' : '−'}${arabicDigits(Math.abs(d))}</span>`; };
const ReleaseData = {
  format:'habits-pro-isolated-backup-1',
  backup:`${DATA_PREFIX}.restoreBackup`, txn:`${DATA_PREFIX}.restorePending`, common:`${DATA_PREFIX}.syncCommon`,
  max:2*1024*1024,
  journalKeys() {return {rescue:Rescue.key,flex:Flex.key,connected:Connect.key,achievements:TrustedBadges.key};},
  object(o) {return o!==null && typeof o==='object' && !Array.isArray(o);},
  ordered(x) {
    if (Array.isArray(x)) return x.map(v=>this.ordered(v));
    if (this.object(x)) return Object.fromEntries(Object.keys(x).sort().map(k=>[k,this.ordered(x[k])]));
    return x;
  },
  text(x) {return JSON.stringify(this.ordered(x));},
  same(x,y) {return x===y || this.text(x)===this.text(y);},
  plain(value,depth=0) {
    if (depth>40) return false;
    if (Array.isArray(value)) return value.every(x=>this.plain(x,depth+1));
    if (this.object(value)) return Object.entries(value).every(([k,v])=>!['__proto__','constructor','prototype'].includes(k) && this.plain(v,depth+1));
    return typeof value==='string' || typeof value==='boolean' || value===null || Number.isFinite(value);
  },
  indexable(list) {return Array.isArray(list) && list.every(x=>this.object(x) && /^[0-9a-zA-Z_-]{1,120}$/.test(x.id || '')) && new Set(list.map(o=>o.id)).size===list.length;},
  validate(input) {
    if (!this.object(input) || !this.plain(input)) throw Error('format');
    const native=input.format===this.format;
    if (!native && 'format' in input) throw Error('format');
    const core=native?input.core:input, journals=native?input.journals:{};
    if (!this.object(core) || !this.object(journals) || !this.indexable(core.habits) || core.habits.length>500) throw Error('habits');
    const v=Number(core.schemaVersion || core.version);
    if (!Number.isInteger(v) || v<1 || v>SCHEMA_VERSION) throw Error('version');
    if ('unlockedAchievements' in core && !Array.isArray(core.unlockedAchievements)) throw Error('achievements');
    const notes={};
    // the count survives a second pass over an already-sliced model
    let notesCut=Number(input && input.notesCut) || 0;
    if (this.object(core.dayNotes)) for (const [k,v] of Object.entries(core.dayNotes)) {
      const text=typeof v==='string'?v.trim():'';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !text) continue;
      if (text.length > DAY_NOTE_MAX) notesCut++;
      notes[k]=text.slice(0,DAY_NOTE_MAX);
    }
    const result={format:this.format,core:{schemaVersion:SCHEMA_VERSION,habits:core.habits,unlockedAchievements:[...new Set((core.unlockedAchievements || []).filter(s=>typeof s==='string').map(s=>ACHIEVEMENT_ID_FIX[s] || s))].sort(),moods:core.moods || {},reviews:core.reviews || {},dayNotes:notes,archive:core.archive || [],domains:core.domains || [],deleted:core.deleted || [],goal:Storage.normalizeGoal(core.goal),settings:core.settings || {}},journals:{}};
    if (![result.core.moods,result.core.reviews,result.core.settings,result.core.dayNotes].every(v=>this.object(v)) || !Array.isArray(result.core.archive) || !Array.isArray(result.core.domains) || !Array.isArray(result.core.deleted)) throw Error('extras');
    result.notesCut=notesCut; // carries the truncation past the slice so the import can report it
    if (native && Object.keys(this.journalKeys()).some(k=>!Object.hasOwn(journals,k))) throw Error('journals');
    for (const k of Object.keys(this.journalKeys())) {
      const raw=journals[k] ?? {};
      if (!this.object(raw)) throw Error('journal');
      result.journals[k]=raw;
    }
    if (this.text(result).length>this.max) throw Error('size');
    return result;
  },
  parse(text) {
    if (text.length>this.max) throw Error('size');
    return this.validate(JSON.parse(text));
  },
  snapshot() {
    if (Storage._locked) throw Error('locked');
    const core={schemaVersion:SCHEMA_VERSION,habits:State.habits,unlockedAchievements:[...State.unlockedAchievements],...Storage.extras()};
    return this.validate(structuredClone({format:this.format,core,journals:Object.fromEntries(Object.entries(this.journalKeys()).map(([k,key])=>[k,JSON.parse(localStorage.getItem(key) || '{}')]))}));
  },
  summary(rec) {
    const n=v=>this.object(v)?Object.keys(v).length:0;
    return {habits:rec.core.habits.length,days:rec.core.habits.reduce((sum,h)=>sum+n(h.completions),0),badges:rec.core.unlockedAchievements.length,moods:n(rec.core.moods),reviews:n(rec.core.reviews),dayNotes:n(rec.core.dayNotes),archive:Array.isArray(rec.core.archive)?rec.core.archive.length:0,rescue:n(rec.journals.rescue),flex:n(rec.journals.flex),connected:n(rec.journals.connected),achievements:n(rec.journals.achievements)};
  },
  stageCounts(rec) {
    const base=this.summary(rec),j=rec.journals;
    const obj=o=>this.object(o)?Object.values(o):[], n=o=>obj(o).length, len=a=>Array.isArray(a)?a.length:0;
    return {...base,notes:rec.core.habits.reduce((total,h)=>total+obj(h.journals).filter(v=>typeof v==='string' && v.trim()).length,0),
      rescue:obj(j.rescue).reduce((count,r)=>count+len(r?.urges)+len(r?.plans)+obj(r?.days).reduce((total,events)=>total+len(events),0),0),
      flex:len(j.flex.periods)+obj(j.flex.rows).reduce((count,r)=>count+n(r?.freezes)+n(r?.recoveries),0),
      connected:len(j.connected.actions)+len(j.connected.raises)+n(j.connected.focus)+n(j.connected.identity),
      achievements:n(j.achievements.receipts)+n(j.achievements.retired)+n(j.achievements.life)};
  },
  payload(rec) {
    return Object.fromEntries([[STORAGE_KEY,JSON.stringify(rec.core)],...Object.entries(this.journalKeys()).map(([k,key])=>[key,JSON.stringify(rec.journals[k])])]);
  },
  restoreRaw(raw) {
    for (const [key,value] of Object.entries(raw)) {
      if (value===null) localStorage.removeItem(key);else localStorage.setItem(key,value);
    }
  },
  recoverInterrupted() {
    if (!STABILIZE_OPT_IN) return;
    try {
      const raw=localStorage.getItem(this.txn);if (!raw) return;
      const b=JSON.parse(raw),keys=[STORAGE_KEY,...Object.values(this.journalKeys())];
      if (!this.object(b) || Object.keys(b).length!==keys.length || !keys.every(k=>Object.hasOwn(b,k) && (b[k]===null || typeof b[k]==='string'))) throw Error('pending');
      this.restoreRaw(b);localStorage.removeItem(this.txn);
    } catch (_) {Storage._locked=true;UI.toast('تعذّر إكمال التراجع المحلي. لم نكتب فوق الحالة.','error');}
  },
  apply(before,next) {
    Garden.assertData();
    if (!STABILIZE_OPT_IN || Storage._locked || !Settings.matchesSaved() || !this.same(before,this.snapshot())) throw Error('changed');
    next=this.validate(next);
    const normalized=Storage._migrate(structuredClone(next.core),next.core.schemaVersion);
    next.core.habits=normalized.habits;
    // Restoring an old file never removes an unlocked legacy ID. The exact
    // pre-restore snapshot is also retained, including every journal.
    next.core.unlockedAchievements=[...new Set([...before.core.unlockedAchievements,...next.core.unlockedAchievements])].sort();
    clearTimeout(Storage._saveTimer);
    // Include queued local edits in pre-restore durability before starting the transaction.
    if (!Storage.saveNow()) throw Error('local-save');
    const incoming=Settings.valid(next.core.settings);delete incoming.lastExport;
    const effective={...Settings.data,...incoming};
    next.core.settings=Settings.valid(effective);delete next.core.settings.lastExport;
    const writes=this.payload(next),expected=Object.fromEntries(Object.entries(incoming).filter(([field,value])=>Settings.data[field]!==value));
    const reset={...Settings.resetChoices()};
    for(const [field,raw] of Object.entries(Settings.choiceRaws()))if(Object.hasOwn(expected,field))reset[field]=raw;
    const projection=Object.keys(expected).length?{expected,before:Settings.appliedRaw,after:Settings.savedText(effective),resetBefore:localStorage.getItem(Settings.resetKey),resetAfter:JSON.stringify(reset)}:null;
    const keys=Object.keys(writes),raw=Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)]));
    const oldBackup=localStorage.getItem(this.backup);
    const archive=`${this.backup}.${generateId()}`;
    try {
      if(projection)Settings.beginMirror(projection);
      localStorage.setItem(this.txn,JSON.stringify(raw));
      localStorage.setItem(archive,this.text(before));
      localStorage.setItem(this.backup,archive);
      this.restoreRaw(writes);
      if(projection){localStorage.setItem(SETTINGS_KEY,projection.after);localStorage.setItem(Settings.resetKey,projection.resetAfter);}
      localStorage.removeItem(this.txn); // the durable commit point
    } catch (e) {
      try {if(localStorage.getItem(this.txn)!==null){this.restoreRaw(raw);this.restoreRaw({[this.backup]:oldBackup});localStorage.removeItem(this.txn);}Settings.recoverMirror();} catch (_) {Storage._locked=true;}
      throw e;
    }
    Settings.recoverMirror();Settings.load();Storage.load();Habits._invalidateCache();UI.render();Notifications.scheduleAll();
    // The restore writes sliced text, so the cut has to be reported from the model
    // that was validated, not re-counted from what landed on disk.
    Storage.reportNoteCuts(Number(next && next.notesCut) || 0);
    return true;
  },
  merge(local,remote,ancestor) {
    const conflicts=[];
    const union=(a,b,base,path)=>{
      // The cumulative goal is one decision, not two fields. It is merged whole,
      // with the ordinary three-way rule: a side that never set one is not a
      // disagreement, and a side that changed it wins over an unchanged one.
      if (path.length===2 && path[0]==='core' && path[1]==='goal') {
        const hasA=a!==undefined&&a!==null, hasB=b!==undefined&&b!==null;
        const baseSet=base!==undefined&&base!==null;
        if (hasA&&hasB&&this.same(a,b)) return structuredClone(a);
        if (!hasA&&!hasB) return null;
        // A side that cleared the goal made a decision, not a gap. With an
        // ancestor, a clear beats a goal the other side never touched, and it is
        // a real disagreement when the other side changed the goal.
        if (!hasA) {
          if (baseSet && !this.same(b,base)) {conflicts.push(path.join(' \u203a '));return null;}
          return baseSet ? null : structuredClone(b);
        }
        if (!hasB) {
          if (baseSet && !this.same(a,base)) {conflicts.push(path.join(' \u203a '));return structuredClone(a);}
          return baseSet ? null : structuredClone(a);
        }
        if (baseSet && this.same(a,base)) return structuredClone(b);
        if (baseSet && this.same(b,base)) return structuredClone(a);
        conflicts.push(path.join(' \u203a '));
        return structuredClone(a);
      }
      if (a===undefined || b===undefined) {
        if (base!==undefined) conflicts.push(path.join(' › ')); // no silent resurrection of an undo or removal
        return structuredClone(a===undefined?b:a);
      }
      if (this.same(a,b)) return structuredClone(a);
      const field=path.at(-1);
      if (path.at(-2)==='receipts' && Number.isFinite(a) && Number.isFinite(b)) return Math.min(a,b);
      if (field==='unlockedAchievements') return [...new Set([...a,...b])].sort();
      // Ordered step lists are not automatically reordered. ID-keyed event
      // collections do merge, in canonical timestamp/ID order.
      if (['habits','urges','periods','actions','raises','domains'].includes(field) && this.indexable(a) && this.indexable(b)) {
        const aa=new Map(a.map(v=>[v.id,v])),bb=new Map(b.map(v=>[v.id,v])),cc=new Map((this.indexable(base)?base:[]).map(v=>[v.id,v]));
        const order=v=>v.at ?? v.saved ?? v.recordedAt ?? v.createdAt ?? (v.start?+DateUtils.parse(v.start):0);
        return [...new Set([...aa.keys(),...bb.keys()])].map(k=>union(aa.get(k),bb.get(k),cc.get(k),[...path,k])).sort((x,y)=>order(x)-order(y) || (x.id<y.id?-1:x.id>y.id?1:0));
      }
      if (this.object(a) && this.object(b)) return Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].sort().map(k=>[k,union(a[k],b[k],base?.[k],[...path,k])]));
      if (base!==undefined) {
        if (this.same(a,base)) return structuredClone(b);
        if (this.same(b,base)) return structuredClone(a);
      }
      conflicts.push(path.join(' › '));return structuredClone(a);
    };
    const candidate=union(local,remote,ancestor,[]);
    // A permanent delete is a decision, not a value: an id in either deletion
    // list removes the habit from the merged profile, so a sync can never bring
    // it back, with or without a common ancestor.
    const markers=Storage.mergedMarkers(local?.core?.deleted,remote?.core?.deleted);
    candidate.core.deleted=markers;
    const gone=Storage.goneIds(markers);
    candidate.core.habits=(candidate.core.habits||[]).filter(h=>!gone.includes(h?.id));
    return {candidate,conflicts};
  },
  async relay(method,value,peer,verifyLocal) {
    if (!window.HabitsReleaseSync) throw Error('config');
    const d=await window.HabitsReleaseSync.relay(method,value,peer,verifyLocal);
    return {...d,data:d.data===null?null:this.validate(d.data)};
  },
  download() {
    Garden.assertData();
    const raw=this.text(this.snapshot()), a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.download=`habits-pro-${DateUtils.todayStr()}.json`;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    Settings.data.lastExport=Date.now();Settings.save();
  },
  init() {
    const box=document.createElement('section');box.className='release-check panel';box.id='p6DataControls';
    box.innerHTML='<b>مراجعة البيانات قبل الاستبدال</b><p>تعرض المزامنة البيانات قبل الحفظ، وتشمل السجلات الأربعة.</p><button type="button" class="chip" id="p6Relay">معاينة دمج بيانات الجهاز والسحابة</button><button type="button" class="chip" id="releaseCloudRead">معاينة استعادة بيانات السحابة على الجهاز فقط</button>';
    document.getElementById('syncKeyShown')?.closest('.settings-section')?.setAttribute('hidden','');
    document.querySelectorAll('[id^="sync"],[id^="qBackup"],[id^="qRestore"]').forEach(el=>{el.hidden=true;});
    const prod=window.HabitsReleaseSync, root=document.querySelector('.isolate-note');
    if(root)root.textContent='يمكنك معاينة البيانات قبل أي استبدال أو مزامنة.';
    const launch=document.createElement('section');launch.id='releaseDataStart';launch.className='release-check panel';
    launch.innerHTML='<b>بيانات الجهاز والمزامنة</b><p id="releaseLocalStatus"></p><button type="button" class="chip" id="releaseV41">معاينة نقل البيانات القديمة على الجهاز</button><button type="button" class="chip" id="releaseKey">مفتاح المزامنة</button>';
    const review=launch.querySelector('#releaseV41'),status=launch.querySelector('#releaseLocalStatus');
    const refresh=()=>{const pending=prod.pendingLocal();review.hidden=!pending;status.textContent=pending?'توجد بيانات من الإصدار القديم على الجهاز. ستبقى النسخة القديمة محفوظة حتى تراجع النقل.':'البيانات محفوظة على الجهاز. تتطلب المزامنة المعاينة والتأكيد.';};
    const home=document.createElement('div');home.id='releaseV41Home';home.className='release-check panel';
    const homeText=document.createElement('p');homeText.textContent='لا تزال بيانات النسخة القديمة محفوظة على الجهاز.';home.append(homeText);
    const action=document.createElement('button');action.type='button';action.className='chip';action.textContent='راجع البيانات القديمة قبل النقل';action.addEventListener('click',()=>review.click());home.append(action);
    document.getElementById('homeView')?.prepend(home);
    this.refreshReleaseMigration=()=>{refresh();home.hidden=!prod.pendingLocal();};window.addEventListener('habitsLegacyMigrationChecked',this.refreshReleaseMigration);this.refreshReleaseMigration();
    review.addEventListener('click',()=>{if(!Garden.allowData())return;try{const old=prod.existingLocal();if(!old||!prod.pendingLocal())return;const adapted=this.parse(old.raw);this.stage('device-migration',adapted);if(this.staged)this.staged.oldLocal=old;}catch{this.message('تعذّرت قراءة النسخة القديمة بهذه الطريقة. لا تزال بياناتك القديمة محفوظة.');}});
    const incoming=prod.takeIncoming();
    const openKey=(offered=null)=>{
     if(Storage._locked||document.getElementById('lockOverlay')?.classList.contains('active')||document.getElementById('releaseKeyDialog'))return;
     const pane=document.createElement('dialog');pane.className='p6-data-dialog';pane.id='releaseKeyDialog';pane.setAttribute('aria-labelledby','releaseKeyTitle');
     pane.innerHTML='<h2 id="releaseKeyTitle" tabindex="-1" autofocus>ربط الأجهزة ومفتاح المزامنة</h2><p>استخدم نفس المفتاح على الجهازين. المفتاح والرابط ورمز QR تتيح الوصول لنسختك السحابية. لا تشاركها إلا مع جهازك الآخر.</p><label>المفتاح أو رابط الربط <input id="releaseKeyValue" type="password" dir="ltr" maxlength="300" autocomplete="off" autocapitalize="none" spellcheck="false"></label><p id="releaseKeyStatus" role="status"></p><div class="chip-row"><button type="button" class="chip" id="releaseKeySave">حفظ المفتاح على الجهاز</button><button type="button" class="chip" id="releaseKeyNew">إنشاء مفتاح جديد</button></div><div id="releaseKeyActions" class="chip-row" hidden><button type="button" class="chip" id="releaseKeyCopy">نسخ المفتاح</button><button type="button" class="chip" id="releaseKeyShare">مشاركة رابط الربط</button><button type="button" class="chip" id="releaseKeyQR" aria-expanded="false" aria-controls="releaseKeyQRBox">عرض رمز QR</button></div><div id="releaseKeyQRBox" class="release-key-qr" hidden></div><label id="releaseKeyManual" hidden>انسخ من هنا <input id="releaseKeyManualValue" readonly dir="ltr" autocomplete="off" spellcheck="false"></label><button type="button" class="chip" id="releaseKeyClose">إغلاق</button>';
     document.body.append(pane);
     const find=id=>pane.querySelector('#'+id);
     const input=find('releaseKeyValue'),feedback=find('releaseKeyStatus'),actions=find('releaseKeyActions');
     const qr=find('releaseKeyQRBox'),qrButton=find('releaseKeyQR'),manual=find('releaseKeyManual'),manualInput=find('releaseKeyManualValue');
     const saved=prod.value().key||'';
     const allowed=()=>pane.open&&!Storage._locked&&!document.getElementById('lockOverlay')?.classList.contains('active');
     let expiry;
     const conceal=()=>{clearTimeout(expiry);qr.hidden=true;qr.replaceChildren();qrButton.setAttribute('aria-expanded','false');qrButton.textContent='عرض رمز QR';manual.hidden=true;manualInput.value='';};
     const hideOnBackground=()=>{if(document.hidden)conceal();};
     const autoHide=()=>{expiry=setTimeout(conceal,30000);};
     const showForCopy=text=>{if(!allowed())return;conceal();manualInput.value=text;manual.hidden=false;manualInput.focus();manualInput.select();autoHide();};
     const copy=async(text,done)=>{try{await navigator.clipboard.writeText(text);if(allowed())feedback.textContent=done;}catch{showForCopy(text);}};
     input.value=saved||offered||'';
     if(offered){
      if(saved&&saved!==offered){feedback.textContent='هذا الجهاز مربوط بمفتاح مختلف. لم نغيّر المفتاح المحفوظ.';find('releaseKeySave').disabled=true;}
      else feedback.textContent='وصل رابط ربط. احفظ المفتاح لربط هذا الجهاز، ثم عاين النسخة السحابية. لن تُنقل أي بيانات تلقائياً.';
     }
     actions.hidden=!saved||prod.keyFrom(saved)!==saved;
     find('releaseKeySave').addEventListener('click',()=>{
      if(!allowed())return;
      try{
       const key=prod.keyFrom(input.value);if(!key)throw Error('key');
       if(offered&&prod.value().key&&prod.value().key!==key)throw Error('account');
       prod.setKey(key);
       if(offered){document.getElementById('releaseIncomingHome')?.remove();UI.openSettings();UI.openSettingsPage('data', false);}
       pane.close();UI.toast('مفتاح المزامنة محفوظ على الجهاز. عاين بيانات السحابة قبل الدمج أو الاستعادة.','success');
      }catch(e){feedback.textContent=prod.message(e.message);}
     });
     find('releaseKeyNew').addEventListener('click',()=>{
      if(!allowed())return;
      if(prod.value().key||offered){feedback.textContent='استخدم مفتاحك الحالي حتى لا تفقد الوصول إلى النسخة السحابية.';return;}
      input.value=prod.makeKey();feedback.textContent='احفظ المفتاح أولاً، ثم افتح هذه النافذة لمشاركته مع جهازك الآخر.';
     });
     find('releaseKeyCopy').addEventListener('click',()=>{if(allowed()&&saved&&prod.value().key===saved){conceal();void copy(saved,'تم نسخ المفتاح.');}});
     find('releaseKeyShare').addEventListener('click',async()=>{
      if(!allowed()||!saved||prod.value().key!==saved)return;conceal();
      try{
       const link=prod.linkFor(saved);
       try{if(typeof navigator.share==='function'){await navigator.share({title:'ربط عاداتي برو',url:link});return;}}catch(e){if(e.name==='AbortError')return;}
       await copy(link,'تم نسخ رابط الربط. افتحه على جهازك الآخر.');
      }catch(e){feedback.textContent=prod.message(e.message);}
     });
     qrButton.addEventListener('click',()=>{
      if(!allowed()||!saved||prod.value().key!==saved)return;
      if(!qr.hidden){conceal();return;}conceal();
      try{
       const code=qrcode(0,'M');code.addData(prod.linkFor(saved));code.make();
       qr.innerHTML=code.createSvgTag({cellSize:5,margin:20,scalable:true});
       qr.querySelector('svg').setAttribute('aria-hidden','true');
       const hint=document.createElement('p');hint.className='field-hint';hint.textContent='امسح الرمز بكاميرا جهازك الآخر، أو استخدم خيار مشاركة الرابط.';qr.append(hint);
       qr.hidden=false;qrButton.setAttribute('aria-expanded','true');qrButton.textContent='إخفاء رمز QR';autoHide();
      }catch{feedback.textContent='تعذّر عرض رمز QR. جرّب مشاركة الرابط.';}
     });
     find('releaseKeyClose').addEventListener('click',()=>pane.close());
     document.addEventListener('visibilitychange',hideOnBackground);
     pane.addEventListener('close',()=>{conceal();input.value='';document.removeEventListener('visibilitychange',hideOnBackground);pane.remove();},{once:true});
     pane.showModal();
    };
    launch.querySelector('#releaseKey').textContent='ربط الأجهزة ومفتاح المزامنة';
    launch.querySelector('#releaseKey').addEventListener('click',()=>openKey());
    if(incoming){
     const notice=document.createElement('div');notice.className='release-check panel';notice.id='releaseIncomingHome';
     const linkButton=document.createElement('button');linkButton.className='chip';linkButton.type='button';linkButton.textContent='راجع رابط ربط الأجهزة';
     linkButton.addEventListener('click',()=>openKey(incoming));notice.append(linkButton);document.getElementById('homeView')?.prepend(notice);
    }
    document.getElementById('backupReviewControls').append(box,launch);
    const d=document.createElement('dialog');d.className='p6-data-dialog';d.id='p6DataPreview';d.setAttribute('aria-labelledby','p6DataTitle');
    document.body.append(d);this.dialog=d;
    d.addEventListener('close',()=>{
      if (d.open) return;
      const opener=this.staged?.localOpener;
      this.staged=null;
      if (opener?.getClientRects().length && UI.settingsInFront()) opener.focus({preventScroll:true});
    });
    d.addEventListener('cancel',e=>{if (this.committing) e.preventDefault();});
    box.querySelector('#p6Relay')?.addEventListener('click',()=>void this.previewSync());
    box.querySelector('#releaseCloudRead')?.addEventListener('click',async()=>{try{
      if(!Garden.allowData())return;const peer=await this.relay('GET');if(!peer.data)throw Error('empty-cloud');this.stage('cloud-read',peer.data,peer);
    }catch(e){if(e.message==='garden-data'){Garden.reportDataBlock();return;}this.message(e.message==='empty-cloud'?'لا توجد نسخة محفوظة لهذا المفتاح.':window.HabitsReleaseSync.message(e.message));}});
  },
  message(t) {UI.toast(t,'error');},
  // «الميزان» لمسار Loop: نفس الجدول والزرين، والأرقام محسوبة قبل أي كتابة
  previewLoop(fresh, skipped, dropped, sourceLabel, mergedDays) {
    if (!this.dialog) return;
    const before = this.snapshot();
    const next = structuredClone(before);
    next.core.habits = Storage.dedupeIds(next.core.habits.concat(fresh.map(m => Storage.normalizeHabit(m))));
    const cur = RELEASE_STAGE ? this.stageCounts(before) : this.summary(before);
    const aft = RELEASE_STAGE ? this.stageCounts(next) : this.summary(next);
    const rows = [
      ['عادات', cur.habits, aft.habits],
      ['تواريخ تسجيل', cur.days, aft.days],
      ['عادات موجودة مسبقاً بتتخطى', '—', String(skipped || 0)],
      ['أيام مكررة بتتدمج', '—', String(mergedDays || 0)],
      ['صفوف ما اتعرفش', '—', String(dropped || 0)]
    ];
    this.staged = {mode:'loop', before, candidate:next, conflicts:[], fresh, skipped, dropped, loop:true, localOpener:document.getElementById('importLoopRow')};
    const table = rows.map(([label, a, b]) => `<tr><th scope="row">${label}</th><td class="mz-now"><bdi>${a}</bdi></td><td class="mz-after"><bdi>${b}</bdi>${mzDelta(a, b)}</td></tr>`).join('');
    this.dialog.innerHTML = `<h2 id="p6DataTitle">معاينة الاستيراد</h2>`
      + `<div class="mz-source-card"><span class="mz-source-ico" aria-hidden="true"><svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg></span><span class="mz-source-copy"><b><bdi dir="ltr" data-user-text>${escapeHtml(sourceLabel || 'Loop')}</bdi></b><span>الاستيراد من Loop بيضيف بس، ما بيحذف شي. بنحفظ نسخة كاملة من بياناتك الحالية قبل الإضافة.</span></span></div>`
      + `<table class="mizan-table"><thead><tr><th scope="col">الفئة</th><th scope="col">الآن</th><th scope="col">بعد</th></tr></thead><tbody>${table}</tbody></table>`
      + `<div class="chip-row"><button type="button" class="chip" id="p6Cancel">إلغاء، ما تغيّر شي</button><button type="button" class="chip plan-chip" id="p6Apply">حفظ بعد المعاينة</button></div>`
      + `<p id="p6DataResult" role="status"></p>`;
    this.dialog.querySelector('#p6Cancel').addEventListener('click', () => this.dialog.close());
    this.dialog.querySelector('#p6Apply').addEventListener('click', () => void this.commitLoop());
    if (!this.dialog.open) this.dialog.showModal();
  },
  async commitLoop() {
    const stage = this.staged;
    if (!stage?.loop) return;
    const btn = this.dialog.querySelector('#p6Apply');
    if (btn) { btn.disabled = true; btn.textContent = 'بنحفظ…'; }
    Storage.importLoopFresh(stage.fresh, (ok, count, err) => {
      if (ok) {
        this.staged = null;
        this.dialog.close();
        Notifications.scheduleAll();
        UI.toast(`تم استيراد ${uiCount(count, 'habit', true)} ✓` + (stage.skipped ? ` (تجاوزنا ${stage.skipped} من العادات الموجودة بالأسماء نفسها)` : ''), 'success');
        UI.render(); UI.closeSettings();
      } else {
        if (btn) { btn.disabled = false; btn.textContent = 'حفظ بعد المعاينة'; }
        const out = this.dialog.querySelector('#p6DataResult');
        if (out) out.textContent = 'تعذّر حفظ نسخة التراجع الكاملة. ما اتغيّر شي.';
      }
    });
  },
  stage(mode,incoming,peer) {
    Garden.assertData();
    const before=this.snapshot();
    let common;
    if (mode==='sync') {try {common=this.parse(localStorage.getItem(this.common) || '');}catch (_) {}}
    const secondLocal=mode==='device-migration'&&(localStorage.getItem('habitsProductionV2.importedV41')||before.core.habits.length||Object.keys(before.core.moods).length||Object.keys(before.core.reviews).length||before.core.unlockedAchievements.length);
    if(secondLocal)incoming.core.settings=before.core.settings;
    const {candidate,conflicts}=(mode==='sync'&&incoming)||secondLocal?this.merge(before,incoming,common):{candidate:incoming || before,conflicts:[]};
    // A deletion marker wins over a copy of the habit on any sync path, cloud
    // reads included: a permanent delete never returns through sync. A file the
    // user deliberately restores is not a sync path, so it keeps whatever that
    // file holds.
    if (mode==='sync' || mode==='cloud-read') {
      const markers=Storage.mergedMarkers(before.core.deleted,candidate.core.deleted);
      candidate.core.deleted=markers;
      const gone=Storage.goneIds(markers);
      candidate.core.habits=(candidate.core.habits||[]).filter(h=>!gone.includes(h?.id));
    } else {
      // A file the user deliberately restores is not a sync path: it keeps what
      // the file holds, and the preview names the habits that were permanently
      // deleted after that file was made, because they will come back.
      const gone=new Set(Storage.goneIds(before.core.deleted));
      this.stagedReturned=(candidate.core.habits||[]).filter(h=>gone.has(h.id)).map(h=>h.id);
    }
    if (mode==='migration'||mode==='device-migration') candidate.journals=structuredClone(before.journals);
    const localOpener=document.getElementById(mode==='rollback'?'restoreLocalRow':(['import','migration'].includes(mode)?'importRow':''));
    // Every restore path (file import, migration, cloud read, sync, rollback)
    // stages its candidate here, so the reading check belongs here too: only
    // the incoming copy is cleaned, and only the invalid readings are dropped.
    const dropped=this.dropBadReadings(candidate);
    const badMinutes=(candidate.core.habits||[]).filter(h=>{
      const v=h?.minutes;
      return v!==null && v!==undefined && v!=='' && !(Number.isInteger(Number(v)) && Number(v)>0 && Number(v)<=600);
    }).length;
    this.staged={mode,before,candidate,conflicts,peer,localOpener,badMinutes,returned:mode==='sync'||mode==='cloud-read'?[]:(this.stagedReturned||[])};
    this.stagedReturned=null;
    if (dropped) this.staged.dropped=dropped;
    const cur=RELEASE_STAGE?this.stageCounts(before):this.summary(before),next=RELEASE_STAGE?this.stageCounts(candidate):this.summary(candidate);
    const labels={habits:'عادات',days:'تواريخ تسجيل',badges:'إنجازات سابقة',moods:'أيام مزاج',reviews:'مراجعات',dayNotes:'ملاحظات يومية عامة',archive:'عادات مؤرشفة',rescue:'بنود سجل الإنقاذ',flex:'بنود سجل المرونة',connected:'بنود سجل الربط',achievements:'بنود سجل الإنجازات'};
    if (RELEASE_STAGE) labels.notes='ملاحظات العادات';
    const changed=before.core.habits.filter(h=>!candidate.core.habits.some(n=>n.id===h.id)).map(h=>h.name);
    const modified=candidate.core.habits.filter(h=>before.core.habits.some(old=>old.id===h.id && !this.same(old,h))).map(h=>h.name);
    const title=mode==='sync'?'معاينة دمج الحساب':mode==='cloud-read'?'معاينة استعادة السحابة على الجهاز فقط':mode==='rollback'?'معاينة التراجع':(mode==='migration'||mode==='device-migration')?'معاينة ترحيل نسخة أقدم':'معاينة الاستعادة';
    const sourceName = mode==='rollback'?'النسخة الاحتياطية المحلية':(mode==='cloud-read'||mode==='sync')?'السحابة':(mode==='device-migration'||mode==='migration')?'ملف نسخة أقدم':(this.pendingSource||'ملف JSON');
    const modeText = mode==='sync'?(peer?.mode==='legacy'?'الحفظ بعد التأكيد يفعّل المزامنة الجديدة لهذا المفتاح. لن تتمكن الإصدارات القديمة من الكتابة بالمفتاح نفسه بعد ذلك. سنحتفظ بالبيانات القديمة.':'سنضم الأحداث المختلفة. التعارض يوقف الحفظ ولا تستبدل أي نسخة بصمت.'):(mode==='cloud-read'?'تتم الاستعادة على هذا الجهاز فقط. لن تتغيّر النسخة السحابية، وسنحفظ نسخة من بيانات الجهاز الحالية قبل الاستبدال.':'عند الحفظ سنحتفظ بنسخة كاملة من بياناتك الحالية قبل الاستبدال.');
    this.pendingSource=null;
    const sourceIsFile = /\.(json|csv)$/i.test(sourceName) || /[A-Za-z]/.test(sourceName);
    const sourceHtml = sourceIsFile ? `<bdi dir="ltr" data-user-text>${escapeHtml(sourceName)}</bdi>` : escapeHtml(sourceName);
    this.dialog.innerHTML=`<h2 id="p6DataTitle"${localOpener?' tabindex="-1" autofocus':''}>${title}</h2><div class="mz-source-card"><span class="mz-source-ico" aria-hidden="true"><svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg></span><span class="mz-source-copy"><b>${sourceHtml}</b><span>${modeText}</span></span></div><table class="mizan-table"><thead><tr><th scope="col">الفئة</th><th scope="col">الآن</th><th scope="col">بعد</th></tr></thead><tbody>${Object.keys(labels).map(k=>`<tr${RELEASE_STAGE?` data-stage-count="${k}"`:''}><th scope="row">${labels[k]}</th><td class="mz-now"><bdi>${cur[k]}</bdi></td><td class="mz-after"><bdi>${next[k]}</bdi>${mzDelta(cur[k],next[k])}</td></tr>`).join('')}</tbody></table>${changed.length?`<p>ستخرج من العرض الحالي وتبقى في النسخة الاحتياطية: ${changed.map(escapeHtml).join('، ')}</p>`:''}${modified.length?`<p>عادات لها تغييرات: ${modified.map(escapeHtml).join('، ')}</p>`:''}${(mode==='migration'||mode==='device-migration')?'<p>الملف القديم لا يتضمن السجلات الأربعة. ستبقى النسخ المحلية كما هي.</p>':''}${this.staged.badMinutes?`<p class="insight-note" id="p6BadMinutes">${this.staged.badMinutes===1?'عادة واحدة':'<bdi>'+this.staged.badMinutes+'</bdi> عادات'} فيها مدة مقدرة غير صالحة (يجب أن تكون من ١ إلى ٦٠٠ دقيقة). ستُمسح المدة فقط، وتبقى بقية بيانات العادة، والاستعادة تكمل.</p>`:''}${(this.staged.returned||[]).length?`<p role="alert" id="p6Returned" data-returned="${this.staged.returned.length}">تنبيه: ${this.staged.returned.length===1?'عادة واحدة حُذفت نهائياً بعد هذه النسخة ستعود':'عادات حُذفت نهائياً بعد هذه النسخة ستعود'} إذا تابعت. النسخة التي تستعيدها هي المصدر، والاستعادة قرارك.</p>`:''}${conflicts.length?`<p role="alert" id="p6Conflicts">الدمج موقوف: ${conflicts.length} تعارض. لم تتغيّر أي نسخة.</p><ul>${conflicts.slice(0,8).map(k=>`<li>${escapeHtml(k)}</li>`).join('')}</ul>`:''}<div class="chip-row"><button type="button" class="chip" id="p6Cancel"${localOpener?'':' autofocus'}>إلغاء، ما تغيّر شي</button>${conflicts.length?'':'<button type="button" class="chip plan-chip" id="p6Apply">حفظ بعد المعاينة</button>'}</div><p id="p6DataResult" role="status"></p>`;
    this.dialog.querySelector('#p6Cancel').addEventListener('click',()=>this.dialog.close());
    this.dialog.querySelector('#p6Apply')?.addEventListener('click',()=>void this.commitStaged());
    if (this.staged?.dropped) this.noteDropped(this.staged.dropped);
    if (!this.dialog.open) this.dialog.showModal();
    if (localOpener) {
      this.dialog.querySelector('#p6DataTitle').focus({preventScroll:true});
      this.dialog.scrollTo({top:0,behavior:'instant'});
    }
  },
  // A reading that is not a finite, non-negative number is not a reading: a
  // negative one used to reach the strength arithmetic and turn it into NaN.
  // Only the imported copy is cleaned, and only the bad readings are dropped,
  // so a genuine backup of already-stored data still restores; the count is
  // disclosed in the preview instead of the whole file being refused.
  dropBadReadings(rec) {
    let dropped = 0;
    const list = Array.isArray(rec) ? rec : (rec?.core?.habits || []);
    list.forEach(h => {
      if (!h || typeof h.completions !== 'object' || !h.completions) return;
      Object.keys(h.completions).forEach(d => {
        const v = h.completions[d];
        if (typeof v === 'number' && (!Number.isFinite(v) || v < 0)) { delete h.completions[d]; dropped++; }
      });
    });
    return dropped;
  },
  async import(file) {
    if(!Garden.allowData())return;
    try {
      if (file.size>this.max) throw Error('size');
      const raw=JSON.parse(await file.text()), validated=this.validate(raw);
      this.pendingSource=file.name||null;
      this.stage(raw.format===this.format?'import':'migration',validated);
    }
    catch (_) {
      if(_.message==='garden-data'){Garden.reportDataBlock();return;}
      // Stage 5: name which side is newer, and give the route that exists here.
      if (Storage._locked) return this.message('بياناتك على هذا الجهاز من إصدار أحدث، فلا يمكن الاستيراد الآن. استخدم لوحة الاسترجاع أو حدّث التطبيق. لم نغيّر بياناتك.');
      if (_.message==='version') return this.message('هذا الملف من إصدار أحدث من تطبيقك. حدّث التطبيق أولًا. لم نغيّر بياناتك.');
      this.message('الملف غير صالح أو غير مدعوم. لم تتغيّر بياناتك.');
    }
  },
  rollback() {
    if(!Garden.allowData())return;
    try {const pointer=localStorage.getItem(this.backup);const raw=pointer?.startsWith(this.backup+'.')?localStorage.getItem(pointer):null;if (!raw) throw Error('empty');this.stage('rollback',this.parse(raw));}
    catch (_) {
      if (Storage._locked) return this.message('بياناتك الحالية من إصدار أحدث، فلا يمكن الاسترجاع الآن. استخدم لوحة الاسترجاع أو حدّث التطبيق. لم نغيّر بياناتك.');
      this.message('لم نجد نسخة تراجع كاملة صالحة.');
    }
  },
  noteDropped(n) {
    this.dialog.querySelector('#p6DroppedReadings')?.remove();
    const line=document.createElement('p');
    line.id='p6DroppedReadings';
    line.dataset.p6Dropped=n;
    line.textContent=`تجاهلنا ${n===1?'قراءة واحدة':n===2?'قراءتين':`${n} قراءات`} غير صالحة (سلبية أو ليست رقمًا) من الملف. بقية البيانات كما هي.`;
    this.dialog.querySelector('#p6DataResult')?.before(line);
  },
  async previewSync() {
    if(!Garden.allowData())return;
    try {const peer=await this.relay('GET');this.stage('sync',peer.data,peer);}
    catch (_) {if(_.message==='garden-data'){Garden.reportDataBlock();return;}this.message(window.HabitsReleaseSync?.message(_?.message) || 'المزامنة غير مهيأة.');}
  },
  async commitStaged() {
    const stage=this.staged, btn=this.dialog.querySelector('#p6Apply');
    if (!stage || stage.conflicts.length || !btn || btn.disabled) return;
    this.committing=true;btn.disabled=true;this.dialog.querySelector('#p6Cancel').disabled=true;
    try {
      const verifyLocal=()=>{Garden.assertData();if(!Settings.matchesSaved() || !this.same(stage.before,this.snapshot()))throw Error('changed');};
      verifyLocal();
      if (stage.mode==='sync') {
        const check=await this.relay('PUT',{revision:stage.peer.revision,data:stage.candidate},stage.peer,verifyLocal);
        if (!this.same(stage.candidate,check.data)) throw Error('relay-data');
        // If local data changed while the relay committed, stop without applying
        // the old preview locally. The relay retains the merged copy for retry.
        this.apply(stage.before,stage.candidate);
        localStorage.setItem(this.common,this.text(this.snapshot()));
      } else {
        // A deliberate restore of his own file overrides a deletion marker for any
        // habit the file brings back, and the override travels to the other device
        // on the next sync instead of being stripped there.
        if (stage.returned && stage.returned.length) {
          const at=Date.now();
          const revived=stage.returned.map(id=>({id, at, rev:Storage.nextRev(stage.before.core.deleted, stage.candidate.core.deleted), revived:true}));
          stage.candidate.core.deleted=Storage.mergedMarkers(stage.candidate.core.deleted,revived);
        }
        if(stage.mode==='cloud-read')await window.HabitsReleaseSync.confirmRead(stage.peer,verifyLocal);
        if(stage.oldLocal&&!window.HabitsReleaseSync.sameLocal(stage.oldLocal))throw Error('stale');
        this.apply(stage.before,stage.candidate);
        if(stage.oldLocal){await window.HabitsReleaseSync.imported(stage.oldLocal);this.refreshReleaseMigration?.();}
      }
      this.dialog.close(); UI.closeSettings();
      if (stage.badMinutes) UI.toast(`${stage.badMinutes===1?'مدة مقدرة واحدة':'مدة مقدرة في '+stage.badMinutes+' عادات'} غير صالحة، مُسحت فقط.`, 'info');
      UI.toast('حُفظت البيانات والنسخة السابقة محفوظة.','success');
    } catch (e) {
      if(e.message==='garden-data'){Garden.reportDataBlock();return;}
      this.dialog.querySelector('#p6DataResult').textContent=e.message==='changed'?'تغيّرت البيانات أثناء المعاينة. افتح معاينة جديدة.':(window.HabitsReleaseSync?.message(e.message) || 'تعذّر إكمال الحفظ.');
      this.dialog.querySelector('#p6Cancel').disabled=false;
    } finally {this.committing=false;}
  }
};

const StablePolicies = {
  // Half-open [start, end), using local calendar dates even across midnight.
  bounds(h,d) {
    const from=DateUtils.parse(d),to=DateUtils.parse(d);
    const a=h.windowFrom.split(':').map(Number),b=h.windowTo.split(':').map(Number);
    if (h.windowFrom>h.windowTo) to.setDate(to.getDate()+1);
    from.setHours(a[0],a[1],0,0);to.setHours(b[0],b[1],0,0);
    return [+from,+to];
  },
  slot(h,now) {
    const today=DateUtils.format(now),days=[Flex.shift(today,-1),today];
    for (const key of days) {const [start,end]=this.bounds(h,key);if (+now>=start && +now<end) return {date:DateUtils.parse(key),key,open:true};}
    return {date:DateUtils.parse(today),key:today,open:false};
  },
  windowScheduled(h,now) {const slot=this.slot(h,now);return (slot.open && Habits.isScheduled(h,slot.date)) || Habits.isScheduled(h,now);},
  windowDay(h,now) {const slot=this.slot(h,now);return slot.open && Habits.isScheduled(h,slot.date)?slot.key:DateUtils.format(now);},
  armWindowClock(now=new Date()) {
    clearTimeout(this.windowTimer);
    const t=+now,d=DateUtils.format(now),times=[];
    for (const h of State.habits) if (h.hType==='window') for (const day of [Flex.shift(d,-1),d,Flex.shift(d,1)]) if (Habits.isScheduled(h,DateUtils.parse(day))) times.push(...this.bounds(h,day));
    const next=Math.min(...times.filter(x=>x>t));
    if (Number.isFinite(next)) this.windowTimer=setTimeout(()=>{if(State.currentView!=='garden')Habits._invalidateCache();UI.render();},next-t);
  },
  raises() {const a=Connect.read()?.raises;return Array.isArray(a)?a.filter(v=>v && typeof v.id==='string' && Flex.validDay(v.from) && Flex.validDay(v.week) && Number.isFinite(v.value)):[];},
  rampTarget(h,d) {return this.raises().filter(r=>r.habit===h.id && r.from<=d && (!r.until || d<=r.until)).sort((a,b)=>b.from.localeCompare(a.from) || b.week.localeCompare(a.week))[0]?.value;},
  evaluateRaises(now=new Date()) {
    const today=DateUtils.format(now),start=Habits._weekStart(now),opening=DateUtils.format(start),last=DateUtils.addDays(start,-7),week=DateUtils.format(last),log=this.raises();
    for (const h of State.habits) {
      if (h.hType!=='quant' || h.qMode==='atMost' || !h.ramp || !Flex.validDay(h.rampChecked) || week<=h.rampChecked || log.some(r=>r.habit===h.id && r.week===week)) continue;
      const enrolled=Array.from({length:7},(_,i)=>DateUtils.addDays(last,i)).filter(d=>Habits.existedOn(h,d) && !Habits.isPausedOn(h,DateUtils.format(d)) && !Flex.freezeOn(h,DateUtils.format(d)) && (h.schedule.type==='frequency' || Habits.isScheduled(h,d)));
      const required=h.schedule.type==='frequency'?h.schedule.frequency:enrolled.length;
      const completed=enrolled.filter(d=>{const key=DateUtils.format(d),amount=Habits.getCompletion(h,key);return Habits.quantDone(h,amount,key) && !Habits.isLateRecord(h,key);}).length;
      if (!required || completed<required) continue;
      const before=Habits.targetOn(h,today),value=Math.min(99999,before+h.ramp);
      if (value<=before) continue;
      // Existing logs keep the target that applied when they were recorded.
      const from=Habits.getCompletion(h,today)!==null || Rescue.activeMini(h,today)?Flex.shift(today,1):today;
      const row={id:`${h.id}_${week}`,habit:h.id,week,opening,from,before,value,required,completed,recordedAt:+now};
      if (Connect.write(root=>{const rows=root.raises ||= [];if (rows.some(x=>x.id===row.id)) return false;rows.push(row);return true;})) UI.toast(`ارتفع هدف ${h.name} من ${before} إلى ${value}. يمكنك التراجع من البطاقة.`, 'info');
    }
  },
  stopRaises(h,now=new Date()) {
    if (!this.raises().some(r=>r.habit===h.id && !r.undone)) return false;
    const d=DateUtils.format(now), logged=Habits.getCompletion(h,d)!==null || Rescue.activeMini(h,d);
    return Connect.write(root=>{for(const r of root.raises.filter(r=>r.habit===h.id && !r.undone)) {r.undone=+now;r.until=logged && r.from<=d?d:Flex.shift(d,-1);}return true;});
  },
  undoRaise(h,now=new Date()) {
    const today=DateUtils.format(now),a=this.raises().findLast(r=>r.habit===h.id && !r.undone);
    if (!a) return false;
    const logged=Habits.getCompletion(h,today)!==null || Rescue.activeMini(h,today);
    return Connect.write(root=>{const r=root.raises?.find(x=>x.id===a.id);if (!r || r.undone) return false;r.undone=+now;r.until=logged && r.from<=today?today:Flex.shift(today,-1);return true;});
  },
  raiseHtml(h) {
    const rows=this.raises().filter(a=>a.habit===h.id);
    if (!rows.length) return '';
    const last=rows.at(-1);
    return `<div class="release-check" data-p6-raise><b>سجل تعديل الهدف</b><p><bdi>${last.before} → ${last.value}</bdi> بعد <bdi>${last.completed} / ${last.required}</bdi> أيام مؤهلة في الأسبوع الذي بدأ <bdi>${last.week}</bdi>. من <bdi>${last.from}</bdi>.</p>${last.undone?'<p>تم التراجع مع حفظ الأيام المسجّلة.</p>':`<button type="button" class="chip" data-p6-undo-raise="${escapeAttr(h.id)}">تراجع عن آخر رفع</button>`}</div>`;
  }
};

const Analytics = {
  // المزاج مقابل الإنجاز: متوسط نسبة إنجاز اليوم في أيام المزاج الجيد (4-5) والمتوسط (3) والصعب (1-2)
  moodStats() {
    const groups = { good: [], mid: [], low: [] };
    Object.keys(State.moods).forEach(ds => {
      const date = DateUtils.parse(ds);
      let sched = 0, done = 0;
      State.habits.forEach(h => { if (Habits.countsOn(h, date)) { sched++; if (Habits.isDoneOn(h, ds)) done++; } });
      if (!sched) return;
      const m = State.moods[ds];
      groups[m >= 4 ? 'good' : m === 3 ? 'mid' : 'low'].push(done / sched);
    });
    const avg = (arr) => arr.length ? Math.round(arr.reduce((s, x) => s + x, 0) / arr.length * 100) : null;
    return { total: Object.keys(State.moods).length, good: { n: groups.good.length, pct: avg(groups.good) }, mid: { n: groups.mid.length, pct: avg(groups.mid) }, low: { n: groups.low.length, pct: avg(groups.low) } };
  },
  weeklyInsights(reference) {
    const today = reference instanceof Date && !isNaN(reference) ? reference : new Date();
    const days = [];
    const weekStart = Habits._weekStart(today);
    const todayIndex = (today.getDay() + 1) % 7;
    let thisWeekDone = 0, thisWeekTotal = 0, lastWeekDone = 0, lastWeekTotal = 0;
    for (let i = 0; i < 7; i++) {
      const date = DateUtils.addDays(today, i - todayIndex);
      const future = i > todayIndex;
      const dateStr = DateUtils.format(date);
      let scheduled = 0, done = 0;
      if (!future) State.habits.forEach(h => {
        if (Habits.countsOn(h, date)) {
          scheduled++;
          if (Habits.isDoneOn(h, dateStr)) done++;
        }
      });
      thisWeekDone += done;
      thisWeekTotal += scheduled;
      days.push({ date: dateStr, label: WEEKDAY_LABELS[date.getDay()], value: scheduled ? Math.round((done/scheduled)*100) : null, done, scheduled, future, isToday: i === todayIndex });
    }
    for (let i = -7; i < 0; i++) {
      const date = DateUtils.addDays(today, i - todayIndex);
      const dateStr = DateUtils.format(date);
      State.habits.forEach(h => {
        if (Habits.countsOn(h, date)) {
          lastWeekTotal++;
          if (Habits.isDoneOn(h, dateStr)) lastWeekDone++;
        }
      });
    }
    const thisPct = thisWeekTotal ? Math.round((thisWeekDone/thisWeekTotal)*100) : null;
    const lastPct = lastWeekTotal ? Math.round((lastWeekDone/lastWeekTotal)*100) : null;
    const trend = thisPct === null || lastPct === null ? null : thisPct - lastPct;
    const peakDay = days.reduce((p, c) => c.value !== null && (p === null || c.value > p.value) ? c : p, null);
    return { days, thisPct, lastPct, trend, peakDay, thisWeekDone, thisWeekTotal, lastWeekDone, lastWeekTotal, at: DateUtils.format(today), from: DateUtils.format(weekStart), through: DateUtils.format(DateUtils.addDays(weekStart, 6)), prevFrom: DateUtils.format(DateUtils.addDays(weekStart, -7)), prevThrough: DateUtils.format(DateUtils.addDays(weekStart, -1)) };
  },
  topHabits(limit) {
    return State.habits.map(h => {
      const streak = Habits.calculateStreak(h);
      const strength = Habits.calculateStrength(h);
      return { habit: h, streak, strength };
    }).sort((a, b) => b.streak.current - a.streak.current).slice(0, limit || 5);
  },
  // متجه الـ60 يوماً لكل عادة مرة واحدة: 0 = خارج الحساب، 1 = منجز، 2 = غير منجز
  // (كان كل زوج يعيد حساب كل شي: 1225 زوجاً × 60 يوماً مع 50 عادة)
  _dayVector(h, dates) {
    return dates.map(d => !Habits.countsOn(h, d.date) ? 0 : (Habits.isDoneOn(h, d.str) ? 1 : 2));
  },
  correlations() {
    if (STABILIZE_OPT_IN) return this.observedPairs();
    const habits = State.habits.filter(h => h.hType !== 'negative');
    if (habits.length < 2) return [];
    const today = new Date();
    const dates = [];
    for (let i = 0; i < 60; i++) { const date = DateUtils.addDays(today, -i); dates.push({ date, str: DateUtils.format(date) }); }
    const vecs = habits.map(h => this._dayVector(h, dates));
    const pairs = [];
    for (let i = 0; i < habits.length; i++) {
      for (let j = i + 1; j < habits.length; j++) {
        const corr = this.computeCorrelation(vecs[i], vecs[j]);
        if (corr !== null && Math.abs(corr) > 0.3) pairs.push({ a: habits[i], b: habits[j], value: corr });
      }
    }
    return pairs.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 5);
  },
  observedPairs() {
    const habits=State.habits.filter(h=>h.hType!=='negative'),today=new Date(),dates=[];
    for(let i=1;i<=60;i++) {const date=DateUtils.addDays(today,-i);dates.push({date,str:DateUtils.format(date)});}
    const values=habits.map(h=>this._dayVector(h,dates)),out=[];
    for(let a=0;a<habits.length;a++) for(let b=a+1;b<habits.length;b++) {
      let n=0,both=0,onlyA=0,onlyB=0,neither=0;
      for(let i=0;i<dates.length;i++) {
        const x=values[a][i],y=values[b][i];if(!x || !y) continue;
        n++;if(x===1 && y===1) both++;else if(x===1) onlyA++;else if(y===1) onlyB++;else neither++;
      }
      if (n<14 || Math.min(both+onlyA,both+onlyB,onlyA+neither,onlyB+neither)<3) continue;
      const value=(both*neither-onlyA*onlyB)/Math.sqrt((both+onlyA)*(both+onlyB)*(neither+onlyA)*(neither+onlyB));
      out.push({a:habits[a],b:habits[b],value,n,both,onlyA,onlyB,neither});
    }
    return out.sort((x,y)=>Math.abs(y.value)-Math.abs(x.value)).slice(0,5);
  },
  moodTally() {
    const today=DateUtils.todayStr(),groups=[{n:0,done:0,total:0},{n:0,done:0,total:0},{n:0,done:0,total:0}];
    for(const [d,m] of Object.entries(State.moods)) {
      if (!Flex.validDay(d) || d>=today) continue;
      const eligible=State.habits.filter(h=>Habits.countsOn(h,DateUtils.parse(d)));
      if (!eligible.length) continue;
      const g=groups[m<=2?0:m===3?1:2];g.n++;g.total+=eligible.length;g.done+=eligible.filter(h=>Habits.isDoneOn(h,d)).length;
    }
    return groups;
  },
  computeCorrelation(v1, v2) {
    let n = 0, both = 0, only1 = 0, only2 = 0, neither = 0;
    for (let k = 0; k < v1.length; k++) {
      if (!v1[k] || !v2[k]) continue;
      n++;
      const d1 = v1[k] === 1, d2 = v2[k] === 1;
      if (d1 && d2) both++;
      else if (d1) only1++;
      else if (d2) only2++;
      else neither++;
    }
    if (n < 10) return null;
    if (both + only1 < 3 || both + only2 < 3) return null;
    const numerator = (both * neither) - (only1 * only2);
    const denom = Math.sqrt((both + only1) * (both + only2) * (neither + only1) * (neither + only2));
    if (denom === 0) return 0;
    return numerator / denom;
  }
};

// Art-only: assignment v1 is fixed to these four slots. A later art set must
// not change the mapping for existing bed IDs. Nothing here is persisted.
// Garden growth stages: the thresholds, the stage names and the index lookup.
// Art-only and read-only: nothing here is persisted, and the arrays are only
// ever read. Kept out of app.js so the stage rule has one editable home; the
// build inlines this module at its marker, so the release stays one app.js.
const GardenStage = {
  thresholds:[0,1,7,21,45,90],
  labels:['بذرة','نبتة','شتلة','شجرة يافعة','شجرة مكتملة','شجرة ظل'],
  index(n) {return this.thresholds.findLastIndex(min=>min<=n);},
};
const GardenArt = {
  stages:GardenStage.thresholds,
  labels:GardenStage.labels,
  species:['نخلة','سنط','سدر','تبلدي'],
  speciesV1(id) {
    let h=2166136261;
    for (const c of id) h=Math.imul(h^c.charCodeAt(0),16777619);
    return h&3;
  },
  stage(n) {return GardenStage.index(n);},
  soil:'<path class="garden-soil" d="M8 61q16-6 36-6t36 6m-57 4h42"/>',
  // All silhouettes share a virtual 88 by 70 box and sit on the same soil.
  // Canopy shapes are distinct without colour; size, root and branch count
  // distinguish successive stages within a species.
  crowns:[
    'M44 25C32 12 19 11 6 21c15-3 24 2 36 8C35 13 37 7 43 3c0 9 4 15 4 23 5-10 18-16 31-12-13 3-21 9-30 15 11-6 23-4 30 4-11-4-20-4-31 1-12-5-20-3-30 1 6-8 14-11 27-10Z',
    'M5 28c3-7 9-9 16-8 1-6 9-9 17-7 4-8 18-6 21-1 10-3 17 3 18 7 6 0 10 4 9 8-5 6-17 5-23 3-7 4-15 2-20-1-7 4-17 4-23 1-7 3-12 2-15-2Z',
    'M13 30c-6-7-2-16 7-17 2-9 12-11 20-7 6-7 18-5 22 3 10-2 19 7 14 16 6 7-3 16-13 13-6 6-16 5-20 0-7 7-17 6-21 0-7 1-11-3-9-8Z',
    'M8 27c-2-4 4-9 13-6 0-6 8-10 15-7 2-7 10-9 17-5 7-3 13 2 13 7 10-1 16 3 15 8-2 6-15 8-20 4-4 6-13 7-18 2-4 6-14 6-18 2-8 5-15 1-17-5Z'
  ],
  light:[
    'M44 27C31 19 22 18 13 23c14-1 20 4 31 8-6-10-6-18-1-23 0 8 4 15 4 20 6-7 15-13 25-12-11 4-18 10-24 15 9-4 17-2 24 2-9-2-16-1-25 3Z',
    'M10 28c5-5 11-7 17-5 4-5 10-5 16-3 6-5 13-6 18-1 7-2 13 2 16 6-7 3-12 2-19 0-6 3-13 5-19 1-10 3-17-1-29 2Z',
    'M16 25c-2-6 5-10 10-8 2-6 8-6 15-3 6-5 13-4 18 2 8-1 12 2 12 8 0 6-9 7-13 4-4 4-10 4-15 1-7 4-14 4-16 0-5 2-11 0-11-4Z',
    'M11 27c0-3 5-4 12-3 3-4 10-4 15-3 3-4 10-6 15-2 5-2 11 0 12 5 6-2 12 0 14 2-5 4-12 3-18 1-5 4-12 2-16-1-4 3-11 3-17 1-6 2-14 2-17 0Z'
  ],
  trunks:[
    'M40 58c5-14 6-23 4-32l5-1c2 11 1 23-4 33Z',
    'M40 58l1-15-12-13 4-2 11 10 12-12 4 3-12 15 2 14Z',
    'M40 58l1-12-13-11 3-4 12 9 2-13 4 1 1 12 10-7 3 3-13 11 1 11Z',
    'M33 58c5-9 4-16 3-22l-13-8 4-3 13 8 5-12 4 1-1 11 14-9 3 4-14 11c-1 6 1 12 5 19Z'
  ],
  accents:[[20,24,32,21,40,13,50,17,63,20,68,29],[19,23,29,18,40,19,49,13,61,17,72,22],[20,25,28,16,39,15,50,11,61,18,68,27],[18,26,27,23,37,19,49,14,60,23,71,24]],
  symbol(id,body) {return `<symbol id="${id}" viewBox="0 0 88 70">${this.soil}<g class="garden-silhouette">${body}</g></symbol>`;},
  canopy(species) {return `<path class="garden-canopy" d="${this.crowns[species]}"/><path class="garden-canopy-light" d="${this.light[species]}"/>`;},
  leaves(species,n) {
    const xy=this.accents[species];
    return Array.from({length:n},(_,i)=>{
      const x=xy[2*i], y=xy[2*i+1]+(i%2===0?10:-4);
      return `<path class="garden-accent" style="opacity:var(--garden-leaf-${i+1},1)" d="M${x-5} ${y+1}q4-6 10-2q-3 6-10 2Z"/>`;
    }).join('');
  },
  sprite() {
    const legacy='<path class="garden-stem" d="M44 57V34q0-17 14-21"/><path class="garden-leaf" d="M44 36C25 37 17 26 17 14c15 0 26 7 27 22Zm1-8C47 13 60 7 74 9c-2 13-14 21-29 19Z"/>';
    let art=this.symbol('gardenLegacy',legacy)+this.symbol('gardenGrowth0','<ellipse class="garden-canopy" cx="44" cy="52" rx="6.7" ry="4.4" transform="rotate(-27 44 52)"/>')+
      this.symbol('gardenGrowth1','<path class="garden-stem" d="M44 57q2-9 1-16"/><path class="garden-canopy garden-sprout-left" d="M45 48c-10 1-14-6-15-12 9 0 15 5 15 12Z"/><path class="garden-canopy" d="M45 43c1-7 7-12 14-12-1 8-7 12-14 12Z"/>')+
      this.symbol('gardenCycleEnd','<path class="garden-cycle-arc" d="M59 32a17 17 0 1 0-7 13"/><path class="garden-cycle-arc" d="M50 38l7 4"/>');
    for (let s=0;s<this.species.length;s++) {
      const trunk=`<path class="garden-trunk" d="${this.trunks[s]}"/>`;
      const group=(transform,content)=>`<g transform="${transform}">${content}</g>`;
      const foliage=this.canopy(s)+this.leaves(s,6);
      art+=this.symbol(`gardenGrowth${s}-2`,group('translate(22 26) scale(.5 .55)',trunk+foliage));
      art+=this.symbol(`gardenGrowth${s}-3`,group('translate(14 12) scale(.68 .8)',trunk+foliage));
      art+=this.symbol(`gardenGrowth${s}-4`,group('translate(6 8) scale(.87 .87)',trunk+foliage));
      art+=this.symbol(`gardenGrowth${s}-5`,'<path class="garden-roots" d="M31 57q8-5 12-8m4 2q9 5 14 6"/>'+group('translate(0 12) scale(1 .72)',this.canopy(s))+trunk+foliage);
    }
    return `<svg width="0" height="0" class="garden-sprite" aria-hidden="true" focusable="false">${art}</svg>`;
  },
  draw(species=null,stage=0,loss=0,ended=false) {
    const symbol=species===null?'gardenLegacy':ended?'gardenCycleEnd':stage<2?`gardenGrowth${stage}`:`gardenGrowth${species}-${stage}`;
    return `<svg class="garden-art" viewBox="0 0 88 70" aria-hidden="true" focusable="false"${species===null?'':` data-garden-species="${species}" data-garden-loss="${loss}" data-garden-stage="${stage}"${ended?' data-garden-ended':''}`}><use href="#${symbol}"/></svg>`;
  }
};

// Prospective recording-game policy. Lock a single announced civil date AND
// time convention before enabling. No first-run clock, counters or writes.
const GARDEN_ACTIVATION = null;
const GardenCycle = {
  day(d) {return typeof d==='string' && ItemHistory.validDay(d);},
  obj(v) {return Boolean(v && typeof v==='object' && !Array.isArray(v));},
  get(v,k) {return this.obj(v) && Object.hasOwn(v,k)?v[k]:undefined;},
  fields(obj,span) {return this.obj(obj)?Object.keys(obj).filter(d=>this.day(d) && (!span || d<=span)):[];},
  activation(policy, zone) {
    if (!this.day(policy?.day) || !policy?.zone || !zone || !Number.isFinite(policy?.announcedAt) || policy.announcedAt<=0) return null;
    // Accept IANA aliases only when they resolve to the same civil convention.
    const canonical=z=>new Intl.DateTimeFormat('en',{timeZone:z}).resolvedOptions().timeZone;
    try {return canonical(policy.zone)===canonical(zone) && policy.announcedAt<=+DateUtils.parse(policy.day)?policy.day:null;} catch (_) {return null;}
  },
  calendar(today, from, now) {
    // Bounded after long installs/restores. The skipped interval is unknown;
    // no staged penalty may jump across the bound.
    const rows=[];
    for (let i=0;i<=731;i++) {
      const d=DateUtils.addDays(DateUtils.parse(today),-i), day=DateUtils.format(d);
      if (day<from) break;
      const closed=i>1 || i===1 && now.getHours()>=12;
      rows.push({day,weekday:d.getDay(),age:i,closed});
    }
    return rows.reverse();
  },
  // Fold only classified evidence. A closed unknown never counts or bridges.
  // It may conceal the end of a previous cycle, so a mark cannot in general
  // reconstruct the old cycle's age. Seven newly proven gaps can anchor one.
  fold(before, entries) {
    let age=before, seen=before>0, gaps=0, returned=false, ended=false;
    for (const event of entries) {
      if (event==='mark') {
        seen=true;
        if (ended) age=1;
        else if (age!==null) age++;
        returned=!ended && gaps>0;
        gaps=0;ended=false;
      } else if (event==='unknown' && seen) {
        age=null;gaps=0;returned=false;ended=false;
      } else if (Number.isInteger(event) && event>0 && seen && !ended) {
        returned=false;
        gaps=Math.min(7,gaps+event);
        if (gaps===7) {ended=true;age=0;}
      }
    }
    return {age,gaps,returned:age!==null && returned,ended};
  },
  // A date-only schedule edit cannot establish the rule for that same date.
  // Do not accept an invented legacy creation epoch or a core/journal mismatch.
  nativeBirth(raw,life,now) {
    const first=life?.schedules?.[0];
    return this.day(first?.from) && Boolean(StatsDecision.scheduleKey(first.value)) &&
      Number.isFinite(life.born) && Number.isFinite(raw.createdAt) && life.born>=raw.createdAt &&
      life.born<=now && DateUtils.format(new Date(life.born))===first.from;
  },
  epochs(raw,life,now,today) {
    const rows=life?.schedules;
    if (!Array.isArray(rows) || !rows.length || rows.length>4096 ||
        !rows.every((e,i)=>this.day(e?.from) && e.from<=today && StatsDecision.scheduleKey(e.value) && (!i || e.from>=rows[i-1].from)) ||
        StatsDecision.scheduleKey(rows.at(-1).value)!==StatsDecision.scheduleKey(raw.schedule)) return [];
    const born=this.nativeBirth(raw,life,now);
    return (born?rows:rows.slice(1)).map(r=>({day:r.from,schedule:r.value}));
  },
  bed(raw,flex,track,connected,rescue,rows,unavailable,today,now,travel) {
    const uncertainDays=new Set(unavailable);
    const read=(v,k)=>this.get(v,k), absentOr=(o,key,p)=>!Object.hasOwn(o,key)||p(o[key]);
    const life=read(read(track,'life'),raw.id), native=this.nativeBirth(raw,life,now);
    // Never-used optional journals are absent in a clean native profile.
    // Restore already saves all four envelopes together. Legacy/unproven
    // lifetimes cannot use missing optional history as negative evidence,
    // and JSON corruption (including literal null) is not a missing key.
    if (native) {
      if (flex===undefined) flex={};
      if (connected===undefined) connected={};
      if (rescue===undefined) rescue={};
    }
    const scopeOK=p=>p.scope==='all' || p.scope==='selected' && Array.isArray(p.habits) && p.habits.every(id=>typeof id==='string');
    const toDay=v=>DateUtils.format(new Date(v));
    const first=Number.isFinite(raw.createdAt) && raw.createdAt>0 && raw.createdAt<=now?toDay(raw.createdAt):null;
    const fr=read(read(flex,'rows'),raw.id) ?? {}, rr=read(rescue,raw.id) ?? {};
    const freezes=read(fr,'freezes') ?? {}, recoveries=read(fr,'recoveries') ?? {};
    const pauses=raw.pauses ?? [], periods=read(flex,'periods') ?? [], actions=read(connected,'actions') ?? [];
    const week=actions.filter?.(e=>e?.type==='week' && e.habit===raw.id) ?? [];
    const validPause=p=>Array.isArray(p) && this.day(p[0]) && (p[1]===null || this.day(p[1]) && p[1]>=p[0]);
    const validPeriod=p=>p && ['vacation','sick'].includes(p.kind) && scopeOK(p) && this.day(p.effective) && this.day(p.end) && p.effective<=p.end && (!p.ended || this.day(p.ended));
    const validWeek=e=>this.day(e.start) && this.day(e.end) && e.start<=e.end && (!e.until || this.day(e.until));
    const ready=Boolean(first && [flex,track,connected,rescue,fr,rr,freezes,recoveries].every(o=>this.obj(o)) &&
      absentOr(flex,'rows',v=>this.obj(v)) && absentOr(track,'life',v=>this.obj(v)) &&
      ['checks','completions','minis'].every(k=>absentOr(raw,k,v=>this.obj(v))) &&
      absentOr(rr,'days',v=>this.obj(v)) && absentOr(rr,'urges',Array.isArray) &&
      Array.isArray(pauses) && pauses.every(validPause) && Array.isArray(periods) && periods.every(validPeriod) &&
      Array.isArray(actions) && actions.every(a=>this.obj(a) && typeof a.type==='string' && typeof a.habit==='string') && week.every(validWeek) &&
      (!raw.revivedAt || this.day(raw.revivedAt) && raw.revivedAt<=today));
    if (!ready) return {state:new Map(rows.filter(r=>r.age>0).map(r=>[r.day,r.closed?'unknown':'pending'])),protectedToday:false};
    const ownPeriods=periods.filter(p=>p.scope==='all' || p.habits.includes(raw.id));
    const covers=d=>ownPeriods.some(p=>p.effective<=d && d<=p.end && (!p.ended || d<=p.ended)) || week.some(e=>e.start<=d && d<=e.end && (!e.until || d<=e.until));
    const active=new Set([first,...this.fields(raw.completions,today),...this.fields(raw.minis,today),...this.fields(rr.days,today)]);
    if (raw.revivedAt) active.add(raw.revivedAt);
    let uncertainActivity=false;
    for (const e of rr.urges || []) {
      if (!this.day(e?.day)) uncertainActivity=true;
      else if (!e.deleted && e.day<=today) active.add(e.day);
    }
    for (const [d,e] of Object.entries(recoveries)) if (d<=today && this.day(d)) {
      if (!(e && e.source==='morning-recovery' && Number.isFinite(e.at) && e.at>0)) uncertainActivity=true;
      else {
        // Flex is written before the checklist's delayed core save. Both
        // active AND superseded recovery rows make absence unprovable here.
        // A matching saved item mark still wins for that item.
        uncertainDays.add(d);
        if (!e.superseded) active.add(d);
      }
    }
    const activity=[...active].sort(), epochs=this.epochs(raw,life,now,today);
    const fixedNow=['daily','weekly'].includes(raw.schedule?.type);
    let ai=0, si=-1, protectedToday=false;
    const state=new Map();
    for (const row of rows) {
      const d=row.day;
      while (ai+1<activity.length && activity[ai+1]<=d) ai++;
      while (si+1<epochs.length && epochs[si+1].day<=d) si++;
      const left=activity[ai], epoch=epochs[si], s=epoch?.schedule;
      const periodActive=covers(d);
      const protectedNow=periodActive || pauses.some(p=>p[0]<=d && (p[1]===null || p[1]>=d));
      const at=read(freezes,d);
      // A recent saved event can rule out inactivity protection. The lack of
      // such an event cannot prove historical freeze, non-freeze or a gap.
      const hasRecentEvidence=left<=d && +DateUtils.parse(d)-+DateUtils.parse(left)<30*86400000;
      const savedFreeze=at && ['manual','auto'].includes(at.source) && Number.isFinite(at.at) && at.at>0;
      if (!row.age) {protectedToday=Boolean(protectedNow || savedFreeze);continue;}
      if (travel.some(([start,end])=>start<=d && d<=end)) state.set(d,row.closed?'unknown':'pending');
      else if (protectedNow || savedFreeze || raw.completions?.[d]==='skipped') state.set(d,'neutral');
      else if (fixedNow && s?.type==='weekly' && epoch.day!==d && !s.days.includes(row.weekday)) state.set(d,'neutral');
      else if (!row.closed) state.set(d,'pending'); // grace is not a gap or an unknown historical day
      else if (!fixedNow || d<=first || !s || !['daily','weekly'].includes(s.type) || epoch.day===d || uncertainActivity || !hasRecentEvidence || at!==undefined || uncertainDays.has(d)) state.set(d,'unknown');
      else state.set(d,'gap');
    }
    return {state,protectedToday};
  },
  index(rows,state,from) {
    // Compress the per-bed negatives once. Leaves replay runs between their
    // own sparse, positive evidence, not individual historical dates.
    const dates=rows.map(x=>x.day), lookup=new Map(dates.map((d,i)=>[d,i]));
    const runs=[];
    dates.forEach((d,i)=>{
      const kind=state.get(d);
      if (kind!=='unknown' && kind!=='gap') return;
      const last=runs.at(-1);
      if (last?.kind===kind && last.last+1===i) last.last=i;
      else runs.push({kind,first:i,last:i});
    });
    return {runs,lookup,start:dates[0]||from,truncated:Boolean(dates[0] && dates[0]>from),pending:dates.findLast(d=>state.get(d)==='pending')};
  },
  item(days, shared) {
    if (!days.length) return null;
    const {runs,lookup,start,truncated}=shared;
    const pre=days.filter(d=>d<start).length;
    const positives=days.map(d=>lookup.get(d)).filter(Number.isInteger).sort((a,b)=>a-b);
    function* sequence(){
      if (truncated && pre>0) yield 'unknown';
      let i=0;
      for (const run of runs) {
        let begin=run.first;
        while (positives[i]<begin) {yield 'mark';i++;}
        while (positives[i]<=run.last) {
          if (positives[i]>begin) yield run.kind==='unknown'?'unknown':positives[i]-begin;
          yield 'mark';begin=positives[i++]+1;
        }
        if (begin<=run.last) yield run.kind==='unknown'?'unknown':run.last-begin+1;
      }
      while (i<positives.length) {yield 'mark';i++;}
    }
    return {...this.fold(pre,sequence()),pending:Boolean(shared.pending && !days.includes(shared.pending) && days.some(d=>d<shared.pending))};
  }
};

// The garden projects saved evidence. It never uses the checklist UI's inferred marks.
const Garden = {
  openBeds:new Set(), openedOnce:false, query:'', list:false, model:new Map(), history:null,
  unavailable:'ما في تأشير محفوظ للبند',
  object(v) {return v && typeof v==='object' && !Array.isArray(v) ? v : {};},
  word(s) {return String(s).normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي');},
  date(v) {return typeof v==='string' && ItemHistory.validDay(v);},
  valid(day,today) {return day<=today && this.date(day);},
  neutral(saved,flex,day) {
    if (!saved) return '';
    const freeze=flex.rows && Object.hasOwn(flex.rows,saved.id) ? flex.rows[saved.id]?.freezes?.[day] : null;
    if (freeze && ['auto','manual'].includes(freeze.source) && Number.isFinite(freeze.at) && freeze.at>0) return 'تجميد محفوظ';
    if (Array.isArray(flex.periods) && flex.periods.some(p=>p && ['vacation','sick'].includes(p.kind) && this.date(p.effective) && this.date(p.end) && p.effective<=day && day<=p.end && (!p.ended || (this.date(p.ended) && day<=p.ended)) && (p.scope==='all' || (Array.isArray(p.habits) && p.habits.includes(saved.id))))) return 'راحة مخططة';
    if (Array.isArray(saved.pauses) && saved.pauses.some(p=>Array.isArray(p) && this.date(p[0]) && p[0]<=day && (p[1]===null || (this.date(p[1]) && p[1]>=day)))) return 'توقّف محفوظ';
    return '';
  },
  policy() {
    // Synthetic integration tests run only on an isolated loopback origin.
    return location.hostname==='127.0.0.1' && window.__habitsGardenFixture===true && window.__habitsGardenPolicy?
      window.__habitsGardenPolicy:GARDEN_ACTIVATION;
  },
  clockKey(now=new Date()) {
    return this.policy()?`${DateUtils.format(now)}:${Number(now.getHours()>=12)}:${Intl.DateTimeFormat().resolvedOptions().timeZone}`:'';
  },
  travel:[], calendarSeen:null,
  observeZone(zone,today) {
    if (!zone) return this.travel;
    const before=this.calendarSeen;
    if (before && before.zone!==zone) {
      // Two local calendars may cross midnight at different instants. Keep
      // the whole observed transition range out of the game, across tab
      // visibility/return, without storing a new profile field.
      const days=[before.day,today].sort(), start=StatsDecision.shift(days[0],-1), end=StatsDecision.shift(days[1],1);
      const last=this.travel.at(-1);
      if (last && start<=last[1]) {last[0]=start<last[0]?start:last[0];last[1]=end>last[1]?end:last[1];}
      else this.travel.push([start,end]);
    }
    this.calendarSeen={zone,day:today};return this.travel;
  },
  journalKeys() {return [Flex.key,TrustedBadges.key,Connect.key,Rescue.key];},
  snapshot(raw = ItemHistory.raw()) {
    if (Storage._locked) return null;
    const saved=raw;
    if (saved===null) return [];
    try {
      const payload=JSON.parse(saved);
      // Use the loader's version default for old records, without applying or saving it.
      if (!payload || (Number(payload.schemaVersion)||SCHEMA_VERSION)>SCHEMA_VERSION || !Array.isArray(payload.habits)) return null;
      const unique=new Map();
      for (const h of payload.habits) {
        if (typeof h?.id!=='string' || !/^[a-zA-Z0-9_-]+$/.test(h.id)) continue;
        unique.set(h.id,unique.has(h.id)?null:h);
      }
      return [...unique.values()].filter(Boolean);
    } catch (_) {return null;}
  },
  definitions(raw) {
    // Match the editor's active list shape. Never manufacture an ID for a doubtful definition.
    if ((HABIT_TYPES.includes(raw.hType) && raw.hType!=='normal') || !Array.isArray(raw.items)) return {checklist:false,items:[],ambiguous:false};
    const names=new Set(), items=[], savedIds=ItemHistory.itemsOf(raw);
    for (const entry of raw.items) {
      const name=typeof entry?.name==='string'?entry.name.trim().slice(0,40):'';
      if (!name || names.has(name)) continue;
      names.add(name);
      if (savedIds.get(entry.id)===name) items.push({id:entry.id,name,word:this.word(name)});
      if (names.size===12) break;
    }
    return {checklist:names.size>0,items,ambiguous:items.length!==names.size};
  },
  // Equal double reads reject an observed torn set; they are not a commit
  // token. The native restore marker and same-tab pending flag guard known
  // incomplete writes. Across tabs, the projector separately vetoes date-
  // only schedule transitions and both phases of journal-first Flex recovery.
  capture(active) {
    const keys=active?[STORAGE_KEY,...this.journalKeys()]:[STORAGE_KEY,Flex.key];
    try {
      const marker=localStorage.getItem(ReleaseData.txn);
      if (marker!==null) {
        // The five-key rollback marker carries the last committed exact core.
        // A malformed marker does not authorize interpreting mixed live keys.
        let before;
        try {before=JSON.parse(marker);} catch (_) {}
        const core=GardenCycle.get(before,STORAGE_KEY);
        const flex=GardenCycle.get(before,Flex.key);
        return {values:[typeof core==='string'||core===null?core:this.lastCore,typeof flex==='string'?flex:null],unsettled:true};
      }
      const first=keys.map(k=>localStorage.getItem(k)), second=keys.map(k=>localStorage.getItem(k));
      if (localStorage.getItem(ReleaseData.txn)!==null) return {values:[this.lastCore,null],unsettled:true};
      if (first.some((v,i)=>v!==second[i])) return {values:[second[0],null],unsettled:true};
      this.lastCore=second[0];
      return {values:second,unsettled:active && Storage._savePending};
    } catch (_) {return null;}
  },
  project(policy=this.policy(), now=new Date()) {
    if (Storage._locked) {this.lastCore=undefined;return null;}
    const today=DateUtils.format(now);
    const zone=policy?Intl.DateTimeFormat().resolvedOptions().timeZone:null;
    const travel=this.observeZone(zone,today);
    const activation=GardenCycle.activation(policy,zone);
    const from=activation && activation<=today?activation:null;
    const intake=this.capture(Boolean(from));
    if (!intake || intake.values[0]===undefined) return null;
    const saved=this.snapshot(intake.values[0]);if(!saved)return null;
    const parse=value=>{try {return value===null?undefined:typeof value==='string'?JSON.parse(value):null;} catch (_) {return null;}};
    const [savedFlex,tracks,connected,rescue]=intake.values.slice(1).map(parse);
    const flex=this.object(savedFlex);
    const coverage=from && !intake.unsettled?{from,now:+now,rows:GardenCycle.calendar(today,from,now),savedFlex,tracks,connected,rescue,travel}:null;
    const uncertain=Boolean(policy && (!activation || intake.unsettled));
    let malformed=0;
    const beds=[];
    for(const raw of saved) {
      try {beds.push(this.projectRow(raw,flex,today,coverage,uncertain));}
      catch (_) {malformed++;}
    }
    return {beds,malformed};
  },
  projectRow(raw,flex,today,coverage=null,uncertain=false) {
    const {checklist,items,ambiguous}=this.definitions(raw);
    const itemDays=new Map(items.map(item=>[item.id,[]])), unavailable=new Set(), malformedDays=new Set();
    // Normalize the itemless subject only to reuse the unchanged strength measure.
    // No normalization of checklist marks or mutation of State survives this render.
    const habit=checklist?null:Storage.normalizeHabit(raw);
    if (habit && !Number.isFinite(+new Date(habit.createdAt))) throw new Error("invalid saved creation date");
    const name=typeof raw.name==='string'&&raw.name.trim()?raw.name:'عادة';
    const completions=this.object(raw.completions);
    if(checklist) {
      const checked=new Set();
      for (const [day,ids] of Object.entries(this.object(raw.checks))) {
        if (!this.valid(day,today)) continue;
        if (!Array.isArray(ids)) {malformedDays.add(day);continue;}
        const distinct=new Set(ids);let attributable=false;
        for(const id of distinct) {
          const days=itemDays.get(id);
          if (days) {days.push(day);attributable=true;}
          else unavailable.add(day);
        }
        if (attributable) checked.add(day);
      }
      for (const [day,status] of Object.entries(completions)) if (status==='completed' && this.valid(day,today) && !checked.has(day)) unavailable.add(day);
    }
    const todayStatus=completions[today];
    const confirmed=habit && (todayStatus==='completed' || (typeof todayStatus==='number' && Number.isFinite(todayStatus))) && Habits.dayState(habit,today)==='done';
    const cycles=new Map(), neutral=this.neutral(raw,flex,today);
    let protectedToday=false;
    if (checklist && coverage) {
      const c=coverage, days=GardenCycle.bed(raw,c.savedFlex,c.tracks,c.connected,c.rescue,c.rows,new Set([...unavailable,...malformedDays]),today,c.now,c.travel);
      protectedToday=days.protectedToday;
      const shared=GardenCycle.index(c.rows,days.state,c.from);
      for (const item of items) cycles.set(item.id,GardenCycle.item(itemDays.get(item.id),shared));
    }
    return {id:raw.id,name,habit,checklist,ambiguous,items,itemDays,unavailable,raw,flex,today,confirmed,cycles,uncertain,
      neutral:neutral || (protectedToday?'حوض محمي':''),species:checklist?GardenArt.speciesV1(raw.id):null,word:this.word(name)};
  },

  reloadRequired:false,
  canUseData() {return State.currentView!=='garden' || Storage.representsSavedCore() && Settings.matchesSaved();},
  assertData() {if (!this.canUseData()) throw Error('garden-data');},
  allowData() {if(this.canUseData())return true;this.reportDataBlock();return false;},
  reportDataBlock() {
    if (State.currentView!=='garden') return;
    if (Storage.matchesAppliedCore() && Settings.matchesSaved()) {UI.toast('انتظر لحد ما يتحفظ التعديل الحالي، وبعدها جرّب تاني.','info');return;}
    const dialog=ReleaseData.dialog;
    if(dialog?.open)dialog.close();
    if(UI.el('packsOverlay')?.classList.contains('active'))UI.closePacks(false);
    UI.closeSettings(false);
    this.reloadRequired=true;this.render();document.getElementById('gardenReload')?.focus();
  },
  root() {return document.getElementById('gardenView');},
  dialog() {return document.getElementById('gardenHistory');},
  render() {
    const policy=this.policy();
    this.renderedClock=this.clockKey();
    const other=document.getElementById('otherView');
    const prevFocus=document.activeElement;
    const key=prevFocus?.closest('#gardenView') ? {id:prevFocus.id,habit:prevFocus.dataset.gardenHabit,item:prevFocus.dataset.gardenItem||'',role:prevFocus.matches('[data-garden-tree]')?'tree':prevFocus.dataset.gardenGo||'bed'} : null;
    const cursor=key?.id==='gardenSearch'?[prevFocus.selectionStart,prevFocus.selectionEnd]:null;
    const projection=this.project(policy);
    this.model=new Map((projection?.beds||[]).map(b=>[b.id,b]));
    for (const id of this.openBeds) if (projection && !this.model.has(id)) this.openBeds.delete(id);
    if (!this.openedOnce && this.model.size) {this.openBeds.add(projection.beds[0].id);this.openedOnce=true;}
    other.innerHTML=`<section id="gardenView" aria-labelledby="gardenTitle">
      <header class="garden-intro"><div><h2 id="gardenTitle">حديقة عاداتك</h2><p>اضغط الشجرة لفتح السجل.</p>${policy&&GardenCycle.day(policy.day)?`<p class="garden-game-note">من <bdi dir="ltr">${policy.day}</bdi>: الدورة والإجمالي: أيام بتأشير محفوظ، ما أيام العمل. الإجمالي والسجل بيبقوا.</p>`:''}</div>${this.art()}</header>
      ${GardenArt.sprite()}
      ${this.reloadRequired?`<div class="garden-reload"><p role="status">${Storage._savePending?'اتحفظت بيانات أحدث في تبويب تاني، وفي تعديل هنا لسه ما اتحفظ. إعادة التحميل حتتجاهل التعديل دا.':'اتحفظت بيانات أحدث في تبويب تاني. أعد تحميل الصفحة قبل ما تنتقل من الحديقة.'}</p><button type="button" id="gardenReload" class="rh-control">${Storage._savePending?'إعادة التحميل وتجاهل التعديل':'إعادة التحميل'}</button></div>`:''}
      ${projection?.malformed?'<p class="garden-coverage" role="status">في بيانات عادة محفوظة ما قدرنا نعرضها.</p>':''}
      ${this.model.size?`<div class="garden-tools"><label for="gardenSearch">ابحث باسم الحوض أو البند</label><div class="garden-search-row"><input type="search" id="gardenSearch" class="text-input" dir="auto" autocomplete="off" value="${escapeAttr(this.query)}" placeholder="اسم الحوض أو البند"><button type="button" id="gardenClear" class="rh-control">مسح البحث</button></div><button type="button" id="gardenLayout" class="rh-control" aria-pressed="${this.list}">عرض قائمة</button></div><div id="gardenResultCount" role="status" aria-live="polite" aria-atomic="true"></div><div id="gardenMatches" hidden></div><div id="gardenBeds" class="garden-beds${this.list?' is-list':''}">${projection.beds.map(b=>this.bed(b)).join('')}</div>`:`<p class="garden-empty">${projection && !projection.malformed?'ما في عادات في الحديقة لسه.':'السجل المحفوظ غير متاح للعرض.'}</p>`}
    </section>`;
    if(this.model.size) this.search();
    const next=key?.id ? document.getElementById(key.id) : key?.habit ? this.focusTarget(key) : null;
    next?.focus({preventScroll:true});
    if (cursor && next) next.setSelectionRange(...cursor);
    if (this.dialog()?.open) this.paintHistory();
  },
  art() {return GardenArt.draw();},
  label(n,one,two,many) {return n===1?one:n===2?two:`${n} ${many}`;},
  itemCount(n) {return this.label(n,'بند واحد','بندان',n<=10?'بنود':'بندًا');},
  dayCount(n) {return n===0 ? this.unavailable : this.label(n,'يوم واحد مسجّل','يومان مسجّلان',n<=10?'أيام مسجّلة':'يومًا مسجّلًا');},
  meta(b) {return b.checklist?(b.items.length?this.itemCount(b.items.length):'بنود غير متاحة'):'';},
  bed(b) {
    const open=this.openBeds.has(b.id);
    return `<details class="garden-bed" data-garden-habit="${escapeAttr(b.id)}"${open?' open':''}><summary data-garden-bed data-garden-habit="${escapeAttr(b.id)}"><span class="garden-bed-icon" aria-hidden="true">⌄</span><span class="garden-bed-name">حوض <bdi>${escapeHtml(b.name)}</bdi></span><span class="garden-meta">${this.meta(b)}${b.checklist?` <span>${GardenArt.species[b.species]}</span>`:''}${b.neutral?` <span class="garden-neutral">${b.neutral}</span>`:''}</span></summary><div class="garden-bed-body">${open?this.trees(b):''}</div></details>`;
  },
  trees(b) {
    return `<div class="garden-grid">${b.checklist ? b.items.map(item=>this.tree(b,item)).join('') : this.tree(b,null)}</div>${b.ambiguous?'<p class="garden-coverage">بعض البنود ما عندها معرّف محفوظ واضح.</p>':''}${b.unavailable.size?'<p class="garden-coverage">في أيام أو تأشيرات قديمة ما قدرنا ننسبها لبند.</p>':''}`;
  },
  strength(b) {
    try {return `قوة ${arDigits(Habits.calculateStrength(b.habit))}٪`;}
    catch (_) {return 'قوة العادة غير متاحة.';}
  },
  tree(b,item) {
    const id=`gardenInfo-${b.id}:${item?.id||''}`,days=item?(b.itemDays.get(item.id)||[]):[],today=item?days.includes(b.today):b.confirmed;
    const cycle=item?b.cycles.get(item.id):null;
    const unknown=item && (cycle?.age===null || b.uncertain && days.length>0);
    const showCycle=Boolean(cycle && !unknown && days.length);
    const count=days.length, stage=GardenArt.stage(showCycle && !cycle.ended?cycle.age:count);
    const loss=showCycle?(cycle.returned?1:Math.min(cycle.gaps,6)):0;
    const ended=showCycle && cycle.ended;
    const n=x=>`<bdi dir="ltr">${x.toLocaleString('ar-u-nu-arab')}</bdi>`;
    const cycleState=unknown?'unknown':ended?'ended':showCycle?'active':'growth';
    const cycleValue=unknown?'غير مؤكدة':ended?'انتهت':showCycle?n(cycle.age):'';
    const cycleMetric=`<span class="garden-cycle garden-metric" data-garden-cycle="${cycleState}"${showCycle&&!ended?` data-garden-cycle-age="${cycle.age}"`:''}>${cycleValue?`الدورة <strong>${cycleValue}</strong>`:''}</span>`;
    const gap=showCycle && !ended && cycle.gaps>0 && !cycle.returned && !b.neutral;
    const stageText=ended?'':`<span class="garden-stage-name">${count===0?this.unavailable:gap?'بلا تأشير محفوظ':GardenArt.labels[stage]}</span>`;
    const returned=showCycle && !ended && cycle.returned;
    const extra=gap?`<span class="sr-only">فرص بلا تأشير محفوظ: ${n(cycle.gaps)}. ${GardenArt.labels[stage]}.</span>`:returned?'<span class="sr-only">رجعت الغرسة.</span>':'';
    const protectedNotice=b.neutral?` <span class="garden-neutral" data-garden-protection>${b.neutral}</span>`:'';
    const pendingNotice=cycle?.pending && !b.neutral?'<span class="garden-pending" data-garden-pending>أمس قيد المراجعة</span>':'';
    const value=item?`<span class="garden-metrics">${cycleMetric} <span class="garden-total garden-metric">الإجمالي <strong>${n(count)}</strong><span class="sr-only"> يومًا بتأشير محفوظ</span></span></span>${stageText}${extra}${protectedNotice}${pendingNotice}<span class="garden-history-cue" aria-hidden="true">السجل <span>‹</span></span>`:this.strength(b);
    return `<button type="button" class="garden-tree" data-garden-tree data-garden-habit="${escapeAttr(b.id)}" data-garden-item="${escapeAttr(item?.id||'')}" aria-haspopup="dialog" aria-label="سجل ${escapeAttr(item?.name||b.name)}" aria-describedby="${escapeAttr(id)}">${item?GardenArt.draw(b.species,stage,loss,ended):this.art()}<bdi class="garden-tree-label">${escapeHtml(item?.name||b.name)}</bdi><span id="${escapeAttr(id)}" class="garden-tree-value"${item?` data-garden-count="${count}"`:''}>${value}${today?' <b class="garden-today">تم اليوم</b>':''}</span></button>`;
  },
  detail(id) {return this.root()?.querySelector(`.garden-bed[data-garden-habit="${CSS.escape(id)}"]`);},
  summary(id) {return this.detail(id)?.querySelector('summary');},
  treeButton(id,item='') {return this.detail(id)?.querySelector(`[data-garden-tree][data-garden-item="${CSS.escape(item)}"]`);},
  focusTarget(key) {
    const {habit,item,role}=key;
    const result=(role==='match-bed'||role==='match-item')&&this.root()?.querySelector(`[data-garden-go="${role}"][data-garden-habit="${CSS.escape(habit)}"][data-garden-item="${CSS.escape(item)}"]`);
    return result || (role==='tree'&&this.treeButton(habit,item)) || this.summary(habit) || document.getElementById('gardenSearch') || document.querySelector('.nav-item[data-view="garden"]');
  },
  toggleBed(node) {
    const b=this.model.get(node.dataset.gardenHabit);if (!b || !node.isConnected) return;
    const body=node.querySelector('.garden-bed-body');
    if (node.open) {this.openBeds.add(b.id);if(!body.firstChild) body.innerHTML=this.trees(b);}
    else {this.openBeds.delete(b.id);body.replaceChildren();}
  },
  search() {
    const matches=document.getElementById('gardenMatches');if(!matches)return;
    const root=this.root(), query=this.word(this.query.trim());
    root.querySelector('#gardenClear').disabled=!this.query;
    matches.hidden=!query;
    if (!query) {matches.replaceChildren();root.querySelector('#gardenResultCount').textContent=`${this.model.size} من الأحواض`;return;}
    let hits=0,beds=0;
    const groups=[];
    for(const b of this.model.values()) {
      const bedHit=b.word.includes(query),items=b.items.filter(item=>item.word.includes(query));
      if(!bedHit&&!items.length)continue;
      beds++;hits+=items.length;
      const id=escapeAttr(b.id), name=escapeHtml(b.name);
      groups.push(`<li><button type="button" class="garden-match" data-garden-go="match-bed" data-garden-habit="${id}" data-garden-item=""><bdi>${name}</bdi><span>${this.meta(b)}</span><span>افتح الحوض</span></button>${items.length?`<ul>${items.map(item=>`<li><button type="button" class="garden-match" data-garden-go="match-item" data-garden-habit="${id}" data-garden-item="${escapeAttr(item.id)}"><bdi>${escapeHtml(item.name)}</bdi><span>حوض <bdi>${name}</bdi></span><span>${this.dayCount((b.itemDays.get(item.id)||[]).length)}</span></button></li>`).join('')}</ul>`:''}</li>`);
    }
    root.querySelector('#gardenResultCount').textContent=beds?`نتائج البحث: ${beds} من الأحواض، ${hits} من البنود`:'ما في نتيجة للبحث.';
    matches.innerHTML=groups.length?`<ul aria-label="نتائج البحث">${groups.join('')}</ul>`:'';
  },
  go({gardenHabit:id,gardenItem:item}) {
    const node=this.detail(id);if(!node)return;
    node.open=true;this.toggleBed(node);
    const target=item?this.treeButton(id,item):this.summary(id);
    target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest'});
  },
  openHistory({gardenHabit:id,gardenItem:item}) {
    const b=this.model.get(id);
    if (!b || (b.checklist && !b.items.some(x=>x.id===item)) || this.dialog().open || document.getElementById('lockOverlay').classList.contains('active')) return;
    this.history={id,item,top:document.scrollingElement.scrollTop,month:''};
    this.paintHistory();this.dialog().showModal();
    document.getElementById('gardenHistoryScroll').scrollTop=0;
  },
  datesFor(b,item) {
    const rows=new Map(),put=(day,text)=>{if(this.valid(day,b.today)){const a=rows.get(day)||[];a.push(text);rows.set(day,a);}};
    if (item) {
      for(const day of b.itemDays.get(item.id)||[]) put(day,'تأشير محفوظ للبند');
      for(const day of b.unavailable) if (!rows.has(day)) put(day,this.unavailable); else put(day,'في تأشير آخر ما قدرنا ننسبه لبند.');
    } else if (b.raw) {
      for(const [day,value] of Object.entries(this.object(b.raw.completions))) {
        if (!this.valid(day,b.today)) continue;
        if (typeof value==='number' && Number.isFinite(value)) put(day,`القيمة المسجّلة: ${value} (وحدة التسجيل وقتها غير مؤكّدة)`);
        else if (value==='skipped') put(day,Habits._skipIsFree(b.habit,day)?'يوم راحة':'تخطٍّ مسجّل');
        else if (value==='completed') put(day,'إكمال مسجّل');
        else if (value==='slipped') put(day,'زلّة مسجّلة');
        else if (['partial','incomplete',false].includes(value)) put(day,'تسجيل غير مكتمل');
      }
      for(const [day,values] of Object.entries(this.object(b.raw.logs))) if (Array.isArray(values)) {
        // Legacy -1 placeholders and malformed payload entries carry no recording time.
        const timed=values.filter(stamp=>Number.isFinite(stamp) && stamp>0 && stamp<=Date.now()).length;
        if (timed) put(day,`تسجيلات بوقت محفوظ: ${timed}`);
      }
      for(const [day,stamp] of Object.entries(this.object(b.raw.minis))) if(Number.isFinite(stamp)&&stamp>0) put(day,'نسخة الدقيقتين مسجّلة');
    }
    const freezes=b.raw && b.flex.rows && Object.hasOwn(b.flex.rows,b.raw.id)?b.flex.rows[b.raw.id]?.freezes:null;
    for(const day of Object.keys(this.object(freezes))) if (this.valid(day,b.today) && this.neutral(b.raw,b.flex,day)) put(day,this.neutral(b.raw,b.flex,day));
    for(const day of [...rows.keys(),b.today]) {
      const label=this.neutral(b.raw,b.flex,day);
      if (label && !rows.get(day)?.includes(label)) put(day,label);
    }
    return [...rows].sort(([a],[b])=>b.localeCompare(a));
  },
  paintHistory() {
    const s=this.history, b=s&&this.model.get(s.id);
    const item=s?.item&&b?.items.find(x=>x.id===s.item);
    const fields=['gardenHistoryName','gardenHistorySummary','gardenHistoryMonth','gardenHistoryRows'].map(x=>document.getElementById(x));
    const [name,summary,month,rows]=fields;
    if (!b || (s.item && !item) || (!s.item && b.checklist)) {name.textContent='السجل غير متاح';summary.textContent='';month.hidden=true;rows.replaceChildren();return;}
    name.textContent=item?`${item.name} · حوض ${b.name}`:b.name;
    summary.textContent=item?this.dayCount((b.itemDays.get(item.id)||[]).length):this.strength(b);
    const dates=this.datesFor(b,item), months=[...new Set(dates.map(([d])=>d.slice(0,7)))];
    if(!months.includes(s.month))s.month=months[0]||'';
    month.hidden=months.length<2;
    month.firstElementChild.innerHTML=months.map(m=>`<option value="${m}"${m===s.month?' selected':''}>${ItemHistory.monthLabel(m)}</option>`).join('');
    rows.innerHTML=dates.length?`<ul>${dates.filter(([d])=>d.startsWith(s.month)).map(([d,entries])=>`<li><time datetime="${d}"><bdi dir="ltr">${d}</bdi></time><span>${entries.map(escapeHtml).join('، ')}</span></li>`).join('')}</ul>`:`<p>${item?this.unavailable:'ما في تسجيل محفوظ للعادة.'}</p>`;
  },
  closeHistory() {if(this.dialog()?.open)this.dialog().close();},
  restoreFocus() {
    const s=this.history;this.history=null;
    if (!s || State.currentView!=='garden' || document.getElementById('lockOverlay').classList.contains('active')) return;
    this.focusTarget({role:'tree',habit:s.id,item:s.item})?.focus({preventScroll:true});
    document.scrollingElement.scrollTop=s.top;
  }
};


const Achievements = {
  _lastCheck: 0,
  _buildCtx() {
    // المصداقية (حكم المجلس): كل مقاييس الإنجازات تستبعد التسجيل المزروع (خُتم بعد 48+ ساعة من نهاية يومه)
    const total = Habits.totalCompletions(true);
    const bestStreak = Habits.bestStreakAcross(true);
    const el = Habits.earlyLateCompletes();
    const perfect = Habits.perfectDayStats(true);
    return {
      habitsCount: State.habits.length,
      // «بدأت تسجل فيها»: إكمال حقيقي في يوم مجدول (حكم المجلس: نشاط حقيقي لا زرع)
      habitsStarted: State.habits.filter(h => Object.keys(h.completions).some(d => Habits.isDoneOn(h, d) && Habits.isScheduled(h, DateUtils.parse(d)) && !Habits.isLateRecord(h, d))).length,
      // إصلاح: استخدام أطول سلسلة (best) بدل الحالية فقط
      maxStreak: bestStreak.best,
      totalCompletions: total.total,
      totalSkips: total.skips,
      totalJournals: Habits.totalJournals(),
      maxStrength: Habits.maxStrength(),
      perfectDays: perfect.count,
      resistedTotal: Habits.resistedDays(true),
      quantTotal: Habits.quantDoneDays(true),
      adherence30: Habits.adherence30(),
      comebacks: Habits.comebacks(),
      earlyCompletes: el.early,
      lateCompletes: el.late
    };
  },
  check(force) {
    if (TRACKS_OPT_IN) {TrustedBadges.check();return;}
    // إصلاح: تحديد نداء الفحص الثقيل (مرة كل 3 ثوانٍ كحد أقصى)
    const now = Date.now();
    if (!force && now - this._lastCheck < 3000) return;
    this._lastCheck = now;
    const ctx = this._buildCtx();
    const newlyUnlocked = [];
    ACHIEVEMENTS.forEach(a => {
      if (!a.retired && !State.unlockedAchievements.has(a.id) && a.check(State, ctx)) {
        State.unlockedAchievements.add(a.id);
        newlyUnlocked.push(a);
      }
    });
    if (newlyUnlocked.length > 0) {
      Storage.saveNow();
      if (newlyUnlocked.length > 3) UI.showAchievement(`🏆 فتحت ${newlyUnlocked.length} إنجازات`, newlyUnlocked.map(a => a.title).join('، '));
      else newlyUnlocked.forEach((a, index) => {
        setTimeout(() => UI.showAchievement(`🏆 ${a.title}`, a.desc || 'أحسنت!'), index * 800);
      });
    }
  },
  getAll() {
    if (TRACKS_OPT_IN) return TrustedBadges.getAll();
    const ctx = this._buildCtx();
    return ACHIEVEMENTS.filter(a => !a.retired || State.unlockedAchievements.has(a.id)).map(a => ({
      ...a,
      unlocked: State.unlockedAchievements.has(a.id) || (!a.retired && a.check(State, ctx)),
      cur: a.metric ? Math.min(ctx[a.metric] || 0, a.goal) : null
    }));
  }
};

// إصلاح كامل لوحدة المشاركة:
// 1) فاصلة مفقودة بين الدوال (خطأ نحوي يوقف السكربت كله)
// 2) متغير streak غير معرّف داخل share
// 3) fetch(dataURL) محجوب بسياسة CSP — استُبدل بـ toBlob مباشرة
const ShareImage = {
  generate(habit) {
    const streak = Habits.calculateStreak(habit);
    const strength = Habits.calculateStrength(habit);
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#1a1a2e');
    grad.addColorStop(1, '#16213e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 1080, Math.random() * 1080, Math.random() * 80 + 40, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#8E8E93';
    ctx.font = '600 36px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('عاداتي برو', 540, 120);
    ctx.fillStyle = '#fff';
    ctx.font = '800 64px -apple-system, sans-serif';
    ctx.fillText(habit.name.length > 25 ? habit.name.substring(0, 25) + '…' : habit.name, 540, 240);
    ctx.fillStyle = '#FF9500';
    ctx.font = '900 320px -apple-system, sans-serif';
    ctx.fillText(String(streak.current), 540, 600);
    ctx.fillStyle = '#fff';
    ctx.font = '600 56px -apple-system, sans-serif';
    ctx.fillText('🔥 يوم متتالي', 540, 700);
    ctx.font = '500 32px -apple-system, sans-serif';
    ctx.fillStyle = '#8E8E93';
    ctx.fillText(`أطول سلسلة: ${streak.best}    •    قوة العادة: ${strength}%`, 540, 800);
    ctx.font = '400 28px -apple-system, sans-serif';
    ctx.fillText(DateUtils.formatArabic(new Date()), 540, 920);
    ctx.fillStyle = '#48484A';
    ctx.font = '500 24px -apple-system, sans-serif';
    ctx.fillText('متتبع العادات الاحترافي', 540, 980);
    return canvas;
  },
  share(habit) {
    if (!habit) return;
    const streak = Habits.calculateStreak(habit);
    let canvas;
    try { canvas = this.generate(habit); } catch(e) { UI.toast('تعذر إنشاء الصورة', 'error'); return; }
    canvas.toBlob(async (blob) => {
      if (!blob) { UI.toast('تعذر إنشاء الصورة', 'error'); return; }
      const fallback = () => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `streak-${habit.name}.png`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        UI.toast('تم حفظ الصورة ✓', 'success');
      };
      let file = null;
      try { file = new File([blob], `streak-${habit.name}.png`, { type: 'image/png' }); } catch(e) {}
      if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `سلسلة ${habit.name}`, text: `${streak.current} يوم متتالي! 🔥` });
        } catch(e) { /* أُلغيت المشاركة من المستخدم */ }
      } else {
        fallback();
      }
    }, 'image/png');
  },
  shareWithCelebration(habit) {
    Feedback.celebrate();
    Feedback.playSound('achievement');
    this.share(habit);
  }
};

/* ============================================================
06 - الواجهة (UI): كل دوال العرض
الرأس والفلاتر والقائمة وبطاقة العادة | التركيز | الإحصائيات | الحديقة | الإنجازات
المحرر | التفاصيل (خريطة حرارية، آخر الأيام، الملاحظات) | الإعدادات | قائمة الإجراءات | الفرز
القاعدة: دوال UI تعرض فقط، وكل المنطق في Habits
============================================================ */
// ---- تصدير تذكيرات العادة إلى تقويم الهاتف (.ics): تذكير النظام يوصل حتى والتطبيق مقفول ----
const Ics = {
  esc(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); },
  // قاعدة التكرار حسب جدول العادة
  rrule(h) {
    const s = h.schedule, DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    if (s.type === 'weekly') return 'FREQ=WEEKLY;BYDAY=' + s.days.map(d => DAY[d]).join(',');
    if (s.type === 'interval') return 'FREQ=DAILY;INTERVAL=' + s.interval;
    if (s.type === 'monthdays') return 'FREQ=MONTHLY;BYMONTHDAY=' + s.monthDays.map(d => d === 32 ? -1 : d).join(',');
    return 'FREQ=DAILY'; // يومية، وعدد مرات بالأسبوع: تذكير يومي والمستخدم يتجاهله في الأيام الزائدة
  },
  fmt(d) { return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); },
  build(h) {
    const now = new Date();
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Habits Pro//AR', 'CALSCALE:GREGORIAN'];
    // العادة «كل N أيام» تبدأ من يوم البداية المخزّن، وغيرها من اليوم
    let startDay = h.schedule.type === 'interval' ? DateUtils.parse(h.schedule.anchor) : new Date(now);
    // أول حدث يجب أن يقع في يوم مجدول فعلاً (وإلا بعض التقاويم تضيف حدثاً زائداً في يوم البداية)
    for (let i = 0; i < 62 && !Habits.isScheduled(h, startDay); i++) startDay = DateUtils.addDays(startDay, 1);
    Habits.orderedSavedReminders(h).forEach((t, i) => {
      const hh = t.slice(0, 2), mm = t.slice(3, 5);
      lines.push('BEGIN:VEVENT',
        'UID:' + h.id + '-r' + i + '@habits-pro',
        'DTSTAMP:' + stamp,
        'DTSTART:' + this.fmt(startDay) + 'T' + hh + mm + '00',
        'DURATION:PT10M',
        'RRULE:' + this.rrule(h),
        'SUMMARY:' + this.esc('عاداتي برو: ' + h.name),
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + this.esc(h.name), 'TRIGGER:PT0M', 'END:VALARM',
        'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  },
  download(h) {
    if (!h.reminders || !h.reminders.length) return false;
    const blob = new Blob([this.build(h)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'habit-' + h.id + '.ics';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }
};

// ---- تثبيت التطبيق (PWA) ----
const Install = {
  _evt: null,
  standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; },
  ios() { return /iphone|ipad|ipod/i.test(navigator.userAgent); },
  steps() {
    return this.ios()
      ? 'في سفاري: اضغط زر المشاركة (المربع والسهم)، ثم «إضافة إلى الشاشة الرئيسية».'
      : 'من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';
  },
  init() {
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this._evt = e; UI.renderInstall(); });
    window.addEventListener('appinstalled', () => { this._evt = null; UI.renderInstall(); UI.toast('تم تثبيت التطبيق ✓', 'success'); });
  },
  async prompt() {
    if (this._evt) {
      const e = this._evt; this._evt = null;
      try { e.prompt(); await e.userChoice; } catch (err) {}
      UI.renderInstall();
    } else {
      UI.toast(this.steps(), 'info');
    }
  }
};

/* قفل بالرقم السري: محلي بالكامل. الرقم يُحفظ مشفّراً (SHA-256 مع ملح) في الجهاز فقط ولا يتزامن.
   يحمي من الفضول العابر، وليس تشفيراً للبيانات نفسها. */
const Lock = {
  KEY: 'loopHabitTracker.pin',
  mode: 'unlock', first: '', fails: 0, until: 0, hiddenAt: 0,
  supported() { return !!(window.crypto && crypto.subtle); },
  _rec() { try { return JSON.parse(localStorage.getItem(this.KEY) || 'null'); } catch (e) { return null; } },
  enabled() { return !!this._rec(); },
  async _hash(pin, salt) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin));
    return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, '0')).join('');
  },
  async _set(pin) {
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(8))).map(x => x.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(this.KEY, JSON.stringify({ salt, h: await this._hash(pin, salt) }));
  },
  async _check(pin) { const r = this._rec(); return !!r && (await this._hash(pin, r.salt)) === r.h; },
  open(mode) {
    if(mode==='unlock'){Garden.closeHistory();ItemHistory.close();document.getElementById('releaseKeyDialog')?.close();document.getElementById('p6DataPreview')?.close();}
    this.mode = mode; this.first = '';
    const t = { unlock: 'أدخل الرقم السري', set: 'اختر رقماً سرياً (4 إلى 6 أرقام)', disable: 'أدخل الرقم الحالي لإلغاء القفل' }[mode];
    UI.el('lockTitle').textContent = t; UI.el('lockMsg').textContent = '';
    UI.el('lockInput').value = '';
    UI.el('lockCancel').style.display = mode === 'unlock' ? 'none' : '';
    UI.el('lockForgot').style.display = mode === 'unlock' ? '' : 'none';
    UI.el('lockOverlay').classList.add('active');
    setTimeout(() => { try { UI.el('lockInput').focus(); } catch (e) {} }, 50);
  },
  close() {
    UI.el('lockOverlay').classList.remove('active'); UI.el('lockInput').value = '';
    if (this.mode !== 'unlock' && UI.el('settingsOverlay').classList.contains('active')) UI.el('lockRow').focus({preventScroll:true});
  },
  async submit() {
    const inp = UI.el('lockInput'), msg = UI.el('lockMsg'), pin = inp.value.trim();
    if (!/^\d{4,6}$/.test(pin)) { msg.textContent = 'الرقم من 4 إلى 6 أرقام'; return; }
    if (Date.now() < this.until) { msg.textContent = 'محاولات كثيرة. انتظر 30 ثانية.'; return; }
    if (this.mode === 'set') {
      if (!this.first) { this.first = pin; inp.value = ''; UI.el('lockTitle').textContent = 'أعد كتابة الرقم للتأكيد'; msg.textContent = ''; return; }
      if (pin !== this.first) { this.first = ''; inp.value = ''; UI.el('lockTitle').textContent = 'اختر رقماً سرياً (4 إلى 6 أرقام)'; msg.textContent = 'الرقمان غير متطابقين. ابدأ من جديد.'; return; }
      await this._set(pin); this.close(); UI.toast('تم تفعيل القفل ✓', 'success'); UI.openSettings(); return;
    }
    if (await this._check(pin)) {
      this.fails = 0;
      if (this.mode === 'disable') { localStorage.removeItem(this.KEY); UI.toast('تم إلغاء القفل', 'info'); }
      this.close(); return;
    }
    inp.value = ''; this.fails++;
    if (this.fails >= 5) { this.fails = 0; this.until = Date.now() + 30000; msg.textContent = 'محاولات كثيرة. انتظر 30 ثانية.'; }
    else msg.textContent = 'الرقم غير صحيح.';
  },
  // نسيت الرقم: يمسح بيانات هذا الجهاز ويرجّع آخر نسخة سحابية. بدون نسخة سحابية المسح نهائي
  async forgot() {
    if (STABILIZE_OPT_IN) {UI.el('lockMsg').textContent='لن نحذف بياناتك أو نلغي القفل دون الرقم السري.';return;}
    const hasKey = typeof Sync !== 'undefined' && !!Sync.get().key;
    if (hasKey) {
      let cloud;
      try { cloud = await Sync.call('GET'); } catch (e) { UI.toast('تحتاج إلى الاتصال بالإنترنت لاستعادة النسخة السحابية.', 'error'); return; }
      if (!cloud || !cloud.exists || !cloud.data || !Array.isArray(cloud.data.habits)) { UI.toast('لم نعثر على نسخة سحابية بمفتاحك. لم نحذف شيئاً.', 'error'); return; }
      if (!confirm('سنحذف بيانات هذا الجهاز ونستعيد آخر نسخة سحابية. ستفقد أي تغييرات لم تُحفظ في السحابة. هل تريد المتابعة؟')) return;
    } else {
      if (!confirm('لا توجد لديك نسخة سحابية. إذا تابعت دون الرقم السري، فستُحذف كل عاداتك من هذا الجهاز نهائياً. هل تريد المتابعة؟')) return;
      if (!confirm('تأكيد أخير: ستُحذف جميع البيانات نهائياً ولا يمكن استعادتها.')) return;
    }
    try { localStorage.removeItem(this.KEY); localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(BACKUP_KEY); } catch (e) {}
    State.habits = []; State.unlockedAchievements = new Set(); State.moods = {}; State.reviews = {}; State.dayNotes = {}; State.archive = []; State.domains = []; State.deleted = [];
    this.close();
    if (hasKey) await Sync.restore(true);
    else { Storage.saveNow(); UI.render(); UI.toast('تم المسح وفك القفل', 'info'); }
    UI.render();
  },
  // يقفل عند الفتح وعند الرجوع للتطبيق بعد دقيقة أو أكثر
  guard() {
    if (this.supported() && this.enabled()) this.open('unlock');
  },
  onVisibility() {
    if (document.hidden) { this.hiddenAt = Date.now(); return; }
    if (this.hiddenAt && Date.now() - this.hiddenAt >= 60000 && this.enabled() && this.mode !== 'set') this.guard();
    this.hiddenAt = 0;
  }
};

const UI = {
  el(id) { return document.getElementById(id); },
  // إصلاح: إزالة الاحتفال التلقائي من كل توست (كان كونفيتي يظهر عند كل حفظ،
  // ويتضاعف مع احتفال الإنجازات)
  toast(msg, type = 'info') {
    const container = this.el('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
    toast.innerHTML = `
      <div class="toast-icon">${icons[type] || icons.info}</div>
      <span class="toast-message">${escapeHtml(msg)}</span>
      <button type="button" class="toast-close" aria-label="إغلاق">✕</button>
    `;
    container.appendChild(toast);
    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => {
      toast.style.animation = 'slide-up-fade 0.3s reverse';
      setTimeout(() => toast.remove(), 300);
    });
    if (type === 'error') Feedback.haptic([30, 50, 30]);
    const duration = type === 'error' ? 4000 : 2500;
    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.animation = 'slide-up-fade 0.3s reverse';
        setTimeout(() => toast.remove(), 300);
      }
    }, duration);
  },
  // إلغاء إكمال عادة كمية: يرجع للجزئي السابق ويعرض «تراجع» لإعادة الإكمال
  quantCompleteToggle(habit, dateStr) {
    const wasDone = Habits.toggleQuantComplete(habit, dateStr);
    if (wasDone) {
      const v = Habits.getCompletion(habit, dateStr);
      const msg = typeof v === 'number' ? `عادت الكمية إلى ${v} / ${Habits.targetOn(habit,dateStr)}` : 'أُلغي الإكمال';
      this.toastWithAction(msg, 'تراجع', () => { Habits.toggleQuantComplete(habit, dateStr); this.render(); if (State.detailHabitId) this.openDetail(State.detailHabitId); }, 'info');
    }
  },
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
    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.animation = 'slide-up-fade 0.3s reverse';
        setTimeout(() => toast.remove(), 300);
      }
    }, 5000);
  },
  showAchievement(title, description) {
    this.toast(`🏆 ${title}`, 'success');
    Feedback.showAchievement();
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification('🏆 إنجاز جديد!', { body: title + (description ? ' - ' + description : '') }); } catch(e) {}
    }
  },
  render() {
    if (State.currentView==='garden') return this.renderGardenView();
    Habits.advanceTargets();
    this.renderHeader();
    this.renderFilters();
    this.renderView(true);
    this.tickTimers();
    this.stackWatch();
    Achievements.check(false);
    if (STABILIZE_OPT_IN) StablePolicies.armWindowClock();
    localizeDigits(document.body);
    snapType(document.body);
  },
  // عند إنجاز عادة مرساة اليوم: ذكّر بالتابعة المنتظرة (يُقارن بلقطة سابقة، فلا يتكرر)
  _doneSnap: null,
  stackWatch() {
    const today = DateUtils.todayStr();
    const now = new Set(State.habits.filter(h => Habits.isDoneOn(h, today)).map(h => h.id));
    const prev = this._doneSnap;
    this._doneSnap = now;
    if (!prev) return;
    const msgs = [];
    now.forEach(id => {
      if (prev.has(id)) return;
      const h = Habits.getById(id); if (!h) return;
      Habits.dependentsOf(h).forEach(d => {
        if (!now.has(d.id) && Habits.isScheduled(d, new Date()) && !Habits.isPaused(d)) msgs.push(d.name + (d.tiny ? ' (ابدأ بـ ' + d.tiny + ')' : ''));
      });
    });
    if (msgs.length) {
      const text = 'بعدها: ' + msgs.join('، ');
      this.toast('🔗 ' + text, 'info');
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) Notifications.show('عاداتي برو 🔔', text);
    }
  },
  renderHeader() {
    this.el('greetingLabel').textContent = DateUtils.greeting();
    const stats = Habits.dailyStats();
    const todayLabel = DateUtils.formatArabic(new Date());
    this.el('headerDate').textContent = todayLabel;
    document.querySelectorAll('.greeting-title').forEach(el => { el.setAttribute('data-keep-type',''); el.style.setProperty('font-size','32px','important'); });
    const heroLabel = document.querySelector('.vi-hero-copy > span');
    if (heroLabel) heroLabel.textContent = `أُنجز اليوم · ${todayLabel}`;
    // «ورق»: عنوان ثابت للشاشة، والمحصّلة رقم واحد «س من ص» بدل نسبة صفر.
    this.el('greetingTitle').textContent = State.habits.length === 0 ? 'أضف عادتك الأولى' : 'عاداتي';
    const scheduledToday = Math.max(stats.scheduled, 0);
    // «ورق»: «٣ من ٧» بأرقام عربية-هندية فقط، بلا كلمات عدد.
    const num=n=>String(n).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
    this.el('statDone').textContent = scheduledToday ? `${num(stats.done)} من ${num(scheduledToday)}` : 'لا عادات مجدولة اليوم';
    this.el('statPending').textContent = stats.pending ? `${num(stats.pending)} عادات متبقية` : 'لا عادات متبقية';
    if(State.currentView==='home') {
      const today=DateUtils.todayStr();let reserve=0, strength=0;
      for(const h of State.habits){
        if(FLEX_OPT_IN && reserve<2) reserve=Math.max(reserve,Flex.available(h,today).credits);
        if(strength<100) strength=Math.max(strength,Habits.calculateStrength(h));
        if(reserve===2 && strength===100)break;
      }
      this.el('viBestFreeze').textContent=progressOutOf(reserve, 2);
      this.el('viMaxStrength').textContent=num(strength)+'٪';
    }
    this.el('statBestStreak').textContent = num(Habits.bestStreakAcross().best);
    const circumference = 2 * Math.PI * 25;
    const offset = circumference - (stats.percent / 100) * circumference;
    this.el('progressRing').style.strokeDashoffset = offset;
    this.el('progressText').textContent = num(stats.percent) + '٪';
  },
  renderFilters() {
    const today = new Date();
    const todayStr = DateUtils.todayStr();
    const counts = { all: 0, today: 0, pending: 0, strong: 0, weak: 0 };
    State.habits.forEach(h => {
      if (Habits.isFrozen(h)) return; // المجمدة خارج العدادات
      counts.all++;
      const scheduled = Habits.isScheduled(h, today);
      const isDone = Habits.isDoneOn(h, todayStr);
      if (scheduled) counts.today++;
      if (scheduled && !isDone && Habits.dayState(h, todayStr) !== 'rest') counts.pending++;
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
  renderView(reconcile = State.currentView !== 'insights') {
    const view = State.currentView;
    if (view!=='home' && (this._weeklyReviewOpener || ['mood','notes'].includes(this._response?.kind))) {
      this._weeklyReviewOpener=null;this._response=null;this._p4Preview=null;this._moodDay=null;this._moodDraft=0;this._moodSaved='';this._noteEdit='';this._noteQuery='';
      this.el('responseOverlay').classList.remove('active');
    }
    if (view !== 'insights') StatsPanel.close();
    if (reconcile && view!=='garden' && FLEX_OPT_IN) Flex.reconcile();
    document.body.dataset.uiView=view;
    const section=this.el('uiSectionHeading');
    if(section) section.textContent=({focus:'التركيز',insights:'إحصائيات',garden:'الحديقة',achievements:'الإنجازات'})[view] || '';
    // «ورق»: عنوان الإحصائيات بحجم عنوان الرئيسية (٣٢px) فوق السطر الرفيع
    if(section && view==='insights'){ section.setAttribute('data-keep-type',''); section.style.setProperty('font-size','32px','important'); }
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
      this.renderList();this.renderFlexHome();this.renderDayNote();
    } else {
      homeView.style.display = 'none';
      otherView.style.display = 'block';
      filters.style.display = 'none';
      fab.style.display = 'none';
      if (view === 'focus') this.renderFocusView();
      else if (view === 'insights') StatsPanel.render();
      else if (view === 'garden') this.renderGardenView();
      else if (view === 'achievements') this.renderAchievementsView();
    }
    document.querySelectorAll('.nav-item').forEach(n => {
      const isActive = n.dataset.view === view;
      n.classList.toggle('active', isActive);
      n.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
  },
  MOODS: ['😞', '🙁', '😐', '🙂', '😄'],
  MOOD_LABELS: ['صعب', 'غير جيد', 'عادي', 'جيد', 'ممتاز'],
  renderMood() {
    const box = this.el('moodCard'); if (!box) return;
    if (State.habits.length === 0) { box.innerHTML = ''; return; }
    const cur = State.moods[DateUtils.todayStr()] || 0;
    box.innerHTML = `<div class="mood-card"><div class="mood-head"><div class="mood-title">كيف مزاجك اليوم؟</div><button type="button" class="mood-open" data-open-mood aria-haspopup="dialog" aria-controls="responseOverlay">المزاج ›</button></div><div class="mood-row" role="radiogroup" aria-label="مزاج اليوم">${[1,2,3,4,5].map(l => `<button type="button" class="mood-btn${cur === l ? ' on' : ''}" data-mood="${l}" role="radio" aria-checked="${cur === l}" aria-label="${this.MOOD_LABELS[l-1]}">${this.moodFaceSvg(l)}<span class="mood-btn-label">${this.MOOD_LABELS[l-1]}</span></button>`).join('')}</div></div>`;
  },
  // Stage 4: one short note per day in the general data, next to the mood.
  // It is not per habit and it is never read as a completion.
  // «ملاحظة اليوم» — هامش على الرئيسية يتفتح لمحرّر، حفظ تلقائي، وأرشيف «كل ملاحظاتك»
  noteDay(offset = 0) { return DateUtils.format(DateUtils.addDays(new Date(), -offset)); },
  // نافذة الإنشاء: النهاردة و٧ أيام ورا، شاملة. القراءة والتعديل بلا حد.
  noteCanCreate(day) { const today = this.noteDay(0), oldest = this.noteDay(7); return day <= today && day >= oldest; },
  noteCount() { const m = State.dayNotes || {}; return Object.keys(m).filter(d => String(m[d] || '').trim()).length; },
  noteCountHtml(n) {
    if (n === 0) return 'مفيش ملاحظات';
    if (n === 1) return 'ملاحظة واحدة';
    if (n === 2) return 'ملاحظتان';
    return `<bdi>${arDigits(n)}</bdi> ${n <= 10 ? 'ملاحظات' : 'ملاحظة'}`;
  },
  noteDateLabel(day) { const d = DateUtils.parse(day); return `${arDigits(d.getDate())} ${MONTHS[d.getMonth()]}`; },
  noteContext(day) {
    const parts = [];
    const mood = State.moods[day] || 0;
    if (mood) parts.push(`مزاج ${this.MOOD_LABELS[mood - 1]}`);
    const date = DateUtils.parse(day);
    let sched = 0, done = 0;
    State.habits.forEach(h => { if (Habits.countsOn(h, date)) { sched++; if (Habits.isDoneOn(h, day)) done++; } });
    if (sched) parts.push(`${arDigits(done)} من ${arDigits(sched)} عادات`);
    return parts.join(' · ');
  },
  renderDayNote() {
    const box = this.el('dayNoteCard'); if (!box) return;
    if (State.habits.length === 0) { box.innerHTML = ''; return; }
    const t = this.noteDay(0), v = State.dayNotes[t] || '';
    const open = this._noteExpanded || !!v;
    const count = this.noteCount();
    const yest = this.noteDay(1), yestHas = !!String(State.dayNotes[yest] || '').trim();
    box.innerHTML = `<div class="note-card">
      <label class="note-label" for="dayNoteInput">ملاحظة اليوم — اختياري</label>
      <textarea class="note-input${open ? '' : ' is-collapsed'}" id="dayNoteInput" maxlength="${DAY_NOTE_MAX}" rows="${open ? 3 : 1}" placeholder="اكتب ملاحظة اليوم…">${escapeHtml(v)}</textarea>
      <div class="note-meta"><span class="note-status" id="dayNoteStatus" role="status">${this._noteSaved ? 'اتحفظت' : 'بتتحفظ لوحدها'}</span><span class="note-count" id="dayNoteCount"><bdi>${arDigits(v.length)}</bdi> من <bdi>${arDigits(DAY_NOTE_MAX)}</bdi></span></div>
      <div class="note-links"><button type="button" class="note-archive" data-open-notes aria-haspopup="dialog" aria-controls="responseOverlay">كل ملاحظاتك</button><span class="note-archive-count" id="noteArchiveCount">${this.noteCountHtml(count)}</span></div>
      <div class="note-foot">بتتحفظ لوحدها. الكتابة للنهاردة و٧ أيام ورا.</div>
    </div>
    ${yestHas ? '' : `<div class="note-card note-yesterday-card">
      <div class="note-label" id="noteYesterdayTitle">أمس</div>
      <button type="button" class="note-yesterday" data-note-yesterday aria-labelledby="noteYesterdayTitle">+ ما كتبتش ملاحظة أمس — تكتبها؟</button>
      <div class="note-foot">أيام الأسبوع كلها بتتفتح، لحد ٧ أيام ورا.</div>
    </div>`}`;
  },
  setDayNote(text, day) {
    const t = day || this.noteDay(0);
    const existing = String(State.dayNotes[t] || '').trim();
    if (!existing && !this.noteCanCreate(t)) { this.toast('الكتابة متاحة للنهاردة و٧ أيام ورا بس.', 'error'); return false; }
    const v = String(text || '').trim().slice(0, DAY_NOTE_MAX);
    if (v) State.dayNotes[t] = v; else delete State.dayNotes[t];
    Storage.save();
    this._noteSaved = true;
    const count = this.el('dayNoteCount');
    if (count && t === this.noteDay(0)) count.innerHTML = `<bdi>${arDigits(v.length)}</bdi> من <bdi>${arDigits(DAY_NOTE_MAX)}</bdi>`;
    const status = this.el('dayNoteStatus');
    if (status) status.textContent = 'اتحفظت';
    const archiveCount = this.el('noteArchiveCount');
    if (archiveCount) archiveCount.innerHTML = this.noteCountHtml(this.noteCount());
    if (this._response && this._response.kind === 'notes') this.repaintNotes();
    return true;
  },
  openNotes(opener) {
    if (State.currentView !== 'home') return;
    this._notesOpener = opener || null;
    this._response = { kind: 'notes' };
    this._noteQuery = ''; this._noteEdit = '';
    this.el('responseTitle').textContent = 'الملاحظات';
    this.el('responseBody').innerHTML = this.notesHtml();
    this.el('responseOverlay').classList.add('active');
    this.el('responseClose').focus();
  },
  notesHtml() {
    const store = State.dayNotes || {};
    const all = Object.keys(store).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && String(store[d] || '').trim()).sort().reverse();
    const q = String(this._noteQuery || '').trim();
    const editDay = this._noteEdit && /^\d{4}-\d{2}-\d{2}$/.test(this._noteEdit) ? this._noteEdit : '';
    const base = all.slice();
    if (editDay && !base.includes(editDay)) base.unshift(editDay);
    const rows = q ? base.filter(d => d === editDay || String(store[d] || '').includes(q) || this.noteDateLabel(d).includes(q)) : base;
    const today = this.noteDay(0);
    const missing = [];
    for (let i = 1; i <= 7; i++) { const d = this.noteDay(i); if (!String(store[d] || '').trim()) missing.push(d); }
    const item = d => {
      const text = String(store[d] || '');
      const editing = this._noteEdit === d;
      const ctx = this.noteContext(d);
      const date = DateUtils.parse(d);
      return `<div class="note-item${editing ? ' editing' : ''}" data-note-day="${d}">
        <div class="note-item-head"><span class="note-item-date"><bdi>${this.noteDateLabel(d)}</bdi> <small>${WEEKDAY_FULL[date.getDay()]}</small></span>${d === today ? '<span class="note-item-today">النهاردة</span>' : ''}</div>
        ${editing
          ? `<textarea class="note-input" id="noteEditInput" maxlength="${DAY_NOTE_MAX}" rows="3">${escapeHtml(text)}</textarea>
             <div class="note-meta"><span class="note-count" id="noteEditCount"><bdi>${arDigits(text.length)}</bdi> من <bdi>${arDigits(DAY_NOTE_MAX)}</bdi></span><button type="button" class="note-done" data-note-save="${d}">تم</button></div>`
          : `<button type="button" class="note-item-text" data-note-edit="${d}">${escapeHtml(text)}</button>`}
        ${ctx ? `<div class="note-item-context">${ctx}</div>` : ''}
      </div>`;
    };
    const empty = q ? `<div class="note-empty">ما في ملاحظة فيها «${escapeHtml(q)}».</div>` : '<div class="note-empty">لسه ما في ملاحظات محفوظة.</div>';
    const missingRow = missing.length ? `<div class="note-missing"><div class="note-missing-title">أيام من آخر أسبوع بلا ملاحظة</div><div class="note-missing-days">${missing.map(d => { const dt = DateUtils.parse(d); return `<button type="button" class="note-missing-day" data-note-start="${d}"><bdi>${this.noteDateLabel(d)}</bdi> ${WEEKDAY_LABELS[dt.getDay()]}</button>`; }).join('')}</div><div class="note-foot">الكتابة متاحة للنهاردة و٧ أيام ورا. أي ملاحظة محفوظة تتقرأ وتتعدّل في أي وقت.</div></div>` : '';
    return `<div class="notes-sheet">
      <button type="button" class="notes-cta" data-note-today>${String(store[today] || '').trim() ? 'عدّل ملاحظة النهاردة' : 'اكتب ملاحظة النهاردة'}</button>
      <div class="notes-search"><input id="noteSearch" class="note-search-input" type="search" inputmode="search" placeholder="دوّر في ملاحظاتك…" value="${escapeAttr(q)}" aria-label="ابحث في الملاحظات"></div>
      ${missingRow}
      <div class="notes-list">${rows.length ? rows.map(item).join('') : empty}</div>
    </div>`;
  },
  repaintNotes() {
    if (!this._response || this._response.kind !== 'notes') return;
    const body = this.el('responseBody'); if (body) body.innerHTML = this.notesHtml();
  },
  noteEditStart(day) {
    if (!this._response || this._response.kind !== 'notes') return;
    const existing = String(State.dayNotes[day] || '').trim();
    if (!existing && !this.noteCanCreate(day)) { this.toast('الكتابة متاحة للنهاردة و٧ أيام ورا بس.', 'error'); return; }
    this._noteEdit = day; this.repaintNotes();
    const input = this.el('noteEditInput'); if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  },
  noteEditSave(day) {
    const input = this.el('noteEditInput'); if (!input) return;
    if (this.setDayNote(input.value, day)) { this._noteEdit = ''; this.repaintNotes(); }
  },
  notesKeys(event) {
    if (!this._response || this._response.kind !== 'notes' || !this.el('responseOverlay').classList.contains('active')) return;
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopImmediatePropagation();
      if (this._noteEdit) { this._noteEdit = ''; this.repaintNotes(); return; }
      this.closeResponse(); return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...this.el('responseOverlay').querySelectorAll('button:not(:disabled),textarea:not(:disabled),input:not(:disabled)')].filter(el => el.getClientRects().length);
    const first = focusable[0], last = focusable[focusable.length - 1], active = document.activeElement;
    if ((event.shiftKey && active === first) || (!event.shiftKey && active === last)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
  },
  setMood(v) {
    const t = DateUtils.todayStr();
    if (State.moods[t] === v) delete State.moods[t]; else State.moods[t] = v;
    Storage.save(); this.renderMood();
    if (TRACKS_OPT_IN) TrustedBadges.check();
  },
  // «المزاج»: وجوه مرسومة بدل الإيموجي — وجه واحد لكل مستوى، خط واحد بألوان «ورق»
  moodFaceSvg(level) { return moodFaceSvg(level); },
  // آخر ٧ أيام: النهاردة و٦ أيام ورا — نفس نافذة التسجيل المسموحة
  moodWeek() {
    const out = [], now = new Date();
    for (let i = 6; i >= 0; i--) {
      const date = DateUtils.addDays(now, -i), key = DateUtils.format(date);
      out.push({ key, label: WEEKDAY_LABELS[date.getDay()], mood: State.moods[key] || 0, today: i === 0 });
    }
    return out;
  },
  // «اللي بيوقفك»: أسباب التخطي المسجّلة آخر ٧ أيام، من نفس قائمة SKIP_LABELS
  moodReasons() {
    const now = new Date(), today = DateUtils.format(now), from = DateUtils.format(DateUtils.addDays(now, -6));
    const counts = new Map();
    State.habits.forEach(h => {
      for (const [d, r] of Object.entries(h.skipReasons || {})) {
        if (d >= from && d <= today && Object.hasOwn(SKIP_LABELS, r)) counts.set(r, (counts.get(r) || 0) + 1);
      }
    });
    return [...counts.entries()].map(([id, n]) => ({ id, label: SKIP_LABELS[id], n })).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'ar'));
  },
  // مدى «مزاجك وإنجازك»: من أول يوم مزاج مسجّل لحد النهاردة، بحد أقصى سنة.
  // مدى الإحصائيات الافتراضي ٧ أيام، وبوابتها ١٤ يوم مسجّل، فما بتتحقق أبداً داخل ٧ أيام.
  moodPatternModel() {
    const today = DateUtils.format(new Date());
    const keys = Object.keys(State.moods).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today).sort();
    const first = keys.length ? keys[0] : today;
    // أيام مغلقة فقط، مثل الإحصائيات: مدى ينتهي عند النهاردة (غير شامل)، فمزاج النهاردة
    // ما يدخل المقارنة ولا البوابة قبل ما يقفل اليوم
    const span = Math.min(366, Math.max(1, Math.round((DateUtils.parse(today) - DateUtils.parse(first)) / 86400000) + 1));
    const s = StatsPanel.snapshot();
    // end = النهاردة (غير شامل)، مثل StatsPanel.range تماماً: آخر يوم في المدى هو أمس
    return StatsDecision.build({ now: Date.now(), today, days: span, end: today, year: span > 90, subjects: s.subjects, flex: s.flex || {}, connected: s.connected || {}, rescue: s.rescue || {} });
  },
  moodPatternBlock() {
    try { return this.moodPatternHtml(StatsPatterns.mood(this.moodPatternModel(), State.moods)); }
    catch (_) { return '<div class="mood-note">ما قدرنا نحسب الأنماط في هذه اللحظة.</div>'; }
  },
  // نفس صياغة الإحصائيات: يوم واحد / يومان / ٣ أيام / ١٤ يومًا
  moodDayCount(n) { return n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? `${arDigits(n)} أيام` : `${arDigits(n)} يومًا`; },
  // كتلة «مزاجك وإنجازك» بنفس أرقام StatsPatterns.mood ونفس نصوصها وبوابتها
  moodPatternHtml(m) {
    if (!m || !m.enough) {
      const short = m ? `أيام المزاج المسجّلة ${this.moodDayCount(m.days)} فقط، وتحتاج ${this.moodDayCount(m.need)}.` : 'ما في أرقام مزاج بعد.';
      return `<div class="mood-pattern-short" data-mood-insufficient>${short}</div><div class="mood-note">وصفي لا سببي: يصف ما تزامن مع المزاج، ولا يقول إن المزاج سببه.</div>`;
    }
    const row = (label, lvl, b) => {
      if (!b.days) return `<div class="mood-row-stat is-empty" data-mood-group="${lvl}" data-mood-empty="true"><span class="mood-row-name"><span class="mood-row-face">${this.moodFaceSvg(lvl)}</span>${label}</span><span class="mood-row-pct">—</span><span class="mood-row-bar" aria-hidden="true"><span style="--w:0%"></span></span><span class="mood-row-days">لا أيام مسجّلة بهذا المزاج</span></div>`;
      const pct = b.pct;
      const small = pct === null ? 'لا أيام مجدولة' : `الالتزام <bdi>${arDigits(pct)}٪</bdi> · ${arDigits(b.done)} من ${arDigits(b.scheduled)}`;
      return `<div class="mood-row-stat" data-mood-group="${lvl}"><span class="mood-row-name"><span class="mood-row-face">${this.moodFaceSvg(lvl)}</span>${label}</span><span class="mood-row-pct">${pct === null ? '—' : `<bdi>${arDigits(pct)}٪</bdi>`}</span><span class="mood-row-bar" aria-hidden="true"><span style="--w:${pct || 0}%"></span></span><span class="mood-row-days"><bdi>${this.moodDayCount(b.days)}</bdi> · ${small}</span></div>`;
    };
    return `<div class="mood-pattern-rows">
      ${row('أيام جيدة (٤–٥)', 5, m.buckets.good)}
      ${row('أيام عادية (٣)', 3, m.buckets.normal)}
      ${row('أيام صعبة (١–٢)', 1, m.buckets.hard)}
    </div><div class="mood-note">وصفي لا سببي: يصف ما تزامن مع المزاج، ولا يقول إن المزاج سببه.</div>`;
  },
  openMood(opener) {
    if (State.currentView !== 'home') return;
    this._moodOpener = opener || null;
    this._response = { kind: 'mood' };
    this._moodDay = DateUtils.todayStr();
    this._moodDraft = State.moods[this._moodDay] || 0;
    this._moodSaved = '';
    this._moodPatternHtml = this.moodPatternBlock();
    this.el('responseTitle').textContent = 'المزاج';
    this.el('responseBody').innerHTML = this.moodScreenHtml();
    this.el('responseOverlay').classList.add('active');
    this.el('responseClose').focus();
  },
  moodScreenHtml() {
    const today = DateUtils.todayStr();
    const day = this._moodDay || today;
    const draft = Number(this._moodDraft) || 0;
    const ar = d => String(DateUtils.formatArabic(d)).replace(/^[^،]*،\s*/, '');
    const dayDate = DateUtils.parse(day);
    const dayTitle = day === today ? `النهاردة — ${WEEKDAY_FULL[dayDate.getDay()]} <bdi>${ar(dayDate)}</bdi>` : `${WEEKDAY_FULL[dayDate.getDay()]} <bdi>${ar(dayDate)}</bdi>`;
    const faces = [1,2,3,4,5].map(l => `<button type="button" class="mood-face-btn${draft === l ? ' on' : ''}" data-mood-pick="${l}" role="radio" aria-checked="${draft === l}" aria-label="${this.MOOD_LABELS[l-1]}">${this.moodFaceSvg(l)}<span class="mood-face-label">${this.MOOD_LABELS[l-1]}</span></button>`).join('');
    const week = this.moodWeek();
    const recorded = week.filter(d => d.mood).length;
    const strip = week.map(d => `<button type="button" class="mood-day${d.key === day ? ' sel' : ''}${d.today ? ' today' : ''}${d.mood ? ' has' : ''}" data-mood-day="${d.key}" aria-pressed="${d.key === day}" aria-label="${d.label} ${d.mood ? this.MOOD_LABELS[d.mood - 1] : 'بلا مزاج مسجّل'}"><span class="mood-day-face">${d.mood ? this.moodFaceSvg(d.mood) : '<span class="mood-day-empty">—</span>'}</span><span class="mood-day-label">${d.label}</span></button>`).join('');
    // «مزاجك وإنجازك»: نفس كتلة الأنماط في الإحصائيات حرفياً — StatsPatterns.mood ونفس بوابة الأيام
    const moodPattern = this._moodPatternHtml || (this._moodPatternHtml = this.moodPatternBlock());
    const reasons = this.moodReasons();
    const max = reasons.length ? reasons[0].n : 0;
    const reasonRows = reasons.map(r => `<div class="mood-row-stat" data-mood-reason="${escapeAttr(r.id)}"><span class="mood-row-name">${escapeHtml(r.label)}</span><span class="mood-row-pct">${r.n === 2 ? 'مرتين' : `<bdi>${arDigits(r.n)}</bdi> ${r.n === 1 ? 'مرة' : 'مرات'}`}</span><span class="mood-row-bar" aria-hidden="true"><span style="--w:${Math.round(100 * r.n / max)}%"></span></span></div>`).join('');
    const status = this._moodSaved ? `<div class="mood-status" id="moodStatus" role="status">${escapeHtml(this._moodSaved)}</div>` : '';
    return `<div class="mood-screen">
      <section class="mood-card-paper" aria-label="مزاج اليوم">
        <div class="mood-card-title">كيف مزاجك اليوم؟</div>
        <div class="mood-day-title">${dayTitle}</div>
        <div class="mood-face-row" role="radiogroup" aria-label="اختر مزاج اليوم">${faces}</div>
        <div class="mood-note">تختار واحد بس، والضغط تاني بيشيله. الأسماء تحت الوشوش عشان ما تحتاجش تخمّن.</div>
        <button type="button" class="mood-save" id="moodSave"${(draft || State.moods[day]) ? '' : ' disabled'}>حفظ مزاج النهاردة</button>
        ${status}
      </section>
      <section class="mood-card-paper" aria-label="أسبوعك">
        <div class="mood-card-title">أسبوعك</div>
        <div class="mood-week">${strip}</div>
        <div class="mood-note"><bdi>${arDigits(recorded)}</bdi> من <bdi>٧</bdi> أيام مسجّلة. أي يوم فاضي بتقدر تلمسه وتسجله — النهاردة و٦ أيام ورا بس.</div>
      </section>
      <section class="mood-card-paper" aria-label="مزاجك وإنجازك">
        <div class="mood-card-title">مزاجك وإنجازك</div>
        ${moodPattern}
      </section>
      <section class="mood-card-paper" aria-label="اللي بيوقفك">
        <div class="mood-card-title">اللي بيوقفك</div>
        ${reasons.length ? reasonRows : '<div class="mood-note">ما في أسباب تخطي مسجّلة آخر ٧ أيام.</div>'}
        <div class="mood-note">أسباب التخطي المسجّلة آخر ٧ أيام، من نفس الأسباب اللي بتختارها لما تفوّت عادة.</div>
      </section>
    </div>`;
  },
  repaintMood() {
    if (this._response?.kind !== 'mood') return;
    const body = this.el('responseBody'); if (!body) return;
    body.innerHTML = this.moodScreenHtml();
  },
  pickMood(level) {
    if (this._response?.kind !== 'mood' || ![1,2,3,4,5].includes(level)) return;
    this._moodDraft = this._moodDraft === level ? 0 : level;
    this._moodSaved = '';
    this.repaintMood();
    this.el('responseBody').querySelector(`[data-mood-pick="${level}"]`)?.focus();
  },
  pickMoodDay(key) {
    if (this._response?.kind !== 'mood') return;
    if (!this.moodWeek().some(d => d.key === key)) return;
    this._moodDay = key; this._moodDraft = State.moods[key] || 0; this._moodSaved = '';
    this.repaintMood();
    this.el('responseBody').querySelector(`[data-mood-day="${key}"]`)?.focus();
  },
  saveMoodDay() {
    if (this._response?.kind !== 'mood') return;
    const day = this._moodDay || DateUtils.todayStr();
    if (!this.moodWeek().some(d => d.key === day)) { this.repaintMood(); return; }
    const v = Number(this._moodDraft) || 0;
    if (!v && !State.moods[day]) { this.repaintMood(); return; }
    if (v) State.moods[day] = v; else delete State.moods[day];
    Storage.save();
    this.renderMood();
    if (TRACKS_OPT_IN) TrustedBadges.check();
    this._moodPatternHtml = this.moodPatternBlock();
    const isToday = day === DateUtils.todayStr(), date = DateUtils.parse(day);
    const ar = String(DateUtils.formatArabic(date)).replace(/^[^،]*،\s*/, '');
    const name = isToday ? 'النهاردة' : `${WEEKDAY_FULL[date.getDay()]} ${ar}`;
    this._moodSaved = v ? `حُفظ مزاج ${name}.` : `انشال مزاج ${name}.`;
    this.repaintMood();
    this.el('responseBody').querySelector('#moodSave')?.focus();
  },
  moodKeys(event) {
    if (this._response?.kind !== 'mood' || !this.el('responseOverlay').classList.contains('active')) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); this.closeResponse(); return; }
    if (event.key !== 'Tab') return;
    const focusable = [...this.el('responseOverlay').querySelectorAll('button:not(:disabled),textarea:not(:disabled),select:not(:disabled),input:not(:disabled)')].filter(el => el.getClientRects().length);
    const first = focusable[0], last = focusable.at(-1), active = document.activeElement;
    if (event.shiftKey && active === first || !event.shiftKey && active === last) { event.preventDefault(); (event.shiftKey ? last : first)?.focus(); }
  },
  moodCardHtml() {
    if (STABILIZE_OPT_IN) {
      const g=Analytics.moodTally(),n=g.reduce((n,r)=>n+r.n,0),labels=['مزاج صعب','عادي','مزاج جيد'];
      const rows=n>=14?g.map((r,i)=>r.n>=3?`<div data-p6-mood-tally><span class="mood-tally-face">${this.moodFaceSvg([1,3,5][i])}</span><b>${labels[i]}</b>: <bdi>${r.done} / ${r.total}</bdi> إكمالات في <bdi>${r.n}</bdi> أيام.</div>`:'').join(''):'';
      return `<div class="insight-card" data-p6-mood-card><div class="insight-card-title">المزاج والإنجاز</div>${rows || '<p>لا نتيجة: نحتاج 14 يوماً مسجّلاً و3 أيام لكل مجموعة معروضة.</p>'}<p>هذه مقارنة وصفية في الأيام المسجّلة، ولا تثبت سبباً.</p></div>`;
    }
    const s = Analytics.moodStats();
    let body;
    if (s.total < 5) body = `<div class="insight-note">سجّل مزاجك كل يوم من الصفحة الرئيسية. بعد 5 أيام نوريك علاقته بإنجازك (سجّلت ${s.total}).</div>`;
    else {
      const row = (label, g) => g.n ? `<div class="mood-stat"><span>${label}</span><b>${g.pct}%</b><small>${uiCount(g.n,'day')}</small></div>` : '';
      body = row('أيام مزاجك كويس', s.good) + row('أيام عادي', s.mid) + row('أيام مزاجك صعب', s.low) + '<div class="insight-note">نسبة العادات المنجزة في اليوم حسب مزاجك. ارتباط استكشافي وقد لا يكون سببياً.</div>';
    }
    return `<div class="insight-card"><div class="insight-card-title">المزاج والإنجاز</div>${body}</div>`;
  },
  // المراجعة الأسبوعية: تُفتح الجمعة والسبت والأحد، وتُحفظ باسم تاريخ الجمعة
  reviewKey() {
    const d = new Date();
    const back = (d.getDay() + 2) % 7; // الجمعة = 5: عدد الأيام منذ آخر جمعة
    return { key: DateUtils.format(DateUtils.addDays(d, -back)), open: back <= 2 };
  },
  // الحصيلة: كل الأرقام من weeklyInsights() نفسها، ما في حساب مكرر
  // أمثلة «من أرقامك» تحت السؤال الأول: نفس أسبوع weeklyInsights ونفس حسابه
  reviewHabitExamples() {
    const w = Analytics.weeklyInsights(DateUtils.parse(this.reviewKey().key));
    if (!w || !w.from) return '';
    const rows = [];
    State.habits.forEach(h => {
      let done = 0, scheduled = 0;
      for (let i = 0; i < 7; i++) {
        const day = DateUtils.addDays(DateUtils.parse(w.from), i);
        const iso = DateUtils.format(day);
        if (iso > w.at) break;
        if (!Habits.countsOn(h, day)) continue;
        scheduled++;
        if (Habits.isDoneOn(h, iso)) done++;
      }
      if (scheduled) rows.push({ name: h.name, done, scheduled });
    });
    if (!rows.length) return '';
    rows.sort((a, b) => (b.done / b.scheduled) - (a.done / a.scheduled));
    const top = rows.slice(0, 3).map(r => `<bdi>${escapeHtml(r.name)}</bdi> <bdi>${r.done} من ${r.scheduled}</bdi>`).join(' · ');
    return `<p class="hs-examples">من أرقامك: ${top}</p>`;
  },
  paintReviewTimeFace(input) {
    if (!input) return;
    const label = this.el('p4ValueLabel');
    if (!label) return;
    const existing = input.closest('.review-time');
    if (input.type !== 'time') {
      if (existing && existing.parentNode) { existing.parentNode.insertBefore(input, existing); existing.remove(); }
      return;
    }
    let face = existing && existing.querySelector('.review-time-face');
    if (!existing) {
      const wrap = document.createElement('span');
      wrap.className = 'review-time';
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input);
      face = document.createElement('span');
      face.className = 'review-time-face';
      face.setAttribute('aria-hidden', 'true');
      wrap.appendChild(face);
    }
    const shown = arabicTimeLabel(input.value);
    face.textContent = shown || 'اختر وقت';
    face.classList.toggle('is-empty', !shown);
  },
  reviewInsightHtml() {
    const w = Analytics.weeklyInsights(DateUtils.parse(this.reviewKey().key));
    if (!w || !w.days.length) return '';
    // «اليوم» يعني اليوم الحقيقي، ما تاريخ الأسبوع المرجعي: أسبوع المراجعة عادةً مكتمل
    const realToday = DateUtils.format(new Date());
    w.days.forEach(d => { d.isToday = d.date === realToday; });
    const ar = iso => String(DateUtils.formatArabic(DateUtils.parse(iso))).replace(/^[^،]*،\s*/, '');
    const pct = w.thisPct === null ? '—' : w.thisPct + '٪';
    const lastPct = w.lastPct === null ? '—' : w.lastPct + '٪';
    const trend = !w.trend ? '' : (w.trend > 0 ? '+' : '−') + Math.abs(w.trend);
    const compare = w.trend === null ? '' : `<div class="hs-compare"><span class="hs-prev-label">الأسبوع اللي فات</span><span class="hs-prev${w.lastPct === 0 ? ' is-zero' : ''}"${w.lastPct === 0 ? ' title="صفر بالمئة"' : ''}><bdi>${w.lastPct === 0 ? 'صفر بالمئة' : lastPct}</bdi></span><span class="hs-arrow" aria-hidden="true" dir="ltr">←</span><span class="hs-now"><bdi>${pct}</bdi></span><span class="hs-trend${w.trend > 0 ? ' up' : w.trend < 0 ? ' down' : ''}"><bdi>${trend}</bdi></span></div>`;
    const best = w.peakDay ? `<div class="hs-best">أحسن يوم: <b>${w.peakDay.label}</b></div>` : '';
    const strip = w.days.map(d => {
      const neutral = d.future || d.value === null;
      const height = neutral ? 0 : Math.max(6, Math.round(d.value));
      const title = d.future ? `${d.label}: لسه` : d.scheduled ? `${d.label}: ${d.done} من ${d.scheduled}` : `${d.label}: ما في جدول`;
      const state = neutral ? 'none' : d.value >= 100 ? 'full' : 'part';
      return `<div class="hs-day hs-${state}${d.future ? ' future' : ''}" title="${title}" aria-label="${title}"><span class="hs-day-tile"><span class="hs-fill" style="--hs:${height}"></span></span><span class="hs-day-label">${d.label}</span></div>`;
    }).join('');
    return `<section class="hasila-card" id="hasilaCard" aria-label="حصيلة الأسبوع">
      <div class="hs-range">أسبوع السبت <bdi>${ar(w.from)}</bdi> – الجمعة <bdi>${ar(w.through)}</bdi></div>
      <div class="hs-figure"><span class="hs-pct"><bdi>${pct}</bdi></span></div>
      <div class="hs-count"><bdi>${w.thisWeekDone}</bdi> من <bdi>${w.thisWeekTotal}</bdi> عادة مجدولة</div>
      ${compare}${best}
      <div class="hs-strip" role="img" aria-label="أيام الأسبوع">${strip}</div>
    </section>`;
  },
  reviewCardHtml() {
    const { key, open } = this.reviewKey();
    const r = State.reviews[key];
    const past = Object.keys(State.reviews).filter(k => k < key).sort().reverse().slice(0, 3);
    if (!open && !r && !past.length) return `<p class="insight-note">تفتح كل جمعة: ثلاثة أسئلة قصيرة تحوّل أرقام الأسبوع إلى قرار.</p>`;
    const qs = [['a', 'ما العادة الأسهل عليك هذا الأسبوع؟'], ['b', 'ما الذي عطّلك؟'], ['c', 'ما الذي تغيّره الأسبوع القادم؟']];
    const qField = ([k, q]) => `<label class="review-q">${q}<textarea class="review-input" data-rk="${k}" data-review-key="${key}" rows="2" maxlength="600">${escapeHtml((r && r[k]) || '')}</textarea></label>`;
    const examplesHtml = (open || r) ? this.reviewHabitExamples() : '';
    const form = (open || r)
      ? qField(qs[0]) + examplesHtml + qField(qs[1]) + qField(qs[2])
      : '<div class="insight-note">المراجعة تفتح الجمعة.</div>';
    const hist = past.map(k => { const x = State.reviews[k]; const day = String(DateUtils.formatArabic(DateUtils.parse(k))).replace(/^[^،]*،\s*/, ''); return `<div class="review-past"><b>${day}</b><div>${escapeHtml([x.a, x.b, x.c].filter(Boolean).join(' • '))}</div></div>`; }).join('');
    const stepTrigger = (CONNECT_OPT_IN && (open || r) && State.habits.length)
      ? `<div class="connected-panel review-step-trigger">${this.connectedButton('open-review-actions','غيّر خطوة للأسبوع القادم')}</div>`
      : '';
    return `<div class="weekly-review-form">${this.reviewInsightHtml()}${form}${stepTrigger}<div id="reviewStepSlot" class="review-step-slot" hidden></div>${this.connectedReasons('review')}${hist ? '<div class="modal-label" style="margin-top:12px">الأسابيع اللي فاتت</div>' + hist : ''}</div>`;
  },
  openWeeklyReview(opener, fromAction = false) {
    if (State.currentView!=='home') return;
    this._weeklyReviewOpener=opener;
    this._response={kind:'weekly-review'};
    this.el('responseTitle').textContent='المراجعة الأسبوعية';
    this.el('responseBody').innerHTML=this.reviewCardHtml();
    this.el('responseOverlay').classList.add('active');
    const previous=fromAction?this.el('responseBody').querySelector('[data-p4="open-review-actions"]'):null;
    (previous || this.el('responseClose')).focus();
  },
  weeklyReviewKeys(event) {
    if (!this._weeklyReviewOpener || !this.el('responseOverlay').classList.contains('active')) return;
    if (event.key==='Escape') {event.preventDefault();event.stopImmediatePropagation();this.closeResponse();return;}
    if (event.key!=='Tab') return;
    const focusable=[...this.el('responseOverlay').querySelectorAll('button:not(:disabled),textarea:not(:disabled),select:not(:disabled),input:not(:disabled)')].filter(el=>el.getClientRects().length);
    const first=focusable[0], last=focusable.at(-1), active=document.activeElement;
    if (event.shiftKey && active===first || !event.shiftKey && active===last) {
      event.preventDefault();(event.shiftKey?last:first)?.focus();
    }
  },
  saveReview(field) {
    if (State.currentView!=='home' || this._response?.kind!=='weekly-review' || !this.el('responseBody').contains(field)) return;
    const { key, open } = this.reviewKey();
    const { rk: k, reviewKey } = field.dataset;
    if (!['a','b','c'].includes(k)) return;
    if (reviewKey !== key || (!open && !State.reviews[key])) {
      this.openWeeklyReview(this._weeklyReviewOpener);
      const replacement = [...this.el('responseBody').querySelectorAll('[data-review-key]')].find(el => el.dataset.rk === k);
      (replacement || this.el('responseClose')).focus();
      this.toast('تغيّر وقت المراجعة. لم يُحفظ النص من النموذج القديم.', 'error');
      return;
    }
    const text = field.value;
    const r = State.reviews[key] || { a: '', b: '', c: '' };
    r[k] = text.slice(0, 600);
    if (!r.a && !r.b && !r.c) delete State.reviews[key]; else State.reviews[key] = r;
    Storage.save();
    if (TRACKS_OPT_IN) TrustedBadges.check();
  },
  renderList() {
    this.renderMood();
    const list = this.el('habitList');
    const listHeader = this.el('listHeader');
    this._listToken = (this._listToken || 0) + 1;
    const listForView=Habits.getDisplayList();
    const habits=FLEX_OPT_IN?[...listForView].sort((a,b)=>Number(this.flexRisk(b))-Number(this.flexRisk(a))):listForView;
    if (State.habits.length === 0) {
      listHeader.style.display = 'none';
      this.renderFrozenJump(0);
      list.innerHTML = `<div class="empty-state"><div class="empty-illustration"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div><div class="empty-title">ابدأ رحلتك</div><div class="empty-text">اضغط على زر + لإضافة عادتك الأولى. تغييرات صغيرة كل يوم تصنع فرقاً كبيراً.</div><button type="button" class="install-card-go" id="emptyPacks" style="margin-top:14px">أو ابدأ بحزمة جاهزة</button></div>`;
      return;
    }
    if (habits.length === 0) {
      listHeader.style.display = 'none';
      list.innerHTML = `<div class="empty-state"><div class="empty-illustration" style="background:linear-gradient(135deg, var(--text-3), var(--text-2));"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></div><div class="empty-title">لا توجد عادات</div><div class="empty-text">لا توجد عادات مطابقة للفلتر الحالي.</div></div>`;
      this.renderFrozenSection(list);
      return;
    }
    listHeader.style.display = 'flex';
    // قوائم طويلة: أول 12 بطاقة فوراً والباقي على دفعات في الإطارات التالية (لا مهمة طويلة واحدة)
    const FIRST = 12, CHUNK = 12;
    const token = this._listToken;
    const lateCount = FLEX_OPT_IN ? habits.filter(h => this.flexRisk(h)).length : 0;
    const cardAt = (h, i) => (lateCount > 0 && i === 0 ? `<div class="list-group-title" data-group="late" role="heading" aria-level="2">فاتك يوم مجدول (${lateCount})</div>` : lateCount > 0 && i === lateCount ? '<div class="list-group-title" data-group="rest" role="heading" aria-level="2">باقي العادات</div>' : '') + this.renderHabitCard(h, i);
    const sortNames = { streak: 'حسب السلسلة', strength: 'حسب القوة', name: 'حسب الاسم', created: 'الأحدث' };
    this.el('sortLabel').textContent = (lateCount > 0 ? 'المتأخرة أولاً، ثم ' : '') + sortNames[State.sortMode];
    list.innerHTML = habits.slice(0, FIRST).map((h, i) => cardAt(h, i)).join('');
    let next = FIRST;
    const more = () => {
      if (token !== this._listToken || next >= habits.length) return;
      (list.querySelector('#frozenSection') || list).insertAdjacentHTML(list.querySelector('#frozenSection') ? 'beforebegin' : 'beforeend', habits.slice(next, next + CHUNK).map((h, i) => cardAt(h, next + i)).join(''));
      next += CHUNK;
      requestAnimationFrame(more);
    };
    if (habits.length > FIRST) requestAnimationFrame(more);
    this.renderFrozenSection(list);
  },
  // قسم «المجمّدة»: عادات بلا أي تسجيل من 30+ يوم (حكم المجلس بند 11). الاسم يفتح التفاصيل والزر يرجعها.
  renderFrozenJump(n) {
    const head = this.el('homeView'); if (!head) return;
    let link = this.el('frozenJump');
    if (!link && !n) return;
    if (!link) { link = document.createElement('button'); link.type = 'button'; link.id = 'frozenJump'; link.className = 'frozen-jump'; link.setAttribute('aria-controls', 'frozenSection'); head.prepend(link); }
    const listHead = this.el('listHeader');
    if (listHead?.style.display === 'flex') this.el('sortBtn').before(link);
    else head.prepend(link);
    link.hidden = !n;
    link.textContent = `❄️ مجمّدة (${n})`;
    link.setAttribute('aria-label', `الانتقال إلى العادات المجمّدة، ${n}`);
  },
  renderFrozenSection(listEl) {
    const old = document.getElementById('frozenSection'); if (old) old.remove();
    const frozen = State.habits.filter(h => Habits.isFrozen(h));
    if (!frozen.length) { this.renderFrozenJump(0); return; }
    const rows = frozen.map(h => `<div class="frozen-row"><span class="frozen-row-name" data-action="open-detail" data-habit-id="${h.id}" role="button" tabindex="0">${escapeHtml(h.name)}</span><button type="button" class="frozen-revive" data-action="revive-frozen" data-habit-id="${h.id}">❄️ أعد تنشيطها</button></div>`).join('');
    this.renderFrozenJump(frozen.length);
    listEl.insertAdjacentHTML('beforeend', `<div class="frozen-section" id="frozenSection"><div class="frozen-title">❄️ مجمّدة (${frozen.length})</div><div class="frozen-sub">عادات لم تُسجّل منذ 30 يوماً أو أكثر. لا تُحسب أيام التجميد عليك. اضغط «أعد تنشيطها» لإعادة العادة إلى القائمة النشطة دون تغيير سجلّها.</div>${rows}</div>`);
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
    const mini=this.rescueMiniHtml(habit), low=this.rescueLowMood() || this.flexRisk(habit);
    const prominentMini=habit.hType==='normal' && Boolean(mini);
    const miniAdvice=CONNECT_OPT_IN && mini && Connect.lowMood() && !this.flexRisk(habit) && !Habits.isDoneOn(habit,DateUtils.todayStr()) ? '<p class="connected-advice">مزاجك منخفض اليوم. جرّب نسخة الدقيقتين إذا كانت تناسبك.</p>' : '';
    const completedToday = Habits.isCompletedToday(habit);
    const savedReminder = Habits.orderedSavedReminders(habit)[0];
    const firstReminder = savedReminder ? (arabicTimeLabel(savedReminder) || savedReminder) : '';
    const typeIcon=habitTypeIcon(habit);
    const todayKey=DateUtils.todayStr();
    const todayState=Habits.dayState(habit,todayKey);
    // كل نوع له علامة في الخانة نفسها: العادي دائرة إنجاز، والكمي حلقة تقدّم
    // اليوم، والسلبي درع صمود. العلامة عرض لا فعل، فتبقى أزرار الصف كما هي.
    const quantMark=(() => {
      if (habit.hType!=='quant') return '';
      const v=Habits.getCompletion(habit, DateUtils.todayStr());
      const target=habit.target||1, value=typeof v==='number'?v:0;
      const pct=Math.max(0, Math.min(1, value/target));
      const c=2*Math.PI*15.5;
      return `<span class="vi-today-check vi-today-mark" aria-hidden="true"><svg viewBox="0 0 36 36" class="vi-mark-ring"><circle cx="18" cy="18" r="15.5" class="vi-mark-track"/><circle cx="18" cy="18" r="15.5" class="vi-mark-fill" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c*(1-pct)).toFixed(1)}"/></svg></span>`;
    })();
    const windowMark=habit.hType==='window'?`<span class="vi-today-check vi-today-mark vi-mark-window" aria-hidden="true">${VI_ICONS.clock||VI_ICONS.check}</span>`:'';
    const negativeMark=habit.hType==='negative'?`<span class="vi-today-check vi-today-mark vi-mark-negative" aria-hidden="true">${VI_ICONS.shield||VI_ICONS.check}</span>`:'';
    const check=habit.hType==='normal' && !Habits.isMulti(habit) && !habit.items.length && ['done','pending','mini','missed'].includes(todayState)
      ? `<button type="button" class="vi-today-check" aria-label="${completedToday?'تراجع عن إكمال اليوم':'سجّل إكمال اليوم'}: ${escapeAttr(habit.name)}" aria-pressed="${completedToday}" data-action="toggle-day" data-date="${todayKey}" data-habit-id="${habit.id}">${VI_ICONS.check}</button>`
      : (quantMark || negativeMark || windowMark || '');
    let cardClass = 'habit-card';
    if (completedToday) cardClass += ' completed-today';
    if (habit.hType === 'quant') cardClass += ' is-quant';
    if (habit.hType === 'negative') cardClass += ' negative';
    if (Habits.isPaused(habit)) cardClass += ' is-paused';
    let tagsHtml = '';
    if (habit.hType === 'window' && habit.windowFrom && habit.windowTo) tagsHtml += `<span class="habit-tag window"><bdi dir="ltr">${arDigits(habit.windowFrom)}–${arDigits(habit.windowTo)}</bdi></span>`;
    if (habit.hType === 'quant') tagsHtml += `<span class="habit-tag quant">${habit.timer ? 'مؤقت' : (habit.qMode === 'atMost' ? 'حد أقصى' : 'كمية')}</span>`;
    if (Habits.isMulti(habit)) tagsHtml += `<span class="habit-tag multi">${habit.perDay > 1 ? uiCount(habit.perDay,'time') : 'أكثر من مرة'}</span>`;
    if (habit.hType === 'negative') tagsHtml += `<span class="habit-tag neg">سلبية</span>`;
    if (Habits.isPaused(habit)) tagsHtml += `<span class="habit-tag paused">⏸ موقوفة</span>`;
    { const an = Habits.anchorOf(habit); if (an) tagsHtml += `<span class="habit-tag after">${VI_ICONS.steps} بعد ${escapeHtml(an.name)}</span>`; }
    if (habit.stack) tagsHtml += `<span class="habit-tag stack">${VI_ICONS.clock} ${escapeHtml(habit.stack)}</span>`;
    let quantHtml = '';
    if (habit.hType === 'quant') {
      const todayStr = DateUtils.todayStr();
      const v = Habits.getCompletion(habit, todayStr);
      const value = typeof v === 'number' ? v : 0;
      const atMost=habit.qMode==='atMost', target=CONNECT_OPT_IN?Habits.targetOn(habit,todayStr):habit.target;
      const pct=Math.min(100,(value/target)*100);
      const over=atMost && value>target;
      // على الأكثر: الحد الأقصى بدل الهدف، وتجاوزه يلوّن الشريط بالأحمر. على الأقل: يمكن تجاوز الهدف ويظهر ما فوقه
      const targetText=atMost?`حد أقصى ${target}`:target;
      const pctText=atMost?(over?'تجاوزت':(typeof v==='number'?'ضمن الحد':'')):(value>target?'+'+(value-target):Math.round(pct)+'%');
      quantHtml = `<div class="quant-progress">
        <div class="quant-progress-header">
          <span class="quant-progress-value">${value}<span style="color:var(--text-2); font-size:13px; font-weight:500;"> / ${targetText} <bdi data-user-text>${escapeHtml(habit.unit || '')}</bdi></span></span>
          <span class="quant-progress-target">${pctText}</span>
        </div>
        <div class="quant-progress-bar"><div class="quant-progress-fill" style="width:${pct}%${over ? ';background:var(--danger)' : ''}"></div></div>
        <div class="quant-quick">
          ${Habits.quickAdds(habit).map(n => `<button type="button" class="chip" data-action="quant-add" data-delta="${n}" data-habit-id="${habit.id}">+${n}</button>`).join('')}
          <select class="quant-select" data-habit-id="${habit.id}" aria-label="سجّل كمية">
            <option value="">سجّل كمية…</option>
            ${Habits.quantOptions(habit).map(n => `<option value="${n}">${n} <span data-user-text>${escapeHtml(habit.unit || '')}</span></option>`).join('')}
          </select>
        </div>
        ${this.timerHtml(habit)}
      </div>`;
    }
    return `<div class="${cardClass}" data-vi-type="${habit.hType}" data-habit-id="${habit.id}" style="animation-delay:${index * 0.04}s; --habit-color:${safeColor(habit.color)}">
      <div class="vi-habit-heading">${check}<div class="habit-card-header" data-action="open-detail" data-habit-id="${habit.id}" role="button" tabindex="0" aria-label="تفاصيل ${escapeHtml(habit.name)}">
        <div class="habit-icon-circle">${typeIcon}</div>
        <div class="habit-info">
          <div class="habit-name">${escapeHtml(habit.name)}</div>
          <div class="habit-meta">
            <span>${Habits.scheduleLabel(habit)}</span>
            ${firstReminder?`<bdi class="vi-time">${escapeHtml(firstReminder)}</bdi>`:''}
            <span class="habit-meta-dot"></span>
            <span>قوة ${arDigits(strength)}٪</span>
            ${tagsHtml ? '<span class="habit-meta-dot"></span>' + tagsHtml : ''}
          </div>
        </div>
        <div class="streak-badge ${streakClass}"><svg class="ui-flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c-4 0-7-3-7-7 0-3 1-5 4-7 0 3 1 4 2 4 2-2 3-6 2-10 4 3 6 7 6 12 0 5-3 8-7 8Z"/><path d="M12 22c-2 0-3-1.5-3-3s1-2.5 3-4c2 1.5 3 2.5 3 4s-1 3-3 3Z"/></svg><bdi>${arDigits(streak.current)}</bdi></div>
      </div></div>
      <!-- The title above is the only control announced for Details. The strip
           stays tappable for the pointer, but it is out of the accessibility tree
           and out of the tab order so a screen reader hears one control, not two
           with the same name. -->
      <div class="row-dots day-grid" data-action="open-detail" data-habit-id="${habit.id}" aria-hidden="true">${daysHtml}</div>
      <div class="row-controls">${quantHtml}${this.multiRowHtml(habit)}${this.checklistHtml(habit)}</div>
      <details class="row-more">
        <summary><span>المزيد</span><span class="row-more-strength">قوة <bdi>${arDigits(strength)}٪</bdi></span></summary>
        <div class="row-more-body">
          ${this.flexRiskHtml(habit)}${miniAdvice}
          ${low || prominentMini ? mini : ''}
          ${this.habitPlanActions(habit)}
          ${low || prominentMini ? '' : mini}
          <div class="habit-strength">
            <div class="strength-track"><div class="strength-fill" style="width:${strength}%; background:${strengthColor};"></div></div>
            <div class="strength-percent">${arDigits(strength)}٪</div>
          </div>
          ${this.flexCard(habit)}${this.connectedCounts('card',[habit])}${STABILIZE_OPT_IN && habit.hType==='quant'?StablePolicies.raiseHtml(habit):''}
        </div>
      </details>
    </div>`;
  },
  connectedButton(action,label,attrs='') { return `<button type="button" class="chip plan-chip" data-p4="${action}" ${attrs}>${label}</button>`; },
  connectedCounts(context,list=State.habits) {
    if (!CONNECT_OPT_IN) return '';
    let s;try {s=Connect.summary(list);} catch (_) {return '';}
    return `<div class="connected-counts" data-connected-context="${context}" data-mini-count="${s.mini}" data-slip-count="${s.slips}" data-event-ids="${escapeAttr(JSON.stringify(s.events.map(e=>e.id)))}">آخر 7 أيام: <b>${s.mini}</b> مصغّرة${list.length===1 && list[0].hType!=='negative'?'':` • <b>${s.slips}</b> زلّة`}</div>`;
  },
  connectedReasons(context) {
    if (!CONNECT_OPT_IN) return '';
    let s;try {s=Connect.summary();} catch (_) {return '';}
    if (s.slips<3) return '';
    return `<section class="connected-panel" data-slip-summary="${context}" aria-label="أسباب الزلات"><b>أسباب الزلّات • آخر 7 أيام (${s.slips})</b>${s.reasons.map(r=>`<div>${escapeHtml(r.reason)}: <b dir="ltr">${r.count} / ${s.slips} • ${r.rate}%</b></div>`).join('')}
      ${context==='stats'?s.events.filter(e=>e.type==='slip' && e.source==='urge-wave').map(e=>this.connectedButton('edit-slip',`${escapeHtml(e.reason || 'بدون سبب')} • <bdi>${e.day}</bdi>`, `data-event-id="${escapeAttr(e.id)}" data-habit-id="${escapeAttr(e.habit)}"`)).join(''):''}</section>`;
  },
  connectedStack(list) {
    if (!CONNECT_OPT_IN) return '';
    return Connect.chainGroups(list).map(g=>`<section class="connected-panel stack-strip" aria-label="تسلسل العادات" data-stack-strip="${escapeAttr(g[0].id)}"><b>تسلسل العادات</b><ol>${g.map(h=>`<li data-stack-step="${escapeAttr(h.id)}">${escapeHtml(h.name)}</li>`).join('')}</ol></section>`).join('');
  },
  connectedReview() {
    if (!CONNECT_OPT_IN || !this.reviewKey().open) return '';
    return `${this.connectedCounts('review')}${this.connectedReasons('review')}${State.habits.length?`<div class="connected-panel">${this.connectedButton('open-review-actions','غيّر خطوة للأسبوع القادم')}</div>`:''}`;
  },
  // عنوان التغيير المحفوظ: التجويد بالأسابيع الفعلية لا بصيغة المفرد العامة
  connectActionTitle(type,weeks) {
    const titles={goal:'خفّف الهدف الكمي',mini:'اضبط المصغّرة',reminder:'عدّل التذكير',week:'جمّد أسبوعاً'};
    if (type!=='week') return titles[type] || '';
    const w=Number(weeks)||1;
    return w===1?'جمّد أسبوعاً':w===2?'جمّد أسبوعين':`جمّد ${arDigits(w)} أسابيع`;
  },
  paintConnectedReview(target) {
    const host = target || this.el('responseBody');
    const rows=Connect.actions().filter(a=>!a.reverted&&(a.type!=='week' || a.end>DateUtils.todayStr()));
    const titles={goal:'خفّف الهدف الكمي',mini:'اضبط المصغّرة',reminder:'عدّل التذكير',week:'جمّد أسبوعاً'};
    // بعد الحفظ (أو التراجع) يرجع النموذج لحالة محايدة: لا نوع مختار، ولا حقل قيمة، ولا معاينة،
    // والعادة المختارة تبقى كما هي حتى يجرّب المستخدم تغييراً آخر على نفس العادة
    const prevHabit=host.querySelector('#p4ReviewHabit')?.value;
    const habitOptions=State.habits.map(h=>`<option value="${escapeAttr(h.id)}"${h.id===prevHabit?' selected':''}>${escapeHtml(h.name)}</option>`).join('');
    host.innerHTML=`<div class="connected-panel p4-review-fields">
      <label>العادة<select id="p4ReviewHabit" class="text-input">${habitOptions}</select></label>
      <label>التغيير<select id="p4ReviewType" class="text-input" data-p4-change="change-type"><option value="" selected>اختر نوع التغيير</option>${Object.entries(titles).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>
      <label id="p4ValueLabel" hidden>الهدف الجديد<input id="p4ReviewValue" class="text-input" type="number" min="0" step="any" inputmode="decimal"></label>
      ${this.connectedButton('preview-review','معاينة الأثر قبل الحفظ','disabled')}<div id="p4Preview" role="status"></div>
    </div>${rows.map(a=>`<div class="connected-panel">${escapeHtml(Habits.getById(a.habit)?.name || 'عادة غير معروضة')}: ${this.connectActionTitle(a.type,a.weeks)} ${this.connectedButton('undo-review','تراجع عن التغيير',`data-review-id="${escapeAttr(a.id)}"`)}</div>`).join('')}`;
    this._p4Preview=null;
  },
  focusReviewPreview() {
    const b=this.el('responseBody').querySelector('[data-p4="preview-review"]');
    (b && !b.disabled ? b : this.el('p4ReviewType'))?.focus();
  },
  formatConnectedPreview(p) {
    const h=Habits.getById(p.habit), v=x=>escapeHtml(String(x || 'بدون'));
    const arDay=iso=>String(DateUtils.formatArabic(DateUtils.parse(iso))).replace(/^[^،]*،\s*/, '');
    const timing=p.end?`<bdi>${arDay(p.start)} – ${arDay(p.end)}</bdi>`:p.start===DateUtils.todayStr()?'من اليوم':`من <bdi>${arDay(p.start)}</bdi>`;
    return `<p><b>${escapeHtml(h.name)} فقط</b></p><p>قبل: ${v(p.before)}<br>بعد: ${v(p.label || (p.next?p.next.join('، '):p.value))}</p><p>${timing} • السجل السابق لا يتغيّر.</p>${this.connectedButton('commit-review','احفظ هذا التغيير')}${this.connectedButton('cancel-review','ألغ المعاينة')}`;
  },
  onConnected(btn) {
    const action=btn.dataset.p4 || btn.dataset.p4Change;
    if (['preview-review','cancel-review','commit-review','undo-review'].includes(action) &&
        (State.currentView!=='home' || !['connected-review','weekly-review'].includes(this._response?.kind) || !this.el('responseBody').contains(btn))) return;
    switch(action) {
      case 'mood-order': {
        if (Connect.setMoodOrder(!Connect.moodOrder())) {this.renderFocusView();this.el('otherView').querySelector('[data-p4="mood-order"]')?.focus();}return;
      }
      case 'open-review-actions': {
        if (State.currentView!=='home' || this._response?.kind!=='weekly-review' || !this.reviewKey().open || !this.el('responseBody').contains(btn)) return;
        this.paintConnectedReview(this.el('reviewStepSlot'));
        const slot=this.el('reviewStepSlot');
        if (slot) { slot.hidden=false; slot.scrollIntoView({block:'nearest'}); slot.querySelector('select, input, button')?.focus(); }
        return;
      }
      case 'change-type': {
        const t=this.el('p4ReviewType')?.value, v=this.el('p4ReviewValue'), l=this.el('p4ValueLabel');
        if (!v) return;
        const pv0=this.el('p4Preview'), pbtn=this.el('responseBody').querySelector('[data-p4="preview-review"]');
        this._p4Preview=null; if(pv0) pv0.textContent='';
        if (!t) { if(l) l.hidden=true; v.value=''; v.type='number'; if(pbtn) pbtn.disabled=true; return; }
        if (pbtn) pbtn.disabled=false;
        if (l) l.hidden=false;
        if (t==='reminder') { v.type='time'; v.removeAttribute('min'); v.removeAttribute('max'); v.removeAttribute('step'); v.removeAttribute('inputmode'); if(l&&l.firstChild) l.firstChild.textContent='وقت التذكير'; }
        else if (t==='week') { v.type='number'; v.min='1'; v.max='8'; v.step='1'; v.setAttribute('inputmode','numeric'); if(l&&l.firstChild) l.firstChild.textContent='عدد الأسابيع (١–٨)'; }
        else { v.type='number'; v.min='0'; v.removeAttribute('max'); v.step='any'; v.setAttribute('inputmode','decimal'); if(l&&l.firstChild) l.firstChild.textContent=t==='goal'?'الهدف الجديد':t==='mini'?'المصغّرة الجديدة':'القيمة'; }
        v.value=''; UI.paintReviewTimeFace(v); this._p4Preview=null; const pv=this.el('p4Preview'); if(pv) pv.textContent='';
        v.focus();
        return;
      }
      case 'preview-review': {
        const t0=this.el('p4ReviewType')?.value; if (!t0) return;
        const h=Habits.getById(this.el('p4ReviewHabit').value), t=t0;
        const p=Connect.preview(h,t,this.el('p4ReviewValue').value);
        this._p4Preview=p;this.el('p4Preview').innerHTML=p?this.formatConnectedPreview(p):'<p>هذا التغيير غير صالح لهذه العادة. راجع القيمة أو اختر عادة مناسبة.</p>';return;
      }
      case 'cancel-review': this._p4Preview=null;this.el('p4Preview').textContent='أُلغيت المعاينة. لم يتغيّر شيء.';this.focusReviewPreview();return;
      case 'commit-review': {
        if (!Connect.commit(this._p4Preview)) {this.el('p4Preview').textContent='لم يُحفظ. أعد المعاينة وتأكد أن المراجعة مفتوحة.';this.focusReviewPreview();return;}
        Notifications.scheduleAll();this.render();this.paintConnectedReview(this.el('reviewStepSlot'));const pv=this.el('p4Preview');if(pv)pv.textContent='حُفظ التغيير للعادة المحددة فقط.';this.focusReviewPreview();return;
      }
      case 'undo-review': {
        if (Connect.undo(btn.dataset.reviewId)) {Notifications.scheduleAll();this.render();this.paintConnectedReview(this.el('reviewStepSlot'));const pv2=this.el('p4Preview');if(pv2)pv2.textContent='تم التراجع مع حفظ الأيام السابقة.';this.focusReviewPreview();}return;
      }
      case 'edit-slip': {
        const h=Habits.getById(btn.dataset.habitId);if (!h || !Rescue.events(h).some(e=>e.id===btn.dataset.eventId)) return;
        this._statsResponseOpener={action:'edit-slip',habitId:btn.dataset.habitId,eventId:btn.dataset.eventId};
        this.el('responseOverlay').classList.add('active');this.openUrgeNote(h,btn.dataset.eventId);return;
      }
      case 'delete-slip': {
        const current=this._response,h=current&&Habits.getById(current.id);
        if (current?.kind==='urge-note' && h && Rescue.deleteSlip(h,current.eventId)) this.closeResponse();return;
      }
    }
  },
  flexButton(action,label,attrs='') {return `<button type="button" class="chip plan-chip" data-flex="${action}" ${attrs}>${label}</button>`;},
  flexStatus(h,d) {
    if (!FLEX_OPT_IN) return '';
    const state=Habits.dayState(h,d);
    if (Flex.covers(h,d) && (state==='rest' || d>DateUtils.todayStr())) return 'vacation';
    if (Flex.freezeOn(h,d) && state==='rest') return 'freeze';
    return '';
  },
  flexRisk(h) {
    if (!FLEX_OPT_IN) return false;
    const r=Flex.risk(h);return !!r && !['done','mini'].includes(r.state);
  },
  flexRiskHtml(h) {
    return this.flexRisk(h)?'<div class="flex-risk" data-flex-risk>فاتك يوم مجدول. ابدأ بالنسخة المصغّرة إذا كانت تناسبك، أو سجّل الإكمال الكامل.</div>':'';
  },
  flexCard(h) {
    if (!FLEX_OPT_IN) return '';
    if (h.schedule.type==='frequency') {
      const w=Habits._getCached(h,`flex-week-${DateUtils.todayStr()}`,()=>Flex.weekly(h));
      return `<section class="flex-indicator" aria-label="الهدف الأسبوعي" data-week-progress="${w.days}/${w.target}"><b>هدف الأسبوع</b><span><b dir="ltr">${w.days} / ${w.target}</b> أيام مسجّلة${w.mini?` • منها ${w.mini} مصغّرة`:''}</span><span data-week-consistency="${w.completed}/${w.closed}">اتساق الأسابيع المنتهية: ${w.percent===null?'لم ينتهِ أسبوع بعد':`<b dir="ltr">${w.percent}% • ${w.completed} / ${w.closed}</b>`}</span><span>المهلة إلى نهاية الجمعة.</span></section>`;
    }
    const today=DateUtils.todayStr(),prior=Flex.shift(today,-1),balance=Flex.available(h),mode=Flex.mode(h);
    const mark=this.flexStatus(h,today) || (this.flexStatus(h,prior)==='freeze'?'freeze':'');
    const freeze=Flex.canFreeze(h,prior)?this.flexButton('freeze','احمِ سلسلة أمس برصيد التجميد',`data-habit-id="${escapeAttr(h.id)}" data-day="${prior}"`):'';
    return `<div class="flex-indicator" data-freeze-balance="${balance.credits}">
      ${mark?`<span class="flex-neutral-badge">${mark==='vacation'?'راحة مخططة':'سلسلة محفوظة بالتجميد'}</span>`:''}
      <label><span class="vi-freeze-label">${VI_ICONS.shield}<span>رصيد التجميد</span> <b dir="rtl">${progressOutOf(balance.credits, 2)}</b></span><select class="text-input" data-flex-mode data-habit-id="${escapeAttr(h.id)}" aria-label="طريقة التجميد"><option value="manual" ${mode==='manual'?'selected':''}>يدوي</option><option value="auto" ${mode==='auto'?'selected':''}>تلقائي</option><option value="strict" ${mode==='strict'?'selected':''}>صارمة بلا تجميد</option></select></label>${freeze}</div>`;
  },
  renderFlexHome() {
    if (!FLEX_OPT_IN) return;
    let panel=this.el('flexHome');
    if (!panel) { panel=document.createElement('section');panel.id='flexHome';panel.className='flex-home';this.el('moodCard').before(panel); }
    const day=DateUtils.todayStr(),prior=Flex.shift(day,-1),hits=State.habits.filter(h=>Flex.canRecover(h,prior)).length;
    this.el('homeHabitActions').hidden=State.habits.length===0;
    const chip=this.el('homeHabitActions')?.querySelector('[data-flex="open-vacation"] span');
    const act=this.flexActivePeriod();
    if (chip) chip.textContent=act?`في راحة · يوم ${arDigits(this.flexPeriodDay(act))} من ${arDigits(this.flexPeriodTotal(act))}`:'إجازة أو مرض';
    this.el('homeHabitActions')?.querySelector('[data-flex="open-vacation"]')?.classList.toggle('is-resting',!!act);
    panel.innerHTML=hits?this.flexButton('open-morning',`راجع أمس (${hits})`):'';
  },
  openFlex(kind,opener) {
    this._flexOpener=opener || this._flexOpener;
    this._response={kind:kind==='morning'?'flex-morning':'flex-vacation'};
    this.el('responseTitle').textContent=kind==='morning'?'مراجعة صباحية لأمس':'إجازة أو مرض';
    this.el('responseOverlay').classList.add('active');
    if (kind==='morning') this.paintFlexMorning(); else this.paintFlexVacation();
    this.el('responseClose').focus();
  },
  paintFlexMorning() {
    const d=Flex.shift(DateUtils.todayStr(),-1),entries=State.habits.filter(h=>Flex.canRecover(h,d));
    this.el('responseBody').innerHTML=`<p>سجّل فقط العادات التي أكملتها فعلاً أمس. المراجعة إلى الظهر بالتوقيت المحلي.</p>`+entries.map(h=>{
      const quant=h.hType==='quant', atMost=quant && h.qMode==='atMost', amount=quant && !atMost?Habits.targetOn(h,d):'';
      const label=quant?'أكد الكمية المنجزة':h.hType==='window'?'أكملتها في وقتها':h.hType==='negative'?'صمدت أمس':'أكملتها أمس';
      return `<div class="flex-recovery-row"><b>${escapeHtml(h.name)}</b>${quant?`<input type="number" class="text-input" data-flex-amount aria-label="الكمية الفعلية أمس" min="0" max="99999" step="any" inputmode="decimal" value="${amount}">`:''}${this.flexButton('morning-save',label,`data-habit-id="${escapeAttr(h.id)}" data-day="${d}"`)}</div>`;
    }).join('')+(!entries.length?'<p data-morning-empty>لا توجد تسجيلات أخرى مؤهلة لمراجعة الأمس.</p>':'');
  },
  keepResponseFocus(e) {
    const dialog=this.el('responseOverlay');
    if (!((FLEX_OPT_IN && this._response?.kind==='flex-vacation') || this._statsResponseOpener)) return false;
    return this.keepModalKeys(e,dialog);
  },
  keepModalKeys(e,dialog) {
    if (!dialog.classList.contains('active')) return false;
    if (e.key==='Tab') {
      const items=[...dialog.querySelectorAll('button,input,select,textarea,a[href],[tabindex]')].filter(el=>!el.matches(':disabled')&&el.tabIndex>=0&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
      const index=items.indexOf(document.activeElement);
      if (index<0 || (e.shiftKey?index===0:index===items.length-1)) {
        e.preventDefault();(e.shiftKey?items.at(-1):items[0])?.focus();
      }
      return true;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='n') {e.preventDefault();return true;}
    return false;
  },
  // ---- «إجازة أو مرض»: الحالة أولاً، ثم ضغطة سريعة، ثم فترة مخططة، ثم فتراتك ----
  flexIsActive(p, today = DateUtils.todayStr()) { return today >= p.effective && today <= (p.ended || p.end); },
  flexPeriodTotal(p) { return Math.max(1, this.flexDaysCount(p.effective, p.ended || p.end)); },
  flexPeriodDay(p, today = DateUtils.todayStr()) { return Math.max(1, Math.round((DateUtils.parse(today) - DateUtils.parse(p.effective)) / 864e5) + 1); },
  flexDaysCount(a, b) { return Math.max(0, Math.round((DateUtils.parse(b) - DateUtils.parse(a)) / 864e5) + 1); },
  flexActivePeriod() {
    const today = DateUtils.todayStr();
    return Flex.vacationPeriods().filter(p => p && p.effective && p.end && this.flexIsActive(p, today))
      .sort((a, b) => String(a.ended || a.end).localeCompare(String(b.ended || b.end)))[0] || null;
  },
  flexSortedPeriods() {
    const today = DateUtils.todayStr();
    return Flex.vacationPeriods().filter(p => p && p.effective && p.end).slice().sort((a, b) => {
      const aa = this.flexIsActive(a, today), bb = this.flexIsActive(b, today);
      if (aa !== bb) return aa ? -1 : 1;
      return aa ? String(a.ended || a.end).localeCompare(String(b.ended || b.end)) : String(b.end).localeCompare(String(a.end));
    });
  },
  flexDayLabel(d) { const dt = DateUtils.parse(d); return `${WEEKDAY_FULL[dt.getDay()]} ${arDigits(dt.getDate())} ${MONTHS[dt.getMonth()]}`; },
  flexShortDay(d) { const dt = DateUtils.parse(d); return `${arDigits(dt.getDate())} ${MONTHS[dt.getMonth()]}`; },
  flexDaysLabel(n) { return n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? `${arDigits(n)} أيام` : `${arDigits(n)} يومًا`; },
  flexNeutralLabel(n) { return n === 1 ? 'يوم واحد محايد' : n === 2 ? 'يومان محايدان' : n <= 10 ? `${arDigits(n)} أيام محايدة` : `${arDigits(n)} يومًا محايدًا`; },
  flexSavedLabel(n) { return n === 0 ? 'ما في سلاسل هتتأثر' : n === 1 ? 'سلسلة واحدة محفوظة' : n === 2 ? 'سلسلتان محفوظتان' : n <= 10 ? `${arDigits(n)} سلاسل محفوظة` : `${arDigits(n)} سلسلة محفوظة`; },
  // العدّاد من البداية السارية: البداية اللي فاتت بتتزحزح للنهاردة
  flexImpact(start, end, scope, habits) {
    const today = DateUtils.todayStr();
    const effective = start < today ? today : start;
    const inScope = scope === 'all' ? State.habits : State.habits.filter(h => (habits || []).includes(h.id));
    const saved = inScope.filter(h => { try { const st = Habits.calculateStreak(h); return (st && typeof st === 'object' ? st.current : st) > 0; } catch (_) { return false; } }).length;
    return { effective, days: this.flexDaysCount(effective, end), saved };
  },
  flexImpactLine(impact) {
    return `${this.flexNeutralLabel(impact.days)} · ${this.flexSavedLabel(impact.saved)} · التذكيرات بتتوقف · الأرقام الطويلة ما بتتغيّرش`;
  },
  flexForm() {
    if (!this._flexForm) {
      const today = DateUtils.todayStr();
      this._flexForm = { kind: 'sick', start: today, end: today, scope: 'all', habits: [], picker: '', month: today.slice(0, 7), edit: '' };
    }
    return this._flexForm;
  },
  flexStatusHtml(p) {
    const total = this.flexPeriodTotal(p), day = this.flexPeriodDay(p);
    const impact = this.flexImpact(p.start, p.end, p.scope, p.habits);
    const next = Flex.shift(p.ended || p.end, 1);
    const canExtend = !p.ended && total < 14;
    return `<section class="flex-status" data-flex-status="active" aria-label="الراحة الشغالة">
      <span class="flex-status-flag">شغالة الآن</span>
      <h3 class="flex-status-title">في راحة — ${p.kind === 'sick' ? 'مرض' : 'إجازة'}</h3>
      <p class="flex-status-meta">يوم <bdi>${arDigits(day)}</bdi> من <bdi>${arDigits(total)}</bdi> · لحد ${this.flexDayLabel(p.ended || p.end)}</p>
      <p class="flex-status-impact"><bdi>${arDigits(impact.saved)}</bdi> ${impact.saved === 1 ? 'سلسلة محفوظة' : 'سلاسل محفوظة'}، والتذكيرات واقفة. الأرقام الطويلة ما بتتغيّرش.</p>
      <div class="flex-status-actions${p.ended ? ' single' : ''}">
        ${p.ended
          ? '<p class="flex-status-done">الراحة خلصت من بكرة، والنهاردة آخر يوم محايد.</p>'
          : `<button type="button" class="flex-act dark" data-flex="end-vacation" data-period="${escapeAttr(p.id)}">أنهِ الراحة بعد النهاردة</button>${canExtend ? `<button type="button" class="flex-act" data-flex="extend-vacation" data-period="${escapeAttr(p.id)}">مدّد يوم · لحد ${this.flexShortDay(next)}</button>` : ''}`}
      </div>
    </section>`;
  },
  flexPickerHtml() {
    const f = this.flexForm();
    const [y, m] = f.month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const total = new Date(y, m, 0).getDate();
    const lead = WEEK_ORDER.indexOf(first.getDay());
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<span class="flex-day blank" aria-hidden="true"></span>');
    for (let d = 1; d <= total; d++) {
      const key = DateUtils.format(new Date(y, m - 1, d));
      const inRange = key >= f.start && key <= f.end;
      const edge = key === f.start || key === f.end;
      cells.push(`<button type="button" class="flex-day${inRange ? ' in' : ''}${edge ? ' edge' : ''}" data-flex-day="${key}" aria-label="${this.flexDayLabel(key)}" aria-pressed="${edge}"><bdi>${arDigits(d)}</bdi></button>`);
    }
    return `<div class="flex-picker">
      <div class="flex-picker-head">
        <button type="button" class="flex-month" data-flex-month="-1" aria-label="الشهر السابق">›</button>
        <b>${MONTHS[m - 1]} — اختَر الأيام</b>
        <button type="button" class="flex-month" data-flex-month="1" aria-label="الشهر التالي">‹</button>
      </div>
      <div class="flex-picker-week" aria-hidden="true">${WEEK_ORDER.map(i => `<span>${WEEKDAY_LABELS[i]}</span>`).join('')}</div>
      <div class="flex-picker-grid">${cells.join('')}</div>
      <p class="flex-picker-note">لمسة على البداية ولمسة على النهاية. الحد <bdi>${arDigits(14)}</bdi> يوم، ولو زوّدت الشاشة بتقول.</p>
    </div>`;
  },
  flexFormHtml() {
    const f = this.flexForm();
    const today = DateUtils.todayStr();
    const days = this.flexDaysCount(f.start < today ? today : f.start, f.end);
    const impact = this.flexImpact(f.start, f.end, f.scope, f.habits);
    const chips = [`<button type="button" class="flex-chip${f.scope === 'all' ? ' on' : ''}" data-flex-scope-all aria-pressed="${f.scope === 'all'}">الكل</button>`,
      ...State.habits.map(h => `<button type="button" class="flex-chip${f.scope === 'selected' && f.habits.includes(h.id) ? ' on' : ''}" data-flex-habit="${escapeAttr(h.id)}" aria-pressed="${f.scope === 'selected' && f.habits.includes(h.id)}">${escapeHtml(h.name)}</button>`)].join('');
    return `<form class="flex-form" id="flexVacationForm" novalidate>
      <div class="flex-kind" role="group" aria-label="نوع الراحة">
        <button type="button" data-flex-kind="sick" aria-pressed="${f.kind === 'sick'}" class="${f.kind === 'sick' ? 'on' : ''}">مرض</button>
        <button type="button" data-flex-kind="vacation" aria-pressed="${f.kind === 'vacation'}" class="${f.kind === 'vacation' ? 'on' : ''}">إجازة</button>
      </div>
      <button type="button" class="flex-field" data-flex-picker="start" aria-expanded="${f.picker === 'start'}"><span>من</span><b>${this.flexDayLabel(f.start)}</b></button>
      <button type="button" class="flex-field" data-flex-picker="end" aria-expanded="${f.picker === 'end'}"><span>إلى</span><b>${this.flexDayLabel(f.end)}</b></button>
      <div class="flex-field static"><span>المدة</span><b>${this.flexDaysLabel(days)} — بتتغيّر من أي طرف</b></div>
      ${f.picker ? this.flexPickerHtml() : ''}
      <div class="flex-habits-title">العادات</div>
      <div class="flex-habit-chips">${chips}</div>
      <p class="flex-impact" id="flexImpact">${this.flexImpactLine(impact)}</p>
      <button type="submit" class="flex-save">${f.edit ? 'احفظ التعديل' : 'احفظ الفترة'}</button>
      <p class="flex-foot">لو البداية قبل النهاردة، بتسري من النهاردة وما بتغيّرش أيام فاتت. الإنهاء بيوقف من بكرة.</p>
      <output id="flexVacationFeedback" role="status">${escapeHtml(this._flexMsg || '')}</output>
    </form>`;
  },
  flexPeriodRow(p) {
    const today = DateUtils.todayStr();
    const active = this.flexIsActive(p, today);
    const cancelled = !!p.ended && p.ended < p.effective;
    const state = cancelled ? 'ملغاة' : active ? 'شغالة' : (p.start > today ? 'قادمة' : 'خلصت');
    // الملغاة تحتفظ بمداها المخطط؛ الإنهاء المبكر وحده هو ما يعرض تاريخ التوقف
    const shownStart = cancelled ? p.start : p.effective;
    const end = cancelled ? p.end : (p.ended || p.end);
    const n = (p.habits || []).length;
    const scope = p.scope === 'all' ? 'الكل' : `${arDigits(n)} ${n === 1 ? 'عادة' : n === 2 ? 'عادتان' : 'عادات'}`;
    return `<div class="flex-period-row" data-period-row="${escapeAttr(p.id)}" data-state="${state}">
      <span class="flex-kind-badge ${p.kind === 'sick' ? 'sick' : 'vacation'}">${p.kind === 'sick' ? 'مرض' : 'إجازة'}</span>
      <span class="flex-period-dates"><bdi>${arDigits(DateUtils.parse(shownStart).getDate())}</bdi> – <bdi>${this.flexShortDay(end)}</bdi> · ${scope}</span>
      <span class="flex-period-state">${state}</span>
      ${active && !p.ended ? `<button type="button" class="flex-link" data-flex="edit-vacation" data-period="${escapeAttr(p.id)}">تعديل</button>`
        : (!p.ended && p.start > today ? `<button type="button" class="flex-link" data-flex="end-vacation" data-period="${escapeAttr(p.id)}">إلغاء</button>` : '')}
    </div>`;
  },
  paintFlexVacation() {
    const active = this.flexActivePeriod();
    const list = this.flexSortedPeriods();
    this.el('responseBody').innerHTML = `<div class="flex-screen">
      ${active ? this.flexStatusHtml(active) : ''}
      <section class="flex-quick">
        <h3 class="flex-card-title">محتاج راحة النهاردة؟</h3>
        <div class="flex-quick-row">
          <button type="button" class="flex-chip accent" data-flex-quick="sick-today">مريض النهاردة</button>
          <button type="button" class="flex-chip" data-flex-quick="vacation-tomorrow">إجازة من بكرة</button>
          <button type="button" class="flex-chip" data-flex-quick="longer">فترة أطول…</button>
        </div>
        <p class="flex-foot">الضغطة الواحدة بتحمي السلاسل النهاردة، وما بتغيّرش أي يوم فات.</p>
      </section>
      ${this.flexFormHtml()}
      <section class="flex-periods">
        <h3 class="flex-card-title">فتراتك</h3>
        ${list.length ? list.map(p => this.flexPeriodRow(p)).join('') : '<p class="flex-empty">ما في فترات محفوظة بعد.</p>'}
      </section>
    </div>`;
  },
  flexSetFeedback(text) { this._flexMsg = text || ''; const out = this.el('flexVacationFeedback'); if (out) out.textContent = this._flexMsg; },
  flexRepaint() { if (this._response && this._response.kind === 'flex-vacation') this.paintFlexVacation(); },
  onFlexAction(btn) {
    const h=Habits.getById(btn.dataset.habitId),d=btn.dataset.day;
    switch(btn.dataset.flex) {
      case 'open-vacation': return this.openFlex('vacation',btn);
      case 'open-morning': return this.openFlex('morning',btn);
      case 'freeze': {
        if (!h) return;
        if (Flex.freeze(h,d,'manual')) {this.render();this.toast('التجميد حفظ السلسلة بدون نقطة إضافية.','info');}
        else if (!Flex.inMorning() || d!==Flex.shift(DateUtils.todayStr(),-1)) {
          const hadFocus=document.activeElement===btn;
          const card=btn.closest('.habit-card');
          btn.remove();
          if (hadFocus) card?.querySelector('[data-flex-mode]')?.focus();
          this.toast('مهلة حماية سلسلة أمس انتهت عند الظهر. لم يُخصم أي رصيد.','info');
        }
        return;
      }
      case 'morning-save': {
        if (!h) return;
        const input=btn.closest('.flex-recovery-row').querySelector('[data-flex-amount]');
        if (input && (!input.value || !input.checkValidity())) {input.focus();return;}
        if (!Flex.recover(h,d,input?.valueAsNumber)) {this.toast('لم يُسجّل. تأكد من الكمية ومن أن مراجعة أمس لا تزال مفتوحة.','info');return;}
        this.render();this.paintFlexMorning();this.el('responseClose').focus();return;
      }
      case 'end-vacation': {
        const before=Flex.vacationPeriods().find(x=>x.id===btn.dataset.period);
        const future=!!before && !before.ended && before.start>DateUtils.todayStr();
        if (Flex.endVacation(btn.dataset.period)) {Notifications.scheduleAll();this.render();this.paintFlexVacation();this.flexSetFeedback(future?'أُلغيت الفترة.':'خلصت من بكرة.');}
        return;
      }
      case 'extend-vacation': if (Flex.extendVacation(btn.dataset.period)) {Notifications.scheduleAll();this.render();this.paintFlexVacation();this.flexSetFeedback('اتمدّدت يوم.');} else this.flexSetFeedback(`ما اتمدّدتش: الحد ${arDigits(14)} يوم، أو الفترة خلصت.`); return;
      case 'edit-vacation': {
        const p=Flex.vacationPeriods().find(x=>x.id===btn.dataset.period); if(!p) return;
        const f=this.flexForm(); f.kind=p.kind; f.start=p.start; f.end=p.end; f.scope=p.scope; f.habits=[...(p.habits||[])]; f.edit=p.id; f.picker='';
        this.paintFlexVacation(); this.el('flexVacationForm')?.scrollIntoView({block:'center'}); return;
      }
    }
  },
  rescueLowMood() { const mood=State.moods[DateUtils.todayStr()];return RESCUE_OPT_IN && (mood===1 || mood===2); },
  rescueButton(h,action,label,attributes='') {
    return `<button type="button" class="chip plan-chip" data-rescue="${action}" data-habit-id="${escapeAttr(h.id)}" ${attributes}>${label}</button>`;
  },
  rescueMiniHtml(h) {
    const d=DateUtils.todayStr();
    if (!RESCUE_OPT_IN || !Habits.canLogMini(h,d)) return '';
    const state=Habits.dayState(h,d), b=(...args)=>this.rescueButton(h,...args);
    const supportedFull=h.hType==='quant' || h.hType==='window' || (h.hType==='normal' && !Habits.isMulti(h) && !h.items.length);
    if (state==='done') return supportedFull && (h.minis[d] || Rescue.activeMini(h,d)) ? `<div class="rescue-mini" data-rescue-mini="promoted">${b('mini-revert-full','تراجع إلى المصغّرة')}</div>` : '';
    const text=`<span class="rescue-mini-text">${escapeHtml(CONNECT_OPT_IN?Connect.tiny(h):h.tiny)}</span>`;
    let controls='', promote='';
    if (h.hType==='quant') {
      const q=Rescue.quantity(h,d), goal=Rescue.threshold(h,d), half=Habits.targetOn(h,d)/2;
      controls=`<div class="rescue-quant-values"><strong>نسخة مصغّرة</strong> ${text}
        <span class="rescue-count" data-mini-amount="${q.amount}" data-mini-threshold="${goal}"><b dir="ltr">${q.amount} / ${goal}</b> ${escapeHtml(h.unit || '')}</span></div>
        <div class="chip-row">${b('mini-add','+1','data-value="1"')}${b('mini-add','+5','data-value="5"')}${b('mini-add','نصف الهدف',`data-value="${half}"`)}${b('mini-undo','تراجع آخر كمية',q.amount || Rescue.forHabit(h).days?.[d]?.length?'':'disabled')}</div>
        <div class="rescue-input-row"><input type="number" class="text-input" data-rescue-input="amount" aria-label="كمية النسخة المصغّرة" min="0" max="99999" step="any" inputmode="decimal" value="${q.amount}">${b('mini-manual','سجّل الكمية')}</div>
        <details class="rescue-settings"><summary>عدّل عتبة المصغّرة</summary><div class="rescue-input-row"><input type="number" class="text-input" data-rescue-input="threshold" aria-label="عتبة النسخة المصغّرة" min="0" max="${Habits.targetOn(h,d)}" step="any" inputmode="decimal" value="${goal}">${b('mini-threshold','احفظ العتبة')}</div></details>`;
    } else {
      controls=`<div class="ui-mini-copy"><strong>نسخة الدقيقتين</strong>${text}</div><div class="chip-row">${b('mini-toggle',state==='mini'?'تراجع عن المصغّرة':'سجّل النسخة المصغّرة',`aria-pressed="${state==='mini'}"`)}</div>`;
    }
    if (supportedFull) promote=b('mini-promote','أكملها كاملة');
    return `<section class="rescue-mini" data-rescue-mini="${state==='mini'?'logged':'ready'}" aria-label="النسخة المصغّرة">${controls}<div class="rescue-mini-bottom">${promote}${state==='mini'?'<span class="rescue-mini-badge">◆ مصغّرة • نصف نقطة</span>':''}</div></section>`;
  },
  rescueNegativeHtml(h) {
    if (!RESCUE_OPT_IN || h.hType!=='negative') return '';
    const d=DateUtils.todayStr(), rate=Rescue.rate(h), streak=Rescue.streaks(h), used=Rescue.usedThisWeek(h,d), allowance=Rescue.allowance(h,d);
    const available=Habits.isScheduled(h,new Date()) && !Habits.isPaused(h);
    const b=(...args)=>this.rescueButton(h,...args);
    return `<section class="rescue-negative" aria-label="خطة العادة السلبية">
      <div class="ui-negative-plan">
        ${h.trigger?`<span><b>المحفّز</b> ${escapeHtml(h.trigger)}</span>`:''}
        ${h.alternative?`<span><b>البديل الآن</b> ${escapeHtml(h.alternative)}</span>`:''}
      </div>
      ${available?`<div class="chip-row">${b('open-urge','موجة الرغبة')}<small class="vi-urge-help">سجّل «قاومت» من الموجة</small>${b('urge-slip-now',Rescue.lastSlip(h,d)?'راجع الزلّة':'سجّل زلّة')}</div>`:''}
      <div class="vi-resilience" data-resilience-result="${rate.resisted}/${rate.total}"><span>الصمود خلال 30 يوماً</span><bdi>${rate.resisted} / ${rate.total}</bdi><span>${rate.percent===null?'لا توجد أيام مجدولة':rate.percent+'%'}</span></div>
      <details class="ui-negative-metrics"><summary>تفاصيل السلاسل</summary><div>
      <span>أيام الزلّات هذا الأسبوع: <b dir="ltr" data-taper-result="${used}/${allowance}">${used} / ${allowance}</b></span>
      <span>سلسلة بلا زلّات: <b data-clean-streak="${streak.clean}">${streak.clean}</b></span>
      <span>سلسلة الالتزام بالخطة: <b data-plan-streak="${streak.plan}">${streak.plan}</b></span></div></details>
    </section>`;
  },
  openUrge(h,opener,skipTimer=false) {
    const d=DateUtils.todayStr(), prior=skipTimer && Rescue.lastSlip(h,d);
    this._rescueOpener=opener;
    this._response={id:h.id,d,kind:'urge',sessionId:generateId(),remaining:180000,end:performance.now()+180000};
    this.el('responseOverlay').classList.add('active');
    if (prior) this.openUrgeNote(h,prior.id);
    else if (skipTimer) this.selectUrge('slipped');
    else {
      this.el('responseTitle').textContent='موجة الرغبة';
      const identity=CONNECT_OPT_IN?Connect.identity(h,'urge'):h.identity;
      this.el('responseBody').innerHTML=`<p>خذ لحظة قبل أن تختار.</p>${h.alternative?`<p>البديل الآن: <strong>${escapeHtml(h.alternative)}</strong></p>`:''}${identity?`<p${CONNECT_OPT_IN?' data-p4-identity="urge"':''}>${escapeHtml(identity)}</p>`:''}
        <div class="rescue-timer"><span id="rescueTime" role="timer" aria-label="الوقت المتبقي" dir="ltr">3:00</span><button type="button" class="chip" id="rescueTimer" aria-pressed="false">أوقف المؤقت</button></div>
        <div class="chip-row"><button type="button" class="chip plan-chip" data-urge-result="resisted">قاومت</button><button type="button" class="chip plan-chip" data-urge-result="slipped">زللت</button></div>`;
      this._urgeTick=setInterval(()=>this.paintUrgeTimer(),150);
      this.el('responseClose').focus();
    }
  },
  paintUrgeTimer() {
    const session=this._response, node=this.el('rescueTime'), btn=this.el('rescueTimer');
    if (!node || session?.kind!=='urge') return;
    if (session.end!==null) session.remaining=Math.max(0,session.end-performance.now());
    const secs=Math.ceil(session.remaining/1000), text=`${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')}`;
    if (node.textContent!==text) node.textContent=text;
    if (secs===0) { session.end=null;clearInterval(this._urgeTick);btn.disabled=true;btn.textContent='انتهى المؤقت'; }
  },
  toggleUrgeTimer() {
    const s=this._response, btn=this.el('rescueTimer');
    if (s?.kind!=='urge' || s.remaining<=0) return;
    if (s.end!==null) { s.remaining=Math.max(0,s.end-performance.now());s.end=null; }
    else s.end=performance.now()+s.remaining;
    btn.setAttribute('aria-pressed',String(s.end===null));
    btn.textContent=s.end===null?'واصل المؤقت':'أوقف المؤقت';this.paintUrgeTimer();
  },
  selectUrge(result) {
    const s=this._response,h=s && Habits.getById(s.id);
    if (!h || s.kind!=='urge') return;
    if (!Rescue.record(h,s,result)) { this.toast('لم يمكن تسجيل الاختيار. لم نغيّر السجل.','error');return; }
    if (result==='slipped') this.openUrgeNote(h,s.sessionId);
    else this.closeResponse();
  },
  openUrgeNote(h,id) {
    clearInterval(this._urgeTick);
    const event=Rescue.events(h).find(e=>e.id===id);
    if (!event) { this.closeResponse();return; }
    this._response={id:h.id,kind:'urge-note',eventId:id};
    this.el('responseTitle').textContent='مراجعة الزلّة';
    this.el('responseBody').innerHTML=`<p>ماذا حدث؟ ذكر السبب اختياري.</p><div class="chip-row">${['ملل','توتر','صحبة','جوع','تعب','صدفة','غير ذلك'].map(a=>`<button type="button" class="chip" aria-pressed="${a===event.reason}" data-rescue-reason="${a}">${a}</button>`).join('')}</div>
      <label class="modal-label spaced-label" for="rescuePrep">كيف يمكنك الاستعداد للمرة القادمة؟ (اختياري)</label>
      <input id="rescuePrep" class="text-input" maxlength="120" value="${escapeAttr(event.prep || '')}">
      <button type="button" class="chip plan-chip" id="rescueNoteDone">تم</button>${CONNECT_OPT_IN?this.connectedButton('delete-slip','احذف تسجيل الزلّة'):''}`;
    this.el('responseClose').focus();
  },
  saveUrgeNote(reason) {
    const s=this._response,h=s && Habits.getById(s.id);
    if (!h || s.kind!=='urge-note') return;
    const note=this.el('rescuePrep').value.trim().slice(0,120);
    if (!Rescue.updateSlip(h,s.eventId,reason,note)) { this.toast('تعذّر حفظ الملاحظة.','error');return; }
    if (reason===undefined) this.closeResponse();
    else for (const btn of this.el('responseBody').querySelectorAll('[data-rescue-reason]')) btn.setAttribute('aria-pressed',String(btn.dataset.rescueReason===reason));
  },
  dismissResponse() {
    if (this._response?.kind==='slip') return this.saveRelapse();
    if (this._response?.kind==='urge-note') return this.saveUrgeNote();
    this.closeResponse();
  },
  onRescueAction(btn) {
    const h=Habits.getById(btn.dataset.habitId),d=DateUtils.todayStr();if (!h) return;
    const kind=btn.dataset.rescue;
    if (kind==='open-urge' || kind==='urge-slip-now') { this.openUrge(h,btn,kind==='urge-slip-now');return; }
    let ok=false;
    if (kind==='mini-toggle') ok=Habits.toggleMini(h,d);
    else if (kind==='mini-promote' && Habits.canLogMini(h,d) && !Habits.isDoneOn(h,d)) {
      if (h.hType==='quant') { Habits.toggleQuantComplete(h,d);ok=Habits.isDoneOn(h,d); }
      else ok=Habits.setCompletion(h,d,'completed');
    } else if (kind==='mini-revert-full' && Habits.canLogMini(h,d) && Habits.isDoneOn(h,d)) {
      if (h.hType==='quant') { Habits.toggleQuantComplete(h,d);ok=!Habits.isDoneOn(h,d); }
      else ok=Habits.setCompletion(h,d,null);
    } else if (kind==='mini-add') ok=Rescue.editQuantity(h,d,'add',Number(btn.dataset.value));
    else if (kind==='mini-undo') ok=Rescue.editQuantity(h,d,'undo');
    else if (kind==='mini-manual' || kind==='mini-threshold') {
      const input=btn.closest('.rescue-input-row').querySelector('input');
      if (!input.value || !input.checkValidity()) { input.reportValidity();if (!input.value) this.toast('أدخل كمية أولاً.','info');return; }
      ok=kind==='mini-manual'?Rescue.editQuantity(h,d,'set',input.valueAsNumber):Rescue.setThreshold(h,d,input.valueAsNumber);
      if (!ok && kind==='mini-threshold') { this.toast('اختَر عتبة أكبر من صفر وأقل من الهدف الكامل.','info');input.focus();return; }
    }
    if (ok) {
      const scope=btn.closest('.focus-item') ? '.focus-item' : '.habit-card';
      const target=kind==='mini-promote'?'mini-revert-full':kind==='mini-revert-full'?'mini-promote':kind;
      this.render();
      const item=[...document.querySelectorAll(scope)].find(el=>el.dataset.habitId===h.id);
      const same=[...item?.querySelectorAll(`[data-rescue="${target}"]:not(:disabled)`) || []];
      (same.find(el=>el.textContent===btn.textContent) || same[0] || item?.querySelector('.rescue-mini button:not(:disabled)'))?.focus({preventScroll:true});
    }
  },
  habitPlanActions(h) {
    const d = DateUtils.todayStr(), done = Habits.isDoneOn(h, d);
    const action = (a, label, attrs = '') => `<button type="button" class="chip plan-chip" data-action="${a}" data-habit-id="${h.id}" ${attrs}>${label}</button>`;
    if (RESCUE_OPT_IN && h.hType==='negative') return this.rescueNegativeHtml(h);
    if (Habits.isPaused(h)) return '';
    let out = '';
    if (h.hType === 'window') {
      const slot = Habits.windowSlot(h), open = Habits.canWindowMark(h, slot.key);
      const had = Habits.isDoneOn(h, slot.key);
      out += `<span class="window-time" dir="ltr">${Habits.windowLabel(h)}</span>`;
      out += open && !had ? action('mark-window', 'تم داخل النافذة ✓') : `<span>${had ? 'سُجّلت داخل النافذة' : 'التسجيل متاح داخل النافذة فقط'}</span>`;
    }
    if (!RESCUE_OPT_IN && Habits.liteEligible(h) && !done && Habits.isScheduled(h, new Date()) && Habits.dayState(h,d) !== 'rest') {
      const logged = !!h.minis[d];
      out += action('log-mini', logged ? '↩ إلغاء نسخة الدقيقتين' : 'نسخة الدقيقتين', `aria-pressed="${logged}"`);
      if (!logged) out += `<span>${escapeHtml(h.tiny)}</span>`;
    }
    if (h.hType === 'negative' && Habits.isScheduled(h, new Date())) {
      const t = Habits.taperStatus(h);
      if (t) out += `<span>هذا الأسبوع: ${t.slips} / ${t.allowed} أيام زلّة</span>`;
      if (h.trigger || h.alternative) out += action('show-alternative', 'المحفز والبديل');
      out += action('log-slip', Habits.getCompletion(h,d) === 'slipped' ? 'راجع سبب الزلّة' : 'حدثت اليوم');
    }
    return out ? `<div class="habit-plan-actions">${out}</div>` : '';
  },
  openResponse(h, kind, d = DateUtils.todayStr()) {
    this._response = { id: h.id, kind, d };
    this.el('responseTitle').textContent = kind === 'slip' ? 'مراجعة الزلّة' : 'خطتك وقت الضعف';
    const r = h.relapses[d] || {};
    this.el('responseBody').innerHTML = kind === 'slip' ? `<p>ماذا حدث؟ الإجابة اختيارية لتساعدك على فهم النمط دون لوم.</p>
      <div class="chip-row">${['ملل','توتر','صحبة','جوع','تعب','صدفة','غير ذلك'].map(x=>`<button type="button" class="chip ${x === r.reason ? 'active' : ''}" aria-pressed="${x === r.reason}" data-slip-reason="${x}">${x}</button>`).join('')}</div>
      <label class="modal-label spaced-label" for="relapsePrep">كيف أستعدّ للغد؟ — اختياري</label>
      <input id="relapsePrep" class="text-input" maxlength="120" value="${escapeAttr(r.prep || '')}">
      <button type="button" class="chip plan-chip" id="responseSave">تم</button>
      <button type="button" class="chip plan-chip" id="responseUndo">إلغاء تسجيل الزلّة</button>` :
      `<p><strong>${escapeHtml(h.name)}</strong></p>${h.trigger ? `<p>لو حصل: ${escapeHtml(h.trigger)}</p>` : ''}${h.alternative ? `<p>بدلها جرّب: ${escapeHtml(h.alternative)}</p>` : ''}${h.identity ? `<p>${escapeHtml(h.identity)}</p>` : ''}`;
    this.el('responseOverlay').classList.add('active'); this.el('responseClose').focus();
  },
  // Stage 4: one tap on the fixed skip-reason list. Optional: closing without a
  // reason keeps the skip and records no reason, which the statistics screen
  // then reports as an unreasoned skip instead of guessing.
  openSkipReason(h, d = DateUtils.todayStr()) {
    if (!h) return;
    this._response = { id: h.id, kind: 'skip', d };
    const cur = (h.skipReasons || {})[d] || '';
    this.el('responseTitle').textContent = 'لماذا تخطّيت اليوم؟';
    this.el('responseBody').innerHTML = `<p>سبب التخطي اختياري، ويُسجَّل مع اليوم ليساعدك على معرفة نمطك. التخطي يبقى كما هو بلا سبب.</p>
      <div class="chip-row">${SKIP_REASON_IDS.map(id=>`<button type="button" class="chip ${id === cur ? 'active' : ''}" aria-pressed="${id === cur}" data-skip-reason="${id}">${escapeHtml(SKIP_LABELS[id])}</button>`).join('')}</div>
      <button type="button" class="chip plan-chip" id="responseSave">تم</button>
      <button type="button" class="chip plan-chip" id="responseUndo">بلا سبب</button>`;
    this.el('responseOverlay').classList.add('active'); this.el('responseClose').focus();
  },
  saveSkipReason(reason) {
    const x = this._response, h = x && Habits.getById(x.id);
    if (!h || x.kind !== 'skip') return;
    if (!h.skipReasons) h.skipReasons = {};
    if (reason && Object.hasOwn(SKIP_LABELS, reason) && Habits.getCompletion(h, x.d) === 'skipped') h.skipReasons[x.d] = reason;
    else delete h.skipReasons[x.d];
    Storage.save();
    if (reason) this.openSkipReason(h, x.d); else this.closeResponse();
  },
  saveRelapse(reason) {
    const x = this._response, h = x && Habits.getById(x.id);
    if (!h || x.kind !== 'slip' || Habits.getCompletion(h,x.d) !== 'slipped') return;
    const prev = h.relapses[x.d] || {};
    const prep = String(this.el('relapsePrep')?.value || '').trim().slice(0,120);
    h.relapses[x.d] = { reason: reason ?? prev.reason ?? '', prep, at: prev.at || Date.now() };
    Storage.save();
    if (reason) this.openResponse(h, 'slip', x.d); else this.closeResponse();
  },
  closeResponse() {
    const weeklyOpener=this._weeklyReviewOpener;
    if (weeklyOpener && this._response?.kind==='connected-review' && State.currentView==='home') {
      this._p4Preview=null;
      this.openWeeklyReview(weeklyOpener,true);return;
    }
    this._weeklyReviewOpener=null;
    clearInterval(this._urgeTick);
    const flexOpener=this._flexOpener;this._flexOpener=null;
    const opener=this._rescueOpener, id=this._response?.id;
    const statsOpener=this._statsResponseOpener;this._statsResponseOpener=null;
    this.el('responseOverlay').classList.remove('active'); this._response=null;this._rescueOpener=null;this.render();
    if (statsOpener) {
      const {action,habitId,eventId}=statsOpener;
      const trigger=[...this.el('otherView').querySelectorAll('[data-p4]')].find(el=>el.dataset.p4===action && (action!=='edit-slip' || (el.dataset.habitId===habitId && el.dataset.eventId===eventId)));
      (trigger || document.querySelector('.nav-item[data-view="insights"]'))?.focus();
    }
    if (weeklyOpener?.isConnected) weeklyOpener.focus({preventScroll:true});
    if (opener) (opener.isConnected?opener:[...document.querySelectorAll('[data-rescue="open-urge"]')].find(b=>b.dataset.habitId===id))?.focus();
    if (flexOpener) (flexOpener.isConnected?flexOpener:document.querySelector(`[data-flex="${flexOpener.dataset.flex}"]`))?.focus();
  },
  // وقت تسجيل بصيغة قصيرة. -1 = بلا وقت
  logTimeLabel(ts) {
    if (!(ts > 0)) return 'بلا وقت';
    return new Date(ts).toLocaleTimeString('ar', { hour: 'numeric', minute: '2-digit' });
  },
  // صف التسجيلات في بطاقة العادة المتعددة: تسجيلات اليوم + زر تسجيل + زر تراجع
  checklistHtml(habit, dateStr = DateUtils.todayStr()) {
    if (!Habits.isChecklist(habit)) return '';
    const on = Habits.checkedIds(habit, dateStr);
    return `<div class="checklist-row">${habit.items.map(i => `<button type="button" class="chip check-item ${on.includes(i.id) ? 'on' : ''}" data-action="check-item" data-habit-id="${habit.id}" data-item-id="${i.id}" data-date="${dateStr}" aria-pressed="${on.includes(i.id)}">${on.includes(i.id) ? '✓ ' : ''}${escapeHtml(i.name)}</button>`).join('')}</div>`;
  },
  multiRowHtml(habit) {
    if (!Habits.isMulti(habit)) return '';
    const today = DateUtils.todayStr();
    const n = Habits.logCount(habit, today);
    const entries = Habits.logEntries(habit, today);
    const chips = entries.map(t => `<span class="log-chip">${this.logTimeLabel(t)}</span>`).join('');
    const arabic = n => String(n).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
    const progress = habit.perDay > 1 ? `<span dir="ltr">${n} / ${habit.perDay}</span>` : String(n);
    const unit = habit.perDay >= 3 && habit.perDay <= 10 ? 'مرات' : 'مرة';
    const goal = habit.perDay > 1 ? `<div class="multi-goal" data-multi-goal>${n > habit.perDay ? `${arabic(n)} ${n <= 10 ? 'تسجيلات' : 'تسجيلاً'} اليوم، الهدف ${arabic(habit.perDay)}` : `هدف ${habit.perDay === 2 ? 'مرتين' : arabic(habit.perDay)+' '+unit} يومياً`}</div>` : '';
    return `<div class="multi-row">
      ${goal}<div class="multi-count" aria-label="تسجيلات اليوم">${progress}<small>اليوم</small></div>
      <div class="log-chips">${chips || '<span class="log-empty">لا يوجد تسجيل اليوم</span>'}</div>
      <button type="button" class="log-btn" data-action="log-undo" data-habit-id="${habit.id}" aria-label="إلغاء آخر تسجيل" ${n ? '' : 'disabled'}>↩</button>
      <button type="button" class="log-btn add" data-action="log-add" data-habit-id="${habit.id}" aria-label="تسجيل مرة جديدة">＋</button>
    </div>`;
  },
  // مؤقت العادة الكمية: زر بدء/إيقاف مع العدّاد الحي (يُحدَّث كل ثانية من tickTimers)
  timerHtml(habit) {
    if (!habit.timer) return '';
    const running = !!habit.timerStart;
    return `<div class="timer-row">
      <span class="timer-readout" data-habit-id="${habit.id}">${running ? this.timerText(habit) : 'المؤقت متوقف'}</span>
      <button type="button" class="timer-btn ${running ? 'running' : ''}" data-action="timer-toggle" data-habit-id="${habit.id}">${running ? '⏸ إيقاف وتسجيل' : '▶ ابدأ المؤقت'}</button>
    </div>`;
  },
  timerText(habit) {
    const sec = Math.max(0, Math.floor((Date.now() - habit.timerStart) / 1000));
    const p = n => String(n).padStart(2, '0');
    return `${p(Math.floor(sec / 3600))}:${p(Math.floor(sec / 60) % 60)}:${p(sec % 60)}`;
  },
  // عدّاد حي: يعمل فقط ما دام في عادة بمؤقت جارٍ
  tickTimers() {
    const running = State.habits.some(h => h.timer && h.timerStart);
    if (!running) { clearInterval(this._timerTick); this._timerTick = null; return; }
    if (this._timerTick) return;
    this._timerTick = setInterval(() => {
      document.querySelectorAll('.timer-readout').forEach(el => {
        const h = Habits.getById(el.dataset.habitId);
        if (h && h.timerStart) el.textContent = this.timerText(h);
      });
      if (!State.habits.some(h => h.timer && h.timerStart)) this.tickTimers();
    }, 1000);
  },
  renderDayCell(habit, date) {
    const dateStr = DateUtils.format(date);
    const dayHabit = QuantitySlice.view(habit,dateStr);
    const status = Habits.getCompletion(habit, dateStr);
    const scheduled = Habits.isScheduled(habit, date);
    const isToday = DateUtils.isToday(date);
    const isFuture = date > new Date() && !isToday;
    let classes = 'day-cell';
    let quantMark = '';
    if (Habits.dayState(habit, dateStr) === 'before') {
      // قبل إنشاء العادة: خلية خامدة، لا حالة ولا تسجيل
      return `<div class="day-cell before" data-action="toggle-day" data-habit-id="${habit.id}" data-date="${dateStr}" role="button" tabindex="-1" aria-disabled="true" aria-label="${escapeHtml(habit.name)}، ${DateUtils.formatArabic(date)}، قبل إنشاء العادة">
      <div class="day-cell-label">${WEEKDAY_FULL[date.getDay()]}</div>
      <div class="day-cell-num">${date.getDate()}</div>
    </div>`;
    }
    if (dayHabit.hType === 'quant') {
      if (typeof status === 'number') {
        if (Habits.quantDone(habit, status, dateStr)) classes += ' completed quant';
        else classes += dayHabit.qMode === 'atMost' ? ' slipped quant-partial' : ' quant-partial';
        quantMark = `<span class="quant-mark">${status}</span>`;
      }
    } else {
      if (habit.hType === 'negative') {
        if (status === 'skipped') classes += ' skipped';
        else if (status === 'slipped') classes += ' slipped';
        else if (Habits.isDoneOn(habit, dateStr)) classes += ' completed';
      }
      else if (status === 'completed') classes += ' completed';
      else if (status === 'skipped') classes += ' skipped';
    }
    // عادة متعددة التسجيلات: عدّاد التسجيلات على الخلية، وجزئي لو لم يبلغ perDay
    if (Habits.isMulti(habit)) {
      const n = Habits.logCount(habit, dateStr);
      if (n > 0 && (n > 1 || habit.perDay > 1)) {
        quantMark = `<span class="quant-mark">${n}</span>`;
        classes += classes.includes(' completed') ? ' quant' : ' quant-partial';
      }
    }
    // إصلاح: يوم له سجل (مكتمل/متخطٍ) لا يُعلَّم "غير مجدول" مهما قال منطق النافذة
    if (Habits.dayState(habit,dateStr) === 'mini') classes += ' mini';
    if (!scheduled && status === null && !classes.includes(' completed')) classes += ' not-scheduled';
    if (isToday) classes += ' today';
    if (isFuture) classes += ' future';
    const neutral=this.flexStatus(habit,dateStr);
    if (neutral) {classes+=` flex-${neutral}`;quantMark=neutral==='freeze'?'<span class="quant-mark">◇</span>':'<span class="quant-mark">○</span>'; }
    const stLabels = { done: 'مكتمل', mini: 'إنجاز خفيف', rest: 'يوم راحة', pending: 'بانتظار الإكمال', missed: status === 'slipped' ? 'زلّة' : 'غير مكتمل' };
    const aria = `${habit.name}، ${DateUtils.formatArabic(date)}، ${neutral==='freeze'?'سلسلة محفوظة بالتجميد':neutral==='vacation'?'راحة مخططة':stLabels[Habits.dayState(habit,dateStr)]}${dayHabit.hType === 'quant' && typeof status === 'number' ? '، ' + status + (dayHabit.qMode === 'atMost' ? ' من حد أقصى ' : ' من ') + Habits.targetOn(habit,dateStr) : ''}${Habits.isMulti(habit) && Habits.logCount(habit, dateStr) ? '، ' + Habits.logCount(habit, dateStr) + ' تسجيل' : ''}`;
    // tabindex متحرك: خلية اليوم فقط في ترتيب Tab، والأسهم تنقل بين الأيام داخل البطاقة
    return `<div class="${classes}" data-action="toggle-day" data-habit-id="${habit.id}" data-date="${dateStr}" role="button" tabindex="${isToday ? 0 : -1}" aria-pressed="${Habits.isDoneOn(habit, dateStr)}" aria-label="${escapeHtml(aria)}">
      <div class="day-cell-label">${WEEKDAY_FULL[date.getDay()]}</div>
      <div class="day-cell-num">${date.getDate()}</div>
      ${quantMark}
      <svg class="check-icon" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
    </div>`;
  },
  uiEmptyScreen(kind, title, text) {
    const icons={focus:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',garden:'<path d="M12 20v-8M12 14C6 14 4 11 4 6c5 0 8 3 8 8Zm0 2c0-6 3-9 8-9 0 5-2 8-8 9ZM7 20h10"/>',insights:'<path d="M5 19V5m0 14h14M9 15v-3m4 3v-6m4 6v-8"/>'};
    return `<section class="ui-empty" data-ui-empty="${kind}"><div class="ui-empty-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${icons[kind]}</svg></div><h2>${title}</h2><p>${text}</p><button type="button" class="ui-add-habit" data-ui-quick-add><span aria-hidden="true">+</span> أضف عادة</button></section>`;
  },
  renderFocusView() {
    const active = document.activeElement;
    const activeControl = active?.closest('.focus-item [data-action]');
    const reselect = activeControl && ['quant-inc','quant-dec'].includes(activeControl.dataset.action)
      ? {action:activeControl.dataset.action,id:activeControl.dataset.habitId} : null;
    const today = new Date();
    const todayStr = DateUtils.todayStr();
    const dated=h=>STABILIZE_OPT_IN && h.hType==='window'?StablePolicies.windowDay(h,today):todayStr;
    const scheduled=Habits.orderStacked(State.habits.filter(h=>(STABILIZE_OPT_IN && h.hType==='window'?StablePolicies.windowScheduled(h,today):Habits.isScheduled(h,today)) && !Habits.isFrozen(h)));
    if (FLEX_OPT_IN) scheduled.sort((a,b)=>Number(this.flexRisk(b))-Number(this.flexRisk(a)));
    const ordinary=[...scheduled],suggest=CONNECT_OPT_IN && Connect.lowMood(todayStr), reordered=suggest && Connect.moodOrder(todayStr);
    if (reordered) {const easy=h=>STABILIZE_OPT_IN?Number(!!Habits.liteEligible(h))*4+(3-h.energy):Number(!!Habits.liteEligible(h))*2+Number(h.energy===1);scheduled.sort((a,b)=>easy(b)-easy(a));}
    const container = this.el('otherView');
    if (scheduled.length === 0) {
      container.innerHTML=State.habits.length
        ? this.uiEmptyScreen('focus','يوم راحة','لا توجد عادات مجدولة اليوم. يمكنك الاستراحة أو إضافة عادة جديدة.')
        : this.uiEmptyScreen('focus','ركّز على خطوة واحدة','أضف عادتك الأولى لتظهر هنا في أيامها المجدولة.');
      return;
    }
    // نفس قاعدة الرأس: المنتظر = مجدول ولم يُنجز وليس في يوم راحة
    const waiting=scheduled.filter(h=>{const st=Habits.dayState(h,dated(h));return st==='pending' || st==='missed' || (RESCUE_OPT_IN && st==='mini');}).length;
    const items = scheduled.map(h => {
      const identity=CONNECT_OPT_IN?Connect.identity(h,'focus',todayStr):'';
      const status = Habits.getCompletion(h, dated(h));
      const isDone = Habits.isDoneOn(h, dated(h));
      const isRest = Habits.dayState(h, dated(h)) === 'rest';
      let extra = '';
      if (h.hType === 'quant') {
        const v = typeof status === 'number' ? status : 0;
        extra = `<div class="focus-quant">
          <button class="focus-quant-btn" data-action="quant-dec" data-habit-id="${h.id}">−</button>
          <div class="focus-quant-value">${v} / ${h.qMode === 'atMost' ? 'حد أقصى ' : ''}${CONNECT_OPT_IN?Habits.targetOn(h,todayStr):h.target} ${escapeHtml(h.unit || '')}</div>
          <button class="focus-quant-btn" data-action="quant-inc" data-habit-id="${h.id}">+</button>
        </div>${this.timerHtml(h)}`;
      }
      if (Habits.isMulti(h)) {
        const n = Habits.logCount(h, todayStr);
        extra = `<div class="focus-quant">
          <button class="focus-quant-btn" data-action="log-undo" data-habit-id="${h.id}" aria-label="إلغاء آخر تسجيل" ${n ? '' : 'disabled'}>−</button>
          <div class="focus-quant-value">${h.perDay > 1 ? `<span dir="ltr">${n} / ${h.perDay}</span>` : uiCount(n,'time')}</div>
          <button class="focus-quant-btn" data-action="log-add" data-habit-id="${h.id}" aria-label="تسجيل مرة جديدة">+</button>
        </div>`;
      }
      const mini=this.rescueMiniHtml(h), risk=this.flexRiskHtml(h), low=(mini && this.rescueLowMood()) || risk;
      return `<div class="focus-item ${isDone ? 'done' : ''}${isRest ? ' rest' : ''}${low?' focus-rescue-first':''}" style="--habit-color:${safeColor(h.color)}" data-habit-id="${h.id}">
        ${low ? `<div class="focus-name focus-rescue-title">${escapeHtml(h.name)}</div>${risk}${mini}` : ''}
        <div class="focus-checkbox" data-action="focus-toggle" data-habit-id="${h.id}" role="checkbox" tabindex="0" aria-checked="${isDone}" aria-label="${escapeHtml(h.name)}">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <div class="focus-info">
          ${low?'':`<div class="focus-name">${escapeHtml(h.name)}</div>`}
          <div class="focus-meta">${Habits.scheduleLabel(h)} • ${Habits.typeLabel(h)}${isRest ? ' • ⏭ يوم راحة' : ''}${Habits.anchorOf(h) ? ' • ⛓ بعد ' + escapeHtml(Habits.anchorOf(h).name) : ''}</div>
          ${(!RESCUE_OPT_IN && !isDone && h.tiny) ? `<div class="focus-tiny">ابدأ بالأصغر: ${escapeHtml(h.tiny)}</div>` : ''}
          ${identity?`<p class="connected-identity" data-p4-identity="focus">${escapeHtml(identity)}</p>`:''}
          ${(!risk && !isDone && Habits.nudgeText(h)) ? `<div class="focus-tiny nudge">${escapeHtml(Habits.nudgeText(h))}</div>` : ''}
          ${extra}
          ${STABILIZE_OPT_IN && reordered?`<span class="focus-energy" data-p6-energy="${h.energy}">الطاقة: ${['','خفيفة','متوسطة','عالية'][h.energy]}</span>`:''}
          ${this.habitPlanActions(h)}
          ${low ? '' : mini}
        </div>
      </div>`;
    }).join('');
    container.innerHTML = `<div class="focus-view">
      <div class="focus-intro">
        <div class="focus-intro-title">ركز على اليوم</div>
        <div class="focus-intro-sub">${waiting === 0 ? 'لا توجد عادات تنتظر تسجيلك اليوم' : uiCount(waiting,'habit') + ' بانتظارك'}</div>
      </div>
      ${suggest?`<div class="connected-panel" data-mood-suggestion><span>مزاجك منخفض. يمكنك عرض العادات القصيرة والمصغّرة أولاً دون إخفاء أي عادة.</span>${this.connectedButton('mood-order',reordered?'ارجع للترتيب المعتاد':'جرّب ترتيباً أخف',`aria-pressed="${reordered}"`)}</div>`:''}${this.connectedStack(ordinary)}
      ${Habits.linkedSessions().map(r => `<button type="button" class="primary-wide" data-linked-session="${r.root.id}">▶ ابدأ العادات المترابطة من «${escapeHtml(r.root.name)}» (${r.pending} ${r.pending === 1 ? 'خطوة' : 'خطوات'})</button>`).join('')}
      ${items}
    </div>`;
    if (reselect) {
      const row = [...container.querySelectorAll('.focus-item')].find(el=>el.dataset.habitId===reselect.id);
      const controls = row && [...row.querySelectorAll('button[data-action]:not(:disabled)')];
      const target = controls?.find(el=>el.dataset.action===reselect.action);
      target?.focus({preventScroll:true});
    }
  },
  itemInsightsHtml() {
    const checklists = State.habits.filter(h => ItemHistory.canOpen(h));
    if (!checklists.length) return '';
    return `<section class="insight-card" aria-labelledby="itemInsightsTitle">
      <h2 class="insight-card-title" id="itemInsightsTitle">بنود العادات</h2>
      <div class="rh-stats-entries">${checklists.map(h => `<button type="button" class="rh-entry" aria-haspopup="dialog" data-item-history="${escapeAttr(h.id)}"><bdi>${escapeHtml(h.name)}</bdi><svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button>`).join('')}</div>
    </section>`;
  },
  renderGardenView() { Garden.render(); localizeDigits(document.body); snapType(document.body); },
  renderAchievementsView() {
    if (TRACKS_OPT_IN) {this.renderAchievementTracks();return;}
    const all = Achievements.getAll();
    const unlocked = all.filter(a => a.unlocked).length;
    const cards = all.map(a => `
      <div class="achievement-card ${a.unlocked ? '' : 'locked'}">
        <div class="achievement-icon">${a.icon}</div>
        <div class="achievement-title">${a.title}</div>
        ${a.level ? `<span class="ach-level ach-level-${a.level}">${({ bronze: 'برونزي', silver: 'فضي', gold: 'ذهبي' })[a.level]}</span>` : ''}
        <div class="achievement-desc">${a.desc}</div>
        ${(!a.unlocked && a.metric) ? `<div class="ach-progress"><div class="ach-progress-fill" style="width:${Math.round(a.cur / a.goal * 100)}%"></div></div><div class="achievement-desc">${a.cur} / ${a.goal}</div>` : ''}
      </div>
    `).join('');
    // الهدف الجاي (حكم المجلس): أقرب إنجاز مقفول بنسبة تقدّمه — الجهد يتضاعف قرب هدف مرئي
    const next = all.filter(a => !a.unlocked && a.metric && a.cur > 0).sort((x, y) => (y.cur / y.goal) - (x.cur / x.goal))[0];
    const nextHtml = next ? `<div class="insight-card" style="padding:16px;"><div class="insight-card-title">الهدف الجاي</div><div style="font-weight:700">${next.icon} ${next.title}</div><div class="achievement-desc">${next.desc}: ${next.cur} / ${next.goal}</div><div class="ach-progress"><div class="ach-progress-fill" style="width:${Math.round(next.cur / next.goal * 100)}%"></div></div></div>` : '';
    this.el('otherView').innerHTML = `<div class="achievements-container">
      <div class="insight-card" style="text-align:center; padding:24px;">
        <div class="insight-hero-number" style="font-size:48px;">${unlocked}/${all.length}</div>
        <div class="insight-hero-label" style="margin-top:8px;">إنجازات مفتوحة</div>
      </div>
      ${nextHtml}
      <div class="achievements-grid">${cards}</div>
    </div>`;
  },
  renderAchievementTracks() {
    TrustedBadges.check();
    const all=TrustedBadges.getAll(),legacy=TrustedBadges.legacy();
    const names=['برونزي','فضي','ذهبي','ماسي'];
    const card=a=>{
      const upcoming=a.goals.find(n=>!a.reached.includes(n) && !a.retained.includes(n)) || a.goals.at(-1);
      const chips=a.goals.length>1?`<div class="track-levels">${a.goals.map((n,i)=>`<span class="track-level ${a.reached.includes(n) || a.retained.includes(n)?'earned':''}">${a.id==='streak'?`<span class="vi-medal vi-medal-${i}">${VI_ICONS[i===3?'diamond':'medal']}</span><b>${names[i]}</b><small>${uiCount(n,'day')}</small>`:`${names[i]} <bdi>${n}</bdi>`}</span>`).join('')}</div>`:'';
      return `<article class="track-badge${a.id==='streak'?' ui-streak-hero':''}" data-track-badge="${a.id}" data-unlocked="${a.unlocked}"><div class="track-title"><h3><span class="vi-badge-icon">${VI_ICONS[({streak:'flame',noTwo:'shield',mini:'clock',wave:'wave',engineer:'steps',volume:'strength'})[a.id]||'medal']}</span>${a.title}</h3>${a.unlocked?'<span>مفتوح</span>':a.cur>0?'<span>قيد التقدّم</span>':''}</div><p>${a.desc}</p>${chips}<p class="track-raw" dir="rtl">${progressOutOf(Math.min(a.cur,upcoming), upcoming, trackGoalUnit(upcoming, a.unit))}</p><progress aria-label="تقدّم ${a.title}" value="${Math.min(a.cur,upcoming)}" max="${upcoming}"></progress>${a.retained.some(n=>!a.reached.includes(n))?'<p class="track-kept">المستوى السابق محفوظ؛ العدّ يعرض السجل الحالي.</p>':''}</article>`;
    };
    const archived=items=>items.length?`<details class="track-legacy"><summary>إنجازات سابقة محفوظة (${items.length})</summary><ul>${items.map(a=>`<li data-legacy-achievement="${a.id}"><b>${a.title}</b> · مفتوح سابقاً <p>${a.desc}</p></li>`).join('')}</ul></details>`:'';
    this.el('otherView').innerHTML=`<div class="achievements-container achievement-tracks"><header class="insight-card track-intro"><h2>مسارات الإنجازات</h2><p>تقدّمك من السجل، وإنجازاتك السابقة محفوظة.</p></header>${Object.entries(AchievementTracks).map(([key,title])=>`<section class="achievement-track" data-achievement-track="${key}" aria-labelledby="track-${key}"><h2 id="track-${key}">${title}</h2><div class="track-grid">${all.filter(a=>a.track===key).sort((a,b)=>Number(b.id==='streak')-Number(a.id==='streak')).map(card).join('')}</div>${archived(legacy.filter(a=>a.track===key))}</section>`).join('')}</div>`;
  },
  // القيم الافتراضية لنموذج المحرر (مصدر واحد لكل الأماكن)
  defaultDraft() {
    return {
      name: '', color: COLORS[1].value, scheduleType: 'daily', weeklyDays: [0,1,2,3,4,5,6], frequency: 3,
      intervalDays: 2, monthDays: [1], hType: 'normal', target: 8, unit: '', stack: '', after: '', tiny: '', identity: '', reminders: [],
      multi: false, perDay: 1, qMode: 'atLeast', timer: false, startDate: '', itemsText: '',
      energy: 2, trigger: '', alternative: '', taper: '', ramp: '', windowFrom: '06:00', windowTo: '08:00', windowReminder: false,
      domain: DEFAULT_DOMAIN, minutes: ''
    };
  },
  openEditor(habitId, opener = document.activeElement, restored = null) {
    this._editorReturnFocus = opener;
    Drafts.releaseEditor();
    State.editingHabitId = habitId;
    if (habitId) {
      const h = Habits.getById(habitId);
      if (!h) return;
      this.el('editorTitle').textContent = 'تعديل العادة';
      this.el('deleteSection').style.display = 'block';
      State.formDraft = {
        name: h.name, color: h.color, scheduleType: h.schedule.type,
        weeklyDays: [...h.schedule.days], frequency: h.schedule.frequency,
        intervalDays: h.schedule.interval, monthDays: [...h.schedule.monthDays],
        hType: h.hType, target: STABILIZE_OPT_IN && h.hType==='quant'?Habits.targetOn(h):h.target, unit: h.unit, stack: h.stack, after: h.after || '', tiny: h.tiny || '', identity: h.identity || '', reminders: [...h.reminders],
        multi: h.multi, perDay: h.perDay, qMode: h.qMode, timer: h.timer,
        startDate: DateUtils.format(new Date(h.createdAt)),
        itemsText: h.hType === 'normal' ? h.items.map(i => i.name).join('\n') : '',
        energy: h.energy, trigger: h.trigger, alternative: h.alternative, taper: h.taper ?? '', ramp: h.ramp || '',
        windowFrom: h.windowFrom, windowTo: h.windowTo, windowReminder: h.windowReminder,
        domain: h.domain || DEFAULT_DOMAIN, minutes: h.minutes ? String(h.minutes) : ''
      };
    } else {
      this.el('editorTitle').textContent = 'عادة جديدة';
      this.el('deleteSection').style.display = 'none';
      State.formDraft = this.defaultDraft();
      State.formDraft.unit = 'أكواب';
    }
    this.resetEditorSurface();
    this.renderEditor();
    this.collectEditorFields();
    this._editorBase = Phase1.copy(State.formDraft);
    if (restored) {
      if (!Drafts.adoptEditor(restored.draft)) { State.editingHabitId=null; return; }
      State.formDraft=restored.form;
      this.renderEditor();
      this.collectEditorFields();
      if (!this.editorHasChanges(State.formDraft,this._editorBase)) {
        Drafts.clearOwnedEditor(); State.editingHabitId=null; return;
      }
    }
    this.el('editorOverlay').classList.add('active');
    localizeDigits(this.el('editorOverlay'));
    this.el('habitNameInput').focus({preventScroll:true});
    if (restored) this.toast('استعدنا مسودة العادة التي كنت تكتبها.', 'info');
  },
  applyTemplate(id) {
    const t = HABIT_TEMPLATES.find(x => x.id === id); if (!t) return;
    this.collectEditorFields();
    State.formDraft = { ...this.defaultDraft(), ...t.fields, reminders: [...(t.fields.reminders || [])] };
    this.renderEditor();
  },
  resetEditorSurface() {
    this._bridgePreview=null;
    this.el('editorBridgeInfo').textContent='';
    this.el('editorOverlay').querySelectorAll('details').forEach(d => d.open = false);
    this.editorError();
    this.el('editorOverlay').querySelector('.modal').scrollTop = 0;
  },
  renderAfterSelect() {
    const sel = this.el('afterSelect'), me = State.editingHabitId, saved = State.formDraft.after;
    const opts = State.habits.filter(h => h.id !== me && !Phase1.wouldCycle(State.habits, me, h.id));
    sel.innerHTML = '<option value="">بدون</option>' + opts.map(h => `<option value="${escapeHtml(h.id)}">${escapeHtml(h.name)}</option>`).join('');
    if (saved && !opts.some(h => h.id === saved)) sel.add(new Option('ارتباط سابق غير متاح', saved));
    sel.value = saved;
  },
  editorError(message = '', id = '') {
    const box = this.el('editorError'), overlay = this.el('editorOverlay');
    const previous = overlay.querySelector('[aria-errormessage="editorError"]');
    if (previous) { previous.removeAttribute('aria-invalid'); previous.removeAttribute('aria-errormessage'); }
    box.textContent = message; box.hidden = !message;
    if (!id) return;
    const field=this.el(id), modal=overlay.querySelector('.modal');
    for (let node=field.parentElement; node && node!==overlay; node=node.parentElement) if (node.tagName==='DETAILS') node.open=true;
    field.setAttribute('aria-invalid','true'); field.setAttribute('aria-errormessage','editorError');
    field.focus({preventScroll:true});
    const top=overlay.querySelector('.modal-header').getBoundingClientRect().bottom+8;
    const b=field.getBoundingClientRect();
    if (b.top<top || b.bottom>modal.getBoundingClientRect().bottom-8) modal.scrollTop+=b.top-top;
  },
  editorKeys(e) {
    const overlay = this.el('editorOverlay');
    if (!overlay.classList.contains('active')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.closeEditor(); return; }
    if (e.key !== 'Tab') return;
    const targets = [...overlay.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary')].filter(el => {
      if (!el.getClientRects().length) return false;
      for (let d=el.parentElement.closest('details'); d; d=d.parentElement.closest('details')) {
        if (!d.open && el!==d.querySelector(':scope > summary')) return false;
      }
      return true;
    });
    if (!targets.length) return;
    const current = targets.indexOf(document.activeElement), next = e.shiftKey ? current - 1 : current + 1;
    if (current < 0 || next < 0 || next >= targets.length) {
      e.preventDefault(); targets[e.shiftKey ? targets.length-1 : 0].focus();
    }
  },
  renderChecklistRepeatHint() {
    const f=State.formDraft, hint=this.el('checklistRepeatHint');
    const conflict=f.hType==='normal' && f.multi && String(f.itemsText || '').trim()!=='';
    const text=conflict?'عند الحفظ، تكون الأولوية لقائمة التحقق، ولن يُفعّل التسجيل أكثر من مرة في اليوم.':'';
    if (hint.textContent!==text) hint.textContent=text;
    hint.hidden=!conflict;
  },
  // The five presets, then any custom domains this profile has, then the habit's
  // own id even if its domain was deleted: it shows as unclassified rather than
  // being moved somewhere the user did not choose.
  domainOptions(current) {
    const out = HABIT_DOMAIN_IDS.map(id => ({ id, label: DOMAIN_LABELS[id] }));
    for (const d of State.domains) out.push({ id: d.id, label: d.label });
    if (current && !out.some(o => o.id === current)) out.push({ id: current, label: 'مجال محذوف (غير مصنّف)' });
    return out;
  },
  renderDomainSelect(current) {
    const sel = this.el('habitDomainSelect');
    if (!sel) return;
    const want = current || DEFAULT_DOMAIN;
    sel.innerHTML = this.domainOptions(want).map(o => `<option value="${escapeAttr(o.id)}"${o.id === want ? ' selected' : ''}>${escapeHtml(o.label)}</option>`).join('');
    this.el('habitDomainCustomRow').hidden = true;
  },
  addCustomDomain() {
    const input = this.el('habitDomainCustom'), label = String(input.value || '').trim().slice(0, 20);
    if (!label) return;
    const existing = [...this.domainOptions('').filter(o => o.label === label)];
    if (existing.length) { this.renderDomainSelect(existing[0].id); State.formDraft.domain = existing[0].id; return; }
    if (State.domains.length >= 12) { this.toast('وصلت الحد الأقصى للمجالات المضافة (١٢).', 'error'); return; }
    const id = 'd_' + generateId().replace(/[^0-9a-zA-Z]/g, '').slice(0, 10);
    State.domains = [...State.domains, { id, label }];
    Storage.save();
    input.value = '';
    this.renderDomainSelect(id);
    State.formDraft.domain = id;
  },
  renderEditor() {
    const active = document.activeElement;
    const token = ['data-day','data-mday','data-color','data-template','data-unit-preset'].find(k => active?.hasAttribute(k));
    this.el('habitNameInput').value = State.formDraft.name || '';
    this.el('stackInput').value = State.formDraft.stack || '';
    this.el('tinyInput').value = State.formDraft.tiny || '';
    this.el('identityInput').value = State.formDraft.identity || '';
    this.renderAfterSelect();
    this.el('targetValue').textContent = State.formDraft.target;
    // إصلاح: مزامنة وحدة القياس المعروضة بجانب الرقم
    this.el('targetUnit').textContent = State.formDraft.unit || '';
    this.el('templatesSection').style.display = State.editingHabitId ? 'none' : 'block';
    this.el('templatesList').innerHTML = HABIT_TEMPLATES.map(t => `<button type="button" class="chip" data-template="${t.id}">${t.icon} ${t.title}</button>`).join('');
    this.el('unitPresets').innerHTML = UNIT_PRESETS.map(u => `<button type="button" class="chip" data-unit-preset="${u}">${u}</button>`).join('');
    this.el('checklistInput').value = State.formDraft.itemsText || '';
    this.renderChecklistRepeatHint();
    this.el('checklistOptions').style.display = State.formDraft.hType === 'normal' ? 'block' : 'none';
    this.el('startDateInput').max = DateUtils.todayStr();
    this.el('startDateInput').value = State.formDraft.startDate || '';
    const dd = State.formDraft;
    Object.entries({ energyInput:'energy', triggerInput:'trigger', alternativeInput:'alternative', taperInput:'taper', rampInput:'ramp', windowFrom:'windowFrom', windowTo:'windowTo' }).forEach(([id,k]) => { this.el(id).value = dd[k] ?? ''; });
    this.el('windowReminder').checked = dd.windowReminder;
    this.renderDomainSelect(dd.domain);
    this.el('habitMinutesInput').value = dd.minutes ?? '';
    this.el('negativeOptions').hidden = dd.hType !== 'negative';
    this.el('windowOptions').hidden = dd.hType !== 'window';
    this.el('editorWindowReminderPanel').hidden = dd.hType !== 'window';
    this.el('editorCustomReminders').hidden = dd.hType === 'window';
    this.el('energyOptions').hidden = dd.hType !== 'normal';
    this.el('tinyInput').closest('.modal-section').hidden = (dd.hType==='negative' || (!RESCUE_OPT_IN && dd.hType==='window')) || (dd.hType === 'quant' && dd.qMode === 'atMost');
    if (RESCUE_OPT_IN) this.el('taperInput').nextElementSibling.textContent=State.editingHabitId?'يبدأ التغيير غداً. الحد ينقص يوماً كل أسبوع حتى الصفر؛ لن يتغيّر سجل الأيام الماضية.':'ينخفض الحد بمقدار يوم كل أسبوع حتى يصل إلى الصفر. تبقى الزلّة مسجّلة ولا تُحسب مقاومة.';
    this.el('rampRow').hidden = dd.qMode === 'atMost';
    this.el('quantExtraOptions').hidden = dd.qMode === 'atMost';
    this.el('unitInput').value = State.formDraft.unit || '';
    this.el('colorGrid').innerHTML = COLORS.map(c => `<button type="button" class="color-swatch ${c.value === State.formDraft.color ? 'selected' : ''}" style="background:${c.value}" data-color="${c.value}" aria-label="${c.name}" aria-pressed="${c.value === State.formDraft.color}"></button>`).join('');
    document.querySelectorAll('#habitTypeSegmented .segmented-btn').forEach(btn => {
      const selected = btn.dataset.htype === State.formDraft.hType;
      btn.classList.toggle('active', selected); btn.setAttribute('aria-pressed', String(selected));
    });
    this.el('quantOptions').style.display = State.formDraft.hType === 'quant' ? 'block' : 'none';
    document.querySelectorAll('#scheduleSegmented .segmented-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.type === State.formDraft.scheduleType);
    });
    this.el('weeklyOptions').style.display = State.formDraft.scheduleType === 'weekly' ? 'block' : 'none';
    this.el('frequencyOptions').style.display = State.formDraft.scheduleType === 'frequency' ? 'block' : 'none';
    this.el('weekdayGrid').innerHTML = [0,1,2,3,4,5,6].map(idx => { const on = State.formDraft.weeklyDays.includes(idx); return `<button type="button" class="weekday-btn ${on ? 'selected' : ''}" data-day="${idx}" aria-pressed="${on}"><span class="weekday-dot" aria-hidden="true"></span><span class="weekday-name">${WEEKDAY_FULL[idx].replace(/^ال/, '')}</span></button>`; }).join('');
    this.el('freqValue').textContent = State.formDraft.frequency;
    this.el('targetMinus').disabled = State.formDraft.target <= 1;
    const dr = State.formDraft;
    // تسجيلات متعددة: للعادة العادية فقط
    this.el('multiOptions').style.display = dr.hType === 'normal' ? 'block' : 'none';
    const mt = this.el('multiToggle'); mt.classList.toggle('on', !!dr.multi); mt.setAttribute('aria-checked', dr.multi ? 'true' : 'false');
    this.el('perDayOptions').style.display = (dr.hType === 'normal' && dr.multi) ? 'block' : 'none';
    this.el('perDayValue').textContent = dr.perDay;
    this.el('perDayMinus').disabled = dr.perDay <= 1;
    this.el('perDayPlus').disabled = dr.perDay >= 20;
    this.el('perDayHint').textContent = dr.perDay === 1
      ? 'يكفي تسجيل واحد لإكمال اليوم. تُحفظ التسجيلات الإضافية دون احتسابها. اليوم يُحسب مرة واحدة في السلسلة والإحصائيات.'
      : `يكتمل اليوم عندما تسجّل ${uiCount(dr.perDay,'time',true)}. اليوم يُحسب مرة واحدة في السلسلة والإحصائيات.`;
    // كمية: على الأقل/على الأكثر والمؤقت
    document.querySelectorAll('#qModeSegmented .segmented-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.qmode === dr.qMode));
    this.el('timerRow').style.display = dr.qMode === 'atLeast' ? 'flex' : 'none';
    const tt = this.el('timerToggle'); tt.classList.toggle('on', !!dr.timer && dr.qMode === 'atLeast'); tt.setAttribute('aria-checked', (dr.timer && dr.qMode === 'atLeast') ? 'true' : 'false');
    this.el('targetLabel').textContent = dr.qMode === 'atMost' ? 'الحد الأقصى اليومي' : 'الهدف اليومي';
    // جداول جديدة
    this.el('intervalOptions').style.display = dr.scheduleType === 'interval' ? 'block' : 'none';
    this.el('intervalValue').textContent = dr.intervalDays;
    const current=Habits.getById(State.editingHabitId), anchorHint=this.el('intervalAnchorHint');
    const keepAnchor=current && (Habits.recordedDates(current).length || current.pauses?.length || current.revivedAt);
    anchorHint.hidden=!(dr.scheduleType==='interval' && keepAnchor);
    anchorHint.textContent=keepAnchor?`يُحسب التكرار ابتداءً من ${current.schedule.anchor || Habits._createdStr(current)}. عند وجود سجل سابق، لا يغيّر تعديل تاريخ البداية التاريخ الذي يُحسب منه التكرار.`:'';
    this.el('intervalMinus').disabled = dr.intervalDays <= 2;
    this.el('intervalPlus').disabled = dr.intervalDays >= 60;
    this.el('monthOptions').style.display = dr.scheduleType === 'monthdays' ? 'block' : 'none';
    let mg = '';
    for (let i = 1; i <= 31; i++) mg += `<button type="button" class="weekday-btn ${dr.monthDays.includes(i) ? 'selected' : ''}" data-mday="${i}">${i}</button>`;
    mg += `<button type="button" class="weekday-btn wide ${dr.monthDays.includes(32) ? 'selected' : ''}" data-mday="32">آخر يوم</button>`;
    this.el('monthGrid').innerHTML = mg;
    // تذكيرات متعددة
    this.el('reminderList').innerHTML = dr.reminders.map((t, i) => `<div class="reminder-item">
      <input type="time" class="text-input reminder-time" id="editorReminderTime${i}" data-idx="${i}" value="${escapeHtml(t || '')}" aria-label="وقت التذكير ${i + 1}">
      <button type="button" class="reminder-remove" data-idx="${i}" aria-label="حذف التذكير ${i + 1}">✕</button>
    </div>`).join('');
    this.el('reminderAdd').disabled = dr.reminders.length >= 6;
    this.paintEditorSummaries();
    if (token && !active.isConnected) this.el('editorOverlay').querySelector(`[${token}="${CSS.escape(active.getAttribute(token))}"]`)?.focus({preventScroll:true});
    this.updateBridgePreview();
    syncAria();
  },
  paintEditorSummaries() {
    { const fd = this.el('frequencyDisclosure'); if (fd) fd.open = true; }
    const d=State.formDraft, valid=[...new Set(d.reminders.filter(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))];
    const windowed=d.hType==='window', times=windowed?(d.windowReminder && d.windowFrom?[d.windowFrom]:[]):valid;
    const dayList=d.weeklyDays;
    const schedule={daily:'كل يوم',weekly:dayList.length===7?'كل يوم':dayList.length?`${dayList.length} أيام في الأسبوع`:'لم تُحدّد الأيام',
      frequency:`${uiCount(d.frequency,'time')} أسبوعياً`,interval:`كل ${uiCount(d.intervalDays,'day',true)}`,
      monthdays:d.monthDays.length?`${d.monthDays.length} من أيام الشهر`:'لم تُحدّد الأيام'};
    const styleName={daily:'يومية',weekly:'أيام محددة',frequency:'مرات بالأسبوع',interval:'كل عدة أيام',monthdays:'أيام الشهر'};
    this.el('editorFrequencySummary').textContent=styleName[d.scheduleType] || '';
    { const det=this.el('editorFrequencyDetail'); if(det) det.textContent=schedule[d.scheduleType] || ''; }
    const items=String(d.itemsText || '').split('\n').filter(v=>v.trim()).length;
    this.el('editorItemsSummary').textContent=items?`${arabicDigits(items)} بنود`:'لا بنود';
    const afterHabit=d.after?Habits.getById(d.after):null;
    const stackFirst=String(d.stack||'').split('\n').map(v=>v.trim()).filter(Boolean)[0]||'';
    const startParts=[afterHabit?afterHabit.name:'',stackFirst].filter(Boolean);
    const startEl=this.el('editorStartSummary');
    if(startEl) startEl.textContent=startParts.length?startParts.join(' · '):'اختياري';
    const note=this.el('editorFirstReminderNote');
    note.hidden=true; note.textContent=windowed?'أول النافذة':'أول وقت محفوظ';
    this.el('editorFirstReminder').textContent=times[0] ? (arabicTimeLabel(times[0])||times[0]) : 'بدون تذكير';
    this.el('editorReminderManage').textContent=`إدارة التذكيرات (${times.length})`;
    this.paintEditorPreview(schedule[d.scheduleType] || '');
  },
  paintEditorPreview(scheduleText) {
    const d = State.formDraft || {};
    const name = this.el('editorPreviewName'), meta = this.el('editorPreviewMeta'), dot = this.el('editorPreviewDot');
    if (!name || !meta) return;
    const days = (Array.isArray(d.weeklyDays) ? [...d.weeklyDays] : []).filter(i => Number.isInteger(i) && i >= 0 && i <= 6).sort((a, b) => a - b);
    const dayText = days.map(i => WEEKDAY_FULL[i].replace(/^ال/, '')).join('، ');
    const parts = [];
    const line = (d.scheduleType === 'weekly' && dayText) ? dayText : scheduleText;
    if (line) parts.push(line);
    const windowed = d.hType === 'window' && d.windowReminder && d.windowFrom;
    const times = (windowed ? [d.windowFrom] : (Array.isArray(d.reminders) ? [...d.reminders] : [])).filter(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)).sort();
    const firstTime = times.length ? arabicTimeLabel(times[0]) : '';
    if (firstTime) parts.push(firstTime);
    name.textContent = String(d.name || '').trim() || 'عادة جديدة';
    meta.textContent = parts.join(' · ');
    if (dot) dot.style.background = d.color || 'var(--paper-clay)';
    const nextEl = this.el('editorNextDates');
    if (nextEl) {
      const probe = { hType: d.hType, createdAt: Date.parse((d.startDate || DateUtils.todayStr()) + 'T00:00:00'),
        schedule: { type: d.scheduleType, days: [...(d.weeklyDays || [])], frequency: d.frequency, interval: d.intervalDays || 2, monthDays: [...(d.monthDays || [])], anchor: d.startDate || DateUtils.todayStr() } };
      const out = []; const base = new Date();
      for (let i = 0; i < 60 && out.length < 3; i++) {
        const day = DateUtils.addDays(base, i);
        let ok = false;
        try { ok = Habits.isScheduled(probe, day); } catch (_) { ok = false; }
        if (ok) out.push(day);
      }
      const labels = out.map((day, i) => `${WEEKDAY_FULL[day.getDay()]} ${arabicDigits(day.getDate())}${i === 0 ? ' ' + MONTHS[day.getMonth()] : ''}`);
      nextEl.textContent = labels.length ? `المواعيد الجاية: ${labels.join(' · ')}` : '';
      nextEl.hidden = !labels.length;
    }
  },
  updateBridgePreview() {
    const h=Habits.getById(State.editingHabitId), m=QuantitySlice.marker(h);
    const ready=QuantitySlice.canPresent(h,State.formDraft.hType);
    const showCancel=QuantitySlice.shared(h) && !!m;
    this.el('editorBridgePanel').hidden=!ready && !showCancel;
    this.el('editorBridgePreview').hidden=!ready;
    this.el('editorBridgeCancel').hidden=!showCancel;
    if (!ready) { this._bridgePreview=null; this.el('editorBridgeInfo').textContent=''; }
    if (showCancel && !ready) this.el('editorBridgeInfo').textContent=m.active || DateUtils.todayStr()>=m.cutover ? 'الفترة الجديدة نافذة ولا يمكن إلغاؤها.' : `فترة مجدولة تبدأ في ${m.cutover}.`;
  },
  previewBridge() {
    this.collectEditorFields();
    const h=Habits.getById(State.editingHabitId), f=Phase1.canonical(State.formDraft), base=Phase1.canonical(this._editorBase);
    this._bridgePreview=null;
    if (!QuantitySlice.eligible(h,f,base)) return this.editorError('هذه المعاينة التجريبية تدعم تغيير النوع وحده.','habitTypeSegmented');
    const m=QuantitySlice.marker(h), d=m?.cutover || QuantitySlice.cutover();
    this._bridgePreview={id:h.id,form:f,day:d};
    this.editorError();
    const label={normal:'عادة عادية',quant:'عادة كمية',negative:'عادة سلبية',window:'نافذة زمنية'}[f.hType];
    this.el('editorBridgeInfo').textContent=`معاينة محلية فقط: ${label} من ${d}، بدون تغيير السجل السابق. ${m?'لن يبدأ النوع الجديد حتى إغلاق النافذة القديمة إن وجدت.':'الحفظ يحدد الفترة؛ افتح المعاينة مرة أخرى في يوم البدء للتفعيل.'}`;
  },
  cancelBridge() {
    if (this._bridgeLinkBusy) return;
    const h=Habits.getById(State.editingHabitId);
    if (!QuantitySlice.cancelShared(h)) return this.editorError('الفترة نافذة أو لم يمكن إلغاؤها. لم نغيّر السجل.','habitTypeSegmented');
    this.closeEditor(); this.render(); this.toast('أُلغيت الفترة المجدولة محلياً.','success');
  },
  closeEditor({refreshSuggestions = true, clearDraft = true} = {}) {
    if (this._bridgeLinkBusy) return;
    this._bridgePreview=null; this.el('editorBridgeInfo').textContent='';
    this.el('editorOverlay').classList.remove('active'); State.editingHabitId = null;
    if (clearDraft) Drafts.clearOwnedEditor(); else Drafts.releaseEditor();
    const target = this._editorReturnFocus;
    if (target?.isConnected && target.getClientRects().length) target.focus({preventScroll:true});
    else this.el('fabBtn')?.focus({preventScroll:true});
    if (refreshSuggestions) window.phase1Suggestions?.tick();
  },
  // يقرأ حقول النص الحالية داخل formDraft (لأن بعضها لا يُحدَّث إلا عند حدث change)
  collectEditorFields() {
    State.formDraft.name = this.el('habitNameInput').value;
    State.formDraft.unit = this.el('unitInput').value;
    State.formDraft.stack = this.el('stackInput').value;
    State.formDraft.tiny = this.el('tinyInput').value;
    State.formDraft.identity = this.el('identityInput').value;
    State.formDraft.after = this.el('afterSelect').value;
    State.formDraft.startDate = this.el('startDateInput').value || '';
    State.formDraft.itemsText = this.el('checklistInput').value;
    State.formDraft.domain = this.el('habitDomainSelect').value || DEFAULT_DOMAIN;
    State.formDraft.minutes = this.el('habitMinutesInput').value;
    this.renderChecklistRepeatHint();
    Object.entries({ energyInput:'energy', triggerInput:'trigger', alternativeInput:'alternative', taperInput:'taper', rampInput:'ramp', windowFrom:'windowFrom', windowTo:'windowTo' }).forEach(([id,k]) => { State.formDraft[k] = this.el(id).value; });
    State.formDraft.windowReminder = this.el('windowReminder').checked;
    // أوقات التذكير الظاهرة (يجوز أن يكون بعضها فارغاً أثناء الكتابة)
    const rt = [...document.querySelectorAll('#reminderList .reminder-time')];
    if (rt.length === State.formDraft.reminders.length) State.formDraft.reminders = rt.map(i => i.value);
    this.paintEditorSummaries();
  },
  // بعد إعادة التحميل: لو كان محرر مفتوح بمسودة نفتحه بها
  syncEditorDraftEvent(e,overlay) {
    if (!overlay.classList.contains('active') || !e.composedPath().includes(overlay) || e.target.closest?.('summary,[data-editor-only]')) return;
    this.syncEditorDraft();
  },
  syncEditorDraft() {
    this.collectEditorFields();
    if (this.editorHasChanges(State.formDraft,this._editorBase)) Drafts.saveEditor();
    else Drafts.clearOwnedEditor();
  },
  editorReminderEdit(raw,base,f,creating=false) {
    if (f.hType==='window' || (!creating && Phase1.same(raw.reminders,base.reminders))) return {changed:false};
    const seen=new Set();
    for (const [i,t] of raw.reminders.entries()) {
      const field=`editorReminderTime${i}`;
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) return {changed:true,error:'أدخل وقت التذكير أو احذف هذا الصف.',field};
      if (seen.has(t)) return {changed:true,error:'وقت التذكير مكرّر. اختر وقتاً مختلفاً أو احذف التذكير المكرّر.',field};
      seen.add(t);
    }
    // The existing raw order is durable until the user makes a real reminder edit.
    return {changed:!Phase1.same(f.reminders,base.reminders)};
  },
  editorHasChanges(raw,base,f=Phase1.canonical(raw),start=Phase1.canonical(base),reminders=this.editorReminderEdit(raw,base,f)) {
    const editable=Phase1.editable(f);
    if (RESCUE_OPT_IN && f.hType==='window') editable.push('tiny');
    if (f.hType==='normal') editable.push('itemsText');
    return editable.some(k => k==='reminders' ? reminders.changed
      : (k!=='startDate' || f.startDate!=='') && !Phase1.same(f[k],start[k]));
  },
  restoreDrafts() {
    const d = Drafts.read();
    if (!d || !d.form) return;
    if (d.editingId && !Habits.getById(d.editingId)) { if (Drafts.adoptEditor(d)) Drafts.clearOwnedEditor(); return; }
    const form = { ...d.form };
    if (form.hType === 'routine') {
      form.hType = 'normal';
      form.itemsText = typeof form.routineText === 'string' ? form.routineText : (form.itemsText || '');
      form.multi = false;
      form.perDay = 1;
    }
    delete form.routineText;
    // مسودة من إصدار قديم: التذكير الواحد صار قائمة
    if (!Array.isArray(form.reminders)) form.reminders = form.reminder ? [form.reminder] : [];
    delete form.reminder;
    const staged = { ...this.defaultDraft(), ...form };
    staged.color = safeColor(staged.color);
    this.openEditor(d.editingId || null, document.activeElement, {draft:d,form:staged});
  },
  async saveEditor() {
    if (this._bridgeLinkBusy) return;
    this.collectEditorFields();
    const raw = State.formDraft, base = this._editorBase;
    let f = Phase1.canonical(raw), start = Phase1.canonical(base);
    const old = State.editingHabitId ? Habits.getById(State.editingHabitId) : null;
    const err = (msg, id) => this.editorError(msg,id);
    if (!f.name) return err('اكتب اسم العادة أولاً.','habitNameInput');
    const dateField=this.el('startDateInput'), taperField=this.el('taperInput');
    if (dateField.validity.badInput || (raw.startDate && (!QuantitySlice.date(raw.startDate) || raw.startDate>DateUtils.todayStr()))) {
      return err('اكتب تاريخ بداية صحيح: اليوم أو تاريخ قبله.','startDateInput');
    }
    const minutesField=this.el('habitMinutesInput');
    if (minutesField && (minutesField.validity.badInput || (String(raw.minutes ?? '')!=='' && !/^\d{1,3}$/.test(String(raw.minutes).trim())))) {
      return err('المدة المقدرة بالدقائق: عدد صحيح من ١ إلى ٦٠٠، أو اتركها فارغة.','habitMinutesInput');
    }
    if (f.minutes !== null && (f.minutes < 1 || f.minutes > 600)) return err('المدة المقدرة بالدقائق: عدد صحيح من ١ إلى ٦٠٠، أو اتركها فارغة.','habitMinutesInput');
    if (f.hType==='negative' && (taperField.validity.badInput || (taperField.value!=='' && (!taperField.validity.valid || !/^[0-7]$/.test(taperField.value))))) {
      return err('أدخل عدداً صحيحاً من ٠ إلى ٧، أو اترك الحقل فارغاً.','taperInput');
    }
    if (old && f.startDate && f.startDate!==start.startDate) {
      const first=Habits.recordedDates(old)[0];
      if (first && f.startDate>first) return err('لا يمكن أن يكون تاريخ البداية بعد أول يوم مسجّل.','startDateInput');
    }
    const reminders=this.editorReminderEdit(raw,base,f,!old);
    if (reminders.error) return err(reminders.error,reminders.field);
    if (f.hType==='quant' && f.qMode==='atLeast' && f.timer && !f.unit &&
        old?.hType==='quant' && start.qMode==='atLeast' && start.timer && start.unit) {
      return err('أدخل وحدة القياس، مثل دقيقة، أو أوقف المؤقت.', 'unitInput');
    }
    if (old && !this.editorHasChanges(raw,base,f,start,reminders)) { this.closeEditor({refreshSuggestions:false, clearDraft:false}); return; }
    if (f.scheduleType === 'monthdays' && !f.monthDays.length) return err('اختر يوماً واحداً على الأقل من الشهر.', 'monthGrid');
    if (f.scheduleType === 'weekly' && !f.weeklyDays.length) return err('اختر يوماً واحداً على الأقل من الأسبوع.', 'weekdayGrid');
    if (old && f.hType !== old.hType && (QuantitySlice.shared(old) || QuantitySlice.marker(old) || Habits.typeChangeRisk(old))) {
      const p=this._bridgePreview;
      if (!p || p.id!==old.id || !Phase1.same(p.form,f)) return err('لم نحفظ التغيير. تحويل هذا النوع قد يفقد تاريخ العادة أو إعداداتها.', 'habitTypeSegmented');
      let outcome;
      if (ACTIVATION_LINK_OPT_IN) {
        this._bridgeLinkBusy=true;
        this.el('editorSave').disabled=true;
        try { outcome=await QuantitySlice.finishLinked(old,f,start,p.day); }
        catch(e) { outcome=e?.code==='revision_conflict'?'stale':'unconfirmed'; }
        finally { this._bridgeLinkBusy=false; this.el('editorSave').disabled=false; }
      } else outcome=QuantitySlice.finish(old,f,start,p.day);
      if (!['scheduled','activated'].includes(outcome)) {
        const messages={stale:'النسخة المحلية قديمة. لم نغيّر نوع العادة أو سجلها.',unconfirmed:'لم يصل تأكيد الحفظ. السجل المعروض على هذا الجهاز ما زال كما هو. أعد فتح المعاينة وحاول مرة أخرى.',effective:'الفترة نافذة بالفعل. لا يمكن استبدال سجلها بتحويل عكسي.',timer:'أوقف المؤقت النشط قبل المتابعة.',window:'النافذة السابقة ما زالت مفتوحة. لم يتغير نوع العادة.',pending:'الفترة مجدولة بالفعل. لم ننشئ فترة ثانية.',outdated:'أعد المعاينة بنفس الإعدادات المجدولة.',storage:'تعذّر الحفظ. لم نغيّر العادة.'};
        return err(messages[outcome] || 'هذا التحويل غير مدعوم في المعاينة المحلية.', 'habitTypeSegmented');
      }
      this.closeEditor(); this.render();
      this.toast(outcome==='scheduled'?'تم تحديد الفترة الجديدة في النسخة التجريبية':'بدأت الفترة التجريبية الجديدة','success');
      return;
    }
    const list = f.hType === 'normal', lines = list ? f.itemsText : [];
    if (list && (lines.length > 12 || lines.some(n => n.length > 40))) return err('الحد 12 بنداً، و40 حرفاً لكل بند.', 'checklistInput');
    if (f.hType === 'window' && (!f.windowFrom || !f.windowTo || f.windowFrom === f.windowTo)) return err('حدد بداية ونهاية مختلفتين للنافذة.', 'windowFrom');
    if (f.hType==='quant' && f.qMode==='atLeast' && f.timer && !f.unit &&
        (!old || f.hType!==old.hType || f.timer!==start.timer || f.unit!==start.unit)) f.unit='دقيقة';
    if (f.after && (!old || f.after !== old.after) && Phase1.wouldCycle(State.habits, old?.id, f.after)) return err('لا يمكن حفظ ارتباط دائري.', 'afterSelect');
    const editable = Phase1.editable(f);
    if (RESCUE_OPT_IN && f.hType==='window') editable.push('tiny');
    const patch = Object.fromEntries(editable.filter(k => !old ||
      (k==='reminders' ? reminders.changed : !Phase1.same(f[k],start[k]))).map(k => [k, f[k]]));
    if (patch.startDate === '') delete patch.startDate;
    if (f.hType === 'normal' && lines.length && (!old || patch.multi !== undefined || !Phase1.same(f.itemsText,start.itemsText))) { patch.multi = false; patch.perDay = 1; }
    if (list && (!old || f.hType !== old.hType || !Phase1.same(f.itemsText,start.itemsText))) {
      if (old && Object.keys(old.checks).length && (lines.length !== old.items.length || lines.some(n => !old.items.some(i => i.name === n)))) {
        return err('لم نحفظ التغيير. تعديل قائمة بنود لها تسجيلات قد يغيّر الأيام السابقة. يمكنك إعادة ترتيبها.', 'checklistInput');
      }
      patch.items = lines.map(n => ({ id: old?.items.find(i => i.name === n)?.id || generateId(), name:n }));
    }
    if (old && Object.keys(old.logs).length && ((patch.multi !== undefined && patch.multi !== old.multi) || (patch.perDay !== undefined && patch.perDay !== old.perDay))) {
      return err('لم نحفظ التغيير. هذا الخيار سيغيّر سجل التكرارات السابق.','multiToggle');
    }
    if (f.hType === 'quant' && patch.qMode === 'atMost') {
      if (old?.timerStart) return err('أوقف المؤقت قبل تغيير نوع الهدف حتى لا تضيع الجلسة.', 'qModeSegmented');
      if (old?.timer) patch.timer = false;
    }
    this.editorError();
    if (!Object.keys(patch).length) { this.closeEditor({refreshSuggestions:false, clearDraft:false}); return; }
    if (old) {
      if (!Habits.update(old.id,patch)) { if (RESCUE_OPT_IN) this.toast('تعذّر حفظ التغيير.','error');return; }
    } else {
      Habits.create(patch);
    }
    const remindersChanged = !old || Object.hasOwn(patch,'reminders') || Object.hasOwn(patch,'windowReminder') || Object.hasOwn(patch,'hType');
    this.closeEditor(); this.render();
    this.toast(old ? 'تم تحديث العادة ✓' : 'تم إنشاء العادة ✓', 'success');
    if (remindersChanged) {
      Notifications.scheduleAll();
      if ((f.hType === 'window' ? f.windowReminder : f.reminders.length) && 'Notification' in window && Notification.permission === 'default') {
        Notifications.requestPermission().then(ok => { if (ok) Notifications.scheduleAll(); });
      }
    }
  },
  // اختصارات الأيقونة (manifest shortcuts): ?view=focus يفتح التركيز، ?add=1 يفتح إضافة عادة
  handleLaunchParams() {
    try {
      const q = new URLSearchParams(location.search);
      const view = q.get('view');
      if (['focus', 'insights', 'garden', 'achievements'].includes(view)) {
        const b = document.querySelector('.nav-item[data-view="' + view + '"]'); if (b) b.click();
      }
      if (q.get('add') === '1') this.openEditor(null);
      if (view || q.get('add')) history.replaceState(null, '', location.pathname);
    } catch (e) {}
  },
  // بطاقة تثبيت صغيرة تظهر مرة واحدة (فقط لو التطبيق مفتوح من المتصفح مو مثبت)
  // تنبيه داخل التطبيق مرة في اليوم بعد الخامسة مساءً
  riskToast() {
    try {
      if (State.currentView==='garden' || !Settings.latest().data.riskAlert || new Date().getHours()<17) return;
      const KEY = `${DATA_PREFIX}.riskShown`, t = DateUtils.todayStr();
      if (localStorage.getItem(KEY) === t) return;
      const list = Habits.atRiskList(); if (!list.length) return;
      localStorage.setItem(KEY, t);
      this.toast(`سلسلتك معرّضة للانقطاع اليوم: ${list.slice(0, 3).map(h => h.name).join('، ')}`, 'info');
    } catch (e) {}
  },
  // تشغيل العادات المترابطة بالتتابع مع عدّاد لكل عادة.
  startLinkedSession(rootId, opener) {
    const root = Habits.getById(rootId); if (!root) return;
    const ts = DateUtils.todayStr();
    const steps = Habits.linkedChain(root).filter(s => !Habits.isDoneOn(s, ts)).map(s => s.id);
    if (!steps.length) { this.toast('العادات المترابطة مكتملة اليوم ✓', 'info'); return; }
    this._rt = { steps, rootId, day: ts, i: 0, endAt: 0, total: steps.length, timer: null, buzzed: false, opener };
    this.el('linkedSessionOverlay').classList.add('active');
    this.linkedStep();
    this.el('rtClose').focus({preventScroll:true});
  },
  linkedStep() {
    const rt = this._rt; if (!rt) return;
    clearInterval(rt.timer);
    const h = Habits.getById(rt.steps[rt.i]);
    if (!h) { this.linkedNext(); return; }
    rt.endAt = Date.now() + Habits.stepMinutes(h) * 60000; rt.buzzed = false;
    this.el('rtCount').textContent = `الخطوة ${rt.i + 1} من ${rt.total}`;
    this.el('rtName').textContent = h.name;
    this.el('rtTiny').textContent = h.tiny ? `ابدأ بالأصغر: ${h.tiny}` : '';
    const tick = () => {
      if (this._rt !== rt || this.expireLinkedSession(rt)) return;
      const left = Math.max(0, Math.round((rt.endAt - Date.now()) / 1000));
      this.el('rtTime').textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
      if (left === 0 && !rt.buzzed) { rt.buzzed = true; Feedback.haptic([60, 40, 60]); Feedback.playSound('complete'); this.toast('انتهى وقت الخطوة', 'info'); }
    };
    tick(); rt.timer = setInterval(tick, 1000);
  },
  expireLinkedSession(rt) {
    if (rt.day === DateUtils.todayStr()) return false;
    this.closeLinkedSession();
    this.toast('بدأ يوم جديد. افتح العادات المترابطة مرة ثانية.', 'info');
    return true;
  },
  linkedNext() {
    const rt = this._rt; if (!rt || this.expireLinkedSession(rt)) return;
    rt.i++;
    if (rt.i >= rt.steps.length) {
      const full=!STABILIZE_OPT_IN || rt.steps.every(id=>{const h=Habits.getById(id);return h && Habits.isDoneOn(h,rt.day);});
      this.closeLinkedSession();this.toast(full?'أكملت العادات المترابطة 🎉':'انتهت الجولة. لا تزال العادات غير المسجّلة متاحة.',full?'success':'info');return;
    }
    this.linkedStep();
  },
  linkedDone() {
    const rt = this._rt; if (!rt || this.expireLinkedSession(rt)) return;
    const h = Habits.getById(rt.steps[rt.i]);
    if (h && !Habits.isDoneOn(h, DateUtils.todayStr())) {
      if (h.hType === 'quant') this.quantCompleteToggle(h, DateUtils.todayStr());
      else if (Habits.isMulti(h)) Habits.addLog(h, DateUtils.todayStr());
      else Habits.toggle(h, DateUtils.todayStr());
      Feedback.haptic(15); Feedback.playSound('complete');
    }
    this.linkedNext();
  },
  closeLinkedSession() {
    const rt = this._rt;
    if (rt) clearInterval(rt.timer);
    this._rt = null;
    this.el('linkedSessionOverlay').classList.remove('active');
    this.render();
    if (!rt) return;
    const key = CSS.escape(rt.rootId);
    const matching = [...document.querySelectorAll(`[data-linked-session=${key}]`)];
    const card = [...document.querySelectorAll(`[data-habit-id=${key}][data-action="focus-toggle"], [data-habit-id=${key}][data-action="open-detail"]`)];
    const currentTab = document.querySelector('.nav-item[aria-selected="true"]');
    [rt.opener, ...matching, ...card, currentTab].find(el => el?.isConnected && el.getClientRects().length && !el.matches(':disabled'))?.focus();
  },
  linkedSessionKeys(e) {
    const overlay=this.el('linkedSessionOverlay');
    if (!overlay.classList.contains('active')) return;
    if (e.key==='Escape') {
      e.preventDefault();e.stopImmediatePropagation();this.closeLinkedSession();return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='n') {
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if (e.key==='Tab') {
      e.stopImmediatePropagation();
      const items=[...overlay.querySelectorAll('button:not(:disabled)')].filter(el=>el.getClientRects().length);
      const i=items.indexOf(document.activeElement);
      if (i<0 || (e.shiftKey?i===0:i===items.length-1)) {
        e.preventDefault();(e.shiftKey?items.at(-1):items[0])?.focus();
      }
      return;
    }
    if ((e.key==='Enter' || e.key===' ') && !overlay.contains(e.target)) {
      e.preventDefault();e.stopImmediatePropagation();this.el('rtClose').focus({preventScroll:true});
    }
  },
  // تذكير خفيف: ما في نسخة خارج الجهاز (لا سحابة ولا تصدير آخر أسبوعين). مرة كل 3 أيام
  backupNudge() {
    try {
      if (!State.habits.length || (typeof Sync !== 'undefined' && Sync.get().key)) return;
      if (Date.now() - (Settings.data.lastExport || 0) < 14 * 864e5) return;
      const KEY = `${DATA_PREFIX}.backupNudge`;
      if (Date.now() - Number(localStorage.getItem(KEY) || 0) < 3 * 864e5) return;
      localStorage.setItem(KEY, String(Date.now()));
      this.toast(STABILIZE_OPT_IN?'بيانات المعاينة محلية. احفظ نسخة JSON كاملة من الإعدادات.':'بياناتك محفوظة على هذا الجهاز فقط. فعّل النسخ السحابي من الإعدادات حتى لا تفقد بياناتك.', 'info');
    } catch (e) {}
  },
  revealHomeAction(button) {
    if (!button?.isConnected || !button.getClientRects().length) return;
    const rect = button.getBoundingClientRect();
    const header = this.el('header') || document.querySelector('.header');
    const top = header.getBoundingClientRect().bottom + 8;
    const bottom = document.querySelector('.bottom-nav').getBoundingClientRect().top - 8;
    if (rect.top < top || rect.bottom > bottom) {
      button.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
    }
  },
  openPacks(opener) {
    if(!Garden.allowData())return;
    const settings = this.el('settingsOverlay');
    const fromSettings = opener?.id === 'packsRow';
    const settingsScroll = fromSettings ? settings.querySelector('.modal').scrollTop : 0;
    this._packsFocus = {opener, fromSettings, settingsScroll};
    if (fromSettings) this.closeSettings(false);
    this.el('packsList').innerHTML = STARTER_PACKS.map(p => `<button type="button" class="settings-row" data-pack="${p.id}">
      <span class="settings-row-left"><span class="settings-icon" aria-hidden="true">${p.icon}</span><span><span class="settings-row-label">${escapeHtml(p.title)}</span><span class="field-hint">${p.habits.map(h => escapeHtml(h.name)).join(' ← ')}</span></span></span><span class="settings-row-arrow explicit-rtl-chevron" aria-hidden="true">‹</span></button>`).join('');
    const overlay = this.el('packsOverlay');
    overlay.classList.add('active');
    overlay.querySelector('.modal').scrollTop = 0;
    this.el('packsClose').focus({preventScroll:true});
  },
  closePacks(restore = true) {
    const previous = this._packsFocus;
    this._packsFocus = null;
    this.el('packsOverlay').classList.remove('active');
    if (!restore || !previous) return;
    if (previous.fromSettings) {
      const settings = this.el('settingsOverlay');
      this.showSettings(false);
      settings.querySelector('.modal').scrollTop = previous.settingsScroll;
    }
    const opener = previous.opener?.isConnected ? previous.opener : this.el(previous.opener?.id);
    const target = opener?.getClientRects().length ? opener : this.el('fabBtn');
    target.focus({preventScroll:true});
    if (previous.fromSettings) target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    else this.revealHomeAction(target);
  },
  packsKeys(e) {
    const overlay = this.el('packsOverlay');
    if (!overlay.classList.contains('active')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.closePacks(); return; }
    if (e.key !== 'Tab') return;
    const targets = [...overlay.querySelectorAll('button:not([disabled])')];
    if (!targets.length) return;
    const index = targets.indexOf(document.activeElement);
    if (index < 0 || (e.shiftKey ? index === 0 : index === targets.length - 1)) {
      e.preventDefault();
      targets[e.shiftKey ? targets.length - 1 : 0].focus();
    }
  },
  installHint() {
    const KEY = `${DATA_PREFIX}.installHint`;
    try {
      if (localStorage.getItem(KEY) || Install.standalone()) return;
      const list = document.getElementById('habitList');
      if (!list || document.getElementById('installCard')) return;
      const card = document.createElement('div');
      card.id = 'installCard'; card.className = 'install-card'; card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'تثبيت التطبيق');
      const iosNote = Install.ios() ? ' لا تعمل تذكيرات iPhone إلا بعد التثبيت.' : '';
      card.innerHTML = `<div class="install-card-text"><strong>ثبّت التطبيق على جهازك</strong><span>${Install.steps()} بعد التثبيت، يعمل التطبيق دون اتصال بالإنترنت.${iosNote}</span></div><div class="install-card-actions"><button type="button" class="install-card-go" id="installCardGo">تثبيت</button><button type="button" class="install-card-close" id="installCardClose">تمام</button></div>`;
      list.parentNode.insertBefore(card, list);
      document.getElementById('installCardClose').addEventListener('click', () => { try { localStorage.setItem(KEY, '1'); } catch (e) {} card.remove(); });
      document.getElementById('installCardGo').addEventListener('click', () => Install.prompt());
    } catch (e) {}
  },
  // صف «تثبيت التطبيق» في الإعدادات: يظهر فقط لو التطبيق غير مثبّت
  renderInstall() {
    const row = this.el('installRow'); if (!row) return;
    row.style.display = Install.standalone() ? 'none' : '';
    const hint = this.el('installRowHint');
    if (hint) hint.textContent = Install.ios() ? 'التطبيق مش مثبت على iPhone — تذكيرات ما بتشتغلش قبل التثبيت' : 'التطبيق مش مثبت — تذكيرات الخلفية ما بتشتغلش قبل التثبيت';
    row.setAttribute('aria-label', Install.steps());
  },
  openDetail(habitId, trigger) {
    const h = Habits.getById(habitId); if (!h) return;
    const detail=this.el('detailOverlay');
    State.detailHabitId = habitId;
    State.detailDay = null;
    this.el('detailName').textContent = h.name;
    this.el('detailHeroIcon').style.background = h.color;
    this.el('detailHeroIcon').innerHTML = habitTypeIcon(h);
    this.el('detailSchedule').textContent = 'التكرار: ' + Habits.scheduleLabel(h) + ' • ' + Habits.typeLabel(h);
    this.renderPauseBtn(h);
    this.renderPlan(h);
    { const ib = this.el('detailIcs'); if (ib) ib.style.display = (h.reminders && h.reminders.length) ? '' : 'none'; }
    const streak = Habits.calculateStreak(h);
    const strength = Habits.calculateStrength(h);
    this.el('statCurrent').textContent = streak.current;
    this.el('statBest').textContent = streak.best;
    this.el('statStrength').textContent = strength + '%';
    const historyButton = this.el('itemHistoryFromDetail');
    historyButton.hidden = !ItemHistory.canOpen(h);
    historyButton.dataset.itemHistory = historyButton.hidden ? '' : habitId;
    this.renderFigures(h);
    this.renderHeatmap(h);
    this.renderStripMap(h);
    this.renderDetailDay(h);
    this.renderRecentDays(h);
    this.renderPlanRow(h);
    this.renderJournal(h);
    detail.classList.add('active');
  },
  renderPlan(h) {
    const el = this.el('detailPlan'); if (!el) return;
    const an = Habits.anchorOf(h);
    const deps = Habits.dependentsOf(h);
    const rows = [];
    if (h.identity) rows.push(`<div class="plan-identity">«<bdi data-user-text>${escapeHtml(h.identity)}</bdi>»</div>`);
    if (h.stack || an) rows.push(`<div class="plan-row"><b>خطتي:</b> ${an ? 'بعد أن أنتهي من ' + '<bdi data-user-text>' + escapeHtml(an.name) + '</bdi>' + '، ' : ''}سأفعل «<bdi data-user-text>${escapeHtml(h.name)}</bdi>»${h.stack ? ' ' + escapeHtml(h.stack) : ''}</div>`);
    if (h.tiny) rows.push(`<div class="plan-row"><b>نسخة الدقيقتين:</b> <bdi data-user-text>${escapeHtml(h.tiny)}</bdi></div>`);
    if (deps.length) rows.push(`<div class="plan-row"><b>تليها:</b> ${deps.map(d => escapeHtml(d.name)).join('، ')}</div>`);
    el.innerHTML = rows.join('');
    el.style.display = 'none';
    const row = this.el('detailPlanRow'); if (row) { row.hidden = !rows.length; row.setAttribute('aria-expanded','false'); }
  },
  renderPauseBtn(h) {
    const b = this.el('detailPause'); if (!b) return;
    const frozen = Habits.isFrozen(h);
    const p = Habits.isManuallyPaused(h);
    b.textContent = frozen ? '❄️ إعادة تنشيط العادة' : (p ? '▶ استئناف العادة' : '⏸ إيقاف مؤقت');
    b.classList.toggle('on', p || frozen);
    const vacation=FLEX_OPT_IN && !p && !frozen && Flex.covers(h,DateUtils.todayStr());
    b.disabled=vacation;
    const n = this.el('detailPauseNote');
    if (n) n.textContent = vacation ? 'العادة في راحة مخططة اليوم، فالإيقاف المؤقت غير متاح.' : frozen ? 'مجمّدة: لم تُسجّل منذ 30 يوماً أو أكثر. أيام التجميد محايدة، وتتوقف التذكيرات خلالها. عند تسجيل العادة مجدداً، تُعاد إلى القائمة النشطة تلقائياً.' : (p ? 'موقوفة مؤقتاً: لا تقطع أيام التوقف السلسلة ولا تنقص قوة العادة، ولا تصلك تذكيرات خلالها.' : '');
  },
  togglePause(habitId) {
    const h = Habits.getById(habitId); if (!h) return;
    if (Habits.isFrozen(h)) { this.reviveFrozen(habitId); return; }
    if (Habits.isManuallyPaused(h)) { Habits.resume(h); this.toast('تم استئناف العادة ✓', 'success'); }
    else {
      if (FLEX_OPT_IN && Flex.covers(h,DateUtils.todayStr())) {this.renderPauseBtn(h);return;}
      Habits.pause(h); this.toast('تم الإيقاف المؤقت. سلسلتك محفوظة', 'success');
    }
    Notifications.scheduleAll();
    if (State.detailHabitId) this.openDetail(habitId);
    this.render();
  },
  // نحفظ حياد الفترة المنتهية دون كتابة أي تسجيل في يوم الاسترجاع.
  reviveFrozen(habitId) {
    const h = Habits.getById(habitId); if (!h || !Habits.isFrozen(h)) return;
    const today = DateUtils.todayStr(), since = Habits._frozenSince(h);
    const yesterday = DateUtils.format(DateUtils.addDays(DateUtils.parse(today), -1));
    if (since && since <= yesterday) h.pauses.push([since, yesterday]);
    h.revivedAt = today;
    Habits._invalidateCache(); Storage.save();
    if (Habits.isManuallyPaused(h)) Habits.resume(h);
    Feedback.haptic(15);
    this.toast(`أُعيد تنشيط «${h.name}» دون تغيير سجلّها ✓`, 'success');
    Notifications.scheduleAll();
    if (State.detailHabitId) this.openDetail(habitId);
    this.render();
  },
  closeDetail() {
    this.el('detailOverlay').classList.remove('active'); State.detailHabitId = null; State.detailDay = null; this.render();
  },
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
        const dayHabit = QuantitySlice.view(habit,dateStr);
        const isFuture = date > today && !DateUtils.isSameDay(date, today);
        const isScheduled = Habits.isScheduled(habit, date);
        const status = Habits.getCompletion(habit, dateStr);
        let cls = 'heatmap-cell';
        const neutral=this.flexStatus(habit,dateStr);
        if (neutral) cls+=` flex-${neutral}`;
        else if (isFuture) cls += ' future';
        else if (Habits.dayState(habit, dateStr) === 'before') cls += ' level-0';
        else if (status === 'skipped') cls += ' skipped';
        else if (Habits.dayState(habit, dateStr) === 'mini') cls += ' mini level-3';
        else if (dayHabit.hType === 'quant' && typeof status === 'number') {
          if (Habits.quantDone(habit, status, dateStr)) cls += ' level-4';
          else if (dayHabit.qMode === 'atMost') cls += ' slipped';
          else if (status >= Habits.targetOn(habit,dateStr) * 0.5) cls += ' level-3';
          else cls += ' level-2';
        }
        else if (status === 'slipped') cls += ' slipped';
        else if (Habits.isDoneOn(habit, dateStr)) cls += ' level-4';
        else if (!isScheduled) cls += ' level-0';
        else cls += ' level-1';
        html += `<div class="${cls}" title="${dateStr}"></div>`;
      }
      html += '</div>';
    }
    const heatmap = this.el('heatmap');
    heatmap.innerHTML = html;
    heatmap.style.setProperty('--habit-color', habit.color);
    const legend = this.el('heatmapLegend');
    if (legend) {
      legend.querySelectorAll('.legend-mid').forEach(cell => { cell.style.background = habit.color; });
    }
  },
  renderFigures(h) {
    const strip = this.el('detailStrip'); if (!strip) return;
    const today = new Date(); const cells = [];
    for (let i = 20; i >= 0; i--) {
      const ds = DateUtils.format(DateUtils.addDays(today, -i));
      const cls = Habits.dayState(h, ds) === 'before' ? '' : (Habits.isDoneOn(h, ds) ? 'on' : 'off');
      cells.push(`<i class="${cls}"></i>`);
    }
    strip.innerHTML = cells.join('');
  },
  renderStripMap(h) {
    const box = this.el('detailStripMap'); if (!box) return;
    const today = new Date(); let cells = '';
    for (let i = 89; i >= 0; i--) {
      const ds = DateUtils.format(DateUtils.addDays(today, -i));
      let cls = 'sm';
      if (Habits.dayState(h, ds) === 'before') cls += ' blank';
      else if (Habits.isDoneOn(h, ds)) cls += ' done';
      else if (Habits.getCompletion(h, ds) === 'skipped') cls += ' skip';
      cells += `<i class="${cls}"></i>`;
    }
    box.innerHTML = cells;
  },
  detailDayState(h, day) {
    if (Habits.dayState(h, day) === 'before') return 'قبل إنشاء العادة';
    const st = Habits.getCompletion(h, day);
    if (Habits.isPausedOn(h, day)) return Habits.isFrozen(h) ? 'مجمّدة' : 'موقوفة';
    if (st === 'skipped') return 'راحة';
    if (Habits.isDoneOn(h, day)) return 'مكتمل';
    if (Habits.dayState(h, day) === 'mini') return 'نسخة الدقيقتين';
    if (day === DateUtils.todayStr()) return 'بانتظار الإكمال';
    return 'غير مكتمل';
  },
  renderDetailDay(h) {
    const day = State.detailDay || DateUtils.todayStr();
    const isToday = day === DateUtils.todayStr();
    const label = this.el('detailDayLabel'); if (!label) return;
    label.textContent = isToday ? 'اليوم' : DateUtils.formatArabic(DateUtils.parse(day));
    const back = this.el('detailBackToday'); if (back) back.hidden = isToday;
    const state = this.el('detailDayState'); if (state) state.textContent = this.detailDayState(h, day);
    const items = this.el('detailItems');
    if (items) {
      const has = Habits.isChecklist(h);
      items.hidden = !has;
      items.innerHTML = has ? `<div class="checklist-row">${h.items.map(i => {
        const on = Habits.checkedIds(h, day).includes(i.id);
        return `<button type="button" class="chip check-item ${on ? 'on' : ''}" data-action="check-item" data-habit-id="${h.id}" data-item-id="${i.id}" data-date="${day}" aria-pressed="${on}">${on ? '✓ ' : ''}<bdi data-user-text>${escapeHtml(i.name)}</bdi></button>`;
      }).join('')}</div>` : '';
    }
    const ta = this.el('journalInput'), ro = this.el('detailNoteRead');
    const note = (State.dayNotes && State.dayNotes[day]) || '';
    if (ta) { ta.hidden = !isToday; if (isToday) ta.value = note; }
    if (ro) { ro.hidden = isToday; ro.textContent = note || 'لا ملاحظة لهذا اليوم'; }
  },
  renderPlanRow(h) {
    const hint = this.el('detailPlanHint'); if (!hint) return;
    const row = this.el('detailPlanRow'); if (!row) return;
    const an = Habits.anchorOf(h);
    const parts = [];
    if (h.identity) parts.push(h.identity);
    if (h.stack || an) parts.push(h.stack || '');
    if (h.tiny) parts.push(h.tiny);
    const text = parts.filter(Boolean).join(' · ');
    hint.textContent = text;
    row.hidden = !text;
  },
  selectDetailDay(day) {
    const h = Habits.getById(State.detailHabitId); if (!h) return;
    State.detailDay = day;
    this.renderDetailDay(h);
    this.renderRecentDays(h);
    const card = this.el('detailDayCard'); if (card && card.scrollIntoView) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },
  renderRecentDays(habit) {
    const today = new Date();
    let html = '';
    for (let i = 0; i < 7; i++) {
      const date = DateUtils.addDays(today, -i);
      const dateStr = DateUtils.format(date);
      const dayHabit = QuantitySlice.view(habit,dateStr);
      const status = Habits.getCompletion(habit, dateStr);
      const scheduled = Habits.isScheduled(habit, date);
      const dateLabel = i === 0 ? 'اليوم' : (i === 1 ? 'أمس' : DateUtils.formatArabic(date));
      let statusLabel = 'غير مجدول', statusClass = '';
      const isBefore = Habits.dayState(habit, dateStr) === 'before';
      const immutable = QuantitySlice.blocksLegacyWrite(habit,dateStr);
      const neutral=this.flexStatus(habit,dateStr);
      if (isBefore) statusLabel='قبل إنشاء العادة';
      else if (neutral) {statusLabel=neutral==='freeze'?'◇ سلسلة محفوظة بالتجميد':'○ راحة مخططة';statusClass='skipped';}
      else if (FLEX_OPT_IN && Flex.recovery(habit,dateStr)) {statusLabel='✓ مكتمل • مراجعة صباحية';statusClass='completed';}
      else if (FLEX_OPT_IN && habit.schedule.type==='frequency' && Habits.dayState(habit,dateStr)==='pending') statusLabel='يُحسب مع هدف الأسبوع';
      else if (Habits.dayState(habit,dateStr) === 'mini') { statusLabel = 'نسخة الدقيقتين'; statusClass = 'mini'; }
      else if (scheduled) {
        if (dayHabit.hType === 'quant') {
          if (typeof status === 'number') {
            const reading = `${status} / ${dayHabit.qMode === 'atMost' ? 'حد أقصى ' : ''}${Habits.targetOn(habit,dateStr)} ${escapeHtml(dayHabit.unit || '')}`;
            statusLabel = QuantitySlice.marker(habit) && dayHabit !== habit ? `<bdi dir="ltr">${reading}</bdi>` : reading;
            if (Habits.quantDone(habit, status, dateStr)) { statusLabel += ' ✓'; statusClass = 'completed'; }
            else if (dayHabit.qMode === 'atMost') { statusLabel += ' (تجاوزت الحد)'; statusClass = 'slipped'; }
            else statusLabel += ' (جزئي)';
          } else if (status === 'skipped') {
            if (Habits._skipIsFree(habit, dateStr)) { statusLabel = '⏭ يوم راحة'; statusClass = 'skipped'; }
            else { statusLabel = '⏭ تخطّي (فوق الحد، يكسر السلسلة)'; statusClass = 'slipped'; }
          } else if (Habits.isPausedOn(habit, dateStr)) { statusLabel = Habits.isFrozen(habit) ? '❄️ مجمدة (محايد)' : '⏸ موقوفة (محايد)'; statusClass = 'skipped'; }
          else if (i === 0) statusLabel = 'بانتظار الإكمال';
          else statusLabel = '✗ غير مكتمل';
        } else if (Habits.isMulti(dayHabit) && Habits.logCount(dayHabit, dateStr) > 0 && status !== 'completed') {
          const n = Habits.logCount(habit, dateStr);
          statusLabel = `<span dir="ltr">${n} / ${dayHabit.perDay}</span> (جزئي)`;
        } else if (status === 'completed') {
          statusLabel = '✓ مكتمل';
          if (Habits.isMulti(dayHabit)) {
            const n = Habits.logCount(dayHabit, dateStr);
            const times = Habits.logEntries(habit, dateStr).map(t => this.logTimeLabel(t)).join(' • ');
            statusLabel = `✓ مكتمل • ${n} ${n === 1 ? 'تسجيل' : 'تسجيلات'}${times ? ' (' + times + ')' : ''}`;
          }
          statusClass = 'completed';
        }
        else if (status === 'skipped') {
          if (Habits._skipIsFree(habit, dateStr)) { statusLabel = '⏭ يوم راحة'; statusClass = 'skipped'; }
          else { statusLabel = '⏭ تخطّي (فوق الحد، يكسر السلسلة)'; statusClass = 'slipped'; }
        }
        else if (dayHabit.hType === 'negative' && status === 'slipped') { statusLabel = '✗ زلّة'; statusClass = 'slipped'; }
        else if (Habits.isPausedOn(habit, dateStr)) { statusLabel = Habits.isFrozen(habit) ? '❄️ مجمدة (محايد)' : '⏸ موقوفة (محايد)'; statusClass = 'skipped'; }
        else if (i === 0) statusLabel = 'بانتظار الإكمال';
        else if (habit.hType === 'negative') statusLabel = 'لم يُسجَّل';
        else statusLabel = '✗ غير مكتمل';
      }
      if (QuantitySlice.provenance(habit,dateStr) === 'unknown-original-target' && typeof status === 'number') statusLabel += ' • الهدف الأصلي غير معروف (عرض قديم)';
      // إصلاح: تفعيل زر ✓ للعادات الكمية أيضًا
      const completeActive = (status !== 'skipped' && Habits.isDoneOn(habit, dateStr)) ? 'active complete' : '';
      const skipActive = status === 'skipped' ? 'active skip' : '';
      const dots = Habits.isChecklist(habit) ? `<div class="recent-day-dots" aria-hidden="true">${habit.items.map(it => `<i class="${Habits.checkedIds(habit, dateStr).includes(it.id) ? 'on' : ''}"></i>`).join('')}</div>` : '';
      html += `<div class="recent-day-row${isBefore ? ' before' : ''}${State.detailDay === dateStr ? ' selected' : ''}" data-detail-day="${dateStr}"${isBefore ? '' : ' role="button" tabindex="-1"'}>\n        ${dots}\n        <div class="recent-day-info">
          <div class="recent-day-date">${dateLabel}</div>
          <div class="recent-day-status ${statusClass}">${statusLabel}</div>
        </div>
        <div class="recent-day-actions"${isBefore || immutable ? ' hidden' : ''}>
          ${Habits.isMulti(habit)
            ? `<button class="action-pill" data-action="log-undo" data-habit-id="${habit.id}" data-date="${dateStr}" aria-label="إلغاء آخر تسجيل" ${Habits.logCount(habit, dateStr) ? '' : 'disabled'}>↩</button>
          <button class="action-pill ${completeActive}" data-action="log-add" data-habit-id="${habit.id}" data-date="${dateStr}" aria-label="تسجيل مرة جديدة">＋</button>`
            : `<button class="action-pill ${completeActive}" data-action="set-status" data-habit-id="${habit.id}" data-date="${dateStr}" data-status="completed">✓</button>`}
          <button class="action-pill ${skipActive}" data-action="set-status" data-habit-id="${habit.id}" data-date="${dateStr}" data-status="skipped">⏭</button>
          ${habit.hType === 'negative' ? `<button class="action-pill ${status === 'slipped' ? 'active slip' : ''}" data-action="set-status" data-habit-id="${habit.id}" data-date="${dateStr}" data-status="slipped">✗</button>` : ''}
        </div>
      </div>`;
    }
    if (habit.hType === 'negative') html = '<div class="neg-note">عادة سلبية: ✓ = صمدت، ✗ = زلّة. اليوم بلا تسجيل لا يُحسب نجاحاً: السلسلة من الأيام التي اخترت فيها «صمدت» فقط. الضغط مرة ثانية على اليوم يلغي التسجيل.</div>' + html;
    const box = this.el('detailHistoryRows'); if (box) box.innerHTML = html;
  },
  renderJournal(habit) {
    const todayStr = DateUtils.todayStr();
    const todayEntry = habit.journals && habit.journals[todayStr] ? habit.journals[todayStr] : '';
    this.el('journalInput').value = todayEntry;
    const dates = habit.journals ? Object.keys(habit.journals).sort().reverse().filter(d => d !== todayStr).slice(0, 5) : [];
    if (dates.length === 0) { this.el('journalHistory').innerHTML = ''; return; }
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
    clearTimeout(this._journalTimer);
    if (!State.detailHabitId) return;
    const h = Habits.getById(State.detailHabitId);
    if (!h) return;
    const raw = this.el('journalInput').value, text = raw.trim();
    const todayStr = DateUtils.todayStr(), saved = h.journals?.[todayStr] || '';
    if (raw===saved || text===saved || QuantitySlice.blocksLegacyWrite(h,todayStr)) return;
    if (!h.journals) h.journals = {};
    if (text) h.journals[todayStr] = text;
    else delete h.journals[todayStr];
    Storage.save();
  },
  paintPreferenceControls() {
    document.querySelectorAll('.theme-option').forEach(opt => {
      const selected = opt.dataset.theme === Settings.data.theme;
      opt.classList.toggle('selected', selected);
      opt.setAttribute('aria-pressed', String(selected));
    });
    this.el('soundToggle').classList.toggle('on', Settings.data.sound);
    this.el('hapticToggle').classList.toggle('on', Settings.data.haptic);
    this.el('riskToggle').classList.toggle('on', Settings.data.riskAlert);
    const morning=this.el('flexMorningSetting');
    if (morning) { const on=FLEX_OPT_IN && Flex.morningEnabled(); morning.classList.toggle('on',on); morning.setAttribute('aria-checked',String(on)); }
    this.el('hideList').querySelectorAll('[data-hide]').forEach(el=>{const on=!!Settings.data[el.dataset.hide];el.classList.toggle('on',on);el.setAttribute('aria-checked',String(on));});
  },
  openSettings() {
    if(State.currentView!=='garden')try{Settings.refresh();}catch(_){}
    this.el('statHabitsCount').textContent=State.habits.length;this.el('statTotalCompletions').textContent=Habits.totalCompletions().total;
    this.paintPreferenceControls();
    this.el('hideList').innerHTML = HIDE_OPTIONS.map(o => `<div class="settings-row"><span class="settings-row-label">${o.label}</span><button type="button" class="reminder-toggle ${Settings.data[o.key] ? 'on' : ''}" data-hide="${o.key}" role="switch" aria-checked="${!!Settings.data[o.key]}" aria-label="${o.label}"></button></div>`).join('');
    this.el('hapticHint').style.display = ('vibrate' in navigator) ? 'none' : '';
    this.el('lockRowHint').textContent = Lock.enabled() ? 'مفعّل. اضغط لإلغائه' : 'يمنع الاطلاع العابر، لكنه لا يشفّر البيانات.';
    this.renderInstall();
    this.openSettingsPage('index', false);
    this.paintDataStatus();
    this.showSettings();
  },
  // فهرس الإعدادات: صفحة واحدة ظاهرة في كل مرة، والعنوان يتغيّر معها
  settingsPage: 'index',
  SETTINGS_PAGES: {index:'الإعدادات', appearance:'المظهر والصوت', data:'البيانات والنسخ', sync:'المزامنة', reminders:'التذكيرات', packs:'حزم عادات جاهزة', privacy:'القفل والخصوصية', stats:'إحصائيات', about:'حول التطبيق'},
  openSettingsPage(name, focus = true) {
    const overlay = this.el('settingsOverlay'); if (!overlay) return;
    const key = Object.prototype.hasOwnProperty.call(this.SETTINGS_PAGES, name) ? name : 'index';
    overlay.querySelectorAll('.settings-page[data-settings-page]').forEach(sec => { sec.hidden = sec.dataset.settingsPage !== key; });
    this.settingsPage = key;
    const title = this.el('settingsTitle'); if (title) title.textContent = this.SETTINGS_PAGES[key];
    const back = this.el('settingsBack'); if (back) back.hidden = key === 'index';
    const modal = overlay.querySelector('.modal'); if (modal) modal.scrollTo({top:0, behavior:'instant'});
    if (!focus) return;
    if (key === 'index') { this.el('settingsClose').focus({preventScroll:true}); return; }
    const page = overlay.querySelector('.settings-page[data-settings-page="'+key+'"]');
    const first = page && [...page.querySelectorAll('button,input,select,textarea,a[href],[tabindex]')].find(el => el.tabIndex >= 0 && el.getClientRects().length);
    (first || back || this.el('settingsClose')).focus({preventScroll:true});
  },
  closeSettingsPage() {
    const from = this.settingsPage;
    this.openSettingsPage('index', false);
    const entry = this.el('settingsOverlay')?.querySelector('.settings-entry[data-settings-page="'+from+'"]');
    (entry || this.el('settingsClose')).focus({preventScroll:true});
  },
  // حالة بياناتك: نفس مصادر الحالة الحقيقية (lastExport و مفتاح المزامنة والتثبيت)
  paintDataStatus() {
    if (!this.el('dataStatusCard')) return;
    const set = (id, txt) => { const el = this.el(id); if (el) el.textContent = txt; };
    let syncOn = false;
    try { syncOn = !!(window.HabitsSync?.get?.().key || window.HabitsReleaseSync?.value?.().key); } catch (_) {}
    const last = Number(Settings.data.lastExport || 0);
    const age = last ? Math.floor((Date.now() - last) / 864e5) : null;
    const stale = last ? age > 14 : false;
    const ago = !last ? '' : (age <= 0 ? 'اليوم' : age === 1 ? 'أمس' : 'قبل ' + age + ' يوم');
    set('dscBackup', last ? ago : 'لا توجد نسخة بعد');
    set('dscSync', syncOn ? 'مفعّلة' : 'مغلقة');
    set('dscInstall', Install.standalone() ? 'مثبّت على جهازك' : 'يعمل في المتصفح');
    const chip = this.el('dscChip');
    if (chip) {
      const ok = !!last && !stale;
      chip.textContent = ok ? 'بياناتك محفوظة' : (last ? 'النسخة قديمة' : 'لا نسخة خارج الجهاز');
      chip.classList.toggle('warn', !ok);
      const dot = this.el('dscDot'); if (dot) dot.hidden = ok;
    }
    const w = this.el('dscInstallWrap'); if (w) w.hidden = Install.standalone();
    const instLine = this.el('dscInstall')?.closest('.dsc-line'); if (instLine) instLine.hidden = !Install.standalone();
    set('entryHint-data', !last ? 'لا توجد نسخة خارج الجهاز' : (stale ? 'آخر نسخة ' + ago + ' — قديمة' : 'آخر نسخة ' + ago));
    // الصندوق: سطر الوجهات + التحذير من الحالة الحقيقية، وكل الأرقام من التخزين
    const banner = this.el('backupWarn'); if (banner) banner.hidden = !!(last || syncOn);
    set('destDevice', State.habits.length ? uiCount(State.habits.length,'habit',true) : 'ما في عادات بعد');
    set('destFile', last ? 'آخر تصدير ' + ago : 'ما في تصدير');
    set('destCloud', syncOn ? 'مفتاح مربوط' : 'غير مربوطة');
    const dot = (id, ok) => { const el = this.el(id); if (el) el.classList.toggle('on', !!ok); };
    dot('destDotDevice', State.habits.length); dot('destDotFile', !!last); dot('destDotCloud', syncOn);
    let local = null;
    try {
      // نفس مؤشر أرشيف التراجع الذي يقرأه ReleaseData.rollback()، حتى لا يخالف النص الفعل
      const pointerKey = (typeof ReleaseData !== 'undefined' && ReleaseData.backup) ? ReleaseData.backup : `${DATA_PREFIX}.restoreBackup`;
      const pointer = localStorage.getItem(pointerKey);
      const raw = pointer && pointer.startsWith(pointerKey + '.') ? localStorage.getItem(pointer) : null;
      if (raw) {
        const rec = (typeof ReleaseData !== 'undefined' && ReleaseData.parse) ? ReleaseData.parse(raw) : JSON.parse(raw);
        local = ((rec && rec.core && rec.core.habits) || rec.habits || []).length;
      }
    } catch (_) {}
    set('restoreLocalHint', local === null ? 'ما في نسخة محفوظة' : local + ' عادة');
    const cloudBtn = this.el('releaseCloudRead'), slot = this.el('cloudRestoreSlot');
    if (cloudBtn && slot) {
      if (cloudBtn.textContent !== 'استعادة من السحابة') cloudBtn.textContent = 'استعادة من السحابة';
      cloudBtn.classList.add('sunduq-cloud-row');
      if (cloudBtn.parentElement !== slot) slot.appendChild(cloudBtn);
    }
    set('entryHint-sync', syncOn ? 'مفعّلة' : 'مغلقة');
    set('entryHint-privacy', Lock.enabled() ? 'القفل مفعّل' : 'القفل مغلق');
    set('entryHint-stats', State.habits.length + ' عادة · ' + Habits.totalCompletions().total + ' إنجاز');
    set('entryHint-packs', STARTER_PACKS.length + ' باقات جاهزة');
    let reminders = 'تنبيهات السلسلة فقط';
    try { if (typeof Push !== 'undefined' && Push.active && Push.active()) reminders = 'التذكيرات الخلفية مفعّلة'; } catch (_) {}
    set('entryHint-reminders', reminders);
  },
  showSettings(focus = true) {
    const overlay = this.el('settingsOverlay');
    if (overlay.classList.contains('active')) return;
    this._settingsBackground = [...document.querySelectorAll('body > .skip-link, body > .header, body > main, body > .bottom-nav, body > .vi-fab-frame, body > #phase1Suggestion')].filter(el => !el.inert);
    this._settingsBackground.forEach(el => { el.inert = true; });
    overlay.classList.add('active');
    if (focus) {
      overlay.querySelector('.modal').scrollTo({top:0,behavior:'instant'});
      this.el('settingsClose').focus({preventScroll:true});
    }
  },
  closeSettings(restore = true) {
    const overlay = this.el('settingsOverlay');
    if (!overlay.classList.contains('active')) return;
    overlay.classList.remove('active');
    this._settingsBackground?.forEach(el => { el.inert = false; });
    this._settingsBackground = null;
    if (restore && !this.el('lockOverlay').classList.contains('active')) this.el('settingsBtn').focus({preventScroll:true});
  },
  settingsInFront() {
    const overlay = this.el('settingsOverlay');
    return overlay.classList.contains('active') && !this.el('lockOverlay').classList.contains('active') && !document.querySelector('dialog[open], .modal-overlay.active:not(#settingsOverlay)');
  },
  settingsKeys(e) {
    if (!this.settingsInFront()) return;
    if (e.key==='Escape' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='n')) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key==='Escape') { if (this.settingsPage && this.settingsPage !== 'index') this.closeSettingsPage(); else this.closeSettings(); }
      return;
    }
    if (e.key!=='Tab') return;
    const overlay = this.el('settingsOverlay');
    const items = [...overlay.querySelectorAll('button,summary,input,select,textarea,a[href],[tabindex]')].filter(el => {
      const closed = el.closest('details:not([open])');
      return (!closed || el === closed.querySelector('summary')) && !el.matches(':disabled') && el.tabIndex>=0 && el.getClientRects().length && getComputedStyle(el).visibility==='visible';
    });
    const i = items.indexOf(document.activeElement);
    if (i<0 || (e.shiftKey ? i===0 : i===items.length-1)) {
      e.preventDefault(); (e.shiftKey ? items.at(-1) : items[0])?.focus();
    }
  },
  showActionSheet(habitId, dateStr) {
    State.pendingDayAction = { habitId, dateStr };
    const h = Habits.getById(habitId); if (!h) return;
    const status = Habits.getCompletion(h, dateStr);
    const doneQ = h.hType === 'quant' && Habits.quantDone(h, status, dateStr);
    this.el('actionComplete').textContent = Habits.isMulti(h)
      ? (Habits.logCount(h, dateStr) ? '↩ إلغاء آخر تسجيل' : '＋ تسجيل')
      : ((status === 'completed' || doneQ) ? '✓ مكتمل (إلغاء)' : '✓ إكمال');
    const left = Habits.restLeft(h, dateStr);
    this.el('actionSkip').textContent = status === 'skipped' ? '⏭ يوم راحة (إلغاء)' : (left > 0 ? `⏭ يوم راحة (بقي لك ${left === 2 ? 'يومان' : 'يوم'} مجاني)` : '⏭ تخطي اليوم (انتهت أيام الراحة المجانية، يُحسب فائتاً)');
    const pb = this.el('actionPause');
    if (pb) {
      // Planned rest is not a manual pause. An independent manual pause can still be resumed.
      const restOnly=FLEX_OPT_IN && !Habits.isManuallyPaused(h) && !Habits.isFrozen(h) && Flex.covers(h,DateUtils.todayStr());
      pb.style.display=restOnly?'none':'';
      pb.disabled=restOnly;
      pb.textContent = Habits.isPaused(h) ? '▶ استئناف العادة' : '⏸ إيقاف العادة مؤقتاً';
    }
    const sl = this.el('actionSlip'); if (sl) { sl.style.display = h.hType === 'negative' ? '' : 'none'; sl.textContent = status === 'slipped' ? '✗ زلّة (إلغاء)' : '✗ سجّل زلّة'; }
    if (CONNECT_OPT_IN) {
      const identity=Connect.identity(h,'skip'),skip=this.el('actionSkip');
      this.el('p4SkipIdentity')?.remove();
      if (identity) {const note=document.createElement('p');note.id='p4SkipIdentity';note.dataset.p4Identity='skip';note.className='connected-identity';note.textContent=identity;skip.before(note);}
    }
    this.el('dayActionSheet').classList.add('active');
  },
  hideActionSheet() { this.el('dayActionSheet').classList.remove('active'); State.pendingDayAction = null; },
  showSortMenu() {
    document.querySelectorAll('.sort-option').forEach(opt => {
      opt.classList.toggle('selected', opt.dataset.sort === State.sortMode);
    });
    this.el('sortMenu').classList.add('active');
  },
  hideSortMenu() { this.el('sortMenu').classList.remove('active'); }
};


/* ============================================================
07 - الأحداث: ربط النقرات والضغط المطوّل ولوحة المفاتيح بالواجهة والمنطق
============================================================ */
/* سجل البنود: نقرأ اللقطة المحفوظة دون تخمين من الإكمال أو الجدول الحالي. */
const ItemHistory = {
  session: null,
  visitPeriod: 'recent',
  visitPositions: new Map(),
  dialog() { return document.getElementById('itemHistoryDialog'); },
  canOpen(habit) { return Boolean(habit && Habits.isChecklist(habit)); },
  validDay(day) {
    return /^\d{4}-\d{2}-\d{2}$/.test(day) && DateUtils.format(DateUtils.parse(day)) === day;
  },
  readSaved(id, raw) {
    try {
      if (Storage._locked || raw === null) return null;
      const payload = JSON.parse(raw);
      if (Number(payload.schemaVersion) > SCHEMA_VERSION || !Array.isArray(payload.habits)) return null;
      const matches = payload.habits.filter(habit => habit?.id === id);
      return matches.length === 1 && (this.canOpen(matches[0]) || (matches[0].hType === 'routine' && matches[0].items?.length)) ? matches[0] : null;
    } catch (_) { return null; }
  },
  raw(key = STORAGE_KEY) { try { return localStorage.getItem(key); } catch (_) { return null; } },
  itemsOf(habit) {
    // Only IDs that were saved with unambiguous labels can be linked to a step.
    const items = new Map();
    const seen = new Set();
    for (const item of Array.isArray(habit.items) ? habit.items : []) {
      if (!item || typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(item.id)) continue;
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 40) : '';
      if (seen.has(item.id)) { items.delete(item.id); continue; }
      seen.add(item.id);
      if (name) items.set(item.id, name);
    }
    return items;
  },
  rowFor(day, ids, aggregate, items) {
    const distinct = new Set(Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []);
    const marks = [...distinct].filter(id => items.has(id));
    return {day, marks, aggregate, unavailable: !marks.length || distinct.size > marks.length};
  },
  build(saved, today, recoveries) {
    const items = this.itemsOf(saved);
    const asMap = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const checks = asMap(saved.checks);
    const completions = asMap(saved.completions);
    const minis = asMap(saved.minis);
    const recoverOption = day => Object.hasOwn(recoveries, day) && !!recoveries[day] && !recoveries[day].superseded;
    const eligible = day => day <= today && this.validDay(day);
    // Source keys only. A weekly schedule or a gap in the calendar does not prove a logged day.
    const days = new Set(Object.keys(checks).filter(day => Array.isArray(checks[day]) && eligible(day)));
    for (const day of Object.keys(completions)) if (eligible(day)) days.add(day);
    for (const [day, stamp] of Object.entries(minis)) if (Number.isFinite(stamp) && stamp > 0 && eligible(day)) days.add(day);
    for (const day of Object.keys(recoveries)) if (recoverOption(day) && eligible(day)) days.add(day);
    const aggregateHabit = {...saved, completions};
    const slice = QuantitySlice.marker(aggregateHabit);
    for (const day of [...Object.keys(slice?.late || {}), ...Object.keys(slice?.undo || {})]) if (eligible(day) && Habits.getCompletion(aggregateHabit, day) != null) days.add(day);
    const from = DateUtils.format(DateUtils.addDays(DateUtils.parse(today), -29));
    const recent = {rows: [], counts: new Map(), completed: 0};
    const all = {months: new Map(), counts: new Map(), completed: 0};
    function tally(scope, row) {
      if (row.aggregate === 'completed') scope.completed++;
      for (const id of row.marks) scope.counts.set(id, (scope.counts.get(id) || 0) + 1);
    }
    for (const day of [...days].sort().reverse()) {
      const state = Habits.getCompletion(aggregateHabit, day);
      const aggregate = state === 'completed' ? 'completed'
        : state === 'skipped' ? 'skipped'
        : state === 'incomplete' || state === 'partial' || state === false ? 'incomplete'
        : state != null || Object.hasOwn(completions, day) ? 'unknown'
        : Number.isFinite(minis[day]) && minis[day] > 0 ? 'mini' : 'unrecorded';
      const row = this.rowFor(day, checks[day], aggregate, items);
      const month = day.slice(0, 7);
      if (!all.months.has(month)) all.months.set(month, []);
      all.months.get(month).push(row);
      tally(all, row);
      if (day >= from) {
        recent.rows.push(row);
        tally(recent, row);
      }
    }
    return {items, recent, all};
  },
  open(id, trigger) {
    const dlg = this.dialog();
    const habit = Habits.getById(id);
    if (dlg.open || !this.canOpen(habit) || document.getElementById('lockOverlay').classList.contains('active')) return;
    const position = this.visitPositions.get(id);
    this.session = {id, trigger, period:this.visitPeriod, month:position?.all?.month || ''};
    document.getElementById('itemHistoryName').textContent = habit.name;
    this.dialog().querySelector(`input[name="itemPeriod"][value="${this.visitPeriod}"]`).checked = true;
    this.refresh(true);
    dlg.showModal();
    this.restorePosition();
  },
  rememberPosition() {
    const s = this.session;
    if (!s) return;
    const position = this.visitPositions.get(s.id) || {};
    position[s.period] = {month:s.month, top:document.getElementById('itemHistoryScroll').scrollTop};
    this.visitPositions.set(s.id, position);
  },
  restorePosition() {
    const s = this.session;
    const position = this.visitPositions.get(s.id)?.[s.period];
    document.getElementById('itemHistoryScroll').scrollTop = position && (s.period === 'recent' || position.month === s.month) ? position.top : 0;
  },
  close() { if (this.dialog()?.open) { this.rememberPosition(); this.dialog().close(); } },
  resetAfterClose() {
    const trigger = this.session?.trigger;
    const id = this.session?.id;
    this.session = null;
    document.getElementById('itemHistoryName').textContent = '';
    document.getElementById('itemCompletedDays').textContent = '—';
    document.getElementById('itemSummary').replaceChildren();
    document.getElementById('itemHistoryDays').replaceChildren();
    document.getElementById('itemHistoryMonth').replaceChildren();
    if (document.getElementById('lockOverlay').classList.contains('active')) return;
    const replacement = trigger?.matches('[data-item-history]') && [...document.querySelectorAll('[data-item-history]')].find(b => b.dataset.itemHistory === id);
    (trigger?.isConnected ? trigger : replacement)?.focus({preventScroll:true});
  },
  refresh(force = false) {
    const s = this.session;
    if (!s || (!force && !this.dialog()?.open)) return;
    const today = DateUtils.todayStr();
    const raw = this.raw();
    const flexRaw = FLEX_OPT_IN ? this.raw(Flex.key) : null;
    const locked = Storage._locked;
    if (s.raw === raw && s.flexRaw === flexRaw && s.today === today && s.locked === locked) return;
    s.raw = raw;
    s.flexRaw = flexRaw;
    s.today = today;
    s.locked = locked;
    const saved = this.readSaved(s.id, raw);
    if (typeof saved?.name === 'string' && saved.name.trim()) document.getElementById('itemHistoryName').textContent = saved.name;
    let recoveries = {};
    try {
      const rows = JSON.parse(flexRaw)?.rows;
      const entries = rows && Object.hasOwn(rows, s.id) ? rows[s.id]?.recoveries : null;
      if (entries && typeof entries === 'object' && !Array.isArray(entries)) recoveries = entries;
    } catch (_) {}
    s.data = saved ? this.build(saved, today, recoveries) : null;
    this.paint();
  },
  selectPeriod(period) {
    const s = this.session;
    if (!s || !['recent','all'].includes(period) || period === s.period) return;
    this.rememberPosition();
    this.visitPeriod = period;
    s.period = period;
    this.paint();
    // Keep the focused period controls in sight; an already chosen month remains selected.
  },
  monthLabel(month) { return `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`; },
  paint() {
    const {data, period, today} = this.session;
    const all = period === 'all';
    const subset = all ? data?.all : data?.recent;
    const label = all ? 'كل الفترة' : 'آخر ٣٠ يوم';
    document.getElementById('itemHistoryPeriodStatus').textContent = `سجل البنود والإحصائيات: ${label}`;
    document.getElementById('itemCompletedDays').textContent = subset ? String(subset.completed) : '—';
    document.getElementById('itemCoverage').textContent = !data
      ? 'تعذّر عرض سجل محفوظ لهذه العادة الآن.'
      : 'نعرض التسجيلات المؤكدة فقط. لا نحسب الأيام بلا سجل على أنها إخفاق، ولا نعرض نسبة لأن الأيام المستحقة غير مؤكدة.';
    document.getElementById('itemSummary').innerHTML = data ? [...data.items].map(([id, name]) => {
      const count = subset.counts.get(id);
      return `<div class="rh-stat"><dt><bdi>${escapeHtml(name)}</bdi></dt><dd${count ? ` data-step-count="${count}"` : ''}>${count ? `<bdi>${count}</bdi>` : 'لا تسجيل مؤكد'}</dd></div>`;
    }).join('') : '';
    const monthField = document.getElementById('itemHistoryMonth');
    const months = all && data ? [...subset.months.keys()] : [];
    if (all) {
      if (!months.includes(this.session.month)) this.session.month = months[0] || '';
      monthField.innerHTML = months.map(month => `<option value="${month}">${this.monthLabel(month)}</option>`).join('');
      monthField.value = this.session.month;
    }
    document.getElementById('itemMonthPick').hidden = months.length < 2;
    this.paintDays(today);
  },
  paintDays(today = this.session?.today) {
    const s = this.session;
    if (!s) return;
    const output = document.getElementById('itemHistoryDays');
    if (!s.data) { output.replaceChildren(); return; }
    const {items, all, recent} = s.data;
    const rows = s.period === 'all' ? all.months.get(s.month) || [] : recent.rows;
    const labels = {
      completed:'العادة مكتملة', skipped:'تم تخطّي العادة', mini:'نسخة الدقيقتين', incomplete:'العادة غير مكتملة',
      unknown:'حالة العادة غير متاحة', unrecorded:'لا يوجد إكمال مسجّل للعادة'
    };
    output.innerHTML = rows.length ? `<ol class="rh-days">${rows.map(row => {
      const date = `${row.day === today ? 'اليوم، ' : ''}${DateUtils.formatArabic(DateUtils.parse(row.day))} ${row.day.slice(0, 4)}`;
      return `<li class="rh-day" data-item-day="${row.aggregate}"><div class="rh-day-head"><time datetime="${row.day}">${date}</time><span class="rh-day-state">${labels[row.aggregate]}</span></div>${row.marks.length ? `<ul>${row.marks.map(id => `<li><bdi>${escapeHtml(items.get(id))}</bdi></li>`).join('')}</ul>` : ''}${row.unavailable ? '<p class="rh-missing">بيانات ناقصة: تفاصيل البنود غير متاحة.</p>' : ''}</li>`;
    }).join('')}</ol>` : '<p class="rh-empty">لا توجد أيام مسجّلة في هذه الفترة.</p>';
  }
};

// Bounded, read-only projection of recorded habit-days. A missing historical
// schedule is never evidence that a day was due. Weekly goals are separate.
const StatsDecision = {
  labels: {complete:'كامل', mini:'مصغّر مؤكّد', partial:'جزئي مؤكّد', fail:'لم يكتمل (مسجّل)', none:'بلا تسجيل'},
  array: v => Array.isArray(v)?v:[],
  zero: () => ({complete:0,mini:0,partial:0,fail:0,none:0}),
  total: counts => Object.values(counts).reduce((sum,n)=>sum+n,0),
  shift(d,n) {return DateUtils.format(DateUtils.addDays(DateUtils.parse(d),n));},
  scheduleKey(s) {
    if (!s) return '';
    switch (s.type) {
      case 'daily': return 'daily';
      case 'weekly': return Array.isArray(s.days) && s.days.length && s.days.every(x=>Number.isInteger(x)&&x>=0&&x<=6) ? `weekly:${[...new Set(s.days)].sort().join()}` : '';
      case 'frequency': return Number.isInteger(s.frequency) && s.frequency>=1 && s.frequency<=7 ? `frequency:${s.frequency}` : '';
      case 'interval': return ItemHistory.validDay(s.anchor || '') && Number.isInteger(s.interval) && s.interval>=2 && s.interval<=60 ? `interval:${s.anchor}:${s.interval}` : '';
      case 'monthdays': return Array.isArray(s.monthDays) && s.monthDays.length && s.monthDays.every(x=>Number.isInteger(x)&&x>=1&&x<=32) ? `monthdays:${[...new Set(s.monthDays)].sort().join()}` : '';
      default: return '';
    }
  },
  // noteUpdate() may seed the first epoch with an assumed creation-day rule
  // for a legacy habit. Only noteCreate() records a matching born marker, so a
  // journal without one is an assumption, not a record.
  // null means "no usable journal": the caller then counts the habit on its
  // current schedule from its creation day, the same treatment a habit with no
  // journal at all already gets, and the screen names the assumption. Dropping
  // an unanchored first epoch instead used to leave the whole history with no
  // proven day, which removed every day from the denominator and blanked the
  // screen for a profile that had months of logging.
  epochs(h,life,now) {
    if (!Array.isArray(life.schedules) || !life.schedules.length) return null;
    const valid=life.schedules.every((e,i,a)=>typeof e?.from==='string' && ItemHistory.validDay(e.from) && this.scheduleKey(e.value) && (!i || e.from>=a[i-1].from));
    if (!valid || this.scheduleKey(life.schedules.at(-1).value)!==this.scheduleKey(h.schedule)) return null;
    const anchored=Number.isFinite(life.born) && life.born>=Number(h.createdAt) && life.born<=now && DateUtils.format(new Date(life.born))===life.schedules[0].from;
    return {rows:life.schedules,anchored};
  },
  // No storage, memoization, DOM or clock access here. Bounds and all the
  // side journals come from one synchronous read at the view boundary.
  // A closed range ends yesterday. Phase 1 allows 7, 30, 90 or a custom span
  // inside 90 days; anything else falls back to 30 so a bad value never widens
  // the projection silently.
  // A year vector exists for the per-habit heatmap only: the screen's range
  // stays inside 90 days, and the wider window is asked for explicitly.
  span(v, year) {return Number.isInteger(v) && v>=1 && v<=(year?3660:90) ? v : 30;},
  endDay(v,today) {return typeof v==='string' && ItemHistory.validDay(v) ? v : today;},
  build(snapshot) {
    const {now,today,subjects,flex,connected,rescue}=snapshot;
    const span=this.span(snapshot.days,snapshot.year===true), end=this.endDay(snapshot.end,today), includeOpen=snapshot.includeOpen===true;
    const from=this.shift(end,-span);
    const weekStart=d=>DateUtils.format(Habits._weekStart(DateUtils.parse(d)));
    const first=from, openWeek=weekStart(end);
    const days=[];
    for (let d=first;d<end;d=this.shift(d,1)) {
      const date=DateUtils.parse(d);
      days.push({d,date,start:+date,end:+DateUtils.parse(this.shift(d,1)),week:weekStart(d)});
    }
    const assumed=new Set(), unanchored=new Set();
    const rows=days.filter(x=>x.d>=from).map(x=>({...x,counts:this.zero(),unproven:false,windowUnproven:false,neutral:0}));
    const byDay=new Map(rows.map(r=>[r.d,r]));
    const byHabit=new Map();
    const actions=new Map(), raises=new Map(), vacations=new Map();
    const put=(map,k,v)=>{if (!map.has(k)) map.set(k,[]);map.get(k).push(v);};
    for (const a of this.array(connected.actions)) if (a?.habit) put(actions,a.habit,a);
    for (const r of this.array(connected.raises)) if (r?.habit && Number.isFinite(r.value)) put(raises,r.habit,r);
    for (const p of this.array(flex.periods)) if (p?.scope==='all') put(vacations,null,p); else for (const id of this.array(p?.habits)) put(vacations,id,p);
    let next=+DateUtils.parse(this.shift(end,1));
    for (const {h,life,explicit} of subjects) {
      const id=h.id, born=DateUtils.format(new Date(h.createdAt));
      // A habit saved before the schedule journal existed has no recorded epochs
      // at all. TrustedBadges.scheduled() and the home screen count such a habit
      // on its current schedule, so the statistics screen does the same instead
      // of calling every day a rest day. The screen says so in its coverage line.
      const journaled=Array.isArray(life.schedules) && life.schedules.length>0;
      const journal=journaled?this.epochs(h,life,now):null;
      const epochs=journal?journal.rows:[{from:born,value:h.schedule}];
      // An anchored first epoch proves its own creation day. An unanchored one
      // cannot prove any day on its own, so its first day stays ambiguous and the
      // habit is named in the coverage line instead of losing the whole period.
      const bornEpoch=journal?(journal.anchored?journal.rows[0]:null):epochs[0];
      if (!journal) assumed.add(id); else if (!journal.anchored) unanchored.add(id);
      const history=flex.rows?.[id] || {}, rr=rescue[id] || {};
      const aa=actions.get(id) || [], rp=(raises.get(id) || []).sort((a,b)=>String(a.from).localeCompare(String(b.from)) || String(a.week).localeCompare(String(b.week))), vac=[...(vacations.get(null) || []),...(vacations.get(id) || [])];
      const applies=(a,d)=>a.start<=d && (!a.end || d<=a.end) && (!a.until || d<=a.until);
      const minis=aa.findLast(a=>a.type==='mini' && applies(a,end))?.value;
      const plan=[...new Set([typeof minis==='string'?minis:h.tiny,h.stack].filter(v=>typeof v==='string' && v.trim()))];
      const neutral=d=>vac.some(p=>p.effective<=d && d<=p.end && (!p.ended || d<=p.ended)) || aa.some(a=>a.type==='week' && applies(a,d));
      // The projection needs only the most recent inactivity boundary that
      // could intersect these 30 dates. Older logs cannot move that boundary.
      const asOf=end;
      const back=this.shift(asOf,-Math.max(60,span+2)), rescueUrges=this.array(rr.urges);
      const urgeDays=new Set(rescueUrges.filter(e=>e && !e.deleted && e.day>=back && e.day<=asOf).map(e=>e.day));
      let last=born>back?born:back;
      if (ItemHistory.validDay(h.revivedAt || '') && h.revivedAt>last && h.revivedAt<=asOf) last=h.revivedAt;
      const neutralNow=neutral(asOf);
      if (!neutralNow) for (let i=0;i<Math.max(60,span+2);i++) {
        const d=this.shift(asOf,-i);
        if (d<=last) break;
        const recovery=history.recoveries?.[d];
        if (Object.hasOwn(h.completions || {},d) || Object.hasOwn(h.minis || {},d) || Object.hasOwn(rr.days || {},d) || urgeDays.has(d) || recovery && !recovery.superseded) {last=d;break;}
      }
      const frozen=neutralNow?'':this.shift(last,30);
      const itemMap=ItemHistory.itemsOf(explicit || h), itemRecords=new Map(), quantityRecords=new Map(), windowRecords=new Map(), records=new Map(), weeks=new Map(), openWindows=new Set(), urge=new Map(), states=new Map(), quant=new Map();
      if (h.hType==='negative') for (const e of rescueUrges) {
        if (!e || e.deleted || e.day<first || e.day>=today) continue;
        if (e.result==='slipped') urge.set(e.day,'slipped');
        else if (e.result==='resisted' && !urge.has(e.day)) urge.set(e.day,'completed');
      }
      const datedGoals=this.array(life.goals).filter(e=>TrustedBadges.milliseconds(e?.at) && e.at<=now && ['atLeast','atMost'].includes(e.mode) && Number.isFinite(e.target) && e.target>0).sort((a,b)=>a.at-b.at);
      const actualFirst=datedGoals[0]?.at===life.born || datedGoals.length===1 && TrustedBadges.milliseconds(life.born) && datedGoals[0].at>life.born;
      const pinnedGoals=actualFirst?datedGoals:datedGoals.slice(1);
      // Do not take a modern mode/goal back into a legacy log. Native dated
      // overrides are applied only when there is a pinned quantity mode.
      const goalOn=d=>{
        if (!pinnedGoals.length) return null;
        const start=+DateUtils.parse(d), end=+DateUtils.parse(this.shift(d,1));
        const sameDay=pinnedGoals.filter(e=>e.at>=start && e.at<end);
        const creationOnly=sameDay.length===1 && sameDay[0].at===life.born;
        // recordAt can be the first completion time, even after the value
        // has been replaced. It cannot select a goal for the saved amount.
        if (sameDay.length && !creationOnly) return null;
        const epoch=pinnedGoals.findLast(e=>e.at<=(creationOnly?sameDay[0].at:start));
        if (!epoch) return null;
        const ramp=rp.findLast(r=>r.from<=d && (!r.until || d<=r.until));
        const action=aa.findLast(a=>a.type==='goal' && Number.isFinite(a.value) && a.value>0 && applies(a,d));
        return {mode:epoch.mode,target:epoch.mode==='atMost'?epoch.target:ramp?.value ?? action?.value ?? epoch.target};
      };
      const weekGoal=(week,through)=>{
        const start=born>week?born:week;
        const epoch=epochs.findLast(e=>e.from<=start);
        // A date-only edit of the first or a later day leaves a part of
        // that week unverified. A genuine first creation is not an edit.
        if (epoch?.value.type!=='frequency' || start>through || epoch.from===start && epoch!==bornEpoch || epochs.some(e=>e.from>start && e.from<=through && this.scheduleKey(e.value)!==this.scheduleKey(epoch.value))) return null;
        return epoch.value.frequency;
      };
      const value=d=>h.completions?.[d];
      let ei=0, openLogged=0, skips=Array.from({length:6},(_,i)=>value(this.shift(first,i-6))==='skipped');
      let lastSix=skips.filter(Boolean).length;
      const openDayTarget=this.shift(end,-1);
      for (const {d,date,start,end,week} of days) {
        const recovery=history.recoveries?.[d], saved=value(d), urgeStatus=urge.get(d);
        // Respect a stored slip regardless of the order of saved urge events.
        const v=saved==='slipped' || urgeStatus==='slipped'?'slipped':urgeStatus ?? (recovery && !recovery.superseded ? recovery.amount ?? saved : saved);
        // ItemHistory requires a unique match in the raw save. A normalized
        // duplicate may have an invented ID; never fall back to its checks.
        const savedChecks=explicit?.checks?.[d];
        const unassigned=!explicit && this.array(h.checks?.[d]).length>0;
        const distinct=new Set(this.array(savedChecks).filter(x=>typeof x==='string'));
        const marks=[...distinct].filter(x=>itemMap.has(x));
        const orphans=distinct.size-marks.length;
        // Item history is a separate ledger. A real saved mark is kept on a
        // rest, frozen, off-cadence, or otherwise ineligible habit day.
        if (marks.length || orphans || unassigned || itemMap.size && v==='completed') itemRecords.set(d,{marks,orphans,detailsUnavailable:orphans>0 || unassigned || itemMap.size>0 && v==='completed' && !marks.length});
        const isWindow=h.hType==='window', numeric=h.hType==='quant' && Number.isFinite(v) && v>=0;
        // A stored amount that is negative or not a number is not a reading. The
        // day is excluded and named like any other unproven day, never counted
        // as a miss the way a silent zero would be.
        const invalidReading=h.hType==='quant' && typeof v==='number' && (!Number.isFinite(v) || v<0);
        const rule=h.hType==='quant'?goalOn(d):null;
        if (numeric && !rule) quantityRecords.set(d,v);
        if (isWindow && ['completed','incomplete','missed','slipped','skipped',false,true].includes(v)) windowRecords.set(d,v);
        const free=v==='skipped' && lastSix<2;
        lastSix+=Number(v==='skipped')-Number(skips.shift());skips.push(v==='skipped');
        if (d<born) {const pre=byDay.get(d);pre.preborn=(pre.preborn||0)+1;states.set(d,'preborn');continue;}
        while (ei+1<epochs.length && epochs[ei+1].from<=d) ei++;
        const epoch=epochs[ei];
        const ambiguous=epoch?.from===d && (ei>0 || epoch!==bornEpoch);
        const s=epoch?.from<=d && !ambiguous?epoch.value:null;
        const frequency=s?.type==='frequency';
        // An unknown quota unit cannot earn historical weekly credit. If the
        // visible habit is currently flexible, keep unassigned days out of
        // both the weekly count and the dated chart rather than guessing.
        const unknownUnit=!s && (h.schedule?.type==='frequency' || epoch?.value.type==='frequency');
        if (s && !frequency && !Habits.isScheduled({...h,schedule:s},date)) {states.set(d,'rest');continue;}
        if (free || frozen && d>=frozen || history.freezes?.[d] || h.pauses?.some(([a,b])=>d>=a && (!b || d<=b)) || neutral(d)) {byDay.get(d).neutral++;states.set(d,'rest');continue;}
        // The editor does not keep historical window epochs. The end of the
        // following local date is a conservative bound, even after an edit.
        // The current window may veto a day; it never proves its old close.
        const closes=isWindow?Math.max(+DateUtils.parse(this.shift(d,2)),StablePolicies.bounds(h,d)[1]):end;
        // A day that has not closed cannot be judged, except the current day when
        // the caller asks for it explicitly (the home/stats parity check).
        const openDay=includeOpen && d===openDayTarget;
        if (closes>now && !openDay) {byDay.get(d).windowUnproven=true;next=Math.min(next,closes);if (frequency) openWindows.add(week);states.set(d,'open');continue;}
        const amountDone=amount=>rule && (rule.mode==='atMost'?amount<=rule.target:amount>=rule.target);
        if (numeric) quant.set(d,{v,target:rule?rule.target:null,mode:rule?rule.mode:null,met:rule?amountDone(v):null});
        // -1 is a legacy placeholder, not an observed session or time.
        const sessions=h.hType==='normal' && h.multi && Array.isArray(h.logs?.[d]) ? h.logs[d].filter(t=>Number.isFinite(t) && t>0).length : 0;
        const confirmedAggregate=v==='completed' && !(h.multi && explicit && explicit.completions?.[d]!=='completed' && this.array(h.logs?.[d]).includes(-1) && sessions<h.perDay);
        const complete=numeric?amountDone(v):confirmedAggregate || v==='resisted' || v===true || Boolean(sessions && sessions>=h.perDay);
        const rescueEntry=h.hType==='quant' ? this.array(rr.days?.[d]).at(-1) : null;
        const mini=h.hType!=='negative' && (Number.isFinite(h.minis?.[d]) && h.minis[d]>0 || rescueEntry?.marked===true);
        const partial=v==='partial' || rule?.mode==='atLeast' && (
          numeric && v>0 && !amountDone(v) || Number.isFinite(saved) && saved>0 && !amountDone(saved) ||
          complete && Number.isFinite(h.prevPartial?.[d]) && h.prevPartial[d]>0 || rescueEntry?.amount>0 && !amountDone(rescueEntry.amount)
        ) || sessions>0 && sessions<h.perDay || marks.length>0 && (!complete || marks.length<itemMap.size);
        const fail=v==='slipped' || v==='incomplete' || v==='missed' || v===false || v==='skipped' || numeric && rule?.mode==='atMost' && !complete;
        const state=complete?'complete':partial?'partial':mini?'mini':fail?'fail':orphans || unassigned || invalidReading || numeric&&!rule?'unknown':'none';
        const other=[...(complete && partial?['partial']:[]),...((complete || partial) && mini?['mini']:[]),...((complete || partial || mini) && fail && !numeric?['fail']:[])];
        records.set(d,{state,other,unproven:!s,late:(state==='complete'||state==='mini'||state==='partial')&&Habits.isLateRecord(h,d)});
        states.set(d,s?state:'unknown');
        const row=byDay.get(d);
        if (!s) row.unproven=true;
        if (isWindow && state==='none') row.windowUnproven=true;
        if (frequency) {
          // The open week is counted on its own: it is never judged as a zero, but
          // its logged days are what the card's pace is measured against.
          if (week===openWeek) {if (complete || mini) openLogged++;continue;}
          if (week>openWeek) continue;
          if (!weeks.has(week)) weeks.set(week,{week,stop:this.shift(week,6),available:0,logged:0});
          const w=weeks.get(week);w.available++;
          if (complete || mini) w.logged++;
        } else if (!unknownUnit && state!=='unknown' && (s && !isWindow || state!=='none')) row.counts[state]++;
      }
      for (const week of openWindows) weeks.delete(week);
      for (const w of weeks.values()) w.target=weekGoal(w.week,w.stop);
      const weeklyNow=(epochs.findLast(e=>e.from<=end)?.value || h.schedule)?.type==='frequency';
      byHabit.set(id,{id,name:h.name,type:h.hType,born,itemMap,itemRecords,quantityRecords,windowRecords,isWindow:h.hType==='window',plan,records,weeks,states,quant,open:weeklyNow?{week:openWeek,stop:this.shift(openWeek,6),target:weekGoal(openWeek,end),logged:openLogged}:null});

    }
    return {today,end,from,days:span,rows,byHabit,next,assumed:assumed.size,unanchored:unanchored.size};
  },
  period(model,n) {
    const rows=model.rows.slice(-n);
    const unproven=rows.some(r=>r.unproven), windowUnproven=rows.some(r=>r.windowUnproven);
    const proven=!unproven && !windowUnproven;
    const counts=this.zero();
    for (const row of rows) for (const k in counts) if (k!=='none' || proven) counts[k]+=row.counts[k];
    const total=this.total(counts);
    return {rows,counts,total,proven,unproven,windowUnproven};
  },
  // One read-only aggregate over a built model. Every figure names its
  // denominator; neutral days never enter one, and unproven days leave the
  // denominator instead of being counted as absence.
  dayText(n) {return n===1?'يوم واحد':n===2?'يومان':n>=3&&n<=10?`${n} أيام`:`${n} يومًا`;},
  scheduledText(n) {return n===1?'يوم واحد مجدول':n===2?'يومان مجدولان':n>=3&&n<=10?`${n} أيام مجدولة`:`${n} يومًا مجدولًا`;},
  sentence(o) {
    if (o.scheduled<7) return '';
    if (o.delta!==null && Math.abs(o.delta)>=5) return o.delta>0?`التزامك أعلى من الفترة السابقة بـ ${o.delta} نقطة.`:`التزامك أقل من الفترة السابقة بـ ${Math.abs(o.delta)} نقطة.`;
    if (o.best && o.best.scheduled>=7 && o.names[o.best.weekday]) return `أقوى يوم عندك ${o.names[o.best.weekday]}.`;
    if (o.perfect) return `عندك ${this.dayText(o.perfect)} مثاليًا في الفترة.`;
    return '';
  },
  // The most recent streak break (a run of 3+ followed by a miss) that was
  // followed by a return, within the model's own range.
  comebacks(model) {
    let comeback=null;
    for (const h of model.byHabit.values()) {
      const dates=[...h.records.keys()].sort();
      let run=0;
      for (let i=0;i<dates.length;i++) {
        const state=h.records.get(dates[i]).state;
        if (state==='complete'||state==='mini') {run++;continue;}
        if (state!=='fail' && state!=='none') continue;
        if (run>=3) {
          let back=null;
          for (let j=i+1;j<dates.length;j++) {const s=dates[j],st=h.records.get(s).state;if(st==='complete'||st==='mini'){back=s;break;}}
          if (back && (!comeback||dates[i]>comeback.breakDay)) comeback={breakDay:dates[i],returnDay:back,habit:h.id,name:h.name};
        }
        run=0;
      }
    }
    return comeback;
  },
  overview(model, previous, options) {
    const names=(options && options.weekdayNames) || [];
    const rows=model.rows, dayOf=new Map();
    // A minimized day is a real, recorded effort, but it is not a completed
    // day: it stays out of the numerator and is counted on its own, exactly as
    // the achievement ratio (adherence30) has always counted it.
    const days=rows.map(r=>{const day={d:r.d,scheduled:0,done:0,mini:0,unknown:0,neutral:r.neutral||0,preborn:r.preborn||0};dayOf.set(r.d,day);return day;});
    let habitDays=0,provenHabitDays=0;
    for (const h of model.byHabit.values()) for (const [d,r] of h.records) {
      const day=dayOf.get(d);
      if (!day) continue;
      // Habit-days are this screen's own unit: the adherence denominator is
      // counted in them. Coverage uses the same unit, so one habit's gap cannot
      // read as a period in which nothing at all had a proven schedule.
      habitDays++;
      if (!r.unproven) provenHabitDays++;
      if (r.state==='unknown' || r.unproven) {day.unknown++;continue;}
      day.scheduled++;
      if (r.state==='complete') day.done++;
      else if (r.state==='mini') day.mini++;
    }
    const totals={scheduled:0,done:0,mini:0,neutral:0,unknown:0};
    const weekdays=Array.from({length:7},(_,i)=>({weekday:i,scheduled:0,done:0,pct:null}));
    for (const day of days) {
      totals.scheduled+=day.scheduled;totals.done+=day.done;totals.mini+=day.mini;totals.neutral+=day.neutral;totals.unknown+=day.unknown;
      const w=weekdays[DateUtils.parse(day.d).getDay()];
      w.scheduled+=day.scheduled;w.done+=day.done;
    }
    for (const w of weekdays) w.pct=w.scheduled?Math.round(w.done/w.scheduled*100):null;
    const pct=(done,scheduled)=>scheduled?Math.round(done/scheduled*100):null;
    const scored=days.filter(d=>d.scheduled>0);
    const avgDaily=scored.length?Math.round(scored.reduce((sum,d)=>sum+d.done/d.scheduled*100,0)/scored.length):null;
    const perfectDays=days.filter(d=>d.scheduled>=3 && d.done===d.scheduled);
    let streakRun=0,bestRun=0,streakPrev=null;
    for (const d of perfectDays) {streakRun=streakPrev===this.shift(d.d,-1)?streakRun+1:1;if(streakRun>bestRun)bestRun=streakRun;streakPrev=d.d;}
    const counts=this.zero();const unprovenDays=rows.filter(r=>r.unproven||r.windowUnproven).length;
    for (const r of rows) for (const k in counts) if (k!=='none'||!unprovenDays) counts[k]+=r.counts[k];
    const weeks=[];
    for (const day of days) {
      const week=DateUtils.format(Habits._weekStart(DateUtils.parse(day.d)));
      let w=weeks.at(-1);
      if (!w||w.week!==week) {w={week,from:day.d,to:day.d,length:0,scheduled:0,done:0};weeks.push(w);}
      w.to=day.d;w.length++;w.scheduled+=day.scheduled;w.done+=day.done;
    }
    for (const w of weeks) w.pct=w.scheduled?Math.round(w.done/w.scheduled*100):null;
    let gap=0,bestGap=0;
    for (const day of days) {gap=day.scheduled||day.neutral||day.unknown?0:gap+1;if(gap>bestGap)bestGap=gap;}
    const comeback=this.comebacks(model);
    const current=pct(totals.done,totals.scheduled);
    const before=previous?this.overview(previous,null,options):null;
    // The delta is in points of the raw ratio, not of the rounded percentages.
    const raw=totals.scheduled?totals.done/totals.scheduled*100:null;
    const rawBefore=before&&before.adherence.scheduled?before.adherence.done/before.adherence.scheduled*100:null;
    const delta=raw!==null&&rawBefore!==null?Math.round(raw-rawBefore):null;
    const enough=model.days>=28;
    const ranked=enough?weekdays.filter(w=>w.scheduled).sort((a,b)=>b.pct-a.pct||a.weekday-b.weekday):[];
    const best=ranked.length&&(ranked.length===1||ranked[1].pct<ranked[0].pct)?ranked[0]:null;
    const lowest=ranked.length?ranked.filter(w=>w.pct===ranked.at(-1).pct):[];
    const worst=best&&lowest.length===1?lowest[0]:null;
    const sentence=this.sentence({scheduled:totals.scheduled,delta,best,perfect:perfectDays.length,names});
    return {from:model.from,to:this.shift(model.end,-1),days:model.days,rows,dayOf,
      counts,total:this.total(counts),unprovenDays,proven:!unprovenDays,assumed:model.assumed||0,unanchored:model.unanchored||0,
      habitDays,provenHabitDays,excludedHabitDays:habitDays-provenHabitDays,habitCount:model.byHabit.size,
      adherence:{done:totals.done,scheduled:totals.scheduled,pct:current,delta,mini:totals.mini,prev:before?before.adherence:null},
      dailyScore:avgDaily,scoredDays:scored.length,perfect:{count:perfectDays.length,bestRun},perfectDays,
      weekdays,best,worst,weeks,neutral:{count:totals.neutral,share:totals.neutral+totals.scheduled?Math.round(totals.neutral/(totals.neutral+totals.scheduled)*100):0},
      gap:bestGap,comeback,sentence,enough};
  },
  // ---- Stage 2: per-habit cards -----------------------------------------
  // A card reads only the model it is given, from the same judged states the
  // summary counts, so no figure on the card can disagree with the panel.
  typeLabel(kind,hasItems) {
    if (kind==='quant') return 'كمية';
    if (kind==='negative') return 'سلبية';
    if (kind==='window') return 'نافذة';
    return hasItems?'بنود':'عادية';
  },
  habitFigures(model,h) {
    let scheduled=0,complete=0,mini=0,partial=0,fail=0,none=0,unknown=0,rest=0,open=0,late=0,logged=0;
    let gap=0,gapBest=0,lastSlip=null;
    const loggedDays=[];
    for (const [d,r] of h.records) {
      if (r.unproven || r.state==='unknown') {unknown++;continue;}
      scheduled++;
      if (r.state==='complete' || r.state==='mini' || r.state==='partial') {
        if (r.state==='complete') complete++; else if (r.state==='mini') mini++; else partial++;
        logged++;loggedDays.push(d);gap=0;
        if (r.late) late++;
      } else {
        if (r.state==='fail') {fail++;lastSlip=d;} else none++;
        gap++;if (gap>gapBest) gapBest=gap;
      }
    }
    for (const st of h.states.values()) {if (st==='rest') rest++;else if (st==='open') open++;}
    loggedDays.sort();
    let interval=null;
    if (loggedDays.length>1) {
      let sum=0;
      for (let i=1;i<loggedDays.length;i++) sum+=Math.round((DateUtils.parse(loggedDays[i])-DateUtils.parse(loggedDays[i-1]))/86400000);
      interval=Math.round(sum/(loggedDays.length-1)*10)/10;
    }
    const figures={scheduled,complete,mini,partial,fail,none,unknown,rest,open,logged,
      pct:scheduled?Math.round(complete/scheduled*100):null,
      late,lateShare:logged?Math.round(late/logged*100):null,interval,gap:gapBest,lastSlip,
      lastLog:loggedDays.length?loggedDays.at(-1):null,type:null,goal:null};
    const kind=h.type;
    if (kind==='quant') {
      const rows=[...h.quant.values()], sum=rows.reduce((a,q)=>a+q.v,0), withGoal=rows.filter(q=>q.target!==null);
      figures.type={kind:'quant',days:rows.length,sum,
        avg:rows.length?Math.round(sum/rows.length*10)/10:null,
        max:rows.length?Math.max(...rows.map(q=>q.v)):null,
        min:rows.length?Math.min(...rows.map(q=>q.v)):null,
        met:withGoal.filter(q=>q.met).length,goalDays:withGoal.length,atMost:withGoal.some(q=>q.mode==='atMost')};
    } else if (kind==='negative') {
      // A day with no record is not a clean day: the rate is taken over the days
      // that carry a record (a resistance or a slip), and the rest are named.
      const clean=complete, recorded=clean+fail;
      figures.type={kind:'negative',clean,recorded,slips:fail,
        rate:recorded?Math.round(clean/recorded*100):null,
        unrecorded:Math.max(0,scheduled-recorded),lastSlip};
    } else if (h.itemMap.size) {
      const counts=new Map([...h.itemMap.keys()].map(k=>[k,0]));
      let eligible=0,unavailable=0,orphans=0;
      for (const [,v] of h.itemRecords) {
        if (v.detailsUnavailable) {unavailable++;continue;}
        eligible++;
        for (const id of v.marks) if (counts.has(id)) counts.set(id,counts.get(id)+1);
        orphans+=v.orphans;
      }
      figures.type={kind:'items',eligible,unavailable,orphans,
        items:[...h.itemMap].map(([id,name])=>({id,name,n:counts.get(id),pct:eligible?Math.round(counts.get(id)/eligible*100):null}))};
    } else if (kind==='window') {
      figures.type={kind:'window',records:h.windowRecords.size};
    }
    // A weekly goal exists only for a habit scheduled by times per week. The
    // open week is paced against the days already gone, never against a zero.
    if (h.open || h.weeks.size) {
      const open=h.open, weeks=[...h.weeks.values()];
      let onTrack=null,expected=null,elapsed=null,left=null;
      if (open && Number.isInteger(open.target)) {
        elapsed=Math.min(7,Math.round((DateUtils.parse(model.today)-DateUtils.parse(open.week))/86400000)+1);
        if (Number.isInteger(open.logged)) {
          expected=Math.floor(open.target*elapsed/7);
          left=Math.max(0,open.target-open.logged);
          onTrack=open.logged>=expected;
        }
      }
      figures.goal={open:open?{week:open.week,stop:open.stop,logged:Number.isInteger(open.logged)?open.logged:null,target:Number.isInteger(open.target)?open.target:null,onTrack,expected,elapsed,left}:null,
        weeks:weeks.map(w=>({week:w.week,stop:w.stop,logged:w.logged,target:w.target,available:w.available})),
        met:weeks.filter(w=>Number.isInteger(w.target)&&w.logged>=w.target).length,closed:weeks.length};
    }
    return figures;
  },
  orderCards(cards,mode) {
    const list=[...cards];
    const pct=c=>c.fig.pct===null?-1:c.fig.pct;
    const strength=c=>typeof c.strength==='number'?c.strength:-1;
    const struggle=c=>(c.fig.fail+c.fig.none)*1000+c.fig.gap*10+(c.fig.pct===null?0:100-c.fig.pct);
    if (mode==='strength') list.sort((a,b)=>strength(b)-strength(a)||pct(b)-pct(a)||a.name.localeCompare(b.name,'ar'));
    else if (mode==='struggle') list.sort((a,b)=>struggle(b)-struggle(a)||a.name.localeCompare(b.name,'ar'));
    else list.sort((a,b)=>pct(b)-pct(a)||strength(b)-strength(a)||a.name.localeCompare(b.name,'ar'));
    return list;
  },
  itemCounts(h,from,through) {
    const counts=new Map([...h.itemMap.keys()].map(id=>[id,0]));
    let unavailable=0,orphans=0;
    for (const [d,v] of h.itemRecords) if (d>=from && d<=through) {
      for (const id of v.marks) counts.set(id,counts.get(id)+1);
      unavailable+=Number(v.detailsUnavailable);orphans+=v.orphans;
    }
    return {counts,unavailable,orphans};
  }
};

const StatsPanel = {
  days:7, numbers:false, selected:'', cache:null, timer:null, custom:null, showTable:false,
  // Stage 2: one card per habit. The order is a view choice, the open cards
  // and the month pager are session state, and the per-habit year vector is
  // cached so reopening a card never recomputes the whole history.
  cardSort:'adherence', habitMonths:new Map(), openCards:new Set(), yearCache:new Map(), yearBuilds:0,
  yearBuildPending:false, yearBuildMs:null,
  // The comparison is a reader choice, held for the session only: nothing about
  // it is stored, and it is computed when it changes, not on every render.
  compareSel:null,
  // A cold table shows this while the build runs on the next frame.
  yearLoadingCard() {
    return `<section class="insight-card decision-year" data-decision-year-loading aria-busy="true" aria-labelledby="decisionYearLoading">
      <h2 class="insight-card-title" id="decisionYearLoading">السنة بالنقاط</h2>
      <p class="insight-note" data-decision-year-progress>جارٍ تجهيز جدول السنة من سجلاتك…</p>
    </section>`;
  },
  // The year cards read one derived table. They are rendered from a single place
  // so the deferred first build can fill just this block instead of the whole view.
  yearCards(cache, info) {
    return this.yearPoints(cache, info)+this.yearRest(cache);
  },
  // The cards under the chart are a second frame's work: the opening gate is the
  // table itself, so nothing else is allowed in front of it.
  yearRest(cache) {
    return this.compareCard(cache, this.compareSel)+this.weekSummary(cache)+this.goalCard(cache)+this.stationsCard(cache)+this.timeCard(cache);
  },
  // The chosen range is remembered per device in its own key. It is a display
  // preference, not habit data: it never enters the core, the journals or the
  // settings object, and it is written only when the reader changes the range.
  rangeKey: DATA_PREFIX+'.statsRange',
  // Only the 7/30/90 presets are remembered. A custom span is session-only: it is
  // never stored, so the key holds one small number and nothing else.
  savedRange() {
    try {
      const v=JSON.parse(localStorage.getItem(this.rangeKey)||'null');
      const days=Number(v?.days);
      return [7,30,90,365].includes(days)?days:null;
    } catch(_) {return null;}
  },
  restoreRange() {const days=this.savedRange();if(days){this.days=days;this.custom=null;}},
  rememberRange() {
    try {
      // The 7-day default is the absence of the key, so re-picking it writes nothing.
      // A custom span changes nothing on disk: the remembered preset stays.
      if (this.custom) return;
      const current=localStorage.getItem(this.rangeKey);
      if (this.days===7) {if (current!==null) localStorage.removeItem(this.rangeKey);return;}
      const next=JSON.stringify({days:this.days});
      if (current!==next) localStorage.setItem(this.rangeKey,next);
    } catch(_) {}
  },
  close() {
    if (!this.cache && !this.timer) return;
    clearTimeout(this.timer);this.timer=null;
    this.cache=null;this.days=7;this.numbers=false;this.selected='';this.custom=null;this.showTable=false;
    this.cardSort='adherence';this.habitMonths.clear();this.openCards.clear();this.yearCache.clear();this.yearBuilds=0;
    this.restoreRange();
  },
  invalidate() {this.cache=null;this.yearCache.clear();},
  refreshCommitted() {
    if (State.currentView==='insights' && this.cache?.raw!==ItemHistory.raw()) this.render();
  },
  // A closed range ends yesterday and never exceeds 90 days. An invalid custom
  // range falls back to the chosen preset instead of silently widening.
  range(today) {
    const c=this.custom;
    if (c && ItemHistory.validDay(c.from) && ItemHistory.validDay(c.to) && c.from<=c.to && c.to<today) {
      const days=Math.round((DateUtils.parse(c.to)-DateUtils.parse(c.from))/86400000)+1;
      // Stage 5 lifts the 90-day ceiling: a range longer than 90 days is a year
      // range and is built with the wider span the engine already allows.
      if (days>=1 && days<=StatsDaily.MAX_DAYS) return {days,end:StatsDecision.shift(c.to,1),year:days>90};
    }
    if (this.days>90) return {days:Math.min(this.days,StatsDaily.MAX_DAYS),end:today,year:true};
    return {days:this.days,end:today};
  },
  snapshot() {
    const tracks=TrustedBadges.read();
    const flex=Flex.read(), connected=Connect.read(), rescue=Rescue.read(), raw=ItemHistory.raw();
    const saved=new Map(), duplicates=new Set();
    try {
      const payload=JSON.parse(raw);
      if (!Storage._locked && Number(payload?.schemaVersion)<=SCHEMA_VERSION) for (const h of StatsDecision.array(payload.habits)) {
        if (!h?.id) continue;
        if (saved.has(h.id)) duplicates.add(h.id);else saved.set(h.id,h);
      }
    } catch (_) {}
    for (const id of duplicates) saved.delete(id);
    const subjects=State.habits.map(h=>({h,life:TrustedBadges.life(h,tracks),explicit:saved.get(h.id)}));
    return {tracks,flex,connected,rescue,raw,subjects};
  },
  // The per-habit heatmap needs up to the whole life of one habit. It is built
  // once per habit per data state, for that habit only, and reused while the
  // card is open: a later open never recomputes the year.
  habitYear(id) {
    const today=DateUtils.format(new Date());
    const s=this.snapshot(), subject=s.subjects.find(x=>x.h.id===id);
    if (!subject) return null;
    const born=DateUtils.format(new Date(subject.h.createdAt));
    const first=born<=today?born:today;
    const days=Math.min(3660,Math.round((DateUtils.parse(today)-DateUtils.parse(first))/86400000)+1);
    const key=id+'|'+today+'|'+days;
    const hit=this.yearCache.get(key);
    if (hit) return hit;
    const base={now:Date.now(),today,days,end:StatsDecision.shift(today,1),includeOpen:true,year:true,subjects:[subject],flex:s.flex||{},connected:s.connected||{},rescue:s.rescue||{}};
    const model=StatsDecision.build(base);
    const out={today,byHabit:model.byHabit};
    this.yearBuilds++;
    this.yearCache.set(key,out);
    return out;
  },
  get(now=new Date()) {
    const today=DateUtils.format(now), range=this.range(today), s=this.snapshot(), c=this.cache;
    if (c && c.model.today===today && c.model.days===range.days && c.model.end===range.end && +now<c.model.next && c.habits===State.habits && c.tracks===s.tracks && c.flex===s.flex && c.connected===s.connected && c.rescue===s.rescue && c.raw===s.raw) return c.model;
    const base={now:+now,today,days:range.days,end:range.end,year:range.year===true,subjects:s.subjects,flex:s.flex||{},connected:s.connected||{},rescue:s.rescue||{}};
    this.yearCache.clear();
    const model=StatsDecision.build(base);
    // Phase 3 reads the same model plus the journals it needs: the mood entries,
    // the per-habit life records and the leave journal. Read once here, never
    // written, so every pattern block sees the same snapshot as the figures.
    model.subjectsList=s.subjects.map(x=>({h:x.h,life:x.life}));
    model.moods=State.moods;
    model.flex=s.flex||{};
    // A year range never pays for a second full-year build: its comparison is
    // computed when the reader asks for it, from the table it already has.
    const previous=range.year?null:StatsDecision.build({...base,end:model.from});
    const overview=StatsDecision.overview(model,previous,{weekdayNames:WEEKDAY_LABELS});
    // The comeback line is about the last 30 days even when the range is shorter.
    if (range.days<30) {const wide=StatsDecision.build({...base,days:30,end:today});overview.comeback=StatsDecision.comebacks(wide);}
    this.cache={model,previous,overview,habits:State.habits,tracks:s.tracks,flex:s.flex,connected:s.connected,rescue:s.rescue,raw:s.raw};
    return model;
  },
  date(d,short=false) {return `<bdi dir="ltr">${this.ar(short?d.slice(5):d)}</bdi>`;},
  // Arabic counts: 1 singular, 2 dual, 3-10 plural, 11+ singular accusative.
  dayWord(n) {return n===1?'يوم':n<=10?'أيام':'يومًا';},
  chart(rows) {
    const groups=[];
    for (const d of rows) {
      let g=groups.at(-1);
      if (this.days===7 || g?.week!==d.week) {g={week:d.week,from:d.d,to:d.d,length:0,counts:StatsDecision.zero()};groups.push(g);}
      g.to=d.d;g.length++;
      for (const k in g.counts) if (k!=='none') g.counts[k]+=d.counts[k];
    }
    const labels=StatsDecision.labels, max=Math.max(1,...groups.map(g=>StatsDecision.total(g.counts)));
    const step=Math.max(1,Math.ceil(max/4)), ceiling=Math.ceil(max/step)*step;
    const ticks=Array.from({length:1+ceiling/step},(_,i)=>ceiling-step*i);
    return `<div class="decision-chart-key">عدد حالات العادات ${this.days===7?'لكل يوم':'لكل فترة'}</div>
      <div class="decision-chart" style="--decision-columns:${groups.length}">
        <div class="decision-axis" aria-hidden="true">${ticks.map(n=>`<bdi>${this.ar(n)}</bdi>`).join('')}</div>
        ${groups.map(g=>{
          const desc=(g.from===g.to?this.ar(g.from):`${this.ar(g.from)} إلى ${this.ar(g.to)}`)+': '+Object.entries(g.counts).filter(([k])=>k!=='none').map(([k,n])=>`${labels[k]} ${this.ar(n)}`).join('، ');
          return `<div class="decision-column" role="img" aria-label="${escapeAttr(desc)}"><div class="decision-track" aria-hidden="true">${Object.entries(g.counts).filter(([,n])=>n>0).map(([k,n])=>`<span class="decision-swatch decision-${k}" style="height:${100*n/ceiling}%"></span>`).join('')}</div><div class="decision-tick" aria-hidden="true">${this.date(g.from,true)}${g.from!==g.to?`<br>${this.date(g.to,true)}`:''}${this.days===30 && g.length<7?`<small>${g.length===1?'يوم واحد':g.length===2?'يومان':`<bdi>${this.ar(g.length)}</bdi> أيام`}</small>`:''}</div></div>`;
        }).join('')}
      </div>`;
  },
  table(rows,proven) {
    const entries=Object.entries(StatsDecision.labels).filter(([k])=>k!=='none'||proven);
    return `<table class="decision-table" id="decisionNumbers"><caption>الأرقام اليومية، من الأقدم إلى الأحدث</caption><thead><tr><th scope="col">اليوم</th>${entries.map(([k,label])=>`<th scope="col"><i aria-hidden="true" class="decision-swatch decision-${k}"></i>${label}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${this.date(r.d)}</th>${entries.map(([k])=>`<td><bdi>${r.counts[k]}</bdi></td>`).join('')}</tr>`).join('')}</tbody></table>`;
  },
  weekly(model,from,through) {
    const last=StatsDecision.shift(DateUtils.format(Habits._weekStart(DateUtils.parse(model.today))),-7);
    const lines=[];
    for (const h of model.byHabit.values()) {
      if (h.open) lines.push(`<li><strong><bdi>${escapeHtml(h.name)}</bdi></strong> <span>الأسبوع مفتوح، لا يدخل في الحصيلة${h.open.target===null?'؛ الهدف الأسبوعي غير مثبت':`؛ الهدف <bdi>${h.open.target}</bdi> أيام`}</span><small>${this.date(h.open.week)} إلى ${this.date(h.open.stop)}</small></li>`);
      for (const w of h.weeks.values()) {
        if (this.days===7 ? w.week!==last : w.week<from || w.stop>through) continue;
        lines.push(`<li><strong><bdi>${escapeHtml(h.name)}</bdi></strong> <span>سجّلت <bdi>${w.logged}</bdi>${w.target===null?' أيام؛ الهدف التاريخي غير مثبت':` من هدف <bdi>${w.target}</bdi> أيام`}</span><small>${this.date(w.week)} إلى ${this.date(w.stop)}${w.available<7?' • أسبوع جزئي':''}</small></li>`);
      }
    }
    return lines.length?`<section class="insight-card decision-weekly" aria-labelledby="decisionWeekTitle"><h2 class="insight-card-title" id="decisionWeekTitle">أهداف بعدد أيام في الأسبوع</h2><p class="insight-note">من السبت إلى الجمعة. يُحسب الكامل والمصغّر المسجّلان في الأسابيع المغلقة فقط، خارج المخطط اليومي.</p><ul>${lines.join('')}</ul></section>`:'';
  },
  detail(h,from,through) {
    if (!h) return '';
    const {counts,unavailable,orphans}=StatsDecision.itemCounts(h,from,through);
    const max=Math.max(1,...counts.values());
    const bars=[...h.itemMap].map(([id,name])=>{
      const n=counts.get(id), uncertain=!n && unavailable>0;
      // The item name is the user's own text: it keeps its own digits, while the
      // count beside it stays an app figure and localises with the rest.
      return `<li><bdi data-user-text>${escapeHtml(name)}</bdi><bdi>${uncertain?'لا تسجيل مؤكد':n}</bdi>${uncertain?'':`<span class="decision-item-track" aria-hidden="true"><span style="width:${100*n/max}%"></span></span>`}</li>`;
    }).join('');
    // Plan lines are built from the user's own words (habit name, stack, tiny
    // version), so they keep their own digits like every other user string.
    const plan=h.plan.length?`<h3>الفرصة الجاية</h3>${h.plan.map(s=>`<p><bdi data-user-text>${escapeHtml(s)}</bdi></p>`).join('')}`:'';
    const mixed=[...h.records].filter(([d,r])=>d>=from && d<=through && r.other.length);
    const rawAmounts=[...h.quantityRecords].filter(([d])=>d>=from && d<=through);
    const quantities=rawAmounts.length?`<h3>قراءات بدون هدف تاريخي مثبت</h3><ul class="decision-raw">${rawAmounts.map(([d,v])=>`<li><time datetime="${d}">${this.date(d)}</time> <bdi>${v}</bdi></li>`).join('')}</ul>`:'';
    const rawWindows=[...h.windowRecords].filter(([d])=>d>=from && d<=through);
    const windowLabel=v=>v==='completed' || v===true?'إكمال مسجّل':v==='skipped'?'تخطٍّ مسجّل':'عدم إكمال مسجّل';
    const windows=h.isWindow?`<h3>سجل النافذة</h3><p class="insight-note">وقت النافذة التاريخي غير مثبت. هذه تسجيلات بتاريخها فقط.</p>${rawWindows.length?`<ul class="decision-raw">${rawWindows.map(([d,v])=>`<li><time datetime="${d}">${this.date(d)}</time> <span>${windowLabel(v)}</span></li>`).join('')}</ul>`:''}`:'';
    const coexist=mixed.length?`<h3>تسجيلات في اليوم نفسه</h3><ul class="decision-mixed">${mixed.map(([d,r])=>`<li><time datetime="${d}">${this.date(d)}</time> <span>${StatsDecision.labels[r.state]} في المخطط؛ أيضاً ${r.other.map(k=>StatsDecision.labels[k]).join('، ')}</span></li>`).join('')}</ul>`:'';
    return `<section class="decision-detail" aria-label="تفاصيل ${escapeAttr(h.name)}">${bars?`<h3>البنود المؤشّر عليها</h3><ul>${bars}</ul>`:''}${unavailable?`<p class="insight-note" data-decision-unavailable>تفاصيل البنود غير متاحة بالكامل في <bdi>${unavailable}</bdi> من الأيام.${orphans?` علامات بلا بند معروف: <bdi>${orphans}</bdi>.`:''}</p>`:''}${coexist}${quantities}${windows}${plan}${!bars&&!unavailable&&!coexist&&!quantities&&!windows&&!plan?'<p class="insight-note">لا توجد تفاصيل إضافية لهذه العادة في الفترة.</p>':''}</section>`;

  },

  // ---- Phase 1 overview -------------------------------------------------
  // Every visible number on this screen is Arabic-Indic: one numeral system.
  ar(v) {return String(v).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);},
  arDate(d) {return `<bdi dir="ltr">${this.ar(d)}</bdi>`;},
  scheduledText(n) {return n===1?'يوم واحد مجدول':n===2?'يومان مجدولان':n>=3&&n<=10?`${this.ar(n)} أيام مجدولة`:`${this.ar(n)} يومًا مجدولًا`;},
  pctText(n) {return typeof n==='number'?`<bdi>${this.ar(n)}٪</bdi>`:'<span class="decision-na" title="تحتاج أيامًا أكثر">—</span>';},
  deltaText(d) {
    if (d===null || d===undefined) return '<span class="decision-delta flat">لا مقارنة: لا فترة سابقة كافية</span>';
    if (!d) return '<span class="decision-delta flat">بلا تغيير عن الفترة السابقة</span>';
    return `<span class="decision-delta ${d>0?'up':'down'}">${d>0?'▲':'▼'} <bdi>${this.ar(Math.abs(d))}</bdi> نقطة عن الفترة السابقة</span>`;
  },
  // No proven day at all is not "partial coverage": there is no denominator, so
  // the badge says the data is insufficient instead of implying a ratio exists.
  coverageText(o) {
    const assumed=o.assumed?`${this.habitCountText(o.assumed)} بلا سجل جدول محفوظ، استُخدم جدولها الحالي`:'';
    const unanchored=o.unanchored?`${this.habitCountText(o.unanchored)} سجل جدولها غير مثبت`:'';
    const notes=[assumed,unanchored].filter(Boolean).join(' · ');
    // Habit-days, not calendar days: one habit's gap must not read as a whole
    // period with no proven schedule while every other habit is being counted.
    const partial=`تغطية جزئية: <bdi>${this.ar(o.provenHabitDays)}</bdi> من <bdi>${this.ar(o.habitDays)}</bdi> يومًا بجدول مثبت`;
    if (!o.adherence.scheduled) return `البيانات غير كافية: لا أيام مثبتة في الفترة${notes?' · '+notes:''}`;
    // A counted assumption is never presented as full coverage.
    if (notes) return `الجدول غير مثبت: ${notes}${o.proven?'':' · '+partial}`;
    return o.proven?'تغطية كاملة':partial;
  },
  // A day is a rest day only when it was neutral (a pause, leave, freeze or an
  // explicit rest). A day with no proven schedule is "unproven", never a rest
  // day: the app cannot claim a rest nobody took.
  dayState(day,total) {
    if (day.scheduled) return day.done===day.scheduled?'complete':day.done?'partial':'none';
    if (day.unknown) return 'unknown';
    // A day before every current habit existed is not a rest day either.
    return total && (day.preborn||0)>=total?'before':'rest';
  },
  habitCountText(n) {
    if (n===1) return 'عادة واحدة';
    if (n===2) return 'عادتان';
    if (n>=3 && n<=10) return `<bdi>${this.ar(n)}</bdi> عادات`;
    return `<bdi>${this.ar(n)}</bdi> عادة`;
  },
  stateLabel(state) {
    return state==='complete'?'كامل':state==='partial'?'جزئي':state==='none'?'بلا تسجيل':state==='unknown'?'غير مثبت':state==='before'?'قبل البدء':'يوم راحة';
  },
  metric(id,label,value,sub,def) {
    return `<details class="decision-metric" id="${id}"><summary><span class="decision-metric-label">${label}</span><span class="decision-metric-value">${value}</span>${sub?`<span class="decision-metric-sub">${sub}</span>`:''}</summary><p class="decision-metric-def">${def}</p></details>`;
  },
  strengthList() {
    // The row is a seven-day reading, so it is measured from the same seven
    // days it draws: no full-history strength walk on every render.
    const habits=(State.habits||[]).filter(h=>!h.archived);
    if (!habits.length) return '';
    const today=DateUtils.format(new Date()), base=DateUtils.parse(today), days=[];
    for (let i=6;i>=0;i--) days.push(DateUtils.format(new Date(base.getTime()-i*86400000)));
    const rows=habits.map(h=>{
      let done=0, scheduled=0;
      // «ورق»: خط اتجاه صغير لكل عادة كما في الصورة، بدل النقاط. القيمة لكل يوم:
      // منجز = أعلى، لم ينجز = أسفل، ويوم راحة يمدّ الخط على حاله.
      // A scheduled day is a point: done high, missed low. A day with nothing
      // scheduled (rest, unrecorded) is not a miss, so the line breaks there
      // instead of drawing a value the day never had.
      const vals=days.map(d=>{
        let st='missed', sched=false;
        try { st=Habits.dayState(h,d,true); } catch (e) { st='missed'; }
        try { sched=Habits.isScheduled(h, DateUtils.parse(d)); } catch (e) { sched=false; }
        if (!sched || st==='rest' || st==='before' || st==='pending') return null;
        scheduled++;
        if (st==='done') { done++; return 1; }
        return st==='mini'?0.5:0;
      });
      const W=76,H=18,pad=2,step=(W-2*pad)/6;
      const X=i=>+(pad+i*step).toFixed(1), Y=v=>+(H-pad-v*(H-2*pad)).toFixed(1);
      const segs=[]; let cur=[];
      vals.forEach((v,i)=>{ if(v===null){ if(cur.length) segs.push(cur); cur=[]; } else cur.push([i,v]); });
      if(cur.length) segs.push(cur);
      const line=segs.map(seg=>seg.length===1
        ? `M${X(seg[0][0])-0.9} ${Y(seg[0][1])} a0.9 0.9 0 1 0 1.8 0 a0.9 0.9 0 1 0 -1.8 0`
        : seg.map(([i,v],k)=>`${k?'L':'M'}${X(i)} ${Y(v)}`).join(' ')).join(' ');
      const spark=`<svg class="paper-spark${scheduled?'':' is-empty'}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" focusable="false"><path d="${line}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      const pct=scheduled?Math.round(done*100/scheduled):null;
      return `<li class="paper-strength-row" data-strength-habit="${escapeAttr(h.id)}"><span class="paper-strength-name">${escapeHtml(h.name)}</span>${spark}<span class="paper-strength-val"><bdi>${pct===null?'—':this.ar(pct)+'%'}</bdi></span></li>`;
    }).join('');
    return `<section class="paper-strength" aria-labelledby="paperStrengthTitle">
      <h3 id="paperStrengthTitle" class="decision-sub">عاداتك · قوة آخر ٧ أيام</h3>
      <ul class="paper-strength-list">${rows}</ul></section>`;
  },
  metrics(o,extra) {
    let freeze=0, topStrength=0;
    for (const h of (State.habits||[])) {
      if (h.archived) continue;
      if (FLEX_OPT_IN && freeze<2) { try { freeze=Math.max(freeze, Flex.available(h, DateUtils.todayStr()).credits); } catch (e) {} }
      if (topStrength<100) { try { topStrength=Math.max(topStrength, Habits.calculateStrength(h)); } catch (e) {} }
      if (freeze===2 && topStrength===100) break;
    }
    const a=o.adherence, prev=a.prev;
    const prevText=prev?` · السابقة <bdi>${this.ar(prev.done)}</bdi> من <bdi>${this.ar(prev.scheduled)}</bdi>`:'';
    const perfect=o.perfect.count?this.metric('metricPerfect','الأيام المثالية',`<bdi>${this.ar(o.perfect.count)}</bdi>`,`أطول تتابع <bdi>${this.ar(o.perfect.bestRun)}</bdi>`,`الأيام المثالية: يوم كان فيه ${this.ar(3)} عادات مجدولة على الأقل وأُنجزت كلها.`) : this.metric('metricPerfect','الأيام المثالية','<span class="decision-na">يحتاج ٣ عادات</span>','','اليوم المثالي يحتاج ثلاث عادات مجدولة على الأقل، حتى لا يُسمّى يوم بعادة واحدة يومًا مثاليًا.');
    return `<div class="paper-hero-metric">
      ${this.metric('metricAdherence','نسبة الالتزام',this.pctText(a.pct),`<bdi>${this.ar(a.done)}</bdi> من ${this.scheduledText(a.scheduled)}${a.mini?` · أيام مصغّرة: <bdi>${this.ar(a.mini)}</bdi>`:''}${prevText}${this.deltaText(a.delta)}`,`الأيام المنجزة ÷ الأيام المجدولة. كل عادة مجدولة في يوم تُعد مرة واحدة، وأيام الراحة والإيقاف والتجميد والإجازة خارج المقام. الأيام غير المثبتة تخرج من المقام. اليوم المصغّر يُعدّ على حدة ولا يدخل البسط، وهو نفس حساب نسبة الالتزام في الإنجازات.${o.assumed?` ${this.habitCountText(o.assumed)} بلا سجل جدول محفوظ تُحسب بجدولها الحالي، كما في الرئيسية والإنجازات.`:''}`)}
    </div>
    <div class="decision-metrics">
      ${this.metric('metricScore','متوسط النتيجة اليومية',this.pctText(o.dailyScore),`<bdi>${this.ar(o.scoredDays)}</bdi> يومًا فيه عادة مجدولة`,`متوسط نسبة الإنجاز في الأيام التي كان فيها عادة مجدولة ومثبتة فقط، لا على كل أيام التقويم. الأيام المحايدة لا تدخل المتوسط.`)}
      ${perfect}
      ${this.metric('metricStreak','أطول سلسلة',`<bdi>${this.ar(extra.streak)}</bdi>`,`كما في الرئيسية`,`أطول سلسلة بلغتها أي عادة، بنفس حساب الرئيسية. السلسلة تُعرض مع نسبة الالتزام، لأن كسرها لا يعني أن الفترة فاشلة.`)}
      ${this.metric('metricFreeze','أعلى رصيد تجميد',`<bdi>${this.ar(freeze)}</bdi>`,`من ${this.ar(2)}`,`أعلى رصيد تجميد متاح لعادة واحدة اليوم، من اثنين. نفس حساب الرئيسية: الرصيد المتاح لكل عادة، ويُعرض أعلاها.`)}
      ${this.metric('metricTopStrength','أعلى قوة عادة',this.pctText(topStrength),'','أقوى عادة اليوم بقوة من ٠ إلى ١٠٠٪، بنفس حساب قوة العادة في القائمة وفي الإنجازات.')}
    </div>`;
  },
  comebackLine(o,habitId,streak) {
    const c=o.comeback;
    if (!c || !habitId) return '';
    return `<p class="decision-comeback" data-decision-comeback><span>رجعت بعد كسر في ${this.arDate(c.breakDay)}، أفضل سلسلة <bdi>${this.ar(streak)}</bdi>.</span><button type="button" class="chip" data-decision-resume data-habit-id="${escapeAttr(habitId)}">افتح عادة اليوم</button></p>`;
  },
  heatmap(o) {
    if (!o.rows.length) return '';
    // With no habits at all there is nothing to rest from: an empty state, never
    // a grid of rest cells.
    if (!o.habitCount) return `<section class="decision-heat" aria-labelledby="decisionHeatTitle"><h3 id="decisionHeatTitle" class="decision-sub">خريطة الأيام</h3><p class="decision-heat-empty" data-decision-heat-empty>لا عادات بعد: أضف عادة لتظهر أيامها هنا.</p></section>`;
    // A single-week reading is one row of seven; only longer ranges align to
    // weekday columns, so a 7-day view never breaks into 1 + 6.
    const lead=o.rows.length<=7?0:(DateUtils.parse(o.rows[0].d).getDay()+1)%7;
    const cells=Array.from({length:lead},()=>'<span class="decision-cell is-blank" aria-hidden="true"></span>');
    for (const r of o.rows) {
      const day=o.dayOf.get(r.d);
      const state=this.dayState(day,o.habitCount), label=this.stateLabel(state);
      // «ورق»: الخلية بلا علامة داخلية؛ الحالة تُقرأ من اللون والنسيج، والوصف يبقى في aria-label.
      const glyph='';
      cells.push(`<span class="decision-cell decision-cell-${state}" role="img" aria-label="${this.ar(r.d)}: ${label}"><i aria-hidden="true">${glyph}</i></span>`);
    }
    return `<section class="decision-heat" aria-labelledby="decisionHeatTitle"><h3 id="decisionHeatTitle" class="decision-sub">خريطة الأيام</h3>
      <div class="decision-heat-legend" aria-hidden="true"><span><i class="decision-cell decision-cell-complete"></i>كامل</span><span><i class="decision-cell decision-cell-partial"></i>جزئي</span><span><i class="decision-cell decision-cell-none"></i>بلا تسجيل</span><span><i class="decision-cell decision-cell-unknown"></i>غير مثبت</span><span><i class="decision-cell decision-cell-rest"></i>راحة</span><span><i class="decision-cell decision-cell-before"></i>قبل البدء</span></div>
      <div class="decision-heat-grid" data-heat-days="${o.rows.length}" style="--heat-cell:${o.rows.length>180?'12px':o.rows.length>31?'16px':'22px'}">${cells.join('')}</div>
      <button type="button" class="chip decision-table-toggle" data-decision-table aria-expanded="${this.showTable}" aria-controls="decisionHeatTable">${this.showTable?'أخفِ جدول الأيام':'جدول الأيام'}</button>
      <div id="decisionHeatTable" ${this.showTable?'':'hidden'}>${this.showTable?this.heatTable(o):''}</div></section>`;
  },
  heatTable(o) {
    if (!o.habitCount) return '<p class="decision-heat-empty" data-decision-heat-empty>لا عادات بعد: أضف عادة لتظهر أيامها هنا.</p>';
    return `<table class="decision-table" id="decisionHeatRows"><caption>أيام الفترة، من الأقدم إلى الأحدث</caption><thead><tr><th scope="col">اليوم</th><th scope="col">الحالة</th><th scope="col">مجدول</th><th scope="col">منجز</th></tr></thead><tbody>${o.rows.map(r=>{const day=o.dayOf.get(r.d);const state=this.stateLabel(this.dayState(day,o.habitCount));return `<tr><th scope="row">${this.arDate(r.d)}</th><td>${state}</td><td><bdi>${this.ar(day.scheduled)}</bdi></td><td><bdi>${this.ar(day.done)}</bdi></td></tr>`;}).join('')}</tbody></table>`;
  },
  distribution(o) {
    const complete=o.counts.complete+o.counts.mini, partial=o.counts.partial+o.counts.fail, none=o.counts.none;
    // Habit-days with no proven schedule are kept out of the counts. Naming them
    // keeps the shares honest: without this the three kept counts add up to a
    // full bar and the screen reads "كامل ١٣٤ (١٠٠%)" on a period that excluded
    // most of its days.
    const excluded=o.excludedHabitDays||0;
    const total=complete+partial+none+excluded||1;
    const part=n=>`${this.ar(Math.round(n/total*100))}%`;
    const excludedBar=excluded?`<span class="decision-dist-unknown" style="width:${100*excluded/total}%"></span>`:'';
    const excludedRow=excluded?`<li><i class="decision-cell decision-cell-unknown" aria-hidden="true"></i>غير مثبت <bdi>${this.ar(excluded)}</bdi> (${part(excluded)})</li>`:'';
    const label=`توزيع الحالات: كامل، جزئي، بلا تسجيل${excluded?'، غير مثبت':''}`;
    return `<section class="decision-dist" aria-label="${label}"><h3 class="decision-sub">توزيع الحالات</h3>
      <div class="decision-dist-bar" aria-hidden="true"><span class="decision-dist-complete" style="width:${100*complete/total}%"></span><span class="decision-dist-partial" style="width:${100*partial/total}%"></span><span class="decision-dist-none" style="width:${100*none/total}%"></span>${excludedBar}</div>
      <ul class="decision-dist-key"><li><i class="decision-cell decision-cell-complete" aria-hidden="true"></i>كامل <bdi>${this.ar(complete)}</bdi> (${part(complete)})</li><li><i class="decision-cell decision-cell-partial" aria-hidden="true"></i>جزئي أو لم يكتمل <bdi>${this.ar(partial)}</bdi> (${part(partial)})</li><li><i class="decision-cell decision-cell-none" aria-hidden="true"></i>بلا تسجيل <bdi>${this.ar(none)}</bdi> (${part(none)})</li>${excludedRow}</ul></section>`;
  },
  weekdayCard(o) {
    if (!o.enough) return `<section class="insight-card decision-weekday"><h3 class="decision-sub">أفضل وأسوأ يوم</h3><p class="insight-note">البيانات غير كافية بعد: يحتاج ${this.ar(28)} يومًا.</p></section>`;
    if (!o.best) return `<section class="insight-card decision-weekday"><h3 class="decision-sub">أفضل وأسوأ يوم</h3><p class="insight-note">لا يوم متقدّم بوضوح في هذه الفترة.</p></section>`;
    const name=i=>WEEKDAY_LABELS[i];
    return `<section class="insight-card decision-weekday"><h3 class="decision-sub">أفضل وأسوأ يوم</h3><ul><li><strong>الأفضل</strong> <span>${name(o.best.weekday)}</span> <bdi>${this.ar(o.best.pct)}٪</bdi></li>${o.worst?`<li><strong>الأصعب</strong> <span>${name(o.worst.weekday)}</span> <bdi>${this.ar(o.worst.pct)}٪</bdi></li>`:'<li><strong>الأصعب</strong> <span>لا يوم أضعف بوضوح؛ عدة أيام متعادلة.</span></li>'}</ul></section>`;
  },
  rhythm(o) {
    if (!o.enough) return '';
    const bars=o.weeks.map(w=>{const pct=w.pct===null?0:w.pct;return `<div class="decision-week-bar" role="img" aria-label="أسبوع ${this.ar(w.from)}: ${w.pct===null?'بلا أيام مجدولة':`${this.ar(w.pct)}%`}"><span style="height:${Math.max(2,pct)}%"></span><small>${this.arDate(w.from)}</small></div>`;}).join('');
    return `<section class="insight-card decision-rhythm" aria-labelledby="decisionRhythmTitle"><h3 class="decision-sub" id="decisionRhythmTitle">الإيقاع الأسبوعي</h3><div class="decision-rhythm-bars">${bars}</div><p class="insight-note">نسبة الالتزام لكل أسبوع، من السبت إلى الجمعة.</p></section>`;
  },
  // Stage 5: the year as points. One column per closed day, read from the derived
  // table, so scrolling a year never re-derives the history. A day with nothing
  // scheduled is a gap in the line, not a zero, and the totals underneath are the
  // table's own counts, so the picture and the number cannot disagree.
  yearPoints(cache, info) {
    const rows = [];
    for (const d of Object.keys(cache.d).sort()) {
      const row = cache.d[d];
      let done = 0, mini = 0, sched = 0;
      for (let i = 0; i < row.length; i++) {
        const c = row[i];
        if (c === 'c') { done++; sched++; }
        else if (c === 'm') { mini++; sched++; }
        else if (c === 'p' || c === 'f' || c === 'n') sched++;
      }
      rows.push({ d, done, mini, sched });
    }
    const W = Math.max(rows.length, 1), H = 170;
    // The vertical scale is the data's own range, widened by five points each way
    // and never narrower than twenty: a year of 60 to 80 percent adherence in a
    // fixed 0 to 100 frame is a flat band over a lot of empty space. The range is
    // printed under the chart so the scale is never a guess.
    const ratios = rows.filter(r => r.sched).map(r => r.done / r.sched);
    let lo = ratios.length ? Math.max(0, Math.floor(Math.min(...ratios) * 10) / 10 - 0.05) : 0;
    let hi = ratios.length ? Math.min(1, Math.ceil(Math.max(...ratios) * 10) / 10 + 0.05) : 1;
    if (hi - lo < 0.2) hi = Math.min(1, lo + 0.2);
    if (hi - lo < 0.2) lo = Math.max(0, hi - 0.2);
    const py = v => H - 5 - Math.round(((v - lo) / (hi - lo)) * (H - 10));
    const runs = [];
    let run = null;
    rows.forEach((r, i) => {
      if (!r.sched) { run = null; return; }
      const y = py(r.done / r.sched);
      if (!run) { run = []; runs.push(run); }
      run.push(`${i},${y}`);
    });
    // Raw days as faint dots, and a seven-day rolling average over them as the
    // line: a year of single days at phone width is a comb, not a reading. The
    // average is only drawn where all seven days carry a schedule.
    // One path for every day, drawn as short segments with round caps: a year is a
    // thousand dots, and a thousand SVG elements is what made this card expensive
    // to build on a slow machine.
    let dots = '';
    rows.forEach((r, i) => {
      if (!r.sched) return;
      dots += `M${i} ${py(r.done / r.sched)}h0.01`;
    });
    const avg = [];
    let avgRun = null;
    rows.forEach((r, i) => {
      if (i < 6) return;
      const window = rows.slice(i - 6, i + 1);
      if (!window.every(x => x.sched)) { avgRun = null; return; }
      const done = window.reduce((sum, x) => sum + x.done, 0);
      const sched = window.reduce((sum, x) => sum + x.sched, 0);
      const y = py(done / sched);
      if (!avgRun) { avgRun = []; avg.push(avgRun); }
      avgRun.push(`${i},${y}`);
    });
    const lines = avg.map(points => points.length === 1
      ? `<circle cx="${points[0].split(',')[0]}" cy="${points[0].split(',')[1]}" r="2" class="decision-year-dot"/>`
      : `<polyline points="${points.join(' ')}" fill="none" class="decision-year-line"/>`).join('');
    // Month names are placed by space, not by index: a label is kept only when it
    // clears the previous one by most of a label width, so four to six names sit
    // under the year at phone width and none of them touch or run off the edge.
    // Month names are chosen by room, not by a fixed count: a year gets four or
    // five, and a profile spanning three years still gets four or five rather
    // than one per quarter. Each is measured against the previous one so none of
    // them touch, and each is placed at its month's centre as a fraction of the
    // chart, so it stays 11 px at any card width.
    const monthSpans = [];
    let seen = '';
    rows.forEach((r, i) => {
      const m = r.d.slice(0, 7);
      if (m === seen) return;
      seen = m;
      let end = i;
      while (end + 1 < rows.length && rows[end + 1].d.slice(0, 7) === m) end++;
      monthSpans.push({m, start: i, end});
    });
    const wanted = Math.min(5, monthSpans.length);
    const step = Math.max(1, Math.ceil(monthSpans.length / Math.max(wanted, 1)));
    const months = [];
    let lastRight = -Infinity;
    monthSpans.forEach((span, index) => {
      if (index % step !== 0) return;
      const label = this.ar(MONTHS[Number(span.m.slice(5)) - 1]);
      const half = label.length * 5.5 + 6;
      const x = Math.min(W - half, Math.max(half, Math.round((span.start + span.end) / 2)));
      if (x - half < lastRight + 8) return;
      months.push(`<span style="left:${Math.round((x / W) * 1000) / 10}%">${label}</span>`);
      lastRight = x + half;
    });
    const counts = StatsDaily.counts(cache, cache.from, cache.to);
    const scheduled = counts.c + counts.m + counts.p + counts.f + counts.n;
    const done = counts.c;
    const pct = scheduled ? Math.round(done / scheduled * 100) : null;
    return `<section class="insight-card decision-year" aria-labelledby="decisionYearTitle">
      <h2 class="insight-card-title" id="decisionYearTitle">السنة بالنقاط</h2>
      <p class="insight-note">كل نقطة باهتة يوم مغلق، والخط متوسط آخر سبعة أيام. الأيام بلا عادة مجدولة تبقى فراغًا لا صفرًا. المحور من ${this.ar(Math.round(lo * 100))}٪ إلى ${this.ar(Math.round(hi * 100))}٪.</p>
      <svg viewBox="0 0 ${W} ${H + 20}" class="decision-year-chart" role="img" aria-label="نسبة الالتزام لكل يوم في السنة">
        <line x1="0" y1="${H - 5}" x2="${W}" y2="${H - 5}" class="decision-year-axis"/>
        <line x1="0" y1="${py(lo + (hi - lo) / 2)}" x2="${W}" y2="${py(lo + (hi - lo) / 2)}" class="decision-year-guide"/>
        <path d="${dots}" class="decision-year-dots"/>
        ${lines}
      </svg>
      <div class="decision-year-months" aria-hidden="true">${months.join('')}</div>
      <p class="decision-year-total">أكملت <bdi>${this.ar(done)}</bdi> من <bdi>${this.ar(scheduled)}</bdi> يومًا مجدولًا${pct === null ? '' : ` (<bdi>${this.ar(pct)}٪</bdi>)`}، من ${this.date(cache.from, false)} إلى ${this.date(cache.to, false)}.</p>
      <div class="decision-toggle" role="group" aria-label="مشاركة الأرقام">
        <button type="button" class="chip" data-decision-csv>صدّر CSV</button>
        <button type="button" class="chip" data-decision-image>صورة للمشاركة</button>
      </div>
      <p class="insight-note" data-decision-share-note>الصورة تخرج من التطبيق عند مشاركتها. لا تحتوي مفتاح المزامنة ولا معرّف الجهاز ولا أي عادة محذوفة.</p>
      <p class="insight-note" data-decision-year-stamp>الجدول المجمّع: ${this.ar(Object.keys(cache.d).length)} يومًا${info && info.rebuilt ? '، حُسب الآن من السجلات' : '، محفوظ على هذا الجهاز'}.</p>
    </section>`;
  },
  // Stage 5: the automatic weekly summary. It is computed from the table on every
  // render, so it can never disagree with it and needs no stored copy: the week
  // boundary is the app's own Saturday-to-Friday rule, and nothing else about the
  // clock is involved.
  weekSummary(cache) {
    const weeks = new Map();
    for (const d of Object.keys(cache.d).sort()) {
      const start = DateUtils.format(Habits._weekStart(DateUtils.parse(d)));
      let w = weeks.get(start);
      if (!w) { w = { week: start, from: d, to: d, done: 0, mini: 0, scheduled: 0 }; weeks.set(start, w); }
      w.to = d;
      const row = cache.d[d];
      for (let i = 0; i < row.length; i++) {
        const c = row[i];
        if (c === 'c') { w.done++; w.scheduled++; }
        else if (c === 'm') { w.mini++; w.scheduled++; }
        else if (c === 'p' || c === 'f' || c === 'n') w.scheduled++;
      }
    }
    const today = DateUtils.format(new Date());
    const openWeek = DateUtils.format(Habits._weekStart(DateUtils.parse(today)));
    const closed = [...weeks.values()].filter(w => w.week < openWeek && w.scheduled > 0);
    if (!closed.length) return `<section class="insight-card decision-weeks" data-decision-weeks aria-labelledby="decisionWeeksTitle">
      <h2 class="insight-card-title" id="decisionWeeksTitle">الملخص الأسبوعي</h2>
      <p class="insight-note" data-decision-weeks-empty>لا أسبوع كامل بعد. يبدأ الأسبوع السبت وينتهي الجمعة، ويظهر ملخّصه بعد انتهائه.</p>
    </section>`;
    const last = closed.slice(-4).reverse();
    const rows = last.map(w => {
      const pct = Math.round(w.done / w.scheduled * 100);
      return `<li><span>${this.date(w.from, false)} — ${this.date(w.to, false)}</span><bdi>${this.ar(pct)}٪</bdi><small><bdi>${this.ar(w.done)}</bdi> من <bdi>${this.ar(w.scheduled)}</bdi> يومًا مجدولًا</small></li>`;
    }).join('');
    const best = last.reduce((a, b) => (b.done / b.scheduled > a.done / a.scheduled ? b : a), last[0]);
    const sentence = last.length > 1 ? `أفضل أسبوع في هذه الفترة هو ${this.date(best.from, false)} — ${this.date(best.to, false)}.` : '';
    return `<section class="insight-card decision-weeks" data-decision-weeks aria-labelledby="decisionWeeksTitle">
      <h2 class="insight-card-title" id="decisionWeeksTitle">الملخص الأسبوعي</h2>
      <p class="insight-note">أسبوع كامل من السبت إلى الجمعة، من نفس أرقام الجدول. لا يُحفظ ملخّص منفصل، فيُعاد بناؤه من البيانات في كل مرة.</p>
      <ul class="pattern-list" data-decision-week-list>${rows}</ul>
      ${sentence ? `<p class="insight-note" data-decision-week-best>${sentence}</p>` : ''}
    </section>`;
  },
  // Stage 5: the same table, out of the app. The CSV and the image are built from
  // the table the screen shows, never from anything else, and carry only the
  // chosen range: no sync key, no device id, no address, no purged habit.
  statsCsv(cache) {
    const header = ['date', 'done', 'mini', 'scheduled', ...cache.m.map(h => h.name)];
    const lines = [header.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')];
    for (const d of Object.keys(cache.d).sort()) {
      const row = cache.d[d];
      let done = 0, mini = 0, sched = 0;
      const cells = [];
      for (let i = 0; i < row.length; i++) {
        const c = row[i];
        if (c === 'c') { done++; sched++; }
        else if (c === 'm') { mini++; sched++; }
        else if (c === 'p' || c === 'f' || c === 'n') sched++;
        cells.push(StatsDaily.NAMES[c] || '');
      }
      lines.push([`"${d}"`, done, mini, sched, ...cells].join(','));
    }
    // A BOM so Excel reads the Arabic names as UTF-8 instead of mojibake.
    return '\ufeff' + lines.join('\r\n') + '\r\n';
  },
  exportStatsCsv(cache) {
    const blob = new Blob([this.statsCsv(cache)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habits-stats-${cache.from}-${cache.to}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  // The shareable image is the year chart as pixels: the same points, the same
  // totals, nothing else. It leaves the app only when the reader shares it, and
  // the notice next to the button says so before it does.
  shareImage(cache) {
    try {
      const width = 1080, height = 620, pad = 56;
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      const days = Object.keys(cache.d).sort();
      const rows = days.map(d => {
        const row = cache.d[d];
        let done = 0, sched = 0;
        for (let i = 0; i < row.length; i++) {
          const c = row[i];
          if (c === 'c') { done++; sched++; }
          else if (c === 'm' || c === 'p' || c === 'f' || c === 'n') sched++;
        }
        return { d, done, sched };
      });
      const top = 176, chartH = 250, chartW = width - pad * 2;
      const x = i => pad + (rows.length > 1 ? (i / (rows.length - 1)) * chartW : chartW / 2);
      const y = v => top + chartH - Math.round(v * chartH);
      // baseline
      ctx.strokeStyle = '#dfe7e3'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(pad, top + chartH); ctx.lineTo(pad + chartW, top + chartH); ctx.stroke();
      // the days themselves, faint
      ctx.fillStyle = 'rgba(15,107,79,.45)';
      rows.forEach((r, i) => {
        if (!r.sched) return;
        ctx.beginPath(); ctx.arc(x(i), y(r.done / r.sched), 2, 0, Math.PI * 2); ctx.fill();
      });
      // the seven-day average, drawn at the size the reader sees
      ctx.strokeStyle = '#0f6b4f'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      let started = false;
      rows.forEach((r, i) => {
        if (i < 6) return;
        const w = rows.slice(i - 6, i + 1);
        if (!w.every(v => v.sched)) { started = false; return; }
        const done = w.reduce((a, v) => a + v.done, 0), sched = w.reduce((a, v) => a + v.sched, 0);
        if (!started) { ctx.beginPath(); ctx.moveTo(x(i), y(done / sched)); started = true; }
        else ctx.lineTo(x(i), y(done / sched));
      });
      if (started) ctx.stroke();
      // month labels, measured so they never collide
      ctx.font = '500 22px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#5b6b65';
      ctx.textAlign = 'center';
      let lastRight = -Infinity, seen = '', index = 0;
      rows.forEach((r, i) => {
        const m = r.d.slice(0, 7);
        if (m === seen) return;
        seen = m;
        let end = i;
        while (end + 1 < rows.length && rows[end + 1].d.slice(0, 7) === m) end++;
        if (index++ % 2) return;
        const label = MONTHS[Number(m.slice(5)) - 1];
        const cx = x((i + end) / 2);
        const w = ctx.measureText(label).width;
        if (cx - w / 2 < lastRight + 16) return;
        ctx.fillText(label, cx, top + chartH + 34);
        lastRight = cx + w / 2;
      });
      const counts = StatsDaily.counts(cache, cache.from, cache.to);
      const scheduled = counts.c + counts.m + counts.p + counts.f + counts.n;
      const pct = scheduled ? Math.round(counts.c / scheduled * 100) : null;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f3d2e';
      ctx.font = '700 40px system-ui, -apple-system, sans-serif';
      ctx.fillText('السنة بالنقاط', width - pad, 92);
      ctx.font = '400 26px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${counts.c} / ${scheduled}${pct === null ? '' : `  (${pct}%)`}`, width - pad, 516);
      ctx.fillStyle = '#5b6b65';
      ctx.fillText(`${cache.from} → ${cache.to}`, width - pad, 560);
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url; a.download = `habits-year-${cache.from}-${cache.to}.png`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      return true;
    } catch (err) {
      // A share that fails silently is worse than no button.
      UI.toast('تعذّر تجهيز الصورة. جرّب مرة أخرى، أو استخدم «صدّر CSV».', 'error');
      return false;
    }
  },
  // Stage 5: the stations of building a habit. They are signals, not a promise:
  // every one is labelled an estimate, and the 66-day station carries the caution
  // that the literature gives a range from 18 to 254 days, never one number.
  STATIONS: [7, 21, 30, 66, 90],
  streakOf(cache, habitId) {
    const days = Object.keys(cache.d).sort();
    let run = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      const state = StatsDaily.code(cache, days[i], habitId);
      if (state === 'complete' || state === 'mini') { run++; continue; }
      if (state === 'rest' || state === 'open') continue;
      break;
    }
    return run;
  },
  stationsCard(cache) {
    const rows = [];
    for (const h of State.habits) {
      if (!cache.h.includes(h.id)) continue;
      const streak = this.streakOf(cache, h.id);
      if (streak < 1) continue;
      const passed = this.STATIONS.filter(n => streak >= n);
      const next = this.STATIONS.find(n => streak < n) || null;
      rows.push({ id: h.id, name: h.name, streak, passed: passed.length ? passed[passed.length - 1] : 0, next });
    }
    rows.sort((a, b) => b.streak - a.streak);
    const list = rows.slice(0, 6).map(r => `<li><span>${escapeHtml(r.name)}</span><bdi>${this.ar(r.streak)}</bdi><small>${r.next ? `المحطة القادمة ${this.ar(r.next)} يومًا (تقدير)` : 'تجاوزت آخر محطة'}</small></li>`).join('');
    return `<section class="insight-card decision-stations" aria-labelledby="decisionStationsTitle">
      <h2 class="insight-card-title" id="decisionStationsTitle">محطات بناء العادة</h2>
      <p class="insight-note">محطات (٧، ٢١، ٣٠، ٦٦، ٩٠ يومًا) موسومة كتقديرات، لا وعدًا.</p>
      ${rows.length ? `<ul class="pattern-list" data-decision-station-list>${list}</ul>` : '<p class="insight-note">لا سلسلة حالية في هذه الفترة.</p>'}
      <p class="insight-note" data-decision-station-caution>الـ ٦٦ يومًا إشارة شائعة، والأدبيات تعطي مدى من ١٨ إلى ٢٥٤ يومًا حسب العادة والشخص. لا نعرض ٦٦ يومًا كزمن لتكوين العادة.</p>
    </section>`;
  },
  // Stage 5: the cumulative goal and its arrival estimate. The goal is the one
  // piece of real data stage 5 adds; the arrival date is derived from the rate of
  // the last thirty closed days and is always shown with what it rests on.
  goalCard(cache) {
    const counts = StatsDaily.counts(cache, cache.from, cache.to);
    const total = counts.c;
    const goal = State.goal;
    const rateWindow = 30;
    const recent = StatsDaily.counts(cache, StatsDecision.shift(cache.to, -(rateWindow - 1)), cache.to);
    const recentDays = Math.min(rateWindow, recent.days || rateWindow);
    const perDay = recentDays ? recent.c / recentDays : 0;
    if (!goal) {
      return `<section class="insight-card decision-goal" aria-labelledby="decisionGoalTitle">
        <h2 class="insight-card-title" id="decisionGoalTitle">الهدف التراكمي</h2>
        <p class="insight-note">هدف واحد على مجموع أيامك المكتملة في كل العادات. عندك الآن <bdi>${this.ar(total)}</bdi> يومًا مكتملًا.</p>
        <label for="decisionGoalTarget" class="insight-note">الهدف بالأيام</label>
        <input id="decisionGoalTarget" class="text-input" type="number" inputmode="numeric" min="1" max="100000" step="1" data-decision-goal-target/>
        <button type="button" class="chip" data-decision-goal-save>احفظ الهدف</button>
        <p class="insight-note" data-decision-goal-note hidden></p>
      </section>`;
    }
    const remaining = Math.max(0, goal.target - total);
    const reached = remaining === 0;
    const daysLeft = !reached && perDay > 0 ? Math.ceil(remaining / perDay) : null;
    const arrival = daysLeft !== null ? StatsDecision.shift(DateUtils.format(new Date()), daysLeft) : null;
    const line = reached
      ? `وصلت إلى الهدف: <bdi>${this.ar(total)}</bdi> من <bdi>${this.ar(goal.target)}</bdi> يومًا مكتملًا.`
      : daysLeft === null
        ? `باقي <bdi>${this.ar(remaining)}</bdi> يومًا مكتملًا من <bdi>${this.ar(goal.target)}</bdi>. لا معدّل في آخر ثلاثين يومًا، فلا تاريخ وصول.`
        : `باقي <bdi>${this.ar(remaining)}</bdi> يومًا مكتملًا من <bdi>${this.ar(goal.target)}</bdi>. بمعدّل آخر ثلاثين يومًا (<bdi>${this.ar(Math.round(perDay * 10) / 10)}</bdi> يومًا مكتملًا في اليوم) يصل تقديريًا في ${this.date(arrival, false)}.`;
    return `<section class="insight-card decision-goal" aria-labelledby="decisionGoalTitle">
      <h2 class="insight-card-title" id="decisionGoalTitle">الهدف التراكمي</h2>
      <p class="decision-goal-line" data-decision-goal-line>${line}</p>
      <p class="insight-note">${reached ? '' : 'التاريخ تقدير من معدّلك الفعلي، وليس وعدًا: يتغيّر بتغيّر الأيام.'}</p>
      <div class="decision-toggle" role="group" aria-label="الهدف">
        <label for="decisionGoalTarget" class="insight-note">تغيير الهدف</label>
        <input id="decisionGoalTarget" class="text-input" type="number" inputmode="numeric" min="1" max="100000" step="1" value="${this.ar(goal.target)}" data-decision-goal-target/>
        <button type="button" class="chip" data-decision-goal-save>احفظ</button>
        <button type="button" class="chip" data-decision-goal-clear>امسح الهدف</button>
      </div>
      <p class="insight-note" data-decision-goal-note hidden></p>
    </section>`;
  },
  // Stage 5: when the work actually happened. Only a stamp recorded on the day
  // itself is a sample: a completion backfilled later carries today's clock on an
  // older day and is excluded, so the figure can never be built from memory. The
  // coverage line is always printed, and below 14 stamped days or half the logged
  // days there is no figure at all.
  timeSamples(cache) {
    const bands = [[0, 4], [4, 8], [8, 12], [12, 16], [16, 20], [20, 24]];
    const counts = bands.map(() => 0);
    let stamped = 0, eligible = 0, archived = 0;
    const take = (habit, dayOk) => {
      // recordAt is the app's own source stamp for a completion; times is the older
      // same-day path. Read both, preferring recordAt, so the card cannot show an
      // empty coverage on a profile that only carries the source stamp.
      const stamps = {};
      for (const field of ['times', 'recordAt']) {
        const map = habit && habit[field];
        if (!map || typeof map !== 'object') continue;
        for (const [d, t] of Object.entries(map)) if (!(d in stamps) || field === 'recordAt') stamps[d] = t;
      }
      for (const [d, t] of Object.entries(stamps)) {
        if (!dayOk(d)) continue;
        eligible++;
        const when = Number(t);
        if (!Number.isFinite(when) || when <= 0) continue;
        const at = new Date(when);
        if (DateUtils.format(at) !== d) continue;
        stamped++;
        const hour = at.getHours();
        const at2 = bands.findIndex(([a, b]) => hour >= a && hour < b);
        if (at2 >= 0) counts[at2]++;
      }
    };
    const logged = (id, d) => {
      const state = StatsDaily.code(cache, d, id);
      return state === 'complete' || state === 'mini' || state === 'partial';
    };
    for (const h of State.habits) take(h, d => logged(h.id, d));
    for (const e of State.archive) {
      if (!e || !e.habit || !e.habit.times) continue;
      const codes = e.days || {};
      take(e.habit, d => codes[d] === 'c' || codes[d] === 'm' || codes[d] === 'p');
      archived++;
    }
    return { counts, bands, stamped, eligible, archived, coverage: eligible ? Math.round(stamped / eligible * 100) : 0 };
  },
  timeCard(cache) {
    const t = this.timeSamples(cache);
    const enough = t.stamped >= 14 && t.coverage >= 50;
    const top = t.counts.reduce((best, n, i) => (n > t.counts[best] ? i : best), 0);
    const band = i => `${this.ar(t.bands[i][0])}–${this.ar(t.bands[i][1])}`;
    const bars = t.counts.map((n, i) => `<li><span>${band(i)}</span><bdi>${this.ar(n)}</bdi><i class="decision-time-bar" style="--share:${t.stamped ? Math.round(n / t.stamped * 100) : 0}%"></i></li>`).join('');
    const coverage = `<p class="insight-note" data-decision-time-coverage>التغطية: <bdi>${this.ar(t.stamped)}</bdi> من <bdi>${this.ar(t.eligible)}</bdi> يومًا مسجّلًا (<bdi>${this.ar(t.coverage)}٪</bdi>)${t.archived ? `، مع ${this.ar(t.archived)} عادة في الأرشيف` : ''}.</p>`;
    if (!enough) {
      return `<section class="insight-card decision-time" aria-labelledby="decisionTimeTitle">
        <h2 class="insight-card-title" id="decisionTimeTitle">وقت اليوم</h2>
        <p class="insight-note" data-decision-time-gate>لا يكفي بعد لعرض وقت اليوم: يحتاج ١٤ يومًا بوقت مسجّل في يومه، وتغطية ٥٠% على الأقل.</p>
        ${coverage}
      </section>`;
    }
    return `<section class="insight-card decision-time" aria-labelledby="decisionTimeTitle">
      <h2 class="insight-card-title" id="decisionTimeTitle">وقت اليوم</h2>
      <p class="insight-note">متى تُسجّل عادتك عادةً. الوقت يُحسب من تسجيل اليوم نفسه فقط، والتسجيل المتأخر لا يُحتسب وقتًا.</p>
      <ul class="decision-time-list" data-decision-time-list>${bars}</ul>
      <p class="decision-time-top" data-decision-time-top>أكثر فترة تسجيلًا عندك ${band(top)} (<bdi>${this.ar(t.counts[top])}</bdi> من <bdi>${this.ar(t.stamped)}</bdi>).</p>
      ${coverage}
    </section>`;
  },
  // Stage 5: two complete periods side by side. Only periods the table holds
  // whole are offered, so a partial month at either edge can never be compared
  // with a full one, and the comparison is computed when the reader picks it,
  // never on every render.
  completePeriods(cache, mode) {
    const out = [];
    if (!cache || !cache.d) return out;
    const days = Object.keys(cache.d).sort();
    const from = cache.from, to = cache.to;
    const seen = new Set();
    for (const d of days) {
      const key = mode === 'year' ? d.slice(0, 4) : d.slice(0, 7);
      if (seen.has(key)) continue;
      seen.add(key);
      const first = mode === 'year' ? `${key}-01-01` : `${key}-01`;
      const [y, m] = mode === 'year' ? [Number(key), 1] : [Number(key.slice(0, 4)), Number(key.slice(5))];
      const lastDate = new Date(Date.UTC(y, mode === 'year' ? 11 : m - 1, mode === 'year' ? 31 : new Date(Date.UTC(y, m, 0)).getUTCDate()));
      const last = lastDate.toISOString().slice(0, 10);
      if (first >= from && last <= to) {
        out.push({ key, from: first, to: last, label: mode === 'year' ? this.ar(key) : `${MONTHS[m - 1]} ${this.ar(y)}` });
      }
    }
    return out;
  },
  compareCard(cache, sel) {
    const mode = sel && sel.mode === 'year' ? 'year' : 'month';
    const periods = this.completePeriods(cache, mode);
    const chosen = sel && sel[mode] ? sel[mode] : null;
    const a = chosen && chosen.a, b = chosen && chosen.b;
    const options = periods.map(p => `<option value="${p.key}">${p.label}</option>`).join('');
    const pick = (which, value) => `<select class="text-input" data-decision-compare-${which}>${periods.map(p => `<option value="${p.key}"${p.key === value ? ' selected' : ''}>${p.label}</option>`).join('')}</select>`;
    const body = periods.length < 2
      ? `<p class="insight-note" data-decision-compare-note>لا توجد فترتان كاملتان بعد. تحتاج شهرين كاملين على الأقل${mode === 'year' ? '، أو سنتين' : ''}، والأشهر الناقصة في الطرفين لا تدخل المقارنة.</p>`
      : `${pick('a', a || periods[periods.length - 2].key)}${pick('b', b || periods[periods.length - 1].key)}<div data-decision-compare-result>${this.compareText(cache, mode, periods, a || periods[periods.length - 2].key, b || periods[periods.length - 1].key)}</div>`;
    return `<section class="insight-card decision-compare" aria-labelledby="decisionCompareTitle">
      <h2 class="insight-card-title" id="decisionCompareTitle">فترة مقابل فترة</h2>
      <div class="decision-toggle" role="group" aria-label="نوع المقارنة">
        <button type="button" data-decision-compare-mode="month" aria-pressed="${mode === 'month'}">شهر بشهر</button>
        <button type="button" data-decision-compare-mode="year" aria-pressed="${mode === 'year'}">سنة بسنة</button>
      </div>
      ${body}
    </section>`;
  },
  compareText(cache, mode, periods, aKey, bKey) {
    const a = periods.find(p => p.key === aKey), b = periods.find(p => p.key === bKey);
    if (!a || !b || a.key === b.key) return '<p class="insight-note">اختر فترتين مختلفتين.</p>';
    const side = p => {
      const c = StatsDaily.counts(cache, p.from, p.to);
      const scheduled = c.c + c.m + c.p + c.f + c.n;
      return { label: p.label, done: c.c, scheduled, pct: scheduled ? Math.round(c.c / scheduled * 100) : null };
    };
    const x = side(a), y = side(b);
    if (x.pct === null || y.pct === null) return '<p class="insight-note">إحدى الفترتين بلا أيام مجدولة.</p>';
    const delta = y.pct - x.pct;
    const word = delta === 0 ? 'بلا تغيير' : delta > 0 ? `أعلى بـ ${this.ar(delta)} نقطة` : `أقل بـ ${this.ar(Math.abs(delta))} نقطة`;
    return `<p class="decision-compare-line" data-decision-compare-line>${y.label}: <bdi>${this.ar(y.done)}</bdi> من <bdi>${this.ar(y.scheduled)}</bdi> (<bdi>${this.ar(y.pct)}٪</bdi>)، مقابل ${x.label}: <bdi>${this.ar(x.done)}</bdi> من <bdi>${this.ar(x.scheduled)}</bdi> (<bdi>${this.ar(x.pct)}٪</bdi>). ${y.label} ${word}.</p>`;
  },
  insightLine(o) {return o.sentence?`<p class="decision-insight" data-decision-sentence>${this.ar(o.sentence)}</p>`:'';},
  customBar() {
    const on=!!this.custom;
    const from=on?this.custom.from:'', to=on?this.custom.to:'';
    return `<div class="decision-custom" ${on?'':'hidden'}><label>من <input type="date" id="decisionFrom" value="${escapeAttr(from)}"></label><label>إلى <input type="date" id="decisionTo" value="${escapeAttr(to)}"></label><button type="button" class="chip" data-decision-apply>تطبيق</button><span class="decision-custom-note" data-decision-custom-note></span></div>`;
  },

  // ---- Stage 2: a card for every habit -----------------------------------
  // The card summarises the chosen range and, once opened, the last twelve
  // months. Nothing here writes: every figure is read from a built model.
  nextMonth(m) {const y=Number(m.slice(0,4)),n=Number(m.slice(5));return n===12?`${y+1}-01`:`${y}-${String(n+1).padStart(2,'0')}`;},
  monthLabel(m) {return `${MONTHS[Number(m.slice(5))-1]} ${this.ar(m.slice(0,4))}`;},
  lastLogDay(h) {
    let last='';
    for (const k of ['completions','minis','recordAt','checks','logs','journals','relapses']) {
      const map=h[k];
      if (!map || typeof map!=='object') continue;
      for (const d of Object.keys(map)) if (d>last && ItemHistory.validDay(d)) last=d;
    }
    return last;
  },
  cardData(model) {
    // One pass per built model: sorting, opening a card and paging months all
    // reuse it instead of walking every habit again.
    if (model.cards) return model.cards;
    const cards=[...model.byHabit.values()].map(h=>{
      const src=State.habits.find(x=>x.id===h.id);
      return {id:h.id,name:h.name,type:h.type,hasItems:h.itemMap.size>0,
        fig:StatsDecision.habitFigures(model,h),
        strength:src?(()=>{const s=Habits.calculateStrength(src);return Number.isFinite(s)?s:null;})():null,
        streak:src?Habits.calculateStreak(src):null,
        lastLog:src?this.lastLogDay(src):''};
    });
    model.cards=cards;
    return cards;
  },
  habitCards(model) {
    const cards=this.cardData(model);
    if (!cards.length) return '';
    const mode=this.cardSort||'adherence', sorted=StatsDecision.orderCards(cards,mode);
    const today=DateUtils.format(new Date());
    return `<section class="insight-card decision-habits" aria-labelledby="decisionHabitsTitle">
      <h2 class="insight-card-title" id="decisionHabitsTitle">كل عادة</h2>
      <p class="insight-note">القوة والسلسلة والالتزام على الفترة المختارة، وخريطة آخر ١٢ شهرًا داخل البطاقة.</p>
      <div class="decision-habit-sort" role="group" aria-label="ترتيب العادات">${[['adherence','الالتزام'],['strength','القوة'],['struggle','التعثر']].map(([k,l])=>`<button type="button" data-habit-sort="${k}" aria-pressed="${mode===k}">${l}</button>`).join('')}</div>
      ${sorted.map(c=>this.statHabit(c,today)).join('')}
    </section>`;
  },
  statHabit(c,today) {
    const f=c.fig, open=this.openCards&&this.openCards.has(c.id);
    const silent=c.lastLog?Math.round((DateUtils.parse(today)-DateUtils.parse(c.lastLog))/86400000):null;
    const neglected=silent!==null && silent>=14;
    const streak=c.streak||{current:0,best:0};
    // A ratio may only stand next to the days it leaves out. A day with recorded
    // data the model cannot classify is never silent: it is counted and named
    // beside the percentage, and when nothing is proven there is no percentage
    // at all, the same rule the panel badge follows.
    const exDays=f.unknown===1?'يوم واحد خارج الحساب':f.unknown===2?'يومان خارج الحساب':f.unknown<=10?'أيام خارج الحساب':'يومًا خارج الحساب';
    const exNum=f.unknown<=2?'':`<bdi>${this.ar(f.unknown)}</bdi> `;
    const excluded=f.unknown?` <small class="stat-habit-excluded" data-habit-excluded>غير مثبت: ${exNum}${exDays}</small>`:'';
    return `<details class="stat-habit" data-habit-card="${escapeAttr(c.id)}" data-habit-id="${escapeAttr(c.id)}"${open?' open':''}>
      <summary class="stat-habit-summary">
        <span class="stat-habit-head"><span class="stat-habit-name">${escapeHtml(c.name)}</span><span class="stat-habit-type">${StatsDecision.typeLabel(c.type,c.hasItems)}</span>${neglected?`<span class="stat-habit-badge" data-habit-neglected>مهملة منذ ${this.ar(silent)} يومًا</span>`:''}</span>
        <span class="stat-habit-row">
          <span>القوة <bdi>${(c.strength===null||!Number.isFinite(c.strength))?'—':this.ar(c.strength)+'%'}</bdi></span>
          <span>السلسلة <bdi>${this.ar(streak.current)}</bdi> · الأطول <bdi>${this.ar(streak.best)}</bdi></span>
          <span>الالتزام ${this.pctText(f.pct)}${f.scheduled?` <small>من ${this.scheduledText(f.scheduled)}</small>`:''}${excluded}</span>
        </span>
      </summary>
      ${open?this.statHabitBody(c):''}
    </details>`;
  },
  statHabitBody(c) {
    const f=c.fig, year=this.habitYear?this.habitYear(c.id):null;
    return `<div class="stat-habit-body">
      ${year?this.habitHeat(c,year):''}
      <ul class="stat-habit-metrics">
        <li><span>متوسط الأيام بين التسجيلات</span><bdi>${f.interval===null?'لا يكفي':this.ar(f.interval)}</bdi></li>
        <li><span>أطول انقطاع</span><bdi>${f.gap===2?'يومان':`${this.ar(f.gap)} ${f.gap===1?'يوم':f.gap<=10?'أيام':'يومًا'}`}</bdi></li>
        <li><span>تسجيل متأخر بعد ٧٢ ساعة</span><bdi>${f.lateShare===null?'لا تسجيلات':this.ar(f.lateShare)+'%'}</bdi></li>
      </ul>
      ${this.statHabitType(f)}
      ${this.statHabitGoal(f)}
    </div>`;
  },
  statHabitType(f) {
    const t=f.type;
    if (!t) return '';
    if (t.kind==='quant') {
      if (!t.days) return '<p class="insight-note stat-habit-figures">لا قراءات كمية مسجّلة في الفترة.</p>';
      const met=t.goalDays?`<bdi>${this.ar(t.met)}</bdi> من <bdi>${this.ar(t.goalDays)}</bdi>`:'الهدف غير مثبت';
      return `<ul class="stat-habit-figures"><li><span>المجموع</span><bdi>${this.ar(t.sum)}</bdi></li><li><span>المتوسط</span><bdi>${this.ar(t.avg)}</bdi></li><li><span>أعلى قيمة</span><bdi>${this.ar(t.max)}</bdi></li><li><span>أدنى قيمة</span><bdi>${this.ar(t.min)}</bdi></li><li><span>${t.atMost?'أيام تحت الحد':'أيام فوق الهدف'}</span>${met}</li></ul>`;
    }
    if (t.kind==='negative') {
      // A day with no record is neither clean nor a slip, so the rate counts only
      // the days that carry a record and says how many were left out.
      const note=t.unrecorded?`<p class="insight-note" data-habit-unrecorded>أيام بلا تسجيل: <bdi>${this.ar(t.unrecorded)}</bdi> خارج المعدل. نظيف يعني بلا انزلاق مسجّل.</p>`:'<p class="insight-note">نظيف يعني بلا انزلاق مسجّل، والمعدل من أيام فيها تسجيل فقط.</p>';
      return `<ul class="stat-habit-figures"><li><span>أيام نظيفة</span><bdi>${this.ar(t.clean)}</bdi></li><li><span>معدل النظافة</span>${this.pctText(t.rate)}</li><li><span>أيام الانزلاق</span><bdi>${this.ar(t.slips)}</bdi></li><li><span>آخر انزلاق</span>${t.lastSlip?this.arDate(t.lastSlip):'لا شيء'}</li></ul>${note}`;
    }
    if (t.kind==='items') {
      if (!t.items.length) return '';
      // Item names are the user's own text; the figures beside them are ours.
      const rows=t.items.map(i=>`<li><bdi data-user-text>${escapeHtml(i.name)}</bdi><bdi>${i.pct===null?'لا أيام مؤهلة':this.ar(i.pct)+'%'}</bdi><small>${this.ar(i.n)} من ${this.ar(t.eligible)}</small></li>`).join('');
      return `<div class="stat-habit-items"><h4>نسبة كل بند</h4><p class="insight-note">المقام أيام فيها تفاصيل محفوظة فقط${t.unavailable?`، و${this.ar(t.unavailable)} يومًا ناقصة التفاصيل خارج المقام`:''}.</p><ul>${rows}</ul></div>`;
    }
    return `<p class="insight-note stat-habit-figures">نافذة زمنية: تسجيلات بتاريخها فقط، بلا نسبة (${this.ar(t.records)} تسجيلًا في الفترة).</p>`;
  },
  statHabitGoal(f) {
    const g=f.goal;
    if (!g) return '';
    const closed=g.closed?`أسابيع مغلقة بلغت هدفها: <bdi>${this.ar(g.met)}</bdi> من <bdi>${this.ar(g.closed)}</bdi>.`:'';
    const open=g.open;
    if (!open) return `<p class="insight-note stat-habit-goal">${closed}</p>`;
    if (!Number.isInteger(open.target)) return `<p class="insight-note stat-habit-goal">هدف الأسبوع الحالي غير مثبت. ${closed}</p>`;
    // A missing figure is never printed as a placeholder: the line shows what it
    // has and stays silent about what the model could not prove.
    if (!Number.isInteger(open.logged)) return `<p class="stat-habit-goal" data-habit-goal>الهدف الأسبوعي <bdi>${this.ar(open.target)}</bdi> أيام في الأسبوع. ${closed}</p>`;
    const pace=open.onTrack===null?'':open.onTrack?'<span class="stat-habit-ontrack is-on">في المسار</span>':'<span class="stat-habit-ontrack is-off">متأخر عن المسار</span>';
    const weekLeft=Math.max(0,7-open.elapsed), leftText=weekLeft===2?'<bdi>يومان</bdi>':`<bdi>${this.ar(weekLeft)}</bdi> ${this.dayWord(weekLeft)}`;
    return `<p class="stat-habit-goal" data-habit-goal>الهدف الأسبوعي <bdi>${this.ar(open.logged)}</bdi> من <bdi>${this.ar(open.target)}</bdi> · متبقٍ <bdi>${this.ar(open.left)}</bdi> و${leftText} ${pace}</p><p class="insight-note">${closed}</p>`;
  },
  habitHeat(c,year) {
    const h=year.byHabit.get(c.id);
    if (!h) return '';
    const today=year.today, born=h.born;
    const months=[];
    for (let m=born.slice(0,7);m<=today.slice(0,7);m=this.nextMonth(m)) months.push(m);
    const maxOff=Math.max(0,months.length-12);
    const off=Math.max(0,Math.min(this.habitMonths?.get(c.id)||0,maxOff));
    const endIdx=months.length-1-off, startIdx=Math.max(0,endIdx-11);
    const labels={complete:'كامل',mini:'مصغّر',partial:'جزئي',fail:'لم يكتمل',none:'بلا تسجيل',rest:'راحة',unknown:'غير مثبت',open:'غير مثبت',preborn:'قبل البدء'};
    const rows=months.slice(startIdx,endIdx+1).map(m=>{
      const y=Number(m.slice(0,4)),mo=Number(m.slice(5));
      const daysInMonth=new Date(y,mo,0).getDate();
      const lead=(new Date(y,mo-1,1).getDay()+1)%7;
      const cells=[];
      for (let i=0;i<lead;i++) cells.push('<span class="decision-cell is-blank" aria-hidden="true"></span>');
      for (let d=1;d<=daysInMonth;d++) {
        const day=`${m}-${String(d).padStart(2,'0')}`;
        if (day>today) {cells.push('<span class="decision-cell is-blank" aria-hidden="true"></span>');continue;}
        const st=h.states.get(day)||'preborn';
        const cls=st==='open'||st==='preborn'?'unknown':st;
        // «ورق»: بلا علامات داخل المربّعات، كما في خريطة الأيام؛ الحالة في aria-label.
        const glyph='';
        cells.push(`<span class="decision-cell decision-cell-${cls}" role="img" aria-label="${this.ar(day)}: ${labels[st]}"><i aria-hidden="true">${glyph}</i></span>`);
      }
      return `<div class="stat-habit-month"><span class="stat-habit-month-label">${this.monthLabel(m)}</span><div class="stat-habit-month-grid">${cells.join('')}</div></div>`;
    }).join('');
    const windowLabel=`${this.monthLabel(months[startIdx])} – ${this.monthLabel(months[endIdx])}`;
    return `<div class="stat-habit-heat">
      <div class="stat-habit-heat-head"><span class="decision-sub">آخر ١٢ شهرًا</span><span class="stat-habit-window" data-habit-window>${windowLabel}</span>
        <span class="stat-habit-pager"><button type="button" data-habit-pager="prev" data-habit-month="-1" data-habit-id="${escapeAttr(c.id)}" aria-label="شهر أقدم"${off>=maxOff?' disabled':''}>‹</button><button type="button" data-habit-pager="next" data-habit-month="1" data-habit-id="${escapeAttr(c.id)}" aria-label="شهر أحدث"${off<=0?' disabled':''}>›</button></span>
      </div>
      ${rows}
      <p class="insight-note">النافذة ١٢ شهرًا كحد أقصى، وتنتقل رجعيًا حتى شهر إنشاء العادة.</p>
    </div>`;
  },

  // ---- Phase 3: patterns and relationships --------------------------------
  // Every block either shows a figure it can defend or says what fell short.
  // Nothing here invents a number, and no block claims a cause.
  dayCount(n) {return n===1?'يوم واحد':n===2?'يومان':n<=10?`${this.ar(n)} أيام`:`${this.ar(n)} يومًا`;},
  breakCount(n) {return n===1?'انقطاع واحد':n===2?'انقطاعان':n<=10?`${this.ar(n)} انقطاعات`:`${this.ar(n)} انقطاعًا`;},
  slipCount(n) {return n===1?'زلّة واحدة':n===2?'زلّتان':n<=10?`${this.ar(n)} زلّات`:`${this.ar(n)} زلّة`;},
  periodCount(n) {return n===1?'فترة واحدة':n===2?'فترتان':n<=10?`${this.ar(n)} فترات`:`${this.ar(n)} فترة`;},
  decimal(n) {return this.ar(String(Math.round(n*10)/10).replace('.','٫'));},
  patternsCard(model) {
    const p=StatsPatterns.all(model);
    return `<section class="insight-card decision-patterns" aria-labelledby="decisionPatternsTitle" data-patterns>
      <h2 class="insight-card-title" id="decisionPatternsTitle">الأنماط والعلاقات</h2>
      <p class="insight-note decision-insufficient-note" data-insufficient-note>البطاقات التي تحمل «—» تحتاج أيامًا أكثر لتُحسب؛ التفصيل أسفل كل بطاقة.</p>
      <p class="insight-note">كل ما هنا يصف ما تزامن في بياناتك، ولا يقول إن شيئًا سبب شيئًا آخر.</p>
      ${this.patternMood(p.mood)}
      ${this.patternPairs(p.pairs)}
      ${this.patternBreaks(p.breaks)}
      ${this.patternSlips(p.slips)}
      ${this.patternPauses(p.pauses)}
    </section>`;
  },
  patternBlock(key,title,body) {
    return `<div class="pattern-block" data-pattern-block="${key}"><h3 class="pattern-title">${title}</h3>${body}</div>`;
  },
  shortfall(text) {return `<p class="pattern-insufficient" data-pattern-insufficient>${text}</p>`;},
  patternMood(m) {
    if (!m.enough) return this.patternBlock('mood','المزاج والإنجاز',this.shortfall(`أيام المزاج المسجّلة ${this.dayCount(m.days)} فقط، وتحتاج ${this.dayCount(m.need)}.`));
    // Every bucket is named, including one with no recorded days: a missing row
    // reads as if the bucket did not exist, and a percentage there would be a
    // number with no days behind it.
    const row=(label,lvl,b)=>b.days===0
      ? `<li data-mood-empty="true"><span><span class="mood-tally-face">${moodFaceSvg(lvl)}</span>${label}</span><small>لا أيام مسجّلة بهذا المزاج</small></li>`
      : `<li><span><span class="mood-tally-face">${moodFaceSvg(lvl)}</span>${label}</span><bdi>${this.dayCount(b.days)}</bdi> ${b.pct===null?`<small>لا أيام مجدولة</small>`:`<small>الالتزام <bdi>${this.ar(b.pct)}٪</bdi> · ${this.ar(b.done)} من ${this.ar(b.scheduled)}</small>`}</li>`;
    return this.patternBlock('mood','المزاج والإنجاز',`<ul class="pattern-list">
      ${row('أيام صعبة (١–٢)',1,m.buckets.hard)}
      ${row('أيام عادية (٣)',3,m.buckets.normal)}
      ${row('أيام جيدة (٤–٥)',5,m.buckets.good)}
    </ul><p class="insight-note">وصفي لا سببي: يصف ما تزامن مع المزاج، ولا يقول إن المزاج سببه.</p>`);
  },
  patternPairs(p) {
    if (!p.enough) return this.patternBlock('pairs','تزامن العادات',this.shortfall(`لا زوج عادات بلغ ${this.dayCount(p.min)} مشتركة.`));
    const rows=p.pairs.map(x=>`<li><span>${escapeHtml(x.aName)} و${escapeHtml(x.bName)}</span><bdi>${this.ar(x.both)} من ${this.ar(x.eligible)}</bdi> <small>كلتاهما <bdi>${this.ar(x.both)}</bdi> · واحدة <bdi>${this.ar(x.one)}</bdi> · لا شيء <bdi>${this.ar(x.none)}</bdi></small></li>`).join('');
    const cap=p.total>p.pairs.length?` نعرض ${this.ar(p.pairs.length)} من ${this.ar(p.total)} زوجًا.`:'';
    return this.patternBlock('pairs','تزامن العادات',`<ul class="pattern-list">${rows}</ul>
      <p class="insight-note">عدد أيام مشتركة، لا معامل ارتباط. الحد الأدنى ${this.dayCount(p.min)} مشتركة، والترتيب بالأيام المشتركة.${cap}</p>`);
  },
  patternBreaks(b) {
    if (!b.enough) return this.patternBlock('breaks','العودة بعد الانقطاع',this.shortfall(`انتهى ${this.breakCount(b.ended)} فقط، وتحتاج ${this.breakCount(b.need)}.`));
    const avg=b.avg===null?'لا عودة مسجّلة':b.avg===1?'يوم واحد':`${this.decimal(b.avg)} يومًا`;
    const openNote=b.atRange?` و${this.breakCount(b.atRange)} انتهى عند نهاية الفترة بلا عودة: محسوب في الأساس وغير محسوب في المتوسط.`:'';
    return this.patternBlock('breaks','العودة بعد الانقطاع',`<ul class="pattern-list">
      <li><span>انقطاعات انتهت</span><bdi>${this.ar(b.ended)}</bdi> <small>رجعت في <bdi>${this.ar(b.within2)}</bdi> منها خلال يومين</small></li>
      <li><span>متوسط زمن العودة</span><bdi>${avg}</bdi> <small>على ${this.breakCount(b.returned)} رجعت، والانقطاع الذي لم يعد لا يدخل المتوسط</small></li>
    </ul><p class="insight-note">الانقطاع: ${this.dayCount(3)} مجدولة متتالية بلا إنجاز.${openNote}</p>`);
  },
  patternSlips(s) {
    if (!s.enough) return this.patternBlock('slips','أسباب الانزلاق',this.shortfall(`الانزلاقات التي لها سبب مسجّل ${this.slipCount(s.reasoned)} فقط، وتحتاج ${this.slipCount(s.need)}.`));
    const rows=s.byReason.map(r=>`<li><span>${escapeHtml(r.reason)}</span><bdi>${this.ar(r.dates.length)}</bdi> <small>${r.dates.map(d=>this.arDate(d)).join('، ')}</small></li>`).join('');
    const share=s.share?`<p class="insight-note" data-pattern-slip-share>السبب مسجّل في <bdi>${this.ar(s.share.reasoned)}</bdi> من ${this.slipCount(s.share.total)}.${s.share.total>s.share.reasoned?` و<bdi>${this.ar(s.share.total-s.share.reasoned)}</bdi> بلا سبب مسجّل.`:''}</p>`:'';
    return this.patternBlock('slips','أسباب الانزلاق',`<ul class="pattern-list">${rows}</ul>${share}`);
  },
  // ---- Phase 4: fields and balance ---------------------------------------
  // Domains, estimated time and recorded skip reasons. The balance is stated as
  // it is computed: the current domain of each habit. The archive adds its days
  // to the same counts, so archiving a habit moves no figure.
  minuteText(n) {
    if (n < 60) return `${this.ar(n)} دقيقة`;
    const h = Math.floor(n / 60), m = n % 60;
    return m ? `<bdi>${this.ar(h)}</bdi> ساعة و<bdi>${this.ar(m)}</bdi> دقيقة` : `<bdi>${this.ar(h)}</bdi> ساعة`;
  },
  domainCount(n) {
    if (n === 1) return 'مجال واحد';
    if (n === 2) return 'مجالان';
    if (n >= 3 && n <= 10) return `<bdi>${this.ar(n)}</bdi> مجالات`;
    return `<bdi>${this.ar(n)}</bdi> مجالًا`;
  },
  skipCountText(n) {
    if (n === 1) return 'تخطٍّ واحد';
    if (n === 2) return 'تخطيان';
    if (n >= 3 && n <= 10) return `<bdi>${this.ar(n)}</bdi> تخطيات`;
    return `<bdi>${this.ar(n)}</bdi> تخطيًا`;
  },
  fieldsCard(model) {
    const f = StatsFields.all(model, State.domains);
    return `<section class="insight-card decision-fields" aria-labelledby="decisionFieldsTitle" data-fields>
      <h2 class="insight-card-title" id="decisionFieldsTitle">المجالات والوقت</h2>
      <p class="insight-note">المجال يجمع العادات، والوقت محسوب من المدة التي قدّرتها لكل عادة. التوازن بحسب مجال كل عادة الآن.</p>
      ${this.fieldsBalance(f.balance)}
      ${this.fieldsArchive()}
      ${this.fieldsTime(f.time)}
      ${this.fieldsSkips(f.skips)}
    </section>`;
  },
  fieldsBalance(b) {
    if (!b.total.judged) return `<div class="pattern-block" data-field-block="balance"><h3 class="pattern-title">توازن المجالات</h3><p class="pattern-insufficient" data-field-insufficient>لا أيام لها نتيجة مسجّلة في هذه الفترة بعد.</p></div>`;
    const rows = b.rows.map(g => {
      const pct = g.dateCount < b.min || g.pct === null ? `<small>أقل من ${this.ar(b.min)} أيام محسومة: لا نسبة بعد</small>` : `<small>الالتزام <bdi>${this.ar(g.pct)}٪</bdi> · ${this.ar(g.done)} من ${this.ar(g.judged)}</small>`;
      const marks = `${g.habits ? `${this.habitCountText(g.habits)} حالية` : ''}${g.habits && g.archived ? ' · ' : ''}${g.archived ? `${this.ar(g.archived)} مؤرشفة` : ''}`;
      return `<li data-domain-row="${escapeAttr(g.id)}"><span>${escapeHtml(g.label)}${g.unclassified ? ' <small class="decision-na">غير مصنّف</small>' : ''}</span><bdi>${this.ar(g.judged)}</bdi> ${pct}${marks ? `<small>${marks}</small>` : ''}</li>`;
    }).join('');
    const rank = b.ranked
      ? (b.tied
        ? `<p class="insight-note" data-field-rank>لا فرق بين المجالات المؤهلة: كلها <bdi>${this.ar(b.best.pct)}٪</bdi>.</p>`
        : `<p class="insight-note" data-field-rank>الأقوى: ${b.best.labels.map(escapeHtml).join('، ')} <bdi>${this.ar(b.best.pct)}٪</bdi> · الأضعف: ${b.worst.labels.map(escapeHtml).join('، ')} <bdi>${this.ar(b.worst.pct)}٪</bdi>.</p>`)
      : `<p class="insight-note" data-field-rank>لا ترتيب بعد: يحتاج مجالين مؤهلين، كل واحد بـ${this.ar(b.min)} أيام محسومة على الأقل.</p>`;
    return `<div class="pattern-block" data-field-block="balance"><h3 class="pattern-title">توازن المجالات</h3>
      <ul class="pattern-list">${rows}</ul>
      ${rank}
      <p class="insight-note" data-field-total>الإجمالي: <bdi>${this.ar(b.total.done)}</bdi> من <bdi>${this.ar(b.total.judged)}</bdi> يومًا محسومًا${b.pct === null ? '' : ` · <bdi>${this.ar(b.pct)}٪</bdi>`} · ${this.domainCount(b.rows.length)}${b.total.archived ? `، منها ${this.ar(b.total.archived)} عادة مؤرشفة في هذه الفترة` : ''}.</p>
      <p class="insight-note">اليوم المحسوم: يوم كان فيه عادة مجدولة في هذا المجال وله نتيجة مسجّلة (كامل أو فائت). بلا تسجيل، وغير المثبت، والراحة والإيقاف والتجميد والإجازة، والأيام المصغّرة والجزئية: خارج المقام. والتوازن بحسب مجال كل عادة الآن.</p>
    </div>`;
  },
  // Archived habits stay recoverable: the record is kept whole, so a restore
  // after any reload returns every field.
  fieldsArchive() {
    if (!State.archive.length) return '';
    const rows=State.archive.slice().reverse().map(e=>{
      const days=Object.keys(e.days||{}).length;
      return `<li data-archived="${escapeAttr(e.id)}"><span>${escapeHtml(e.name)}</span><button type="button" class="chip" data-unarchive="${escapeAttr(e.id)}">استرجاع</button><small>${days?`${this.ar(days)} يومًا محسوبًا في الفترة المختارة`:''}</small></li>`;
    }).join('');
    return `<div class="pattern-block" data-field-block="archive"><h3 class="pattern-title">عادات مؤرشفة</h3>
      <ul class="pattern-list">${rows}</ul>
      <p class="insight-note">الأرشفة لا تغيّر أي رقم سابق، والاسترجاع يرجع العادة بكل سجلها.</p>
    </div>`;
  },
  fieldsTime(t) {
    if (!t.rated) return `<div class="pattern-block" data-field-block="time"><h3 class="pattern-title">الوقت المستثمر</h3><p class="pattern-insufficient" data-field-insufficient>لا عادة لها مدة مقدرة. اكتب المدة في محرر العادة ليُحسب الوقت.</p></div>`;
    if (!t.enough) return `<div class="pattern-block" data-field-block="time"><h3 class="pattern-title">الوقت المستثمر</h3><p class="pattern-insufficient" data-field-insufficient>${this.minuteText(t.total)} على ${this.dayCount(t.days)} مكتملة، ويحتاج ${this.minuteText(t.min)} على الأقل.</p></div>`;
    const max = Math.max(1, ...t.weeks.map(w => w.minutes));
    const bars = t.weeks.map(w => `<div class="field-week" role="img" aria-label="أسبوع ${this.ar(w.from)}: ${this.ar(w.minutes)} دقيقة"><span style="height:${Math.max(2, 100 * w.minutes / max)}%"></span><small>${this.arDate(w.from)}</small></div>`).join('');
    const months = t.months.map(m => `<li><span>${this.monthLabel(m.key)}</span><bdi>${this.minuteText(m.minutes)}</bdi></li>`).join('');
    return `<div class="pattern-block" data-field-block="time"><h3 class="pattern-title">الوقت المستثمر</h3>
      <p class="field-total" data-field-time-total>${this.minuteText(t.total)} في ${this.dayCount(t.days)} مكتملة، من ${this.domainCount(t.rated)} لها مدة مقدرة.</p>
      <div class="field-weeks" aria-hidden="true">${bars}</div>
      <ul class="pattern-list field-months">${months}</ul>
      <p class="insight-note">الحساب: المدة المقدرة × الأيام المكتملة فقط، والأسبوع من السبت إلى الجمعة والشهر شهر تقويمي.${t.miniDays ? ` و${this.ar(t.miniDays)} يومًا مصغّرًا خارج حساب الوقت.` : ''}${t.unratedDone ? ` و${this.ar(t.unratedDone)} يومًا مكتملًا في عادات بلا مدة مقدرة خارج الحساب.` : ''}</p>
    </div>`;
  },
  fieldsSkips(s) {
    if (!s.total) return `<div class="pattern-block" data-field-block="skips"><h3 class="pattern-title">أسباب التخطي</h3><p class="pattern-insufficient" data-field-insufficient>لا تخطيات مسجّلة في هذه الفترة.</p></div>`;
    const rows = s.byReason.map(r => `<li><span>${escapeHtml(r.label)}</span><bdi>${this.ar(r.n)}</bdi></li>`).join('');
    const short = s.enough ? '' : `<p class="pattern-insufficient" data-field-insufficient>للمقارنة نحتاج أكثر: ${this.skipCountText(s.total)} مسجّلة، وتحتاج ${this.ar(s.min)}.</p>`;
    const unreasoned = s.unreasoned ? `<bdi>${this.ar(s.unreasoned)}</bdi> بلا سبب مسجّل` : 'كلها بسبب مسجّل';
    return `<div class="pattern-block" data-field-block="skips"><h3 class="pattern-title">أسباب التخطي</h3>
      ${rows ? `<ul class="pattern-list">${rows}</ul>` : ''}${short}
      <p class="insight-note" data-field-skip-note>تغطي التخطيات المسجّلة فقط: ${this.skipCountText(s.total)}، ${unreasoned}.${s.fromArchive ? ` ومنها ${this.ar(s.fromArchive)} في عادات مؤرشفة.` : ''} التخطي بلا سبب يبقى تخطيًا.</p>
    </div>`;
  },
  patternPauses(p) {
    if (!p.enough) return this.patternBlock('pauses','أثر التوقف',this.shortfall(`لا فترة منتهية بـ${this.dayCount(p.need)} مجدولة قبلها وبعدها داخل الفترة.`));
    const kinds={pause:'إيقاف مؤقت',freeze:'تجميد',leave:'إجازة'};
    const rows=p.periods.filter(x=>x.enough).map(x=>`<li><span>${escapeHtml(x.name)} · ${kinds[x.kind]||x.kind}</span><bdi>${this.arDate(x.from)} – ${this.arDate(x.to)}</bdi> <small>قبل <bdi>${this.ar(x.before.done)}</bdi> من ${this.ar(x.before.scheduled)} · بعد <bdi>${this.ar(x.after.done)}</bdi> من ${this.ar(x.after.scheduled)}</small></li>`).join('');
    // The direction describes one period by name, so it can never be read as a
    // summary of several. When more than one period qualifies, it says how many
    // and that this is the earliest.
    const dir=p.direction?`<p class="insight-note" data-pattern-direction>الاتجاه في ٩٠ يومًا حول ${escapeHtml(p.direction.name)} · ${kinds[p.direction.kind]||p.direction.kind} <bdi>${this.arDate(p.direction.from)} – ${this.arDate(p.direction.to)}</bdi>: <bdi>${this.ar(p.direction.before.pct)}٪</bdi> قبل الفترة و<bdi>${this.ar(p.direction.after.pct)}٪</bdi> بعدها.${p.direction.ready>1?` الفترات المؤهلة ${this.periodCount(p.direction.ready)}، وهذه أقدمها.`:''} وصفي لا سببي.</p>`:'';
    return this.patternBlock('pauses','أثر التوقف',`<ul class="pattern-list">${rows}</ul>${dir}<p class="insight-note">أيام الإيقاف والإجازة محايدة: لا تُحسب إنجازًا ولا إخفاقًا.</p>`);
  },
  render() {
    const container=UI.el('otherView'), active=document.activeElement;
    const focus=active?.matches('[data-decision-days]')?`[data-decision-days="${Number(active.dataset.decisionDays)}"]`:active?.matches('[data-decision-numbers]')?'[data-decision-numbers]':active?.matches('#decisionHabit')?'#decisionHabit':active?.matches('[data-decision-table]')?'[data-decision-table]':active?.matches('#decisionFrom')?'#decisionFrom':active?.matches('#decisionTo')?'#decisionTo':active?.matches('[data-decision-resume]')?'[data-decision-resume]':active?.matches('[data-decision-custom]')?'[data-decision-custom]':active?.matches('[data-decision-apply]')?'[data-decision-apply]':null;
    container.innerHTML=`<div class="insights-container" data-decision><section class="insight-card decision-summary" aria-labelledby="decisionTitle"></section><div class="decision-weekly-slot"></div><div class="decision-habits-slot"></div><details class="stats-more" data-stats-more><summary><span>المزيد</span><span class="stats-more-hint">الأنماط والمنهجية</span></summary><div class="decision-patterns-slot"></div><div class="decision-fields-slot"></div></details><section class="insight-card decision-detail-card" aria-labelledby="decisionHabitTitle"></section>${UI.itemInsightsHtml()}<p class="insight-note decision-review-note">المراجعة الأسبوعية في الرئيسية.</p></div>`;
    this.paint(container.querySelector('.decision-summary'),container.querySelector('.decision-weekly-slot'),container.querySelector('.decision-habits-slot'),container.querySelector('.decision-patterns-slot'),container.querySelector('.decision-fields-slot'),container.querySelector('.decision-detail-card'));
    if (focus) container.querySelector(focus)?.focus({preventScroll:true});
    // The observer sweeps this render in the same microtask, so a second pass
    // over the container only repeated the same work on the same nodes.
  },
  paint(summary,weekly,habits,patterns,fields,detail) {
    const model=this.get(), o=this.cache.overview;
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>{if (State.currentView==='insights') this.render();},Math.max(30,model.next-Date.now()+20));
    const rows=o.rows, from=o.from, through=o.to, dates=`${this.date(from)} إلى ${this.date(through)}`;
    const labels=Object.entries(StatsDecision.labels).filter(([k])=>k!=='none');
    const noLog=o.proven?`${this.ar(o.counts.none)}`:'غير مثبت';
    const confirmed=o.total-o.counts.none;
    const streak=Habits.bestStreakAcross().best;
    const scheduledToday=State.habits.filter(h=>Habits.isScheduled(h,new Date()));
    const comebackHabit=o.comeback && scheduledToday.find(h=>h.id===o.comeback.habit);
    const resumeId=(comebackHabit || scheduledToday[0] || State.habits.find(h=>h.id===o.comeback?.habit) || {}).id || '';
    const missingNote=(o.unprovenDays?' بعض الأيام جدولها غير مثبت.':'')+(rows.some(r=>r.windowUnproven)?' وقت النوافذ التاريخي غير مثبت.':'');
    const yearRange=model.days>90;
    // The year card reads the derived table. A cold table is built after the frame
    // that shows the progress line, so a phone logging a habit and opening the year
    // never waits on the build with a blank screen.
    let yearCache=null, yearPending=false;
    if (yearRange) {
      const stamp=StatsDaily.stamp(this.snapshot(),model.today);
      const cached=StatsDaily.read();
      if (StatsDaily.valid(cached,stamp)) yearCache=cached;
      else {
        yearPending=true;
        if (!this.yearBuildPending) {
          this.yearBuildPending=true;
          setTimeout(()=>{
            this.yearBuildPending=false;
            const started=performance.now();
            const built=StatsDaily.get(this.snapshot(),DateUtils.format(new Date()));
            const cache=built && built.cache;
            this.yearBuildMs=Math.round(performance.now()-started);
            if (State.currentView!=='insights') return;
            // Only the year cards are rebuilt: the rest of the view is already on
            // screen, and a full render here would cost more than the build itself.
            const host=document.querySelector('[data-decision-year-loading]');
            if (!host || !cache) { this.render(); return; }
            host.insertAdjacentHTML('beforebegin', this.yearPoints(cache,{rebuilt:true}));
            host.remove();
            setTimeout(()=>{
              if (State.currentView!=='insights') return;
              const card=document.querySelector('.decision-year');
              if (card) card.insertAdjacentHTML('afterend', this.yearRest(cache));
            },0);
            // The rest of the screen follows the table in its own frame, so the
            // order a reader sees is: progress line, table, then everything else.
            setTimeout(()=>{
              if (State.currentView!=='insights') return;
              const summaryEl=document.querySelector('.decision-summary');
              if (summaryEl && this.pendingTailHtml) summaryEl.insertAdjacentHTML('beforeend', this.pendingTailHtml);
              if (this.fillRest) this.fillRest();
            },0);
          },0);
        }
      }
    }
    const headHtml=`<header class="decision-heading"><div><h2 id="decisionTitle">حصيلة التسجيل</h2><p>العادات الحالية · من ${dates}</p></div><div class="decision-toggle" role="group" aria-label="فترة الإحصائيات">${[7,30,90,365].map(n=>`<button type="button" data-decision-days="${n}" aria-pressed="${!this.custom&&n===this.days}">${n===365?'سنة':`${this.ar(n)} ${n===7?'أيام':'يومًا'}`}</button>`).join('')}<button type="button" data-decision-custom aria-pressed="${!!this.custom}">مخصص</button></div></header>
      ${this.customBar()}
      <p class="insight-note decision-coverage" data-decision-coverage>${this.coverageText(o)}</p>
      ${this.metrics(o,{streak})}
      ${this.comebackLine(o,resumeId,streak)}
      <p class="insight-note decision-current-line">الأرقام تشمل العادات الحالية.</p>
      ${yearRange?(yearCache?this.yearCards(yearCache,{rebuilt:false}):this.yearLoadingCard()):''}`;
    const tailHtml=`
      ${this.heatmap(o)}
      ${this.strengthList(o)}
      ${this.distribution(o)}
      <ul class="decision-legend" aria-label="حالات العادات">${labels.map(([k,label])=>`<li><i class="decision-swatch decision-${k}" aria-hidden="true"></i><span>${label}</span><bdi data-decision-count="${k}" aria-label="${label}: ${o.counts[k]}">${this.ar(o.counts[k])}</bdi></li>`).join('')}</ul>
      <p class="insight-note decision-rule">اليوم يُحسب مرة واحدة: الكامل أولاً، ثم الجزئي، ثم المصغّر. التسجيلات المتزامنة في تفاصيل العادة.</p>
      <p class="insight-note decision-rule">بلا تسجيل: <bdi data-decision-count="none">${noLog}</bdi>. غياب التسجيل ليس إخفاقًا.${missingNote}</p>
      ${this.insightLine(o)}
      ${confirmed?this.chart(rows):'<p class="decision-empty">لا توجد نتائج مسجّلة في الأيام المغلقة لهذه الفترة.</p>'}
      <button type="button" class="chip decision-numbers" data-decision-numbers aria-expanded="${this.numbers}" aria-controls="decisionDaily">${this.numbers?'أخفِ الأرقام':'عرض الأرقام'}</button><div id="decisionDaily" ${this.numbers?'':'hidden'}>${this.numbers?this.table(rows,o.proven):''}</div>`;
    // Everything below the year card is filled in one place, so the cold path can
    // hold it back until the table is on screen.
    const fillRest=()=>{
      weekly.innerHTML=this.weekdayCard(o)+this.rhythm(o)+this.weekly(model,from,through);
      habits.innerHTML=this.habitCards(model);
      if (patterns) patterns.innerHTML=this.patternsCard(model);
      if (fields) fields.innerHTML=this.fieldsCard(model);
      const options=[...model.byHabit.values()];
      detail.hidden=!options.length;
      const chosen=options.find(h=>h.id===this.selected);
      if (!chosen) this.selected='';
      detail.innerHTML=`<h2 class="insight-card-title" id="decisionHabitTitle">تفاصيل عادة</h2><label for="decisionHabit" class="insight-note">اختر عادة لعرض تفاصيلها</label><select id="decisionHabit" class="text-input"><option value="">اختر عادة</option>${options.map(h=>`<option value="${escapeAttr(h.id)}"${chosen===h?' selected':''}>${escapeHtml(h.name)}</option>`).join('')}</select>${this.detail(chosen,from,through)}`;
    };
    // A cold year view paints the progress line first, then the table, and only
    // then the rest of the screen: the opening gate is the time to the table, so
    // nothing heavy is allowed in front of it.
    this.pendingTailHtml=tailHtml;
    this.fillRest=fillRest;
    if (yearRange && yearPending) {
      summary.innerHTML=headHtml;
      return;
    }
    summary.innerHTML=headHtml+tailHtml;
    fillRest();
  }
};

// Phase 3: patterns and relationships. Pure reads over a built statistics
// model plus the journals the screen already has. No storage, no clock, no DOM.
// Every block answers with either a hand-checkable figure or an `enough:false`
// answer that names what fell short; nothing here writes or re-derives a
// stored day.
const StatsPatterns = {
  // Minimums agreed with the reviewer before implementation.
  MOOD_MIN_DAYS: 14,
  PAIR_MIN_DAYS: 14,
  BREAK_MIN: 5,
  SLIP_MIN_REASONED: 3,
  SLIP_SHARE_FROM: 5,
  PAUSE_MIN_SIDE: 14,
  PAIR_CAP: 6,

  dayDiff(a, b) {return Math.round((DateUtils.parse(b)-DateUtils.parse(a))/86400000);},

  // The completed days of one habit-day record. A mini day is a real effort and
  // is never counted as a completed day.
  done(state) {return state==='complete';},
  missed(state) {return state==='none' || state==='fail';},

  // ---- mood against completion -------------------------------------------
  // Three buckets exactly as the plan names them: hard (1-2), normal (3),
  // good (4-5). A day with no mood entry is not in any bucket.
  mood(model, moods) {
    const src=(moods && typeof moods==='object') ? moods : {};
    const buckets={hard:{days:0,scheduled:0,done:0},normal:{days:0,scheduled:0,done:0},good:{days:0,scheduled:0,done:0}};
    for (const row of model.rows) {
      const d=row.d, v=Number(src[d]);
      if (!(v>=1 && v<=5)) continue;
      const key=v<=2?'hard':v===3?'normal':'good';
      buckets[key].days++;
      for (const h of model.byHabit.values()) {
        const r=h.records.get(d);
        if (!r || r.state==='unknown') continue;
        buckets[key].scheduled++;
        if (this.done(r.state)) buckets[key].done++;
      }
    }
    const days=buckets.hard.days+buckets.normal.days+buckets.good.days;
    const pct=b=>b.scheduled?Math.round(b.done/b.scheduled*100):null;
    return {days,buckets:{hard:{...buckets.hard,pct:pct(buckets.hard)},normal:{...buckets.normal,pct:pct(buckets.normal)},good:{...buckets.good,pct:pct(buckets.good)}},
      enough:days>=this.MOOD_MIN_DAYS,need:this.MOOD_MIN_DAYS};
  },

  // ---- co-occurrence ------------------------------------------------------
  // A pair counts only days on which both habits existed and were scheduled and
  // the model could prove it. No coefficient, no score: three counts and the
  // days they rest on.
  pairs(model) {
    const ids=[...model.byHabit.keys()];
    const out=[];
    for (let i=0;i<ids.length;i++) for (let j=i+1;j<ids.length;j++) {
      const a=model.byHabit.get(ids[i]), b=model.byHabit.get(ids[j]);
      let eligible=0, both=0, one=0, none=0;
      for (const row of model.rows) {
        const ra=a.records.get(row.d), rb=b.records.get(row.d);
        if (!ra || !rb || ra.state==='unknown' || rb.state==='unknown') continue;
        eligible++;
        const da=this.done(ra.state), db=this.done(rb.state);
        if (da && db) both++; else if (da || db) one++; else none++;
      }
      if (eligible>=this.PAIR_MIN_DAYS) out.push({a:a.id,b:b.id,aName:a.name,bName:b.name,eligible,both,one,none});
    }
    out.sort((x,y)=>y.eligible-x.eligible || x.aName.localeCompare(y.aName,'ar'));
    return {pairs:out.slice(0,this.PAIR_CAP),total:out.length,cap:this.PAIR_CAP,min:this.PAIR_MIN_DAYS,enough:out.length>0};
  },

  // ---- returns after a break ---------------------------------------------
  // A break is a run of at least three consecutive missed scheduled days. It
  // ends at the next completed scheduled day (a return) or at the window's end
  // (no return). Time to return counts calendar days from the last missed day.
  breaks(model) {
    const all=[];
    for (const h of model.byHabit.values()) {
      const dates=[...h.records.keys()].sort();
      let run=[];
      const close=i=>{
        if (run.length<3) return;
        // The break ends at the first completed scheduled day after it, whatever
        // lies between; with none before the range end it is a range-end break.
        let returnDay=null;
        for (let j=i;j<dates.length;j++) {const st=h.records.get(dates[j]).state;if (this.done(st)) {returnDay=dates[j];break;}}
        all.push({habit:h.id,name:h.name,from:run[0],to:run.at(-1),length:run.length,
          returned:Boolean(returnDay),returnDay,days:returnDay?this.dayDiff(run.at(-1),returnDay):null,
          endedAtRange:!returnDay});
      };
      for (let i=0;i<dates.length;i++) {
        const st=h.records.get(dates[i]).state;
        if (this.missed(st)) {run.push(dates[i]);continue;}
        close(i);run=[];
      }
      // A run that reaches the range end has ended too: it counts in the break
      // base and in the two-day share as a non-return, and it stays out of the
      // average because it has no time to return.
      close(dates.length);
    }
    const returned=all.filter(b=>b.returned);
    const within2=returned.filter(b=>b.days<=2).length;
    const avg=returned.length?returned.reduce((s,b)=>s+b.days,0)/returned.length:null;
    return {all,ended:all.length,returned:returned.length,within2,avg,atRange:all.filter(b=>b.endedAtRange).length,
      enough:all.length>=this.BREAK_MIN,need:this.BREAK_MIN};
  },

  // ---- slip reasons -------------------------------------------------------
  // Reasons live on the relapse journal of each negative habit, per day.
  slips(model) {
    const byReason=new Map(), slips=[];
    for (const subject of model.subjectsList || []) {
      const h=subject.h, relapses=(h && h.relapses && typeof h.relapses==='object') ? h.relapses : {};
      const habit=model.byHabit.get(h.id);
      // A slip is a negative habit's own record. A missed day on any other
      // habit is an ordinary miss, not a relapse, and must never be counted here.
      if (!habit || h.hType!=='negative') continue;
      for (const d of [...habit.records.keys()].sort()) {
        const st=habit.records.get(d).state;
        if (st!=='fail') continue;
        const rel=relapses[d] || null;
        const reason=(rel && typeof rel.reason==='string') ? rel.reason.trim() : '';
        slips.push({habit:h.id,name:h.name,day:d,reason});
        if (reason) {const row=byReason.get(reason) || {reason,dates:[]};row.dates.push(d);byReason.set(reason,row);}
      }
    }
    const reasoned=slips.filter(s=>s.reason).length;
    const list=[...byReason.values()].sort((a,b)=>b.dates.length-a.dates.length || a.reason.localeCompare(b.reason,'ar'));
    return {slips,reasoned,total:slips.length,byReason:list,
      // The share appears from five reason-bearing slips; its denominator is
      // every recorded slip in the window, reasoned or not.
      share:(reasoned>=this.SLIP_SHARE_FROM)?{reasoned,total:slips.length,pct:Math.round(reasoned/slips.length*100)}:null,
      enough:reasoned>=this.SLIP_MIN_REASONED,need:this.SLIP_MIN_REASONED};
  },

  // One pass for the whole screen. Each block is independent: a block that
  // cannot answer returns its own shortfall and never blocks the others.
  all(model) {
    return {mood:this.mood(model,model.moods),pairs:this.pairs(model),breaks:this.breaks(model),slips:this.slips(model),pauses:this.pauses(model)};
  },

  // ---- pause and leave ----------------------------------------------------
  // Ended periods only. Each side of a period needs its own proven scheduled
  // days inside the window before it may report an adherence figure.
  pauses(model) {
    const periods=[];
    for (const subject of model.subjectsList || []) {
      const h=subject.h, habit=model.byHabit.get(h.id);
      if (!habit) continue;
      const spans=[];
      for (const p of (Array.isArray(h.pauses)?h.pauses:[])) if (Array.isArray(p) && p[0]) spans.push({from:p[0],to:p[1]||null,kind:'pause'});
      const freezes=subject.life?.freezes;
      if (freezes && typeof freezes==='object') for (const [d,v] of Object.entries(freezes)) if (ItemHistory.validDay(d)) spans.push({from:d,to:(v&&v.until)||null,kind:'freeze'});
      for (const f of (Array.isArray(model.flex?.vacations)?model.flex.vacations:[])) if (f && f.start) spans.push({from:f.start,to:null,days:Number(f.days)||1,kind:'leave'});
      for (const span of spans) {
        const end=span.to || (span.kind==='leave' ? StatsDecision.shift(span.from,(span.days||1)-1) : null);
        if (!end) continue;
        const side=(a,b)=>{let scheduled=0,done=0;for(const d of [...habit.records.keys()].sort()){if(d<a||d>b)continue;const st=habit.records.get(d).state;if(st==='unknown'||st==='rest')continue;scheduled++;if(this.done(st))done++;}return {scheduled,done,pct:scheduled?Math.round(done/scheduled*100):null};};
        const before=side(StatsDecision.shift(span.from,-this.PAUSE_MIN_SIDE),StatsDecision.shift(span.from,-1));
        const after=side(StatsDecision.shift(end,1),StatsDecision.shift(end,this.PAUSE_MIN_SIDE));
        periods.push({habit:h.id,name:h.name,kind:span.kind,from:span.from,to:end,before,after,
          enough:before.scheduled>=this.PAUSE_MIN_SIDE && after.scheduled>=this.PAUSE_MIN_SIDE});
      }
    }
    const ready=periods.filter(p=>p.enough);
    // Oldest first, so the list reads in the order it happened and the direction
    // below always describes the earliest qualifying period.
    ready.sort((a,b)=>(a.from<b.from?-1:a.from>b.from?1:0));
    // The long view: the 90 days before the earliest ended period against the 90
    // after it, for that period's habit, as a direction rather than a cause. With
    // more than one qualifying period the figure describes the earliest and the
    // screen names it; the windows are never merged, because two periods close
    // together would count the same days twice.
    let direction=null;
    if (ready.length) {
      const p=ready[0], habit=model.byHabit.get(p.habit);
      const side=(a,b)=>{let scheduled=0,done=0;for(const d of [...habit.records.keys()]){if(d<a||d>b)continue;const st=habit.records.get(d).state;if(st==='unknown'||st==='rest')continue;scheduled++;if(this.done(st))done++;}return scheduled?{scheduled,done,pct:Math.round(done/scheduled*100)}:{scheduled,done,pct:null};};
      const before90=side(StatsDecision.shift(p.from,-90),StatsDecision.shift(p.from,-1));
      const after90=side(StatsDecision.shift(p.to,1),StatsDecision.shift(p.to,90));
      if (before90.pct!==null && after90.pct!==null) direction={habit:p.habit,name:p.name,kind:p.kind,from:p.from,to:p.to,ready:ready.length,
        before:before90,after:after90,delta:after90.pct-before90.pct};
    }
    return {periods,ready:ready.length,enough:ready.length>0,need:this.PAUSE_MIN_SIDE,direction};
  }
};
// Phase 4: small fields and balance. Pure reads over a built statistics model,
// the habit records it was built from, and the archive of deleted habits. No
// storage, no clock, no DOM. Every block either shows a figure it can defend or
// says what fell short, and the archive is summed with the same day codes the
// live model uses, so deleting a habit moves no earlier figure.
const StatsFields = {
  // Minimums: below them a block says so instead of printing a number that
  // looks like evidence.
  DOMAIN_MIN_DAYS: 7,
  SKIP_MIN: 3,
  TIME_MIN_MINUTES: 30,
  BAR_CAP: 12,

  // ---- domains -------------------------------------------------------------
  // A habit stores a domain id. Presets live in code; a custom id lives in the
  // profile. An id whose custom domain was deleted is shown as unclassified,
  // never reassigned.
  label(id, domains) {
    if (DOMAIN_LABELS[id]) return DOMAIN_LABELS[id];
    const custom = (domains || []).find(d => d.id === id);
    if (custom) return custom.label;
    return id ? 'مجال محذوف' : DOMAIN_LABELS[DEFAULT_DOMAIN];
  },
  // A judged habit-day is one that was scheduled for that domain and carries a
  // recorded complete or missed outcome. Unrecorded, unproven, rest, neutral,
  // mini and partial days are outside the denominator, so a percentage can only
  // stand on days that actually carry a verdict.
  balance(model, domains) {
    const groups = new Map();
    const row = id => {
      const key = id || DEFAULT_DOMAIN;
      if (!groups.has(key)) groups.set(key, {id:key, judged:0, done:0, mini:0, habits:0, archived:0, dates:new Set()});
      return groups.get(key);
    };
    for (const {h} of model.subjectsList || []) {
      const g = row(h.domain);
      g.habits++;
      const rec = model.byHabit.get(h.id);
      if (!rec) continue;
      for (const [d, r] of rec.records) {
        if (r.state === 'mini') {g.mini++; continue;}
        if (r.state !== 'complete' && r.state !== 'fail') continue;
        g.judged++;
        g.dates.add(d);
        if (r.state === 'complete') g.done++;
      }
    }
    for (const e of State.archive) {
      const g = row(e.domain);
      let counted = 0;
      for (const [d, c] of Object.entries(e.days)) {
        if (d < model.from || d >= model.end) continue;
        if (c === 'm') {g.mini++; continue;}
        if (c !== 'c' && c !== 'f') continue;
        counted++; g.dates.add(d);
        if (c === 'c') g.done++;
      }
      if (counted) { g.judged += counted; g.archived++; }
    }
    const list = [...groups.values()].map(g => ({...g,
      label: this.label(g.id, domains),
      unclassified: !DOMAIN_LABELS[g.id] && !(domains || []).some(d => d.id === g.id),
      dateCount: g.dates.size,
      pct: g.judged ? Math.round(g.done / g.judged * 100) : null}));
    list.sort((a, b) => b.judged - a.judged || a.label.localeCompare(b.label, 'ar'));
    const total = list.reduce((t, g) => ({judged:t.judged + g.judged, done:t.done + g.done, mini:t.mini + g.mini, habits:t.habits + g.habits, archived:t.archived + g.archived}), {judged:0, done:0, mini:0, habits:0, archived:0});
    // A ranking needs two comparable domains, each with a week of distinct judged
    // dates. An unclassified group is never ranked, and ties are named as ties.
    const eligible = list.filter(g => !g.unclassified && g.dateCount >= this.DOMAIN_MIN_DAYS && g.pct !== null);
    const ranked = eligible.length >= 2;
    const top = ranked ? Math.max(...eligible.map(g => g.pct)) : null;
    const low = ranked ? Math.min(...eligible.map(g => g.pct)) : null;
    const names = pct => eligible.filter(g => g.pct === pct).map(g => g.label);
    return {rows:list, total, min:this.DOMAIN_MIN_DAYS, ranked, eligible:eligible.length,
      pct: total.judged ? Math.round(total.done / total.judged * 100) : null,
      best: ranked ? {pct:top, labels:names(top)} : null,
      worst: ranked ? {pct:low, labels:names(low)} : null,
      tied: ranked && top === low};
  },

  // ---- time invested -------------------------------------------------------
  // Estimated minutes are the user's own estimate per habit, so the total is
  // labelled as an estimate and only counts completed days.
  time(model) {
    const byHabit = new Map();
    for (const {h} of model.subjectsList || []) byHabit.set(h.id, h);
    const week = new Map(), month = new Map();
    let total = 0, days = 0, rated = 0, unratedDone = 0, miniDays = 0;
    const add = (d, minutes) => {
      total += minutes; days++;
      const w = DateUtils.format(Habits._weekStart(DateUtils.parse(d)));
      week.set(w, (week.get(w) || 0) + minutes);
      const m = d.slice(0, 7);
      month.set(m, (month.get(m) || 0) + minutes);
    };
    for (const {h} of model.subjectsList || []) {
      const rec = model.byHabit.get(h.id);
      if (!rec) continue;
      const minutes = Number(h.minutes) > 0 ? Number(h.minutes) : 0;
      if (minutes) rated++;
      for (const [d, r] of rec.records) {
        if (r.state === 'mini') {miniDays++; continue;}
        if (r.state !== 'complete') continue;
        if (minutes) add(d, minutes); else unratedDone++;
      }
    }
    for (const e of State.archive) {
      const minutes = Number(e.minutes) > 0 ? Number(e.minutes) : 0;
      if (minutes) rated++;
      for (const [d, c] of Object.entries(e.days)) {
        if (d < model.from || d >= model.end) continue;
        if (c === 'm') {miniDays++; continue;}
        if (c !== 'c') continue;
        if (minutes) add(d, minutes); else unratedDone++;
      }
    }
    const weeks = [...week.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([from, minutes]) => ({from, minutes}));
    const months = [...month.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([key, minutes]) => ({key, minutes}));
    return {total, days, rated, unratedDone, miniDays, weeks:weeks.slice(-this.BAR_CAP), months,
      enough: rated > 0 && total >= this.TIME_MIN_MINUTES, min:this.TIME_MIN_MINUTES};
  },

  // ---- recorded skip reasons ----------------------------------------------
  // Counts only days the user actually marked as skipped and gave a reason for.
  // A skip without a reason is counted as a skip with no reason, never guessed.
  skips(model) {
    const counts = new Map();
    let total = 0, unreasoned = 0, fromArchive = 0;
    const add = (id) => {
      total++;
      if (!id || !Object.hasOwn(SKIP_LABELS, id)) {unreasoned++; return;}
      counts.set(id, (counts.get(id) || 0) + 1);
    };
    for (const {h} of model.subjectsList || []) {
      const rec = model.byHabit.get(h.id);
      if (!rec) continue;
      const reasons = h.skipReasons || {};
      for (const [d, r] of rec.records) {
        if (r.state !== 'fail') continue;
        if (h.completions?.[d] !== 'skipped') continue;
        add(reasons[d]);
      }
    }
    for (const e of State.archive) {
      for (const [d, id] of Object.entries(e.skips)) {
        if (d < model.from || d >= model.end) continue;
        add(id); fromArchive++;
      }
    }
    const byReason = [...counts.entries()].map(([id, n]) => ({id, label:SKIP_LABELS[id], n})).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'ar'));
    return {total, unreasoned, fromArchive, byReason, enough: total >= this.SKIP_MIN, min:this.SKIP_MIN};
  },

  all(model, domains) {
    return {balance:this.balance(model, domains), time:this.time(model), skips:this.skips(model)};
  }
};
// Stage 5: the derived daily table.
//
// A cache, not data. It lives in its own localStorage key, outside the core: it
// is never exported, imported, merged or synced, so two devices can never
// disagree about a derived number and no deletion has to travel. Every figure on
// the long-range screen is recomputed from the judged states StatsDecision
// already produces; this table only saves the cost of that recomputation.
//
// The stamp is the whole guarantee. It carries the build id, the schema version
// and a fingerprint over the exact bytes the table derives from (the stored core,
// the four journals and today). Any difference throws the table away and the next
// reader rebuilds it. There is no partial invalidation to get wrong, and no
// mutation has to remember to call anything.
//
// No storage writes happen on read paths other than this key, no clock is read
// except the `today` the caller passes in, and nothing here touches the DOM.
const StatsDaily = {
  KEY: DATA_PREFIX + '.daily',
  VERSION: 1,
  // A profile older than ten years is clamped: the same bound the per-habit year
  // vector already uses, and far more than any real history.
  MAX_DAYS: 3660,
  // One character per habit per day, in the table's own habit order. A dash means
  // the habit did not exist that day, so a habit added later never invents days.
  CODES: { complete: 'c', mini: 'm', partial: 'p', fail: 'f', none: 'n', unknown: 'u', rest: 'r', open: 'o' },
  NAMES: { c: 'complete', m: 'mini', p: 'partial', f: 'fail', n: 'none', u: 'unknown', r: 'rest', o: 'open' },

  _store() {
    try { return typeof localStorage === 'undefined' ? null : localStorage; } catch (_) { return null; }
  },
  // Two independent 32-bit FNV-1a passes over the same text, joined: wide enough
  // that a collision cannot be mistaken for an unchanged profile, and cheap
  // enough to run on every visit.
  hash(text) {
    let a = 0x811c9dc5, b = 0x01000193;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a ^= c; a = Math.imul(a, 0x01000193);
      b = Math.imul(b ^ (c + i), 0x85ebca6b);
    }
    return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
  },
  // Canonical text for the journals: key order must never depend on insertion.
  canon(value) {
    if (Array.isArray(value)) return '[' + value.map(v => this.canon(v)).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + this.canon(value[k])).join(',') + '}';
    }
    return JSON.stringify(value === undefined ? null : value);
  },
  buildId() {
    try { return String(self.APP_BUILD || ''); } catch (_) { return ''; }
  },
  // Everything the table derives from, and nothing else. The core is taken as its
  // stored bytes, so a field added later cannot be silently forgotten here.
  source(snapshot, today) {
    return [String(today), String(snapshot && snapshot.raw || ''), this.canon({
      tracks: snapshot && snapshot.tracks || null,
      flex: snapshot && snapshot.flex || null,
      connected: snapshot && snapshot.connected || null,
      rescue: snapshot && snapshot.rescue || null
    })].join('\n');
  },
  stamp(snapshot, today) {
    return { v: this.VERSION, build: this.buildId(), schema: SCHEMA_VERSION, fp: this.hash(this.source(snapshot, today)) };
  },
  valid(cache, stamp) {
    return !!(cache && cache.v === stamp.v && cache.build === stamp.build && cache.schema === stamp.schema && cache.fp === stamp.fp
      && Array.isArray(cache.h) && cache.d && typeof cache.d === 'object');
  },
  read() {
    const store = this._store();
    if (!store) return null;
    try {
      const raw = store.getItem(this.KEY);
      if (raw === null) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch (_) { return null; }
  },
  write(cache) {
    const store = this._store();
    if (!store) return false;
    try { store.setItem(this.KEY, JSON.stringify(cache)); return true; } catch (_) { return false; }
  },
  clear() {
    const store = this._store();
    if (!store) return false;
    try { store.removeItem(this.KEY); return true; } catch (_) { return false; }
  },
  // The one place the table is derived. The model is built once for the whole
  // history (the same engine the short-range screen reads), then written down as
  // one character per habit per day.
  build(snapshot, today, stamp) {
    const subjects = Array.isArray(snapshot && snapshot.subjects) ? snapshot.subjects.filter(x => x && x.h && x.h.id) : [];
    const h = subjects.map(x => x.h.id);
    const meta = subjects.map(x => ({
      id: x.h.id,
      name: String(x.h.name || '').slice(0, 60),
      type: String(x.h.hType || 'normal'),
      born: DateUtils.format(new Date(Number(x.h.createdAt) || Date.now()))
    }));
    const empty = { v: this.VERSION, build: stamp.build, schema: stamp.schema, fp: stamp.fp, from: today, to: today, h, m: meta, d: {} };
    if (!subjects.length) return empty;
    const born = subjects.map(x => Number(x.h.createdAt) || 0).filter(n => n > 0);
    const firstDay = born.length ? DateUtils.format(new Date(Math.min(...born))) : today;
    const span = Math.round((DateUtils.parse(today) - DateUtils.parse(firstDay)) / 86400000);
    const days = Math.min(this.MAX_DAYS, Math.max(1, span));
    const model = StatsDecision.build({
      now: Date.now(), today, days, end: today, includeOpen: false, year: true,
      subjects, flex: snapshot.flex || {}, connected: snapshot.connected || {}, rescue: snapshot.rescue || {}
    });
    const rows = new Map();
    for (const { h: habit } of subjects) {
      const rec = model.byHabit.get(habit.id);
      if (!rec) continue;
      for (const [d, state] of rec.states) {
        const code = this.CODES[state];
        if (!code) continue;
        let row = rows.get(d);
        if (!row) { row = {}; rows.set(d, row); }
        row[habit.id] = code;
      }
    }
    const dates = [...rows.keys()].sort();
    const d = {};
    for (const date of dates) {
      const row = rows.get(date);
      d[date] = h.map(id => row[id] || '-').join('');
    }
    return { v: this.VERSION, build: stamp.build, schema: stamp.schema, fp: stamp.fp, from: dates[0] || today, to: dates.length ? dates[dates.length - 1] : today, h, m: meta, d };
  },
  // Read the table for this snapshot, rebuilding it only when the stamp moved.
  get(snapshot, today) {
    const stamp = this.stamp(snapshot, today);
    const cached = this.read();
    if (this.valid(cached, stamp)) return { cache: cached, rebuilt: false };
    const fresh = this.build(snapshot, today, stamp);
    this.write(fresh);
    return { cache: fresh, rebuilt: true };
  },
  // Bytes on disk, for the local size budget. This number never leaves the device
  // and has nothing to do with the sync payload.
  size() {
    const store = this._store();
    if (!store) return 0;
    try { return (store.getItem(this.KEY) || '').length; } catch (_) { return 0; }
  },
  // ---- readers ------------------------------------------------------------
  // The habit order is the table's own, so a caller never has to know it.
  code(cache, date, habitId) {
    if (!cache || !cache.d || !Array.isArray(cache.h)) return null;
    const row = cache.d[date];
    const at = cache.h.indexOf(habitId);
    if (typeof row !== 'string' || at < 0 || at >= row.length) return null;
    const ch = row[at];
    return this.NAMES[ch] || null;
  },
  // Counts per code across a closed range, and per habit inside it.
  counts(cache, from, to) {
    const out = { c: 0, m: 0, p: 0, f: 0, n: 0, u: 0, r: 0, o: 0, '-': 0, days: 0 };
    if (!cache || !cache.d) return out;
    for (const date of Object.keys(cache.d)) {
      if (from && date < from) continue;
      if (to && date > to) continue;
      out.days++;
      const row = cache.d[date];
      for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch in out) out[ch]++; }
    }
    return out;
  },
  habitCounts(cache, habitId, from, to) {
    const out = { c: 0, m: 0, p: 0, f: 0, n: 0, u: 0, r: 0, o: 0, '-': 0, days: 0 };
    if (!cache || !cache.d || !Array.isArray(cache.h)) return out;
    const at = cache.h.indexOf(habitId);
    if (at < 0) return out;
    for (const date of Object.keys(cache.d)) {
      if (from && date < from) continue;
      if (to && date > to) continue;
      out.days++;
      const ch = cache.d[date][at];
      if (ch in out) out[ch]++;
    }
    return out;
  },
  // The series a chart reads: one entry per day in the range, oldest first.
  series(cache, from, to) {
    const out = [];
    if (!cache || !cache.d) return out;
    for (const date of Object.keys(cache.d).sort()) {
      if (from && date < from) continue;
      if (to && date > to) continue;
      const row = cache.d[date];
      let done = 0, mini = 0, scheduled = 0;
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === 'c') { done++; scheduled++; }
        else if (ch === 'm') { mini++; scheduled++; }
        else if (ch === 'p' || ch === 'f' || ch === 'n') scheduled++;
      }
      out.push({ d: date, done, mini, scheduled });
    }
    return out;
  }
};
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
const Events = {
  init() {
    StatsPanel.restoreRange();
    this.on('click', '[data-decision-days]', function () { StatsPanel.days=Number(this.dataset.decisionDays);StatsPanel.custom=null;StatsPanel.numbers=false;StatsPanel.rememberRange();StatsPanel.render(); });
    this.on('click', '[data-decision-numbers]', function () { StatsPanel.numbers=!StatsPanel.numbers;StatsPanel.render(); });
    this.on('click', '[data-decision-compare-mode]', function () {
      const mode=this.dataset.decisionCompareMode==='year'?'year':'month';
      StatsPanel.compareSel={...(StatsPanel.compareSel||{}),mode,[mode]:null};
      StatsPanel.render();
    });
    this.on('click', '[data-decision-csv]', function () {
      const cache=StatsDaily.read();
      if (cache) StatsPanel.exportStatsCsv(cache);
    });
    this.on('click', '[data-decision-image]', function () {
      const cache=StatsDaily.read();
      if (!cache) return UI.toast('لا يوجد جدول بعد. افتح السنة أولًا.','error');
      StatsPanel.shareImage(cache);
    });
    this.on('click', '[data-decision-goal-save]', function () {
      const input=document.querySelector('[data-decision-goal-target]');
      const note=document.querySelector('[data-decision-goal-note]');
      const target=Math.round(Number(input&&input.value));
      if (!Number.isInteger(target)||target<1||target>100000) {if(note){note.hidden=false;note.textContent='اكتب عددًا صحيحًا أكبر من صفر.';}return;}
      State.goal={target,setAt:DateUtils.format(new Date())};
      Storage.saveNow();
      UI.render();
    });
    this.on('click', '[data-decision-goal-clear]', function () {
      State.goal=null;
      Storage.saveNow();
      UI.render();
    });
    this.on('change', '[data-decision-compare-a], [data-decision-compare-b]', function () {
      const mode=StatsPanel.compareSel?.mode==='year'?'year':'month';
      const a=document.querySelector('[data-decision-compare-a]')?.value, b=document.querySelector('[data-decision-compare-b]')?.value;
      StatsPanel.compareSel={...(StatsPanel.compareSel||{}),mode,[mode]:{a,b}};
      const cache=StatsDaily.read();
      const slot=document.querySelector('[data-decision-compare-result]');
      if (cache&&slot) slot.innerHTML=StatsPanel.compareText(cache,mode,StatsPanel.completePeriods(cache,mode),a,b);
    });
    this.on('click', '[data-decision-table]', function () { StatsPanel.showTable=!StatsPanel.showTable;StatsPanel.render(); });
    this.on('click', '[data-decision-custom]', function () {
      if (StatsPanel.custom) StatsPanel.custom=null;
      else {const yesterday=StatsDecision.shift(DateUtils.format(new Date()),-1);StatsPanel.custom={from:StatsDecision.shift(yesterday,-29),to:yesterday};}
      StatsPanel.numbers=false;StatsPanel.render();
    });
    this.on('click', '[data-decision-apply]', function () {
      const note=document.querySelector('[data-decision-custom-note]');
      const from=document.getElementById('decisionFrom')?.value || '', to=document.getElementById('decisionTo')?.value || '';
      const say=text=>{if (note) note.textContent=text;};
      if (!ItemHistory.validDay(from) || !ItemHistory.validDay(to)) return say('اختر تاريخ البداية والنهاية.');
      if (to>=DateUtils.format(new Date())) return say('المدى ينتهي أمس، لا اليوم.');
      if (from>to) return say('تاريخ البداية بعد النهاية.');
      const days=Math.round((DateUtils.parse(to)-DateUtils.parse(from))/86400000)+1;
      if (days>StatsDaily.MAX_DAYS) return say('أقصى مدى عشر سنوات. اختر مدى أقصر.');
      StatsPanel.custom={from,to};StatsPanel.numbers=false;StatsPanel.rememberRange();StatsPanel.render();
    });
    this.on('click', '[data-decision-resume]', function () { const id=this.dataset.habitId; if (id && State.habits.some(h=>h.id===id)) UI.openDetail(id); });
    this.on('change', '#decisionHabit', function () { StatsPanel.selected=this.value;StatsPanel.render(); });
    this.on('click', '[data-habit-sort]', function () { StatsPanel.cardSort=this.dataset.habitSort;StatsPanel.render(); });
    this.on('click', '[data-habit-month]', function () {
      const id=this.dataset.habitId, step=Number(this.dataset.habitMonth);
      const cur=StatsPanel.habitMonths.get(id)||0;
      StatsPanel.habitMonths.set(id,Math.max(0,cur-step));
      StatsPanel.render();
    });
    this.on('click', '[data-habit-card] > summary', function (event) {
      event.preventDefault();
      const id=this.parentElement.dataset.habitCard;
      if (StatsPanel.openCards.has(id)) StatsPanel.openCards.delete(id); else StatsPanel.openCards.add(id);
      StatsPanel.render();
      document.querySelector('[data-habit-card="'+id+'"] > summary')?.focus({preventScroll:true});
    });
    this.on('input', '#gardenSearch', function () {Garden.query=this.value;Garden.search();});
    this.on('click', '#gardenClear', () => {const field=document.getElementById('gardenSearch');field.value=Garden.query='';field.focus();Garden.search();});
    this.on('click', '#gardenLayout', function () {Garden.list=!Garden.list;this.setAttribute('aria-pressed',String(Garden.list));document.getElementById('gardenBeds').classList.toggle('is-list',Garden.list);});
    this.on('click', '[data-garden-go]', function () {Garden.go(this.dataset);});
    this.on('click', '[data-garden-tree]', function () {Garden.openHistory(this.dataset);});
    this.on('click', '#gardenHistoryBack', () => Garden.closeHistory());
    this.on('click', '#gardenReload', () => {if (State.currentView==='garden' && Garden.reloadRequired) location.reload();});
    this.on('change', '#gardenHistoryMonth select', function () {if(Garden.history){Garden.history.month=this.value;Garden.paintHistory();}});
    document.getElementById('otherView').addEventListener('toggle', e=>{if(e.target.matches('.garden-bed')) Garden.toggleBed(e.target);},true);
    Garden.dialog().addEventListener('close', () => Garden.restoreFocus());
    window.addEventListener('storage', e=>{if(State.currentView==='garden' && (!e.key || e.key===STORAGE_KEY || e.key===ReleaseData.txn || Garden.journalKeys().includes(e.key)))Garden.render();});
    this.on('click', '[data-item-history]', function () { ItemHistory.open(this.dataset.itemHistory, this); });
    this.on('click', '#itemHistoryClose', () => ItemHistory.close());
    this.on('change', '#itemHistoryDialog input[name="itemPeriod"]', function () { if (this.checked) ItemHistory.selectPeriod(this.value); });
    this.on('change', '#itemHistoryMonth', function () {
      const session = ItemHistory.session;
      if (session?.period !== 'all' || !session.data?.all.months.has(this.value)) return;
      session.month = this.value;
      ItemHistory.paintDays();
    });
    ItemHistory.dialog()?.addEventListener('cancel', () => ItemHistory.rememberPosition());
    ItemHistory.dialog()?.addEventListener('close', () => { if (!ItemHistory.dialog().open) ItemHistory.resetAfterClose(); });
    window.addEventListener('storage', e => { if (!e.key || e.key === STORAGE_KEY || (FLEX_OPT_IN && e.key === Flex.key)) ItemHistory.refresh(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ItemHistory.refresh(); });
    this.on('click', '#fabBtn, [data-ui-quick-add]', e => UI.openEditor(null, e.target.closest('button')));
    document.addEventListener('keydown', e => UI.weeklyReviewKeys(e), true);
    document.addEventListener('keydown', e => UI.notesKeys(e), true);
    document.addEventListener('keydown', e => UI.moodKeys(e), true);
    document.addEventListener('keydown', e => UI.linkedSessionKeys(e), true);
    document.addEventListener('keydown', e => UI.packsKeys(e), true);
    document.addEventListener('keydown', e => UI.settingsKeys(e), true);
    document.addEventListener('keydown', e => UI.editorKeys(e), true);
    document.addEventListener('focusin', e => {
      if (UI.settingsInFront() && !UI.el('settingsOverlay').contains(e.target)) { UI.el('settingsClose').focus({preventScroll:true}); return; }
      const packs = UI.el('packsOverlay');
      if (packs.classList.contains('active') && !packs.contains(e.target)) UI.el('packsClose').focus({preventScroll:true});
      else if (e.target.matches('#emptyPacks, [data-flex="open-vacation"]') && e.target.matches(':focus-visible')) UI.revealHomeAction(e.target);
    });
    this.on('input', '#editorOverlay input, #editorOverlay textarea, #editorOverlay select', () => UI.editorError());
    this.on('click', '#editorOverlay .segmented-btn, #editorOverlay .weekday-btn', () => UI.editorError());
    this.on('click', '#settingsBtn', () => UI.openSettings());
    this.on('click', '#settingsClose', () => UI.closeSettings());
    this.on('click', '.settings-entry', (e) => { const b = e.target.closest('.settings-entry'); if (b) UI.openSettingsPage(b.dataset.settingsPage); });
    this.on('click', '#settingsBack', () => UI.closeSettingsPage());
    this.on('click', '#dscBackupBtn', () => UI.el('exportRow')?.click());
    this.on('click', '#sunduqExport', () => UI.el('exportRow')?.click());
    this.on('click', '#exportRow', () => {
      if(!Garden.allowData())return;
      if (Storage._locked) {UI.toast('بياناتك على هذا الجهاز من إصدار أحدث، فلا يمكن تصديرها من هنا. صدّرها من لوحة الاسترجاع في أعلى الشاشة، أو حدّث التطبيق. لم نغيّر بياناتك.','error');return;}
      try {if (STABILIZE_OPT_IN) ReleaseData.download();else Storage.exportJSON();UI.toast('تم تصدير JSON ✓', 'success');}
      catch (_) {if(_.message==='garden-data'){Garden.reportDataBlock();return;}UI.toast('تعذّر تجهيز نسخة كاملة. لم نغيّر أي بيانات.','error');}
    });
    this.on('click', '[data-p6-undo-raise]', function () {
      const h=Habits.getById(this.dataset.p6UndoRaise);
      if (STABILIZE_OPT_IN && h && StablePolicies.undoRaise(h)) {UI.toast('تم التراجع عن رفع الهدف.','success');UI.render();}
    });
    this.on('click', '#exportCsvRow', () => { if(!Garden.allowData())return; Storage.exportCSV(); UI.toast('تم تصدير CSV ✓', 'success'); });
    this.on('click', '#importRow', () => {if(Garden.allowData())this.el('importFile').click();});
    this.on('click', '#restoreLocalRow', () => {
      if (STABILIZE_OPT_IN) {ReleaseData.rollback();return;}
      const bak = localStorage.getItem(BACKUP_KEY);
      if (!bak) { UI.toast('لا توجد نسخة احتياطية محلية.', 'error'); return; }
      let n = 0, when = '';
      try { const p = JSON.parse(bak); n = (p.habits || []).length; } catch (err) { UI.toast('النسخة الاحتياطية تالفة', 'error'); return; }
      if (!confirm('استرجاع النسخة الاحتياطية المحلية (' + n + ' عادة)؟ بياناتك الحالية ستُحفظ مكانها كنسخة احتياطية.')) return;
      const cur = localStorage.getItem(STORAGE_KEY);
      try {
        localStorage.setItem(STORAGE_KEY, bak);
        if (cur !== null) localStorage.setItem(BACKUP_KEY, cur);
        Storage._locked = false; Storage.load(); Notifications.scheduleAll(); UI.render(); UI.closeSettings();
        UI.toast('تم استرجاع النسخة الاحتياطية ✓', 'success');
      } catch (err) { UI.toast('تعذّر الاسترجاع', 'error'); }
    });
    this.on('click', '#importLoopRow', () => {if(Garden.allowData())this.el('importLoopFile').click();});
    this.on('change', '#importFile', (e) => {
      const file = e.target.files[0]; if (!file) return;
      if (STABILIZE_OPT_IN) {void ReleaseData.import(file);e.target.value='';return;}
      if (COMPAT_OPT_IN) { if (window.HabitsCompat?.enabled) void window.HabitsCompat.readFile(file); e.target.value=''; return; }
      if (!confirm('الاستيراد سيستبدل كل بياناتك الحالية. سنحفظ نسخة احتياطية منها تلقائياً قبل الاستبدال. متابعة؟')) { e.target.value = ''; return; }
      Storage.importJSON(file, (ok) => {
        if (ok) { Notifications.scheduleAll(); UI.toast('تم الاستيراد بنجاح ✓ (بياناتك السابقة محفوظة كنسخة احتياطية)', 'success'); UI.render(); UI.closeSettings(); }
        else { UI.toast('فشل الاستيراد — تأكد من صحة الملف', 'error'); }
        e.target.value = '';
      });
    });
    this.on('change', '#importLoopFile', (e) => {
      const file = e.target.files; if (!file || !file.length) return;
      const names = [...file].map(f => f.name).join(' + ');
      Storage.parseLoopDB(file, (ok, count, extra, dropped, fresh, fileNames, mergedDays) => {
        e.target.value = '';
        if (ok) { ReleaseData.previewLoop(fresh, extra || 0, dropped || 0, names, mergedDays || 0); return; }
        if (extra === 'own') { UI.toast('هذا ملف تصدير «عاداتي برو» نفسه. استخدم «استيراد JSON» لاسترجاعه', 'error'); }
        else if (extra === 'dup') { UI.toast('جميع عادات الملف موجودة بالأسماء نفسها. لم تُضف أي عادة.', 'info'); }
        else if (extra === 'loop-backup') { UI.toast('تعذّر حفظ نسخة تراجع كاملة. لم نضف أي عادة.', 'error'); }
        else { UI.toast('تعذّر الاستيراد — تأكد أن الملف JSON أو CSV مُصدَّر من تطبيق Loop', 'error'); }
      });
    });
    const setting=(key,value)=>{
      if(!Garden.allowData())return false;
      const ok=Settings.patch(key,value);UI.paintPreferenceControls();
      if(!ok) UI.toast('تعذّر حفظ الإعداد. راجع القيمة الحالية وجرّب تاني.','error');
      return ok;
    };
    this.on('click','.theme-option',e=>setting('theme',e.target.closest('.theme-option').dataset.theme));
    this.on('click','#soundToggle',()=>setting('sound',!Settings.data.sound));
    this.on('click','#hapticToggle',()=>{if(setting('haptic',!Settings.data.haptic)&&Settings.data.haptic)Feedback.haptic(30);});
    this.on('click','[data-hide]',function(){const k=this.dataset.hide;setting(k,!Settings.data[k]);});
    // أزرار النسخ الثلاثة: تمرّ على صفوف المزامنة نفسها (مصدر واحد للمنطق). بلا مفتاح: النسخ يفعّل السحابة، والاسترجاع يطلب المفتاح
    // اختيار كمية من القائمة المنسدلة: يضبط قيمة اليوم على القيمة المختارة
    this.on('change', '.quant-select', function () {
      const habit = Habits.getById(this.dataset.habitId), n = Number(this.value);
      if (!habit || !isFinite(n) || n <= 0) return;
      const r = Habits.addQuant(habit, DateUtils.todayStr(), 0, n);
      if (r.justDone) { Feedback.haptic(15); Feedback.playSound('complete'); Feedback.celebrate(); }
      else if (habit.qMode === 'atMost' && r.value > habit.target) { Feedback.haptic(30); UI.toast('تجاوزت الحد الأقصى', 'error'); }
      else Feedback.haptic(8);
      UI.renderView(); UI.renderHeader();
    });
    this.on('click', '#qBackup', () => document.getElementById(Sync.get().key ? 'syncBackupRow' : 'syncEnableRow').click());
    this.on('click', '#qRestore', () => document.getElementById(Sync.get().key ? 'syncRestoreRow' : 'syncEnterRow').click());
    this.on('click', '#qLink', () => {
      if (!Sync.get().key) { UI.toast('فعّل النسخ السحابي أولاً (زر احفظ نسخة الآن)', 'info'); return; }
      document.getElementById('syncShareRow').click();
    });
    this.on('click','#riskToggle',()=>{if(setting('riskAlert',!Settings.data.riskAlert))Notifications.syncRisk();});
    if (CONNECT_OPT_IN) {
      this.on('change','#p4ReviewHabit',()=>{UI._p4Preview=null;UI.el('p4Preview').textContent='';});
      this.on('input','#p4ReviewValue',()=>{UI._p4Preview=null;UI.el('p4Preview').textContent='';UI.paintReviewTimeFace(UI.el('p4ReviewValue'));});
    }
    if (FLEX_OPT_IN) {
      this.on('change','[data-flex-mode]',function(){const h=Habits.getById(this.dataset.habitId);if (h && Flex.setMode(h,this.value)) UI.render();});
      this.on('change','#flexScope',function(){UI.el('flexTargets').hidden=this.value!=='selected';});
      this.on('click','#flexMorningSetting',function(){const on=!Flex.morningEnabled();if(Flex.setMorning(on)){UI.paintPreferenceControls();UI.render();}});
      this.on('click','[data-flex-kind]',function(){UI.flexForm().kind=this.dataset.flexKind;UI.flexRepaint();});
      this.on('click','[data-flex-picker]',function(){const f=UI.flexForm();f.picker=f.picker===this.dataset.flexPicker?'':this.dataset.flexPicker;f.month=(f.picker==='end'?f.end:f.start).slice(0,7);UI.flexRepaint();});
      this.on('click','[data-flex-month]',function(){const f=UI.flexForm();const [y,m]=f.month.split('-').map(Number);const d=new Date(y,m-1+Number(this.dataset.flexMonth),1);f.month=DateUtils.format(d).slice(0,7);UI.flexRepaint();});
      this.on('click','[data-flex-day]',function(){
        const f=UI.flexForm(),day=this.dataset.flexDay;
        if (!f.start || f.start===f.end) { if (day<f.start) { f.start=day; f.end=f.start; } else { f.end=day; } }
        else if (day<f.start) { f.start=day; }
        else { f.end=day; }
        const span=UI.flexDaysCount(f.start<DateUtils.todayStr()?DateUtils.todayStr():f.start,f.end);
        if (span>14) { UI.flexSetFeedback(`الحد ${arDigits(14)} يوم. الفترة اللي اخترتها ${arDigits(span)} يوم، فاختَر نهاية أقرب.`); f.end=f.start; }
        else UI.flexSetFeedback('');
        UI.flexRepaint();
      });
      this.on('click','[data-flex-habit]',function(){const f=UI.flexForm(),id=this.dataset.flexHabit;f.scope='selected';f.habits=f.habits.includes(id)?f.habits.filter(x=>x!==id):[...f.habits,id];if(!f.habits.length)f.scope='all';UI.flexRepaint();});
      this.on('click','[data-flex-scope-all]',function(){const f=UI.flexForm();f.scope='all';f.habits=[];UI.flexRepaint();});
      this.on('click','[data-flex-quick]',function(){
        const f=UI.flexForm(),today=DateUtils.todayStr(),what=this.dataset.flexQuick;
        if (what==='sick-today') {
          if (Flex.createVacation({kind:'sick',start:today,length:1,scope:'all',habits:[]})) {Notifications.scheduleAll();UI.render();UI.paintFlexVacation();UI.flexSetFeedback('اتسجّلت راحة النهاردة. السلاسل محفوظة والتذكيرات واقفة.');}
          else UI.flexSetFeedback('ما اتسجّلتش: فيه فترة زي دي بالفعل، أو اليوم مغطّى.');
          return;
        }
        if (what==='vacation-tomorrow') { f.kind='vacation'; f.start=Flex.shift(today,1); f.end=f.start; f.edit=''; }
        if (what==='longer') { f.edit=''; }
        f.picker='start'; f.month=f.start.slice(0,7); UI.flexRepaint(); UI.el('flexVacationForm')?.scrollIntoView({block:'center'});
      });
      this.on('submit','#flexVacationForm',function(e){
        e.preventDefault();
        const f=UI.flexForm(),days=UI.flexDaysCount(f.start,f.end);
        if (days<1||days>14) {UI.flexSetFeedback(`الحد ${arDigits(14)} يوم، والمدة المختارة ${arDigits(days)} يوم.`);return;}
        const payload={kind:f.kind,start:f.start,length:days,scope:f.scope,habits:f.habits};
        const ok=f.edit?Flex.updateVacation(f.edit,payload):Flex.createVacation(payload);
        if (!ok) {UI.flexSetFeedback(f.edit?'ما اتعدّلتش: فيه فترة بنفس التواريخ والنوع والعادات بالفعل، أو التاريخ غير صالح.':'ما اتضافتش: فيه فترة بنفس التواريخ والنوع والعادات بالفعل، أو التاريخ غير صالح.');return;}
        f.edit='';f.picker='';
        Notifications.scheduleAll();UI.render();UI.paintFlexVacation();UI.flexSetFeedback('اتحفظت الفترة.');
      });
    }
    this.on('click','#responseClose', () => RESCUE_OPT_IN?UI.dismissResponse():UI._response?.kind==='slip'?UI.saveRelapse():UI.closeResponse());
    if (RESCUE_OPT_IN) {
      this.on('click','#rescueTimer',()=>UI.toggleUrgeTimer());
      this.on('click','[data-urge-result]',function(){UI.selectUrge(this.dataset.urgeResult);});
      this.on('click','[data-rescue-reason]',function(){UI.saveUrgeNote(this.dataset.rescueReason);});
      this.on('click','#rescueNoteDone',()=>UI.saveUrgeNote());
    }
    this.on('click','#responseSave', () => { if (UI._response?.kind==='skip') UI.closeResponse(); else UI.saveRelapse(); });
    this.on('click','[data-slip-reason]', function () { UI.saveRelapse(this.dataset.slipReason); });
    this.on('click','[data-skip-reason]', function () { UI.saveSkipReason(this.dataset.skipReason); });
    this.on('click','#responseUndo', () => { const x = UI._response, h = x && Habits.getById(x.id); if (h) { if (x.kind==='skip') UI.saveSkipReason(''); else { Habits.setCompletion(h,x.d,null); delete h.relapses[x.d]; Storage.save(); } } UI.closeResponse(); });
    this.on('click', '[data-linked-session]' , function () { UI.startLinkedSession(this.dataset.linkedSession, this); });
    this.on('click', '#rtDone', () => UI.linkedDone());
    this.on('click', '#rtSkip', () => UI.linkedNext());
    this.on('click', '#rtClose', () => UI.closeLinkedSession());
    this.on('click', '#lockRow', () => { if (!Lock.supported()) { UI.toast('القفل يحتاج متصفح أحدث', 'error'); return; } Lock.open(Lock.enabled() ? 'disable' : 'set'); });
    this.on('click', '#lockOk', () => Lock.submit());
    this.on('click', '#lockCancel', () => Lock.close());
    this.on('click', '#lockForgot', () => Lock.forgot());
    this.on('keydown', '#lockInput', (e) => { if (e.key === 'Enter') Lock.submit(); });
    this.on('click', '#packsRow, #emptyPacks', function () { UI.openPacks(this); });
    this.on('click', '#packsClose', () => UI.closePacks());
    this.on('click', '[data-pack]', function () {
      if(!Garden.allowData())return;
      const n = Habits.addPack(this.dataset.pack,State.currentView==='garden');
      if(n<0) {UI.toast('تعذّر حفظ الحزمة. جرّب مرة تانية.','error');return;}
      UI.closePacks(false); UI.render(); Notifications.scheduleAll();
      UI.el('fabBtn').focus({preventScroll:true});
      UI.toast(n ? `تمت إضافة الحزمة (${uiCount(n,'habit',true)}) ✓` : 'جميع عادات الحزمة موجودة بالفعل.', n ? 'success' : 'info');
    });
    this.on('click', '#editorCancel', () => UI.closeEditor());
    this.on('click', '#editorSave', () => UI.saveEditor());
    this.on('click', '#editorBridgePreview', () => UI.previewBridge());
    this.on('click', '#editorBridgeCancel', () => UI.cancelBridge());
    this.on('click', '[data-unarchive]', function () {
      const id = this.dataset.unarchive;
      if (!HabitArchive.restore(id)) {UI.toast('تعذّر الاسترجاع. لم يتغيّر شيء.','error');return;}
      Notifications.scheduleAll(); UI.render();
      UI.toast('رجعت العادة بكل سجلها ✓', 'success');
    });
    this.on('change', '#habitDomainSelect', () => { State.formDraft.domain = UI.el('habitDomainSelect').value || DEFAULT_DOMAIN; });
    this.on('click', '#habitDomainAdd', () => UI.addCustomDomain());
    this.on('click', '#editorPurge', () => {
      if (!State.editingHabitId) return;
      const h = Habits.getById(State.editingHabitId);
      if (!h) return;
      if (!confirm('حذف نهائي: يمسح سجل هذه العادة من هذا الجهاز، وتتغيّر أرقام الإحصائيات (التوازن، الوقت المستثمر، أسباب التخطي، الالتزام الكلي). النسخ الاحتياطية القديمة والإنجازات المكتسبة ما بتتغيّر. متابعة؟')) return;
      if (!Habits.purge(h.id)) {UI.toast('تعذّر الحذف النهائي. لم نحذف شيئاً.','error');return;}
      Notifications.scheduleAll();
      UI.closeEditor(); UI.render();
      UI.toast('تم الحذف النهائي', 'info');
    });
    this.on('click', '#editorDelete', () => {
      if (State.editingHabitId && confirm('أرشفة هذه العادة؟\n\nتخرج من القائمة والتذكيرات، وتتوقف سلاسلها الحالية وأنماطها وبطاقتها وتقدّم إنجازاتها عن الحساب.\n\nيبقى سجل أيامها في أرقام المدى الطويل: توازن المجالات والوقت المستثمر وأسباب التخطي، والإنجازات المكتسبة تبقى.\n\nتقدر ترجعها من «تراجع» بعد الأرشفة.')) {
        const deletedHabit = Habits.getById(State.editingHabitId);
        if (!Habits.delete(State.editingHabitId)) {UI.toast('تعذّر حفظ سجل العادة قبل إخفائها. لم نحذف شيئاً.','error');return;}
        Notifications.scheduleAll();
        UI.closeEditor(); UI.render();
        UI.toastWithAction('تمت أرشفة العادة', 'تراجع', () => {
          if (deletedHabit) {
            HabitArchive.remove(deletedHabit.id);
            State.habits.push(deletedHabit);
            Habits._invalidateCache();
            Storage.save();
            Notifications.scheduleAll();
            UI.render();
            UI.toast('تم استرجاع العادة ✓', 'success');
          }
        });
      }
    });
    // المسودة: تُحفظ بعد كل تعديل داخل المحرر
    const editorOv = UI.el('editorOverlay');
    // Only the handle starts a dismissal gesture. Keep form scrolling native.
    const editorGrip = editorOv.querySelector('.editor-grip');
    let gripStart;
    editorGrip.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || UI._bridgeLinkBusy) return;
      gripStart = {id:e.pointerId,x:e.clientX,y:e.clientY};
      editorGrip.setPointerCapture(e.pointerId);
    });
    editorGrip.addEventListener('pointerup', e => {
      if (gripStart?.id !== e.pointerId) return;
      const down = e.clientY - gripStart.y;
      const sideways = Math.abs(e.clientX - gripStart.x);
      gripStart = null;
      if (down >= 72 && down > sideways * 2) UI.closeEditor();
    });
    editorGrip.addEventListener('lostpointercapture', () => { gripStart = null; });
    this.on('click', '#startPlanLater', () => {
      const group=UI.el('reinforceOptions');
      group.open=false;
      group.querySelector('summary').focus({preventScroll:true});
    });
    // Delegated field controls above and below update State in the document
    // listener. Reconcile the draft in a later document listener, same event.
    window.addEventListener('input', e => UI.syncEditorDraftEvent(e,editorOv));
    window.addEventListener('change', e => UI.syncEditorDraftEvent(e,editorOv));
    window.addEventListener('click', e => UI.syncEditorDraftEvent(e,editorOv));
    // ملاحظة اليوم: حفظ تلقائي أثناء الكتابة
    this.on('input', '#journalInput', () => { clearTimeout(UI._journalTimer); UI._journalTimer = setTimeout(() => UI.saveJournal(), 400); });
    this.on('input', '#dayNoteInput', function () { clearTimeout(UI._dayNoteTimer); const v=this.value; const c=UI.el('dayNoteCount'); if(c) c.innerHTML=`<bdi>${arDigits(v.length)}</bdi> من <bdi>${arDigits(DAY_NOTE_MAX)}</bdi>`; UI._dayNoteTimer=setTimeout(() => UI.setDayNote(v), 400); });
    this.on('input', '#noteEditInput', function () { const c=UI.el('noteEditCount'); if(c) c.innerHTML=`<bdi>${arDigits(this.value.length)}</bdi> من <bdi>${arDigits(DAY_NOTE_MAX)}</bdi>`; });
    this.on('input', '#noteSearch', function () { clearTimeout(UI._noteTimer); const v=this.value; UI._noteTimer=setTimeout(() => { UI._noteQuery=v; UI._noteEdit=''; UI.repaintNotes(); const s=UI.el('noteSearch'); if(s){s.focus();s.setSelectionRange(s.value.length,s.value.length);} }, 250); });
    this.on('focusin', '#dayNoteInput', function () { if (!UI._noteExpanded) { UI._noteExpanded = true; this.classList.remove('is-collapsed'); this.rows = 3; } });
    this.on('click', '[data-open-notes]', function () { UI.openNotes(this); });
    this.on('click', '[data-note-yesterday]', function () { UI.openNotes(this); UI.noteEditStart(UI.noteDay(1)); });
    this.on('click', '[data-note-today]', function () { UI.noteEditStart(UI.noteDay(0)); });
    this.on('click', '[data-note-edit]', function () { UI.noteEditStart(this.dataset.noteEdit); });
    this.on('click', '[data-note-start]', function () { UI.noteEditStart(this.dataset.noteStart); });
    this.on('click', '[data-note-save]', function () { UI.noteEditSave(this.dataset.noteSave); });
    this.on('input', '#habitNameInput', (e) => { State.formDraft.name = e.target.value; UI.paintEditorPreview(UI.el('editorFrequencySummary')?.textContent || ''); });
    this.on('input', '#unitInput', (e) => { State.formDraft.unit = e.target.value; });
    this.on('input', '#stackInput', (e) => { State.formDraft.stack = e.target.value; });
    this.on('input', '#tinyInput', (e) => { State.formDraft.tiny = e.target.value; });
    this.on('input', '#identityInput', (e) => { State.formDraft.identity = e.target.value; });
    this.on('change', '#afterSelect', (e) => { State.formDraft.after = e.target.value; });
    this.on('change', '#reminderList .reminder-time', (e) => { State.formDraft.reminders[Number(e.target.dataset.idx)] = e.target.value; });
    this.on('click', '#reminderList .reminder-remove', (e) => {
      UI.collectEditorFields();
      const i=Number(e.target.dataset.idx); State.formDraft.reminders.splice(i, 1); UI.renderEditor();
      (UI.el('reminderList').querySelector(`[data-idx="${Math.min(i,State.formDraft.reminders.length-1)}"]`) || UI.el('reminderAdd')).focus();
    });
    this.on('click', '#reminderAdd', () => {
      UI.collectEditorFields();
      if (State.formDraft.reminders.length < 6) { State.formDraft.reminders.push('08:00'); UI.renderEditor(); UI.el('reminderList').querySelector('.reminder-item:last-child input').focus(); }
    });
    this.on('click', '#multiToggle', () => { State.formDraft.multi = !State.formDraft.multi; UI.renderEditor(); });
    this.on('click', '#perDayMinus', () => { if (State.formDraft.perDay > 1) { State.formDraft.perDay--; UI.renderEditor(); } });
    this.on('click', '#perDayPlus', () => { if (State.formDraft.perDay < 20) { State.formDraft.perDay++; UI.renderEditor(); } });
    this.on('click', '#qModeSegmented .segmented-btn', (e) => { State.formDraft.qMode = e.target.dataset.qmode; UI.renderEditor(); });
    this.on('click', '#timerToggle', () => {
      State.formDraft.timer = !State.formDraft.timer;
      // المؤقت يسجّل دقائق: نضبط الوحدة والهدف المعتاد لو بقيا على الافتراضي
      if (State.formDraft.timer) { UI.collectEditorFields(); if (!State.formDraft.unit || State.formDraft.unit === 'أكواب') State.formDraft.unit = 'دقيقة'; if (State.formDraft.target === 8) State.formDraft.target = 20; }
      UI.renderEditor();
    });
    this.on('click', '#intervalMinus', () => { if (State.formDraft.intervalDays > 2) { State.formDraft.intervalDays--; UI.renderEditor(); } });
    this.on('click', '#intervalPlus', () => { if (State.formDraft.intervalDays < 60) { State.formDraft.intervalDays++; UI.renderEditor(); } });
    this.on('click', '#monthGrid .weekday-btn', (e) => {
      const day = parseInt(e.target.dataset.mday, 10);
      const arr = State.formDraft.monthDays;
      const idx = arr.indexOf(day);
      if (idx >= 0) arr.splice(idx, 1); else arr.push(day);
      arr.sort((a, b) => a - b); UI.renderEditor();
    });
    this.on('click', '#colorGrid .color-swatch', (e) => { State.formDraft.color = e.target.dataset.color; UI.renderEditor(); });
    this.on('input', '#energyInput,#triggerInput,#alternativeInput,#taperInput,#rampInput,#windowFrom,#windowTo,#checklistInput,#windowReminder', () => UI.collectEditorFields());
    this.on('click', '#habitTypeSegmented .segmented-btn', (e) => { UI.collectEditorFields(); State.formDraft.hType = e.target.dataset.htype; UI.renderEditor(); });
    this.on('click', '#styleToggle', () => {
      const picker=UI.el('stylePicker'), btn=UI.el('styleToggle'); if(!picker||!btn) return;
      const open=picker.hidden; picker.hidden=!open; btn.setAttribute('aria-expanded', String(open));
      if (open) { const active=picker.querySelector('.segmented-btn.active'); if(active) active.focus({preventScroll:true}); }
    });
    this.on('click', '#scheduleSegmented .segmented-btn', (e) => { UI.collectEditorFields(); State.formDraft.scheduleType = e.target.dataset.type; const picker=UI.el('stylePicker'); if(picker){picker.hidden=true; const t=UI.el('styleToggle'); if(t) t.setAttribute('aria-expanded','false');} UI.renderEditor(); });
    this.on('click', '#weekdayGrid .weekday-btn', (e) => {
      const btn = e.target.closest('.weekday-btn'); if (!btn) return;
      const day = parseInt(btn.dataset.day, 10); if (!Number.isInteger(day)) return;
      const arr = State.formDraft.weeklyDays;
      const idx = arr.indexOf(day);
      if (idx >= 0) arr.splice(idx, 1); else arr.push(day);
      arr.sort(); UI.renderEditor();
    });
    this.on('click', '#freqMinus', () => { if (State.formDraft.frequency > 1) { State.formDraft.frequency--; UI.renderEditor(); } });
    this.on('click', '#freqPlus', () => { if (State.formDraft.frequency < 7) { State.formDraft.frequency++; UI.renderEditor(); } });
    this.on('click', '#targetMinus', () => { if (State.formDraft.target > 1) { State.formDraft.target--; UI.renderEditor(); } });
    this.on('click', '#targetPlus', () => { if (State.formDraft.target < 999) { State.formDraft.target++; UI.renderEditor(); } });
    this.on('click', '#detailClose', () => { UI.saveJournal(); UI.closeDetail(); });
    this.on('click', '#detailEdit', () => {
      if (State.detailHabitId) {
        UI.saveJournal();
        UI.el('detailOverlay').classList.remove('active');
        const id = State.detailHabitId;
        State.detailHabitId = null;
        const opener = [...document.querySelectorAll('[data-habit-id]')].find(el => el.dataset.habitId === id && el.getClientRects().length && el.tabIndex >= 0);
        setTimeout(() => UI.openEditor(id, opener), 200);
      }
    });
    this.on('click', '#shareStreakBtn', () => {
      if (State.detailHabitId) {
        UI.saveJournal();
        const h = Habits.getById(State.detailHabitId);
        ShareImage.share(h);
      }
    });
    this.on('click', '#actionComplete', () => this.handleAction('completed'));
    this.on('click', '#actionSkip', () => this.handleAction('skipped'));
    this.on('click', '#actionSlip', () => this.handleAction('slipped'));
    this.on('click', '#actionClear', () => this.handleAction(null));
    this.on('click', '#actionPause', () => { const p = State.pendingDayAction; UI.hideActionSheet(); if (p) UI.togglePause(p.habitId); });
    this.on('click', '#detailIcs', () => { const h = Habits.getById(State.detailHabitId); if (h && Ics.download(h)) UI.toast('حمّلنا ملف التقويم. افتحه لتضيف التذكير للتقويم', 'success'); });
    this.on('click', '#installRow', () => Install.prompt());
    this.on('click', '[data-mood]', function () { UI.setMood(Number(this.dataset.mood)); });
    this.on('click', '[data-open-mood]', function () { UI.openMood(this); });
    this.on('click', '[data-mood-pick]', function () { UI.pickMood(Number(this.dataset.moodPick)); });
    this.on('click', '[data-mood-day]', function () { UI.pickMoodDay(this.dataset.moodDay); });
    this.on('click', '#moodSave', function () { UI.saveMoodDay(); });
    this.on('click', '#openWeeklyReview', function () { UI.openWeeklyReview(this); });
    this.on('input', '#responseBody .review-input', function () { UI.saveReview(this); });
    this.on('click', '#detailPause', () => { if (State.detailHabitId) UI.togglePause(State.detailHabitId); });
    this.on('click', '#editorSaveBottom', () => { if (UI.el('editorSave')) UI.el('editorSave').click(); });
    this.on('click', '#detailMore', () => {
      const m = UI.el('detailMoreMenu'); if (!m) return;
      const open = m.hidden; m.hidden = !open;
      UI.el('detailMore').setAttribute('aria-expanded', String(open));
    });
    this.on('click', '[data-detail-action]', (e) => {
      const btn = e.target.closest('[data-detail-action]'); if (!btn) return;
      const act = btn.dataset.detailAction;
      const menu = UI.el('detailMoreMenu'); if (menu) menu.hidden = true;
      const id = State.detailHabitId; const h = id && Habits.getById(id);
      if (act === 'pause') { if (id) UI.togglePause(id); return; }
      if (act === 'share') { if (h) { UI.saveJournal(); ShareImage.share(h); } return; }
      if (act === 'ics') { if (h && Ics.download(h)) UI.toast('حمّلنا ملف التقويم. افتحه لتضيف التذكير للتقويم', 'success'); return; }
      if (act === 'archive' && h) {
        if (!confirm('أرشفة هذه العادة؟\n\nتخرج من القائمة والتذكيرات، وتتوقف سلاسلها الحالية وأنماطها وبطاقتها وتقدّم إنجازاتها عن الحساب.\n\nيبقى سجل أيامها في أرقام المدى الطويل، وتقدر ترجعها من «تراجع» بعد الأرشفة.')) return;
        const deletedHabit = Habits.getById(id);
        if (!Habits.delete(id)) { UI.toast('تعذّر حفظ سجل العادة قبل إخفائها. لم نحذف شيئاً.', 'error'); return; }
        Notifications.scheduleAll(); UI.closeDetail(); UI.render();
        UI.toastWithAction('تمت أرشفة العادة', 'تراجع', () => {
          if (!deletedHabit) return;
          HabitArchive.remove(deletedHabit.id); State.habits.push(deletedHabit);
          Habits._invalidateCache(); Storage.save(); Notifications.scheduleAll(); UI.render();
          UI.toast('تم استرجاع العادة ✓', 'success');
        });
        return;
      }
    });
    this.on('click', '#detailPlanRow', () => {
      const row = UI.el('detailPlanRow'), plan = UI.el('detailPlan'); if (!row || !plan) return;
      const open = plan.style.display === 'none' || !plan.style.display;
      plan.style.display = open ? '' : 'none';
      row.setAttribute('aria-expanded', String(open));
    });
    this.on('click', '#detailOpenMap', () => {
      const btn = UI.el('detailOpenMap'), full = UI.el('detailMapFull'); if (!btn || !full) return;
      const open = full.hidden; full.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? 'اطوِ الخريطة ‹' : 'افتح الخريطة ‹';
    });
    this.on('click', '#detailBackToday', () => UI.selectDetailDay(null));
    this.on('click', '#detailHistoryRows .recent-day-row', (e) => {
      if (e.target.closest('button')) return;
      const row = e.target.closest('[data-detail-day]'); if (!row) return;
      if (row.classList.contains('before')) return;
      UI.selectDetailDay(row.dataset.detailDay === DateUtils.todayStr() ? null : row.dataset.detailDay);
    });
    this.on('click', '#detailAllHistory', () => {
      const h = Habits.getById(State.detailHabitId); if (!h) return;
      if (ItemHistory.canOpen(h)) { UI.saveJournal(); ItemHistory.open(h); }
    });
    this.on('click', '#actionCancel', () => UI.hideActionSheet());
    this.on('click', '.filter-chip', (e) => {
      State.activeFilter = e.target.closest('.filter-chip').dataset.filter;
      window.scrollTo(0, 0);
      UI.render();
    });
    this.on('click', '#sortBtn', () => UI.showSortMenu());
    this.on('click', '#frozenJump', () => { const t = document.getElementById('frozenSection'); if (!t) return; t.scrollIntoView({block:'start', behavior:'instant'}); t.setAttribute('tabindex','-1'); t.focus({preventScroll:true}); });
    this.on('click', '.sort-option', (e) => {
      State.sortMode = e.target.closest('.sort-option').dataset.sort;
      UI.hideSortMenu(); UI.render();
    });
    this.on('click', '.nav-item', (e) => {
      const view=e.target.closest('.nav-item').dataset.view;
      if(view!==State.currentView){document.body.scrollTop=0;document.scrollingElement?.scrollTo(0,0);}
      const leavingGarden=State.currentView==='garden' && view!=='garden';
      if(leavingGarden && Storage._savePending && !Storage._locked && (!Storage.matchesAppliedCore() || !Settings.matchesSaved())) Storage.saveNow();
      if (leavingGarden && !Storage._locked && (!Storage.matchesAppliedCore() || !Settings.matchesSaved())) {
        Garden.reloadRequired=true;Garden.render();UI.el('gardenReload')?.focus();return;
      }
      if (leavingGarden) {Garden.reloadRequired=false;DailyRefresh.prepareGardenExit();}
      State.currentView=view;
      if (view==='garden') window.phase1Suggestions?.setGarden(true);
      UI.renderView(!leavingGarden ? view!=='insights' : view!=='insights' && Storage.representsSavedCore());
      UI.renderHeader();
      if (leavingGarden) {
        DailyRefresh.resumeGardenWork();
        window.phase1Suggestions?.setGarden(false);
      }
    });
    const list = UI.el('habitList');
    this.attachLongPress(list, '[data-action="toggle-day"]', (cell) => {
      UI.showActionSheet(cell.dataset.habitId, cell.dataset.date);
    });
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          if (overlay.id === 'linkedSessionOverlay') { UI.closeLinkedSession(); return; }
          if (overlay.id === 'packsOverlay') { UI.closePacks(); return; }
          if (overlay.id === 'settingsOverlay') { UI.closeSettings(); return; }
          if (RESCUE_OPT_IN && overlay.id==='responseOverlay') { UI.dismissResponse();return; }
          if (overlay.id === 'detailOverlay') { UI.saveJournal(); UI.closeDetail(); return; }
          if (overlay.id === 'editorOverlay') { UI.closeEditor(); return; }
          overlay.classList.remove('active');
        }
      });
    });
    document.addEventListener('click', (e) => {
      const menu = UI.el('sortMenu');
      if (menu.classList.contains('active') && !menu.contains(e.target) && !e.target.closest('#sortBtn')) UI.hideSortMenu();
      const sheet = UI.el('dayActionSheet');
      if (sheet.classList.contains('active') && !sheet.contains(e.target) && !e.target.closest('[data-action="toggle-day"]')) UI.hideActionSheet();
    }, true);
    // تفويض النقر الرئيسي
    document.addEventListener('change', (e) => {
      const t=e.target.closest('[data-p4-change]');
      if (t && CONNECT_OPT_IN) UI.onConnected(t);
    });
    document.addEventListener('click', (e) => {
      const connected=CONNECT_OPT_IN && e.target.closest('[data-p4]');
      if (connected) {UI.onConnected(connected);return;}
      const flex=FLEX_OPT_IN && e.target.closest('[data-flex]');
      if (flex) {UI.onFlexAction(flex);return;}
      const rescue=RESCUE_OPT_IN && e.target.closest('[data-rescue]');
      if (rescue) { UI.onRescueAction(rescue);return; }
      const plan = e.target.closest('[data-action="log-mini"], [data-action="mark-window"], [data-action="show-alternative"], [data-action="log-slip"]');
      if (plan) {
        const h = Habits.getById(plan.dataset.habitId), d = DateUtils.todayStr(); if (!h) return;
        switch (plan.dataset.action) {
          case 'log-mini': if (Habits.toggleMini(h,d)) UI.render(); break;
          case 'mark-window': if (Habits.setCompletion(h, Habits.windowSlot(h).key, 'completed')) UI.render(); else UI.toast('النافذة الزمنية مغلقة الآن.','info'); break;
          case 'show-alternative': UI.openResponse(h,'alternative'); break;
          case 'log-slip': if (Habits.getCompletion(h,d) !== 'slipped') Habits.setCompletion(h,d,'slipped'); UI.openResponse(h,'slip',d); break;
        }
        return;
      }
      const reviveBtn = e.target.closest('[data-action="revive-frozen"]');
      if (reviveBtn) { UI.reviveFrozen(reviveBtn.dataset.habitId); return; }
      const dayCell = e.target.closest('[data-action="toggle-day"]');
      if (dayCell) {
        const habitId = dayCell.dataset.habitId;
        const dateStr = dayCell.dataset.date;
        const habit = Habits.getById(habitId); if (!habit) return;
        const date = DateUtils.parse(dateStr);
        if (date > new Date() && !DateUtils.isToday(date)) { UI.toast('لا يمكن تفعيل يوم مستقبلي', 'error'); return; }
        if (Habits.dayState(habit, dateStr) === 'before') { UI.toast('هذا اليوم قبل إنشاء العادة', 'error'); return; }
        if (habit.hType === 'quant') { if (Habits.tapQuant(habit, dateStr)) { Feedback.haptic(10); } UI.render(); return; }
        if (Habits.isMulti(habit)) {
          Habits.toggle(habit, dateStr);
          const n = Habits.logCount(habit, dateStr);
          Feedback.haptic(15); Feedback.playSound('complete');
          UI.toast(n === 1 ? 'تم التسجيل ✓' : `سُجّلت المرة ${n} ✓ (اضغط مطوّلاً للتراجع)`, 'success');
          UI.render();
          return;
        }
        Habits.toggle(habit, dateStr);
        const wasCompleted = Habits.isCompletedToday(habit) && DateUtils.isToday(date);
        if (wasCompleted) { Feedback.haptic(15); Feedback.playSound('complete'); }
        else { Feedback.haptic(8); Feedback.playSound('undo'); }
        UI.render();
        return;
      }
      const focusToggle = e.target.closest('[data-action="focus-toggle"]');
      if (focusToggle) {
        const habit = Habits.getById(focusToggle.dataset.habitId);
        if (habit && Habits.isMulti(habit) && Habits.isCompletedToday(habit)) {
          UI.toast('اليوم مكتمل. استخدم + لتسجيل مرة أخرى أو − للتراجع', 'info');
        } else if (habit) {
          const activeDay=STABILIZE_OPT_IN && habit.hType==='window'?StablePolicies.windowDay(habit,new Date()):DateUtils.todayStr();
          if (habit.hType === 'quant') UI.quantCompleteToggle(habit, activeDay); else Habits.toggle(habit, activeDay);
          const done = Habits.isDoneOn(habit,activeDay);
          if (done) { Feedback.haptic(15); Feedback.playSound('complete'); }
          else { Feedback.haptic(8); Feedback.playSound('undo'); }
          if (STABILIZE_OPT_IN) UI.render();else {UI.renderView();UI.renderHeader();}
        }
        return;
      }
      const chk = e.target.closest('[data-action="check-item"]');
      if (chk) {
        const habit = Habits.getById(chk.dataset.habitId);
        const inSheet = chk.closest('#detailOverlay');
        const day = (inSheet && State.detailDay) || DateUtils.todayStr();
        const r = habit && Habits.toggleItem(habit, day, chk.dataset.itemId);
        if (r) {
          if (r.justDone) { Feedback.haptic(15); Feedback.playSound('complete'); Feedback.celebrate(); } else Feedback.haptic(8);
          UI.renderView(); UI.renderHeader();
        }
        return;
      }
      const quantAdd = e.target.closest('[data-action="quant-add"]');
      if (quantAdd) {
        const habit = Habits.getById(quantAdd.dataset.habitId);
        if (habit) {
          const todayStr = DateUtils.todayStr();
          let r;
          r = Habits.addQuant(habit, todayStr, Number(quantAdd.dataset.delta));
          if (r.justDone) { Feedback.haptic(15); Feedback.playSound('complete'); Feedback.celebrate(); }
          else if (habit.qMode === 'atMost' && r.value > habit.target) { Feedback.haptic(30); UI.toast('تجاوزت الحد الأقصى', 'error'); }
          else Feedback.haptic(8);
          UI.renderView(); UI.renderHeader();
        }
        return;
      }
      const tplBtn = e.target.closest('[data-template]');
      if (tplBtn) { UI.applyTemplate(tplBtn.dataset.template); return; }
      const unitBtn = e.target.closest('[data-unit-preset]');
      if (unitBtn) { UI.collectEditorFields(); State.formDraft.unit = unitBtn.dataset.unitPreset; UI.renderEditor(); return; }
      const quantInc = e.target.closest('[data-action="quant-inc"]');
      if (quantInc) {
        const habit = Habits.getById(quantInc.dataset.habitId);
        if (habit) {
          const todayStr = DateUtils.todayStr();
          const cur = Habits.getCompletion(habit, todayStr);
          const v = typeof cur === 'number' ? cur : 0;
          const wasDone = Habits.quantDone(habit, cur);
          Habits.setQuantValue(habit, todayStr, v + 1);
          if (habit.qMode === 'atMost') { if (v + 1 > habit.target) { Feedback.haptic(30); UI.toast('تجاوزت الحد الأقصى', 'error'); } else Feedback.haptic(8); }
          else if (!wasDone && v + 1 >= habit.target) { Feedback.haptic(15); Feedback.playSound('complete'); Feedback.celebrate(); }
          else { Feedback.haptic(8); }
          UI.renderView(); UI.renderHeader();
        }
        return;
      }
      const quantDec = e.target.closest('[data-action="quant-dec"]');
      if (quantDec) {
        const habit = Habits.getById(quantDec.dataset.habitId);
        if (habit) {
          const todayStr = DateUtils.todayStr();
          const cur = Habits.getCompletion(habit, todayStr);
          const v = typeof cur === 'number' ? cur : 0;
          // على الأكثر: النزول من 0 يمسح التسجيل (الصفر نفسه تسجيل ناجح)
          Habits.setQuantValue(habit, todayStr, (habit.qMode === 'atMost' && typeof cur === 'number' && v === 0) ? -1 : Math.max(0, v - 1));
          Feedback.haptic(8);
          UI.renderView(); UI.renderHeader();
        }
        return;
      }
      const logAdd = e.target.closest('[data-action="log-add"]');
      if (logAdd) {
        const habit = Habits.getById(logAdd.dataset.habitId);
        if (habit) {
          const dateStr = logAdd.dataset.date || DateUtils.todayStr();
          const before = Habits.logCount(habit, dateStr);
          if (Habits.addLog(habit, dateStr)) {
            Feedback.haptic(15); Feedback.playSound('complete');
            if (before < habit.perDay && Habits.logCount(habit, dateStr) >= habit.perDay && dateStr === DateUtils.todayStr()) Feedback.celebrate();
          }
          if (State.detailHabitId) UI.openDetail(habit.id); else { UI.renderView(); UI.renderHeader(); }
        }
        return;
      }
      const logUndo = e.target.closest('[data-action="log-undo"]');
      if (logUndo) {
        const habit = Habits.getById(logUndo.dataset.habitId);
        if (habit) {
          const dateStr = logUndo.dataset.date || DateUtils.todayStr();
          if (Habits.removeLog(habit, dateStr)) { Feedback.haptic(8); Feedback.playSound('undo'); }
          if (State.detailHabitId) UI.openDetail(habit.id); else { UI.renderView(); UI.renderHeader(); }
        }
        return;
      }
      const timerBtn = e.target.closest('[data-action="timer-toggle"]');
      if (timerBtn) {
        const habit = Habits.getById(timerBtn.dataset.habitId);
        if (habit) {
          const r = Habits.timerToggle(habit);
          Feedback.haptic(12);
          if (r && r.added === 0) UI.toast(`أقل من ${r.label}، لم تُسجّل أي كمية.`, 'info');
          else if (r && r.added) UI.toast(`سُجّلت ${r.added} ${r.label} ✓`, 'success');
          UI.render();
        }
        return;
      }
      const detailTrigger = e.target.closest('[data-action="open-detail"]');
      if (detailTrigger) { UI.openDetail(detailTrigger.dataset.habitId,detailTrigger); return; }
      const statusBtn = e.target.closest('[data-action="set-status"]');
      if (statusBtn) {
        const habitId = statusBtn.dataset.habitId;
        const dateStr = statusBtn.dataset.date;
        const newStatus = statusBtn.dataset.status;
        const habit = Habits.getById(habitId); if (!habit) return;
        const current = Habits.getCompletion(habit, dateStr);
        // إصلاح: العادات الكمية تُخزَّن رقمًا وليس نص 'completed'
        // (تخزين النص كان يكسر شرط الإكمال وحساب القوة والسلسلة)
        if (habit.hType === 'quant' && newStatus === 'completed') {
          UI.quantCompleteToggle(habit, dateStr);
        } else {
          if (!Habits.setCompletion(habit, dateStr, current === newStatus ? null : newStatus)) { UI.toast('سجّل داخل وقت النافذة','info'); return; }
          if (newStatus === 'slipped' && current !== 'slipped') { UI.openResponse(habit,'slip',dateStr); return; }
        }
        Feedback.haptic(15);
        UI.openDetail(habitId);
        return;
      }
    });
    // لوحة المفاتيح: Enter/Space يفعّلان الأزرار المخصصة (بطاقة، خلية يوم، تركيز). الأسهم تتنقل بين أيام البطاقة
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      if (!t || !t.matches || e.altKey || e.ctrlKey || e.metaKey) return;
      const custom = t.matches('[role="button"][data-action], .focus-checkbox[role="checkbox"], .settings-row[role="button"]');
      if (!custom) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const hid = t.dataset.habitId, dt = t.dataset.date, act = t.dataset.action;
        t.click();
        // الرسم يُعاد بعد النقر: نعيد التركيز لنفس العنصر
        const sel = `[data-action="${act}"][data-habit-id="${hid}"]` + (dt ? `[data-date="${dt}"]` : '');
        const again = document.querySelector(sel);
        if (again && !document.querySelector('.modal-overlay.active')) again.focus();
        return;
      }
      if (t.classList.contains('day-cell') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        const grid = t.parentElement;
        const cells = [...grid.querySelectorAll('.day-cell')];
        const rtl = getComputedStyle(grid).direction === 'rtl';
        let i = cells.indexOf(t);
        if (e.key === 'Home') i = 0; else if (e.key === 'End') i = cells.length - 1;
        else i += ((e.key === 'ArrowLeft') !== rtl) ? -1 : 1;
        i = Math.max(0, Math.min(cells.length - 1, i));
        e.preventDefault();
        cells.forEach(c => c.setAttribute('tabindex', '-1'));
        cells[i].setAttribute('tabindex', '0'); cells[i].focus();
      }
    });
    document.addEventListener('keydown', (e) => {
      // The native history dialog owns Escape, not an underlying details view.
      if (ItemHistory.dialog()?.open || Garden.dialog()?.open) return;
      // Escape belongs to the topmost native local-data dialog, not its settings parent.
      if (e.key==='Escape' && UI.el('p6DataPreview')?.open && ReleaseData.staged?.localOpener) return;
      if (UI.keepResponseFocus(e)) return;
      if (RESCUE_OPT_IN && e.key==='Escape' && UI.el('responseOverlay').classList.contains('active')) { UI.dismissResponse();return; }
      if (e.target.matches('input, textarea')) return;
      if (State.currentView==='garden' && (e.metaKey || e.ctrlKey) && e.key==='n') return;
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') { e.preventDefault(); UI.openEditor(null); }
      if (e.key === 'Escape') {
      if (UI.el('responseOverlay').classList.contains('active')) { UI._response?.kind === 'slip' ? UI.saveRelapse() : UI.closeResponse(); return; }
        const anyOpen = document.querySelector('.modal-overlay.active');
        // إصلاح: حفظ الملاحظة قبل الإغلاق بـ Escape وإعادة ضبط الحالة
        if (UI.el('detailOverlay').classList.contains('active')) UI.saveJournal();
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
        State.detailHabitId = null; State.editingHabitId = null;
        UI.hideSortMenu(); UI.hideActionSheet();
        if (anyOpen) UI.render();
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
    if (Habits.dayState(habit, dateStr) === 'before') { UI.toast('هذا اليوم قبل إنشاء العادة', 'error'); UI.hideActionSheet(); return; }
    const current = Habits.getCompletion(habit, dateStr);
    // إصلاح: نفس حماية العادات الكمية في قائمة إجراءات اليوم
    if (Habits.isMulti(habit) && status === 'completed') {
      // العادة المتعددة: زر الإكمال في القائمة يتراجع عن آخر تسجيل، أو يسجّل لو لا يوجد
      if (Habits.logCount(habit, dateStr)) Habits.removeLog(habit, dateStr); else Habits.addLog(habit, dateStr);
    } else if (habit.hType === 'quant' && status === 'completed') {
      UI.quantCompleteToggle(habit, dateStr);
    } else {
      if (!Habits.setCompletion(habit, dateStr, current === status ? null : status)) { UI.toast('سجّل داخل وقت النافذة','info'); UI.hideActionSheet(); return; }
      if (status === 'slipped' && current !== 'slipped') { UI.hideActionSheet(); UI.openResponse(habit,'slip',dateStr); return; }
    }
    Feedback.haptic(15);
    if (status === 'skipped' && current !== 'skipped') {
      UI.hideActionSheet(); UI.render(); UI.openSkipReason(habit, dateStr);
      const left = Habits.restLeft(habit, dateStr);
      if (Habits.dayState(habit, dateStr) === 'rest') UI.toast(left > 0 ? `يوم راحة مخطط، سلسلتك محفوظة (بقي ${left === 2 ? 'يومان' : 'يوم'} مجاني)` : 'يوم راحة مخطط، سلسلتك محفوظة. لم يتبقَّ لك يوم راحة مجاني هذا الأسبوع.', 'info');
      else UI.toast('انتهت أيام الراحة المجانية (يومان كل 6 أيام)، فيُحسب اليوم فائتاً', 'info');
    }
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
        if (navigator.vibrate) { try { navigator.vibrate(20); } catch(err) {} }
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

// حفظ فوري عند إخفاء/إغلاق الصفحة (حماية من فقدان البيانات مع الحفظ المؤجل)

/* ============================================================
08 - الإقلاع: الحفظ عند الإغلاق، تغيّر اليوم، رسائل عامل الخدمة، تسجيل PWA
============================================================ */
// حفظ فوري عند الإخفاء/الإغلاق: نكتب ملاحظة الجورنال وحقول المحرر المفتوحين ثم نحفظ البيانات
function flushPending() {
  try {
    if (UI.el('detailOverlay').classList.contains('active')) UI.saveJournal();
    if (UI.el('editorOverlay').classList.contains('active')) UI.syncEditorDraft();
  } catch (e) {}
  // Exit can flush a queued edit, never serialize a clean tab or mirror a preference click.
  if (Storage._savePending) Storage.saveNow();
}
window.addEventListener('beforeunload', flushPending);
window.addEventListener('pagehide', flushPending);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushPending(); });
// يكشف الأجزاء التي تحتاجها وحدة المزامنة (sync.js) فقط
const DailyRefresh = {
  day:DateUtils.todayStr(),
  remindersDue:false,
  windowDue:false,
  observeDate() {
    const today=DateUtils.todayStr();
    if (today===this.day) return false;
    this.day=today;
    if (FLEX_OPT_IN) Habits._invalidateCache(); // memory only, including while in Garden
    return true;
  },
  prepareGardenExit() {
    // A tab may leave just after midnight, before its periodic check runs.
    if (this.observeDate()) this.remindersDue=true;
    if (STABILIZE_OPT_IN) {
      // An old Garden timer must not switch into write-capable Home rendering.
      clearTimeout(StablePolicies.windowTimer);StablePolicies.windowTimer=null;
      this.windowDue=true;
    }
  },
  resumeGardenWork() {
    if ((!this.remindersDue && !this.windowDue) || !Storage.representsSavedCore()) return;
    // Renew local reminders even during a long Garden visit, without maintenance.
    if (this.windowDue && State.currentView!=='garden') {StablePolicies.armWindowClock();this.windowDue=false;}
    if (this.remindersDue) {Notifications.scheduleAll();this.remindersDue=false;}
  },
  check() {
    if (!this.observeDate()) {
      if (State.currentView==='garden' && Garden.clockKey()!==Garden.renderedClock) UI.renderGardenView();
      this.resumeGardenWork();return;
    }
    if (State.currentView==='garden') {
      this.remindersDue=true;
      UI.renderGardenView();
      this.resumeGardenWork();
      return;
    }
    UI.render();ItemHistory.refresh();Notifications.scheduleAll();
    this.remindersDue=false;this.windowDue=false;
  }
};
const checkCalendarDay=()=>{try {DailyRefresh.check();Notifications.syncRisk();} catch (_) {}};
setInterval(checkCalendarDay,30000);
document.addEventListener('visibilitychange',checkCalendarDay);
window.addEventListener('focus',()=>Notifications.syncRisk());
window.addEventListener('pageshow',e=>{if(e.persisted && State.currentView==='garden') UI.renderGardenView();});
window.addEventListener('storage',e=>{
  if (!e.key || [STORAGE_KEY,SETTINGS_KEY,Settings.choiceKey('riskAlert'),Settings.resetKey].includes(e.key)) Notifications.syncRisk();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (ev) => {
  if (ev.data && ev.data.type === 'push-resubscribe' && window.HabitsPush) { try { window.HabitsPush.sync().catch(() => {}); } catch (e) {} }
  if (ev.data && ev.data.type === 'sw-updated') UI.toast('تم تحديث التطبيق. أعد فتحه لتفعيل التحديث', 'info');
});
document.addEventListener('DOMContentLoaded', () => {
  const el = document.getElementById('offlineState'); if (!el) return;
  const upd = async () => { let ok = false; try { const r = await navigator.serviceWorker.getRegistration(); ok = !!(r && r.active) && !!(await caches.keys()).length; } catch (e) {} el.textContent = ok ? 'مُفعّل' : 'غير مفعّل'; };
  upd(); setTimeout(upd, 3000);
});
// Read-only projection for the synthetic phase-1 fixtures. Never exposed in a
// production build: it exists only behind the loopback test flag.
const StatsEngine = {
  projection(options={}) {
    const today=DateUtils.format(new Date());
    const through=ItemHistory.validDay(options.to)?options.to:StatsDecision.shift(today,-1);
    const from=ItemHistory.validDay(options.from)?options.from:StatsDecision.shift(through,-29);
    const days=Math.round((DateUtils.parse(through)-DateUtils.parse(from))/86400000)+1;
    if (!(days>=1 && days<=90)) return null;
    const s=StatsPanel.snapshot();
    const subjects=Array.isArray(options.habitIds)?s.subjects.filter(x=>options.habitIds.includes(x.h.id)):s.subjects;
    const base={now:Date.now(),today,days,end:StatsDecision.shift(through,1),includeOpen:through===today,subjects,flex:s.flex||{},connected:s.connected||{},rescue:s.rescue||{}};
    const model=StatsDecision.build(base);
    // Phase 3 reads the same model plus the journals it needs: the mood entries,
    // the per-habit life records and the leave journal. Read once here, never
    // written, so every pattern block sees the same snapshot as the figures.
    model.subjectsList=s.subjects.map(x=>({h:x.h,life:x.life}));
    model.moods=State.moods;
    model.flex=s.flex||{};
    const previous=StatsDecision.build({...base,end:model.from});
    const o=StatsDecision.overview(model,previous,{weekdayNames:WEEKDAY_LABELS});
    const last=o.rows.at(-1), lastDay=last?o.dayOf.get(last.d):null;
    const best=Habits.bestStreakAcross();
    return {from:o.from,to:o.to,days:o.days,rows:o.rows.map(r=>({d:r.d,counts:{...r.counts},neutral:r.neutral,preborn:r.preborn||0})),
      counts:{...o.counts},adherence:{done:o.adherence.done,scheduled:o.adherence.scheduled,mini:o.adherence.mini,pct:o.adherence.pct,delta:o.adherence.delta,prev:o.adherence.prev?{done:o.adherence.prev.done,scheduled:o.adherence.prev.scheduled,mini:o.adherence.prev.mini,pct:o.adherence.prev.pct}:null},
      coverage:{provenDays:o.provenHabitDays,totalDays:o.habitDays,proven:o.proven,assumed:o.assumed||0,unanchored:o.unanchored||0,excludedDays:o.excludedHabitDays},habitCount:o.habitCount||0,
      avgDaily:o.dailyScore,scoredDays:o.scoredDays,perfectDays:o.perfect.count,perfectRun:o.perfect.bestRun,
      bestStreak:best.best,currentStreak:best.current,
      weekdays:o.weekdays,best:o.best,worst:o.worst,weeks:o.weeks,neutral:o.neutral,gap:o.gap,comeback:o.comeback,
      sentence:o.sentence,enough:o.enough,
      today:{scheduled:lastDay?lastDay.scheduled:0,done:lastDay?lastDay.done:0,rest:lastDay?lastDay.neutral:0,pending:lastDay?lastDay.scheduled-lastDay.done:0}};
  }
};
const statsFixture=location.hostname==='127.0.0.1' && window.__habitsStatsFixture===true;
if (statsFixture) window.StatsEngine=StatsEngine;
window.HabitsApp = { ...(statsFixture?{readStatsDecision:()=>structuredClone(StatsPanel.get()),readStatsCards:()=>structuredClone(StatsPanel.cardData(StatsPanel.get())),readHabitYear:id=>{const y=StatsPanel.habitYear(id),h=y&&y.byHabit.get(id);return h?{born:h.born,today:y.today,states:Object.fromEntries(h.states)}:null;},statsYearBuilds:()=>StatsPanel.yearBuilds,statsYearBuildMs:()=>StatsPanel.yearBuildMs,statsCsv:()=>{const c=StatsDaily.read();return c?StatsPanel.statsCsv(c):null;},readDaily:()=>{const c=StatsDaily.read();return c?{days:Object.keys(c.d).length,from:c.from,to:c.to,counts:StatsDaily.counts(c,c.from,c.to),bytes:StatsDaily.size(),stamp:c.fp}:null;},dailyBytes:()=>StatsDaily.size(),dailyClear:()=>StatsDaily.clear(),dailySource:()=>StatsDaily.hash(StatsDaily.source(StatsPanel.snapshot(),DateUtils.format(new Date()))),dailyStamp:()=>StatsDaily.hash(StatsDaily.source(StatsPanel.snapshot(),DateUtils.format(new Date())))}:{}), ...(STABILIZE_OPT_IN ? {ReleaseData,StablePolicies,Analytics} : {}), ...(TRACKS_OPT_IN ? {TrustedBadges,LegacyTrackMap} : {}), ...(CONNECT_OPT_IN ? {Connect} : {}), ...(FLEX_OPT_IN ? {Flex} : {}), ...(RESCUE_OPT_IN ? {Rescue} : {}), State, Storage, UI, Lock, Ics, Install, Notifications, Habits, Achievements, DateUtils, STORAGE_KEY, BACKUP_KEY, SCHEMA_VERSION };
Object.defineProperty(window.HabitsApp, 'isolatedQuantitySlice', {get:()=>QuantitySlice.enabled()?QuantitySlice:undefined});

/* DOMContentLoaded: التهيئة الأولى */
window.addEventListener('DOMContentLoaded', function() {
  const loadingEl = document.getElementById('app-loading');
  if (loadingEl) {
    loadingEl.style.opacity = '0';
    loadingEl.style.transition = 'opacity 0.3s ease';
    setTimeout(() => loadingEl.remove(), 300);
  }
  if (STABILIZE_OPT_IN) {ReleaseData.recoverInterrupted();ReleaseData.init();}
  Settings.recoverMirror();
  Settings.load();
  Settings.apply();
  if (!Storage._locked) Storage.load();
  Install.init();
  Events.init();
  window.phase1Suggestions = Phase1.start(window.HabitsApp);
  (function(){ const nav = document.querySelector('.bottom-nav'); if (!nav) return; const size = () => document.documentElement.style.setProperty('--app-nav-height', Math.ceil(nav.getBoundingClientRect().height) + 'px'); size(); if (window.ResizeObserver) new ResizeObserver(size).observe(nav); window.addEventListener('resize', size); })();
  (function(){ const mq = window.matchMedia('(orientation: landscape) and (max-height: 500px)'); let last = 0; const top = () => Math.max(document.body.scrollTop, window.scrollY, document.scrollingElement ? document.scrollingElement.scrollTop : 0); const on = () => { if (!mq.matches) { document.body.classList.remove('header-hidden'); return; } const y = top(); if (y > 60 && y > last + 4) document.body.classList.add('header-hidden'); else if (y < last - 4 || y <= 60) document.body.classList.remove('header-hidden'); last = y; }; document.addEventListener('scroll', on, {passive:true, capture:true}); mq.addEventListener?.('change', on); document.addEventListener('focusin', e => { if (e.target.closest?.('.header')) document.body.classList.remove('header-hidden'); }); })();
  (function(){ const hd=document.querySelector('.header'); if(!hd) return; const set=()=>document.documentElement.style.setProperty('--header-h', Math.ceil(hd.getBoundingClientRect().height)+8+'px'); set(); if (window.ResizeObserver) new ResizeObserver(set).observe(hd); window.addEventListener('resize', set); })();
  UI.render();
  // Stage 5: every build from 1.0.34 on carries the recovery panel, so a profile
  // from a newer version is never a dead end that only looks like an empty app.
  // A panel that fails must never leave the app half-booted: boot finishes, and
  // the failure is logged rather than swallowed into a blank screen.
  try { Recovery.start(); } catch (err) { console.error('تعذّر عرض لوحة الاسترجاع:', err); }
  UI.restoreDrafts();
  Notifications.scheduleAll();
  // Only the Phase 6 loopback proof registers a local offline worker.
  UI.handleLaunchParams();
  UI.riskToast();
  if (!COMPAT_OPT_IN) UI.backupNudge();
  Lock.guard();
  // Fixture-only bridge for the browser QA suites: inert unless the page sets
  // the flag before boot. It exposes reads and the merge the sync path uses, so a
  // test can drive the real function without a live sync key.
  if (window.__habitsPhase4Fixture === true) {
    window.__habitsPhase4 = {
      snapshot: () => ReleaseData.snapshot(),
      text: rec => ReleaseData.text(rec),
      parse: text => ReleaseData.parse(text),
      apply: (before, next) => ReleaseData.apply(before, next),
      merge: (local, remote, ancestor) => ReleaseData.merge(local, remote, ancestor),
      markers: list => Storage.markers(list),
      goneIds: list => Storage.goneIds(list),
      state: () => ({habits: State.habits.map(h => h.id), deleted: State.deleted, archive: State.archive.map(a => a.id), domains: State.domains, dayNotes: State.dayNotes}),
      purge: id => Habits.purge(id),
      archive: id => Habits.delete(id),
      validateFile: raw => {try {ReleaseData.validate(raw); return 'ok';} catch (e) {return e.message;}}
    };
  }
  window.__booted = true;
  document.addEventListener('visibilitychange', () => Lock.onVisibility());
});
// حالات الضغط والاختيار للقراءة بالتقنيات المساعدة: تُحدَّث بعد كل نقرة
function syncAria() {
  document.querySelectorAll('.filter-chip, .segmented-btn, .theme-option, .weekday-btn, .color-swatch, .sort-option').forEach(el => {
    const on = el.classList.contains('active') || el.classList.contains('selected');
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  ['soundToggle', 'hapticToggle', 'riskToggle', 'multiToggle', 'timerToggle'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('aria-checked', el.classList.contains('on') ? 'true' : 'false');
  });
  document.querySelectorAll('.nav-item').forEach(el => {
    el.setAttribute('aria-selected', el.classList.contains('active') ? 'true' : 'false');
  });
}
document.addEventListener('click', () => setTimeout(syncAria, 0));
syncAria();

// A count can be drawn a frame after the view was swept (a deferred card, a
// toast, a second pass). Watching the tree keeps the numeral system single
// without every renderer having to remember it.
if (typeof MutationObserver !== 'undefined' && document.body) {
  let digitSweepQueued = false;
  new MutationObserver(() => {
    if (digitSweepQueued) return;
    digitSweepQueued = true;
    queueMicrotask(() => { digitSweepQueued = false; localizeDigits(document.body); snapType(document.body); });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

// Service worker registration is deliberately disabled in this isolated build.

})();
