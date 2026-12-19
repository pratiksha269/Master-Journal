import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { createItemAction, deleteCategoryAction, deleteItemAction, updateCategoryAction, updateItemAction } from "@/app/actions";
import { ConfirmForm } from "@/components/confirm-form";
import { CheckinCheckbox } from "@/components/checkin-checkbox";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Category, JournalItem, JournalLog, Profile } from "@/lib/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tag?: string; date?: string }> };

export default async function CategoryPage({ params, searchParams }: Props) {
  const profile = await requireProfile();
  const { id } = await params;
  const filters = await searchParams;
  const supabase = await createClient();
  const [{ data: categoryData, error: categoryError }, { data: itemData, error: itemError }, { data: logData, error: logError }, { data: profileData, error: profileError }] = await Promise.all([
    supabase.from("categories").select("*").eq("id", id).maybeSingle(),
    supabase.from("journal_items").select("*").eq("category_id", id).order("sort_order"),
    supabase.from("journal_logs").select("*").eq("log_date", filters.date ?? new Date().toISOString().slice(0, 10)),
    supabase.from("profiles").select("id,username,display_name"),
  ]);
  if (categoryError || itemError || logError || profileError) throw new Error(`Unable to open category: ${categoryError?.message ?? itemError?.message ?? logError?.message ?? profileError?.message}`);
  if (!categoryData) notFound();
  const category = categoryData as Category;
  const items = (itemData ?? []) as JournalItem[];
  const logs = (logData ?? []) as JournalLog[];
  const members = (profileData ?? []) as Profile[];
  const visibleItems = filters.tag ? items.filter((item) => item.section_tag === filters.tag || item.parent_id && items.find((parent) => parent.id === item.parent_id)?.section_tag === filters.tag) : items;
  const roots = visibleItems.filter((item) => !item.parent_id);
  const today = filters.date ?? new Date().toISOString().slice(0, 10);
  const shared = category.is_shared;

  return <div className="mx-auto max-w-5xl space-y-6">
    <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft size={16} /> Back to overview</Link>
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-center gap-4"><div className="h-12 w-12 rounded-2xl" style={{ backgroundColor: `${category.color}20` }} /><div><div className="flex items-center gap-2"><h1 className="text-3xl font-bold">{category.name}</h1>{shared && <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-600">Shared</span>}</div><p className="mt-1 text-sm text-slate-500">{shared ? "Plans you can build together." : "Your goals and everyday check-ins."}</p></div></div>
      {shared && <span className="text-xs text-slate-400">Created or completed by Harsh & Pratiksha</span>}
    </header>

    {shared ? <section className="card p-5"><h2 className="mb-3 font-semibold">Shared space</h2><p className="text-sm text-slate-500">Both of you can add and update plans here. Check-ins are attributed to the person who logged them.</p></section> :
      <section className="card p-5"><h2 className="mb-4 font-semibold">Category settings</h2><div className="flex flex-wrap items-end gap-3"><form action={updateCategoryAction} className="flex min-w-[250px] flex-1 items-end gap-3"><input type="hidden" name="id" value={category.id} /><label className="flex-1"><span className="label">Name</span><input className="field" name="name" defaultValue={category.name} required /></label><label><span className="label">Color</span><input className="field h-10 w-16 p-1" type="color" name="color" defaultValue={category.color} aria-label="Category color" /></label><button className="btn-secondary">Save</button></form>{!category.is_default && <ConfirmForm action={deleteCategoryAction} message="Delete this category and all of its items? This cannot be undone."><input type="hidden" name="id" value={category.id} /><button className="btn-secondary text-rose-600"><Trash2 size={15} /> Delete</button></ConfirmForm>}</div></section>}

    <section className="card p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-lg font-bold">Your list</h2><p className="mt-1 text-sm text-slate-500">Check off items and keep the little wins visible.</p></div>
        <form className="flex flex-wrap items-end gap-2"><label><span className="label">Date</span><input className="field w-auto" type="date" name="date" defaultValue={today} /></label>{category.name.toLowerCase() === "vacation" && <label><span className="label">Section</span><select className="field w-auto" name="tag" defaultValue={filters.tag ?? ""}><option value="">All</option><option value="national">National</option><option value="international">International</option></select></label>}<input type="hidden" name="id" value={category.id} /><button className="btn-secondary">Filter</button></form>
      </div>
      {roots.length ? <div className="space-y-3">{roots.map((item) => <ItemRow key={item.id} item={item} items={visibleItems} logs={logs} members={members} shared={shared} viewerId={profile.id} categoryId={id} date={today} />)}</div> : <div className="rounded-xl bg-slate-50 p-8 text-center"><p className="font-medium">Nothing here yet</p><p className="mt-1 text-sm text-slate-500">Add an item below to get started.</p></div>}
      <form action={createItemAction} className="mt-6 grid gap-3 rounded-xl border border-dashed border-slate-300 p-4 sm:grid-cols-[1fr_auto_auto_auto]">
        <input type="hidden" name="category_id" value={category.id} /><label className="sm:col-span-1"><span className="label">Add an item</span><input className="field" name="title" placeholder="e.g. Plan a weekend walk" required /></label>
        <label><span className="label">Type</span><select className="field" name="item_type"><option value="checklist">Checklist</option><option value="boolean">Yes / No</option></select></label>
        <label><span className="label">Section</span><select className="field" name="section_tag"><option value="">None</option><option value="national">National</option><option value="international">International</option></select></label>
        <button className="btn self-end"><Plus size={16} /> Add</button>
      </form>
    </section>
  </div>;
}

function ItemRow({ item, items, logs, members, shared, viewerId, categoryId, date, depth = 0 }: {
  item: JournalItem; items: JournalItem[]; logs: JournalLog[]; members: Profile[]; shared: boolean; viewerId: string; categoryId: string; date: string; depth?: number;
}) {
  const children = items.filter((candidate) => candidate.parent_id === item.id);
  const itemLogs = logs.filter((log) => log.item_id === item.id);
  const ownLog = itemLogs.find((log) => log.user_id === viewerId);
  const childStates = children.map((child) => isItemCompleted(child, items, logs, viewerId));
  const completed = children.length ? childStates.every(Boolean) : Boolean(ownLog?.is_completed);
  const actors = [...new Set(itemLogs.filter((log) => log.is_completed && log.completed_by).map((log) => members.find((member) => member.id === log.completed_by)?.display_name).filter((name): name is string => Boolean(name)))];
  const childrenDone = children.length ? childStates.filter(Boolean).length : 0;
  return <div className={`rounded-xl border border-slate-100 ${depth ? "ml-5 bg-slate-50/60" : ""}`}>
    <div className="flex items-center gap-3 p-3">
      {(!children.length || item.item_type === "boolean") && <CheckinCheckbox itemId={item.id} logDate={date} initialValue={completed} label={`Complete ${item.title}`} />}
      {children.length > 0 && item.item_type === "checklist" && <span className="flex h-4 w-4 items-center justify-center rounded-full bg-indigo-50 text-[9px] font-bold text-indigo-600">{completed ? "✓" : childrenDone}</span>}
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className={`text-sm font-medium ${completed ? "text-slate-400 line-through" : ""}`}>{item.title}</p>{item.section_tag && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] capitalize text-slate-500">{item.section_tag}</span>}</div>{shared && actors.length > 0 && <p className="mt-0.5 text-xs text-slate-400">Completed by {actors.join(" and ")}</p>}{children.length > 0 && <p className="mt-0.5 text-xs text-slate-400">{childrenDone} of {children.length} complete</p>}</div>
      {shared && <span className="text-[10px] text-slate-400">by {members.find((member) => member.id === item.created_by)?.display_name ?? "—"}</span>}
      <details className="relative"><summary className="btn-secondary list-none cursor-pointer px-2 py-1.5" aria-label={`Edit ${item.title}`}><Pencil size={14} /></summary><form action={updateItemAction} className="absolute right-0 z-10 mt-2 w-64 space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xl"><input type="hidden" name="id" value={item.id} /><label><span className="label">Title</span><input className="field" name="title" defaultValue={item.title} required /></label><label><span className="label">Section</span><select className="field" name="section_tag" defaultValue={item.section_tag ?? ""}><option value="">None</option><option value="national">National</option><option value="international">International</option></select></label><button className="btn w-full">Save item</button></form></details>
      <ConfirmForm action={deleteItemAction} message={`Delete “${item.title}” and its sub-items and check-ins?`}><input type="hidden" name="id" value={item.id} /><button className="btn-secondary px-2 py-1.5 text-rose-600" aria-label={`Delete ${item.title}`}><Trash2 size={14} /></button></ConfirmForm>
    </div>
    {children.length > 0 && <details open={depth === 0} className="border-t border-slate-100 px-3 py-2"><summary className="cursor-pointer text-xs font-semibold text-slate-400">{children.length} sub-items · click to expand</summary><div className="space-y-2 pt-2">{children.map((child) => <ItemRow key={child.id} item={child} items={items} logs={logs} members={members} shared={shared} viewerId={viewerId} categoryId={categoryId} date={date} depth={depth + 1} />)}{item.item_type === "checklist" && depth < 2 && <AddSubItemForm categoryId={categoryId} parentId={item.id} />}</div></details>}
    {children.length === 0 && item.item_type === "checklist" && depth < 2 && <div className="px-3 pb-3 pl-10"><AddSubItemForm categoryId={categoryId} parentId={item.id} /></div>}
  </div>;
}

function isItemCompleted(item: JournalItem, items: JournalItem[], logs: JournalLog[], viewerId: string): boolean {
  const children = items.filter((candidate) => candidate.parent_id === item.id);
  if (children.length) return children.every((child) => isItemCompleted(child, items, logs, viewerId));
  return Boolean(logs.find((log) => log.item_id === item.id && log.user_id === viewerId)?.is_completed);
}

function AddSubItemForm({ categoryId, parentId }: { categoryId: string; parentId: string }) {
  return <form action={createItemAction} className="flex flex-wrap gap-2"><input type="hidden" name="category_id" value={categoryId} /><input type="hidden" name="parent_id" value={parentId} /><input className="field min-w-32 flex-1 py-1.5" name="title" placeholder="Add a sub-item" required /><select className="field w-auto py-1.5" name="item_type" aria-label="Sub-item type"><option value="boolean">Yes / No</option><option value="checklist">Nested checklist</option></select><button className="btn-secondary px-3 py-1.5" aria-label="Add sub-item"><Plus size={15} /></button></form>;
}
