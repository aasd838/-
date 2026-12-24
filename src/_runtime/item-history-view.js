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
