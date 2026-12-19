import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const accounts = [
  { username: "harsh", displayName: "Harsh", email: "harsh@journal.local", password: process.env.HARSH_PASSWORD },
  { username: "pratiksha", displayName: "Pratiksha", email: "pratiksha@journal.local", password: process.env.PRATIKSHA_PASSWORD },
] as const;

if (!url || !serviceRoleKey) {
  throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before provisioning users.");
}
for (const account of accounts) {
  if (!account.password || account.password.length < 12) {
    throw new Error(`Set a unique password of at least 12 characters in ${account.username === "harsh" ? "HARSH_PASSWORD" : "PRATIKSHA_PASSWORD"}.`);
  }
}

const supabase = createClient<Database>(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
for (const account of accounts) {
  const { data: existing, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw new Error(`Unable to check Auth users: ${listError.message}`);
  const existingUser = existing.users.find((user) => user.email === account.email);
  const { data, error } = existingUser
    ? await supabase.auth.admin.updateUserById(existingUser.id, { password: account.password, email_confirm: true })
    : await supabase.auth.admin.createUser({ email: account.email, password: account.password, email_confirm: true });
  if (error) throw new Error(`Unable to provision ${account.username}: ${error.message}`);
  const { error: profileError } = await supabase.from("profiles").upsert({
    id: data.user.id, username: account.username, display_name: account.displayName,
  });
  if (profileError) throw new Error(`Unable to save ${account.username}'s profile: ${profileError.message}`);
  console.log(`Provisioned ${account.username}.`);
}
