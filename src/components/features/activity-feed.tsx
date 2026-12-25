"use client";

import { formatDayShort } from "@/lib/utils";
import { CircleDot } from "lucide-react";

interface Item {
  id: string;
  label: string;
  entity: string;
  actor_name?: string;
  created_at: string;
}

/** Recent activity list with pill dots — feeds from audit logs / demo activity. */
export function ActivityFeed({ items }: { items: Item[] }) {
  if (!items.length) {
    return <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">No activity yet.</p>;
  }
  return (
    <ol className="surface-card divide-y divide-white/55 p-1">
      {items.map((a) => (
        <li key={a.id} className="flex items-center gap-3 px-4 py-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blush text-cocoa">
            <CircleDot size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-cocoa">{a.label}</p>
            {a.actor_name && <p className="text-xs text-cocoa-muted">by {a.actor_name}</p>}
          </div>
          <time className="shrink-0 text-[0.68rem] font-semibold uppercase tracking-wider text-cocoa-muted">
            {formatDayShort(a.created_at.slice(0, 10))}
          </time>
        </li>
      ))}
    </ol>
  );
}
