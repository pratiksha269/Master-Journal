import Link from "next/link";
import { Activity, ArrowUpRight, CheckCircle2, Clock3, Flame, Plus } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Category, JournalItem, JournalLog, PeriodCycle, PeriodSettings, UserSettings } from "@/lib/types";
import { DashboardCharts } from "@/components/dashboard-charts";
import { CheckinCheckbox } from "@/components/checkin-checkbox";

type SearchParams = Promise<{ range?: string }>;

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const profile = await requireProfile();
  const params = await searchParams;
  const supabase = await createClient();
  const { data: settingsData, error: settingsError } = await supabase.from("user_settings").select("*").eq("user_id", profile.id).maybeSingle();
  if (settingsError) throw new Error(`Unable to load dashboard settings: ${settingsError.message}`);
  const settings = (settingsData ?? {
    show_analytics: true, show_streaks: true, show_category_breakdown: true, show_shared_comparison: true,
    show_together_analytics: true, default_range_days: 30,
  }) as UserSettings;
  const range = ([7, 30, 90] as const).find((value) => String(value) === params.range) ?? settings.default_range_days;
  const since = new Date(Date.now() - range * 86400000).toISOString().slice(0, 10);
  const [categoriesResult, itemsResult, logsResult, profileResult] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase.from("journal_items").select("*").order("sort_order"),
    supabase.from("journal_logs").select("*").gte("log_date", since).order("log_date"),
    supabase.from("profiles").select("id,username,display_name"),
  ]);
  for (const result of [categoriesResult, itemsResult, logsResult, profileResult]) {
    if (result.error) throw new Error(`Unable to load dashboard: ${result.error.message}`);
  }
  const categories = (categoriesResult.data ?? []) as Category[];
  const items = (itemsResult.data ?? []) as JournalItem[];
  const logs = (logsResult.data ?? []) as JournalLog[];
  const members = (profileResult.data ?? []) as Array<{ id: string; username: string; display_name: string }>;
  const personalLogs = logs.filter((log) => log.user_id === profile.id);
  const today = new Date().toISOString().slice(0, 10);
  const doneToday = new Set(personalLogs.filter((log) => log.log_date === today && log.is_completed).map((log) => log.item_id));
  const booleanLogs = personalLogs.filter((log) => items.find((item) => item.id === log.item_id)?.item_type === "boolean");
  const booleanDone = booleanLogs.filter((log) => log.is_completed).length;
  const completionRate = booleanLogs.length ? Math.round((booleanDone / booleanLogs.length) * 100) : 0;
  const checklistLogs = personalLogs.filter((log) => items.find((item) => item.id === log.item_id)?.item_type === "checklist");
  const checklistRate = checklistLogs.length ? Math.round((checklistLogs.filter((log) => log.is_completed).length / checklistLogs.length) * 100) : 0;
  const todayItems = items.filter((item) => !item.parent_id);
  const sharedCategory = categories.find((category) => category.is_shared);

  let periodCard: React.ReactNode = null;
  if (profile.username === "pratiksha" && settings.show_analytics) {
    const [{ data: cycleData, error: cycleError }, { data: periodSettingsData, error: periodSettingsError }] = await Promise.all([
      supabase.from("period_cycles").select("*").order("start_date", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("period_settings").select("*").eq("user_id", profile.id).maybeSingle(),
    ]);
    if (cycleError || periodSettingsError) throw new Error(`Unable to load period summary: ${cycleError?.message ?? periodSettingsError?.message}`);
    const cycle = cycleData as PeriodCycle | null;
    const periodSettings = periodSettingsData as PeriodSettings | null;
    if (periodSettings?.show_cycle_analytics !== false && periodSettings?.show_predictions_on_dashboard !== false) {
      const cycleLength = periodSettings?.default_cycle_length ?? 28;
      const start = cycle?.start_date ? new Date(`${cycle.start_date}T00:00:00`) : null;
      const day = start ? Math.floor((Date.now() - start.getTime()) / 86400000) + 1 : null;
      const remaining = day ? Math.max(0, cycleLength - ((day - 1) % cycleLength)) : null;
      periodCard = <section className="card border-rose-100 bg-gradient-to-br from-rose-50 to-white p-5"><div className="mb-2 flex items-center gap-2 text-rose-700"><Activity size={17} /><h2 className="font-semibold">Cycle check-in</h2></div><p className="text-sm text-slate-600">{day ? `Cycle day ${((day - 1) % cycleLength) + 1}` : "Add a cycle start date to see your cycle day."}{remaining ? ` · approximately ${remaining} days until your next period` : ""}</p><p className="mt-2 text-xs text-slate-400">Estimates only — not medical advice.</p><Link className="mt-3 inline-block text-sm font-semibold text-rose-700" href="/tracker/period">Open period tracker →</Link></section>;
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="mb-1 text-sm font-medium text-indigo-600">Your space, one day at a time</p><h1 className="text-3xl font-bold tracking-tight">Good day, {profile.display_name.split(" ")[0]} <span aria-hidden>✦</span></h1><p className="mt-2 text-sm text-slate-500">A little progress adds up. Here’s yours.</p></div>
        <form className="flex items-center gap-2"><label className="sr-only" htmlFor="range">Date range</label><select className="field w-auto" id="range" name="range" defaultValue={range}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select><button className="btn-secondary">Apply</button></form>
      </header>

      {periodCard}
      {settings.show_analytics && <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {settings.show_streaks && <Metric icon={<Flame size={18} />} label="Active streak" value={`${calculateStreak(personalLogs)} days`} note="Keep your rhythm going" color="text-orange-500 bg-orange-50" />}
        <Metric icon={<CheckCircle2 size={18} />} label="Boolean check-ins" value={`${completionRate}%`} note={`${booleanDone} of ${booleanLogs.length} completed`} color="text-emerald-600 bg-emerald-50" />
        <Metric icon={<Activity size={18} />} label="Checklist progress" value={`${checklistRate}%`} note={`${checklistLogs.length} check-ins in range`} color="text-violet-600 bg-violet-50" />
        <Metric icon={<Clock3 size={18} />} label="Check-ins" value={`${personalLogs.length}`} note={`Last ${range} days`} color="text-indigo-600 bg-indigo-50" />
      </section>}

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        {settings.show_analytics && <section className="card p-5 sm:p-6"><div className="mb-5"><h2 className="text-lg font-bold">Your check-in rhythm</h2><p className="mt-1 text-sm text-slate-500">Completed journal items over the last {range} days.</p></div><DashboardCharts logs={logs} viewerId={profile.id} items={items} categories={categories} members={members} range={range} showCategory={settings.show_category_breakdown} showShared={settings.show_shared_comparison && settings.show_together_analytics} /></section>}
        <section className={`card p-5 sm:p-6 ${settings.show_analytics ? "" : "xl:col-span-2"}`}><div className="mb-4 flex items-center justify-between"><div><h2 className="text-lg font-bold">Today’s check-in</h2><p className="mt-1 text-sm text-slate-500">Quickly log a little progress.</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-500">{doneToday.size}/{todayItems.length}</span></div>
          {todayItems.length ? <div className="space-y-3">{todayItems.slice(0, 7).map((item) => <div key={item.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"><CheckinCheckbox itemId={item.id} logDate={today} initialValue={doneToday.has(item.id)} label={`Complete ${item.title}`} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.title}</p><p className="text-xs text-slate-400">{categories.find((category) => category.id === item.category_id)?.name ?? "Journal"}</p></div></div>)}</div> : <div className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No journal items yet. Create a category to get started.</div>}
          <Link href={sharedCategory ? `/categories/${sharedCategory.id}` : "/settings"} className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-3 text-sm font-semibold text-slate-500 hover:border-indigo-300 hover:text-indigo-600"><Plus size={16} /> Explore your journal</Link>
        </section>
      </div>

      {sharedCategory && settings.show_analytics && settings.show_together_analytics && <section className="card flex flex-wrap items-center justify-between gap-5 border-rose-100 bg-gradient-to-r from-rose-50/80 to-white p-6"><div><p className="mb-1 text-sm font-semibold text-rose-600">A little time together</p><h2 className="text-xl font-bold">Make space for us</h2><p className="mt-1 text-sm text-slate-500">See shared plans and check-ins, with each person’s contribution.</p></div><Link href={`/categories/${sharedCategory.id}`} className="btn bg-rose-500 hover:bg-rose-600">Open Together <ArrowUpRight size={16} /></Link></section>}
    </div>
  );
}

function Metric({ icon, label, value, note, color }: { icon: React.ReactNode; label: string; value: string; note: string; color: string }) {
  return <div className="card p-5"><div className="mb-4 flex items-center justify-between"><span className="text-sm text-slate-500">{label}</span><span className={`rounded-xl p-2 ${color}`}>{icon}</span></div><p className="text-3xl font-bold tracking-tight">{value}</p><p className="mt-2 text-xs text-slate-400">{note}</p></div>;
}

function calculateStreak(logs: JournalLog[]) {
  const dates = new Set(logs.filter((log) => log.is_completed).map((log) => log.log_date));
  let streak = 0;
  const date = new Date();
  if (!dates.has(date.toISOString().slice(0, 10))) date.setDate(date.getDate() - 1);
  while (dates.has(date.toISOString().slice(0, 10))) {
    streak += 1;
    date.setDate(date.getDate() - 1);
  }
  return streak;
}
