/* ==========================================================
   STUDY PLANNER - Phase 1
   Task tracker + Today screen + Calendar. Data is saved on
   your phone (localStorage), so it works offline.
   Sections:  1 Settings | 2 Helpers | 3 Data | 4 Screens
              5 Bottom sheets | 6 Clicks & typing | 7 Start
   ========================================================== */
(() => {
  'use strict';

  /* ---------- 1. SETTINGS you can safely change ---------- */
  const CONFIG = {
    quarter: 3,            // the quarter you are in right now
    soonHours: 72,         // "Due soon" strip shows tasks due within this many hours
    urgentHours: 24,       // cards turn red when due within this many hours
    defaultDueHour: 17,    // new tasks default to 5 PM (24-hour clock)
    skeletonMs: 350,       // how long the grey loading boxes show at start
    leaveMs: 250,          // card slide-out time (match --t-std in tokens.css)
  };

  const TYPES = ['Homework', 'Assignment', 'Project', 'Performance Task', 'Written Work', 'Group Activity', 'Exam/Quiz', 'Other'];
  const STATUSES = ['Not started', 'In progress', 'Done', 'Submitted'];
  const PRIORITIES = ['Low', 'Medium', 'High'];
  const SUBTASK_TYPES = ['Project', 'Group Activity', 'Performance Task']; // these get a checklist
  const GROUP_TYPES = ['Group Activity'];                                  // these also get group members
  const COLORS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];          // pastel colors from tokens.css

  // Starter subjects. Rename them any time in the Subjects tab.
  const DEFAULT_SUBJECTS = [
    { id: 'sub1', name: '21st Century Literature', color: 's1' },
    { id: 'sub2', name: 'Media & Info Literacy', color: 's2' },
    { id: 'sub3', name: 'Contemporary Arts', color: 's3' },
    { id: 'sub4', name: 'PE & Health', color: 's4' },
    { id: 'sub5', name: 'Culture, Society & Politics', color: 's5' },
    { id: 'sub6', name: 'Strand Subject 1', color: 's6' },
    { id: 'sub7', name: 'Strand Subject 2', color: 's7' },
  ];

  /* ---------- 2. HELPERS ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Dates are stored as text like "2026-12-12T17:00" (your local time)
  const toInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const dayKey = (d) => toInput(d).slice(0, 10);
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dueOf = (t) => new Date(t.due);
  const isDone = (t) => t.status === 'Done' || t.status === 'Submitted';
  const byDue = (a, b) => dueOf(a) - dueOf(b);
  const fmtTime = (d) => d.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
  const fmtDate = (d) => d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' });
  const HOUR = 36e5;

  function dueLabel(d) {
    const diff = Math.round((startOfDay(d) - startOfDay(new Date())) / 864e5);
    const day = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : fmtDate(d);
    return `${day}, ${fmtTime(d)}`;
  }

  const ICON = {
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  };

  /* ---------- 3. DATA (saved on your phone) ---------- */
  const store = {
    load(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
    save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* storage full or blocked */ } },
  };

  const state = {
    tasks: store.load('sp.tasks', []),
    subjects: store.load('sp.subjects', DEFAULT_SUBJECTS),
    tab: 'today',
    month: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    loading: true,
    enter: true, // play the "fade in" animation on the next draw
  };
  const persist = () => { store.save('sp.tasks', state.tasks); store.save('sp.subjects', state.subjects); };
  const subj = (id) => state.subjects.find((s) => s.id === id) || { id: '', name: 'No subject', color: 's0' };
  const findTask = (id) => state.tasks.find((t) => t.id === id);

  function toggleDone(id) {
    const t = findTask(id); if (!t) return;
    if (isDone(t)) { t.status = 'Not started'; delete t.completedAt; }
    else { t.status = 'Done'; t.completedAt = Date.now(); }
    persist();
  }

  function loadSample() {
    const n = new Date();
    const mk = (title, type, si, dayOff, hour, priority, extra = {}) => ({
      id: uid(), title, type, subject: state.subjects[si % state.subjects.length].id,
      due: toInput(new Date(n.getFullYear(), n.getMonth(), n.getDate() + dayOff, hour, 0)),
      status: 'Not started', priority, estMin: 45, notes: '', links: [], subtasks: [], members: [],
      createdAt: Date.now(), ...extra,
    });
    state.tasks.push(
      mk('Essay draft', 'Written Work', 0, -1, 17, 'High'),
      mk('Reading journal', 'Homework', 1, 0, 20, 'Medium'),
      mk('Group presentation', 'Group Activity', 2, 1, 15, 'High', {
        members: [{ name: 'Ana', role: 'Slides' }, { name: 'Ben', role: 'Script' }],
        subtasks: [{ text: 'Outline', done: true }, { text: 'Make slides', done: false }, { text: 'Practice', done: false }],
      }),
      mk('Research paper outline', 'Assignment', 4, 2, 12, 'Medium'),
      mk('Quiz: Philosophy', 'Exam/Quiz', 5, 4, 9, 'High'),
      mk('Performance task video', 'Performance Task', 3, 6, 23, 'Low'),
    );
    persist(); render(); toast('Sample tasks added');
  }

  /* ---------- 4. SCREENS ---------- */
  function card(t, i = 0) {
    const s = subj(t.subject), d = dueOf(t), now = new Date();
    const done = isDone(t);
    const over = !done && d < now;
    const urgent = !done && d - now < CONFIG.urgentHours * HOUR;
    const steps = t.subtasks && t.subtasks.length ? ` · ${t.subtasks.filter((x) => x.done).length}/${t.subtasks.length} steps` : '';
    return `<article class="card${urgent ? ' urgent' : ''}${done ? ' done' : ''}" style="--c:var(--${s.color});--i:${i}">
      <span class="stripe"></span>
      <button class="card-main" data-act="open" data-id="${t.id}">
        <span class="card-title">${esc(t.title)}</span>
        <span class="card-meta"><span class="chip">${esc(t.type)}</span><span class="subj">${esc(s.name)}</span></span>
        <span class="card-due${over ? ' over' : ''}">${over ? 'Overdue · ' : ''}${dueLabel(d)}${steps}</span>
      </button>
      <button class="check${done ? ' on' : ''}" data-act="check" data-id="${t.id}" aria-label="${done ? 'Mark not done' : 'Mark done'}">
        <span class="box">${ICON.check}</span></button>
    </article>`;
  }

  const skeleton = () => '<div class="skel tall" style="height:92px"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div>';

  let lastPct = 0; // remembers the ring's last fill so it animates smoothly
  const RING_C = 2 * Math.PI * 34;

  // Tasks that belong on "Today": due today, overdue and unfinished, or finished today
  const todayTasks = (now = new Date()) => {
    const sod = startOfDay(now), k = dayKey(now);
    return state.tasks.filter((t) => dayKey(dueOf(t)) === k || (!isDone(t) && dueOf(t) < sod) ||
      (isDone(t) && t.completedAt && dayKey(new Date(t.completedAt)) === k));
  };

  function viewToday() {
    const now = new Date(), h = now.getHours();
    // "Today" = due today, plus anything overdue that isn't finished
    const relevant = todayTasks(now);
    const open = relevant.filter((t) => !isDone(t)).sort(byDue);
    const done = relevant.filter(isDone).sort(byDue);
    const total = relevant.length, pct = total ? done.length / total : 0;
    const soon = state.tasks.filter((t) => !isDone(t) && dueOf(t) >= now && dueOf(t) - now <= CONFIG.soonHours * HOUR).sort(byDue).slice(0, 8);
    const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const long = now.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' });

    let html = `<section class="hero">
      <div><p class="eyebrow">${long} · Quarter ${CONFIG.quarter}</p><h1>${greet}!</h1>
        <p class="sub">${open.length ? `${open.length} task${open.length > 1 ? 's' : ''} to go today` : total ? 'All done for today 🎉' : 'Nothing due today'}</p></div>
      <div class="ring-wrap"><svg class="ring" viewBox="0 0 80 80"><circle class="ring-bg" cx="40" cy="40" r="34"/>
        <circle class="ring-fg" id="ringFg" cx="40" cy="40" r="34" transform="rotate(-90 40 40)"
          style="stroke-dasharray:${RING_C};stroke-dashoffset:${RING_C * (1 - lastPct)}"/></svg>
        <span class="ring-txt">${done.length}/${total}</span></div></section>`;

    if (!state.tasks.length) {
      return html + `<div class="empty"><div class="big">📚</div><h2>No tasks yet</h2>
        <p class="muted">Tap the + button to add your first task.</p>
        <button class="link" data-act="sample">Or try some sample tasks</button></div>`;
    }

    if (soon.length) {
      html += `<div class="section-title"><h2>Due soon</h2></div><div class="strip">${soon.map((t) => {
        const s = subj(t.subject);
        return `<button class="soon" style="--c:var(--${s.color})" data-act="open" data-id="${t.id}"><b>${esc(t.title)}</b><span>${dueLabel(dueOf(t))}</span></button>`;
      }).join('')}</div>`;
    }

    html += `<div class="section-title"><h2>Today</h2><span>${open.length} left</span></div>`;
    html += open.length ? open.map((t, i) => card(t, i)).join('') : '<p class="muted" style="padding:8px 4px">Nothing left for today. Nice work!</p>';
    if (done.length) html += `<div class="section-title"><h2>Completed</h2><span>${done.length}</span></div>${done.map((t) => card(t)).join('')}`;
    return html;
  }

  function viewCalendar() {
    const m = state.month, y = m.getFullYear(), mo = m.getMonth();
    const firstDow = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate();
    const todayKey = dayKey(new Date());
    const byDay = {};
    state.tasks.forEach((t) => { const k = dayKey(dueOf(t)); (byDay[k] = byDay[k] || []).push(t); });

    let cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span class="wd">${d}</span>`).join('');
    for (let i = 0; i < firstDow; i++) cells += '<span></span>';
    let monthCount = 0, monthOpen = 0;
    for (let d = 1; d <= days; d++) {
      const key = `${y}-${pad(mo + 1)}-${pad(d)}`, list = byDay[key] || [];
      monthCount += list.length; monthOpen += list.filter((t) => !isDone(t)).length;
      const colors = [...new Set(list.map((t) => subj(t.subject).color))].slice(0, 3);
      cells += `<button class="day${key === todayKey ? ' today' : ''}" data-act="day" data-key="${key}" aria-label="${d}, ${list.length} tasks">
        <span class="num">${d}</span><span class="dots">${colors.map((c) => `<i style="background:var(--${c})"></i>`).join('')}</span></button>`;
    }
    const label = m.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
    return `<div class="cal-head"><h1>${label}</h1><div class="cal-nav">
      <button class="round" data-act="prev" aria-label="Previous month">${ICON.left}</button>
      <button class="round" data-act="next" aria-label="Next month">${ICON.right}</button></div></div>
      <div class="cal-grid">${cells}</div>
      <p class="muted" style="margin-top:16px;text-align:center">${monthCount} task${monthCount === 1 ? '' : 's'} this month · ${monthOpen} still open<br>Tap a day to see its tasks.</p>`;
  }

  function viewSubjects() {
    const rows = state.subjects.map((s) => {
      const open = state.tasks.filter((t) => t.subject === s.id && !isDone(t)).length;
      return `<button class="subj-row" style="--c:var(--${s.color})" data-act="subject" data-id="${s.id}">
        <span class="swatch"></span><span><b>${esc(s.name)}</b><small>${open} open task${open === 1 ? '' : 's'}</small></span></button>`;
    }).join('');
    return `<p class="eyebrow">Quarter ${CONFIG.quarter}</p><h1 style="margin-bottom:20px">Subjects</h1>${rows}
      <p class="muted" style="margin-top:12px">Tap a subject to rename it or change its color.</p>`;
  }

  function viewAI() {
    return `<p class="eyebrow">Coming in Phase 3</p><h1 style="margin-bottom:20px">AI Chat</h1>
      <div class="bubble">Hi! Soon I'll be able to read your tasks, plan your week and add tasks for you. 🤖</div>
      <div class="chips-row"><span>What's due this week?</span><span>Plan my night</span></div>`;
  }

  function render() {
    const v = $('#view');
    v.className = 'view' + (state.enter ? ' enter' : '');
    if (state.enter) v.scrollTop = 0;
    state.enter = false;
    v.innerHTML = state.loading ? skeleton()
      : { today: viewToday, calendar: viewCalendar, subjects: viewSubjects, ai: viewAI }[state.tab]();
    document.querySelectorAll('.tab').forEach((b) => (b.dataset.tab === state.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    $('#aiFab').classList.toggle('hide', state.tab === 'ai');
    const fg = $('#ringFg');
    if (fg) { // animate the ring from its old fill to the new one
      const rel = todayTasks();
      const pct = rel.length ? rel.filter(isDone).length / rel.length : 0;
      void fg.getBoundingClientRect();
      fg.style.strokeDashoffset = RING_C * (1 - pct);
      lastPct = pct;
    }
  }

  function setTab(t) { if (state.tab === t) return; state.tab = t; state.enter = true; render(); }

  /* ---------- 5. BOTTOM SHEETS ---------- */
  let sheet = null;      // { el, body, refresh }
  let form = null;       // the task being edited
  let subjDraft = null;  // the subject being edited

  function openSheet(title, bodyFn) {
    if (sheet) { sheet.el.remove(); sheet = null; history.replaceState({ sheet: 1 }, ''); }
    else history.pushState({ sheet: 1 }, '');
    const el = document.createElement('div');
    el.className = 'backdrop'; el.dataset.act = 'backdrop';
    el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>
      <div class="sheet-head"><h2>${esc(title)}</h2><button class="x" data-act="close" aria-label="Close">×</button></div>
      <div class="sheet-body"></div></div>`;
    document.body.appendChild(el);
    const body = $('.sheet-body', el);
    sheet = { el, body, refresh: () => { body.innerHTML = bodyFn(); } };
    sheet.refresh();
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));
  }

  function removeSheet() {
    if (!sheet) return;
    const el = sheet.el; sheet = null; form = null; subjDraft = null;
    el.classList.remove('open');
    setTimeout(() => el.remove(), 300);
  }
  function closeSheet() {
    if (!sheet) return;
    if (history.state && history.state.sheet) history.back(); else removeSheet();
  }
  window.addEventListener('popstate', removeSheet); // phone's Back button closes the sheet

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 1800);
  }

  // ---- Day sheet (calendar) ----
  const dayBody = (key) => {
    const list = state.tasks.filter((t) => dayKey(dueOf(t)) === key).sort(byDue);
    return (list.length ? list.map((t) => card(t)).join('') : '<p class="muted" style="margin-bottom:12px">Nothing due this day. 🎈</p>') +
      `<button class="btn soft wide" data-act="addday" data-key="${key}">+ Add task for this day</button>`;
  };
  function openDaySheet(key) {
    const [y, m, d] = key.split('-').map(Number);
    openSheet(fmtDate(new Date(y, m - 1, d)), () => dayBody(key));
  }

  // ---- Subject sheet ----
  function openSubjectSheet(id) {
    subjDraft = clone(subj(id));
    openSheet('Edit subject', () => {
      const list = state.tasks.filter((t) => t.subject === id && !isDone(t)).sort(byDue);
      return `<div class="field"><label>Name</label><input class="inp" data-f="sname" value="${esc(subjDraft.name)}"></div>
        <div class="field"><label>Color</label><div class="opts">${COLORS.map((c) =>
          `<button class="opt${subjDraft.color === c ? ' on' : ''}" style="--c:var(--${c})" data-act="color" data-v="${c}" aria-label="Color"><i class="dot"></i></button>`).join('')}</div></div>
        <button class="btn primary wide" data-act="savesubj" data-id="${id}">Save</button>
        <div class="section-title"><h2>Open tasks</h2></div>
        ${list.length ? list.map((t) => card(t)).join('') : '<p class="muted">No open tasks for this subject.</p>'}`;
    });
  }

  // ---- Task form (add / edit) ----
  function newDraft(presetKey) {
    const tm = new Date(); tm.setDate(tm.getDate() + 1);
    const due = presetKey ? `${presetKey}T${pad(CONFIG.defaultDueHour)}:00`
      : `${dayKey(tm)}T${pad(CONFIG.defaultDueHour)}:00`;
    return { title: '', subject: state.subjects[0].id, type: 'Homework', due, status: 'Not started', priority: 'Medium',
      estMin: '', notes: '', linksText: '', subtasks: [], members: [] };
  }

  function openTaskSheet(id, presetKey) {
    const existing = id ? findTask(id) : null;
    if (existing) { form = { draft: clone(existing), existing }; form.draft.linksText = (existing.links || []).join('\n'); form.draft.subtasks = form.draft.subtasks || []; form.draft.members = form.draft.members || []; }
    else form = { draft: newDraft(presetKey), existing: null };
    openSheet(existing ? 'Edit task' : 'New task', formHtml);
  }

  const optBtns = (field, list, cur) => list.map((v) =>
    `<button type="button" class="opt${v === cur ? ' on' : ''}" data-act="chip" data-field="${field}" data-v="${esc(v)}">${esc(v)}</button>`).join('');

  function formHtml() {
    const d = form.draft;
    const subs = state.subjects.map((s) => `<button type="button" class="opt${s.id === d.subject ? ' on' : ''}" style="--c:var(--${s.color})"
      data-act="chip" data-field="subject" data-v="${s.id}"><i class="dot"></i>${esc(s.name)}</button>`).join('');
    let html = `<div class="field"><label>Title</label><input id="fTitle" class="inp" data-f="title" placeholder="e.g. Science project" value="${esc(d.title)}"></div>
      <div class="field"><label>Type</label><div class="opts">${optBtns('type', TYPES, d.type)}</div></div>
      <div class="field"><label>Subject</label><div class="opts">${subs}</div></div>
      <div class="field"><label>Due date &amp; time</label><input class="inp" type="datetime-local" data-f="due" value="${esc(d.due)}"></div>
      <div class="field"><label>Status</label><div class="opts">${optBtns('status', STATUSES, d.status)}</div></div>
      <div class="field"><label>Priority</label><div class="opts">${optBtns('priority', PRIORITIES, d.priority)}</div></div>
      <div class="field"><label>Estimated time (minutes)</label><input class="inp" type="number" inputmode="numeric" min="0" step="5" data-f="estMin" value="${esc(d.estMin)}" placeholder="e.g. 60"></div>`;

    if (SUBTASK_TYPES.includes(d.type)) {
      html += `<div class="field"><label>Checklist / steps</label>${d.subtasks.map((s, i) => `<div class="row">
        <button type="button" class="mini${s.done ? ' on' : ''}" data-act="togsub" data-i="${i}" aria-label="Toggle step"><span>${ICON.check}</span></button>
        <input class="inp" data-f="subtext" data-i="${i}" value="${esc(s.text)}" placeholder="Step">
        <button type="button" class="x" data-act="rmsub" data-i="${i}" aria-label="Remove step">×</button></div>`).join('')}
        <div class="row"><input id="newSub" class="inp" placeholder="Add a step…"><button type="button" class="btn soft" data-act="addsub">Add</button></div></div>`;
    }
    if (GROUP_TYPES.includes(d.type)) {
      html += `<div class="field"><label>Group members &amp; who does what</label>${d.members.map((m, i) => `<div class="row">
        <input class="inp" data-f="mem" data-k="name" data-i="${i}" value="${esc(m.name)}" placeholder="Name" style="flex:1">
        <input class="inp" data-f="mem" data-k="role" data-i="${i}" value="${esc(m.role)}" placeholder="Doing what?" style="flex:1.3">
        <button type="button" class="x" data-act="rmmem" data-i="${i}" aria-label="Remove member">×</button></div>`).join('')}
        <button type="button" class="btn soft wide" data-act="addmem">+ Add member</button></div>`;
    }
    html += `<div class="field"><label>Links (one per line)</label><textarea class="inp" data-f="linksText" placeholder="https://…">${esc(d.linksText)}</textarea></div>
      <div class="field"><label>Notes</label><textarea class="inp" data-f="notes" placeholder="Anything to remember">${esc(d.notes)}</textarea></div>
      <div class="sheet-foot">${form.existing ? '<button class="btn danger" data-act="delete">Delete</button>' : ''}<button class="btn primary" data-act="save">Save</button></div>`;
    return html;
  }

  function saveForm() {
    const d = form.draft;
    const titleEl = $('#fTitle');
    if (!d.title.trim()) { titleEl.classList.remove('err'); void titleEl.offsetWidth; titleEl.classList.add('err'); titleEl.focus(); return; }
    if (!d.due) { toast('Please pick a due date'); return; }
    const out = { ...d, title: d.title.trim(), estMin: Number(d.estMin) || 0,
      links: d.linksText.split('\n').map((s) => s.trim()).filter(Boolean),
      subtasks: d.subtasks.filter((s) => s.text.trim()), members: d.members.filter((m) => m.name.trim()) };
    delete out.linksText;
    if (isDone(out)) out.completedAt = (form.existing && form.existing.completedAt) || Date.now(); else delete out.completedAt;
    if (form.existing) Object.assign(form.existing, out);
    else state.tasks.push({ ...out, id: uid(), createdAt: Date.now() });
    persist(); closeSheet(); render(); toast('Saved ✓');
  }

  /* ---------- 6. CLICKS & TYPING ---------- */
  function onCheck(btn, id) {
    const t = findTask(id); if (!t) return;
    const cardEl = btn.closest('.card');
    if (!isDone(t) && !sheet) {
      // Play: tick animation -> slide card out -> update list and ring
      btn.classList.add('on');
      setTimeout(() => cardEl.classList.add('leaving'), 180);
      setTimeout(() => { toggleDone(id); render(); }, 180 + CONFIG.leaveMs);
    } else {
      toggleDone(id); render(); if (sheet) sheet.refresh();
    }
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const a = el.dataset.act, id = el.dataset.id, d = form && form.draft;
    if (a === 'backdrop' && e.target !== el) return;
    switch (a) {
      case 'tab': setTab(el.dataset.tab); break;
      case 'ai': setTab('ai'); break;
      case 'add': openTaskSheet(null, state.tab === 'calendar' ? null : null); break;
      case 'addday': openTaskSheet(null, el.dataset.key); break;
      case 'open': openTaskSheet(id); break;
      case 'check': onCheck(el, id); break;
      case 'prev': state.month = new Date(state.month.getFullYear(), state.month.getMonth() - 1, 1); render(); break;
      case 'next': state.month = new Date(state.month.getFullYear(), state.month.getMonth() + 1, 1); render(); break;
      case 'day': openDaySheet(el.dataset.key); break;
      case 'subject': openSubjectSheet(id); break;
      case 'sample': loadSample(); break;
      case 'close': case 'backdrop': closeSheet(); break;
      // --- task form ---
      case 'chip': if (d) { d[el.dataset.field] = el.dataset.v; sheet.refresh(); } break;
      case 'togsub': if (d) { const s = d.subtasks[+el.dataset.i]; s.done = !s.done; sheet.refresh(); } break;
      case 'rmsub': if (d) { d.subtasks.splice(+el.dataset.i, 1); sheet.refresh(); } break;
      case 'addsub': if (d) addSubtask(); break;
      case 'addmem': if (d) { d.members.push({ name: '', role: '' }); sheet.refresh(); } break;
      case 'rmmem': if (d) { d.members.splice(+el.dataset.i, 1); sheet.refresh(); } break;
      case 'save': if (d) saveForm(); break;
      case 'delete':
        if (form && form.existing && confirm('Delete this task? This cannot be undone.')) {
          state.tasks = state.tasks.filter((t) => t.id !== form.existing.id); persist(); closeSheet(); render(); toast('Task deleted');
        } break;
      // --- subject sheet ---
      case 'color': if (subjDraft) { subjDraft.color = el.dataset.v; sheet.refresh(); } break;
      case 'savesubj': if (subjDraft) {
        const s = subj(id); s.name = subjDraft.name.trim() || s.name; s.color = subjDraft.color;
        persist(); closeSheet(); render(); toast('Subject saved ✓');
      } break;
    }
  });

  function addSubtask() {
    const inp = $('#newSub'); const text = inp ? inp.value.trim() : '';
    if (!text) { if (inp) inp.focus(); return; }
    form.draft.subtasks.push({ text, done: false }); sheet.refresh(); const n = $('#newSub'); if (n) n.focus();
  }

  // Typing in form boxes updates the draft right away
  document.addEventListener('input', (e) => {
    const t = e.target, f = t.dataset && t.dataset.f; if (!f) return;
    if (f === 'sname' && subjDraft) subjDraft.name = t.value;
    else if (form) {
      if (f === 'subtext') form.draft.subtasks[+t.dataset.i].text = t.value;
      else if (f === 'mem') form.draft.members[+t.dataset.i][t.dataset.k] = t.value;
      else form.draft[f] = t.value;
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'newSub') { e.preventDefault(); addSubtask(); } });

  /* ---------- 7. START ---------- */
  render(); // shows the grey loading boxes first
  setTimeout(() => { state.loading = false; state.enter = true; render(); }, CONFIG.skeletonMs);

  // Keep "overdue / due within 24h" colors fresh
  const refreshIfIdle = () => { if (!sheet && !state.loading) render(); };
  setInterval(refreshIfIdle, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshIfIdle(); });

  // Offline support: remember the app files on the phone
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
