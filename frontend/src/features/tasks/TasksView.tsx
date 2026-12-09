import React, { useMemo, useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { todosApi } from "../../lib/api";
import type { Priority, Todo, TodoPayload } from "../../types/models";

export type TaskSection = "front-page" | "upcoming" | "archive";

interface TasksViewProps {
  section: TaskSection;
  accessToken: string;
  todos: Todo[];
  setTodos: React.Dispatch<React.SetStateAction<Todo[]>>;
  createRequested: boolean;
  onConsumeCreateRequest: () => void;
}

const SECTION_META: Record<TaskSection, { heading: string; mobileHeading: string }> = {
  "front-page": { heading: "Today’s Front Page", mobileHeading: "Front Page" },
  upcoming: { heading: "Upcoming Dispatches", mobileHeading: "Upcoming" },
  archive: { heading: "Filed Archive", mobileHeading: "Done" },
};

export function TasksView({
  section,
  accessToken,
  todos,
  setTodos,
  createRequested,
  onConsumeCreateRequest,
}: TasksViewProps) {
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<Priority | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (createRequested) {
      openCreateModal();
      onConsumeCreateRequest();
    }
  }, [createRequested, onConsumeCreateRequest]);

  const openCreateModal = () => {
    setEditingTodo(null);
    setTitle("");
    setNotes("");
    setPriority("medium");
    setDueDate("");
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (todo: Todo) => {
    setEditingTodo(todo);
    setTitle(todo.title);
    setNotes(todo.notes ?? "");
    setPriority(todo.priority);
    setDueDate(todo.due_date ? todo.due_date.slice(0, 10) : "");
    setErrorMsg(null);
    setModalOpen(true);
  };

  const filteredTodos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return todos.filter((todo) => {
      if (section === "archive" && !todo.is_completed) return false;
      if (section === "upcoming" && (todo.is_completed || !todo.due_date)) return false;
      if (priorityFilter !== "all" && todo.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${todo.title} ${todo.notes ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [todos, section, priorityFilter, search]);

  const totalCount = todos.length;
  const completedCount = todos.filter((t) => t.is_completed).length;

  const weekdayName = new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(new Date());
  const fullDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const handleToggle = async (todo: Todo) => {
    const nextCompleted = !todo.is_completed;
    setTodos((prev) =>
      prev.map((item) =>
        item.id === todo.id ? { ...item, is_completed: nextCompleted } : item
      )
    );
    try {
      const updated = await todosApi.update(accessToken, todo.id, {
        is_completed: nextCompleted,
      });
      setTodos((prev) => prev.map((item) => (item.id === todo.id ? updated : item)));
    } catch (err) {
      setTodos((prev) => prev.map((item) => (item.id === todo.id ? todo : item)));
      setErrorMsg(err instanceof Error ? err.message : "Could not update task");
    }
  };

  const handleDelete = async (todo: Todo) => {
    const snapshot = todos;
    setTodos((prev) => prev.filter((item) => item.id !== todo.id));
    try {
      await todosApi.remove(accessToken, todo.id);
    } catch (err) {
      setTodos(snapshot);
      setErrorMsg(err instanceof Error ? err.message : "Could not delete task");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setErrorMsg(null);

    const payload: TodoPayload = {
      title: title.trim(),
      notes: notes.trim() ? notes.trim() : null,
      priority,
      due_date: dueDate ? new Date(`${dueDate}T12:00:00Z`).toISOString() : null,
    };

    try {
      if (editingTodo) {
        const updated = await todosApi.update(accessToken, editingTodo.id, payload);
        setTodos((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      } else {
        const created = await todosApi.create(accessToken, payload);
        setTodos((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save task");
    } finally {
      setSaving(false);
    }
  };

  const meta = SECTION_META[section];

  return (
    <div>
      <div className="edition-topbar">
        <span>{weekdayName} Edition</span>
        <span>{fullDate}</span>
      </div>

      <h1 className="pf edition-h1">{meta.heading}</h1>
      <div className="edition-sub">
        {section === "archive"
          ? `${completedCount} task${completedCount === 1 ? "" : "s"} filed in the archive.`
          : section === "upcoming"
          ? `${filteredTodos.length} scheduled dispatch${filteredTodos.length === 1 ? "" : "es"} ahead.`
          : `${totalCount} task${totalCount === 1 ? "" : "s"} on the press, ${completedCount} already filed.`}
      </div>

      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          marginTop: 18,
          marginBottom: 8,
          alignItems: "center",
        }}
      >
        <input
          type="search"
          className="ledger-input"
          style={{ flex: "1 1 200px", maxWidth: 320, padding: "8px 12px", fontSize: 14 }}
          placeholder="Search notices..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter by priority"
          className="ledger-select"
          style={{ width: "auto", minWidth: 140, padding: "8px 10px", fontSize: 14 }}
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as Priority | "all")}
        >
          <option value="all">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            marginTop: 12,
            padding: "10px 12px",
            border: "1px solid var(--accent-color)",
            color: "var(--accent-color)",
            fontSize: 14,
          }}
        >
          {errorMsg}
        </div>
      )}

      <div style={{ marginTop: 8 }}>
        {filteredTodos.length === 0 ? (
          <div
            style={{
              padding: "28px 0",
              borderBottom: "1px dotted var(--dotted-color)",
              fontStyle: "italic",
              color: "var(--ink-muted)",
            }}
          >
            Nothing on the press for this section yet.
          </div>
        ) : (
          filteredTodos.map((todo) => (
            <div key={todo.id} className="ledger-row" style={{ alignItems: "flex-start" }}>
              <button
                type="button"
                aria-label={`Mark ${todo.title} as ${todo.is_completed ? "incomplete" : "complete"}`}
                className={`ledger-checkbox ${todo.is_completed ? "checked" : ""}`}
                style={{ marginTop: 2 }}
                onClick={() => handleToggle(todo)}
              >
                {todo.is_completed && <Check size={14} strokeWidth={3} />}
              </button>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    textDecoration: todo.is_completed ? "line-through" : "none",
                    opacity: todo.is_completed ? 0.72 : 1,
                    fontWeight: todo.priority === "high" && !todo.is_completed ? 700 : 400,
                    wordBreak: "break-word",
                  }}
                >
                  {todo.title}
                </div>
                {todo.notes && (
                  <div
                    style={{
                      fontSize: 14,
                      color: "var(--ink-muted)",
                      marginTop: 4,
                      lineHeight: 1.45,
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {todo.notes}
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                  <span className={`tag-pill ${todo.priority === "high" ? "high" : ""}`}>
                    {todo.priority}
                  </span>
                  {todo.due_date && (
                    <span className="tag-pill">
                      Due {new Date(todo.due_date).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn-ledger btn-outline btn-sm"
                  aria-label={`Edit ${todo.title}`}
                  onClick={() => openEditModal(todo)}
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  className="btn-ledger btn-outline btn-sm"
                  aria-label={`Delete ${todo.title}`}
                  onClick={() => handleDelete(todo)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div style={{ marginTop: 22 }}>
        <button type="button" className="btn-ledger" onClick={openCreateModal}>
          <Plus size={16} /> New Notice
        </button>
      </div>

      {modalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="todo-modal-title"
          onClick={() => setModalOpen(false)}
        >
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottom: "2px solid var(--border-color)",
                paddingBottom: 10,
                marginBottom: 18,
              }}
            >
              <h3 id="todo-modal-title" className="pf" style={{ margin: 0, fontSize: 26 }}>
                {editingTodo ? "Edit Notice" : "New Notice"}
              </h3>
              <button
                type="button"
                className="btn-ledger btn-outline btn-sm"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <label
                  htmlFor="todo-title"
                  style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
                >
                  Headline / Task
                </label>
                <input
                  id="todo-title"
                  type="text"
                  required
                  className="ledger-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Call the printer about invoices"
                />
              </div>

              <div>
                <label
                  htmlFor="todo-notes"
                  style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
                >
                  Margin Notes
                </label>
                <textarea
                  id="todo-notes"
                  rows={3}
                  className="ledger-textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional details for this task..."
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label
                    htmlFor="todo-priority"
                    style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
                  >
                    Priority
                  </label>
                  <select
                    id="todo-priority"
                    className="ledger-select"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="todo-due"
                    style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
                  >
                    Due Date
                  </label>
                  <input
                    id="todo-due"
                    type="date"
                    className="ledger-input"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn-ledger btn-outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-ledger btn-accent" disabled={saving}>
                  {saving ? "Printing..." : editingTodo ? "Save Changes" : "Publish Notice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
