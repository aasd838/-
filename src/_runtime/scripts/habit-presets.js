const STARTER_PACKS = [
  { id: 'morning', icon: '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 19h18M5 16a7 7 0 0 1 14 0M12 3v3M4 8l2 2m14-2-2 2"/></svg>', title: 'صباح هادئ', habits: [
    { name: 'كوب ماء', formerName: 'كوب موية', color: COLORS[0].value, tiny: 'رشفة واحدة', reminders: ['07:00'] },
    { name: 'تمدد خفيف', color: COLORS[1].value, tiny: 'تمدد ٣٠ ثانية' },
    { name: 'ترتيب السرير', color: COLORS[2].value, tiny: 'سوِّ غطاء السرير' } ] },
  { id: 'study', icon: '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 6v15M3 5c4-1 7 0 9 2 2-2 5-3 9-2v13c-4-1-7 0-9 2-2-2-5-3-9-2z"/></svg>', title: 'تركيز ودراسة', habits: [
    { name: 'مراجعة', color: COLORS[4].value, hType: 'quant', target: 25, unit: 'دقيقة', timer: true, tiny: 'افتح الكتاب فقط' },
    { name: 'قراءة', color: COLORS[7].value, hType: 'quant', target: 10, unit: 'صفحة', tiny: 'صفحة واحدة' },
    { name: 'الاستعداد للغد', formerName: 'تجهيز بكرة', color: COLORS[6].value, tiny: 'جهّز الحقيبة وراجع المواعيد', reminders: ['21:30'] } ] },
  { id: 'health', icon: '<svg class="vi-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20 4 12a4.5 4.5 0 0 1 6.4-6.4L12 7l1.6-1.4A4.5 4.5 0 0 1 20 12z"/><path d="M4 12h4l2-3 3 6 2-3h5"/></svg>', title: 'صحة', habits: [
    { name: 'مشي', color: COLORS[1].value, hType: 'quant', target: 20, unit: 'دقيقة', tiny: 'ارتدِ الحذاء واخرج' },
    { name: 'شرب الماء', formerName: 'شرب الموية', color: COLORS[0].value, multi: true, perDay: 6 },
    { name: 'النوم مبكراً', formerName: 'نوم بدري', color: COLORS[4].value, tiny: 'أبعد الهاتف عن السرير', reminders: ['22:30'] } ] }
];

/* قوالب جاهزة في محرر العادة: تملأ النموذج وتترك التعديل للمستخدم. شكل الحقول مثل defaultDraft */
const HABIT_TEMPLATES = [
  { id: 'fajr', icon: '🌅', title: 'صلاة الفجر', fields: { name: 'صلاة الفجر في وقتها', tiny: 'قم وتوضأ فقط' } },
  { id: 'prayers', icon: '🕌', title: 'الصلوات الخمس', fields: { name: 'الصلوات الخمس', itemsText: 'الفجر\nالظهر\nالعصر\nالمغرب\nالعشاء' } },
  { id: 'quran', icon: '📖', title: 'ورد القرآن', fields: { name: 'ورد القرآن', hType: 'quant', target: 1, unit: 'جزء', tiny: 'افتح المصحف واقرأ صفحة' } },
  { id: 'walk', icon: '🚶', title: 'مشي', fields: { name: 'مشي', hType: 'quant', target: 20, unit: 'دقيقة', timer: true, tiny: 'ارتدِ الحذاء واخرج' } },
  { id: 'sleep', icon: '🌙', title: 'النوم مبكراً', fields: { name: 'النوم قبل الساعة 10', reminders: ['21:45'], tiny: 'أبعد الهاتف عن السرير' } },
  { id: 'weekly', icon: '🏆', title: 'تحدي أسبوعي', fields: { name: 'تحدي الأسبوع', scheduleType: 'frequency', frequency: 3 } }
];
/* وحدات جاهزة للعادة الكمية، ومعها أزرار الإضافة السريعة على البطاقة */
const UNIT_PRESETS = ['ثانية', 'دقيقة', 'صفحة', 'جزء', 'كوب', 'كم', 'مرة'];
