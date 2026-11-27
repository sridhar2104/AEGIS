export function hhmm(m?: number | null): string {
  if (m === null || m === undefined || isNaN(m)) return "--:--";
  const mm = Math.round(m);
  const day = Math.floor(mm / 1440);
  const r = ((mm % 1440) + 1440) % 1440;
  const s = `${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}`;
  return day >= 1 ? `${s}+${day}` : s;
}

export function inr(x?: number | null): string {
  if (x === null || x === undefined) return "—";
  const sign = x < 0 ? "-" : "";
  const v = Math.abs(x);
  if (v >= 1e7) return `${sign}₹${(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `${sign}₹${(v / 1e5).toFixed(2)} L`;
  return `${sign}₹${Math.round(v).toLocaleString("en-IN")}`;
}

export const n = (x?: number | null) => (x === null || x === undefined ? "—" : Math.round(x).toLocaleString("en-IN"));
export const pct = (x?: number | null) => (x === null || x === undefined ? "—" : `${Math.round(x * 100)}%`);

export const LANG: Record<string, string> = { en: "English", hi: "हिन्दी", ta: "தமிழ்", te: "తెలుగు", bn: "বাংলা", mr: "मराठी" };
export const SPEECH_LANG: Record<string, string> = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN", bn: "bn-IN", mr: "mr-IN" };

export const SEV_STYLE: Record<string, string> = {
  critical: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  high: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  medium: "bg-amber-500/15 text-amber-200 border-amber-500/40",
  low: "bg-sky-500/15 text-sky-200 border-sky-500/40",
};

export const STATUS_STYLE: Record<string, string> = {
  detecting: "bg-sky-500/15 text-sky-200 border-sky-500/40",
  detected: "bg-sky-500/15 text-sky-200 border-sky-500/40",
  analysing: "bg-violet-500/15 text-violet-200 border-violet-500/40",
  planning: "bg-violet-500/15 text-violet-200 border-violet-500/40",
  replanning: "bg-violet-500/15 text-violet-200 border-violet-500/40",
  awaiting_approval: "bg-amber-500/20 text-amber-200 border-amber-400/60",
  executing: "bg-cyan-500/15 text-cyan-200 border-cyan-500/40",
  recovering: "bg-emerald-500/15 text-emerald-200 border-emerald-500/40",
  resolved: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  rejected: "bg-slate-500/15 text-slate-300 border-slate-500/40",
};

export const AGENT_COLOR: Record<string, string> = {
  Sentinel: "text-sky-300",
  "Infra Triage": "text-orange-300",
  Impact: "text-rose-300",
  Planner: "text-cyan-300",
  Critic: "text-violet-300",
  Comms: "text-emerald-300",
  "Re-planner": "text-fuchsia-300",
  Orchestrator: "text-slate-200",
  Simulator: "text-slate-400",
  "Passenger Assistant": "text-teal-300",
  Vision: "text-yellow-300",
};
