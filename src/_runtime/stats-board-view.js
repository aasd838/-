  date(d,short=false) {return `<bdi dir="ltr">${this.ar(short?d.slice(5):d)}</bdi>`;},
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
      return `<li><bdi>${escapeHtml(name)}</bdi><bdi>${uncertain?'لا تسجيل مؤكد':n}</bdi>${uncertain?'':`<span class="decision-item-track" aria-hidden="true"><span style="width:${100*n/max}%"></span></span>`}</li>`;
    }).join('');
    const plan=h.plan.length?`<h3>الفرصة الجاية</h3>${h.plan.map(s=>`<p><bdi>${escapeHtml(s)}</bdi></p>`).join('')}`:'';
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
  pctText(n) {return typeof n==='number'?`<bdi>${this.ar(n)}%</bdi>`:'<span class="decision-na">غير كافٍ</span>';},
  deltaText(d) {
    if (d===null || d===undefined) return '<span class="decision-delta flat">لا مقارنة: لا فترة سابقة كافية</span>';
    if (!d) return '<span class="decision-delta flat">بلا تغيير عن الفترة السابقة</span>';
    return `<span class="decision-delta ${d>0?'up':'down'}">${d>0?'▲':'▼'} <bdi>${this.ar(Math.abs(d))}</bdi> نقطة عن الفترة السابقة</span>`;
  },
  // No proven day at all is not "partial coverage": there is no denominator, so
  // the badge says the data is insufficient instead of implying a ratio exists.
  coverageText(o) {
    const assumed=o.assumed?`${this.habitCountText(o.assumed)} بلا سجل جدول محفوظ، استُخدم جدولها الحالي`:'';
    const partial=`تغطية جزئية: <bdi>${this.ar(o.days-o.unprovenDays)}</bdi> من <bdi>${this.ar(o.days)}</bdi> يومًا بجدول مثبت`;
    if (!o.adherence.scheduled) return `البيانات غير كافية: لا أيام مثبتة في الفترة${assumed?' · '+assumed:''}`;
    // A counted assumption is never presented as full coverage.
    if (o.assumed) return `الجدول غير مثبت: ${assumed}${o.proven?'':' · '+partial}`;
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
  metrics(o,extra) {
    const a=o.adherence, prev=a.prev;
    const prevText=prev?` · السابقة <bdi>${this.ar(prev.done)}</bdi> من <bdi>${this.ar(prev.scheduled)}</bdi>`:'';
    const perfect=o.perfect.count?this.metric('metricPerfect','الأيام المثالية',`<bdi>${this.ar(o.perfect.count)}</bdi>`,`أطول تتابع <bdi>${this.ar(o.perfect.bestRun)}</bdi>`,`الأيام المثالية: يوم كان فيه ${this.ar(3)} عادات مجدولة على الأقل وأُنجزت كلها.`) : this.metric('metricPerfect','الأيام المثالية','<span class="decision-na">يحتاج ٣ عادات</span>','','اليوم المثالي يحتاج ثلاث عادات مجدولة على الأقل، حتى لا يُسمّى يوم بعادة واحدة يومًا مثاليًا.');
    return `<div class="decision-metrics">
      ${this.metric('metricAdherence','نسبة الالتزام',this.pctText(a.pct),`<bdi>${this.ar(a.done)}</bdi> من ${this.scheduledText(a.scheduled)}${a.mini?` · أيام مصغّرة: <bdi>${this.ar(a.mini)}</bdi>`:''}${prevText}${this.deltaText(a.delta)}`,`الأيام المنجزة ÷ الأيام المجدولة. كل عادة مجدولة في يوم تُعد مرة واحدة، وأيام الراحة والإيقاف والتجميد والإجازة خارج المقام. الأيام غير المثبتة تخرج من المقام. اليوم المصغّر يُعدّ على حدة ولا يدخل البسط، وهو نفس حساب نسبة الالتزام في الإنجازات.${o.assumed?` ${this.habitCountText(o.assumed)} بلا سجل جدول محفوظ تُحسب بجدولها الحالي، كما في الرئيسية والإنجازات.`:''}`)}
      ${this.metric('metricScore','متوسط النتيجة اليومية',this.pctText(o.dailyScore),`<bdi>${this.ar(o.scoredDays)}</bdi> يومًا فيه عادة مجدولة`,`متوسط نسبة الإنجاز في الأيام التي كان فيها عادة مجدولة ومثبتة فقط، لا على كل أيام التقويم. الأيام المحايدة لا تدخل المتوسط.`)}
      ${perfect}
      ${this.metric('metricStreak','أطول سلسلة',`<bdi>${this.ar(extra.streak)}</bdi>`,`كما في الرئيسية`,`أطول سلسلة بلغتها أي عادة، بنفس حساب الرئيسية. السلسلة تُعرض مع نسبة الالتزام، لأن كسرها لا يعني أن الفترة فاشلة.`)}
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
    const lead=(DateUtils.parse(o.rows[0].d).getDay()+1)%7;
    const cells=Array.from({length:lead},()=>'<span class="decision-cell is-blank" aria-hidden="true"></span>');
    for (const r of o.rows) {
      const day=o.dayOf.get(r.d);
      const state=this.dayState(day,o.habitCount), label=this.stateLabel(state);
      const glyph=state==='complete'?'✓':state==='partial'?'·':state==='rest'?'–':state==='unknown'?'؟':'';
      cells.push(`<span class="decision-cell decision-cell-${state}" role="img" aria-label="${this.ar(r.d)}: ${label}"><i aria-hidden="true">${glyph}</i></span>`);
    }
    return `<section class="decision-heat" aria-labelledby="decisionHeatTitle"><h3 id="decisionHeatTitle" class="decision-sub">خريطة الأيام</h3>
      <div class="decision-heat-legend" aria-hidden="true"><span><i class="decision-cell decision-cell-complete"></i>كامل</span><span><i class="decision-cell decision-cell-partial"></i>جزئي</span><span><i class="decision-cell decision-cell-none"></i>بلا تسجيل</span><span><i class="decision-cell decision-cell-unknown"></i>غير مثبت</span><span><i class="decision-cell decision-cell-rest"></i>راحة</span><span><i class="decision-cell decision-cell-before"></i>قبل البدء</span></div>
      <div class="decision-heat-grid">${cells.join('')}</div>
      <button type="button" class="chip decision-table-toggle" data-decision-table aria-expanded="${this.showTable}" aria-controls="decisionHeatTable">${this.showTable?'أخفِ جدول الأيام':'جدول الأيام'}</button>
      <div id="decisionHeatTable" ${this.showTable?'':'hidden'}>${this.showTable?this.heatTable(o):''}</div></section>`;
  },
  heatTable(o) {
    if (!o.habitCount) return '<p class="decision-heat-empty" data-decision-heat-empty>لا عادات بعد: أضف عادة لتظهر أيامها هنا.</p>';
    return `<table class="decision-table" id="decisionHeatRows"><caption>أيام الفترة، من الأقدم إلى الأحدث</caption><thead><tr><th scope="col">اليوم</th><th scope="col">الحالة</th><th scope="col">مجدول</th><th scope="col">منجز</th></tr></thead><tbody>${o.rows.map(r=>{const day=o.dayOf.get(r.d);const state=this.stateLabel(this.dayState(day,o.habitCount));return `<tr><th scope="row">${this.arDate(r.d)}</th><td>${state}</td><td><bdi>${this.ar(day.scheduled)}</bdi></td><td><bdi>${this.ar(day.done)}</bdi></td></tr>`;}).join('')}</tbody></table>`;
  },
  distribution(o) {
    const complete=o.counts.complete+o.counts.mini, partial=o.counts.partial+o.counts.fail, none=o.counts.none;
    const total=complete+partial+none||1;
    const part=n=>`${this.ar(Math.round(n/total*100))}%`;
    return `<section class="decision-dist" aria-label="توزيع الحالات: كامل، جزئي، بلا تسجيل"><h3 class="decision-sub">توزيع الحالات</h3>
      <div class="decision-dist-bar" aria-hidden="true"><span class="decision-dist-complete" style="width:${100*complete/total}%"></span><span class="decision-dist-partial" style="width:${100*partial/total}%"></span><span class="decision-dist-none" style="width:${100*none/total}%"></span></div>
      <ul class="decision-dist-key"><li><i class="decision-cell decision-cell-complete" aria-hidden="true"></i>كامل <bdi>${this.ar(complete)}</bdi> (${part(complete)})</li><li><i class="decision-cell decision-cell-partial" aria-hidden="true"></i>جزئي أو لم يكتمل <bdi>${this.ar(partial)}</bdi> (${part(partial)})</li><li><i class="decision-cell decision-cell-none" aria-hidden="true"></i>بلا تسجيل <bdi>${this.ar(none)}</bdi> (${part(none)})</li></ul></section>`;
  },
  weekdayCard(o) {
    if (!o.enough) return `<section class="insight-card decision-weekday"><h3 class="decision-sub">أفضل وأسوأ يوم</h3><p class="insight-note">البيانات غير كافية بعد: يحتاج ${this.ar(28)} يومًا.</p></section>`;
    if (!o.best) return `<section class="insight-card decision-weekday"><h3 class="decision-sub">أفضل وأسوأ يوم</h3><p class="insight-note">لا يوم متقدّم بوضوح في هذه الفترة.</p></section>`;
    const name=i=>WEEKDAY_LABELS[i];
    return `<section class="insight-card decision-weekday"><h3 class="decision-sub">أفضل وأسوأ يوم</h3><ul><li><strong>الأفضل</strong> <span>${name(o.best.weekday)}</span> <bdi>${this.ar(o.best.pct)}%</bdi></li>${o.worst?`<li><strong>الأصعب</strong> <span>${name(o.worst.weekday)}</span> <bdi>${this.ar(o.worst.pct)}%</bdi></li>`:'<li><strong>الأصعب</strong> <span>لا يوم أضعف بوضوح؛ عدة أيام متعادلة.</span></li>'}</ul></section>`;
  },
  rhythm(o) {
    if (!o.enough) return '';
    const bars=o.weeks.map(w=>{const pct=w.pct===null?0:w.pct;return `<div class="decision-week-bar" role="img" aria-label="أسبوع ${this.ar(w.from)}: ${w.pct===null?'بلا أيام مجدولة':`${this.ar(w.pct)}%`}"><span style="height:${Math.max(2,pct)}%"></span><small>${this.arDate(w.from)}</small></div>`;}).join('');
    return `<section class="insight-card decision-rhythm" aria-labelledby="decisionRhythmTitle"><h3 class="decision-sub" id="decisionRhythmTitle">الإيقاع الأسبوعي</h3><div class="decision-rhythm-bars">${bars}</div><p class="insight-note">نسبة الالتزام لكل أسبوع، من السبت إلى الجمعة.</p></section>`;
  },
  insightLine(o) {return o.sentence?`<p class="decision-insight" data-decision-sentence>${this.ar(o.sentence)}</p>`:'';},
  customBar() {
    const on=!!this.custom;
    const from=on?this.custom.from:'', to=on?this.custom.to:'';
    return `<div class="decision-custom" ${on?'':'hidden'}><label>من <input type="date" id="decisionFrom" value="${escapeAttr(from)}"></label><label>إلى <input type="date" id="decisionTo" value="${escapeAttr(to)}"></label><button type="button" class="chip" data-decision-apply>تطبيق</button><span class="decision-custom-note" data-decision-custom-note></span></div>`;
  },
