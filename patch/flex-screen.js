  // ---- «إجازة أو مرض»: الحالة أولاً، ثم ضغطة سريعة، ثم فترة مخططة، ثم فتراتك ----
  flexIsActive(p, today = DateUtils.todayStr()) { return today >= p.effective && today <= (p.ended || p.end); },
  flexPeriodTotal(p) { return Math.max(1, this.flexDaysCount(p.effective, p.end)); },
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
    const saved = inScope.filter(h => { try { return Habits.calculateStreak(h) > 0; } catch (_) { return false; } }).length;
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
      <div class="flex-status-actions">
        <button type="button" class="flex-act dark" data-flex="end-vacation" data-period="${escapeAttr(p.id)}">أنهِ الراحة بعد النهاردة</button>
        ${canExtend ? `<button type="button" class="flex-act" data-flex="extend-vacation" data-period="${escapeAttr(p.id)}">مدّد يوم · لحد ${this.flexShortDay(next)}</button>` : ''}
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
      <output id="flexVacationFeedback" role="status"></output>
    </form>`;
  },
  flexPeriodRow(p) {
    const today = DateUtils.todayStr();
    const active = this.flexIsActive(p, today);
    const cancelled = !!p.ended && p.ended < p.effective;
    const state = cancelled ? 'ملغاة' : active ? 'شغالة' : (p.start > today ? 'قادمة' : 'خلصت');
    const end = p.ended || p.end;
    const n = (p.habits || []).length;
    const scope = p.scope === 'all' ? 'الكل' : `${arDigits(n)} ${n === 1 ? 'عادة' : n === 2 ? 'عادتان' : 'عادات'}`;
    return `<div class="flex-period-row" data-period-row="${escapeAttr(p.id)}" data-state="${state}">
      <span class="flex-kind-badge ${p.kind === 'sick' ? 'sick' : 'vacation'}">${p.kind === 'sick' ? 'مرض' : 'إجازة'}</span>
      <span class="flex-period-dates"><bdi>${arDigits(DateUtils.parse(p.start).getDate())}</bdi> – <bdi>${this.flexShortDay(end)}</bdi> · ${scope}</span>
      <span class="flex-period-state">${state}</span>
      ${active && !p.ended ? `<button type="button" class="flex-link" data-flex="edit-vacation" data-period="${escapeAttr(p.id)}">تعديل</button>` : ''}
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
  flexSetFeedback(text) { const out = this.el('flexVacationFeedback'); if (out) out.textContent = text; },
  flexRepaint() { if (this._response && this._response.kind === 'flex-vacation') this.paintFlexVacation(); },
