// TaskMate v2 - frontend-only with Start/Deadline, Reminders & Browser Notifications
const LS_KEY = 'taskmate_tasks_v2';

function uid(){ return 't_' + Math.random().toString(36).slice(2,10); }
function nowISO(){ return new Date().toISOString(); }

function loadTasks(){ try{ const raw = localStorage.getItem(LS_KEY); return raw ? JSON.parse(raw) : []; }catch(e){ console.error('Error reading tasks', e); return []; } }
function saveTasks(tasks){ localStorage.setItem(LS_KEY, JSON.stringify(tasks)); render(); }

function parseInputDate(val){ // datetime-local -> ISO or null
  if(!val) return null;
  // create Date from local input (val is "YYYY-MM-DDTHH:MM")
  const d = new Date(val);
  if(isNaN(d)) return null;
  return d.toISOString();
}
function toLocalInput(iso){ if(!iso) return ''; const d = new Date(iso); // produce YYYY-MM-DDTHH:MM
  const pad = n=>String(n).padStart(2,'0');
  const y=d.getFullYear(), m=pad(d.getMonth()+1), day=pad(d.getDate()), hh=pad(d.getHours()), mm=pad(d.getMinutes());
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

function addTask(title, desc, status, startISO, deadlineISO, reminderMin){
  const tasks = loadTasks();
  const task = {
    id: uid(),
    title: title||'Untitled',
    description: desc||'',
    status: status||'Pending',
    dateAdded: nowISO(),
    start: startISO || null,
    deadline: deadlineISO || null,
    reminderMinutes: Number(reminderMin||0),
    notified: { start:false, reminder:false, deadline:false }
  };
  tasks.unshift(task);
  saveTasks(tasks);
}

function updateTask(id, fields){
  const tasks = loadTasks();
  const idx = tasks.findIndex(t=>t.id===id);
  if(idx===-1) return;
  tasks[idx] = {...tasks[idx], ...fields};
  saveTasks(tasks);
}

function deleteTask(id){
  let tasks = loadTasks();
  tasks = tasks.filter(t=>t.id!==id);
  saveTasks(tasks);
}

function clearAll(){
  if(!confirm('Clear all tasks?')) return;
  localStorage.removeItem(LS_KEY);
  render();
}

function formatDateShort(iso){
  if(!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleString();
}

function timeDiffText(iso){
  if(!iso) return '-';
  const now = new Date();
  const d = new Date(iso);
  const diffMs = d - now;
  const abs = Math.abs(diffMs);
  const minutes = Math.floor(abs / 60000);
  if(diffMs > 0){
    if(minutes < 1) return 'due now';
    if(minutes < 60) return minutes + 'm left';
    const hours = Math.floor(minutes/60);
    if(hours < 24) return hours + 'h ' + (minutes%60) + 'm left';
    const days = Math.floor(hours/24);
    return days + 'd ' + (hours%24) + 'h left';
  } else {
    if(minutes < 60) return minutes + 'm overdue';
    const hours = Math.floor(minutes/60);
    if(hours < 24) return hours + 'h overdue';
    const days = Math.floor(hours/24);
    return days + 'd overdue';
  }
}

// Render tasks
function render(){
  const tbody = document.getElementById('tasksBody');
  const tasks = loadTasks();
  tbody.innerHTML = '';
  if(tasks.length===0){
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:#6b7280;padding:18px">No tasks yet — add one above.</td></tr>';
    return;
  }
  tasks.forEach(t=>{
    const tr = document.createElement('tr');
    // compute time-left badge
    let timeLeft = '-';
    let badgeClass = 'badge';
    if(t.deadline){
      timeLeft = timeDiffText(t.deadline);
      const d = new Date(t.deadline);
      if(new Date() > d) badgeClass = 'badge overdue';
      else {
        // soon if within 60 minutes
        if((d - new Date()) <= 60*60000) badgeClass = 'badge soon';
      }
    }
    tr.innerHTML = `
      <td>${t.id}</td>
      <td>${escapeHtml(t.title)}</td>
      <td>${escapeHtml(t.description)}</td>
      <td>${t.status}</td>
      <td>${formatDateShort(t.start)}</td>
      <td>${formatDateShort(t.deadline)}</td>
      <td>${t.reminderMinutes>0? t.reminderMinutes+'m':''}</td>
      <td><span class="${badgeClass}">${timeLeft}</span></td>
      <td class="actions">
        <button class="edit" data-id="${t.id}">Edit</button>
        <button class="delete" data-id="${t.id}">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  document.querySelectorAll('.edit').forEach(b=>b.addEventListener('click', onEdit));
  document.querySelectorAll('.delete').forEach(b=>b.addEventListener('click', onDelete));
}

function escapeHtml(s){ return String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

// Edit modal logic
let currentlyEditingId = null;
function onEdit(e){
  const id = e.currentTarget.dataset.id;
  const tasks = loadTasks();
  const t = tasks.find(x=>x.id===id);
  if(!t) return alert('Task not found');
  currentlyEditingId = id;
  document.getElementById('edit_title').value = t.title;
  document.getElementById('edit_desc').value = t.description;
  document.getElementById('edit_status').value = t.status;
  document.getElementById('edit_start').value = toLocalInput(t.start);
  document.getElementById('edit_deadline').value = toLocalInput(t.deadline);
  document.getElementById('edit_reminder').value = String(t.reminderMinutes||0);
  showModal(true);
}
function onDelete(e){
  const id = e.currentTarget.dataset.id;
  if(!confirm('Delete this task?')) return;
  deleteTask(id);
}
function showModal(show){
  const m = document.getElementById('editModal');
  m.setAttribute('aria-hidden', show? 'false' : 'true');
}
document.getElementById('cancelEdit').addEventListener('click', ()=> showModal(false));
document.getElementById('saveEdit').addEventListener('click', ()=>{
  const title = document.getElementById('edit_title').value.trim();
  const desc = document.getElementById('edit_desc').value.trim();
  const status = document.getElementById('edit_status').value;
  const start = parseInputDate(document.getElementById('edit_start').value);
  const deadline = parseInputDate(document.getElementById('edit_deadline').value);
  const reminder = Number(document.getElementById('edit_reminder').value||0);
  if(!title){ alert('Title required'); return; }
  updateTask(currentlyEditingId, { title, description: desc, status, start, deadline, reminderMinutes:reminder, notified:{start:false,reminder:false,deadline:false} });
  showModal(false);
});

// Export to Excel (include Start & Deadline & Reminder)
function exportToExcel(){
  const tasks = loadTasks();
  if(tasks.length===0) return alert('No tasks to export.');
  const rows = tasks.map(t=>({
    'Task ID': t.id,
    'Task Title': t.title,
    'Task Description': t.description,
    'Status': t.status,
    'Start Date': t.start? new Date(t.start).toLocaleString() : '',
    'Deadline': t.deadline? new Date(t.deadline).toLocaleString() : '',
    'Reminder (min)': t.reminderMinutes || 0,
    'Date Added': new Date(t.dateAdded).toLocaleString()
  }));
  const ws = XLSX.utils.json_to_sheet(rows, {header: ['Task ID','Task Title','Task Description','Status','Start Date','Deadline','Reminder (min)','Date Added']});
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Tasks');
  // auto-col width
  const MAX_WIDTH = 60;
  const keys = ['Task ID','Task Title','Task Description','Status','Start Date','Deadline','Reminder (min)','Date Added'];
  ws['!cols'] = [];
  keys.forEach(k=>{
    const max = rows.reduce((m,r)=>Math.max(m, String(r[k]||'').length), k.length);
    ws['!cols'].push({wch: Math.min(max+2, MAX_WIDTH)});
  });
  XLSX.writeFile(wb, 'taskmate_tasks_v2.xlsx');
}

// Notification helpers
function ensureNotificationPermission(){
  if(!('Notification' in window)) return alert('This browser does not support Notifications.');
  if(Notification.permission === 'default') Notification.requestPermission().then(p=>{ if(p==='granted') alert('Notifications enabled.'); else alert('Notifications denied.'); });
  else if(Notification.permission === 'granted') alert('Notifications already enabled.');
  else alert('Notifications are blocked. Please enable them in browser settings.');
}

function sendNotification(title, body){
  if(Notification.permission !== 'granted') return;
  try{
    const n = new Notification(title, { body, silent:false });
    // optional: focus page on click
    n.onclick = ()=> window.focus();
  }catch(e){ console.error('Notification error', e); }
}

// Scheduler: check every 60s for start/reminder/deadline triggers
function schedulerTick(){
  const tasks = loadTasks();
  const now = new Date();
  let changed=false;
  tasks.forEach(t=>{
    // start trigger
    if(t.start && !t.notified?.start){
      const startDate = new Date(t.start);
      if(now >= startDate){
        sendNotification('Task start', `${t.title} started at ${new Date(t.start).toLocaleString()}`);
        t.notified = {...t.notified, start:true};
        changed=true;
      }
    }
    // reminder before deadline
    if(t.deadline && t.reminderMinutes && !t.notified?.reminder){
      const remindAt = new Date(new Date(t.deadline).getTime() - (t.reminderMinutes*60000));
      if(now >= remindAt){
        sendNotification('Task reminder', `${t.title} is due at ${new Date(t.deadline).toLocaleString()} (reminder ${t.reminderMinutes}m before)`);
        t.notified = {...t.notified, reminder:true};
        changed=true;
      }
    }
    // deadline reached
    if(t.deadline && !t.notified?.deadline){
      const deadlineDate = new Date(t.deadline);
      if(now >= deadlineDate){
        sendNotification('Task deadline', `${t.title} deadline reached at ${new Date(t.deadline).toLocaleString()}`);
        t.notified = {...t.notified, deadline:true};
        changed=true;
      }
    }
  });
  if(changed) saveTasks(tasks);
}

// Utility: convert local datetime input value to ISO
function parseInputDate(val){ if(!val) return null; const d = new Date(val); if(isNaN(d)) return null; return d.toISOString(); }
function toLocalInput(iso){ if(!iso) return ''; const d = new Date(iso); const pad = n=>String(n).padStart(2,'0'); const y=d.getFullYear(), m=pad(d.getMonth()+1), day=pad(d.getDate()), hh=pad(d.getHours()), mm=pad(d.getMinutes()); return `${y}-${m}-${day}T${hh}:${mm}`; }

// UI hookup
document.getElementById('addBtn').addEventListener('click', ()=>{
  const title = document.getElementById('title').value.trim();
  const desc = document.getElementById('desc').value.trim();
  const status = document.getElementById('status').value;
  const startISO = parseInputDate(document.getElementById('start').value);
  const deadlineISO = parseInputDate(document.getElementById('deadline').value);
  const reminder = Number(document.getElementById('reminder').value||0);
  if(!title){ alert('Please enter a task title'); return; }
  addTask(title, desc, status, startISO, deadlineISO, reminder);
  document.getElementById('title').value=''; document.getElementById('desc').value=''; document.getElementById('start').value=''; document.getElementById('deadline').value='';
});

document.getElementById('exportBtn').addEventListener('click', exportToExcel);
document.getElementById('clearBtn').addEventListener('click', clearAll);
document.getElementById('notifyPermBtn').addEventListener('click', ensureNotificationPermission);

// initialize with render and start scheduler
render();
// add sample tasks if none exist (helpful for first run)
if(loadTasks().length===0){
  addTask('Welcome to TaskMate v2','This sample task has a deadline 2 minutes from now (test notifications).','Pending', null, new Date(new Date().getTime()+2*60000).toISOString(), 1);
  addTask('Plan sprint','Set up roadmap and kickoff','In Progress', new Date().toISOString(), new Date(new Date().getTime()+60*60000).toISOString(), 10);
}
setInterval(()=>{ try{ schedulerTick(); render(); }catch(e){ console.error(e); } }, 60000); // every 60s
// run one immediate tick for quick notifications on load
schedulerTick();
