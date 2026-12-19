"use client";

import type { PeriodCycle, PeriodLog } from "@/lib/types";

export function PeriodExportButtons({ logs, cycles }: { logs: PeriodLog[]; cycles: PeriodCycle[] }) {
  function download(filename: string, contents: string, type: string) {
    const url = URL.createObjectURL(new Blob([contents], { type }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  const csvEscape = (value: string | number | null) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  return <div className="flex gap-2">
    <button type="button" className="btn-secondary" onClick={() => download("period-data.json", JSON.stringify({ cycles, logs }, null, 2), "application/json")}>Export JSON</button>
    <button type="button" className="btn-secondary" onClick={() => {
      const rows = [
        ["record_type", "start_or_log_date", "end_date", "flow", "symptoms", "pain_level", "mood", "notes", "cycle_length_days", "period_length_days"],
        ...cycles.map((cycle) => ["cycle", cycle.start_date, cycle.end_date, "", "", "", "", cycle.notes, cycle.cycle_length_days, cycle.period_length_days]),
        ...logs.map((log) => ["daily_log", log.log_date, "", log.flow_level, log.symptoms.join("; "), log.pain_level, log.mood, log.notes, "", ""]),
      ];
      download("period-data.csv", rows.map((row) => row.map(csvEscape).join(",")).join("\n"), "text/csv");
    }}>Export CSV</button>
  </div>;
}
