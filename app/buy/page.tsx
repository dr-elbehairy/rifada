"use client";
import Link from "next/link";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Card, PageHead, Phone } from "@/components/ui";
import { EVENT_INFO, TERMS, UNDERWRITER_FULL, ZONES, fmtN, premiumFor, wx } from "@/lib/config";
import { useSim } from "@/lib/store";
import { TICKETS } from "@/lib/tickets";
import { sha256 } from "@/lib/util";

type Step = 0 | 1 | 2 | 3;
type Choice = "none" | "visitor" | "organizer";

export default function Buy() {
  const { buy, myPolicy, season } = useSim();
  const W = wx(season), INFO = EVENT_INFO[season];
  const [step, setStep] = useState<Step>(0);
  const [sel, setSel] = useState(TICKETS[0].key);
  const [choice, setChoice] = useState<Choice>("none"); // اختياري: غير محدد مسبقًا
  const [name, setName] = useState("عبدالله المطيري");
  const [c1, setC1] = useState(false);
  const [c2, setC2] = useState(false);
  const tk = TICKETS.find((x) => x.key === sel)!;
  const outdoor = ZONES.find((z) => z.id === tk.zone)!.outdoor;
  const pr = premiumFor(season, outdoor);
  const shield = choice !== "none";
  const visitorPays = choice === "visitor" ? pr.total : 0;
  const total = tk.price + visitorPays;
  const [issued, setIssued] = useState<ReturnType<typeof buy> | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const pay = () => {
    const t0 = performance.now();
    if (!shield) { setIssued(null); setStep(3); setLog(["تذكرة بلا حماية رِفادة: لا وثيقة (الحماية اختيارية)"]); return; }
    const p = buy({ holder: name, zone: tk.zone, gate: tk.gate, seat: tk.seat, ticket: tk.price, paidBy: choice === "organizer" ? "organizer" : "visitor" });
    const h = sha256(JSON.stringify(p));
    setIssued(p);
    setLog([
      `POST /policies → 201 Created (${p.id})`,
      `المُصدِر: ${UNDERWRITER_FULL}`,
      `ربط الوثيقة بالمنطقة ${tk.zone} والبوابة ${tk.gate} ونافذة التغطية (${season === "summer" ? "مؤشر الحرّ" : "مؤشر البرد"} + الازدحام + الإلغاء)`,
      p.paidBy === "organizer" ? "القسط: مشمول من الجهة المنظِّمة (وثيقة جماعية)" : `القسط ${p.premium} ر.س = حماية ${p.prot} + مكوّن بيانات ${p.data} (تقديري)`,
      `قيد سجل التدقيق: POLICY_ISSUED · بصمة ${h.slice(0, 16)}…`,
      `زمن الإصدار: ${(performance.now() - t0).toFixed(1)} ملّي ثانية`,
    ]);
    setStep(3);
  };

  const opt = (k: Choice, title: string, sub: string, right?: string) => (
    <button onClick={() => setChoice(k)} className={`w-full text-right rounded-xl border px-3 py-2.5 ${choice === k ? "border-navy bg-[#eef1f8]" : "border-line bg-white"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2"><span className={`w-4 h-4 rounded-full border-2 ${choice === k ? "border-navy bg-navy" : "border-[#b9bfcc]"}`} /><span className="font-semibold text-[13px] text-ink">{title}</span></span>
        {right && <span className="num font-bold text-navy text-[13px] whitespace-nowrap">{right}</span>}
      </div>
      <div className="text-[11.5px] text-muted mt-0.5 pr-6">{sub}</div>
    </button>
  );

  return (
    <div className="mx-auto max-w-[1300px] px-4 py-6">
      <PageHead kicker="رحلة الزائر — الخطوة 1" title="شراء التذكرة مع رِفادة (اختياري)" sub="الحماية خيار يضيفه الزائر بنفسه في رحلة شراء التذكرة، غير محدد مسبقًا ولا يُلزمه به أحد؛ أو تشملها الجهة المنظِّمة في سعر التذكرة. الشروط كلها على شاشة واحدة قبل الدفع." />
      <div className="grid lg:grid-cols-[400px_1fr] gap-8 items-start">
        <Phone>
          <div className="bg-navy text-white px-5 pt-10 pb-4">
            <div className="text-[11.5px] opacity-80">منصة التذاكر (تجريبية)</div>
            <div className="text-[18px] font-bold leading-snug mt-0.5">{INFO.short}</div>
            <div className="text-[11.5px] opacity-80 mt-0.5">{INFO.date}</div>
          </div>
          {step === 0 && (
            <div className="p-4 space-y-2.5 fade-in">
              <div className="text-[13px] font-bold text-navy">اختر المقعد</div>
              {TICKETS.map((x) => {
                const o = ZONES.find((z) => z.id === x.zone)!.outdoor;
                return (
                  <button key={x.key} onClick={() => setSel(x.key)} className={`w-full text-right rounded-xl border px-3 py-2.5 ${sel === x.key ? "border-navy bg-[#eef1f8]" : "border-line"}`}>
                    <div className="flex justify-between"><span className="font-semibold text-[13.5px] text-ink">{x.title}</span><span className="num font-bold text-navy text-[13.5px]">{x.price} ر.س</span></div>
                    <div className="text-[11.5px] text-muted mt-0.5">{o ? (season === "summer" ? "مكشوفة · شاشات وفعاليات من 15:00" : "مكشوفة للرياح · فعاليات من 15:00") : season === "summer" ? x.note : x.note.replace("مُظلَّل ومُبرَّد", "مُغطّى ومُدفَّأ")} · حماية اختيارية {premiumFor(season, o).total} ر.س</div>
                  </button>
                );
              })}
              <button onClick={() => setStep(1)} className="w-full bg-navy text-white rounded-xl py-3 font-bold mt-2">متابعة</button>
            </div>
          )}
          {step === 1 && (
            <div className="p-4 fade-in space-y-2.5">
              <div className="text-[13px] font-bold text-navy">حماية رِفادة — اختيارية</div>
              {opt("none", "بدون حماية", "التذكرة فقط")}
              {opt("visitor", "أضف حماية رِفادة", `حماية ${pr.prot} + مكوّن بيانات ${pr.data} (تقديري)`, `+ ${pr.total} ر.س`)}
              {opt("organizer", "مشمولة من الجهة المنظِّمة", "تذكرة تشمل الحماية لكل الحضور (وثيقة جماعية) — للعرض", "0 ر.س")}
              {shield && (
                <div className="rounded-2xl border-2 border-gold bg-[#fdf9ee] p-3.5 fade-in">
                  <p className="text-[12px] text-muted">تعويض ثابت يصلك تلقائيًا من شركة التأمين، بلا مطالبة، عند تحقق أي مؤشر في منطقتك أو بوابتك:</p>
                  <ul className="mt-2 space-y-1.5 text-[12.5px]">
                    <li className="flex justify-between gap-2"><span>{W.icon} {W.name}: {W.metric} {W.cmp} {W.threshold}° لساعتين في منطقتك</span><b className="num text-navy whitespace-nowrap">{W.payout} ر.س</b></li>
                    <li className="flex justify-between gap-2"><span>👥 ازدحام خطر: ≥ 4/م² لعشر دقائق + بلاغ رسمي</span><b className="num text-navy whitespace-nowrap">1,000 ر.س</b></li>
                    <li className="flex justify-between gap-2"><span>📅 إلغاء أو تأجيل ≥ 6 ساعات</span><b className="num text-navy whitespace-nowrap">50% من التذكرة</b></li>
                  </ul>
                  <p className="text-[11px] text-muted mt-2">ومعها: 🧭 توجيه فوري إلى الأمان (بوابة أقل ازدحامًا، منطقة {season === "summer" ? "تبريد" : "تدفئة"}) قبل وقوع الضرر.</p>
                  <details className="mt-2 text-[11.5px] text-muted"><summary className="cursor-pointer text-navy font-semibold">المُصدِر والمصادر والاستثناءات</summary>
                    <p className="mt-1 leading-relaxed">المُصدِر وحامل الخطر والمعوِّض: {UNDERWRITER_FULL}. يُقاس كل مؤشر من مصدرين مستقلين (حساس الموقع والمركز الوطني للأرصاد؛ أو الرؤية الحاسوبية بمعالجة طرفية وبلاغ الدفاع المدني). لا تعويض عن أحداث خارج منطقة تذكرتك أو نافذة التغطية. مكوّن البيانات تقديري: تُحدَّد قيمة مشاركة البيانات بالاتفاق مع الجهات وتُضاف ضمن الوثيقة. يمكنك الإلغاء قبل الفعالية واسترداد القسط.</p></details>
                </div>
              )}
              <button onClick={() => setStep(2)} className="w-full bg-navy text-white rounded-xl py-3 font-bold mt-1">متابعة للدفع</button>
              <button onClick={() => setStep(0)} className="w-full text-[12.5px] text-muted">رجوع</button>
            </div>
          )}
          {step === 2 && (
            <div className="p-4 fade-in space-y-3">
              <label className="block text-[12.5px] text-muted">الاسم كما في الهوية<input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full border border-line rounded-lg px-3 py-2 text-ink" /></label>
              <div className="rounded-xl bg-fill p-3 text-[13px] space-y-1">
                <div className="flex justify-between"><span>{tk.title}</span><span className="num">{tk.price} ر.س</span></div>
                {choice === "visitor" && <>
                  <div className="flex justify-between text-[12.5px]"><span>رِفادة — قسط الحماية</span><span className="num">{pr.prot} ر.س</span></div>
                  <div className="flex justify-between text-[12.5px]"><span>رِفادة — مكوّن البيانات (تقديري)</span><span className="num">{pr.data} ر.س</span></div>
                </>}
                {choice === "organizer" && <div className="flex justify-between text-[12.5px]"><span>رِفادة — مشمولة من الجهة المنظِّمة</span><span className="num">0 ر.س</span></div>}
                <div className="flex justify-between font-bold text-navy border-t border-line pt-1"><span>الإجمالي</span><span className="num">{total} ر.س</span></div>
              </div>
              {shield && (
                <div className="space-y-1.5 text-[12px]">
                  <label className="flex gap-2"><input type="checkbox" checked={c1} onChange={(e) => setC1(e.target.checked)} /> قرأت المؤشرات والاستثناءات، وأن المعوِّض شركة تأمين مرخّصة</label>
                  <label className="flex gap-2"><input type="checkbox" checked={c2} onChange={(e) => setC2(e.target.checked)} /> أوافق على ربط تذكرتي بالوثيقة لتحديد منطقتي، وصرف التعويض إلى وسيلة الدفع نفسها، وفق <Link href="/sources/" className="underline text-navy">إشعار الخصوصية</Link></label>
                </div>
              )}
              <button disabled={shield && !(c1 && c2)} onClick={pay} className="w-full bg-goldd disabled:opacity-40 text-white rounded-xl py-3 font-bold">ادفع {total} ر.س (تجريبي)</button>
              <button onClick={() => setStep(1)} className="w-full text-[12.5px] text-muted">رجوع</button>
            </div>
          )}
          {step === 3 && (
            <div className="p-4 fade-in text-center">
              {issued ? (
                <>
                  <div className="text-[40px]">✓</div>
                  <div className="font-bold text-navy text-[16px]">تم إصدار الوثيقة</div>
                  <div className="num text-[13px] text-muted">{issued.id}</div>
                  <div className="text-[11.5px] text-muted mt-1">المُصدِر: {UNDERWRITER_FULL}</div>
                  <div className="my-4 grid place-items-center"><QRCodeSVG value={`RIFADA|${issued.id}|${issued.zone}|${issued.gate}`} size={150} fgColor="#1c2a5d" /></div>
                  <div className="text-[12.5px] text-ink">{issued.seat}</div>
                  <Link href="/policy/" className="block w-full bg-navy text-white rounded-xl py-3 font-bold mt-4">افتح وثيقتي</Link>
                  <Link href="/control/" className="block w-full border border-navy text-navy rounded-xl py-3 font-bold mt-2">تابع من غرفة المخاطر</Link>
                </>
              ) : (
                <><div className="font-bold text-navy mt-6">تمت التذكرة بلا حماية</div><p className="text-[12px] text-muted mt-1">الحماية اختيارية؛ لم يُصدر شيء.</p><button onClick={() => setStep(1)} className="mt-4 text-navy underline text-[13px]">أضف حماية رِفادة</button></>
              )}
            </div>
          )}
        </Phone>

        <div className="space-y-4">
          <Card title="ما الذي يحدث خلف الشاشة" sub="الوثيقة تُصدرها شركة التأمين المرخّصة وتُربط بالتذكرة، وتُسجَّل في سجل التدقيق المتسلسل">
            {log.length ? (
              <ol className="font-mono text-[12px] space-y-1.5" dir="rtl">{log.map((l, i) => <li key={i} className="bg-[#0f1530] text-[#d7e1ff] rounded-md px-3 py-1.5 fade-in">{l}</li>)}</ol>
            ) : (
              <ol className="list-decimal pr-5 text-[13px] space-y-1.5 text-ink">
                <li>اختيار المقعد يحدد <b>المنطقة</b> (للمؤشر الجوي) و<b>البوابة</b> (للازدحام) تلقائيًا، ومعهما السعر.</li>
                <li>الحماية <b>اختيارية</b> وغير محددة مسبقًا؛ أو تشملها الجهة المنظِّمة في التذكرة.</li>
                <li>عند الدفع تُصدر شركة التأمين الوثيقة برمز استجابة سريعة.</li>
                <li>من هنا لا يفعل الزائر شيئًا: المحرك يرصد ويوجّه، وشركة التأمين تصرف.</li>
              </ol>
            )}
          </Card>
          <Card title={`لماذا ${premiumFor(season, true).total} ريالات للساحة و${premiumFor(season, false).total} للمدرجات؟`} sub="مطابق لملف حسابات التسعير والمخاطر">
            <p className="text-[13px] leading-relaxed">القسط الصافي = Σ احتمال × نسبة المتأثرين × المبلغ؛ ثم يُقسم على نسبة الخسارة المستهدفة 62.5% (رسم رِفادة 20%، ربح ورأس مال 10%، إعادة تأمين 7.5%) ويُقرَّب لأعلى ريال بحد أدنى 3. {season === "summer" ? "الساحة المكشوفة صيفًا: 4.975 × 1.6 = 7.96 → 8" : "الساحة المكشوفة شتاءً: 3.55 × 1.6 = 5.68 → 6"}، والمدرج {season === "summer" ? "المبرّد" : "المُدفَّأ"} غير معرّض للمؤشر الجوي: 2.20 → 3. ثم يُضاف <b>مكوّن البيانات (ريال تقديري)</b> تُحدَّد قيمته بالاتفاق مع الجهات.</p>
            <Link href="/pricing/" className="inline-block mt-2 text-navy font-semibold text-[13px] underline">افتح نموذج التسعير</Link>
          </Card>
          <Card title="جرّب السيناريوهات">
            <ul className="text-[13px] space-y-1.5">
              <li>• بدّل الموسم من شريط المحاكاة: <b>صيف · الرياض</b> (مؤشر الحرّ نحو 17:12) أو <b>شتاء · تبوك</b> (مؤشر البرد نحو 20:00).</li>
              <li>• اختر <b>ساحة المشجعين</b> لترى التوجيه إلى منطقة {season === "summer" ? "التبريد" : "التدفئة"} ثم صرف المؤشر الجوي.</li>
              <li>• اختر <b>المدرج الجنوبي (مخرج البوابة 7)</b> ثم السيناريو ب لترى صرف مؤشر الازدحام نحو 23:08؛ وفي السيناريو أ يُوجَّه الزوار وتستجيب الجهة المنظِّمة فلا يقع حادث.</li>
            </ul>
            {myPolicy && <p className="text-[12px] text-muted mt-2">لديك وثيقة نشطة: <span className="num">{myPolicy.id}</span> ({fmtN(myPolicy.ticket)} ر.س).</p>}
            <p className="text-[11.5px] text-muted mt-2">شروط الازدحام: {TERMS.crowd.threshold} أشخاص/م² لمدة {TERMS.crowd.minutes} دقائق + بلاغ رسمي.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
