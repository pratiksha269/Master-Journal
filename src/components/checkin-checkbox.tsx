"use client";

import { useState, useTransition } from "react";
import { toggleLogAction } from "@/app/actions";

export function CheckinCheckbox({ itemId, logDate, initialValue, label }: {
  itemId: string;
  logDate: string;
  initialValue: boolean;
  label: string;
}) {
  const [checked, setChecked] = useState(initialValue);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function update(value: boolean) {
    setChecked(value);
    setError("");
    const formData = new FormData();
    formData.set("item_id", itemId);
    formData.set("log_date", logDate);
    if (value) formData.set("completed", "on");
    startTransition(async () => {
      try {
        await toggleLogAction(formData);
      } catch {
        setChecked(!value);
        setError("Could not save this check-in. Try again.");
      }
    });
  }

  return <span className="relative inline-flex items-center">
    <input type="checkbox" checked={checked} disabled={pending} onChange={(event) => update(event.target.checked)} aria-label={label} className="h-4 w-4 accent-indigo-600 disabled:opacity-60" />
    {error && <span role="alert" className="absolute left-6 z-10 w-48 rounded-lg bg-rose-50 p-2 text-xs text-rose-700 shadow">{error}</span>}
  </span>;
}
