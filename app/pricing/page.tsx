"use client";
import { useMemo, useState } from "react";
import { SimpleBars } from "@/components/Charts";
import { Card, Kpi, PageHead } from "@/components/ui";
import { DATA_COMPONENT, fmtM } from "@/lib/config";
import { DEFAULT_LOADS, DEFAULT_MC, Loads, MCParams, PROFILES, ProfileId, TriggerAssump, price, simulateSeason } from "@/lib/pricing";

const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;

export default function Pricing() {
  const [pid, setPid] = useState<ProfileId>("summer");
  const [tr, setTr] = useState<TriggerAssump[]>(PROFILES.summer.triggers);
  const [loads, setLoads] = useState<Loads>(DEFAULT_LOADS);
  const [D, setD] = useState<number>(DATA_COMPONENT);
  const [mc, setMc] = useState<MCParams>(DEFAULT_MC);
  const P = useMemo(() => price(tr, loads, D), [tr, loads, D]);
  const R = useMemo(() => simulateSeason(tr, { ...mc, premium: P.prot }), [tr, mc, P.prot]);
  const upd = (k: number, f: keyof TriggerAssump, v: number) => setTr(tr.map((x, i) => (i === k ? { ...x, [f]: v } : x)));
  const pick = (id: ProfileId) => { setPid(id); setTr(PROFILES[id].triggers); };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6">
      <PageHead kicker="الطبقة الاكتوارية — مطابقة لملف الحسابات الاكتوارية" title="التسعير البارامتري ومحاكاة الموسم"
        sub="قسط الحماية = ⌈ Σ (احتمال المؤشر × نسبة المتأثرين × المبلغ الثابت) ÷ نسبة الخسارة المستهدفة ⌉ بحد أدنى 3 ريالات، ثم يُضاف مكوّن البيانات منفصلًا. غيّر الافتراضات ويُعاد الحساب فورًا، ومعه محاكاة مونت كارلو لـ 20,000 موسم." />
      <div className="flex flex-wrap gap-1 rounded-lg border border-line p-0.5 bg-white w-fit mb-4">
        {(Object.keys(PROFILES) as ProfileId[]).map((k) => (
          <button key={k} onClick={() => pick(k)} className={`px-3 py-1.5 rounded-md text-[13px] font-semibold ${pid === k ? "bg-navy text-white" : "text-ink"}`}>{PROFILES[k].name}</button>
        ))}
      </div>
      <div className="grid xl:grid-cols-12 gap-4">
        <Card className="xl:col-span-7" title={`افتراضات المؤشرات — ${PROFILES[pid].name}`} sub="افتراضات أولية للتخطيط؛ تُعاير لكل موقع من سجلات المركز الوطني للأرصاد وسجلات الحوادث داخل البيئة التجريبية، ويعتمدها اكتواري المكتتب">
          <table className="w-full text-[13px]">
            <thead><tr className="bg-navy text-white"><th className="p-2 text-right">المؤشر</th><th className="p-2">احتمال التحقق/فعالية</th><th className="p-2">نسبة المتأثرين</th><th className="p-2">المبلغ (ر.س)</th><th className="p-2">الخسارة المتوقعة/زائر</th></tr></thead>
            <tbody>
              {P.rows.map((r, k) => (
                <tr key={r.key} className="border-b border-line">
                  <td className="p-2 font-semibold text-navy">{r.name}</td>
                  <td className="p-2"><Num v={r.p * 100} step={0.1} onChange={(v) => upd(k, "p", v / 100)} suffix="%" /></td>
                  <td className="p-2"><Num v={r.share * 100} step={1} onChange={(v) => upd(k, "share", v / 100)} suffix="%" /></td>
                  <td className="p-2"><Num v={r.payout} step={25} onChange={(v) => upd(k, "payout", v)} /></td>
                  <td className="p-2 num font-bold text-center">{r.el.toFixed(3)}</td>
                </tr>
              ))}
              <tr className="bg-fill font-bold"><td className="p-2" colSpan={4}>القسط الصافي (الخسارة المتوقعة لكل زائر)</td><td className="p-2 num text-center">{P.el.toFixed(3)}</td></tr>
            </tbody>
          </table>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            {([["expense", "رسم رِفادة (توزيع وتشغيل)"], ["profit", "الربح وتكلفة رأس المال"], ["reins", "صافي إعادة التأمين"]] as const).map(([k, n]) => (
              <label key={k} className="text-[12.5px] text-muted">{n}
                <Num v={loads[k] * 100} step={0.5} onChange={(v) => setLoads({ ...loads, [k]: v / 100 })} suffix="% من القسط" />
              </label>
            ))}
            <label className="text-[12.5px] text-muted">مكوّن البيانات (تقديري)
              <Num v={D} step={0.25} onChange={(v) => setD(Math.max(0, v))} suffix="ر.س" />
            </label>
          </div>
          <p className="text-[12px] text-muted mt-3 leading-relaxed">مكوّن البيانات تكلفة تشغيلية لا خطر تأميني: لا يُحمَّل عليه ربح ولا إعادة تأمين. <b className="text-navy">تُحدَّد قيمة مشاركة البيانات بالاتفاق مع الجهات (الأرصاد، الدفاع المدني، الجهات المنظِّمة، منصات التذاكر) وتُضاف ضمن الوثيقة بندًا مستقلًا</b>؛ والريال الواحد تقدير تخطيطي.</p>
        </Card>
        <div className="xl:col-span-5 grid grid-cols-2 gap-3 content-start">
          <Kpi label="السعر المعلن للزائر" value={`${P.total} ر.س`} hint={`حماية ${P.prot} + بيانات ${P.data} (تقديري)`} tone="gold" big />
          <Kpi label="القسط التجاري قبل التقريب" value={`${P.gross.toFixed(2)} ر.س`} hint={`الصافي ${P.el.toFixed(3)} × ${P.mult.toFixed(2)}`} big />
          <Kpi label="نسبة الخسارة المستهدفة" value={pct(P.tlr)} hint="1 − (رسم + ربح + إعادة تأمين)" />
          <Kpi label="رسم رِفادة لكل وثيقة" value={`${P.breakdown.fee.toFixed(2)} ر.س`} tone="petrol" hint={`${pct(loads.expense, 0)} من القسط التجاري`} />
          <Card className="col-span-2" title="تفكيك قسط الحماية">
            <SimpleBars data={[{ label: "تعويضات متوقعة", value: P.breakdown.el }, { label: "رسم رِفادة", value: P.breakdown.fee }, { label: "ربح ورأس مال", value: P.breakdown.profit }, { label: "إعادة تأمين", value: P.breakdown.reins }, { label: "تقريب", value: Math.max(0, P.breakdown.rounding) }]} h={170} color="#1c2a5d" />
            <p className="text-[12px] text-muted mt-1">فرق التقريب هامش للمكتتب مقابل عدم اليقين في المعايرة الأولية. التعويضات تدفعها شركة التأمين؛ رِفادة لا تحمل خطرًا.</p>
          </Card>
        </div>
      </div>

      <Card className="mt-4" title="محاكاة مونت كارلو لموسم كامل" sub="الموسم = عدد من الفعاليات بأحجام عشوائية؛ الطقس مترابط داخل الموسم (موسم شديد يضاعف احتمال المؤشر الجوي ×2.5 مع حفظ المتوسط)؛ أعداد المتأثرين متغيرة حول الافتراض">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <label className="text-[12.5px] text-muted">فعاليات في الموسم<Num v={mc.events} step={5} onChange={(v) => setMc({ ...mc, events: Math.max(1, Math.round(v)) })} /></label>
          <label className="text-[12.5px] text-muted">احتمال موسم شديد<Num v={mc.hotSeasonProb * 100} step={5} onChange={(v) => setMc({ ...mc, hotSeasonProb: Math.min(0.39, v / 100) })} suffix="%" /></label>
          <label className="text-[12.5px] text-muted">أقل حضور<Num v={mc.minAtt} step={5000} onChange={(v) => setMc({ ...mc, minAtt: v })} /></label>
          <label className="text-[12.5px] text-muted">أعلى حضور<Num v={mc.maxAtt} step={5000} onChange={(v) => setMc({ ...mc, maxAtt: v })} /></label>
        </div>
        <div className="grid xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7"><SimpleBars data={R.hist.map((h) => ({ label: h.label, value: h.share * 100 }))} h={250} unit="%" color="#007a88" highlight={(d) => d.label.startsWith("1") || d.label.startsWith("2") || d.label.startsWith(">")} /></div>
          <div className="xl:col-span-5 grid grid-cols-2 gap-3 content-start">
            <Kpi label="متوسط نسبة الخسارة للموسم" value={pct(R.meanLR)} hint={`الوسيط ${pct(R.medianLR)} · المستهدف ${pct(P.tlr)}`} />
            <Kpi label="احتمال موسم خاسر (> 100%)" value={pct(R.pAbove100)} tone={R.pAbove100 > 0.25 ? "bad" : "warn"} hint="قبل إعادة التأمين" />
            <Kpi label="خسارة الموسم عند 99.5%" value={fmtM(R.var995Loss)} tone="bad" hint={`المتوسط ${fmtM(R.meanLoss)}`} />
            <Kpi label="أكبر خسارة فعالية عند 99.5%" value={fmtM(R.var995Event)} tone="gold" hint="أساس الحد (12 م) والاحتفاظ (2 م) وإعادة التأمين" />
          </div>
        </div>
        <p className="text-[12.5px] mt-3 leading-relaxed"><b className="text-navy">القراءة:</b> المتوسط قريب من المستهدف، لكن التوزيع ذيلي: فعالية واحدة بموجة حر أو برد قد تبلغ خسارتها أضعاف أقساطها. لذلك رُفع تحميل إعادة التأمين إلى 7.5% (إعادة التأمين تحمل نحو ثلث الخسارة صيفًا)، ويقترن المنتج بحد لكل فعالية واحتفاظ للمكتتب وسقف موسمي، ويُراقَب على مستوى الموسم والمحفظة.</p>
      </Card>
    </div>
  );
}

function Num({ v, onChange, step = 1, suffix }: { v: number; onChange: (v: number) => void; step?: number; suffix?: string }) {
  return (
    <div className="flex items-center gap-1.5 mt-1">
      <input type="number" value={Number(v.toFixed(3))} step={step} onChange={(e) => onChange(Number(e.target.value))} className="num w-24 border border-line rounded-md px-2 py-1 text-ink text-center" />
      {suffix && <span className="text-[11.5px] text-muted">{suffix}</span>}
    </div>
  );
}
