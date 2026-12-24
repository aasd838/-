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
