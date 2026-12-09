import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { adminApi } from "../../lib/api";
import type { FeatureFlag, Profile, UserRole } from "../../types/models";

interface AdminViewProps {
  accessToken: string;
  currentUserId: string;
  featureFlags: FeatureFlag[];
  setFeatureFlags: React.Dispatch<React.SetStateAction<FeatureFlag[]>>;
}

export function AdminView({
  accessToken,
  currentUserId,
  featureFlags,
  setFeatureFlags,
}: AdminViewProps) {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [userList, flagList] = await Promise.all([
        adminApi.listUsers(accessToken),
        adminApi.listFlags(accessToken),
      ]);
      setUsers(userList);
      setFeatureFlags(flagList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load admin records");
    } finally {
      setLoading(false);
    }
  }, [accessToken, setFeatureFlags]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleRoleChange = async (user: Profile, role: UserRole) => {
    setBusyId(user.id);
    setErrorMsg(null);
    try {
      const updated = await adminApi.updateUser(accessToken, user.id, { role });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to change role");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBan = async (user: Profile) => {
    setBusyId(user.id);
    setErrorMsg(null);
    try {
      const updated = user.is_banned
        ? await adminApi.unbanUser(accessToken, user.id)
        : await adminApi.banUser(accessToken, user.id);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update ban status");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (user: Profile) => {
    if (!window.confirm(`Delete subscriber ${user.email}? This removes all their tasks and notes.`)) {
      return;
    }
    setBusyId(user.id);
    setErrorMsg(null);
    try {
      await adminApi.deleteUser(accessToken, user.id);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete user");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFlag = async (flag: FeatureFlag) => {
    setBusyId(flag.key);
    setErrorMsg(null);
    try {
      const updated = await adminApi.updateFlag(accessToken, flag.key, {
        is_enabled: !flag.is_enabled,
      });
      setFeatureFlags((prev) => prev.map((f) => (f.key === updated.key ? updated : f)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update feature flag");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="edition-topbar">
        <span>Managing Editor’s Desk</span>
        <button
          type="button"
          className="btn-ledger btn-outline btn-sm"
          onClick={() => void loadAdminData()}
          disabled={loading}
        >
          <RefreshCw size={14} /> Refresh Roster
        </button>
      </div>

      <h1 className="pf edition-h1">Admin Desk</h1>
      <div className="edition-sub">
        Manage subscriber roles, press access, and global feature switches.
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            marginTop: 16,
            padding: "10px 12px",
            border: "1px solid var(--accent-color)",
            color: "var(--accent-color)",
            fontSize: 14,
          }}
        >
          {errorMsg}
        </div>
      )}

      <div style={{ marginTop: 24 }}>
        <div className="section-heading">Feature Switches</div>
        <div style={{ display: "grid", gap: 10 }}>
          {featureFlags.map((flag) => (
            <div
              key={flag.key}
              className="ledger-card"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{flag.key}</div>
                <div style={{ fontSize: 13, color: "var(--ink-muted)", marginTop: 2 }}>
                  {flag.description ?? "System feature flag"}
                </div>
              </div>
              <button
                type="button"
                className={`btn-ledger btn-sm ${flag.is_enabled ? "btn-accent" : "btn-outline"}`}
                disabled={busyId === flag.key}
                onClick={() => handleToggleFlag(flag)}
              >
                {flag.is_enabled ? "Enabled" : "Disabled"}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 28 }}>
        <div className="section-heading">Subscribers ({users.length})</div>
        {loading ? (
          <p style={{ fontStyle: "italic", color: "var(--ink-muted)" }}>Loading roster...</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {users.map((u) => {
              const isSelf = u.id === currentUserId;
              return (
                <div
                  key={u.id}
                  className="ledger-row"
                  style={{
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {u.email} {isSelf && <span className="tag-pill">You</span>}
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                      <span className="tag-pill">{u.role}</span>
                      <span className={`tag-pill ${u.is_banned ? "high" : ""}`}>
                        {u.is_banned ? "Banned" : "Active"}
                      </span>
                      <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                        Joined {new Date(u.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <select
                      aria-label={`Role for ${u.email}`}
                      className="ledger-select"
                      style={{ width: "auto", padding: "6px 10px", fontSize: 13 }}
                      value={u.role}
                      disabled={isSelf || busyId === u.id}
                      onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>

                    <button
                      type="button"
                      className={`btn-ledger btn-sm ${u.is_banned ? "btn-outline" : "btn-accent"}`}
                      disabled={isSelf || busyId === u.id}
                      onClick={() => handleToggleBan(u)}
                    >
                      {u.is_banned ? (
                        <>
                          <ShieldCheck size={14} /> Unban
                        </>
                      ) : (
                        <>
                          <ShieldAlert size={14} /> Ban
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="btn-ledger btn-outline btn-sm"
                      disabled={isSelf || busyId === u.id}
                      aria-label={`Delete ${u.email}`}
                      onClick={() => handleDeleteUser(u)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
