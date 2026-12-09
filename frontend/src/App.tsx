import { useCallback, useState } from "react";
import { LogOut, Plus } from "lucide-react";
import { AdminView } from "./features/admin/AdminView";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { LandingPage } from "./features/auth/LandingPage";
import { NotesView } from "./features/notes/NotesView";
import { TasksView, type TaskSection } from "./features/tasks/TasksView";
import { WireNumbersRail } from "./features/tasks/WireNumbersRail";
import { ThemeProvider, useTheme } from "./features/theme-studio/ThemeContext";
import { ThemeStudioView } from "./features/theme-studio/ThemeStudioView";
import { useLedgerSync } from "./lib/useLedgerSync";
import type { Profile } from "./types/models";

type ActiveTab = TaskSection | "notes" | "theme-studio" | "admin" | "mobile-stats";

function LedgerWorkspace() {
  const { user, accessToken, loading, signOut, authError, clearAuthError } = useAuth();
  const { setThemeFromProfile } = useTheme();
  const [activeTab, setActiveTab] = useState<ActiveTab>("front-page");
  const [createTaskRequested, setCreateTaskRequested] = useState(false);

  const handleProfileSynced = useCallback(
    (syncedProfile: Profile) => {
      setThemeFromProfile(syncedProfile.theme_config);
    },
    [setThemeFromProfile]
  );

  const {
    profile,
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
    triggerSync,
  } = useLedgerSync(accessToken, handleProfileSynced);

  if (loading) {
    return (
      <div className="landing-sheet" style={{ display: "grid", placeItems: "center" }}>
        <div className="pf" style={{ fontSize: 28 }}>
          Setting the press...
        </div>
      </div>
    );
  }

  if (!accessToken || !user) {
    return <LandingPage />;
  }

  if (isBanned) {
    return (
      <div className="landing-sheet" style={{ display: "grid", placeItems: "center" }}>
        <div className="ledger-card" style={{ maxWidth: 460, textAlign: "center" }}>
          <h1 className="pf" style={{ marginTop: 0, fontSize: 34 }}>
            Press Pass Suspended
          </h1>
          <p style={{ lineHeight: 1.6 }}>
            Your subscriber account ({user.email}) has been suspended by an administrator.
          </p>
          <button type="button" className="btn-ledger" onClick={() => void signOut()}>
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const isAdmin = profile?.role === "admin";
  const mobileDate = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());

  const syncLabel =
    syncStatus === "syncing"
      ? "Syncing..."
      : syncStatus === "error"
      ? "Wire Offline"
      : "Synced";

  const handleMobileNew = () => {
    setActiveTab("front-page");
    setCreateTaskRequested(true);
  };

  return (
    <div className="ledger-app-shell">
      {/* Desktop Left Rail (Dashboard.dc.html) */}
      <aside className="ledger-left-rail">
        <div>
          <div className="rail-brand">The Daily Ledger</div>
          <nav className="rail-nav" aria-label="Workspace sections">
            <button
              type="button"
              className={`rail-nav-btn ${activeTab === "front-page" ? "active" : ""}`}
              onClick={() => setActiveTab("front-page")}
            >
              <span>Front Page</span>
              <span>{todos.filter((t) => !t.is_completed).length}</span>
            </button>
            <button
              type="button"
              className={`rail-nav-btn ${activeTab === "upcoming" ? "active" : ""}`}
              onClick={() => setActiveTab("upcoming")}
            >
              <span>Upcoming</span>
            </button>
            <button
              type="button"
              className={`rail-nav-btn ${activeTab === "notes" ? "active" : ""}`}
              onClick={() => setActiveTab("notes")}
            >
              <span>Notes</span>
              <span>{notes.filter((n) => !n.is_archived).length}</span>
            </button>
            <button
              type="button"
              className={`rail-nav-btn ${activeTab === "archive" ? "active" : ""}`}
              onClick={() => setActiveTab("archive")}
            >
              <span>Archive</span>
            </button>
            <button
              type="button"
              className={`rail-nav-btn ${activeTab === "theme-studio" ? "active" : ""}`}
              onClick={() => setActiveTab("theme-studio")}
            >
              <span>Theme Studio</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                className={`rail-nav-btn ${activeTab === "admin" ? "active" : ""}`}
                onClick={() => setActiveTab("admin")}
              >
                <span>Admin Desk</span>
              </button>
            )}
          </nav>
        </div>

        <div className="rail-footer">
          <div style={{ opacity: 0.85, wordBreak: "break-all" }}>
            {profile?.email ?? user.email}
            {isAdmin ? " · Editor" : ""}
          </div>
          <button
            type="button"
            className="rail-nav-btn"
            style={{ padding: "8px 10px", border: "1px solid rgba(244,236,216,0.3)" }}
            onClick={() => void signOut()}
          >
            <span>Sign Out</span>
            <LogOut size={14} />
          </button>
        </div>
      </aside>

      {/* Mobile Header (Mobile.dc.html) */}
      <header className="mobile-header">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 11,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
          }}
        >
          <span>
            {mobileDate} · {syncLabel}
          </span>
          <button
            type="button"
            onClick={() => void signOut()}
            style={{
              background: "none",
              border: 0,
              color: "var(--accent-color)",
              fontSize: 11,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              cursor: "pointer",
              padding: 0,
            }}
          >
            Sign out
          </button>
        </div>
        <div className="pf" style={{ fontSize: 38, fontWeight: 900, lineHeight: 1.1, margin: "6px 0" }}>
          The Daily Ledger
        </div>
        <div className="mobile-tabs" role="tablist">
          <button
            type="button"
            className={`mobile-tab-btn ${activeTab === "front-page" ? "active" : ""}`}
            onClick={() => setActiveTab("front-page")}
          >
            Today
          </button>
          <button
            type="button"
            className={`mobile-tab-btn ${activeTab === "upcoming" ? "active" : ""}`}
            onClick={() => setActiveTab("upcoming")}
          >
            Upcoming
          </button>
          <button
            type="button"
            className={`mobile-tab-btn ${activeTab === "archive" ? "active" : ""}`}
            onClick={() => setActiveTab("archive")}
          >
            Done
          </button>
          <button
            type="button"
            className={`mobile-tab-btn ${activeTab === "theme-studio" ? "active" : ""}`}
            onClick={() => setActiveTab("theme-studio")}
          >
            Theme
          </button>
          {isAdmin && (
            <button
              type="button"
              className={`mobile-tab-btn ${activeTab === "admin" ? "active" : ""}`}
              onClick={() => setActiveTab("admin")}
            >
              Admin
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="ledger-center-col">
        {authError && (
          <div
            role="alert"
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              alignItems: "center",
              border: "1px solid var(--accent-color)",
              padding: "10px 12px",
              marginBottom: 14,
              color: "var(--accent-color)",
            }}
          >
            <span>{authError}</span>
            <button type="button" className="btn-ledger btn-outline btn-sm" onClick={clearAuthError}>
              Dismiss
            </button>
          </div>
        )}
        {(activeTab === "front-page" || activeTab === "upcoming" || activeTab === "archive") && (
          <TasksView
            section={activeTab}
            accessToken={accessToken}
            todos={todos}
            setTodos={setTodos}
            createRequested={createTaskRequested}
            onConsumeCreateRequest={() => setCreateTaskRequested(false)}
          />
        )}

        {activeTab === "notes" && (
          <NotesView accessToken={accessToken} notes={notes} setNotes={setNotes} />
        )}

        {activeTab === "theme-studio" && (
          <ThemeStudioView
            accessToken={accessToken}
            userRole={profile?.role ?? "user"}
            featureFlags={featureFlags}
          />
        )}

        {activeTab === "admin" && isAdmin && (
          <AdminView
            accessToken={accessToken}
            currentUserId={user.id}
            featureFlags={featureFlags}
            setFeatureFlags={setFeatureFlags}
          />
        )}
      </main>

      {/* Right Numbers & Wire Rail (Desktop always visible; Mobile when Stats selected) */}
      <WireNumbersRail
        todos={todos}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        syncError={syncError}
        onSyncNow={() => void triggerSync(false)}
        mobileVisible={activeTab === "mobile-stats"}
      />

      {/* Mobile Bottom Dock (Mobile.dc.html) */}
      <nav className="mobile-bottom-bar" aria-label="Mobile navigation">
        <button
          type="button"
          className={`mobile-bottom-btn ${activeTab === "front-page" ? "active" : ""}`}
          onClick={() => setActiveTab("front-page")}
        >
          Front
        </button>
        <button
          type="button"
          className={`mobile-bottom-btn ${activeTab === "notes" ? "active" : ""}`}
          onClick={() => setActiveTab("notes")}
        >
          Notes
        </button>
        <button
          type="button"
          className="btn-ledger"
          style={{ padding: "8px 16px", minHeight: 40 }}
          onClick={handleMobileNew}
        >
          <Plus size={14} /> New
        </button>
        <button
          type="button"
          className={`mobile-bottom-btn ${activeTab === "mobile-stats" ? "active" : ""}`}
          onClick={() => setActiveTab("mobile-stats")}
        >
          Stats
        </button>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LedgerWorkspace />
      </AuthProvider>
    </ThemeProvider>
  );
}
