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
  // for a legacy habit. Only noteCreate() records a matching born marker.
  epochs(h,life,now) {
    if (!Array.isArray(life.schedules)) return [];
    const valid=life.schedules.every((e,i,a)=>typeof e?.from==='string' && ItemHistory.validDay(e.from) && this.scheduleKey(e.value) && (!i || e.from>=a[i-1].from));
    if (!valid || !life.schedules.length || this.scheduleKey(life.schedules.at(-1).value)!==this.scheduleKey(h.schedule)) return [];
    const initial=Number.isFinite(life.born) && life.born>=Number(h.createdAt) && life.born<=now && DateUtils.format(new Date(life.born))===life.schedules[0].from;
    return initial?life.schedules:life.schedules.slice(1);
  },
  // No storage, memoization, DOM or clock access here. Bounds and all the
  // side journals come from one synchronous read at the view boundary.
  build(snapshot) {
    const {now,today,subjects,flex,connected,rescue}=snapshot;
    const from=this.shift(today,-30);
    const weekStart=d=>DateUtils.format(Habits._weekStart(DateUtils.parse(d)));
    const first=from, openWeek=weekStart(today);
    const days=[];
    for (let d=first;d<today;d=this.shift(d,1)) {
      const date=DateUtils.parse(d);
      days.push({d,date,start:+date,end:+DateUtils.parse(this.shift(d,1)),week:weekStart(d)});
    }
    const rows=days.filter(x=>x.d>=from).map(x=>({...x,counts:this.zero(),unproven:false,windowUnproven:false}));
    const byDay=new Map(rows.map(r=>[r.d,r]));
    const byHabit=new Map();
    const actions=new Map(), raises=new Map(), vacations=new Map();
    const put=(map,k,v)=>{if (!map.has(k)) map.set(k,[]);map.get(k).push(v);};
    for (const a of this.array(connected.actions)) if (a?.habit) put(actions,a.habit,a);
    for (const r of this.array(connected.raises)) if (r?.habit && Number.isFinite(r.value)) put(raises,r.habit,r);
    for (const p of this.array(flex.periods)) if (p?.scope==='all') put(vacations,null,p); else for (const id of this.array(p?.habits)) put(vacations,id,p);
    let next=+DateUtils.parse(this.shift(today,1));
    for (const {h,life,explicit} of subjects) {
      const id=h.id, born=DateUtils.format(new Date(h.createdAt));
      const epochs=this.epochs(h,life,now), history=flex.rows?.[id] || {}, rr=rescue[id] || {};
      const aa=actions.get(id) || [], rp=(raises.get(id) || []).sort((a,b)=>String(a.from).localeCompare(String(b.from)) || String(a.week).localeCompare(String(b.week))), vac=[...(vacations.get(null) || []),...(vacations.get(id) || [])];
      const applies=(a,d)=>a.start<=d && (!a.end || d<=a.end) && (!a.until || d<=a.until);
      const minis=aa.findLast(a=>a.type==='mini' && applies(a,today))?.value;
      const plan=[...new Set([typeof minis==='string'?minis:h.tiny,h.stack].filter(v=>typeof v==='string' && v.trim()))];
      const neutral=d=>vac.some(p=>p.effective<=d && d<=p.end && (!p.ended || d<=p.ended)) || aa.some(a=>a.type==='week' && applies(a,d));
      // The projection needs only the most recent inactivity boundary that
      // could intersect these 30 dates. Older logs cannot move that boundary.
      const asOf=today;
      const back=this.shift(asOf,-60), rescueUrges=this.array(rr.urges);
      const urgeDays=new Set(rescueUrges.filter(e=>e && !e.deleted && e.day>=back && e.day<=asOf).map(e=>e.day));
      let last=born>back?born:back;
      if (ItemHistory.validDay(h.revivedAt || '') && h.revivedAt>last && h.revivedAt<=asOf) last=h.revivedAt;
      const neutralNow=neutral(asOf);
      if (!neutralNow) for (let i=0;i<60;i++) {
        const d=this.shift(asOf,-i);
        if (d<=last) break;
        const recovery=history.recoveries?.[d];
        if (Object.hasOwn(h.completions || {},d) || Object.hasOwn(h.minis || {},d) || Object.hasOwn(rr.days || {},d) || urgeDays.has(d) || recovery && !recovery.superseded) {last=d;break;}
      }
      const frozen=neutralNow?'':this.shift(last,30);
      const itemMap=ItemHistory.itemsOf(explicit || h), itemRecords=new Map(), quantityRecords=new Map(), windowRecords=new Map(), records=new Map(), weeks=new Map(), openWindows=new Set(), urge=new Map();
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
        if (epoch?.value.type!=='frequency' || start>through || epoch.from===start && epoch!==life.schedules?.[0] || epochs.some(e=>e.from>start && e.from<=through && this.scheduleKey(e.value)!==this.scheduleKey(epoch.value))) return null;
        return epoch.value.frequency;
      };
      const value=d=>h.completions?.[d];
      let ei=0, skips=Array.from({length:6},(_,i)=>value(this.shift(first,i-6))==='skipped');
      let lastSix=skips.filter(Boolean).length;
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
        const rule=h.hType==='quant'?goalOn(d):null;
        if (numeric && !rule) quantityRecords.set(d,v);
        if (isWindow && ['completed','incomplete','missed','slipped','skipped',false,true].includes(v)) windowRecords.set(d,v);
        const free=v==='skipped' && lastSix<2;
        lastSix+=Number(v==='skipped')-Number(skips.shift());skips.push(v==='skipped');
        if (d<born) continue;
        while (ei+1<epochs.length && epochs[ei+1].from<=d) ei++;
        const epoch=epochs[ei];
        const ambiguous=epoch?.from===d && (ei>0 || epoch!==life.schedules?.[0]);
        const s=epoch?.from<=d && !ambiguous?epoch.value:null;
        const frequency=s?.type==='frequency';
        // An unknown quota unit cannot earn historical weekly credit. If the
        // visible habit is currently flexible, keep unassigned days out of
        // both the weekly count and the dated chart rather than guessing.
        const unknownUnit=!s && (h.schedule?.type==='frequency' || epoch?.value.type==='frequency');
        if (s && !frequency && !Habits.isScheduled({...h,schedule:s},date)) continue;
        if (free || frozen && d>=frozen || history.freezes?.[d] || h.pauses?.some(([a,b])=>d>=a && (!b || d<=b)) || neutral(d)) continue;
        // The editor does not keep historical window epochs. The end of the
        // following local date is a conservative bound, even after an edit.
        // The current window may veto a day; it never proves its old close.
        const closes=isWindow?Math.max(+DateUtils.parse(this.shift(d,2)),StablePolicies.bounds(h,d)[1]):end;
        if (closes>now) {byDay.get(d).windowUnproven=true;next=Math.min(next,closes);if (frequency) openWindows.add(week);continue;}
        const amountDone=amount=>rule && (rule.mode==='atMost'?amount<=rule.target:amount>=rule.target);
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
        const state=complete?'complete':partial?'partial':mini?'mini':fail?'fail':orphans || unassigned || numeric&&!rule?'unknown':'none';
        const other=[...(complete && partial?['partial']:[]),...((complete || partial) && mini?['mini']:[]),...((complete || partial || mini) && fail && !numeric?['fail']:[])];
        records.set(d,{state,other});
        const row=byDay.get(d);
        if (!s) row.unproven=true;
        if (isWindow && state==='none') row.windowUnproven=true;
        if (frequency) {
          if (week>=openWeek) continue;
          if (!weeks.has(week)) weeks.set(week,{week,stop:this.shift(week,6),available:0,logged:0});
          const w=weeks.get(week);w.available++;
          if (complete || mini) w.logged++;
        } else if (!unknownUnit && state!=='unknown' && (s && !isWindow || state!=='none')) row.counts[state]++;
      }
      for (const week of openWindows) weeks.delete(week);
      for (const w of weeks.values()) w.target=weekGoal(w.week,w.stop);
      const weeklyNow=(epochs.findLast(e=>e.from<=today)?.value || h.schedule)?.type==='frequency';
      byHabit.set(id,{id,name:h.name,itemMap,itemRecords,quantityRecords,windowRecords,isWindow:h.hType==='window',plan,records,weeks,open:weeklyNow?{week:openWeek,stop:this.shift(openWeek,6),target:weekGoal(openWeek,today)}:null});

    }
    return {today,from,rows,byHabit,next};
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
