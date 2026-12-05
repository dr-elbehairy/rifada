// إعدادات النموذج الأولي (v2): الفعالية بموسميها، المناطق، البوابات، شروط الوثيقة، التسعير.
// كل الأرقام هنا معلنة وقابلة للتعديل؛ لا بيانات شخصية حقيقية.

export type Season = "summer" | "winter";

/** توقيت الفعالية واحد في الموسمين؛ يختلف المكان والطقس */
export const EVENT = {
  simStart: 14 * 60 + 30, // 14:30
  simEnd: 23 * 60 + 45, // 23:45
  fanZoneOpen: 15 * 60, // بداية تغطية ساحة المشجعين
  fanZoneClose: 21 * 60,
  kickoff: 21 * 60,
  finalWhistle: 22 * 60 + 50,
  attendees: 60_000,
  ticketAvg: 150,
};

export const EVENT_INFO: Record<Season, { short: string; venue: string; date: string; wxName: string; city: string }> = {
  summer: { short: "نهائي البطولة — الرياض (صيفًا)", venue: "ملعب افتراضي بسعة 60,000 + ساحة مشجعين خارجية — الرياض", date: "السبت 29 مايو 2027 (يوم موجة حر)", wxName: "موجة حر", city: "الرياض" },
  winter: { short: "نهائي البطولة — تبوك (شتاءً)", venue: "ملعب افتراضي بسعة 60,000 + ساحة مشجعين خارجية — تبوك", date: "الجمعة 15 يناير 2027 (ليلة موجة برد)", wxName: "موجة برد", city: "تبوك" },
};

export const ORGANIZER = "الجهة المنظِّمة";
export const UNDERWRITER = "شركة التأمين المكتتبة";
export const UNDERWRITER_FULL = "شركة التأمين المكتتبة (شريك مرخّص من هيئة التأمين)";

export type ZoneId = "FZ" | "N" | "E" | "S" | "W";
export type GateId = "G1" | "G3" | "G5" | "G7";

export interface Zone { id: ZoneId; name: string; outdoor: boolean; policies: number }
export interface Gate { id: GateId; name: string; areaM2: number; policies: number; serves: string }

export const ZONES: Zone[] = [
  { id: "FZ", name: "ساحة المشجعين الخارجية", outdoor: true, policies: 17_465 },
  { id: "N", name: "المدرج الشمالي", outdoor: false, policies: 10_400 },
  { id: "E", name: "المدرج الشرقي", outdoor: false, policies: 10_700 },
  { id: "S", name: "المدرج الجنوبي", outdoor: false, policies: 10_100 },
  { id: "W", name: "المدرج الغربي", outdoor: false, policies: 9_549 },
];
export const zoneNote = (z: Zone, s: Season) => (z.outdoor ? (s === "summer" ? "مكشوفة؛ حساس حرارة ورطوبة في الموقع" : "مكشوفة؛ حساس حرارة ورياح في الموقع") : s === "summer" ? "مُظلَّل ومُبرَّد" : "مُغطّى ومُدفَّأ");

export const GATES: Gate[] = [
  { id: "G1", name: "البوابة 1", areaM2: 1_400, policies: 22_000, serves: "ساحة المشجعين + الشمالي" },
  { id: "G3", name: "البوابة 3", areaM2: 1_250, policies: 17_103, serves: "الشرقي + الغربي" },
  { id: "G5", name: "البوابة 5", areaM2: 1_300, policies: 16_200, serves: "الجنوبي + الغربي" },
  { id: "G7", name: "البوابة 7", areaM2: 1_150, policies: 2_911, serves: "ممر الخروج الجنوبي الشرقي" },
];

export const TOTAL_POLICIES = ZONES.reduce((s, z) => s + z.policies, 0); // 58,214

/** شروط الوثيقة v2 — أربعة مؤشرات بمبالغ ثابتة */
export const TERMS = {
  heat: { threshold: 45, minutes: 120, payout: 300, ncmTolerance: 3.0 },
  cold: { threshold: 5, minutes: 120, payout: 150, ncmTolerance: 3.0 },
  crowd: { threshold: 4, minutes: 10, payout: 1_000, warn: 3.0, reportWindow: 15 },
  cancel: { delayHours: 6, refundPct: 0.5 },
  guideAt: 0.75, // التوجيه عند 75% من العتبة أو من مدة النافذة
  payoutLatencyMin: 4, // من التأكيد إلى وصول التحويل
  eventLimit: 12_000_000, // الحد الإجمالي للفعالية
  retention: 2_000_000, // احتفاظ المكتتب؛ ما فوقه إعادة تأمين
};

/** المؤشر الجوي حسب الموسم: الحرّ صيفًا، والبرد شتاءً */
export function wx(s: Season) {
  return s === "summer"
    ? { type: "heat" as const, name: "الحرّ الشديد", metric: "الحرارة الظاهرة", icon: "🌡", cmp: "≥", ...TERMS.heat, hit: (v: number) => v >= TERMS.heat.threshold, near: (v: number) => v >= TERMS.heat.threshold - 1.5 }
    : { type: "cold" as const, name: "البرد الشديد", metric: "البرودة المحسوسة", icon: "❄", cmp: "≤", ...TERMS.cold, hit: (v: number) => v <= TERMS.cold.threshold, near: (v: number) => v <= TERMS.cold.threshold + 1.5 };
}

/** التسعير v2 (مطابق لملف حسابات التسعير والمخاطر): قسط حماية حسب الموسم والتعرض + مكوّن بيانات تقديري */
export const LOADS = { expense: 0.2, profit: 0.1, reins: 0.075 }; // رسم رِفادة، ربح ورأس مال، إعادة تأمين → نسبة خسارة مستهدفة 62.5%
export const DATA_COMPONENT = 1; // ريال — تقدير تخطيطي؛ تُحدَّد قيمة مشاركة البيانات بالاتفاق مع الجهات وتُضاف ضمن الوثيقة
export const PROTECTION: Record<Season, { outdoor: number; covered: number }> = { summer: { outdoor: 8, covered: 3 }, winter: { outdoor: 6, covered: 3 } };
export function premiumFor(s: Season, outdoor: boolean) {
  const prot = outdoor ? PROTECTION[s].outdoor : PROTECTION[s].covered;
  return { prot, data: DATA_COMPONENT, total: prot + DATA_COMPONENT };
}
export const eventPremium = (s: Season) => ZONES.reduce((sum, z) => sum + z.policies * premiumFor(s, z.outdoor).total, 0);

export type ScenarioId = "A" | "B";
export const SCENARIOS: Record<ScenarioId, { name: string; desc: string }> = {
  A: { name: "السيناريو أ: الجهة المنظِّمة تستجيب للإنذار المبكر", desc: "يرتفع الازدحام عند البوابة 7 بعد صافرة النهاية، فيصدر الإنذار المبكر ويُوجَّه الزوار إلى بوابة بديلة وتفتح الجهة المنظِّمة المخرج الإضافي 7ب؛ لا يستمر التجاوز 10 دقائق ولا يصدر بلاغ رسمي، فلا صرف لمؤشر الازدحام." },
  B: { name: "السيناريو ب: حادث ازدحام مؤكد", desc: "لا يُفتح المخرج الإضافي؛ تبقى الكثافة فوق 4 أشخاص/م² أكثر من 10 دقائق ويصدر بلاغ رسمي من الدفاع المدني، فيتحقق مؤشر الازدحام وتصرف شركة التأمين لحاملي تذاكر البوابة 7." },
};

export const TNAME: Record<"heat" | "cold" | "crowd" | "cancel", string> = { heat: "الحرّ الشديد", cold: "البرد الشديد", crowd: "الازدحام الخطر", cancel: "الإلغاء أو التأجيل" };

export const fmtT = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.floor(m) % 60).padStart(2, "0")}`;
export const fmtN = (n: number, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtSAR = (n: number) => `${fmtN(Math.round(n))} ر.س`;
export const fmtM = (n: number) => `${(n / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 })} م ر.س`;
