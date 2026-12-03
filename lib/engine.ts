// محرك رِفادة (v2): أوراكل المؤشرات (قاعدة المصدرين) → توجيه الزوار قبل الضرر → تحديد المتأثرين → صرف شركة التأمين → سجل تدقيق متسلسل.
// يُحسب الخط الزمني كاملًا مرة واحدة لكل (سيناريو × موسم)، ثم تُعرض الحالة حتى اللحظة t.
import { EVENT, GATES, GateId, ScenarioId, Season, TERMS, TNAME, TOTAL_POLICIES, UNDERWRITER, ZONES, ZoneId, eventPremium, wx } from "./config";
import { Minute, getScenario } from "./scenario";
import { sha256 } from "./util";

export type TriggerType = "heat" | "cold" | "crowd" | "cancel";
export interface Trigger {
  id: string; type: TriggerType; scope: ZoneId | GateId; scopeName: string;
  runStart: number; confirmedAt: number; matchedAt: number; instructedAt: number; settledAt: number;
  sources: { name: string; value: string }[]; policies: number; payoutEach: number; total: number; payRef: string;
}
export interface Alert { t: number; level: "info" | "warn" | "critical" | "ok"; scope: string; text: string }
/** توجيه: للزائر (إشعار) أو للجهة المنظِّمة (توصية تشغيلية) — إدارة المخاطر قبل التعويض */
export interface Guide { t: number; audience: "visitor" | "organizer"; scope: ZoneId | GateId | "ALL"; scopeName: string; text: string }
export interface AuditEntry { seq: number; t: number; kind: string; text: string; data: Record<string, unknown>; prev: string; hash: string }
export interface Timeline { sc: ScenarioId; season: Season; triggers: Trigger[]; alerts: Alert[]; guides: Guide[]; audit: AuditEntry[] }

const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

function computeTimeline(sc: ScenarioId, season: Season): Timeline {
  const S = getScenario(sc, season);
  const M = S.minutes;
  const W = wx(season);
  const at = (t: number) => M[t - EVENT.simStart];
  const triggers: Trigger[] = [];
  const alerts: Alert[] = [];
  const guides: Guide[] = [];
  type Raw = { t: number; kind: string; text: string; data: Record<string, unknown> };
  const raw: Raw[] = [];
  const ref = (s: string) => `PAY-${sha256(sc + season + s).slice(0, 8).toUpperCase()}`;

  raw.push({ t: EVENT.simStart, kind: "POOL", text: `تثبيت محفظة الفعالية: ${TOTAL_POLICIES.toLocaleString("en-US")} وثيقة فعّالة وشروطها (المكتتب: ${UNDERWRITER})`,
    data: { season, policies: TOTAL_POLICIES, premiums: eventPremium(season), weather: { type: W.type, threshold: W.threshold, minutes: W.minutes, payout: W.payout }, crowd: TERMS.crowd, eventLimit: TERMS.eventLimit, retention: TERMS.retention } });
  for (const r of S.reports) raw.push({ t: r.t, kind: "REPORT", text: `${r.source}: ${r.text}`, data: { source: r.source, gate: r.gate ?? null } });

  // ---------------- المؤشر الجوي لكل منطقة (الحرّ صيفًا / البرد شتاءً)
  for (const z of ZONES) {
    const from = EVENT.fanZoneOpen, to = z.outdoor ? EVENT.fanZoneClose : EVENT.simEnd;
    let run = 0, runStart = -1, done = false, warned60 = false, started = false, approach = false, guided = false;
    for (let t = from; t <= to && !done; t++) {
      const m = at(t), zh = m.zone[z.id].hi, nh = m.ncm.hi;
      const ncmOk = W.hit(nh) || Math.abs(nh - zh) <= W.ncmTolerance;
      if (z.outdoor && !approach && W.near(zh)) {
        approach = true;
        alerts.push({ t, level: "info", scope: z.name, text: `${W.metric} تقترب من العتبة (${round(zh, 1)}°)` });
        guides.push({ t, audience: "organizer", scope: z.id, scopeName: z.name, text: season === "summer" ? "جهّز مناطق التبريد المظللة ومحطات الماء، وأعلن عنها عبر الشاشات." : "جهّز مناطق التدفئة والمشروبات الساخنة، وأعلن عنها عبر الشاشات." });
      }
      if (W.hit(zh) && ncmOk) {
        if (run === 0) { runStart = t; if (!started) { started = true; alerts.push({ t, level: "warn", scope: z.name, text: `بدء احتساب نافذة ${W.name}: حساس الموقع ${round(zh, 1)}° والأرصاد ${round(nh, 1)}° (ضمن الهامش)` }); raw.push({ t, kind: "SIGNAL", text: `${z.name}: بدء نافذة مؤشر ${W.name}`, data: { zone: z.id, sensor: round(zh), ncm: round(nh) } }); } }
        run++;
        if (run === 60 && !warned60) { warned60 = true; alerts.push({ t, level: "warn", scope: z.name, text: `مضت 60 دقيقة متصلة ${W.cmp === "≥" ? "فوق" : "دون"} العتبة؛ متبقٍ 60 دقيقة على التحقق` }); }
        if (!guided && run >= Math.round(W.minutes * TERMS.guideAt)) {
          guided = true;
          guides.push({ t, audience: "visitor", scope: z.id, scopeName: z.name, text: season === "summer"
            ? `الحرارة الظاهرة في منطقتك ${round(zh, 1)}°: انتقل إلى منطقة التبريد المظللة قرب البوابة 1 (150 م)، واشرب الماء كل 20 دقيقة.`
            : `البرودة المحسوسة في منطقتك ${round(zh, 1)}°: منطقة التدفئة قرب البوابة 1 على بعد 150 م، وارتدِ طبقة إضافية.` });
          guides.push({ t, audience: "organizer", scope: z.id, scopeName: z.name, text: season === "summer"
            ? `مضت ${run} دقيقة فوق العتبة في ${z.name}: افتح مناطق التبريد الإضافية، ووزّع الماء، وأعد توجيه الطوابير إلى الظل.`
            : `مضت ${run} دقيقة دون العتبة في ${z.name}: شغّل مناطق التدفئة، ووزّع البطانيات والمشروبات الساخنة، وقدّم فتح المدرجات المُدفَّأة.` });
        }
        if (run >= W.minutes) {
          done = true;
          const id = `${W.type.toUpperCase()}-${z.id}`;
          const tr: Trigger = { id, type: W.type, scope: z.id, scopeName: z.name, runStart, confirmedAt: t, matchedAt: t + 1, instructedAt: t + 2, settledAt: t + TERMS.payoutLatencyMin,
            sources: [{ name: `حساس الموقع — ${z.name}`, value: `${round(zh, 1)}° ${W.metric}، ${W.minutes} دقيقة متصلة ${W.cmp} ${W.threshold}°` },
                      { name: `المركز الوطني للأرصاد — محطة ${season === "summer" ? "الرياض" : "تبوك"}`, value: `${round(nh, 1)}° (فرق ${round(Math.abs(nh - zh), 1)}° ≤ ${W.ncmTolerance}°)` }],
            policies: z.policies, payoutEach: W.payout, total: z.policies * W.payout, payRef: ref(id) };
          triggers.push(tr);
          alerts.push({ t, level: "critical", scope: z.name, text: `تحقق مؤشر ${W.name} (مصدران) — ${UNDERWRITER} تصرف ${W.payout} ريال لـ ${z.policies.toLocaleString("en-US")} وثيقة` });
        }
      } else if (run > 0) {
        if (run >= 15) alerts.push({ t, level: "ok", scope: z.name, text: `انقطعت النافذة بعد ${run} دقيقة؛ يُعاد العدّ` });
        run = 0;
      }
    }
  }

  // ---------------- مؤشر الازدحام لكل بوابة
  for (const g of GATES) {
    let run = 0, runStart = -1, warned = false, crossed = false, done = false;
    for (let t = EVENT.simStart + 1; t <= EVENT.simEnd && !done; t++) {
      const d = at(t).gate[g.id], dp = at(t - 1).gate[g.id];
      if (!warned && d >= TERMS.crowd.warn && d - dp > 0.12) {
        warned = true;
        const eta = Math.max(1, Math.round((TERMS.crowd.threshold - d) / Math.max(0.05, d - dp)));
        alerts.push({ t, level: "warn", scope: g.name, text: `إنذار مبكر: الكثافة ${round(d)} شخص/م² (75% من العتبة) وتتزايد؛ تجاوز العتبة متوقع خلال ~${eta} دقائق` });
        raw.push({ t, kind: "EARLY_WARNING", text: `${g.name}: إنذار مبكر وتوجيه للزوار وللجهة المنظِّمة`, data: { gate: g.id, density: round(d), slope: round(d - dp, 3) } });
        // البوابة البديلة الأقل ازدحامًا الآن
        const alt = GATES.filter((x) => x.id !== g.id).reduce((a, x) => (at(t).gate[x.id] < at(t).gate[a.id] ? x : a));
        const less = Math.round((1 - at(t).gate[alt.id] / d) * 100);
        guides.push({ t, audience: "visitor", scope: g.id, scopeName: g.name, text: `${g.name} مزدحمة الآن: استخدم ${alt.name} — أقل ازدحامًا بنحو ${less}% — واتبع اللوحات الخضراء.` });
        guides.push({ t, audience: "organizer", scope: g.id, scopeName: g.name, text: `افتح المخرج الإضافي 7ب فورًا، وأبطئ التدفق من الساحة، ووجّه الطاقم لتحويل المسار إلى ${alt.name}.` });
      }
      if (d >= TERMS.crowd.threshold) {
        if (run === 0) { runStart = t; if (!crossed) { crossed = true; alerts.push({ t, level: "critical", scope: g.name, text: `تجاوز عتبة الكثافة: ${round(d)} شخص/م² — بدء احتساب 10 دقائق وانتظار بلاغ رسمي` }); raw.push({ t, kind: "SIGNAL", text: `${g.name}: تجاوز عتبة الكثافة`, data: { gate: g.id, density: round(d) } }); } }
        run++;
        const report = S.reports.find((r) => r.kind === "civil_defense" && r.gate === g.id && r.t <= t && r.t >= runStart - TERMS.crowd.reportWindow);
        if (run >= TERMS.crowd.minutes && report) {
          done = true;
          const id = `CROWD-${g.id}`;
          const tr: Trigger = { id, type: "crowd", scope: g.id, scopeName: g.name, runStart, confirmedAt: t, matchedAt: t + 1, instructedAt: t + 2, settledAt: t + TERMS.payoutLatencyMin,
            sources: [{ name: `نموذج الرؤية الحاسوبية (معالجة طرفية) — كاميرات ${g.name}`, value: `${round(d)} شخص/م²، ${run} دقيقة متصلة ≥ ${TERMS.crowd.threshold}` },
                      { name: report.source, value: report.text }],
            policies: g.policies, payoutEach: TERMS.crowd.payout, total: g.policies * TERMS.crowd.payout, payRef: ref(id) };
          triggers.push(tr);
          alerts.push({ t, level: "critical", scope: g.name, text: `تحقق مؤشر الازدحام الخطر (مصدران) — ${UNDERWRITER} تصرف ${TERMS.crowd.payout.toLocaleString("en-US")} ريال لـ ${g.policies.toLocaleString("en-US")} وثيقة` });
        }
      } else if (run > 0) {
        alerts.push({ t, level: "ok", scope: g.name, text: `عادت الكثافة دون العتبة بعد ${run} دقائق — لا صرف (الشرط 10 دقائق + بلاغ رسمي)` });
        raw.push({ t, kind: "SIGNAL_CLEARED", text: `${g.name}: زوال التجاوز دون تحقق المؤشر`, data: { gate: g.id, minutesAbove: run } });
        run = 0;
      }
    }
  }
  alerts.push({ t: EVENT.kickoff, level: "info", scope: "الفعالية", text: "مؤشر الإلغاء/التأجيل: انطلقت المباراة في موعدها — لم يتحقق" });

  for (const tr of triggers) {
    raw.push({ t: tr.confirmedAt, kind: "TRIGGER_CONFIRMED", text: `تأكيد مؤشر ${TNAME[tr.type]} — ${tr.scopeName}`, data: { id: tr.id, sources: tr.sources, runStart: tr.runStart } });
    raw.push({ t: tr.matchedAt, kind: "POLICIES_MATCHED", text: `تحديد ${tr.policies.toLocaleString("en-US")} وثيقة متأثرة (${tr.scopeName})`, data: { id: tr.id, policies: tr.policies } });
    raw.push({ t: tr.instructedAt, kind: "PAYOUT_INSTRUCTED", text: `أمر صرف آلي إلى ${UNDERWRITER} (${tr.payRef})`, data: { id: tr.id, ref: tr.payRef } });
    raw.push({ t: tr.settledAt, kind: "PAYOUT_SETTLED", text: `${UNDERWRITER} صرفت ${tr.total.toLocaleString("en-US")} ريال عبر مزوّد الدفع المرخّص إلى بطاقات الزوار`, data: { id: tr.id, each: tr.payoutEach, total: tr.total, ref: tr.payRef } });
  }
  raw.sort((a, b) => a.t - b.t);
  let prev = "0".repeat(64);
  const audit: AuditEntry[] = raw.map((r, i) => {
    const body = JSON.stringify({ seq: i + 1, t: r.t, kind: r.kind, text: r.text, data: r.data, prev });
    const hash = sha256(body);
    const e = { seq: i + 1, ...r, prev, hash };
    prev = hash;
    return e;
  });
  alerts.sort((a, b) => a.t - b.t);
  guides.sort((a, b) => a.t - b.t);
  triggers.sort((a, b) => a.confirmedAt - b.confirmedAt);
  return { sc, season, triggers, alerts, guides, audit };
}

const cache: Partial<Record<string, Timeline>> = {};
export const getTimeline = (sc: ScenarioId, season: Season = "summer") => (cache[season + sc] ??= computeTimeline(sc, season));

export interface LiveState {
  t: number; season: Season; minute: Minute; triggers: Trigger[]; alerts: Alert[]; guides: Guide[]; audit: AuditEntry[];
  settled: number; pending: number; paidPolicies: number; limitUsed: number; retained: number; ceded: number;
  wxRun: Record<ZoneId, number>; crowdRun: Record<GateId, number>;
}

export function liveState(sc: ScenarioId, t: number, season: Season = "summer"): LiveState {
  const S = getScenario(sc, season), TL = getTimeline(sc, season), W = wx(season);
  const tt = Math.min(EVENT.simEnd, Math.max(EVENT.simStart, Math.floor(t)));
  const minute = S.minutes[tt - EVENT.simStart];
  const triggers = TL.triggers.filter((x) => x.confirmedAt <= tt);
  const settled = triggers.filter((x) => x.settledAt <= tt).reduce((s, x) => s + x.total, 0);
  const pending = triggers.filter((x) => x.settledAt > tt).reduce((s, x) => s + x.total, 0);
  const paidPolicies = triggers.filter((x) => x.settledAt <= tt).reduce((s, x) => s + x.policies, 0);
  const used = settled + pending;
  const wxRun = {} as Record<ZoneId, number>, crowdRun = {} as Record<GateId, number>;
  for (const z of ZONES) {
    let r = 0;
    for (let k = tt; k >= EVENT.fanZoneOpen; k--) {
      const m = S.minutes[k - EVENT.simStart]; const zh = m.zone[z.id].hi, nh = m.ncm.hi;
      if (W.hit(zh) && (W.hit(nh) || Math.abs(nh - zh) <= W.ncmTolerance) && (!z.outdoor || k <= EVENT.fanZoneClose)) r++; else break;
    }
    wxRun[z.id] = r;
  }
  for (const g of GATES) {
    let r = 0;
    for (let k = tt; k >= EVENT.simStart; k--) { if (S.minutes[k - EVENT.simStart].gate[g.id] >= TERMS.crowd.threshold) r++; else break; }
    crowdRun[g.id] = r;
  }
  return {
    t: tt, season, minute, triggers, alerts: TL.alerts.filter((a) => a.t <= tt), guides: TL.guides.filter((g) => g.t <= tt), audit: TL.audit.filter((a) => a.t <= tt),
    settled, pending, paidPolicies, limitUsed: used / TERMS.eventLimit, retained: Math.min(used, TERMS.retention), ceded: Math.max(0, used - TERMS.retention), wxRun, crowdRun,
  };
}

export const KEY_MOMENTS = (sc: ScenarioId, season: Season = "summer") => {
  const TL = getTimeline(sc, season);
  const w = TL.triggers.find((x) => x.type === "heat" || x.type === "cold");
  const crowd = TL.triggers.find((x) => x.type === "crowd");
  const guide = TL.guides.find((g) => g.audience === "visitor" && g.scope === "FZ");
  return [
    { t: EVENT.simStart, label: "قبل فتح الساحة" },
    { t: EVENT.fanZoneOpen + 5, label: "افتتاح الساحة" },
    ...(guide ? [{ t: guide.t + 1, label: "توجيه الزوار" }] : []),
    ...(w ? [{ t: w.confirmedAt - 3, label: season === "summer" ? "قبيل تحقق الحرّ" : "قبيل تحقق البرد" }] : []),
    { t: 20 * 60 + 25, label: "ذروة الدخول" },
    { t: EVENT.finalWhistle + 2, label: "صافرة النهاية" },
    ...(crowd ? [{ t: crowd.confirmedAt - 2, label: "قبيل تأكيد الازدحام" }] : [{ t: EVENT.finalWhistle + 10, label: "ذروة البوابة 7" }]),
    { t: EVENT.simEnd, label: "نهاية الفعالية" },
  ];
};
