"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

function parseSectionTag(value: FormDataEntryValue | null): "national" | "international" | null {
  const tag = String(value ?? "");
  if (!tag) return null;
  if (tag === "national" || tag === "international") return tag;
  throw new Error("Invalid section tag.");
}

export async function signOutAction() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(`Unable to sign out: ${error.message}`);
  redirect("/login");
}

export async function createCategoryAction(formData: FormData) {
  const profile = await requireProfile();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Category name is required.");
  const supabase = await createClient();
  const { error } = await supabase.from("categories").insert({
    user_id: profile.id, name, color: String(formData.get("color") ?? "#6366f1"), icon: "folder",
  });
  if (error) throw new Error(`Unable to create category: ${error.message}`);
  revalidatePath("/");
}

export async function updateCategoryAction(formData: FormData) {
  const profile = await requireProfile();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const color = String(formData.get("color") ?? "#6366f1");
  if (!id || !name) throw new Error("Category details are incomplete.");
  const supabase = await createClient();
  const { error } = await supabase.from("categories").update({ name, color }).eq("id", id).eq("user_id", profile.id);
  if (error) throw new Error(`Unable to update category: ${error.message}`);
  revalidatePath(`/categories/${id}`);
  revalidatePath("/");
}

export async function deleteCategoryAction(formData: FormData) {
  const profile = await requireProfile();
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.from("categories").delete().eq("id", id).eq("user_id", profile.id).eq("is_shared", false);
  if (error) throw new Error(`Unable to delete category: ${error.message}`);
  revalidatePath("/");
  redirect("/");
}

export async function createItemAction(formData: FormData) {
  const profile = await requireProfile();
  const categoryId = String(formData.get("category_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const itemType = String(formData.get("item_type") ?? "checklist");
  const parentId = String(formData.get("parent_id") ?? "") || null;
  const sectionTag = parseSectionTag(formData.get("section_tag"));
  if (!title || !categoryId || (itemType !== "boolean" && itemType !== "checklist")) throw new Error("Enter a title and item type.");
  const supabase = await createClient();
  if (parentId) {
    const { data: parent, error: parentError } = await supabase.from("journal_items").select("category_id,item_type,parent_id").eq("id", parentId).maybeSingle();
    if (parentError) throw new Error(`Unable to verify parent item: ${parentError.message}`);
    if (!parent || parent.category_id !== categoryId) throw new Error("Choose a parent item in this category.");
    if (parent.item_type !== "checklist") throw new Error("Only checklist items can contain sub-items.");
    let depth = 0;
    let ancestorId = parent.parent_id as string | null;
    while (ancestorId) {
      depth += 1;
      if (depth >= 2) throw new Error("Checklist nesting is limited to three levels.");
      const { data: ancestor, error: ancestorError } = await supabase.from("journal_items").select("parent_id,category_id").eq("id", ancestorId).maybeSingle();
      if (ancestorError) throw new Error(`Unable to verify checklist nesting: ${ancestorError.message}`);
      if (!ancestor || ancestor.category_id !== categoryId) throw new Error("The parent checklist is not in this category.");
      ancestorId = ancestor.parent_id as string | null;
    }
  }
  const { error } = await supabase.from("journal_items").insert({
    user_id: profile.id, created_by: profile.id, category_id: categoryId, parent_id: parentId,
    title, item_type: itemType, section_tag: sectionTag,
  });
  if (error) throw new Error(`Unable to add item: ${error.message}`);
  revalidatePath(`/categories/${categoryId}`);
  revalidatePath("/");
}

export async function updateItemAction(formData: FormData) {
  await requireProfile();
  const itemId = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const sectionTag = parseSectionTag(formData.get("section_tag"));
  if (!itemId || !title) throw new Error("Enter an item title.");
  const supabase = await createClient();
  const { data: current, error: readError } = await supabase.from("journal_items").select("category_id").eq("id", itemId).single();
  if (readError) throw new Error(`Unable to load item: ${readError.message}`);
  const { error } = await supabase.from("journal_items").update({ title, section_tag: sectionTag }).eq("id", itemId);
  if (error) throw new Error(`Unable to update item: ${error.message}`);
  revalidatePath(`/categories/${current.category_id}`);
  revalidatePath("/");
}

export async function deleteItemAction(formData: FormData) {
  await requireProfile();
  const itemId = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const { data: current, error: readError } = await supabase.from("journal_items").select("category_id").eq("id", itemId).single();
  if (readError) throw new Error(`Unable to load item: ${readError.message}`);
  const { error } = await supabase.from("journal_items").delete().eq("id", itemId);
  if (error) throw new Error(`Unable to delete item: ${error.message}`);
  revalidatePath(`/categories/${current.category_id}`);
  revalidatePath("/");
}

export async function toggleLogAction(formData: FormData) {
  const profile = await requireProfile();
  const itemId = String(formData.get("item_id") ?? "");
  const date = String(formData.get("log_date") ?? new Date().toISOString().slice(0, 10));
  const completed = formData.get("completed") === "on";
  const supabase = await createClient();
  const { error } = await supabase.from("journal_logs").upsert({
    user_id: profile.id, completed_by: profile.id, item_id: itemId, log_date: date,
    is_completed: completed, bool_value: completed, updated_at: new Date().toISOString(),
  }, { onConflict: "item_id,log_date,user_id" });
  if (error) throw new Error(`Unable to save check-in: ${error.message}`);
  revalidatePath("/");
  revalidatePath("/categories");
}

export async function updateSettingsAction(formData: FormData) {
  const profile = await requireProfile();
  const rawRange = Number(formData.get("default_range_days"));
  const defaultRange = ([7, 30, 90] as const).find((range) => range === rawRange);
  if (!defaultRange) throw new Error("Choose a supported analytics range.");
  const settings = {
    user_id: profile.id,
    show_analytics: formData.get("show_analytics") === "on",
    show_streaks: formData.get("show_streaks") === "on",
    show_category_breakdown: formData.get("show_category_breakdown") === "on",
    show_shared_comparison: formData.get("show_shared_comparison") === "on",
    show_together_analytics: formData.get("show_together_analytics") === "on",
    default_range_days: defaultRange,
  };
  const supabase = await createClient();
  const { error } = await supabase.from("user_settings").upsert(settings);
  if (error) throw new Error(`Unable to save settings: ${error.message}`);
  revalidatePath("/");
  revalidatePath("/settings");
}

export async function resetDefaultCategoriesAction() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { error: deleteError } = await supabase.from("categories").delete().eq("user_id", profile.id).eq("is_default", true);
  if (deleteError) throw new Error(`Unable to remove default categories: ${deleteError.message}`);
  const templates: Array<{
    name: string;
    color: string;
    icon: string;
    items: Array<{
      title: string;
      item_type: "boolean" | "checklist";
      section_tag?: "national" | "international";
      children?: string[];
    }>;
  }> = [
    { name: "Health", color: "#14b8a6", icon: "heart", items: [{ title: "Badminton", item_type: "boolean" }, { title: "Workout / Mobility", item_type: "checklist", children: ["Stretching (10 min)", "Hydration goal"] }] },
    { name: "Career", color: "#6366f1", icon: "briefcase", items: [{ title: "Core Study Topics", item_type: "checklist", children: ["System design notes", "Coding practice", "Reading/articles"] }] },
    { name: "Vacation", color: "#f59e0b", icon: "plane", items: [{ title: "National Bucket List", item_type: "checklist", section_tag: "national", children: ["Itinerary draft", "Bookings & transit"] }, { title: "International Bucket List", item_type: "checklist", section_tag: "international", children: ["Passport & visa check", "Budget sheet"] }] },
  ];
  for (const [index, template] of templates.entries()) {
    const { data: category, error: categoryError } = await supabase.from("categories").insert({
      user_id: profile.id, name: template.name, color: template.color, icon: template.icon, is_default: true, sort_order: index,
    }).select("id").single();
    if (categoryError) throw new Error(`Unable to restore ${template.name}: ${categoryError.message}`);
    for (const [itemIndex, item] of template.items.entries()) {
      const { data: parent, error: itemError } = await supabase.from("journal_items").insert({
        user_id: profile.id, created_by: profile.id, category_id: category.id, title: item.title,
        item_type: item.item_type, section_tag: item.section_tag ?? null, sort_order: itemIndex,
      }).select("id").single();
      if (itemError) throw new Error(`Unable to restore ${item.title}: ${itemError.message}`);
      if (item.children) {
        for (const [childIndex, childTitle] of item.children.entries()) {
          const { error: childError } = await supabase.from("journal_items").insert({
            user_id: profile.id, created_by: profile.id, category_id: category.id, parent_id: parent.id,
            title: childTitle, item_type: "boolean", sort_order: childIndex,
          });
          if (childError) throw new Error(`Unable to restore ${childTitle}: ${childError.message}`);
        }
        const { data: together, error: togetherError } = await supabase.from("categories").select("id").eq("is_shared", true).maybeSingle();
        if (togetherError) throw new Error(`Unable to verify the Together category: ${togetherError.message}`);
        if (!together) {
          const { data: sharedCategory, error: createSharedError } = await supabase.from("categories").insert({
            user_id: profile.id, name: "Together", icon: "heart-handshake", color: "#f43f5e", is_default: true, is_shared: true,
          }).select("id").single();
          if (createSharedError) throw new Error(`Unable to restore the Together category: ${createSharedError.message}`);
          const sharedItems = [
            { title: "Massage", item_type: "boolean" as const },
            { title: "Stand-up Comedy", item_type: "checklist" as const },
            { title: "Date Ideas", item_type: "checklist" as const },
          ];
          for (const [index, item] of sharedItems.entries()) {
            const { data: parent, error: sharedItemError } = await supabase.from("journal_items").insert({
              user_id: profile.id, created_by: profile.id, category_id: sharedCategory.id, title: item.title,
              item_type: item.item_type, sort_order: index,
            }).select("id").single();
            if (sharedItemError) throw new Error(`Unable to restore ${item.title}: ${sharedItemError.message}`);
            if (item.title === "Date Ideas") {
              const { error: childError } = await supabase.from("journal_items").insert([
                { user_id: profile.id, created_by: profile.id, category_id: sharedCategory.id, parent_id: parent.id, title: "Cafe hopping", item_type: "boolean", sort_order: 0 },
                { user_id: profile.id, created_by: profile.id, category_id: sharedCategory.id, parent_id: parent.id, title: "Sunset drive", item_type: "boolean", sort_order: 1 },
              ]);
              if (childError) throw new Error(`Unable to restore Date Ideas: ${childError.message}`);
            }
          }
        }
      }
    }
  }
  revalidatePath("/");
  revalidatePath("/settings");
}

export async function savePeriodLogAction(formData: FormData) {
  const profile = await requireProfile();
  if (profile.username !== "pratiksha") redirect("/");
  const logDate = String(formData.get("log_date") ?? "");
  const rawPain = String(formData.get("pain_level") ?? "");
  const pain = rawPain ? Number(rawPain) : null;
  if (!logDate || (pain !== null && (!Number.isInteger(pain) || pain < 0 || pain > 5))) throw new Error("Enter a valid date and pain level from 0 to 5.");
  const symptoms = formData.getAll("symptoms").map(String);
  const flowLevel = String(formData.get("flow_level") ?? "none");
  if (flowLevel !== "none" && flowLevel !== "spotting" && flowLevel !== "light" && flowLevel !== "medium" && flowLevel !== "heavy") {
    throw new Error("Choose a valid flow level.");
  }
  const supabase = await createClient();
  const { error } = await supabase.from("period_logs").upsert({
    user_id: profile.id, log_date: logDate, flow_level: flowLevel,
    pain_level: pain, mood: String(formData.get("mood") ?? "") || null, notes: String(formData.get("notes") ?? "") || null,
    symptoms,
  }, { onConflict: "user_id,log_date" });
  if (error) throw new Error(`Unable to save period log: ${error.message}`);
  revalidatePath("/tracker/period");
  revalidatePath("/");
}

export async function savePeriodCycleAction(formData: FormData) {
  const profile = await requireProfile();
  if (profile.username !== "pratiksha") redirect("/");
  const startDate = String(formData.get("start_date") ?? "");
  const endDate = String(formData.get("end_date") ?? "") || null;
  if (!startDate || (endDate && endDate < startDate)) throw new Error("Enter a valid cycle start and end date.");
  const cycleId = String(formData.get("id") ?? "");
  const periodLength = endDate ? Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86400000) + 1 : null;
  const supabase = await createClient();
  const { data: existingCycles, error: existingError } = await supabase.from("period_cycles").select("id,start_date").eq("user_id", profile.id);
  if (existingError) throw new Error(`Unable to calculate cycle length: ${existingError.message}`);
  const otherCycles = (existingCycles ?? []).filter((cycle) => cycle.id !== cycleId);
  const previousCycle = otherCycles.filter((cycle) => cycle.start_date < startDate).sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
  const nextCycle = otherCycles.filter((cycle) => cycle.start_date > startDate).sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  const cycleLength = nextCycle ? Math.round((Date.parse(`${nextCycle.start_date}T00:00:00`) - Date.parse(`${startDate}T00:00:00`)) / 86400000) : null;
  const cycle = {
    user_id: profile.id, start_date: startDate, end_date: endDate,
    cycle_length_days: cycleLength, period_length_days: periodLength,
    notes: String(formData.get("notes") ?? "") || null,
  };
  if (cycleId) {
    const { error } = await supabase.from("period_cycles").update(cycle).eq("id", cycleId).eq("user_id", profile.id);
    if (error) throw new Error(`Unable to update cycle: ${error.message}`);
  } else {
    const { error } = await supabase.from("period_cycles").insert(cycle);
    if (error) throw new Error(`Unable to save cycle: ${error.message}`);
  }
  if (previousCycle) {
    const previousLength = Math.round((Date.parse(`${startDate}T00:00:00`) - Date.parse(`${previousCycle.start_date}T00:00:00`)) / 86400000);
    const { error } = await supabase.from("period_cycles").update({ cycle_length_days: previousLength }).eq("id", previousCycle.id).eq("user_id", profile.id);
    if (error) throw new Error(`Saved the cycle but could not update the previous cycle length: ${error.message}`);
  }
  revalidatePath("/tracker/period");
  revalidatePath("/");
}

export async function deletePeriodCycleAction(formData: FormData) {
  const profile = await requireProfile();
  if (profile.username !== "pratiksha") redirect("/");
  const supabase = await createClient();
  const cycleId = String(formData.get("id") ?? "");
  const { data: cycles, error: readError } = await supabase.from("period_cycles").select("id,start_date").eq("user_id", profile.id);
  if (readError) throw new Error(`Unable to read cycle history: ${readError.message}`);
  const removed = cycles?.find((cycle) => cycle.id === cycleId);
  const previous = cycles?.filter((cycle) => cycle.start_date < (removed?.start_date ?? "")).sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
  const next = cycles?.filter((cycle) => cycle.start_date > (removed?.start_date ?? "")).sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  const { error } = await supabase.from("period_cycles").delete().eq("id", cycleId).eq("user_id", profile.id);
  if (error) throw new Error(`Unable to delete cycle: ${error.message}`);
  if (previous) {
    const cycleLength = next ? Math.round((Date.parse(`${next.start_date}T00:00:00`) - Date.parse(`${previous.start_date}T00:00:00`)) / 86400000) : null;
    const { error: updateError } = await supabase.from("period_cycles").update({ cycle_length_days: cycleLength }).eq("id", previous.id).eq("user_id", profile.id);
    if (updateError) throw new Error(`Deleted the cycle but could not update the neighboring cycle length: ${updateError.message}`);
  }
  revalidatePath("/tracker/period");
}

export async function updatePeriodSettingsAction(formData: FormData) {
  const profile = await requireProfile();
  if (profile.username !== "pratiksha") redirect("/");
  const cycleLength = Number(formData.get("default_cycle_length"));
  const periodLength = Number(formData.get("default_period_length"));
  const reminder = Number(formData.get("reminder_days_before"));
  if (![cycleLength, periodLength, reminder].every(Number.isInteger) || cycleLength < 15 || cycleLength > 60 || periodLength < 1 || periodLength > 15 || reminder < 0 || reminder > 14) {
    throw new Error("Enter valid cycle, period, and reminder settings.");
  }
  const supabase = await createClient();
  const { error } = await supabase.from("period_settings").upsert({
    user_id: profile.id, default_cycle_length: cycleLength, default_period_length: periodLength, reminder_days_before: reminder,
    show_predictions_on_dashboard: formData.get("show_predictions_on_dashboard") === "on",
    show_cycle_analytics: formData.get("show_cycle_analytics") === "on",
  });
  if (error) throw new Error(`Unable to save period settings: ${error.message}`);
  revalidatePath("/settings");
  revalidatePath("/");
}

export async function clearPeriodDataAction() {
  const profile = await requireProfile();
  if (profile.username !== "pratiksha") redirect("/");
  const supabase = await createClient();
  const { error: logsError } = await supabase.from("period_logs").delete().eq("user_id", profile.id);
  if (logsError) throw new Error(`Unable to clear daily logs: ${logsError.message}`);
  const { error: cyclesError } = await supabase.from("period_cycles").delete().eq("user_id", profile.id);
  if (cyclesError) throw new Error(`Unable to clear cycle history: ${cyclesError.message}`);
  revalidatePath("/tracker/period");
  revalidatePath("/");
}
