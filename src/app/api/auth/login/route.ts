import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { SerializeOptions } from "cookie";
import type { Database } from "@/lib/supabase/database.types";

const EMAIL_BY_USERNAME = {
  harsh: "harsh@journal.local",
  pratiksha: "pratiksha@journal.local",
} as const;

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Please enter your username and password." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || !("username" in payload) || !("password" in payload)) {
    return NextResponse.json({ error: "Please enter your username and password." }, { status: 400 });
  }
  const { username, password } = payload as { username: unknown; password: unknown };
  if ((username !== "harsh" && username !== "pratiksha") || typeof password !== "string" || !password) {
    return NextResponse.json({ error: "Choose a valid username and enter your password." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ?? process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anonKey) return NextResponse.json({ error: "Supabase is not configured on this server." }, { status: 503 });

  const response = NextResponse.json({ success: true });
  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet: Array<{ name: string; value: string; options: SerializeOptions }>) {
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: EMAIL_BY_USERNAME[username], password });
  if (error) return NextResponse.json({ error: "Incorrect username or password." }, { status: 401 });
  return response;
}
