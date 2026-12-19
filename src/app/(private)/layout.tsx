import Link from "next/link";
import { BookOpen, CalendarHeart, LayoutDashboard, Plus, Settings } from "lucide-react";
import { createCategoryAction, signOutAction } from "@/app/actions";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PrivateLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: categoriesData, error } = await supabase.from("categories").select("*").order("sort_order");
  if (error) throw new Error(`Unable to load categories: ${error.message}`);
  const categories = (categoriesData ?? []) as Category[];
  const privateCategories = categories.filter((category) => !category.is_shared);
  const sharedCategory = categories.find((category) => category.is_shared);

  return (
    <div className="min-h-screen md:flex">
      <aside className="flex w-full flex-col border-b border-slate-200 bg-white px-5 py-5 md:fixed md:inset-y-0 md:w-64 md:border-b-0 md:border-r md:px-4 md:py-6">
        <Link href="/" className="mb-5 flex items-center gap-3 px-2 md:mb-8">
          <div className="rounded-xl bg-indigo-600 p-2 text-white"><BookOpen size={19} /></div>
          <div><p className="text-sm font-bold">Harsh & Pratiksha</p><p className="text-xs text-slate-400">Our private journal</p></div>
        </Link>
        <nav className="flex flex-wrap gap-1 md:block md:space-y-1">
          <NavLink href="/" icon={<LayoutDashboard size={17} />} label="Overview" />
          <p className="hidden px-3 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400 md:block">Your space</p>
          {privateCategories.map((category) => <NavLink key={category.id} href={`/categories/${category.id}`} icon={<span className="h-2 w-2 rounded-full" style={{ backgroundColor: category.color }} />} label={category.name} />)}
          <details className="px-2 pt-1"><summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-2 py-2 text-xs font-semibold text-slate-400 hover:bg-slate-50 hover:text-indigo-600"><Plus size={14} /> New category</summary><form action={createCategoryAction} className="mt-2 space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-3"><label className="block"><span className="label">Name</span><input className="field" name="name" placeholder="e.g. Hobbies" required /></label><label className="block"><span className="label">Color</span><input className="field h-9 p-1" type="color" name="color" defaultValue="#6366f1" aria-label="New category color" /></label><button className="btn w-full py-1.5 text-xs">Create category</button></form></details>
          {sharedCategory && <><p className="hidden px-3 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400 md:block">Together</p><NavLink href={`/categories/${sharedCategory.id}`} icon={<span className="h-2 w-2 rounded-full bg-rose-400" />} label="Together" badge="Shared" /></>}
          {profile.username === "pratiksha" && <NavLink href="/tracker/period" icon={<CalendarHeart size={17} />} label="Period tracker" />}
          <div className="md:pt-5"><NavLink href="/settings" icon={<Settings size={17} />} label="Settings" /></div>
        </nav>
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 md:mt-auto md:block">
          <div className="flex items-center gap-3 px-2 md:mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">{profile.display_name.slice(0, 1)}</div>
            <div><p className="text-sm font-semibold">{profile.display_name}</p><p className="text-xs text-slate-400">@{profile.username}</p></div>
          </div>
          <form action={signOutAction}><button className="btn-secondary w-full">Sign out</button></form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 md:ml-64 md:p-8 lg:p-10">{children}</main>
    </div>
  );
}

function NavLink({ href, icon, label, badge }: { href: string; icon: React.ReactNode; label: string; badge?: string }) {
  return <Link href={href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-700"><span className="flex h-[18px] w-[18px] items-center justify-center">{icon}</span><span>{label}</span>{badge && <span className="ml-auto rounded-full bg-rose-50 px-2 py-0.5 text-[10px] text-rose-600">{badge}</span>}</Link>;
}
