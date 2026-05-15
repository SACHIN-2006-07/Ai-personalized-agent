// notes.js — Smart Notes for ARIA with AI summarize

const Notes = (() => {
  let notes = [];
  let activeId = null;

  const notesList   = document.getElementById('notesList');
  const noteEditor  = document.getElementById('noteEditor');
  const noteTitleEl = document.getElementById('noteTitle');
  const noteContentEl = document.getElementById('noteContent');
  const noteWordCount = document.getElementById('noteWordCount');
  const addNoteBtn  = document.getElementById('addNoteBtn');
  const saveNoteBtn = document.getElementById('saveNoteBtn');
  const deleteNoteBtn = document.getElementById('deleteNoteBtn');
  const aiSummarize = document.getElementById('aiSummarizeBtn');

  const genId = () => `n_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
  const escHtml = (t) => String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

  // ── Load / Save ──────────────────────────────────────────────
  const load = () => { notes = Storage.get('notes', []); };
  const save = () => Storage.set('notes', notes);

  // ── Word count ────────────────────────────────────────────────
  const updateWordCount = () => {
    const words = noteContentEl.value.trim().split(/\s+/).filter(Boolean).length;
    if (noteWordCount) noteWordCount.textContent = `${words} word${words !== 1 ? 's' : ''}`;
  };

  // ── Render list ───────────────────────────────────────────────
  const renderList = () => {
    if (!notes.length) {
      notesList.innerHTML = '<div class="empty-state">No notes yet. Create one!</div>';
      return;
    }

    const sorted = [...notes].sort((a, b) => b.updatedAt - a.updatedAt);

    notesList.innerHTML = sorted.map(n => `
      <div class="note-item ${n.id === activeId ? 'active' : ''}" data-id="${n.id}">
        <div class="note-item-title">${escHtml(n.title || 'Untitled')}</div>
        <div class="note-item-preview">${escHtml((n.content || '').slice(0, 80))}${n.content?.length > 80 ? '…' : ''}</div>
        <div class="note-item-date">${formatDate(n.updatedAt)}</div>
      </div>`).join('');

    notesList.querySelectorAll('.note-item').forEach(el => {
      el.addEventListener('click', () => openNote(el.dataset.id));
    });
  };

  const formatDate = (ts) => {
    const d = new Date(ts);
    const now = new Date();
    const diffDays = Math.floor((now - d) / 86400000);
    if (diffDays === 0) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7)  return d.toLocaleDateString(undefined, { weekday: 'short' });
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  // ── Open / Edit ───────────────────────────────────────────────
  const openNote = (id) => {
    activeId = id;
    const note = notes.find(n => n.id === id);
    if (!note) return;

    noteTitleEl.value   = note.title   || '';
    noteContentEl.value = note.content || '';
    noteEditor.style.display = 'flex';
    updateWordCount();
    renderList();
    noteTitleEl.focus();
  };

  const newNote = () => {
    const note = {
      id: genId(),
      title: '',
      content: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    notes.unshift(note);
    save();
    openNote(note.id);
    renderList();
  };

  const saveNote = () => {
    const note = notes.find(n => n.id === activeId);
    if (!note) return;
    note.title     = noteTitleEl.value.trim() || 'Untitled';
    note.content   = noteContentEl.value;
    note.updatedAt = Date.now();
    save(); renderList();
    // visual feedback
    saveNoteBtn.textContent = 'Saved ✓';
    setTimeout(() => saveNoteBtn.textContent = 'Save', 1500);
  };

  const deleteNote = () => {
    if (!activeId) return;
    if (!confirm('Delete this note?')) return;
    notes = notes.filter(n => n.id !== activeId);
    activeId = null;
    noteEditor.style.display = 'none';
    save(); renderList();
  };

  // ── AI Summarize ──────────────────────────────────────────────
  const summarize = async () => {
    const content = noteContentEl.value.trim();
    if (!content) return;

    aiSummarize.textContent = '✦ Summarizing…';
    aiSummarize.disabled = true;

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1000,
          messages: [{
            role: 'user',
            content: `Please summarize the following note in 3-5 concise bullet points, then provide one actionable takeaway. Keep it brief and sharp.\n\n---\n${content}`,
          }],
        }),
      });

      const data = await response.json();
      const summary = data.content?.map(b => b.text || '').join('') || '';

      // Append summary to note
      noteContentEl.value += `\n\n---\n✦ AI Summary:\n${summary}`;
      updateWordCount();
      saveNote();
    } catch (e) {
      alert('Failed to summarize: ' + e.message);
    } finally {
      aiSummarize.textContent = '✦ Summarize';
      aiSummarize.disabled = false;
    }
  };

  // ── Init ──────────────────────────────────────────────────────
  const init = () => {
    load(); renderList();

    addNoteBtn.addEventListener('click', newNote);
    saveNoteBtn.addEventListener('click', saveNote);
    deleteNoteBtn.addEventListener('click', deleteNote);
    aiSummarize.addEventListener('click', summarize);

    noteContentEl.addEventListener('input', updateWordCount);

    // Auto-save on title change
    noteTitleEl.addEventListener('blur', saveNote);

    // Keyboard shortcut: Ctrl+S
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        const notesPanel = document.getElementById('panel-notes');
        if (notesPanel?.classList.contains('active') && activeId) {
          e.preventDefault();
          saveNote();
        }
      }
    });
  };

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => Notes.init());