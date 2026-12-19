import { Download, RotateCcw, Settings2 } from "lucide-react";
import { clearPeriodDataAction, resetDefaultCategoriesAction, updatePeriodSettingsAction, updateSettingsAction } from "@/app/actions";
import { ConfirmForm } from "@/components/confirm-form";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { PeriodLog, PeriodSettings, UserSettings } from "@/lib/types";
import { PeriodExportButtons } from "@/components/period-export-buttons";

export default async function SettingsPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const [{ data: settingsData, error: settingsError }, { data: periodSettingsData, error: periodError }, { data: logsData, error: logsError }, { data: cyclesData, error: cyclesError }] = await Promise.all([
    supabase.from("user_settings").select("*").eq("user_id", profile.id).maybeSingle(),
    profile.username === "pratiksha" ? supabase.from("period_settings").select("*").eq("user_id", profile.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    profile.username === "pratiksha" ? supabase.from("period_logs").select("*").eq("user_id", profile.id).order("log_date") : Promise.resolve({ data: [], error: null }),
    profile.username === "pratiksha" ? supabase.from("period_cycles").select("*").eq("user_id", profile.id).order("start_date") : Promise.resolve({ data: [], error: null }),
  ]);
  if (settingsError || periodError || logsError || cyclesError) throw new Error(`Unable to load settings: ${settingsError?.message ?? periodError?.message ?? logsError?.message ?? cyclesError?.message}`);
  const settings = (settingsData ?? { show_analytics: true, show_streaks: true, show_category_breakdown: true, show_shared_comparison: true, show_together_analytics: true, default_range_days: 30 }) as UserSettings;
  const periodSettings = (periodSettingsData ?? { default_cycle_length: 28, default_period_length: 5, show_predictions_on_dashboard: true, show_cycle_analytics: true, reminder_days_before: 3 }) as PeriodSettings;
  const periodLogs = (logsData ?? []) as PeriodLog[];
  const periodCycles = (cyclesData ?? []) as import("@/lib/types").PeriodCycle[];

  return <div className="mx-auto max-w-3xl space-y-7">
    <header><p className="mb-1 text-sm font-medium text-indigo-600">Make it yours</p><h1 className="text-3xl font-bold">Settings</h1><p className="mt-2 text-sm text-slate-500">Choose what you see and how your journal works.</p></header>
    <form action={updateSettingsAction} className="card space-y-5 p-5 sm:p-6">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-indigo-50 p-2 text-indigo-600"><Settings2 size={18} /></span><div><h2 className="font-bold">Dashboard & analytics</h2><p className="text-sm text-slate-500">Choose which insights appear on your overview.</p></div></div>
      <div className="divide-y divide-slate-100">{([
        ["show_analytics", "Analytics", "Master switch for insight cards and charts."],
        ["show_streaks", "Streaks", "Show your active check-in streak."],
        ["show_category_breakdown", "Category breakdown", "Compare completion across private categories."],
        ["show_shared_comparison", "Shared comparison", "Compare each person's shared contributions."],
        ["show_together_analytics", "Together analytics", "Show the shared progress section."],
      ] as const).map(([field, label, description]) => <label key={field} className="flex cursor-pointer items-center justify-between gap-4 py-4"><span><span className="block text-sm font-semibold">{label}</span><span className="mt-0.5 block text-xs text-slate-500">{description}</span></span><input className="h-4 w-4 accent-indigo-600" type="checkbox" name={field} defaultChecked={settings[field]} /></label>)}</div>
      <label className="block max-w-xs"><span className="label">Default analytics range</span><select name="default_range_days" className="field" defaultValue={settings.default_range_days}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label>
      <button className="btn">Save dashboard settings</button>
    </form>

    {profile.username === "pratiksha" && <section className="card space-y-5 border-rose-100 p-5 sm:p-6">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-rose-50 p-2 text-rose-600"><Download size={18} /></span><div><h2 className="font-bold">Period tracker</h2><p className="text-sm text-slate-500">Personal tracker preferences and data controls.</p></div></div>
      <form action={updatePeriodSettingsAction} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label><span className="label">Cycle length (days)</span><input className="field" type="number" min="15" max="60" name="default_cycle_length" defaultValue={periodSettings.default_cycle_length} /></label>
          <label><span className="label">Period length (days)</span><input className="field" type="number" min="1" max="15" name="default_period_length" defaultValue={periodSettings.default_period_length} /></label>
          <label><span className="label">Reminder before (days)</span><input className="field" type="number" min="0" max="14" name="reminder_days_before" defaultValue={periodSettings.reminder_days_before} /></label>
        </div>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="show_predictions_on_dashboard" defaultChecked={periodSettings.show_predictions_on_dashboard} className="h-4 w-4 accent-rose-600" />Show estimates on my dashboard</label>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="show_cycle_analytics" defaultChecked={periodSettings.show_cycle_analytics} className="h-4 w-4 accent-rose-600" />Show cycle analytics</label>
        <button className="btn bg-rose-500 hover:bg-rose-600">Save tracker settings</button>
      </form>
      <div className="border-t border-slate-100 pt-4"><p className="mb-3 text-sm font-semibold">Your data</p><div className="flex flex-wrap items-center gap-3"><PeriodExportButtons logs={periodLogs} cycles={periodCycles} /><ConfirmForm action={clearPeriodDataAction} message="Clear all period logs and cycle history? This cannot be undone."><button className="btn-secondary text-rose-600">Clear cycle data</button></ConfirmForm></div><p className="mt-2 text-xs text-slate-400">Exports include cycle dates and daily flow, symptoms, mood, pain, and notes.</p></div>
    </section>}

    <section className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"><div><h2 className="font-bold">Reset default categories</h2><p className="mt-1 text-sm text-slate-500">Restore Health, Career, and Vacation with their starter lists. Your custom categories and Together space stay as they are.</p></div><ConfirmForm action={resetDefaultCategoriesAction} message="Replace your default categories and all their current items with the original starter lists?"><button className="btn-secondary"><RotateCcw size={15} /> Reset defaults</button></ConfirmForm></section>
  </div>;
}
