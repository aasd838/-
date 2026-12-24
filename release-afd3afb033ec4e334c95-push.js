/* عاداتي برو — تذكيرات Web Push حقيقية (تعمل والتطبيق مغلق) */
(() => {
const { State, Storage, UI, Notifications, Habits, DateUtils } = window.HabitsApp;
const Push = {
  BASE: 'https://habits-pro-sync.mohamedawadnv.workers.dev',
  FLAG: 'loopHabitTracker.push',
  _t: null,
  supported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
  standalone() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },
  isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  active() { return localStorage.getItem(this.FLAG) === '1'; },
  b64(s) { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); },
  key() { try { return (JSON.parse(localStorage.getItem('loopHabitTracker.sync')) || {}).key; } catch (e) { return null; } },
  ensureKey() {
    let k = this.key();
    if (!k) { const S = window.HabitsSync; k = S.newKey(); S.set(Object.assign(S.get(), { key: k })); S.render(); }
    return k;
  },
  reminders() {
    const today = DateUtils.todayStr();
    const out = [];
    // الخادم يفهم أيام الأسبوع فقط. جداول «كل N أيام» و«أيام الشهر» تبقى تذكيراتها محلية (والتطبيق مفتوح)
    // حتى لا يصل إشعار في يوم غير مجدول
    State.habits.filter(h => Habits.reminderTimes(h).length && !Habits.isPaused(h) && h.schedule.type !== 'interval' && h.schedule.type !== 'monthdays').forEach(h => {
      Habits.reminderTimes(h).forEach((time, i) => {
        out.push({
          id: i === 0 ? String(h.id) : String(h.id) + '_r' + i, name: h.name, time,
          days: h.schedule && h.schedule.type === 'weekly' ? h.schedule.days : null,
          done: Habits.isDoneOn(h, today) ? today : null
        });
      });
    });
    return out;
  },
  async call(method, path, body, tries) {
    for (let i = 0; i < (tries || 1); i++) {
      try { return await this.once(method, path, body); }
      catch (e) { if (i === (tries || 1) - 1 || /^http4/.test(String(e.message))) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); }
    }
  },
  async once(method,path,body){
    const k=this.key();
    if(path==='/push'&&method==='PUT'){path='/push/save';method='POST';}
    const headers={'Content-Type':'text/plain'};if(k)headers['X-Habits-Key']=k;
    const r=await fetch(this.BASE+path,{method,headers,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',body:body?JSON.stringify(body):undefined});
    if(!r.ok)throw Error('http'+r.status);return r.json();
  },
  async sync() {
    if(window.HabitsReleaseSync.pendingLocal()||Storage._locked)throw Error('migration-pending');
    if (!(this.active() || this._enabling) || !this.key()) return;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && 'Notification' in window && Notification.permission === 'granted') {
      // الاشتراك انتهى أو اتلغى: نعيد الاشتراك تلقائياً
      try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this.b64(this.VAPID_PUB) }); } catch (e) { if (!this._subWarned) { this._subWarned = true; UI.toast('تعذّرت إعادة اشتراك التذكيرات الخلفية. افتح الإعدادات وفعّلها من جديد', 'error'); } }
    }
    if (!sub) return;
    await this.call('PUT', '/push', { subscription: sub.toJSON(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, reminders: this.reminders() }, 3);
    this.ok = true;
    if (this._enabling) { localStorage.setItem(this.FLAG, '1'); this._enabling = false; }
  },
  later() { clearTimeout(this._t); this._t = setTimeout(() => this.sync().catch(() => {}), 3000); },
  async enable() {
    if(window.HabitsReleaseSync.pendingLocal()||Storage._locked){UI.toast('راجع بيانات النسخة القديمة أولاً. لم تتغيّر إعدادات التذكيرات.','error');return;}
    if (this.isIOS() && !this.standalone()) { UI.toast('على الآيفون: افتح التطبيق من أيقونته في الشاشة الرئيسية (مشاركة ← إضافة إلى الشاشة الرئيسية) ثم فعّل التذكيرات', 'error'); return; }
    if (!this.supported()) { UI.toast('هذا المتصفح لا يدعم التذكيرات الخلفية', 'error'); return; }
    let perm;try{perm=await Notification.requestPermission();}catch{UI.toast('تعذّر طلب إذن الإشعارات. راجع أذونات هذا التطبيق.','error');return;}
    if (perm !== 'granted') { UI.toast('لم يتم السماح بالإشعارات', 'error'); return; }
    let step = '';
    try {
      step = 'key'; this.ensureKey();
      step = 'sw'; const reg = await navigator.serviceWorker.ready;
      step = 'vapid'; const pk = { key: this.VAPID_PUB };
      step = 'subscribe'; let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this.b64(pk.key || pk.publicKey) });
      step = 'save'; this._enabling = true;
      try { await this.sync(); Notifications.cancelAll(); }
      catch (e) {
        this.render();
        UI.toast('تم الاشتراك لكن تعذّر الحفظ على الخادم (' + (e && e.message || '') + ')، سنعيد المحاولة تلقائياً', 'error');
        let n = 0;
        const retry = () => this.sync().then(() => { Notifications.cancelAll(); this.render(); UI.toast('تم حفظ التذكيرات على الخادم ✓', 'success'); }).catch(() => {
          if (++n >= 6) { this._enabling = false; localStorage.removeItem(this.FLAG); this.render(); Notifications.scheduleAll(); UI.toast('تعذّر حفظ التذكيرات على الخادم. أعدنا تشغيل التذكيرات المحلية. جرّب التفعيل مرة أخرى لاحقاً.', 'error'); return; }
          setTimeout(retry, 20000);
        });
        setTimeout(retry, 8000);
        return;
      }
      this.render();
      UI.toast('تم تفعيل التذكيرات ✓ تعمل حتى والتطبيق مغلق', 'success');
    } catch (e) { this._enabling = false; localStorage.removeItem(this.FLAG); UI.toast('تعذّر التفعيل [' + step + ']: ' + (e && e.message || ''), 'error'); }
  },
  async disable() {
    if(window.HabitsReleaseSync.pendingLocal()||Storage._locked){UI.toast('راجع بيانات النسخة القديمة أولاً. لم تتغيّر إعدادات التذكيرات.','error');return;}
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) { try { await this.call('DELETE', '/push', { endpoint: sub.endpoint }); } catch (e) {} await sub.unsubscribe(); }
    } catch (e) {}
    localStorage.removeItem(this.FLAG);
    Notifications.scheduleAll();
    this.render();
    UI.toast('تم إيقاف التذكيرات الخلفية', 'success');
  },
  async test() {
    if(window.HabitsReleaseSync.pendingLocal()||Storage._locked){UI.toast('راجع بيانات النسخة القديمة أولاً. لم تتغيّر إعدادات التذكيرات.','error');return;}
    if (!this.active()) { UI.toast('فعّل التذكيرات أولاً', 'error'); return; }
    try { await this.sync(); await this.call('POST', '/push/test', {}); UI.toast('أُرسل تنبيه تجريبي. انتظر بضع ثوانٍ.', 'success'); }
    catch (e) { UI.toast('فشل الإرسال التجريبي', 'error'); }
  },
  BUILD: self.APP_BUILD || '',
  VAPID_PUB: 'BKQ-d2b4ohncPAULPUy4r-VBYpNE-qiOSYMpyqVB4P1Vf5O7hrR3fi_6DRt7lpCSDdtRNPYW9gTJheL6DBXQR_I',
  render() {
    const el = document.getElementById('pushState'); if (!el) return;
    const st = this.active() ? 'مفعّلة' : (this.isIOS() && !this.standalone() ? 'تحتاج الشاشة الرئيسية' : 'غير مفعّلة');
    el.textContent = st;
  },
  init() {
    const $ = (id) => document.getElementById(id);
    if (!$('pushEnableRow')) return;
    $('pushEnableRow').addEventListener('click', () => this.enable());
    $('pushTestRow').addEventListener('click', () => this.test());
    $('pushDisableRow').addEventListener('click', () => this.disable());
    const orig = Storage.saveNow.bind(Storage);
    Storage.saveNow = () => { const saved=orig(); if(saved&&!window.HabitsReleaseSync.pendingLocal())this.later(); return saved; };
    this.render();
    const oSched = Notifications.scheduleAll.bind(Notifications);
    // التذكير المحلي يتوقف فقط بعد ما يتأكد حفظ التذكيرات على الخادم
    Notifications.scheduleAll = () => { if (Push.active() && Push.ok) Notifications.cancelAll(); else oSched(); };
    if (this.active()) {
      this.sync().then(() => { Notifications.cancelAll(); this.render(); }).catch(() => {});
    }
  }
};
window.HabitsPush = Push;
document.addEventListener('DOMContentLoaded', () => setTimeout(() => Push.init(), 50));
})();
