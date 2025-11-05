// CONFIG
// Set API_BASE to your deployed backend (Render/GitHub Pages proxy). 
// If left empty or the backend is unreachable, the app uses localStorage as fallback.
const API_BASE = ""; // e.g. "https://your-render-url.onrender.com/api/events"

// Helpers
const $ = sel => document.querySelector(sel);
const today = new Date();
let currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let eventsCache = []; // loaded events

// DOM refs
const monthLabel = $("#monthLabel");
const prevBtn = $("#prevMonth");
const nextBtn = $("#nextMonth");
const calendarEl = $("#calendar");
const todayList = $("#todayList");
const modal = $("#eventsModal");
const modalDateLabel = $("#modalDateLabel");
const modalEvents = $("#modalEvents");
const closeModalBtn = $("#closeModal");
const addForm = $("#addEventForm");
const addMsg = $("#addMsg");

// Initialize
prevBtn.onclick = ()=> { currentMonth.setMonth(currentMonth.getMonth()-1); renderCalendar(); };
nextBtn.onclick = ()=> { currentMonth.setMonth(currentMonth.getMonth()+1); renderCalendar(); };
closeModalBtn.onclick = ()=> modal.classList.add("hidden");
window.onclick = (e)=> { if(e.target === modal) modal.classList.add("hidden"); };

addForm.addEventListener("submit", async (ev)=>{
  ev.preventDefault();
  const e = {
    name: $("#ev-name").value.trim(),
    date: $("#ev-date").value,
    time: $("#ev-time").value,
    organizer: $("#ev-organizer").value.trim(),
    description: $("#ev-desc").value.trim()
  };
  if(!e.name || !e.date){ addMsg.textContent = "Name and date required"; return; }
  try {
    if(API_BASE) {
      const res = await fetch(API_BASE, {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify(e)
      });
      if(!res.ok) throw new Error("Server returned " + res.status);
      addMsg.textContent = "Event added (server)";
    } else {
      // fallback to localStorage
      const arr = JSON.parse(localStorage.getItem("events")||"[]");
      e.id = Date.now();
      arr.push(e);
      localStorage.setItem("events", JSON.stringify(arr));
      addMsg.textContent = "Event saved locally (no backend configured)";
    }
    addForm.reset();
    await loadEvents(); // refresh
  } catch(err) {
    console.error(err);
    addMsg.textContent = "Error adding event: " + err.message;
  }
});

// Loading events from API or localStorage
async function loadEvents(){
  try {
    if(API_BASE) {
      const resp = await fetch(API_BASE);
      if(!resp.ok) throw new Error("HTTP " + resp.status);
      eventsCache = await resp.json();
    } else {
      eventsCache = JSON.parse(localStorage.getItem("events")||"[]");
    }
  } catch (err) {
    console.warn("Unable to load from API, using localStorage. ", err);
    eventsCache = JSON.parse(localStorage.getItem("events")||"[]");
  }
  renderCalendar();
  renderTodayEvents();
}

// Render calendar grid for currentMonth
function renderCalendar(){
  calendarEl.innerHTML = "";
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  monthLabel.textContent = currentMonth.toLocaleString(undefined, { month: 'long', year: 'numeric' });

  // weekday header
  const headers = document.createElement("div");
  headers.className = "weekdays";
  ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].forEach(d=>{
    const w = document.createElement("div"); w.className="weekday"; w.textContent = d; headers.appendChild(w);
  });
  calendarEl.appendChild(headers);

  // days
  const grid = document.createElement("div");
  grid.className = "days";

  const firstDay = new Date(year, month, 1);
  const start = firstDay.getDay(); // 0..6
  const daysInMonth = new Date(year, month+1, 0).getDate();

  // empty cells
  for(let i=0;i<start;i++){
    const blank = document.createElement("div"); blank.className="dayCell empty"; grid.appendChild(blank);
  }

  for(let d=1; d<=daysInMonth; d++){
    const dateStr = formatDateISO(year, month+1, d);
    const cell = document.createElement("div");
    cell.className = "dayCell";
    const num = document.createElement("div"); num.className="dayNumber"; num.textContent = d;
    cell.appendChild(num);

    const evs = eventsCache.filter(ev => ev.date === dateStr);
    if(evs.length) cell.classList.add("hasEvent");
    const isToday = (new Date().toISOString().slice(0,10) === dateStr);
    if(isToday) cell.classList.add("today");

    // summary text (first event name)
    if(evs.length){
      const summary = document.createElement("div");
      summary.style.marginTop = "28px";
      summary.style.fontSize = "13px";
      summary.style.color = "#0b5ea8";
      summary.textContent = evs[0].name;
      cell.appendChild(summary);
    }

    cell.onclick = ()=> openDateModal(dateStr);
    grid.appendChild(cell);
  }

  calendarEl.appendChild(grid);
}

// show modal with events for date
function openDateModal(dateStr){
  modalDateLabel.textContent = `Events on ${dateStr}`;
  modalEvents.innerHTML = "";
  const evs = eventsCache.filter(ev => ev.date === dateStr);
  if(!evs.length){
    modalEvents.innerHTML = `<p class="muted">No events on this date.</p>`;
  } else {
    evs.forEach(ev=>{
      const div = document.createElement("div"); div.className="eventCard";
      div.innerHTML = `<strong>${escapeHTML(ev.name)}</strong> <small class="muted">(${ev.time||'--'})</small>
        <p style="margin:6px 0">${escapeHTML(ev.description)}</p>
        <div class="muted">Organizer: ${escapeHTML(ev.organizer||'--')}</div>`;
      modalEvents.appendChild(div);
    });
  }
  modal.classList.remove("hidden");
}

// show today's events in side panel
function renderTodayEvents(){
  const todayISO = new Date().toISOString().slice(0,10);
  const list = eventsCache.filter(ev => ev.date === todayISO);
  todayList.innerHTML = "";
  if(!list.length){
    todayList.innerHTML = `<li class="muted">No events today</li>`;
  } else {
    list.forEach(ev=>{
      const li = document.createElement("li");
      li.innerHTML = `<strong>${escapeHTML(ev.name)}</strong> <div class="muted">${ev.time||''} • ${escapeHTML(ev.organizer||'')}</div>`;
      todayList.appendChild(li);
    });
  }
}

// utilities
function formatDateISO(y,m,d){
  const mm = String(m).padStart(2,"0");
  const dd = String(d).padStart(2,"0");
  return `${y}-${mm}-${dd}`;
}
function escapeHTML(s){ return (s||"").replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

// Start
(async function(){
  await loadEvents();
})();
