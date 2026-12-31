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
