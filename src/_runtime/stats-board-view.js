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
