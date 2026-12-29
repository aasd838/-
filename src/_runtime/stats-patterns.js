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
