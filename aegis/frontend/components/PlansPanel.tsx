"use client";
import { useEffect, useMemo, useState } from "react";
import { post } from "@/lib/api";
import { hhmm, inr, n, pct } from "@/lib/format";

const PLAN_COLORS = ["#22d3ee", "#a78bfa", "#34d399"];

function Radar({ plans }: { plans: any[] }) {
  const axes = plans[0] ? Object.keys(plans[0].radar || {}) : [];
  const R = 92;
  const cx = 120;
  const cy = 112;
  const pt = (i: number, v: number) => {
    const a = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
    return [cx + Math.cos(a) * R * (v / 100), cy + Math.sin(a) * R * (v / 100)];
  };
  return (
    <svg viewBox="0 0 240 228" className="w-full max-w-[280px]">
      {[25, 50, 75, 100].map((r) => (
        <polygon key={r} points={axes.map((_, i) => pt(i, r).join(",")).join(" ")} fill="none" stroke="#1e293b" />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 118);
        const [lx, ly] = pt(i, 100);
        return (
          <g key={a}>
            <line x1={cx} y1={cy} x2={lx} y2={ly} stroke="#1e293b" />
            <text x={x} y={y + 3} textAnchor="middle" fontSize="9.5" fill="#94a3b8">{a}</text>
          </g>
        );
      })}
      {plans.map((p, k) => (
        <polygon key={p.id} points={axes.map((a, i) => pt(i, p.radar[a]).join(",")).join(" ")}
          fill={PLAN_COLORS[k]} fillOpacity={p.recommended ? 0.22 : 0.08} stroke={PLAN_COLORS[k]} strokeWidth={p.recommended ? 2.2 : 1.2} />
      ))}
    </svg>
  );
}

function ConfRing({ value, color }: { value: number; color: string }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 52 52" className="w-14 h-14">
      <circle cx="26" cy="26" r={r} stroke="#1e293b" strokeWidth="5" fill="none" />
      <circle cx="26" cy="26" r={r} stroke={color} strokeWidth="5" fill="none" strokeDasharray={`${c * value} ${c}`} strokeLinecap="round" transform="rotate(-90 26 26)" />
      <text x="26" y="30" textAnchor="middle" fontSize="12" fontWeight="700" fill="#e2e8f0">{Math.round(value * 100)}</text>
    </svg>
  );
}

const KPI_ROWS: [string, string, (k: any) => string][] = [
  ["Direct cost", "direct_cost", (k) => inr(k.direct_cost)],
  ["Passenger-delay minutes", "pax_delay_minutes", (k) => n(k.pax_delay_minutes)],
  ["Stranded overnight", "stranded_overnight", (k) => n(k.stranded_overnight)],
  ["Re-accommodated same day", "rebooked_same_day", (k) => n(k.rebooked_same_day)],
  ["Missed connections unprotected", "missed_unprotected", (k) => n(k.missed_unprotected)],
  ["Cancellations", "cancellations", (k) => n(k.cancellations)],
  ["Crew breaches unresolved", "crew_unresolved", (k) => n(k.crew_unresolved)],
  ["Reserve crews used", "reserves_used", (k) => n(k.reserves_used)],
  ["Rail / partner moves", "rail_transfers", (k) => `${n(k.rail_transfers)} / ${n(k.interline)}`],
  ["Priority pax protected", "priority_protected_pct", (k) => `${k.priority_protected_pct}%`],
  ["CO₂ vs schedule", "co2_delta_t", (k) => `${k.co2_delta_t > 0 ? "+" : ""}${k.co2_delta_t} t`],
];
const LOWER_BETTER = new Set(["direct_cost", "pax_delay_minutes", "stranded_overnight", "missed_unprotected", "cancellations", "crew_unresolved", "reserves_used", "co2_delta_t"]);

export default function PlansPanel({ live, did, onError }: { live: any; did: string | null; onError: (e: string) => void }) {
  const payload = did ? live.plans[did] : null;
  const d = did ? live.disruptions[did] : null;
  const impact = did ? live.impacts[did] : null;
  const [weights, setWeights] = useState<Record<string, number>>({ cost: 30, passengers: 40, ops: 20, co2: 10 });
  const [protect, setProtect] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [chat, setChat] = useState<{ q: string; a: string; src?: string }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (payload?.weights) {
      const w = payload.weights;
      setWeights({ cost: Math.round(w.cost * 100), passengers: Math.round(w.passengers * 100), ops: Math.round(w.ops * 100), co2: Math.round(w.co2 * 100) });
    }
  }, [payload?.revision, did]);
  useEffect(() => { setChat([]); setProtect([]); }, [did]);

  const plans: any[] = payload?.plans || [];
  const awaiting = d?.status === "awaiting_approval";
  const best = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [, key] of KPI_ROWS) {
      const vals = plans.map((p) => p.kpis?.[key] ?? 0);
      out[key] = LOWER_BETTER.has(key) ? Math.min(...vals) : Math.max(...vals);
    }
    return out;
  }, [plans]);

  if (!did || !d) return <div className="text-sm text-dim p-6 text-center">Select a disruption to review its recovery plans.</div>;
  if (!payload || plans.length === 0)
    return <div className="text-sm text-dim p-6 text-center">{d.status === "rejected" ? "Plans rejected — manual control." : "Planner and Critic agents are building recovery options…"}</div>;

  const decide = async (body: any, key: string) => {
    setBusy(key);
    try {
      await post(`/api/disruptions/${did}/decision`, { controller: "Duty Controller (OCC)", ...body });
    } catch (e: any) {
      onError(e.message);
    } finally {
      setBusy(null);
    }
  };
  const ask = async (question: string) => {
    if (!question.trim()) return;
    setBusy("ask");
    try {
      const r = await post(`/api/disruptions/${did}/ask`, { question });
      setChat((c) => [...c, { q: question, a: r.answer, src: r.source }]);
      setQ("");
    } catch (e: any) {
      onError(e.message);
    } finally {
      setBusy(null);
    }
  };
  const diff = payload.diff;
  const candidates = (impact?.affected_trips || []).filter((t: any) => t.mode === "flight").slice(0, 14);

  return (
    <div className="space-y-4">
      {/* headline */}
      <div className="flex flex-wrap items-start gap-3 justify-between">
        <div className="max-w-[980px]">
          <div className="text-[11px] text-dim uppercase tracking-widest">Revision {payload.revision} · {awaiting ? "awaiting controller approval" : d.status}</div>
          <div className="text-[15px] mt-1 text-slate-200"><span className="text-violet-300 font-semibold">✦ Critic:</span> {payload.headline}</div>
        </div>
        {awaiting && <span className="chip border border-amber-400/60 bg-amber-500/15 text-amber-200 glow">⏸ Human approval required</span>}
      </div>

      {diff && (
        <div className="rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/5 p-3 text-sm slide-in">
          <b className="text-fuchsia-200">What changed (rev {diff.previous_revision} → {payload.revision}):</b>{" "}
          window now {hhmm(d.start)}–{hhmm(d.start + d.est_duration)}.{" "}
          Recommended {diff.strategy_changed ? <b>switches from {diff.previous_label} · {diff.previous_title} to {diff.new_label}</b> : <>stays <b>{diff.new_label}</b></>}.{" "}
          Cost <b className={diff.cost_delta <= 0 ? "text-emerald-300" : "text-rose-300"}>{diff.cost_delta <= 0 ? "−" : "+"}{inr(Math.abs(diff.cost_delta))}</b>,{" "}
          passenger delay <b className={diff.pax_delay_delta <= 0 ? "text-emerald-300" : "text-rose-300"}>{diff.pax_delay_delta <= 0 ? "−" : "+"}{n(Math.abs(diff.pax_delay_delta))} min</b>,{" "}
          overnight {diff.stranded_delta <= 0 ? "−" : "+"}{Math.abs(diff.stranded_delta)}. Confidence {pct(diff.confidence_prev)} → {pct(diff.confidence_new)}.
        </div>
      )}

      <div className="grid xl:grid-cols-[1fr_300px] gap-4">
        {/* plan cards */}
        <div className="grid md:grid-cols-3 gap-3">
          {plans.map((p, k) => {
            const isActive = payload.active_plan === p.id || p.status === "approved";
            return (
              <div key={p.id} className={`rounded-2xl border p-4 flex flex-col gap-3 ${p.recommended ? "border-cyan-400/60 bg-cyan-500/[0.04]" : "border-line"} ${isActive ? "ring-2 ring-emerald-400/60" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="h-7 w-7 rounded-lg grid place-items-center font-black text-ink" style={{ background: PLAN_COLORS[k] }}>{p.label}</span>
                      <span className="font-semibold">{p.title}</span>
                    </div>
                    <div className="text-[12px] text-dim mt-1">{p.tagline}</div>
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                      {p.recommended && <span className="chip border border-cyan-400/60 text-cyan-200 bg-cyan-500/10">★ AI recommended</span>}
                      {p.pareto && <span className="chip border border-line text-slate-300">Pareto-optimal</span>}
                      {isActive && <span className="chip border border-emerald-400/60 text-emerald-200 bg-emerald-500/10">✓ ACTIVE</span>}
                      {p.status === "superseded" && <span className="chip border border-line text-dim">superseded</span>}
                    </div>
                  </div>
                  <div className="text-center">
                    <ConfRing value={p.confidence?.score || 0} color={PLAN_COLORS[k]} />
                    <div className="text-[10px] text-dim -mt-0.5">confidence</div>
                  </div>
                </div>

                <div className="space-y-1">
                  {Object.entries(p.confidence?.components || {}).map(([c, v]: any) => (
                    <div key={c} className="flex items-center gap-2 text-[11px]">
                      <span className={`w-[132px] ${p.confidence.weakest === c ? "text-amber-300" : "text-dim"}`}>{c.replace(/_/g, " ")}</span>
                      <div className="flex-1 h-1.5 rounded bg-slate-800"><div className="h-1.5 rounded" style={{ width: `${v * 100}%`, background: PLAN_COLORS[k] }} /></div>
                      <span className="num w-8 text-right">{Math.round(v * 100)}</span>
                    </div>
                  ))}
                </div>

                <table className="w-full text-[12px]">
                  <tbody>
                    {KPI_ROWS.map(([label, key, fmt]) => (
                      <tr key={key} className="border-t border-line/60">
                        <td className="py-1 text-dim">{label}</td>
                        <td className={`py-1 text-right num ${plans.length > 1 && (p.kpis?.[key] ?? 0) === best[key] ? "text-emerald-300 font-semibold" : ""}`}>{fmt(p.kpis)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="text-[12.5px] text-slate-300 leading-snug">{p.explanation}</div>
                <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                  <ul className="space-y-0.5">{(p.pros || []).map((x: string) => <li key={x} className="text-emerald-300">+ {x}</li>)}</ul>
                  <ul className="space-y-0.5">{(p.cons || []).map((x: string) => <li key={x} className="text-rose-300">− {x}</li>)}</ul>
                </div>

                <button className="text-left text-[11.5px] text-cyan-300 hover:underline" onClick={() => setExpanded(expanded === p.id ? null : p.id)}>
                  {expanded === p.id ? "Hide" : "Show"} actions &amp; cost breakdown ({Object.entries(p.action_counts || {}).filter(([, v]: any) => v).map(([kk, v]) => `${v} ${kk.replace("_", " ")}`).join(", ")})
                </button>
                {expanded === p.id && (
                  <div className="space-y-2 slide-in">
                    <ul className="text-[11.5px] space-y-1 max-h-48 overflow-auto scroll-thin pr-1">
                      {p.actions.map((a: any, i: number) => (
                        <li key={i} className="flex gap-1.5"><span className={`chip !px-1.5 border border-line ${a.type === "cancel" ? "text-rose-300" : a.type === "crew_reserve" ? "text-sky-300" : "text-dim"}`}>{a.type.replace("_", " ")}</span><span className="text-slate-300">{a.detail}</span></li>
                      ))}
                    </ul>
                    <table className="w-full text-[11.5px]">
                      <tbody>
                        {Object.entries(p.cost_breakdown || {}).map(([kk, v]: any) => (
                          <tr key={kk} className="border-t border-line/50"><td className="py-0.5 text-dim">{kk}</td><td className={`py-0.5 text-right num ${v < 0 ? "text-emerald-300" : ""}`}>{inr(v)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="mt-auto pt-1">
                  {awaiting ? (
                    <button className={`btn w-full ${p.recommended ? "btn-ok" : ""}`} disabled={!!busy} onClick={() => decide({ action: "approve", plan_id: p.id, reason: p.recommended ? "AI recommendation accepted" : "Controller override" }, p.id)}>
                      {busy === p.id ? "Executing…" : p.recommended ? `✓ Approve ${p.label} & notify travellers` : `Approve ${p.label} (override)`}
                    </button>
                  ) : (
                    <div className="text-[11px] text-dim text-center">{isActive ? "Executed · travellers notified" : p.status}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* right rail: radar, weights, protect, ask */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-line p-3">
            <div className="panel-h mb-1">Trade-off radar</div>
            <Radar plans={plans} />
            <div className="flex justify-center gap-3 text-[11px]">
              {plans.map((p, k) => <span key={p.id} style={{ color: PLAN_COLORS[k] }}>■ {p.label} {p.title}</span>)}
            </div>
          </div>

          {awaiting && (
            <div className="rounded-2xl border border-line p-3 space-y-2">
              <div className="panel-h">Controller priorities</div>
              {Object.keys(weights).map((w) => (
                <div key={w} className="flex items-center gap-2 text-[12px]">
                  <span className="w-20 capitalize text-dim">{w === "ops" ? "crew & ops" : w === "co2" ? "CO₂" : w}</span>
                  <input type="range" min={0} max={80} value={weights[w]} onChange={(e) => setWeights({ ...weights, [w]: Number(e.target.value) })} className="flex-1" />
                  <span className="num w-8 text-right">{weights[w]}</span>
                </div>
              ))}
              <div className="panel-h pt-1">Protect flights (never cancel)</div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-auto scroll-thin">
                {candidates.map((t: any) => (
                  <button key={t.id} onClick={() => setProtect((p) => (p.includes(t.id) ? p.filter((x) => x !== t.id) : [...p, t.id]))}
                    className={`chip border ${protect.includes(t.id) ? "border-cyan-400/70 bg-cyan-500/15 text-cyan-100" : "border-line text-dim"}`}>
                    {t.number} {t.origin}→{t.dest}
                  </button>
                ))}
              </div>
              <button className="btn btn-ai w-full" disabled={!!busy}
                onClick={() => decide({ action: "modify", protect, weights: Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, v / 100])) }, "modify")}>
                {busy === "modify" ? "Re-planning…" : "↻ Re-plan with my constraints"}
              </button>
              <div className="flex gap-2">
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (for audit)" className="flex-1 rounded-lg bg-ink border border-line px-2 py-1.5 text-[12px]" />
                <button className="btn btn-danger" disabled={!!busy} onClick={() => decide({ action: "reject", reason: reason || "Manual handling" }, "reject")}>Reject</button>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-line p-3">
            <div className="panel-h mb-2">Ask the explainer</div>
            <div className="space-y-2 max-h-56 overflow-auto scroll-thin text-[12.5px] pr-1">
              {chat.map((c, i) => (
                <div key={i} className="space-y-1">
                  <div className="text-cyan-200">› {c.q}</div>
                  <div className="text-slate-300 bg-violet-500/5 border border-violet-500/20 rounded-lg p-2">{c.a}{c.src && c.src !== "rules" && <span className="text-violet-300 text-[10px]"> ✦ {c.src}</span>}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 my-2">
              {["Why not plan A?", "Why not plan B?", "How confident is the recommendation?", "What happens to crew?"].map((s) => (
                <button key={s} className="chip border border-line text-dim hover:text-white" onClick={() => ask(s)}>{s}</button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about trade-offs…" className="flex-1 rounded-lg bg-ink border border-line px-2 py-1.5 text-[12px]" />
              <button className="btn" disabled={busy === "ask"}>{busy === "ask" ? "…" : "Ask"}</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
