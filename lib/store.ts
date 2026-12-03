"use client";
// حالة المحاكاة المشتركة بين الصفحات: الساعة، السيناريو، الموسم، وثيقة المستخدم.
import { create } from "zustand";
import { EVENT, GateId, ScenarioId, Season, ZONES, ZoneId, premiumFor } from "./config";

export interface MyPolicy {
  id: string; holder: string; zone: ZoneId; gate: GateId; seat: string; ticket: number; issuedAt: string;
  season: Season; prot: number; data: number; premium: number; paidBy: "visitor" | "organizer";
}

interface SimState {
  t: number; playing: boolean; speed: number; scenario: ScenarioId; season: Season; myPolicy: MyPolicy | null; hydrated: boolean;
  setT: (t: number) => void; play: () => void; pause: () => void; setSpeed: (s: number) => void; setScenario: (s: ScenarioId) => void; setSeason: (s: Season) => void;
  buy: (p: { holder: string; zone: ZoneId; gate: GateId; seat: string; ticket: number; paidBy: "visitor" | "organizer" }) => MyPolicy; clearPolicy: () => void; reset: () => void; hydrate: () => void;
}

export const STORE_KEY = "rifada-demo-v2";
const save = (s: Partial<SimState>) => { try { sessionStorage.setItem(STORE_KEY, JSON.stringify({ scenario: s.scenario, season: s.season, myPolicy: s.myPolicy, t: s.t })); } catch { /* تخزين غير متاح */ } };

export const useSim = create<SimState>((set, get) => ({
  t: EVENT.simStart, playing: false, speed: 6, scenario: "A", season: "summer", myPolicy: null, hydrated: false,
  setT: (t) => { const v = Math.max(EVENT.simStart, Math.min(EVENT.simEnd, t)); set({ t: v }); save({ ...get(), t: v }); },
  play: () => set({ playing: true }), pause: () => { set({ playing: false }); save(get()); }, setSpeed: (speed) => set({ speed }),
  setScenario: (scenario) => { set({ scenario }); save({ ...get(), scenario }); },
  // تغيير الموسم يغيّر الفعالية كلها؛ تُلغى الوثيقة التجريبية السابقة لأنها لفعالية أخرى
  setSeason: (season) => { const cur = get().myPolicy; const myPolicy = cur && cur.season !== season ? null : cur; set({ season, myPolicy, t: EVENT.simStart, playing: false }); save({ ...get(), season, myPolicy, t: EVENT.simStart }); },
  buy: (p) => {
    const rnd = Math.floor(Math.random() * 90000) + 10000;
    const season = get().season, outdoor = ZONES.find((z) => z.id === p.zone)!.outdoor, pr = premiumFor(season, outdoor);
    const pol: MyPolicy = { ...p, id: `RF-2027-${rnd}`, issuedAt: new Date().toISOString(), season, prot: pr.prot, data: pr.data, premium: pr.total };
    set({ myPolicy: pol }); save({ ...get(), myPolicy: pol }); return pol;
  },
  clearPolicy: () => { set({ myPolicy: null }); save({ ...get(), myPolicy: null }); },
  reset: () => { set({ t: EVENT.simStart, playing: false }); save({ ...get(), t: EVENT.simStart }); },
  hydrate: () => {
    if (get().hydrated) return;
    try {
      const raw = sessionStorage.getItem(STORE_KEY);
      if (raw) { const v = JSON.parse(raw); set({ scenario: v.scenario ?? "A", season: v.season ?? "summer", myPolicy: v.myPolicy ?? null, t: v.t ?? EVENT.simStart }); }
    } catch { /* تجاهل */ }
    set({ hydrated: true });
  },
}));
