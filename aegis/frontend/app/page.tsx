"use client";
import { useEffect, useMemo, useState } from "react";
import NetworkMap from "@/components/NetworkMap";
import PlansPanel from "@/components/PlansPanel";
import { AssetPanel, DisruptionList, TracePanel } from "@/components/SidePanels";
import { AuditPanel, CrowdPanel, ImpactPanel, Notifications, WorkOrders } from "@/components/Tabs";
import { KpiStrip, Toast, TopBar } from "@/components/TopBar";
import { useLive } from "@/lib/useLive";

const TABS = [
  ["plans", "Recovery & Approval"],
  ["impact", "Impact"],
  ["workorders", "Work Orders"],
  ["comms", "Traveller Comms"],
  ["crowd", "Crowd & Vision"],
  ["assets", "Asset Health"],
  ["audit", "Audit Trail"],
] as const;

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

  const counts: Record<string, number | undefined> = {
    workorders: Object.keys(live.workOrders).length || undefined,
    comms: live.kpis?.notified || undefined,
  };
  const awaitingCount = ds.filter((d) => d.status === "awaiting_approval").length;

  return (
    <div>
      <TopBar live={live} onError={setErr} />
      <main className="mx-auto max-w-[1680px] px-5 py-4 space-y-4">
        <KpiStrip live={live} />
        <div className="grid xl:grid-cols-[1fr_440px] gap-4">
          <NetworkMap live={live} focus={selected} />
          <div className="flex flex-col gap-4 min-h-0">
            <DisruptionList live={live} selected={selected} onSelect={setSelected} />
            <TracePanel live={live} />
          </div>
        </div>

        <section className="panel p-4">
          <div className="flex flex-wrap gap-1 mb-4 border-b border-line -mx-4 px-4 pb-3">
            {TABS.map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition ${tab === k ? "bg-cyan-500/15 text-cyan-100" : "text-dim hover:text-white"}`}>
                {label}
                {k === "plans" && awaitingCount > 0 && <span className="ml-1.5 chip !py-0 bg-amber-500 text-ink">{awaitingCount}</span>}
                {counts[k] && <span className="ml-1.5 chip !py-0 border border-line text-dim num">{counts[k]}</span>}
              </button>
            ))}
            <a href="/passenger" target="_blank" className="ml-auto px-3 py-1.5 rounded-lg text-sm font-semibold text-violet-200 hover:text-white">Traveller kiosk ↗</a>
          </div>
          {tab === "plans" && <PlansPanel live={live} did={selected} onError={setErr} />}
          {tab === "impact" && <ImpactPanel live={live} did={selected} />}
          {tab === "workorders" && <WorkOrders live={live} onError={setErr} />}
          {tab === "comms" && <Notifications live={live} />}
          {tab === "crowd" && <CrowdPanel live={live} />}
          {tab === "assets" && <AssetPanel live={live} />}
          {tab === "audit" && <AuditPanel live={live} />}
        </section>
        <footer className="text-[11px] text-dim text-center pb-6">
          AEGIS · Next.js + FastAPI + LangGraph + Gemini · solvers compute every number, the LLM explains them, a human approves.
        </footer>
      </main>
      <Toast msg={err} onClose={() => setErr(null)} />
    </div>
  );
}
