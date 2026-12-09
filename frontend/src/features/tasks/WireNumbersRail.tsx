import { RefreshCw } from "lucide-react";
import type { SyncStatus } from "../../lib/useLedgerSync";
import type { Todo } from "../../types/models";

interface WireNumbersRailProps {
  todos: Todo[];
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  onSyncNow: () => void;
  mobileVisible?: boolean;
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "Not synced yet";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return "Just now";
  if (diffSec < 60) return `${diffSec} seconds ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function WireNumbersRail({
  todos,
  syncStatus,
  lastSyncedAt,
  syncError,
  onSyncNow,
  mobileVisible = false,
}: WireNumbersRailProps) {
  const total = todos.length;
  const completed = todos.filter((t) => t.is_completed).length;

  // Build 5-day tally ending today
  const days = Array.from({ length: 5 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (4 - idx));
    const key = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat("en-US", { weekday: "narrow" }).format(d);
    const count = todos.filter((t) => {
      const refDate = (t.is_completed ? t.updated_at : t.created_at).slice(0, 10);
      return refDate === key;
    }).length;
    return { key, label, count, isToday: idx === 4 };
  });

  const maxCount = Math.max(1, ...days.map((d) => d.count));

  return (
    <aside className={`ledger-right-rail ${mobileVisible ? "mobile-visible" : ""}`}>
      <div>
        <div className="section-heading">By the Numbers</div>
        <div className="numbers-big">
          {completed}/{total}
        </div>
        <div style={{ fontSize: 14 }}>tasks filed in this edition</div>

        <div className="bar-chart" aria-label="Five-day task activity">
          {days.map((day) => {
            const heightPct = day.count === 0 ? 12 : Math.max(20, Math.round((day.count / maxCount) * 100));
            return (
              <div key={day.key} className="bar-col" title={`${day.key}: ${day.count}`}>
                <div
                  className={`bar-fill ${day.isToday ? "today" : ""}`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--ink-muted)" }}>
          {days.map((day) => (
            <span key={day.key} style={{ flex: 1, textAlign: "center", fontWeight: day.isToday ? 700 : 400 }}>
              {day.label}
            </span>
          ))}
        </div>
        <div style={{ fontSize: 13, marginTop: 6 }}>This week, by day</div>
      </div>

      <div>
        <div className="section-heading">Wire Status</div>
        <p style={{ fontSize: 15, lineHeight: 1.5, marginTop: 0 }}>
          {syncStatus === "syncing"
            ? "Connecting to the wire service..."
            : syncStatus === "error"
            ? `Wire interrupted: ${syncError ?? "check backend"}`
            : `Synced via delta wire (${formatRelativeTime(lastSyncedAt)}). All editions up to date.`}
        </p>
        <button
          type="button"
          className="btn-ledger btn-outline btn-sm"
          onClick={onSyncNow}
          disabled={syncStatus === "syncing"}
        >
          <RefreshCw size={14} /> {syncStatus === "syncing" ? "Syncing..." : "Sync Wire"}
        </button>
      </div>
    </aside>
  );
}
