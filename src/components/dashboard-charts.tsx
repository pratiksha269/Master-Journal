"use client";

import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Category, JournalItem, JournalLog } from "@/lib/types";

interface Member { id: string; username: string; display_name: string }

export function DashboardCharts({ logs, viewerId, items, categories, members, range, showCategory, showShared }: {
  logs: JournalLog[];
  viewerId: string;
  items: JournalItem[];
  categories: Category[];
  members: Member[];
  range: number;
  showCategory: boolean;
  showShared: boolean;
}) {
  const chartData = useMemo(() => {
    const points = new Map<string, number>();
    for (const log of logs) if (log.user_id === viewerId && log.is_completed) points.set(log.log_date, (points.get(log.log_date) ?? 0) + 1);
    return Array.from({ length: range }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (range - index - 1));
      const key = date.toISOString().slice(0, 10);
      return { date: key.slice(5), count: points.get(key) ?? 0 };
    });
  }, [logs, range, viewerId]);
  const categoryData = categories.filter((category) => !category.is_shared).map((category) => {
    const categoryItemIds = new Set(items.filter((item) => item.category_id === category.id).map((item) => item.id));
    const categoryLogs = logs.filter((log) => categoryItemIds.has(log.item_id));
    return { name: category.name, value: categoryLogs.length ? Math.round((categoryLogs.filter((log) => log.is_completed).length / categoryLogs.length) * 100) : 0, color: category.color };
  });
  const vacation = categories.find((category) => category.name.toLowerCase() === "vacation");
  const vacationItems = items.filter((item) => item.category_id === vacation?.id);
  const vacationProgress = (["national", "international"] as const).map((section) => {
    const rootIds = new Set(vacationItems.filter((item) => item.section_tag === section).map((item) => item.id));
    const itemIds = new Set(vacationItems.filter((item) => item.section_tag === section || (item.parent_id && rootIds.has(item.parent_id))).map((item) => item.id));
    const sectionLogs = logs.filter((log) => itemIds.has(log.item_id));
    return { label: section === "national" ? "National" : "International", count: sectionLogs.filter((log) => log.is_completed).length, total: sectionLogs.length };
  });
  const shared = categories.find((category) => category.is_shared);
  const sharedItems = new Set(items.filter((item) => item.category_id === shared?.id).map((item) => item.id));
  const sharedStats = members.map((member) => {
    const memberLogs = logs.filter((log) => log.user_id === member.id && sharedItems.has(log.item_id));
    return { name: member.display_name, value: memberLogs.filter((log) => log.is_completed).length };
  });

  return <div className="space-y-6">
    <div className="h-56 w-full">
      {chartData.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ left: -20, right: 6, top: 8 }}><defs><linearGradient id="checkin-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={0.22} /><stop offset="95%" stopColor="#6366f1" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#eef0f5" vertical={false} /><XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} /><Tooltip /><Area type="monotone" dataKey="count" name="Completed" stroke="#6366f1" strokeWidth={2.5} fill="url(#checkin-fill)" /></AreaChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">No check-ins in this date range yet.</div>}
    </div>
    {showCategory && <div className="border-t border-slate-100 pt-5"><h3 className="mb-4 text-sm font-semibold">Category completion</h3>{categoryData.length ? <div className="space-y-3">{categoryData.map((item) => <div key={item.name} className="flex items-center gap-3"><span className="w-28 truncate text-xs text-slate-500">{item.name}</span><div className="h-2 flex-1 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${item.value}%`, background: item.color }} /></div><span className="w-9 text-right text-xs font-semibold">{item.value}%</span></div>)}</div> : <p className="text-sm text-slate-400">Add a category to see your breakdown.</p>}</div>}
    {showCategory && vacation && <div className="border-t border-slate-100 pt-5"><h3 className="mb-3 text-sm font-semibold">Vacation progress</h3><div className="grid grid-cols-2 gap-3">{vacationProgress.map((section) => <div key={section.label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{section.label}</p><p className="mt-1 text-lg font-bold">{section.count}<span className="text-sm font-normal text-slate-400"> / {section.total} done</span></p></div>)}</div></div>}
    {showShared && shared && <div className="border-t border-slate-100 pt-5"><h3 className="mb-3 text-sm font-semibold">Together check-ins <span className="ml-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-600">Shared</span></h3><div className="grid grid-cols-2 gap-3">{sharedStats.map((stat) => <div key={stat.name} className="rounded-xl bg-rose-50/70 p-3"><p className="text-xs text-slate-500">{stat.name}</p><p className="mt-1 text-lg font-bold text-rose-700">{stat.value}</p><p className="text-[11px] text-slate-400">completed items</p></div>)}</div></div>}
  </div>;
}
