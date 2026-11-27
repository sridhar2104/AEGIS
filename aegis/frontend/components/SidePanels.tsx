"use client";
import { AGENT_COLOR, SEV_STYLE, STATUS_STYLE, hhmm } from "@/lib/format";

export function DisruptionList({ live, selected, onSelect }: { live: any; selected: string | null; onSelect: (id: string) => void }) {
  const ds = (Object.values(live.disruptions || {}) as any[]).sort((a, b) => (b.detected_ts || 0) - (a.detected_ts || 0));
  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="panel-h">Disruptions</span>
        <span className="text-[11px] text-dim">{ds.length} total</span>
      </div>
      {ds.length === 0 && (
        <div className="text-sm text-dim py-6 text-center">
          Network nominal. Inject a <b className="text-slate-300">thunderstorm</b> or <b className="text-slate-300">signal failure</b> — the Sentinel agent will detect it from the live feed.
        </div>
      )}
      <div className="space-y-2 max-h-[230px] overflow-auto scroll-thin pr-1">
        {ds.map((d) => (
          <button key={d.id} onClick={() => onSelect(d.id)}
            className={`w-full text-left rounded-xl border p-3 transition slide-in ${selected === d.id ? "border-cyan-500/60 bg-cyan-500/5" : "border-line hover:border-slate-600"}`}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-base">{d.kind === "weather" ? "⛈" : d.profile === "air_closure" ? "🌊" : d.profile === "aircraft_grounded" ? "✈" : "🛠"}</span>
              <span className="font-semibold text-sm">{d.title}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5 items-center">
              {d.severity && <span className={`chip border ${SEV_STYLE[d.severity]}`}>{d.severity.toUpperCase()}</span>}
              <span className={`chip border ${STATUS_STYLE[d.status] || "border-line"} ${d.status === "awaiting_approval" ? "glow" : ""}`}>{(d.status || "").replace("_", " ")}</span>
              {d.revision > 1 && <span className="chip border border-fuchsia-500/40 text-fuchsia-200 bg-fuchsia-500/10">rev {d.revision}</span>}
              {d.start != null && <span className="text-[11px] text-dim num">{hhmm(d.start)}–{hhmm((d.start || 0) + (d.est_duration || 0))} · P90 {d.p90_duration}m</span>}
            </div>
            {d.impact_summary && <div className="mt-1.5 text-[12px] text-dim leading-snug">{d.impact_summary}</div>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TracePanel({ live }: { live: any }) {
  const traces = live.traces || [];
  return (
    <div className="panel p-4 flex flex-col min-h-0">
      <div className="flex items-center justify-between mb-2">
        <span className="panel-h">Agent reasoning trace</span>
        <span className="text-[11px] text-dim">LangGraph · {traces.length} steps</span>
      </div>
      <div className="flex-1 overflow-auto scroll-thin space-y-1.5 pr-1 max-h-[300px]">
        {traces.length === 0 && <div className="text-sm text-dim py-4">Agents idle — watching weather &amp; asset-health streams…</div>}
        {traces.map((t: any, i: number) => (
          <div key={i} className={`text-[12.5px] leading-snug border-l-2 pl-2.5 py-0.5 slide-in ${t.level === "error" ? "border-rose-500" : t.level === "warn" ? "border-amber-500" : "border-line"}`}>
            <span className={`font-semibold ${AGENT_COLOR[t.agent] || "text-slate-200"}`}>{t.agent}</span>
            {t.source && t.source !== "rules" && <span className="chip ml-1.5 !py-0 border border-violet-500/40 text-violet-200 bg-violet-500/10">✦ {t.source}</span>}
            <span className="text-dim num text-[10.5px] ml-1.5">{new Date(t.ts * 1000).toLocaleTimeString()}</span>
            <div className="text-slate-300">{t.message}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Spark({ values, nominal, bad }: { values: number[]; nominal: number; bad: boolean }) {
  if (!values || values.length < 2) return <div className="h-7" />;
  const lo = Math.min(...values, nominal);
  const hi = Math.max(...values, nominal);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 120},${28 - ((v - lo) / span) * 26 - 1}`).join(" ");
  const ny = 28 - ((nominal - lo) / span) * 26 - 1;
  return (
    <svg viewBox="0 0 120 28" className="w-[120px] h-7">
      <line x1="0" x2="120" y1={ny} y2={ny} stroke="#334155" strokeDasharray="2 3" />
      <polyline points={pts} fill="none" stroke={bad ? "#fb7185" : "#22d3ee"} strokeWidth="1.5" />
    </svg>
  );
}

export function AssetPanel({ live }: { live: any }) {
  const assets = live.assets || [];
  return (
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-2">
      {assets.map((a: any) => {
        const bad = a.mode === "degrading" || a.mode === "failed";
        const h = a.health_live ?? a.health;
        return (
          <div key={a.id} className={`rounded-xl border p-3 ${bad ? "border-rose-500/50 bg-rose-500/5" : "border-line"}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[12px] font-semibold truncate">{a.name}</div>
                <div className="text-[11px] text-dim num">{a.id} · {a.metric}</div>
              </div>
              <span className={`chip border ${a.mode === "failed" ? "border-rose-500/60 text-rose-200 bg-rose-500/15 blink" : bad ? "border-amber-500/50 text-amber-200" : a.mode === "repaired" ? "border-emerald-500/50 text-emerald-200" : "border-line text-dim"}`}>{a.mode || "normal"}</span>
            </div>
            <div className="flex items-end justify-between mt-1.5">
              <Spark values={live.assetHist?.[a.id] || []} nominal={a.nominal} bad={bad} />
              <div className="text-right">
                <div className="num text-sm">{a.value ?? a.nominal}<span className="text-dim text-[11px]"> {a.unit}</span></div>
                <div className={`num text-[11px] ${h < 50 ? "text-rose-300" : h < 75 ? "text-amber-300" : "text-emerald-300"}`}>health {h != null ? Math.round(h) : "—"}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
