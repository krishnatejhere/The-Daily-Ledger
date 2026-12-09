import React, { useMemo, useState } from "react";
import { Archive, Pencil, Pin, Plus, Trash2, X } from "lucide-react";
import { notesApi } from "../../lib/api";
import type { Note, NotePayload } from "../../types/models";

interface NotesViewProps {
  accessToken: string;
  notes: Note[];
  setNotes: React.Dispatch<React.SetStateAction<Note[]>>;
}

export function NotesView({ accessToken, notes, setNotes }: NotesViewProps) {
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visibleNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (!showArchived && note.is_archived) return false;
        if (showArchived && !note.is_archived) return false;
        if (q) {
          const hay = `${note.title} ${note.content} ${note.tags.join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));
  }, [notes, showArchived, search]);

  const openCreate = () => {
    setEditingNote(null);
    setTitle("");
    setContent("");
    setTagsInput("");
    setIsPinned(false);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setTagsInput(note.tags.join(", "));
    setIsPinned(note.is_pinned);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setErrorMsg(null);

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const payload: NotePayload = {
      title: title.trim(),
      content,
      tags,
      is_pinned: isPinned,
    };

    try {
      if (editingNote) {
        const updated = await notesApi.update(accessToken, editingNote.id, payload);
        setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      } else {
        const created = await notesApi.create(accessToken, payload);
        setNotes((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save note");
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (note: Note) => {
    try {
      const updated = await notesApi.update(accessToken, note.id, { is_pinned: !note.is_pinned });
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update pin state");
    }
  };

  const toggleArchive = async (note: Note) => {
    try {
      const updated = await notesApi.update(accessToken, note.id, {
        is_archived: !note.is_archived,
      });
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update archive state");
    }
  };

  const handleDelete = async (note: Note) => {
    const snapshot = notes;
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    try {
      await notesApi.remove(accessToken, note.id);
    } catch (err) {
      setNotes(snapshot);
      setErrorMsg(err instanceof Error ? err.message : "Could not delete note");
    }
  };

  return (
    <div>
      <div className="edition-topbar">
        <span>Dispatches &amp; Margin Notes</span>
        <span>{notes.filter((n) => !n.is_archived).length} Active</span>
      </div>

      <h1 className="pf edition-h1">Press Dispatches</h1>
      <div className="edition-sub">
        Long-form notes, clippings, and editorial drafts synced across your devices.
      </div>

      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          marginTop: 18,
          marginBottom: 16,
          alignItems: "center",
        }}
      >
        <input
          type="search"
          className="ledger-input"
          style={{ flex: "1 1 200px", maxWidth: 320, padding: "8px 12px", fontSize: 14 }}
          placeholder="Search notes or tags..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className={`btn-ledger btn-sm ${showArchived ? "btn-accent" : "btn-outline"}`}
          onClick={() => setShowArchived((v) => !v)}
        >
          <Archive size={14} /> {showArchived ? "Showing Archived" : "View Archived"}
        </button>
        <button type="button" className="btn-ledger btn-sm" onClick={openCreate}>
          <Plus size={14} /> New Dispatch
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            marginBottom: 14,
            padding: "10px 12px",
            border: "1px solid var(--accent-color)",
            color: "var(--accent-color)",
            fontSize: 14,
          }}
        >
          {errorMsg}
        </div>
      )}

      {visibleNotes.length === 0 ? (
        <div
          style={{
            padding: "28px 0",
            borderBottom: "1px dotted var(--dotted-color)",
            fontStyle: "italic",
            color: "var(--ink-muted)",
          }}
        >
          {showArchived ? "No archived dispatches." : "No dispatches filed yet. Start a note above."}
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 16,
          }}
        >
          {visibleNotes.map((note) => (
            <article
              key={note.id}
              className="ledger-card"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 12,
                borderColor: note.is_pinned ? "var(--accent-color)" : "var(--border-color)",
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 8,
                    borderBottom: "1px solid var(--border-color)",
                    paddingBottom: 8,
                    marginBottom: 10,
                  }}
                >
                  <h2 className="pf" style={{ margin: 0, fontSize: 20, lineHeight: 1.2 }}>
                    {note.title}
                  </h2>
                  {note.is_pinned && <span className="tag-pill high">Pinned</span>}
                </div>

                <p
                  style={{
                    margin: 0,
                    fontSize: 15,
                    lineHeight: 1.55,
                    whiteSpace: "pre-wrap",
                    color: "var(--ink-color)",
                  }}
                >
                  {note.content || "(Empty dispatch)"}
                </p>

                {note.tags.length > 0 && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
                    {note.tags.map((tag) => (
                      <span key={tag} className="tag-pill">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: 10,
                  borderTop: "1px dotted var(--dotted-color)",
                }}
              >
                <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                  {new Date(note.updated_at).toLocaleDateString()}
                </span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className={`btn-ledger btn-sm ${note.is_pinned ? "btn-accent" : "btn-outline"}`}
                    aria-label={note.is_pinned ? "Unpin note" : "Pin note"}
                    onClick={() => togglePin(note)}
                  >
                    <Pin size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-ledger btn-outline btn-sm"
                    aria-label="Edit note"
                    onClick={() => openEdit(note)}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-ledger btn-outline btn-sm"
                    aria-label={note.is_archived ? "Unarchive note" : "Archive note"}
                    onClick={() => toggleArchive(note)}
                  >
                    <Archive size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-ledger btn-outline btn-sm"
                    aria-label="Delete note"
                    onClick={() => handleDelete(note)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="note-modal-title"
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
              <h3 id="note-modal-title" className="pf" style={{ margin: 0, fontSize: 26 }}>
                {editingNote ? "Edit Dispatch" : "New Dispatch"}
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
                  htmlFor="note-title"
                  style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
                >
                  Title
                </label>
                <input
                  id="note-title"
                  type="text"
                  required
                  className="ledger-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Editorial notes for Friday"
                />
              </div>

              <div>
                <label
                  htmlFor="note-content"
                  style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
                >
                  Body
                </label>
                <textarea
                  id="note-content"
                  rows={5}
                  className="ledger-textarea"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your notes here..."
                />
              </div>

              <div>
                <label
                  htmlFor="note-tags"
                  style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
                >
                  Tags (comma separated)
                </label>
                <input
                  id="note-tags"
                  type="text"
                  className="ledger-input"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="editorial, ideas, wire"
                />
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                />
                <span>Pin this dispatch to the top</span>
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn-ledger btn-outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-ledger btn-accent" disabled={saving}>
                  {saving ? "Saving..." : editingNote ? "Update Dispatch" : "Publish Dispatch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
