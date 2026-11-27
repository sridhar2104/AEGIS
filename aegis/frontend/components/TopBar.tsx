"use client";
import { useEffect, useState } from "react";
import { api, post } from "@/lib/api";
import { hhmm, inr, n } from "@/lib/format";

export function TopBar({ live, onError }: { live: any; onError: (e: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const llm = live.snap?.llm;
  const run = async (key: string, fn: () => Promise<any>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e: any) {
      onError(e.message || String(e));
    } finally {
      setTimeout(() => setBusy(null), 600);
    }
  };
  const btn = (key: string, label: string, path: string, cls = "btn") => (
    <button className={cls} disabled={!!busy} onClick={() => run(key, () => post(path))}>
      {busy === key ? "…" : label}
    </button>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur">
      <div className="mx-auto max-w-[1680px] px-5 py-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 grid place-items-center font-black text-ink">Æ</div>
          <div>
            <div className="font-bold tracking-wide leading-tight">AEGIS <span className="text-dim font-normal">Control Tower</span></div>
            <div className="text-[11px] text-dim leading-tight">Disruption Recovery &amp; Asset Response Orchestrator</div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className={`chip border ${live.connected ? "border-emerald-500/40 text-emerald-300 bg-emerald-500/10" : "border-rose-500/40 text-rose-300 bg-rose-500/10"}`}>
            ● {live.connected ? "LIVE" : "OFFLINE"}
          </span>
          <span className={`chip border ${llm?.enabled ? "border-violet-500/40 text-violet-200 bg-violet-500/10" : "border-line text-dim"}`}
            title={llm?.enabled ? `${llm.model_fast} / ${llm.model_pro}` : "Set GEMINI_API_KEY for Gemini; deterministic agents active"}>
            ✦ {llm?.enabled ? "Gemini" : "Rules engine"}
          </span>
          <span className="chip border border-line text-dim">⎇ {live.snap?.orchestrator === "langgraph" ? "LangGraph" : "Graph runner"}</span>
          <span className="chip border border-line text-dim num">{live.snap ? `${live.snap.counts.flights}✈ ${live.snap.counts.trains}🚆 ${n(live.snap.counts.passengers)} pax` : ""}</span>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="panel-h mr-1">Inject</span>
          {btn("storm", "⛈ Thunderstorm DEL", "/api/scenarios/thunderstorm_del/inject", "btn btn-danger")}
          {btn("signal", "🚦 Signal failure NDLS–AGC", "/api/scenarios/signal_failure_agc/inject", "btn btn-danger")}
          {btn("flood", "🌊 Runway flood DEL", "/api/scenarios/runway_flood_del/inject", "btn btn-danger")}
          {btn("engine", "✈ Engine fault", "/api/scenarios/engine_fault_del/inject", "btn btn-danger")}
          <span className="panel-h ml-2 mr-1">New info</span>
          {btn("early", "Storm clears early", "/api/updates/storm_clears_early")}
          {btn("ext", "Storm extends", "/api/updates/storm_extends")}
          {btn("cable", "Field: cable damage", "/api/updates/repair_extended")}
          <span className="mx-1 h-6 w-px bg-line" />
          <button className="btn" onClick={() => run("clk", () => post("/api/clock", { action: live.paused ? "resume" : "pause" }))}>
            {live.paused ? "▶" : "❚❚"} <span className="num">{hhmm(live.simNow)}</span>
          </button>
          <select className="btn !px-2" value={String(live.rate)} onChange={(e) => run("rate", () => post("/api/clock", { action: "rate", rate: Number(e.target.value) }))}>
            {[0, 0.25, 0.5, 1, 2, 4].map((r) => <option key={r} value={String(r)}>{r}× min/s</option>)}
          </select>
          <button className="btn" onClick={() => run("reset", () => post("/api/reset"))}>⟲ Reset</button>
        </div>
      </div>
    </header>
  );
}

export function KpiStrip({ live }: { live: any }) {
  const k = live.kpis || {};
  const ds = Object.values(live.disruptions || {}) as any[];
  const imps = Object.values(live.impacts || {}) as any[];
  const flights = imps.reduce((a, i) => a + (i.flights_affected || 0), 0);
  const trains = imps.reduce((a, i) => a + (i.trains_affected || 0), 0);
  const pax = imps.reduce((a, i) => a + (i.pax_affected || 0), 0);
  const tiles = [
    { label: "Active disruptions", value: k.active_disruptions ?? ds.length, tone: (k.active_disruptions || 0) > 0 ? "text-rose-300" : "text-emerald-300" },
    { label: "Flights / trains hit", value: `${flights} / ${trains}`, tone: "text-amber-200" },
    { label: "Passengers affected", value: n(pax), tone: "text-amber-200" },
    { label: "Time to decision", value: k.avg_decision_secs != null ? `${Math.round(k.avg_decision_secs)}s` : "—", sub: `manual ≈ ${k.manual_baseline_min ?? 45} min`, tone: "text-cyan-200" },
    { label: "Saved vs reactive", value: inr(k.savings || 0), tone: "text-emerald-300" },
    { label: "Same-day re-accommodation", value: k.reaccommodation_pct != null ? `${k.reaccommodation_pct}%` : "—", tone: "text-emerald-300" },
    { label: "Travellers notified", value: n(k.notified || 0), sub: `${k.self_service || 0} self-service`, tone: "text-violet-200" },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
      {tiles.map((t) => (
        <div key={t.label} className="panel px-4 py-3">
          <div className="text-[11px] text-dim">{t.label}</div>
          <div className={`num text-xl font-semibold mt-0.5 ${t.tone}`}>{t.value}</div>
          {t.sub && <div className="text-[10px] text-dim mt-0.5">{t.sub}</div>}
        </div>
      ))}
    </div>
  );
}

export function Toast({ msg, onClose }: { msg: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [msg, onClose]);
  if (!msg) return null;
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 panel px-4 py-2.5 text-sm border-rose-500/50 text-rose-200 slide-in">{msg}</div>
  );
}
