"use client";

import { useState } from "react";
import { BookHeart, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("harsh");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(
    process.env.NEXT_PUBLIC_SUPABASE_URL
      && (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
      ? ""
      : "Add your Supabase URL and anon key to .env.local before signing in.",
  );
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Unable to sign in.");
      router.replace("/");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-rose-50 px-5 py-12">
      <section className="card w-full max-w-md p-8 sm:p-10">
        <div className="mb-8 flex items-center gap-3">
          <div className="rounded-2xl bg-indigo-600 p-3 text-white"><BookHeart size={22} /></div>
          <div><p className="text-sm font-bold text-indigo-600">OUR LITTLE SPACE</p><h1 className="text-2xl font-bold">Welcome back</h1></div>
        </div>
        <p className="mb-7 text-sm leading-6 text-slate-500">A journal for your everyday wins, shared plans, and the things that matter.</p>
        <form className="space-y-5" onSubmit={submit}>
          <div>
            <label className="label" htmlFor="username">Username</label>
            <select className="field" id="username" value={username} onChange={(event) => setUsername(event.target.value)} required>
              <option value="harsh">Harsh</option><option value="pratiksha">Pratiksha</option>
            </select>
          </div>
          <div><label className="label" htmlFor="password">Password</label><input className="field" id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
          {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <button className="btn w-full py-3" disabled={busy}>{busy && <LoaderCircle className="animate-spin" size={16} />}Sign in</button>
        </form>
        <p className="mt-6 text-center text-xs text-slate-400">Private by default. Shared only with each other.</p>
      </section>
    </main>
  );
}
