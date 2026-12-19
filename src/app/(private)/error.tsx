"use client";

export default function PrivateError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="mx-auto mt-16 max-w-lg rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-sm">
    <h1 className="text-xl font-bold">This page could not be loaded</h1>
    <p className="mt-2 text-sm text-slate-500">Your changes may not have been saved. Please try again.</p>
    <button className="btn mt-5" onClick={reset}>Try again</button>
  </main>;
}
