// التسعير الفني لرِفادة (v2 — مطابق لملف حسابات التسعير والمخاطر):
// القسط الصافي = Σ احتمال × نسبة المتأثرين × المبلغ؛ القسط التجاري = الصافي ÷ (1 − رسم − ربح − إعادة تأمين)؛
// قسط الحماية = max(⌈التجاري⌉، 3)؛ السعر = الحماية + مكوّن البيانات (تقديري؛ بالاتفاق مع الجهات).
// ومحاكاة مونت كارلو لموسم (نسبة الخسارة، احتمال الخسارة، VaR 99.5% للموسم وللفعالية).
import { DATA_COMPONENT, LOADS } from "./config";
import { mulberry32 } from "./util";

export type TKey = "heat" | "cold" | "crowd" | "cancel";
export interface TriggerAssump { key: TKey; name: string; p: number; share: number; payout: number }
export interface Loads { expense: number; profit: number; reins: number }
export type ProfileId = "summer" | "winter" | "covered";

export const PROFILES: Record<ProfileId, { name: string; triggers: TriggerAssump[] }> = {
  summer: { name: "فعالية صيفية خارجية", triggers: [
    { key: "heat", name: "الحرّ الشديد", p: 0.04, share: 0.3, payout: 300 },
    { key: "crowd", name: "الازدحام الخطر", p: 0.005, share: 0.05, payout: 1000 },
    { key: "cancel", name: "الإلغاء أو التأجيل", p: 0.015, share: 1, payout: 75 }] },
  winter: { name: "فعالية شتوية خارجية", triggers: [
    { key: "cold", name: "البرد الشديد", p: 0.04, share: 0.3, payout: 150 },
    { key: "crowd", name: "الازدحام الخطر", p: 0.005, share: 0.05, payout: 1000 },
    { key: "cancel", name: "الإلغاء أو التأجيل", p: 0.02, share: 1, payout: 75 }] },
  covered: { name: "فعالية مغلقة أو مدرج مُغطّى", triggers: [
    { key: "crowd", name: "الازدحام الخطر", p: 0.005, share: 0.05, payout: 1000 },
    { key: "cancel", name: "الإلغاء أو التأجيل", p: 0.015, share: 1, payout: 75 }] },
};
export const DEFAULT_LOADS: Loads = { ...LOADS };
export const MIN_PROTECTION = 3;

export function price(tr: TriggerAssump[], L: Loads, D = DATA_COMPONENT) {
  const rows = tr.map((x) => ({ ...x, el: x.p * x.share * x.payout }));
  const el = rows.reduce((s, r) => s + r.el, 0);
  const mult = 1 / (1 - L.expense - L.profit - L.reins);
  const gross = el * mult;
  const prot = Math.max(MIN_PROTECTION, Math.ceil(gross - 1e-9));
  return { rows, el, mult, gross, prot, data: D, total: prot + D, tlr: 1 - L.expense - L.profit - L.reins,
    breakdown: { el, fee: gross * L.expense, profit: gross * L.profit, reins: gross * L.reins, rounding: prot - gross } };
}

export interface MCParams { events: number; sims: number; minAtt: number; maxAtt: number; takeUp: number; premium: number; hotSeasonProb: number; seed: number }
export const DEFAULT_MC: MCParams = { events: 40, sims: 20000, minAtt: 15000, maxAtt: 60000, takeUp: 0.9, premium: 8, hotSeasonProb: 0.3, seed: 2026 };

export function simulateSeason(tr: TriggerAssump[], P: MCParams) {
  const rnd = mulberry32(P.seed);
  const Wt = tr.find((x) => x.key === "heat" || x.key === "cold"), C = tr.find((x) => x.key === "crowd"), X = tr.find((x) => x.key === "cancel");
  // ترابط الطقس داخل الموسم: موسم شديد باحتمال hotSeasonProb يضاعف احتمال المؤشر الجوي ×2.5، مع حفظ المتوسط
  const hotMult = 2.5, coolMult = (1 - P.hotSeasonProb * hotMult) / (1 - P.hotSeasonProb);
  const lr: number[] = [], loss: number[] = [], maxEvent: number[] = [];
  for (let s = 0; s < P.sims; s++) {
    const hot = rnd() < P.hotSeasonProb, pw = Wt ? Wt.p * (hot ? hotMult : Math.max(0, coolMult)) : 0;
    let L = 0, prem = 0, mx = 0;
    for (let e = 0; e < P.events; e++) {
      const pol = Math.round((P.minAtt + rnd() * (P.maxAtt - P.minAtt)) * P.takeUp);
      prem += pol * P.premium;
      let le = 0;
      if (Wt && rnd() < pw) le += pol * (Wt.share * (0.6 + 0.8 * rnd())) * Wt.payout;
      if (C && rnd() < C.p) le += pol * (C.share * (0.4 + 1.2 * rnd())) * C.payout;
      if (X && rnd() < X.p) le += pol * X.share * X.payout;
      L += le; if (le > mx) mx = le;
    }
    lr.push(L / prem); loss.push(L); maxEvent.push(mx);
  }
  const sorted = [...lr].sort((a, b) => a - b), ls = [...loss].sort((a, b) => a - b), ms = [...maxEvent].sort((a, b) => a - b);
  const q = (arr: number[], p: number) => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))];
  const bins = [0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, Infinity];
  const labels = ["< 25%", "25–50%", "50–75%", "75–100%", "100–150%", "150–200%", "200–300%", "> 300%"];
  const hist = labels.map((label, i) => ({ label, share: lr.filter((x) => x >= bins[i] && x < bins[i + 1]).length / lr.length }));
  return {
    meanLR: lr.reduce((a, b) => a + b, 0) / lr.length, medianLR: q(sorted, 0.5), pAbove100: lr.filter((x) => x > 1).length / lr.length,
    var995Loss: q(ls, 0.995), meanLoss: ls.reduce((a, b) => a + b, 0) / ls.length, var995Event: q(ms, 0.995), hist,
  };
}
