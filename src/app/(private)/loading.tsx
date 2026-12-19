export default function PrivateLoading() {
  return <div className="mx-auto max-w-7xl animate-pulse space-y-6" aria-label="Loading journal">
    <div className="h-8 w-64 rounded-lg bg-slate-200" />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="card h-32 bg-slate-100" />)}</div>
    <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]"><div className="card h-96 bg-slate-100" /><div className="card h-96 bg-slate-100" /></div>
  </div>;
}
