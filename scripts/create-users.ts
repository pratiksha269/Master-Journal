import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types.ts";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const accounts = [
  { username: "harsh", displayName: "Harsh", email: "harsh@journal.local", password: process.env.HARSH_PASSWORD },
  { username: "pratiksha", displayName: "Pratiksha", email: "pratiksha@journal.local", password: process.env.PRATIKSHA_PASSWORD },
] as const;

if (!url || !serviceRoleKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY before provisioning users.");
}
const supabase = createClient<Database>(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
const { data: existingUsers, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (listError) throw new Error(`Unable to check Auth users: ${listError.message}`);

for (const account of accounts) {
  const exists = existingUsers.users.some((user) => user.email === account.email);
  if (!exists && (!account.password || account.password.length < 12)) {
    throw new Error(`Set a unique password of at least 12 characters in ${account.username === "harsh" ? "HARSH_PASSWORD" : "PRATIKSHA_PASSWORD"} to create the missing account.`);
  }
}

for (const account of accounts) {
  const existingUser = existingUsers.users.find((user) => user.email === account.email);
  let userId: string;
  if (existingUser) {
    const { data, error } = await supabase.auth.admin.updateUserById(existingUser.id, { email_confirm: true });
    if (error) throw new Error(`Unable to confirm ${account.username}: ${error.message}`);
    userId = data.user.id;
  } else {
    const password = account.password;
    if (!password || password.length < 12) throw new Error(`A 12-character password is required to create ${account.username}.`);
    const { data, error } = await supabase.auth.admin.createUser({ email: account.email, password, email_confirm: true });
    if (error) throw new Error(`Unable to provision ${account.username}: ${error.message}`);
    userId = data.user.id;
  }
  const { error: profileError } = await supabase.from("profiles").upsert({
    id: userId, username: account.username, display_name: account.displayName,
  });
  if (profileError) throw new Error(`Unable to save ${account.username}'s profile: ${profileError.message}`);
  console.log(`Provisioned ${account.username}.`);
}
