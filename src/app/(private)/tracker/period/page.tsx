import { redirect } from "next/navigation";
import { CalendarDays, Info } from "lucide-react";
import { deletePeriodCycleAction, savePeriodCycleAction, savePeriodLogAction } from "@/app/actions";
import { ConfirmForm } from "@/components/confirm-form";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { PeriodCycle, PeriodLog, PeriodSettings } from "@/lib/types";

export default async function PeriodTrackerPage() {
  const profile = await requireProfile();
  if (profile.username !== "pratiksha") redirect("/");
  const supabase = await createClient();
  const [{ data: cyclesData, error: cyclesError }, { data: logsData, error: logsError }, { data: settingsData, error: settingsError }] = await Promise.all([
    supabase.from("period_cycles").select("*").eq("user_id", profile.id).order("start_date", { ascending: false }),
    supabase.from("period_logs").select("*").eq("user_id", profile.id).order("log_date", { ascending: false }),
    supabase.from("period_settings").select("*").eq("user_id", profile.id).maybeSingle(),
  ]);
  if (cyclesError || logsError || settingsError) throw new Error(`Unable to load period tracker: ${cyclesError?.message ?? logsError?.message ?? settingsError?.message}`);
  const cycles = (cyclesData ?? []) as PeriodCycle[];
  const logs = (logsData ?? []) as PeriodLog[];
  const settings = (settingsData ?? { default_cycle_length: 28, default_period_length: 5 }) as PeriodSettings;
  const today = new Date();
  const loggedDays = new Set(logs.filter((log) => log.flow_level && log.flow_level !== "none").map((log) => log.log_date));
  const latestCycle = cycles[0];
  const nextStart = latestCycle ? addDays(latestCycle.start_date, latestCycle.cycle_length_days ?? settings.default_cycle_length) : null;
  const estimatedOvulation = nextStart ? addDays(nextStart, -14) : null;

  return <div className="mx-auto max-w-6xl space-y-7">
    <header><p className="mb-1 text-sm font-medium text-rose-600">Just for you</p><h1 className="text-3xl font-bold">Period tracker</h1><p className="mt-2 text-sm text-slate-500">A private place to notice patterns and check in with yourself.</p></header>
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><div className="flex gap-2"><Info className="mt-0.5 shrink-0" size={17} /><p>Cycle, fertile-window, and ovulation dates are estimates based on the information you enter. They are not medical advice or a reliable method of contraception.</p></div></section>

    <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]">
      <section className="card p-5 sm:p-6"><div className="mb-5 flex items-center gap-2"><CalendarDays className="text-rose-500" size={19} /><h2 className="text-lg font-bold">{today.toLocaleString("en", { month: "long", year: "numeric" })}</h2></div><CalendarGrid loggedDays={loggedDays} nextStart={nextStart} estimatedOvulation={estimatedOvulation} today={today} /><div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500"><Legend color="bg-rose-400" label="Logged period" /><Legend color="bg-violet-200" label="Estimated next period" /><Legend color="bg-amber-200" label="Estimated fertile window" /></div></section>
      <section className="card p-5 sm:p-6"><h2 className="mb-1 text-lg font-bold">Daily check-in</h2><p className="mb-5 text-sm text-slate-500">Only you can see these personal notes.</p>
        <form action={savePeriodLogAction} className="space-y-4">
          <label><span className="label">Date</span><input className="field" type="date" name="log_date" defaultValue={today.toISOString().slice(0, 10)} required /></label>
          <label><span className="label">Flow</span><select className="field" name="flow_level"><option value="none">None</option><option value="spotting">Spotting</option><option value="light">Light</option><option value="medium">Medium</option><option value="heavy">Heavy</option></select></label>
          <div className="grid grid-cols-2 gap-3"><label><span className="label">Pain (0–5)</span><select className="field" name="pain_level"><option value="">Not noted</option>{[0, 1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{level}</option>)}</select></label><label><span className="label">Mood</span><input className="field" name="mood" placeholder="e.g. calm" /></label></div>
          <fieldset><legend className="label">Symptoms</legend><div className="flex flex-wrap gap-2">{["cramps", "fatigue", "headache", "bloating"].map((symptom) => <label key={symptom} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs capitalize"><input type="checkbox" name="symptoms" value={symptom} className="accent-rose-500" />{symptom}</label>)}</div></fieldset>
          <label><span className="label">Notes</span><textarea className="field min-h-20" name="notes" placeholder="Anything you want to remember..." /></label>
          <button className="btn w-full bg-rose-500 hover:bg-rose-600">Save check-in</button>
        </form>
      </section>
    </div>

    <section className="grid gap-5 lg:grid-cols-2">
      <div className="card p-5 sm:p-6"><h2 className="text-lg font-bold">Cycle history</h2><p className="mb-5 mt-1 text-sm text-slate-500">Add periods as they happen. Lengths are calculated from your dates.</p>
        {cycles.length ? <div className="space-y-3">{cycles.map((cycle, index) => {
          const nextCycle = index > 0 ? cycles[index - 1] : null;
          const cycleDays = nextCycle ? Math.round((Date.parse(`${nextCycle.start_date}T00:00:00`) - Date.parse(`${cycle.start_date}T00:00:00`)) / 86400000) : null;
          return <div key={cycle.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"><div><p className="text-sm font-semibold">{formatDate(cycle.start_date)}{cycle.end_date ? ` – ${formatDate(cycle.end_date)}` : " – ongoing"}</p><p className="mt-1 text-xs text-slate-400">{cycle.period_length_days ? `${cycle.period_length_days} period days` : "Period length not recorded"}{cycleDays ? ` · ${cycleDays} day cycle` : ""}</p></div>
          <div className="flex gap-2"><details className="relative"><summary className="btn-secondary cursor-pointer list-none px-3 py-1.5 text-xs">Edit</summary><form action={savePeriodCycleAction} className="absolute right-0 z-10 mt-2 w-72 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"><input type="hidden" name="id" value={cycle.id} /><label><span className="label">Start date</span><input className="field" type="date" name="start_date" defaultValue={cycle.start_date} required /></label><label><span className="label">End date</span><input className="field" type="date" name="end_date" defaultValue={cycle.end_date ?? ""} /></label><button className="btn w-full">Save changes</button></form></details>
          <ConfirmForm action={deletePeriodCycleAction} message="Delete this cycle record?"><input type="hidden" name="id" value={cycle.id} /><button className="btn-secondary px-3 py-1.5 text-xs text-rose-600">Delete</button></ConfirmForm></div>
        </div>;
        })}</div> : <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No cycle history yet. Add a start date to begin.</div>}
        <form action={savePeriodCycleAction} className="mt-5 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2"><label><span className="label">Period start</span><input className="field" type="date" name="start_date" required /></label><label><span className="label">Period end</span><input className="field" type="date" name="end_date" /></label><label className="sm:col-span-2"><span className="label">Notes (optional)</span><input className="field" name="notes" /></label><button className="btn sm:col-span-2">Add cycle</button></form>
      </div>
      <div className="card p-5 sm:p-6"><h2 className="mb-4 text-lg font-bold">Recent daily notes</h2>{logs.length ? <div className="space-y-2">{logs.slice(0, 8).map((log) => <div key={log.id} className="flex justify-between gap-3 border-b border-slate-100 py-2 last:border-0"><span className="text-sm font-medium">{formatDate(log.log_date)}</span><span className="text-right text-xs capitalize text-slate-500">{log.flow_level ?? "—"}{log.symptoms.length ? ` · ${log.symptoms.join(", ")}` : ""}{log.pain_level !== null ? ` · pain ${log.pain_level}/5` : ""}</span></div>)}</div> : <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Daily logs will appear here after you add them.</div>}{nextStart && <p className="mt-5 rounded-xl bg-violet-50 p-3 text-sm text-violet-800">Estimated next period window starts around {formatDate(nextStart)}. Estimated ovulation around {formatDate(estimatedOvulation!)}.</p>}</div>
    </section>
  </div>;
}

function CalendarGrid({ loggedDays, nextStart, estimatedOvulation, today }: { loggedDays: Set<string>; nextStart: string | null; estimatedOvulation: string | null; today: Date }) {
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const numberOfDays = new Date(year, month + 1, 0).getDate();
  return <div className="grid grid-cols-7 gap-1 text-center">{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <div key={`${day}-${index}`} className="py-2 text-xs font-semibold text-slate-400">{day}</div>)}{Array.from({ length: firstDay }, (_, index) => <div key={`blank-${index}`} />)}{Array.from({ length: numberOfDays }, (_, index) => {
    const day = index + 1;
    const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const expectedWindow = nextStart && [nextStart, addDays(nextStart, 1), addDays(nextStart, 2), addDays(nextStart, 3)].includes(date);
    const fertileDays = estimatedOvulation ? Array.from({ length: 7 }, (_, offset) => addDays(estimatedOvulation, offset - 5)) : [];
    const isFertile = fertileDays.includes(date);
    const logged = loggedDays.has(date);
    return <div key={date} title={logged ? "Logged period" : expectedWindow ? "Estimated period window" : date === estimatedOvulation ? "Estimated ovulation day" : isFertile ? "Estimated fertile window" : undefined} className={`flex aspect-square items-center justify-center rounded-full text-sm ${logged ? "bg-rose-400 font-semibold text-white" : expectedWindow ? "bg-violet-100 text-violet-800" : isFertile ? "bg-amber-100 text-amber-800" : "text-slate-600"} ${day === today.getDate() ? "ring-2 ring-indigo-400 ring-offset-1" : ""}`}>{day}</div>;
  })}</div>;
}

function Legend({ color, label }: { color: string; label: string }) { return <span className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${color}`} />{label}</span>; }
function addDays(date: string, days: number) { const result = new Date(`${date}T00:00:00`); result.setDate(result.getDate() + days); return result.toISOString().slice(0, 10); }
function formatDate(date: string) { return new Date(`${date}T00:00:00`).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }); }
