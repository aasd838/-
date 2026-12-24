  date(d,short=false) {return `<bdi dir="ltr">${short?d.slice(5):d}</bdi>`;},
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
        <div class="decision-axis" aria-hidden="true">${ticks.map(n=>`<bdi>${n}</bdi>`).join('')}</div>
        ${groups.map(g=>{
          const desc=(g.from===g.to?g.from:`${g.from} إلى ${g.to}`)+': '+Object.entries(g.counts).filter(([k])=>k!=='none').map(([k,n])=>`${labels[k]} ${n}`).join('، ');
          return `<div class="decision-column" role="img" aria-label="${escapeAttr(desc)}"><div class="decision-track" aria-hidden="true">${Object.entries(g.counts).filter(([,n])=>n>0).map(([k,n])=>`<span class="decision-swatch decision-${k}" style="height:${100*n/ceiling}%"></span>`).join('')}</div><div class="decision-tick" aria-hidden="true">${this.date(g.from,true)}${g.from!==g.to?`<br>${this.date(g.to,true)}`:''}${this.days===30 && g.length<7?`<small>${g.length===1?'يوم واحد':g.length===2?'يومان':`<bdi>${g.length}</bdi> أيام`}</small>`:''}</div></div>`;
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
