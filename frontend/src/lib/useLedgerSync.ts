import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, syncApi } from "./api";
import type { FeatureFlag, Note, Profile, Todo } from "../types/models";

export type SyncStatus = "idle" | "syncing" | "synced" | "error";

function mergeById<T extends { id: string; updated_at: string }>(
  existing: T[],
  incoming: T[],
  replaceAll: boolean
): T[] {
  if (replaceAll) {
    return incoming;
  }
  const map = new Map<string, T>();
  for (const item of existing) {
    map.set(item.id, item);
  }
  for (const item of incoming) {
    map.set(item.id, item);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

export function useLedgerSync(
  accessToken: string | null,
  onProfileSynced?: (profile: Profile) => void
) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlag[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isBanned, setIsBanned] = useState(false);

  const lastSyncedRef = useRef<string | null>(null);
  const onProfileSyncedRef = useRef(onProfileSynced);
  onProfileSyncedRef.current = onProfileSynced;

  const runSync = useCallback(
    async (forceFull = false) => {
      if (!accessToken) return;
      const since = forceFull ? null : lastSyncedRef.current;
      setSyncStatus("syncing");
      setSyncError(null);
      try {
        const snapshot = await syncApi.pull(accessToken, since);
        const isFull = since === null;

        setProfile(snapshot.profile);
        setIsBanned(snapshot.profile.is_banned);
        setTodos((prev) => mergeById(prev, snapshot.todos, isFull));
        setNotes((prev) => mergeById(prev, snapshot.notes, isFull));
        setFeatureFlags(snapshot.feature_flags);
        setLastSyncedAt(snapshot.synced_at);
        lastSyncedRef.current = snapshot.synced_at;
        setSyncStatus("synced");
        onProfileSyncedRef.current?.(snapshot.profile);
      } catch (err) {
        if (err instanceof ApiError && err.status === 403 && err.message.toLowerCase().includes("banned")) {
          setIsBanned(true);
        }
        setSyncStatus("error");
        setSyncError(err instanceof Error ? err.message : "Sync failed");
      }
    },
    [accessToken]
  );

  useEffect(() => {
    if (!accessToken) {
      setProfile(null);
      setTodos([]);
      setNotes([]);
      setFeatureFlags([]);
      setLastSyncedAt(null);
      lastSyncedRef.current = null;
      setSyncStatus("idle");
      setSyncError(null);
      setIsBanned(false);
      return;
    }

    void runSync(true);

    const syncWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void runSync(false);
      }
    };
    const intervalId = window.setInterval(syncWhenVisible, 20000);

    window.addEventListener("focus", syncWhenVisible);
    window.addEventListener("online", syncWhenVisible);
    document.addEventListener("visibilitychange", syncWhenVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", syncWhenVisible);
      window.removeEventListener("online", syncWhenVisible);
      document.removeEventListener("visibilitychange", syncWhenVisible);
    };
  }, [accessToken, runSync]);

  return {
    profile,
    setProfile,
    todos,
    setTodos,
    notes,
    setNotes,
    featureFlags,
    setFeatureFlags,
    lastSyncedAt,
    syncStatus,
    syncError,
    isBanned,
    triggerSync: runSync,
  };
}
