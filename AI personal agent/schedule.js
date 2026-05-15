// schedule.js — Schedule & Calendar for ARIA

const Schedule = (() => {
  let events = [];
  let selectedDate = new Date();
  let selectedColor = '#6EE7B7';

  const miniCal     = document.getElementById('miniCal');
  const eventsList  = document.getElementById('eventsList');
  const eventsLabel = document.getElementById('eventsDateLabel');
  const eventModal  = document.getElementById('eventModal');
  const addEventBtn = document.getElementById('addEventBtn');
  const saveEventBtn = document.getElementById('saveEvent');
  const cancelEvent = document.getElementById('cancelEvent');

  const DAYS_SHORT  = ['Su','Mo','Tu','We','Th','Fr','Sa'];
  const MONTHS_FULL = ['January','February','March','April','May','June',
                       'July','August','September','October','November','December'];

  const genId = () => `e_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
  const escHtml = (t) => String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

  const toKey = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

  // ── Load / Save ───────────────────────────────────────────────
  const load = () => { events = Storage.get('events', []); };
  const save = () => Storage.set('events', events);

  // ── Mini Calendar ─────────────────────────────────────────────
  const renderCal = () => {
    const y = selectedDate.getFullYear();
    const m = selectedDate.getMonth();
    const today = new Date();
    const todayKey = toKey(today);

    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    // Collect event dates for this month
    const eventDates = new Set(
      events
        .filter(e => e.date?.startsWith(`${y}-${String(m+1).padStart(2,'0')}`))
        .map(e => e.date)
    );

    let html = `
      <div class="cal-header">
        <button class="cal-nav" id="calPrev">‹</button>
        <span class="cal-month-title">${MONTHS_FULL[m]} ${y}</span>
        <button class="cal-nav" id="calNext">›</button>
      </div>
      <div class="cal-grid">
        ${DAYS_SHORT.map(d => `<div class="cal-day-header">${d}</div>`).join('')}
        ${Array(firstDay).fill('<div class="cal-cell empty"></div>').join('')}
        ${Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const key = `${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
          const isToday = key === todayKey;
          const isSelected = key === toKey(selectedDate);
          const hasEvent = eventDates.has(key);
          return `<div class="cal-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${hasEvent ? 'has-event' : ''}"
                    data-date="${key}">${day}</div>`;
        }).join('')}
      </div>`;

    miniCal.innerHTML = html;

    miniCal.querySelectorAll('.cal-cell[data-date]').forEach(cell => {
      cell.addEventListener('click', () => {
        selectedDate = new Date(cell.dataset.date + 'T00:00:00');
        renderCal();
        renderEvents();
      });
    });

    document.getElementById('calPrev')?.addEventListener('click', () => {
      selectedDate = new Date(y, m - 1, 1);
      renderCal(); renderEvents();
    });
    document.getElementById('calNext')?.addEventListener('click', () => {
      selectedDate = new Date(y, m + 1, 1);
      renderCal(); renderEvents();
    });
  };

  // ── Events list ───────────────────────────────────────────────
  const renderEvents = () => {
    const key = toKey(selectedDate);
    const dateLabel = selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    if (eventsLabel) eventsLabel.textContent = dateLabel;

    const dayEvents = events
      .filter(e => e.date === key)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    if (!dayEvents.length) {
      eventsList.innerHTML = '<div class="empty-state">No events for this day.</div>';
      return;
    }

    eventsList.innerHTML = dayEvents.map(e => `
      <div class="event-item" style="border-left: 3px solid ${e.color || '#6EE7B7'}">
        <div class="event-time">${e.time ? formatTime(e.time) : 'All Day'}</div>
        <div class="event-title">${escHtml(e.title)}</div>
        <button class="event-del" data-id="${e.id}" title="Delete">✕</button>
      </div>`).join('');

    eventsList.querySelectorAll('.event-del').forEach(btn => {
      btn.addEventListener('click', () => {
        events = events.filter(e => e.id !== btn.dataset.id);
        save(); renderCal(); renderEvents();
      });
    });
  };

  const formatTime = (t) => {
    const [h, m] = t.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    return `${h % 12 || 12}:${String(m).padStart(2,'0')} ${ampm}`;
  };

  // ── Modal ─────────────────────────────────────────────────────
  const openModal = () => {
    document.getElementById('eventTitle').value = '';
    document.getElementById('eventDate').value  = toKey(selectedDate);
    document.getElementById('eventTime').value  = '';
    selectedColor = '#6EE7B7';

    // Reset color picker
    document.querySelectorAll('#colorPicker .color-dot').forEach((dot, i) => {
      dot.classList.toggle('selected', i === 0);
    });

    eventModal.style.display = 'flex';
    setTimeout(() => document.getElementById('eventTitle').focus(), 50);
  };

  const closeModal = () => { eventModal.style.display = 'none'; };

  const saveEvent = () => {
    const title = document.getElementById('eventTitle').value.trim();
    if (!title) { document.getElementById('eventTitle').focus(); return; }

    events.push({
      id:    genId(),
      title,
      date:  document.getElementById('eventDate').value,
      time:  document.getElementById('eventTime').value,
      color: selectedColor,
      createdAt: Date.now(),
    });

    save(); closeModal(); renderCal(); renderEvents();
  };

  // ── Color picker ──────────────────────────────────────────────
  const initColorPicker = () => {
    document.querySelectorAll('#colorPicker .color-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        document.querySelectorAll('#colorPicker .color-dot').forEach(d => d.classList.remove('selected'));
        dot.classList.add('selected');
        selectedColor = dot.dataset.color;
      });
    });
  };

  // ── Init ──────────────────────────────────────────────────────
  const init = () => {
    load(); renderCal(); renderEvents(); initColorPicker();

    addEventBtn.addEventListener('click', openModal);
    saveEventBtn.addEventListener('click', saveEvent);
    cancelEvent.addEventListener('click', closeModal);
    eventModal.addEventListener('click', (e) => { if (e.target === eventModal) closeModal(); });

    document.getElementById('eventTitle').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveEvent();
    });
  };

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => Schedule.init());