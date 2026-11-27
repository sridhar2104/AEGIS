"use client";
import { useEffect, useMemo, useState } from "react";
import NetworkMap from "@/components/NetworkMap";
import PlansPanel from "@/components/PlansPanel";
import { AssetPanel, DisruptionList, TracePanel } from "@/components/SidePanels";
import { AuditPanel, CrowdPanel, ImpactPanel, Notifications, WorkOrders } from "@/components/Tabs";
import { PhaseRail, ScenarioPanel, Toast, TopBar } from "@/components/TopBar";
import { useLive } from "@/lib/useLive";

// workspace tabs grouped by the phase of the job they belong to
const GROUPS: { phase: string; tabs: [string, string][] }[] = [
  { phase: "Decide", tabs: [["plans", "Recovery plans"], ["impact", "Impact"]] },
  { phase: "Repair", tabs: [["workorders", "Work orders"], ["assets", "Asset health"]] },
  { phase: "Notify", tabs: [["comms", "Travellers"], ["crowd", "Crowd & vision"]] },
  { phase: "Record", tabs: [["audit", "Audit trail"]] },
];

export default function ControlTower() {
  const live = useLive();
  const [tab, setTab] = useState<string>("plans");
  const [selected, setSelected] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const ds = useMemo(() => (Object.values(live.disruptions) as any[]).sort((a, b) => (b.detected_ts || 0) - (a.detected_ts || 0)), [live.disruptions]);

  useEffect(() => {
    if (!selected && ds.length) setSelected(ds[0].id);
    if (selected && !live.disruptions[selected]) setSelected(ds[0]?.id || null);
  }, [ds.length, selected]);

  useEffect(() => {
    if (live.approvalFlag) {
      setSelected(live.approvalFlag.did);
      setTab("plans");
    }
  }, [live.approvalFlag?.ts]);
  useEffect(() => {
    if (live.lastExec) setTab("comms");
  }, [live.lastExec?.plan_id]);

  const openTab = (t: string) => {
    setTab(t);
    document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const badge: Record<string, { v: number; tone: string } | undefined> = {
    plans: (() => { const w = ds.filter((d) => d.status === "awaiting_approval").length; return w ? { v: w, tone: "bg-caution text-ink" } : undefined; })(),
    workorders: Object.keys(live.workOrders).length ? { v: Object.keys(live.workOrders).length, tone: "bg-track text-fg" } : undefined,
    comms: live.kpis?.notified ? { v: live.kpis.notified, tone: "bg-track text-fg" } : undefined,
  };

  return (
    <div>
      <TopBar live={live} onError={setErr} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-[1680px] px-5 py-5 space-y-5 outline-none">
        <PhaseRail live={live} onOpen={openTab} />

        <div className="grid gap-4 xl:grid-cols-[290px_minmax(0,1fr)_340px] items-start">
          <div className="flex flex-col gap-4 order-2 xl:order-1">
            <ScenarioPanel live={live} onError={setErr} />
            <DisruptionList live={live} selected={selected} onSelect={setSelected} />
          </div>
          <div className="order-1 xl:order-2 min-w-0">
            <NetworkMap live={live} focus={selected} />
          </div>
          <div className="order-3">
            <TracePanel live={live} />
          </div>
        </div>

        <section id="workspace" className="panel scroll-mt-20" aria-label="Workspace">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-line px-4 pt-3">
            {GROUPS.map((g) => (
              <div key={g.phase} role="tablist" aria-label={g.phase}>
                <div className="text-[12px] text-dim mb-1 pl-1">{g.phase}</div>
                <div className="flex gap-1">
                  {g.tabs.map(([k, label]) => (
                    <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                      className={`relative px-3 pb-2.5 pt-1.5 text-[14px] font-bold rounded-t-md transition-colors ${tab === k ? "text-fg" : "text-dim hover:text-fg"}`}>
                      {label}
                      {badge[k] && <span className={`ml-1.5 num rounded-full px-1.5 py-px text-[11px] ${badge[k]!.tone}`}>{badge[k]!.v > 9999 ? "9k+" : badge[k]!.v.toLocaleString()}</span>}
                      {tab === k && <span className="absolute left-2 right-2 -bottom-px h-[3px] rounded-full bg-act" />}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <a href="/passenger" target="_blank" rel="noopener noreferrer" className="ml-auto mb-2.5 btn btn-ghost text-[13px]">Open traveller kiosk ↗</a>
          </div>
          <div className="p-4">
            {tab === "plans" && <PlansPanel live={live} did={selected} onError={setErr} />}
            {tab === "impact" && <ImpactPanel live={live} did={selected} />}
            {tab === "workorders" && <WorkOrders live={live} onError={setErr} />}
            {tab === "comms" && <Notifications live={live} />}
            {tab === "crowd" && <CrowdPanel live={live} />}
            {tab === "assets" && <AssetPanel live={live} />}
            {tab === "audit" && <AuditPanel live={live} />}
          </div>
        </section>

        <footer className="text-[13px] text-dim text-center pb-6">
          The engine computes every number, Gemini explains them, and a person approves every plan.
        </footer>
      </main>
      <Toast msg={err} onClose={() => setErr(null)} />
    </div>
  );
}
