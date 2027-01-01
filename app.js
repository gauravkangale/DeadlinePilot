'use strict';
const $=id=>document.getElementById(id);
const icons={check:'<path d="m5 12 4 4L19 6"/>',edit:'<path d="m4 16 13-13 4 4L8 20H4zM14 6l4 4"/>',delete:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',restore:'<path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18"/>'};
const localValue=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a};
const isoLocal=value=>{const d=new Date(value);if(!Number.isFinite(+d))throw Error('Choose a valid date');const m=-d.getTimezoneOffset(),a=Math.abs(m);return localValue(d)+':00'+(m>=0?'+':'-')+String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0')};
const dateValid=s=>typeof s==='string'&&Number.isFinite(+new Date(s));
const eventStart=e=>+new Date(e.date);
const eventEnd=e=>dateValid(e.end)&&+new Date(e.end)>eventStart(e)?+new Date(e.end):eventStart(e);
const isOverdue=(e,now=Date.now())=>eventEnd(e)<now;
const durationLabel=(ms)=>{const m=Math.round(ms/60000),h=Math.floor(m/60),r=m%60;return [h?h+'h':'',r?r+'m':''].filter(Boolean).join(' ')||'<1m'};
const timeText=d=>d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function rangeText(e){const a=new Date(e.date),finish=eventEnd(e);if(finish===+a)return timeText(a);const b=new Date(finish);return timeText(a)+' – '+(a.toDateString()===b.toDateString()?timeText(b):b.toLocaleDateString([], {month:'short',day:'numeric'})+' '+timeText(b))}
const safeLink=s=>{try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}};
let events=[], view='schedule', filter='all', historyFilter='completed', editId=null, generation=0, toastTimer, highlightId=null, selectedDay=null, weekStart=startOfWeek(new Date()), timelineDay=midnight(new Date()), stripStart=null, stripTimer=0, timelineStripWeek=null, timelineStripStart=null, timelineStripTimer=0;
function dayKey(d){return localValue(d).slice(0,10)}
function startOfWeek(date){const d=new Date(date);d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return d}
function plusDays(d,n){const next=new Date(d);next.setDate(next.getDate()+n);return next}
function onDay(e,d){const start=eventStart(e),end=eventEnd(e),next=+plusDays(d,1);return start===end?start>=+d&&start<next:start<next&&end>+d}
function scheduledMs(e,start,end){return Math.max(0,Math.min(eventEnd(e),+end)-Math.max(eventStart(e),+start))}
function renderWeek(){
 const box=$('week-days'),focusDay=document.activeElement?.dataset?.day;clearTimeout(stripTimer);box.replaceChildren();stripStart=plusDays(weekStart,-14);
 const active=events.filter(e=>e.status==='active'),today=dayKey(new Date());
 for(let i=0;i<35;i++){const d=plusDays(stripStart,i),key=dayKey(d),count=active.filter(e=>onDay(e,d)).length,b=el('button',undefined,'week-day');b.type='button';b.dataset.day=key;b.setAttribute('aria-label',d.toLocaleDateString([], {weekday:'long',month:'long',day:'numeric',year:'numeric'})+', '+count+' event'+(count===1?'':'s'));b.setAttribute('aria-pressed',String(selectedDay===key));if(key===today)b.classList.add('today');b.append(el('span',d.toLocaleDateString([], {weekday:'short'}),'weekday'),el('strong',String(d.getDate()),'day-number'),el('span',count?count+' event'+(count===1?'':'s'):'Free','day-load'));const booked=active.reduce((sum,e)=>sum+scheduledMs(e,d,plusDays(d,1)),0),bar=el('progress',undefined,'day-capacity');bar.max=+plusDays(d,1)-+d;bar.value=Math.min(bar.max,booked);bar.setAttribute('aria-label',booked?durationLabel(booked)+' booked':'No timed blocks');b.title=booked?durationLabel(booked)+' booked in '+count+' event'+(count===1?'':'s'):count?'Deadline without duration':'No events';b.append(bar);if(count)b.classList.add('has-events');b.addEventListener('click',()=>{selectedDay=selectedDay===key?null:key;filter='all';render();box.querySelector('[data-day="'+key+'"]')?.focus({preventScroll:true})});b.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const neighbor=e.key==='ArrowRight'?b.nextElementSibling:b.previousElementSibling;neighbor?.focus()}});box.append(b)}
 if(box.clientWidth){box.scrollLeft=14*stripStep(box)}
 updateWeekRange(active);
 $('clear-day').hidden=!selectedDay;
 $('agenda-context').textContent=selectedDay?new Date(selectedDay+'T00:00').toLocaleDateString([], {weekday:'long',month:'long',day:'numeric'}):filter==='week'?'Next 7 days':filter==='late'?'Overdue events':'All scheduled events';
 if(focusDay)box.querySelector('[data-day="'+focusDay+'"]')?.focus({preventScroll:true});
}
function stripStep(box){return box.firstElementChild?.getBoundingClientRect().width||box.clientWidth/7}
function updateWeekRange(active=events.filter(e=>e.status==='active')){const lastDay=plusDays(weekStart,6);
 $('week-label').textContent=weekStart.toLocaleDateString([], {month:'short',day:'numeric'})+' – '+lastDay.toLocaleDateString([], {month:'short',day:'numeric',year:'numeric'});
 const weekEnd=plusDays(weekStart,7),count=active.filter(e=>eventStart(e)<+weekEnd&&(eventEnd(e)>+weekStart||eventStart(e)>=+weekStart)).length;
 $('week-summary').textContent=count+' scheduled this week';const hours=active.reduce((sum,e)=>sum+scheduledMs(e,weekStart,weekEnd),0);$('week-hours').textContent=hours?durationLabel(hours)+' booked':'No timed blocks';
}
$('week-days').addEventListener('scroll',()=>{if(view!=='schedule'||!stripStart)return;clearTimeout(stripTimer);stripTimer=setTimeout(()=>{const box=$('week-days'),step=stripStep(box);if(!step||!box.clientWidth)return;const i=Math.round(box.scrollLeft/step),next=plusDays(stripStart,i);if(dayKey(next)!==dayKey(weekStart)){weekStart=next;updateWeekRange()}if(i<2||i>26)renderWeek()},100)},{passive:true});
function shiftWeek(n){weekStart=plusDays(weekStart,n*7);selectedDay=null;render()}
$('prev-week').addEventListener('click',()=>shiftWeek(-1));$('next-week').addEventListener('click',()=>shiftWeek(1));
$('today-week').addEventListener('click',()=>{weekStart=startOfWeek(new Date());selectedDay=dayKey(new Date());filter='all';render()});
$('clear-day').addEventListener('click',()=>{selectedDay=null;render();$('agenda-heading').focus({preventScroll:true})});
function showEvent(e){if(!requireAccount())return;
 const dialog=$('event-dialog');$('event-dialog-title').textContent=e.title;$('event-dialog-category').textContent=e.category||'Deadline';
 const details=$('event-dialog-details');details.replaceChildren();
 const parts=[['Date',new Date(e.date).toLocaleDateString([], {weekday:'long',month:'long',day:'numeric',year:'numeric'})],['Time',rangeText(e)],['Duration',eventEnd(e)>eventStart(e)?durationLabel(eventEnd(e)-eventStart(e)):'Single deadline'],['Preparation',e.effort>0?e.effort+' hours':'Not estimated'],['Priority',e.priority===5?'High':e.priority===1?'Low':'Normal'],['Status',e.status==='active'?(isOverdue(e)?(eventEnd(e)>eventStart(e)?'Ended':'Overdue'):'Scheduled'):e.status==='completed'?'Completed':'Deleted']];
 for(const [name,value] of parts){const d=el('div',undefined,'dialog-detail');d.append(el('span',name),el('strong',value));details.append(d)}
 if(typeof e.location==='string'&&e.location.trim()){const d=el('div',undefined,'dialog-detail');d.append(el('span','Location / platform'),el('strong',e.location));details.append(d)}
 if(typeof e.notes==='string'&&e.notes.trim()){const d=el('div',undefined,'dialog-note');d.append(el('span','Notes'),el('p',e.notes));details.append(d)}
 if(safeLink(e.link)){let a=el('a','Open event link','dialog-link');a.href=safeLink(e.link);a.target='_blank';a.rel='noopener noreferrer';details.append(a)}
 const actions=$('event-dialog-actions');actions.replaceChildren();const add=(label,kind,fn)=>{const b=el('button',label,kind);b.type='button';b.addEventListener('click',()=>{dialog.close();fn()});actions.append(b)};
 if(e.status==='active'){add('Edit event','secondary',()=>beginEdit(e));add('Mark complete','primary',()=>requestMoveEvent(e.id,'completed'))}else{add('Restore to agenda','primary',()=>moveEvent(e.id,'active'));if(e.status==='deleted')add('Delete permanently','secondary',()=>requestErase('event',e.id))}
 dialog.showModal();$('close-event-dialog').focus();
}
$('close-event-dialog').addEventListener('click',()=>$('event-dialog').close());
$('event-dialog').addEventListener('click',e=>{if(e.target===$('event-dialog'))$('event-dialog').close()});
let accountUser=null, accountReady=false, accountEpoch=0, accountRevision=0, accountSaving=false, guestReady=false, guestRaw=null;
const GUEST_KEY='deadlinepilot.guest.v1';
function workspaceReady(){return !!(accountReady&&accountUser||guestReady&&!accountUser)}
function requireAccount(){if(workspaceReady())return true;openAccount('Workspace is not ready. Retry or use Google sign-in.');return false}
function readGuest(){
 const raw=localStorage.getItem(GUEST_KEY);if(raw===null)return {raw:null,owner:null,events:[]};
 const data=JSON.parse(raw);
 if(!data||data.version!==1||data.owner!==null&&typeof data.owner!=='string')throw Error('Invalid local workspace.');
 return {raw,owner:data.owner,events:parseWorkspaceBackup(JSON.stringify({format:'deadlinepilot.workspace.v1',events:data.events}))};
}
function writeGuest(records,owner=null){
 const value=JSON.stringify({version:1,owner,events:records});
 if(records.length>5000||new TextEncoder().encode(value).length>700000)throw Error('Local workspace size limit exceeded.');
 localStorage.setItem(GUEST_KEY,value);return value;
}
function withGuestLock(fn){
 return typeof navigator!=='undefined'&&navigator.locks?.request?navigator.locks.request('deadlinepilot-guest-storage',fn):Promise.resolve().then(fn);
}
async function transferGuest(user,data,epoch){
 return withGuestLock(async()=>{
  if(epoch!==accountEpoch||accountUser!==user)return data;
  const local=readGuest();
  // A partially transferred workspace can only be retried by its original selected account.
  if(local.owner&&local.owner!==user.uid)return data;
  if(!local.events.length){if(local.raw!==null&&local.owner===user.uid)localStorage.removeItem(GUEST_KEY);return data}
  const claimed=local.owner===user.uid?local.raw:writeGuest(local.events,user.uid);
  if(epoch!==accountEpoch||accountUser!==user||localStorage.getItem(GUEST_KEY)!==claimed)throw Error('Local workspace changed; retry.');
  const result=await accountService.mergeGuest(user,local.events);
  // Delete only the exact source after the server transaction succeeds.
  if(localStorage.getItem(GUEST_KEY)===claimed)localStorage.removeItem(GUEST_KEY);
  return result;
 });
}
async function persist(next){
 if(!requireAccount()||accountSaving){$('form-error').textContent='Wait for your previous save.';return false}
 const user=accountUser,epoch=accountEpoch;accountSaving=true;
 try{
  if(!user){
   return await withGuestLock(()=>{
    if(epoch!==accountEpoch||accountUser||!guestReady)return false;
    const current=readGuest();
    if(current.owner||current.raw!==guestRaw){$('form-error').textContent='Local workspace changed in another tab. Refresh and retry.';toast('Local workspace changed. Refresh and try again.');return false}
    guestRaw=writeGuest(next);events=next;return true;
   });
  }
  const result=await window.DeadlinePilotAuth.write(user,accountRevision,next);
  if(epoch!==accountEpoch||user!==accountUser)return false;
  accountRevision=result.revision;events=next;return true;
 }catch(err){
  if(epoch!==accountEpoch||user!==accountUser)return false;
  if(err?.status===401){clearAccount();openAccount('Your Google session expired. Sign in again.')}
  else if(err?.status===409){$('form-error').textContent='Schedule changed elsewhere. Reload your account and try again.';openAccount('Your schedule changed elsewhere. Retry connection to reload it.')}
  else {const reason=!user?'Local storage unavailable. Your data was not changed.':err?.status===403?'Storage access denied.':err?.status===400?'Invalid event data.':err?.status===413?'Workspace size limit exceeded.':'Storage connection unavailable.';$('form-error').textContent=reason+' Your changes were not saved.';toast(reason)}
  return false;
 }finally{if(epoch===accountEpoch)accountSaving=false}
}
function closeToast(){clearTimeout(toastTimer);$('toast').hidden=true}
function scheduleToast(){clearTimeout(toastTimer);toastTimer=setTimeout(()=>{if(!$('toast').matches(':hover')&&!$('toast').contains(document.activeElement))closeToast()},9000)}
function toast(text,undo){const t=$('toast');clearTimeout(toastTimer);t.classList.toggle('warning',text.startsWith('Time conflict'));$('toast-message').textContent=text;$('undo').hidden=!undo;$('undo').onclick=undo?()=>{closeToast();undo()}:null;t.hidden=false;t.classList.remove('toast-enter');requestAnimationFrame(()=>t.classList.add('toast-enter'));scheduleToast()}
$('dismiss-toast').addEventListener('click',closeToast);$('toast').addEventListener('mouseenter',()=>clearTimeout(toastTimer));$('toast').addEventListener('mouseleave',scheduleToast);$('toast').addEventListener('focusin',()=>clearTimeout(toastTimer));$('toast').addEventListener('focusout',scheduleToast);
function updateMetric(id,n){const node=$(id),value=String(n);if(node.textContent===value)return;node.textContent=value;node.classList.remove('metric-tick');requestAnimationFrame(()=>node.classList.add('metric-tick'))}
function refreshControls(){for(const b of document.querySelectorAll('[data-filter]')){const active=b.dataset.filter===filter;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active))}for(const b of document.querySelectorAll('[data-history]')){const active=b.dataset.history===historyFilter;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active))}for(const b of document.querySelectorAll('[data-metric]')){const active=((view==='schedule'||view==='timeline')&&b.dataset.metric===filter)||(view==='history'&&historyFilter==='completed'&&b.dataset.metric==='completed');b.setAttribute('aria-pressed',String(active))}}
function iconButton(kind,label,fn){let b=el('button',undefined,kind);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[kind]+'</svg>';b.addEventListener('click',fn);return b}
function animateEventExit(id){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return Promise.resolve();
 const root=view==='history'?$('history'):$('agenda');
 const row=[...root.querySelectorAll('[data-event-id]')].find(n=>n.dataset.eventId===id);
 if(!row||typeof row.getAnimations!=='function')return Promise.resolve();
 const pieces=[row],prev=row.previousElementSibling,next=row.nextElementSibling;
 if(prev?.classList.contains('day')&&(!next||next.classList.contains('day')))pieces.unshift(prev);
 // One coordinated paper wipe, preserving the existing undo arrival effect.
 for(const node of pieces){node.inert=true;node.classList.remove('event-arrive');node.classList.add('event-exit')}
 const animations=pieces.flatMap(node=>node.getAnimations({subtree:true})).filter(a=>a.animationName==='inkWithdraw');
 return Promise.allSettled(animations.map(a=>a.finished));
}
async function updateEvent(id,changes,options={}){
 const before=events.find(x=>x.id===id);if(!before)return;
 const candidate={...before,...changes},next=events.map(x=>x.id===id?candidate:x),epoch=accountEpoch;
 if(!await persist(next))return;
 options.committed?.();
 if(options.animate)await animateEventExit(id);
 if(epoch!==accountEpoch)return;
 highlightId=id;render();if(view==='plan')runPlan();return before
}
// Event rows move after a status update. Ignore repeated pointer activation
// during the brief reflow so an adjacent row cannot inherit the original tap.
let eventMoveInFlight=false,eventMoveUntil=0;
async function moveEvent(id,status,options={}){
 const current=events.find(e=>e.id===id);
 if(!current||current.status===status||eventMoveInFlight||performance.now()<eventMoveUntil)return;
 eventMoveInFlight=true;
 try{
  const before=await updateEvent(id,{status,changedAt:new Date().toISOString()},options);
  if(!before)return false;
  toast(status==='completed'?'Marked complete: '+before.title:status==='deleted'?'Event moved to deleted history: '+before.title:'Restored: '+before.title,()=>updateEvent(id,{status:before.status,changedAt:before.changedAt}));
  if(editId===id)resetForm();
  if(document.activeElement===document.body)$(view==='history'?'history-heading':'agenda-heading').focus({preventScroll:true});
  return true;
 }finally{eventMoveUntil=performance.now()+500;eventMoveInFlight=false}
}
// Completing or moving to deleted history is reversible: animate after a successful save.
function requestMoveEvent(id,status){
 if(!requireAccount()||accountSaving||eventMoveInFlight||performance.now()<eventMoveUntil)return;
 const event=events.find(e=>e.id===id);
 if(!event||event.status===status||!['completed','deleted'].includes(status))return;
 return moveEvent(id,status,{animate:true});
}
function empty(parent,title,desc){const box=el('div',undefined,'empty'),inside=el('div'),ico=el('div',undefined,'empty-icon');ico.innerHTML='<svg viewBox="0 0 24 24">'+icons.calendar+'</svg>';inside.append(ico,el('h3',title),el('p',desc));box.append(inside);parent.append(box)}
// Time passage is a display state, never a completion or deletion.
function eventTimeState(e,now=Date.now()){
 if(e.status!=='active')return '';
 if(isOverdue(e,now))return eventEnd(e)>eventStart(e)?'ended':'overdue';
 return eventStart(e)<=now?'running':'upcoming';
}
function applyEventTimeState(row,meta,e,now=Date.now()){
 const state=eventTimeState(e,now);if(row.dataset.timeState===state)return;
 row.dataset.timeState=state;row.classList.toggle('event-overdue',state==='ended'||state==='overdue');
 const old=meta.querySelector('[data-time-state]');
 if(old)old.remove();
 if(state==='upcoming'||!state)return;
 const badge=el('span',state==='ended'?'Ended':state==='overdue'?'Overdue':'In progress',state==='running'?'badge progress':'badge late elapsed-badge');
 badge.dataset.timeState=state;
 const anchor=meta.querySelector('.duration-pill')||meta.querySelector('.badge');
 if(anchor)anchor.after(badge);else meta.append(badge);
}
function refreshScheduledTimeStates(now=Date.now()){
 if(!workspaceReady())return;
 const active=new Map(events.filter(e=>e.status==='active').map(e=>[e.id,e]));
 for(const row of $('agenda').querySelectorAll('[data-event-id]')){
  const event=active.get(row.dataset.eventId),meta=row.querySelector('.event-meta');
  if(event&&meta&&!row.inert)applyEventTimeState(row,meta,event,now);
 }
 updateMetric('overdue',[...active.values()].filter(e=>isOverdue(e,now)).length);
}
function row(e,isHistory){const d=new Date(e.date),r=el('article',undefined,'event'),date=el('div',undefined,'date-box');r.dataset.eventId=e.id;if(e.id===highlightId)r.classList.add('event-arrive');date.append(el('strong',String(d.getDate()).padStart(2,'0')),el('span',d.toLocaleDateString(undefined,{month:'short'}).toUpperCase()));const info=el('div'),meta=el('div',undefined,'event-meta');const title=el('button',e.title,'event-title');title.type='button';title.setAttribute('aria-label','View details: '+e.title);title.addEventListener('click',()=>showEvent(e));info.append(title);meta.append(el('span',rangeText(e),'event-time'),el('span',e.category||'Deadline','badge'));if(eventEnd(e)>+d)meta.append(el('span',durationLabel(eventEnd(e)-+d),'duration-pill'));if(!isHistory)applyEventTimeState(r,meta,e);if(isHistory&&dateValid(e.changedAt))meta.append(el('span',(e.status==='completed'?'Completed ':'Deleted ')+new Date(e.changedAt).toLocaleString()));if(e.priority===5)meta.append(el('span','High priority','badge high-priority'));if(typeof e.location==='string'&&e.location.trim())meta.append(el('span',e.location,'event-location'));if(e.effort>0)meta.append(el('span',e.effort+'h prep'));if(safeLink(e.link)){let a=el('a','Open link ↗');a.href=safeLink(e.link);a.target='_blank';a.rel='noopener noreferrer';meta.append(a)}info.append(meta);const actions=el('div',undefined,'event-actions');if(isHistory){actions.append(iconButton('restore','Restore '+e.title,()=>moveEvent(e.id,'active')));if(e.status==='completed')actions.append(iconButton('delete','Delete '+e.title,()=>requestMoveEvent(e.id,'deleted')));else if(e.status==='deleted')actions.append(iconButton('delete','Permanently delete '+e.title,()=>requestErase('event',e.id)))}else{actions.append(iconButton('check','Mark complete: '+e.title,()=>requestMoveEvent(e.id,'completed')),iconButton('edit','Edit '+e.title,()=>beginEdit(e)),iconButton('delete','Delete '+e.title,()=>requestMoveEvent(e.id,'deleted')))}r.append(date,info,actions);return r}
function render(){let now=Date.now(),active=events.filter(e=>e.status==='active'),completed=events.filter(e=>e.status==='completed');updateMetric('upcoming',active.length);$('nav-count').textContent=active.length;updateMetric('week',active.filter(e=>!isOverdue(e,now)&&+new Date(e.date)<=now+7*864e5).length);updateMetric('complete-count',completed.length);updateMetric('overdue',active.filter(e=>isOverdue(e,now)).length);refreshControls();renderWeek();renderFocus();const q=$('search').value.trim().toLowerCase();active=active.filter(e=>(!selectedDay||onDay(e,new Date(selectedDay+'T00:00')))&&(!q||e.title.toLowerCase().includes(q)||(e.category||'').toLowerCase().includes(q)||(typeof e.location==='string'&&e.location.toLowerCase().includes(q))||(typeof e.notes==='string'&&e.notes.toLowerCase().includes(q)))&&(filter==='all'||(filter==='late'?isOverdue(e,now):!isOverdue(e,now)&&+new Date(e.date)<=now+7*864e5))).sort((a,b)=>+new Date(a.date)-+new Date(b.date));$('schedule-count').textContent=active.length+' event'+(active.length===1?'':'s');$('agenda').replaceChildren();let prior='';for(const e of active){const day=new Date(e.date).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'});if(day!==prior){$('agenda').append(el('div',day,'day'));prior=day}$('agenda').append(row(e,false))}if(!active.length)empty($('agenda'),!workspaceReady()?'Schedule locked':q||filter!=='all'||selectedDay?'No matching events':'Your schedule is clear',!workspaceReady()?'Connect your account or reopen the local workspace.':q||filter!=='all'||selectedDay?'Try another date, filter or search.':'Add your first event using Quick Capture.');$('history').replaceChildren();const past=events.filter(e=>e.status===historyFilter).sort((a,b)=>+new Date(b.changedAt||b.date)-+new Date(a.changedAt||a.date));for(const e of past)$('history').append(row(e,true));if(!past.length)empty($('history'),'Nothing here yet',historyFilter==='completed'?'Completed events will appear here automatically.':'Deleted events remain here and can be restored.');highlightId=null;updateTiming();if(view==='timeline')renderTimeline()}
function nextActive(now=Date.now()){return events.filter(e=>e.status==='active'&&eventEnd(e)>=now).sort((a,b)=>eventStart(a)-eventStart(b))[0]}
function updateHeaderClock(){
 const now=new Date(),day=now.toLocaleDateString('en-GB',{weekday:'short',day:'2-digit',month:'short',year:'numeric'}),clock=now.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 $('header-date').textContent=day;$('header-date').dateTime=dayKey(now);$('header-time').textContent=clock;$('header-time').dateTime=clock;
}
function renderFocus(){
 const now=Date.now(),e=nextActive(now),card=$('next-card');
 $('local-clock').textContent=timeText(new Date(now));
 card.classList.toggle('empty-focus',!e);card.disabled=!e;
 if(!e){$('next-caption').textContent='STANDBY';$('next-title').textContent='No upcoming events';$('next-timing').textContent='Create an event to begin.';$('next-countdown').textContent='';return}
 const running=eventStart(e)<=now,delta=Math.max(0,(running?eventEnd(e):eventStart(e))-now);
 $('next-caption').textContent=running?'IN PROGRESS':'UP NEXT';$('next-title').textContent=e.title;$('next-timing').textContent=new Date(e.date).toLocaleDateString([], {weekday:'short',month:'short',day:'numeric'})+' · '+rangeText(e);
 const totalMinutes=Math.ceil(delta/60000),wholeDays=Math.floor(totalMinutes/1440),wholeHours=Math.floor(totalMinutes%1440/60),remainingMinutes=totalMinutes%60;
 $('next-countdown').textContent=(wholeDays?wholeDays+'d ':'')+(wholeHours?wholeHours+'h ':'')+((!wholeDays||!wholeHours)?remainingMinutes+'m ':'')+(running?'left':'to go');
}
$('next-card').addEventListener('click',()=>{const e=nextActive();if(e)showEvent(e)});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)&&!e.target.isContentEditable&&!document.querySelector('dialog[open]')){e.preventDefault();setView('schedule');$('search').focus()}});
// Pointer-local ink mask, independently drawn from the drafting reference.
function inkBoundary(x,y,r,phase){
 const pts=[];for(let i=0;i<72;i++){const a=i*Math.PI/36;
  const n=1+.095*Math.sin(a*7+phase)+.055*Math.sin(a*13-phase*.7)+.03*Math.cos(a*19+phase);
  pts.push((x+Math.cos(a)*r*n).toFixed(1)+'px '+(y+Math.sin(a)*r*n*.76).toFixed(1)+'px');
 }return 'polygon('+pts.join(',')+')';
}
function setDraftHeading(title,node=$('page-title')){
 if(node.dataset.title===title)return;
 node.dataset.title=title;node.setAttribute('aria-label',title);
 function layer(cls){
  const span=el('span',undefined,cls);
  if(cls!=='heading-outline')span.setAttribute('aria-hidden','true');
  title.split(' ').forEach((word,i)=>{
   if(i)span.append(document.createTextNode(' '));
   const w=el('span',undefined,'heading-word');
   for(const ch of word)w.append(el('span',ch,'heading-glyph'));
   span.append(w);
  });return span;
 }
 node.replaceChildren(layer('heading-outline'),layer('heading-wash'),layer('heading-ink'));
 node.style.removeProperty('--wash-mask');node.style.removeProperty('--ink-mask');
 node.classList.add('draft-heading');
}
function initHeadingInk(node=$('page-title')){
 const fine=matchMedia('(hover:hover) and (pointer:fine)'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,active=false,x=0,y=0,tx=0,ty=0,radius=0,phase=0,last=0;
 function clear(){if(frame)cancelAnimationFrame(frame);frame=0;radius=0;active=false;node.style.removeProperty('--wash-mask');node.style.removeProperty('--ink-mask')}
 function draw(t){
  frame=0;const dt=Math.min(40,last?t-last:16);last=t;
  const target=active?Math.min(132,Math.max(40,parseFloat(getComputedStyle(node).fontSize)*1.10)):0;
  const ease=1-Math.exp(-dt/65);x+=(tx-x)*ease;y+=(ty-y)*ease;radius+=(target-radius)*ease;phase+=dt*.004;
  if(!active&&radius<.7){clear();return}
  node.style.setProperty('--wash-mask',inkBoundary(x,y,radius*1.14,phase+.6));
  node.style.setProperty('--ink-mask',inkBoundary(x,y,radius,phase));
  if(Math.abs(target-radius)>1||Math.hypot(tx-x,ty-y)>1||active)frame=requestAnimationFrame(draw);
 }
 function move(e){
  if(!fine.matches||motion.matches||e.pointerType==='touch')return;
  const box=node.getBoundingClientRect();tx=e.clientX-box.left;ty=e.clientY-box.top;
  if(!active&&radius<1){x=tx;y=ty;last=0}
  active=true;if(!frame)frame=requestAnimationFrame(draw);
 }
 function leave(){active=false;if(!frame&&radius)frame=requestAnimationFrame(draw)}
 node.addEventListener('pointerenter',move,{passive:true});node.addEventListener('pointermove',move,{passive:true});
 node.addEventListener('pointerleave',leave,{passive:true});fine.addEventListener('change',clear);motion.addEventListener('change',clear);
 addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
}
// Backups are parsed locally, validated as a whole, and merged by stable ID.
function parseWorkspaceBackup(raw){
 const data=JSON.parse(raw);
 if(!data||data.format!=='deadlinepilot.workspace.v1'||!Array.isArray(data.events))throw Error('Choose a DeadlinePilot JSON backup.');
 if(data.events.length>5000)throw Error('This backup exceeds the 5,000 event import limit.');
 return data.events.map((e,i)=>{
  const fail=()=>{throw Error('Invalid event at row '+(i+1)+'. Nothing was imported.')};
  if(!e||typeof e!=='object'||Array.isArray(e)||typeof e.id!=='string'||!e.id.trim()||e.id.length>200||typeof e.title!=='string'||!e.title.trim()||e.title.length>100||!dateValid(e.date)||!['active','completed','deleted'].includes(e.status))fail();
  const textField=(key,limit,fallback='')=>{const val=e[key];if(val==null)return fallback;if(typeof val!=='string'||val.length>limit)fail();return val};
  const dateField=key=>{if(e[key]==null||e[key]==='')return null;if(!dateValid(e[key]))fail();return new Date(e[key]).toISOString()};
  const date=new Date(e.date).toISOString(),end=dateField('end'),link=textField('link',4096);
  if(end&&+new Date(end)<=+new Date(date)||link&&!safeLink(link))fail();
  const effort=e.effort==null?0:e.effort,priority=e.priority==null?3:e.priority;
  if(!Number.isFinite(effort)||effort<0||effort>100||!Number.isInteger(priority)||priority<1||priority>5)fail();
  return {id:e.id,title:e.title,date,end,status:e.status,link:link?safeLink(link):'',category:textField('category',100,'Deadline'),effort,priority,location:textField('location',160),notes:textField('notes',10000),createdAt:dateField('createdAt')||date,changedAt:dateField('changedAt')};
 });
}
function mergeWorkspaceBackup(current,incoming){
 const ids=new Set(current.map(e=>e.id)),added=[];
 for(const e of incoming)if(!ids.has(e.id)){ids.add(e.id);added.push(e)}
 return {events:[...current,...added],added:added.length,skipped:incoming.length-added.length};
}
let pendingBackup=null,backupReadId=0;
function refreshWorkspaceStats(){for(const status of ['active','completed','deleted'])$('workspace-'+status).textContent=events.filter(e=>e.status===status).length}
function clearBackupPreview(){backupReadId++;pendingBackup=null;$('workspace-file').value='';$('workspace-import-status').textContent='';$('workspace-import-preview').hidden=true;$('workspace-import-confirm').disabled=true}
function openWorkspace(){if(!requireAccount())return;refreshWorkspaceStats();clearBackupPreview();$('workspace-dialog').showModal();$('close-workspace').focus()}
$('workspace').addEventListener('click',()=>routeTransition(()=>{},openWorkspace));
$('close-workspace').addEventListener('click',()=>$('workspace-dialog').close());
$('workspace-dialog').addEventListener('click',e=>{if(e.target===$('workspace-dialog'))$('workspace-dialog').close()});
$('workspace-dialog').addEventListener('close',clearBackupPreview);
$('workspace-import').addEventListener('click',()=>$('workspace-file').click());
$('workspace-file').addEventListener('change',async e=>{if(!requireAccount())return;
 const file=e.target.files?.[0];clearBackupPreview();if(!file)return;const readId=backupReadId;
 const status=$('workspace-import-status');status.textContent='Checking backup…';$('workspace-import-preview').hidden=false;
 try{
  if(file.size>4*1024*1024)throw Error('Backup must be smaller than 4 MB.');
  const records=parseWorkspaceBackup(await file.text());if(readId!==backupReadId)return;
  const merged=mergeWorkspaceBackup(events,records);pendingBackup=records;
  status.textContent='Import into '+(accountUser?.email||'this device')+': '+merged.added+' new event'+(merged.added===1?'':'s')+' · '+merged.skipped+' existing or duplicate record'+(merged.skipped===1?'':'s')+' skipped. Your current records stay unchanged.';
  $('workspace-import-confirm').disabled=!merged.added;
 }catch(err){if(readId!==backupReadId)return;status.textContent=err instanceof SyntaxError?'This file is not valid JSON. Nothing was imported.':err.message}
});
$('workspace-import-cancel').addEventListener('click',clearBackupPreview);
$('workspace-import-confirm').addEventListener('click',async()=>{if(!requireAccount())return;
 if(!pendingBackup)return;const merged=mergeWorkspaceBackup(events,pendingBackup);
 if(!merged.added){$('workspace-import-status').textContent='All backup records already exist. Nothing changed.';$('workspace-import-confirm').disabled=true;return}
 if(!await persist(merged.events)){$('workspace-import-status').textContent=($('form-error').textContent||'Storage unavailable.')+' No records changed.';return}
 clearBackupPreview();refreshWorkspaceStats();render();if(view==='plan')runPlan();$('workspace-dialog').close();toast('Imported '+merged.added+' event'+(merged.added===1?'':'s')+' · '+merged.skipped+' skipped');
});
$('workspace-history').addEventListener('click',()=>{$('workspace-dialog').close();historyFilter='completed';setView('history');render();$('history-heading').focus({preventScroll:true})});
$('workspace-export').addEventListener('click',()=>{if(!requireAccount())return;
 try{const blob=new Blob([JSON.stringify({format:'deadlinepilot.workspace.v1',exportedAt:new Date().toISOString(),events},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=el('a');link.href=url;link.download='deadlinepilot-backup-'+dayKey(new Date())+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('workspace-dialog').close();toast('Private account backup downloaded')}catch{toast('Could not create backup')}
});
function resetForm(){editId=null;$('event-form').reset();const now=new Date();now.setSeconds(0,0);$('date').value=localValue(now);$('end').value=localValue(new Date(+now+60000));previousDuration=60000;updateTiming();$('quick-panel').classList.remove('is-editing');$('form-title').textContent='Quick capture';$('capture-add').setAttribute('aria-label','Add event to schedule');$('capture-add').title='Add event to schedule';$('save-event').textContent='Add to schedule ↗';$('cancel-edit').hidden=true;$('form-error').textContent=''}
function beginEdit(e){if(!requireAccount())return;editId=e.id;$('title').value=e.title;$('date').value=localValue(new Date(e.date));$('end').value=eventEnd(e)>eventStart(e)?localValue(new Date(eventEnd(e))):'';previousDuration=Math.max(0,eventEnd(e)-eventStart(e));updateTiming();$('link').value=e.link||'';$('location').value=typeof e.location==='string'?e.location:'';$('quick-panel').classList.add('is-editing');$('form-title').textContent='Edit event';$('capture-add').setAttribute('aria-label','Save event changes');$('capture-add').title='Save event changes';$('save-event').textContent='Save changes ↗';$('cancel-edit').hidden=false;$('title').focus()}
let previousDuration=0;
function syncTiming(source){const start=+new Date($('date').value);
 if(source==='date'&&$('end').value&&+new Date($('end').value)<=start&&Number.isFinite(start))$('end').value=localValue(new Date(start+Math.max(60000,previousDuration)));
 const end=+new Date($('end').value);previousDuration=Number.isFinite(start)&&end>start?end-start:0;
 updateTiming();
}
function updateTiming(){const f=$('time-feedback'),date=$('date').value,end=$('end').value;const minimum=minimumEnd(date);$('end').min=minimum?localValue(minimum):'';let msg='',bad=false;
 if(end&&(!dateValid(end)||!dateValid(date)||+new Date(end)<=+new Date(date))){msg='End time must be after start time.';bad=true}
 if(f.textContent!==msg)f.textContent=msg;f.hidden=!msg;f.classList.toggle('invalid',bad);$('date').setAttribute('aria-invalid',String(bad));$('end').setAttribute('aria-invalid',String(bad&&!!end));$('save-event').disabled=bad;$('capture-add').disabled=bad;refreshDatePickers();return !bad;
}
for(const id of ['date','end'])$(id).addEventListener('input',()=>syncTiming(id));
$('event-form').addEventListener('submit',async e=>{e.preventDefault();if(!requireAccount())return;$('form-error').textContent='';const title=$('title').value.trim(),date=$('date').value,link=$('link').value.trim();if(!updateTiming()){ return }if(!title||!dateValid(date)||(link&&!safeLink(link))){$('form-error').textContent='Enter a valid name, date, and optional HTTP(S) link.';return}const values={title,date:new Date(date).toISOString(),end:$('end').value?new Date($('end').value).toISOString():null,link:safeLink(link),location:$('location').value.trim().slice(0,160)};if(editId){if(!await updateEvent(editId,values))return;toast('Event updated')}else{const id=typeof crypto.randomUUID==='function'?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);if(!await persist([...events,{id,category:'Deadline',effort:0,priority:3,notes:'',...values,status:'active',createdAt:new Date().toISOString()}]))return;highlightId=id;toast('Added to schedule')}resetForm();setView('schedule');filter='all';selectedDay=null;weekStart=startOfWeek(new Date(date));$('search').value='';render();$('title').focus({preventScroll:true})});
$('cancel-edit').addEventListener('click',resetForm);function focusCapture(){if(!requireAccount())return;if(editId)resetForm();$('title').focus({preventScroll:true});$('quick-panel').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}$('new-event').addEventListener('click',focusCapture);document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='n'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName)&&!e.target.isContentEditable&&!document.querySelector('dialog[open]')){e.preventDefault();focusCapture()}});$('search').addEventListener('input',render);
function setView(next){if(!requireAccount())return;const previous=view,changed=view!==next;if(previous==='timeline'&&next==='schedule'&&timelineStripWeek)weekStart=new Date(timelineStripWeek);view=next;for(const v of ['schedule','history','timeline','plan'])$(v+'-view').hidden=v!==view;for(const b of document.querySelectorAll('[data-view]')){b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-current',b.dataset.view===view?'page':'false')}const labels={schedule:['Schedule','A clear view of what is ahead.'],history:['History','Review completed and deleted events.'],timeline:['Schedule','A clear view of what is ahead.'],plan:['Time plan','Understand how your remaining work fits.']};$('breadcrumb').textContent=labels[view][0];setDraftHeading(labels[view][0]);$('page-subtitle').textContent=labels[view][1];refreshControls();if(view==='schedule'&&changed)renderWeek();if(view!=='timeline')hideTimelineTip();if(view==='timeline'){if(changed&&previous==='schedule'){timelineStripWeek=new Date(weekStart);const chosen=selectedDay?midnight(new Date(selectedDay+'T00:00:00')):midnight(new Date());timelineDay=+chosen>=+timelineStripWeek&&+chosen<+plusDays(timelineStripWeek,7)?chosen:new Date(timelineStripWeek)}else if(changed&&selectedDay){timelineDay=midnight(new Date(selectedDay+'T00:00:00'));timelineStripWeek=startOfWeek(timelineDay)}renderTimeline();if(changed){$('tl-scroll').scrollTop=0;$('tl-scroll').scrollLeft=0}}if(view==='plan')runPlan()}
for(const b of document.querySelectorAll('[data-view]'))b.addEventListener('click',()=>setView(b.dataset.view));
for(const b of document.querySelectorAll('[data-filter]'))b.addEventListener('click',()=>{filter=b.dataset.filter;selectedDay=null;render()});
for(const b of document.querySelectorAll('[data-history]'))b.addEventListener('click',()=>{historyFilter=b.dataset.history;render()});
for(const b of document.querySelectorAll('[data-metric]'))b.addEventListener('click',()=>{const v=b.dataset.metric;if(v==='completed'){historyFilter='completed';setView('history')}else{filter=v;selectedDay=null;$('search').value='';setView('schedule')}render()});
async function api(path,data){const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const body=await res.json();if(!res.ok)throw Error(body.error||'Request failed');return body}
async function runPlan(){if(!workspaceReady())return;const g=++generation;$('state').textContent='Planning';$('conflicts').replaceChildren();$('blocks').replaceChildren();const work=events.filter(e=>e.status==='active'&&e.effort>0);if(!work.length){for(const k of ['allocated','missing','capacity'])$(k).textContent='0';$('state').textContent='No estimates';empty($('blocks'),'No work blocks yet','No saved deadlines have preparation estimates.');return}if(work.length>30){$('state').textContent='Limit reached';$('conflicts').textContent='The time planner supports 30 active deadlines with estimates. Your event list is not limited.';return}try{const titles=new Map(),payload={now:isoLocal($('now').value),hours:Number($('hours').value),days:Number($('days').value),tasks:work.map((t,i)=>{const key='Task '+(i+1);titles.set(key,t.title);return {name:key,deadline:isoLocal(localValue(new Date(t.date))),hours:t.effort,priority:t.priority}})};const r=await api('/api/plan',payload);if(g!==generation)return;let missing=r.blocked.reduce((n,b)=>n+b.hours_missing,0);$('allocated').textContent=r.allocated_hours;$('missing').textContent=missing;$('capacity').textContent=r.capacity_hours;$('state').textContent=missing?'Conflict detected':'Ready';for(const b of r.blocked)$('conflicts').append(el('div',(titles.get(b.task)||b.task)+' needs '+b.hours_missing+' more hour(s).'));for(const s of r.schedule){let block=el('div',undefined,'block'),time=el('time',new Date(s.start).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+' – '+new Date(s.end).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}));block.append(time,el('span',titles.get(s.task)||s.task));$('blocks').append(block)}if(!r.schedule.length)empty($('blocks'),'No available time blocks','Adjust the plan settings or deadlines.');}catch(err){if(g===generation){$('state').textContent='Check input';$('conflicts').textContent=err.message}}}
$('run').addEventListener('click',runPlan);for(const k of ['hours','days','now'])$(k).addEventListener('change',()=>{if(view==='plan')runPlan()});
try{if(localStorage.getItem('deadlinepilot.theme')==='light')document.body.classList.add('light')}catch{}

// The new palette expands from the existing theme switch, without changing layout.
let themeRevealBusy=false;
async function switchTheme(event){
 if(themeRevealBusy)return;
 const nextLight=!document.body.classList.contains('light');
 const apply=()=>{document.body.classList.toggle('light',nextLight);refreshTheme();try{localStorage.setItem('deadlinepilot.theme',nextLight?'light':'dark')}catch{}};
 if(!document.startViewTransition||!document.documentElement.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){apply();return}
 const rect=$('theme').getBoundingClientRect();
 const x=event?.detail>0?event.clientX:rect.left+rect.width/2;
 const y=event?.detail>0?event.clientY:rect.top+rect.height/2;
 const radius=Math.ceil(Math.hypot(Math.max(x,window.innerWidth-x),Math.max(y,window.innerHeight-y)))+2;
 const root=document.documentElement;
 themeRevealBusy=true;root.classList.add('theme-reveal-active');
 let transition;
 try{
  transition=document.startViewTransition(apply);
  await transition.ready;
  const motion=root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${radius}px at ${x}px ${y}px)`]},
   {duration:740,easing:'cubic-bezier(.22,.74,.24,1)',fill:'both',pseudoElement:'::view-transition-new(root)'});
  await motion.finished;
  await transition.finished;
 }catch{
  transition?.skipTransition?.();
  apply();
 }finally{root.classList.remove('theme-reveal-active');themeRevealBusy=false}
}
$('theme').addEventListener('click',switchTheme);
function refreshTheme(){const light=document.body.classList.contains('light');$('theme').setAttribute('aria-pressed',String(light));$('theme').setAttribute('aria-label',light?'Switch to dark theme':'Switch to light theme');$('theme').innerHTML=light?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15a9 9 0 1 1-11-11 7 7 0 0 0 11 11Z"/></svg>'}refreshTheme();$('now').value=localValue(new Date());resetForm();render();setDraftHeading($('page-title').textContent);initHeadingInk();setDraftHeading('DeadlinePilot',$('footer-wordmark'));initHeadingInk($('footer-wordmark'));updateHeaderClock();setInterval(()=>{updateHeaderClock();refreshScheduledTimeStates()},1000);setInterval(()=>{renderFocus();if(view==='timeline'){updateTimelineNow();return}if(!document.activeElement.closest('.agenda,.week-days')&&!document.querySelector('dialog[open]'))render()},60000);

// Original procedural drafting cursor and lightweight paper texture; no third-party assets.
(function draftingInteraction(){
 const paper=$('paper-grain'),canvas=$('draft-cursor'),ctx=canvas.getContext('2d'),grain=paper.getContext('2d');
 if(!ctx||!grain)return;
 const pointerMedia=matchMedia('(hover:hover) and (pointer:fine)'),motion=matchMedia('(prefers-reduced-motion:reduce)');
 let w=0,h=0,ratio=1,x=0,y=0,visible=false,down=false,frame=0,region=null,trail=[];
 let tapAt=null,releaseAt=null,releaseSize=12;
 const trailLife=620,trailLimit=280;
 const patternCanvas=document.createElement('canvas');patternCanvas.width=patternCanvas.height=160;
 const p=patternCanvas.getContext('2d'),data=p.createImageData(160,160);
 let seed=543823;for(let i=0;i<data.data.length;i+=4){seed=(1664525*seed+1013904223)>>>0;const shade=(seed>>>29)&1?255:0;data.data[i]=data.data[i+1]=data.data[i+2]=shade;data.data[i+3]=(seed>>>24)%22;}p.putImageData(data,0,0);
 function size(){
  w=innerWidth;h=innerHeight;ratio=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
  paper.width=w;paper.height=h;grain.fillStyle=grain.createPattern(patternCanvas,'repeat');grain.fillRect(0,0,w,h);
 }
 function clear(){ctx.clearRect(0,0,w,h);document.documentElement.classList.remove('drafting-pointer')}
 function stop(){visible=false;region=null;trail=[];tapAt=releaseAt=null;down=false;releaseSize=12;if(frame)cancelAnimationFrame(frame);frame=0;clear()}
 function draw(){
  frame=0;ctx.clearRect(0,0,w,h);if(!visible)return;
  const dark=!document.body.classList.contains('light'),accent=dark?'#ff754d':'#e54825',ink=dark?'#e4e3d8':'#34332e';
  if(region){const r=region.getBoundingClientRect();if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom){
   ctx.save();ctx.beginPath();ctx.rect(r.left,r.top,r.width,r.height);ctx.clip();ctx.strokeStyle=dark?'rgba(220,222,210,.23)':'rgba(38,38,30,.22)';ctx.lineWidth=.8;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(r.left,y+.5);ctx.lineTo(r.right,y+.5);ctx.moveTo(x+.5,r.top);ctx.lineTo(x+.5,r.bottom);ctx.stroke();ctx.restore();
   ctx.fillStyle=ink;ctx.font='10px ui-monospace,monospace';const label='['+Math.round(x-r.left)+','+Math.round(y-r.top)+']';ctx.fillText(label,Math.min(w-84,x+12),Math.min(h-9,y+19));
  }}
  const now=performance.now();while(trail.length>1&&now-trail[1].t>trailLife)trail.shift();
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  for(let i=1;i<trail.length;i++){
   const a=trail[i-1],b=trail[i],before=trail[Math.max(0,i-2)],after=trail[Math.min(trail.length-1,i+1)],fade=Math.max(0,1-(now-(a.t+b.t)/2)/trailLife);
   if(!fade)continue;
   // A tapered, curved graphite-like stroke preserves the actual pointer path.
   ctx.strokeStyle=dark?'rgba(255,145,100,'+(fade*.54)+')':'rgba(201,72,43,'+(fade*.52)+')';
   ctx.lineWidth=.38+fade*.82;ctx.beginPath();ctx.moveTo(a.x,a.y);
   ctx.bezierCurveTo(a.x+(b.x-before.x)*.14,a.y+(b.y-before.y)*.14,b.x-(after.x-a.x)*.14,b.y-(after.y-a.y)*.14,b.x,b.y);ctx.stroke();
  }
  ctx.restore();
  // Heron-style press feedback: a compact outline remains attached to the
  // square pointer, expands only slightly during the press, and fades inward.
  // Unlike a ripple, it never leaves a detached mark on the page.
  const pressedSize=elapsed=>12+7.2*(1-Math.exp(-Math.max(0,elapsed)/75));
  if(tapAt!==null){
   let size,opacity,border;
   if(down){size=pressedSize(now-tapAt);opacity=1;border=1}
   else{
    const elapsed=now-releaseAt,fade=Math.exp(-elapsed/95);
    size=10+(releaseSize-10)*fade;opacity=.6*fade;border=Math.exp(-elapsed/42);
    if(opacity<.025)tapAt=releaseAt=null;
   }
   if(tapAt!==null){
    ctx.save();
    ctx.fillStyle=dark?'#b5b5b0':'#67675e';ctx.globalAlpha=.07*opacity;
    ctx.fillRect(x-size/2,y-size/2,size,size);
    ctx.strokeStyle=dark?'#f5b39f':'#f08a70';ctx.lineWidth=1;
    ctx.globalAlpha=.88*border;ctx.strokeRect(x-size/2,y-size/2,size,size);
    ctx.restore();
   }
  }
  ctx.fillStyle=accent;ctx.fillRect(Math.round(x-4),Math.round(y-4),8,8);
  const trailActive=trail.length>1&&now-trail[trail.length-1].t<trailLife;
  if(!trailActive&&trail.length>1)trail=trail.slice(-1);
  if(trailActive||(tapAt!==null&&(!down||now-tapAt<450)))frame=requestAnimationFrame(draw);
 }
 function move(e){
  if(!pointerMedia.matches||motion.matches||e.pointerType==='touch'||e.target.closest('input,select,textarea,[contenteditable],dialog')){stop();return}
  x=e.clientX;y=e.clientY;if(!visible){trail=[];visible=true}
  const now=performance.now(),points=e.getCoalescedEvents?.()||[];
  for(const sample of [...points,e]){
   const px=sample.clientX,py=sample.clientY,prev=trail.at(-1);
   if(prev&&now-prev.t>trailLife)trail=[];
   if(!trail.length||Math.hypot(px-trail.at(-1).x,py-trail.at(-1).y)>=1)trail.push({x:px,y:py,t:now});
  }
  let length=0;for(let i=trail.length-1;i>0;i--){length+=Math.hypot(trail[i].x-trail[i-1].x,trail[i].y-trail[i-1].y);if(length>trailLimit){trail=trail.slice(i-1);break}}
  if(trail.length>70)trail=trail.slice(-70);
  region=e.target.closest('.draft-surface');document.documentElement.classList.add('drafting-pointer');
  if(!frame)frame=requestAnimationFrame(draw);
 }
 function redraw(){if(visible&&!frame)frame=requestAnimationFrame(draw)}
 function press(e){
  if(e.button!==0||!pointerMedia.matches||motion.matches||e.pointerType==='touch'||e.target.closest('input,select,textarea,[contenteditable],dialog'))return;
  move(e);down=true;tapAt=performance.now();releaseAt=null;redraw();
 }
 function release(){if(!down)return;down=false;releaseAt=performance.now();releaseSize=12+7.2*(1-Math.exp(-Math.max(0,releaseAt-tapAt)/75));redraw()}
 size();addEventListener('resize',()=>{size();redraw()});document.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerdown',press,{passive:true});document.addEventListener('pointerup',release,{passive:true});document.addEventListener('pointercancel',release,{passive:true});
 document.documentElement.addEventListener('pointerleave',stop);addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 addEventListener('scroll',redraw,{passive:true});motion.addEventListener('change',stop);pointerMedia.addEventListener('change',stop);
 $('theme').addEventListener('click',redraw);
})();

// A single themed date/time editor, shared by capture, editing and planning.
function minimumEnd(value){const d=new Date(value);return Number.isFinite(+d)?new Date(+d+60000):null}
function refreshDatePickers(){
 for(const input of document.querySelectorAll('input[type="datetime-local"]')){
  const trigger=document.getElementById(input.id+'-picker');if(!trigger)continue;
  const value=input.value,d=value?new Date(value):null;
  const valid=d&&Number.isFinite(+d),date=valid?d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):'Choose date';
  const inline=trigger.closest('.dp-inline'),full=valid?date+' · '+timeText(d):'Choose date & time';
  trigger.querySelector('.dp-value').textContent=inline?date:full;
  trigger.classList.toggle('dp-empty',!valid);trigger.setAttribute('aria-invalid',input.getAttribute('aria-invalid')||'false');
  trigger.setAttribute('aria-label',trigger.dataset.label+': '+full);
  if(inline){for(const spin of inline.querySelectorAll('.dp-spin')){const u=spin.dataset.unit,n=valid?spinValue(d,u):null;spin.querySelector('.dp-spin-value').textContent=valid?spinText(d,u):u==='year'?'----':u==='month'?'---':'--';if(n===null)spin.removeAttribute('aria-valuenow');else spin.setAttribute('aria-valuenow',String(n));if(u==='day'&&valid)spin.setAttribute('aria-valuemax',String(new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));spin.setAttribute('aria-valuetext',valid?spinText(d,u):'Not set')}}
 }
}
function shiftedDateTime(value,steps,unit,minimum=null){
 const d=new Date(value);if(!Number.isFinite(+d)||!Number.isInteger(steps))return null;
 let year=d.getFullYear(),month=d.getMonth(),day=d.getDate(),hour=d.getHours(),minute=d.getMinutes();
 const wrap=(n,count)=>((n%count)+count)%count;
 const daysIn=(y,m)=>new Date(y,m+1,0).getDate();
 // Every wheel has its own range. Crossing its edge never carries into another field.
 switch(unit){
  case 'minute':minute=wrap(minute+steps,60);break;
  case 'hour':hour=wrap(hour+steps,24);break;
  case 'day':day=1+wrap(day-1+steps,daysIn(year,month));break;
  case 'month':month=wrap(month+steps,12);day=Math.min(day,daysIn(year,month));break;
  case 'year':year+=steps;if(year<1900||year>9999)return null;day=Math.min(day,daysIn(year,month));break;
  default:return null;
 }
 if(year<1900||year>9999)return null;
 const next=new Date(year,month,day,hour,minute,0,0);
 // Reject invalid local times and blocked end times instead of changing other wheels.
 if(next.getFullYear()!==year||next.getMonth()!==month||next.getDate()!==day||next.getHours()!==hour||next.getMinutes()!==minute||minimum&&+next<+minimum)return null;
 return next;
}
function spinValue(d,u){return {day:d.getDate(),month:d.getMonth()+1,year:d.getFullYear(),hour:d.getHours(),minute:d.getMinutes()}[u]}
function spinText(d,u){return u==='month'?d.toLocaleDateString('en-GB',{month:'short'}):String(spinValue(d,u)).padStart(u==='year'?4:2,'0')}
let activeWheel=null,wheelTimeout=0,wheelAnimation=null;
function hideTimeWheel(){clearTimeout(wheelTimeout);if(!activeWheel)return;wheelAnimation?.cancel();wheelAnimation=null;activeWheel.closest('.dp-inline')?.classList.remove('has-active-wheel');activeWheel.classList.remove('is-rolling');activeWheel.querySelector('.dp-wheel-rotor').replaceChildren();activeWheel=null}
function showTimeWheel(spin,input,d,unit,steps,minimum){
 if(activeWheel!==spin)hideTimeWheel();clearTimeout(wheelTimeout);activeWheel=spin;
 const rotor=spin.querySelector('.dp-wheel-rotor');wheelAnimation?.cancel();rotor.replaceChildren();
 for(let i=-3;i<=3;i++){
  const item=shiftedDateTime(localValue(d),i,unit),row=el('span',item?spinText(item,unit):'·','dp-wheel-row');
  row.style.setProperty('--wheel-angle',(-i*24)+'deg');row.style.setProperty('--wheel-opacity',i===0?'1':String(Math.max(.12,.78-Math.abs(i)*.18)));
  if(i===0)row.classList.add('wheel-selected');if(!item||(minimum&&+item<+minimum))row.classList.add('wheel-blocked');rotor.append(row)
 }
 spin.closest('.dp-inline').classList.add('has-active-wheel');spin.classList.add('is-rolling');
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&steps){wheelAnimation=rotor.animate([{transform:'rotateX('+(-Math.sign(steps)*24*Math.min(2,Math.abs(steps)))+'deg)'},{transform:'rotateX(0deg)'}],{duration:340,easing:'cubic-bezier(.22,.72,.25,1)'})}
 wheelTimeout=setTimeout(hideTimeWheel,1800);
}
window.addEventListener('blur',hideTimeWheel);window.addEventListener('resize',hideTimeWheel);window.addEventListener('scroll',hideTimeWheel,{passive:true});
function addInlineTime(input,trigger){
 const wrapper=el('div',undefined,'dp-inline');trigger.before(wrapper);wrapper.append(trigger);
 const group=el('div',undefined,'dp-inline-time'),dateGroup=el('div',undefined,'dp-inline-date'),label=input.id==='date'?'Start':'End';
 const makeSpin=unit=>{
  const spin=el('span',undefined,'dp-spin');spin.append(el('span','--','dp-spin-value'));const reel=el('span',undefined,'dp-wheel-window');reel.setAttribute('aria-hidden','true');reel.append(el('span',undefined,'dp-wheel-rotor'));spin.append(reel);spin.dataset.unit=unit;spin.tabIndex=0;spin.setAttribute('role','spinbutton');spin.setAttribute('aria-label',label+' '+unit);spin.setAttribute('aria-valuemin',unit==='year'?'1900':unit==='day'||unit==='month'?'1':'0');spin.setAttribute('aria-valuemax',{year:'9999',month:'12',day:'31',hour:'23',minute:'59'}[unit]);spin.setAttribute('aria-description','Scroll vertically or use up/down arrow keys to adjust '+unit);
  let accumulator=0,lastWheel=0,touchY=null;
  function adjust(steps){const min=input.id==='end'?minimumEnd($('date').value):null;const base=input.value||localValue(min||new Date());const d=shiftedDateTime(base,steps,unit,min);if(!d){const current=new Date(base);if(Number.isFinite(+current))showTimeWheel(spin,input,current,unit,0,min);return}const next=localValue(d);if(next!==input.value){input.value=next;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}showTimeWheel(spin,input,d,unit,steps,min);}
  spin.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.ctrlKey)return;e.preventDefault();if(e.timeStamp-lastWheel>280)accumulator=0;lastWheel=e.timeStamp;accumulator=Math.max(-92,Math.min(92,accumulator-e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?120:1)));let n=Math.trunc(accumulator/46);if(n){accumulator-=n*46;adjust(n)}},{passive:false});
  spin.addEventListener('pointerleave',()=>{accumulator=0;hideTimeWheel()});
  spin.addEventListener('keydown',e=>{const n={ArrowUp:1,ArrowDown:-1,PageUp:5,PageDown:-5}[e.key];if(n!==undefined){e.preventDefault();adjust(n)}else if(e.key==='Enter'){e.preventDefault();trigger.click()}});
  spin.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){touchY=e.clientY;spin.setPointerCapture(e.pointerId)}});
  spin.addEventListener('pointermove',e=>{if(touchY===null)return;const n=Math.trunc((touchY-e.clientY)/28);if(n){adjust(n);touchY-=n*28}});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])spin.addEventListener(name,()=>{touchY=null});
  return spin;
 };
 dateGroup.append(makeSpin('day'),makeSpin('month'),makeSpin('year'));group.append(makeSpin('hour'),el('span',':','dp-inline-colon'),makeSpin('minute'));wrapper.append(dateGroup,group);
}
(function initDatePickers(){
 const dialog=el('section',undefined,'date-picker');dialog.id='date-picker-dialog';dialog.hidden=true;dialog.setAttribute('role','region');dialog.setAttribute('aria-labelledby','dp-title');
 dialog.innerHTML=`<header class="dp-head"><div><h2 id="dp-title">Choose date & time</h2></div><button type="button" class="dp-close" aria-label="Cancel date selection"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><div class="dp-body"><section class="dp-calendar" aria-label="Calendar"><div class="dp-month"><button type="button" data-dp="prev" aria-label="Previous month"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button><div class="dp-month-select"><select id="dp-month" aria-label="Month"></select><input id="dp-year" type="number" min="1900" max="9999" aria-label="Year"></div><button type="button" data-dp="next" aria-label="Next month"><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button></div><div class="dp-weekdays" aria-hidden="true"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div><div class="dp-days" aria-label="Choose day"></div><div class="dp-quick"><button type="button" data-dp="today">Today</button><button type="button" data-dp="tomorrow">Tomorrow</button></div></section><section class="dp-time"><span class="dp-kicker">LOCAL TIME · 24H</span><div class="dp-clock"><label><span>HOUR</span><select id="dp-hour" aria-label="Hour, 00 to 23"></select></label><b aria-hidden="true">:</b><label><span>MIN</span><select id="dp-minute" aria-label="Minute, 00 to 59"></select></label></div><div class="dp-time-actions"><button type="button" data-dp="now">Use current time</button></div><div class="dp-preview" aria-live="polite"><span class="dp-kicker">SELECTED</span><strong id="dp-selected"></strong><span id="dp-selected-time"></span></div><p id="dp-error" role="alert" hidden></p></section></div><footer class="dp-footer"><button type="button" data-dp="clear">Clear</button><div><button type="button" data-dp="cancel">Cancel</button><button type="button" class="primary" data-dp="apply">Apply ↗</button></div></footer>`;
 document.body.append(dialog);
 const q=s=>dialog.querySelector(s),month=q('#dp-month'),year=q('#dp-year'),hour=q('#dp-hour'),minute=q('#dp-minute'),days=q('.dp-days'),error=q('#dp-error');
 const labels={date:'Start date & time',end:'End date & time',now:'Plan start date & time'};
 let active=null,trigger=null,selected=null,shown=null;
 const pad=n=>String(n).padStart(2,'0');
 for(let i=0;i<12;i++){const o=el('option',new Date(2024,i,1).toLocaleDateString('en-US',{month:'long'}));o.value=i;month.append(o)}
 for(const [field,n] of [[hour,24],[minute,60]])for(let i=0;i<n;i++){const o=el('option',pad(i));o.value=pad(i);field.append(o)}
 // Keep the native selects as value/validation models only. Every visible
 // choice is an inline, keyboard-accessible list using the calendar's design.
 let activeChoice=null;
 const choices=[];
 function closeChoice(restore=false){
  if(!activeChoice)return;const item=activeChoice;activeChoice=null;
  item.panel.hidden=true;item.button.setAttribute('aria-expanded','false');
  if(restore)item.button.focus({preventScroll:true});
 }
 function syncChoices(){
  for(const {field,button,value,options} of choices){
   const current=field.options[field.selectedIndex];
   value.textContent=current?.textContent||'--';
   button.setAttribute('aria-label',field.getAttribute('aria-label')+': '+value.textContent);
   for(const [index,option] of options.entries()){
    const native=field.options[index],selected=native.value===field.value;
    option.disabled=native.disabled;option.setAttribute('aria-selected',String(selected));
    option.tabIndex=selected&&!option.disabled?0:-1;
   }
  }
 }
 function makeChoice(field,kind,anchor,columns){
  field.hidden=true;field.tabIndex=-1;
  const button=el('button',undefined,'dp-choice-trigger dp-choice-'+kind);button.type='button';
  const value=el('span','--','dp-choice-value'),arrow=el('span','⌄','dp-choice-arrow');arrow.setAttribute('aria-hidden','true');
  button.append(value,arrow);
  button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-expanded','false');
  field.insertAdjacentElement('afterend',button);
  const panel=el('div',undefined,'dp-choice-grid dp-choice-grid-'+kind);panel.id=field.id+'-choices';panel.hidden=true;
  panel.setAttribute('role','listbox');panel.setAttribute('aria-label','Choose '+kind);button.setAttribute('aria-controls',panel.id);
  anchor.append(panel);
  const item={field,button,panel,value,options:[]};choices.push(item);
  for(const native of field.options){
   const option=el('button',native.textContent,'dp-choice-option');
   option.type='button';option.setAttribute('role','option');option.setAttribute('aria-label',native.textContent);option.tabIndex=-1;
   option.addEventListener('click',()=>{if(native.disabled)return;field.value=native.value;closeChoice(true);field.dispatchEvent(new Event('change',{bubbles:true}));syncChoices()});
   panel.append(option);item.options.push(option);
  }
  function openChoice(){
   if(activeChoice===item){closeChoice(true);return}
   closeChoice();syncChoices();activeChoice=item;panel.hidden=false;button.setAttribute('aria-expanded','true');
   const selected=item.options[field.selectedIndex],first=selected&&!selected.disabled?selected:item.options.find(o=>!o.disabled);
   if(first){first.tabIndex=0;first.focus({preventScroll:true});panel.scrollTop=Math.max(0,first.offsetTop-(panel.clientHeight-first.offsetHeight)/2)}
  }
  button.addEventListener('click',openChoice);
  button.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(activeChoice!==item)openChoice()}});
  panel.addEventListener('keydown',e=>{
   const index=item.options.indexOf(e.target);if(index<0)return;
   const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key];
   if(offset===undefined&&!['Home','End'].includes(e.key))return;e.preventDefault();
   let next=e.key==='Home'?0:e.key==='End'?item.options.length-1:index+offset;
   const direction=e.key==='Home'?1:e.key==='End'?-1:Math.sign(offset);
   while(next>=0&&next<item.options.length&&item.options[next].disabled)next+=direction;
   if(next>=0&&next<item.options.length){item.options.forEach(o=>o.tabIndex=-1);item.options[next].tabIndex=0;item.options[next].focus()}
  });
  return button;
 }
 const monthChoice=makeChoice(month,'month',q('.dp-month'),1);
 const hourChoice=makeChoice(hour,'hour',q('.dp-clock'),1);
 const minuteChoice=makeChoice(minute,'minute',q('.dp-clock'),1);
 dialog.addEventListener('pointerdown',e=>{if(activeChoice&&!activeChoice.panel.contains(e.target)&&!activeChoice.button.contains(e.target))closeChoice()});
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeChoice){e.preventDefault();e.stopPropagation();closeChoice(true)}});
 function cleanDate(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate(),12)}
 function lowerBound(){return active?.id==='end'?minimumEnd($('date').value):null}
 function dayAllowed(d){const min=lowerBound();return d.getFullYear()>=1900&&d.getFullYear()<=9999&&(!min||dayKey(d)>=dayKey(min))}
 function monthAllowed(d){const min=lowerBound();return d.getFullYear()>=1900&&d.getFullYear()<=9999&&(!min||d.getFullYear()*12+d.getMonth()>=min.getFullYear()*12+min.getMonth())}
 function selectDay(d){if(!dayAllowed(d))return;selected=cleanDate(d);shown=new Date(d.getFullYear(),d.getMonth(),1,12);draw()}
 function setTime(d){hour.value=pad(d.getHours());minute.value=pad(d.getMinutes());preview()}
 function restrictTime(){const min=lowerBound(),same=min&&dayKey(selected)===dayKey(min),minH=same?min.getHours():0;for(const o of hour.options)o.disabled=Number(o.value)<minH;if(Number(hour.value)<minH||!hour.value)hour.value=pad(minH);const minM=same&&Number(hour.value)===minH?min.getMinutes():0;for(const o of minute.options)o.disabled=Number(o.value)<minM;if(Number(minute.value)<minM||!minute.value)minute.value=pad(minM);const now=new Date(),candidate=new Date(selected);candidate.setHours(now.getHours(),now.getMinutes(),0,0);q('[data-dp="now"]').disabled=!!min&&+candidate<+min}
 function getTime(){const h=Number(hour.value),m=Number(minute.value);return hour.value&&minute.value&&Number.isInteger(h)&&Number.isInteger(m)&&h>=0&&h<=23&&m>=0&&m<=59?{h,m}:null}
 function preview(){if(!selected)return;restrictTime();q('#dp-selected').textContent=selected.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});const t=getTime();q('#dp-selected-time').textContent=t?pad(t.h)+':'+pad(t.m):'Choose a valid time';error.hidden=true;syncChoices()}
 function draw(){
  const min=lowerBound();year.min=min?String(min.getFullYear()):'1900';for(const o of month.options)o.disabled=!monthAllowed(new Date(shown.getFullYear(),Number(o.value),1,12));month.value=shown.getMonth();year.value=shown.getFullYear();q('[data-dp="prev"]').disabled=!monthAllowed(new Date(shown.getFullYear(),shown.getMonth()-1,1,12));q('[data-dp="next"]').disabled=!monthAllowed(new Date(shown.getFullYear(),shown.getMonth()+1,1,12));q('[data-dp="today"]').disabled=!dayAllowed(new Date());q('[data-dp="tomorrow"]').disabled=!dayAllowed(plusDays(new Date(),1));days.replaceChildren();const first=new Date(shown.getFullYear(),shown.getMonth(),1,12),start=plusDays(first,-(first.getDay()+6)%7),today=dayKey(new Date());for(let i=0;i<42;i++){const d=plusDays(start,i),key=dayKey(d),b=el('button',String(d.getDate()),'dp-day');b.type='button';b.dataset.date=key;b.disabled=!dayAllowed(d);b.setAttribute('aria-label',d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}));b.setAttribute('aria-pressed',String(key===dayKey(selected)));b.tabIndex=-1;b.classList.toggle('outside',d.getMonth()!==shown.getMonth());b.classList.toggle('today',key===today);if(key===today)b.setAttribute('aria-current','date');b.addEventListener('click',()=>{selectDay(d);days.querySelector('[data-date="'+key+'"]')?.focus()});days.append(b)}const focusDay=days.querySelector('[aria-pressed="true"]:not(:disabled)')||days.querySelector('.dp-day:not(.outside):not(:disabled)');if(focusDay)focusDay.tabIndex=0;preview()}
 function changeMonth(n){const d=new Date(shown.getFullYear(),shown.getMonth()+n,1,12);if(monthAllowed(d)){shown=d;draw()}}
 function apply(clear=false){if(!clear){const t=getTime();if(!t){error.textContent='Choose a valid time.';error.hidden=false;hourChoice.focus();return}const d=new Date(selected);d.setHours(t.h,t.m,0,0);const min=lowerBound();if(min&&+d<+min){error.textContent='End time must be after start time.';error.hidden=false;return}if(d.getHours()!==t.h||d.getMinutes()!==t.m){error.textContent='That local time is unavailable. Choose another time.';error.hidden=false;return}active.value=localValue(d)}else if(active.id==='end'){active.value=''}else return;active.dispatchEvent(new Event('input',{bubbles:true}));active.dispatchEvent(new Event('change',{bubbles:true}));refreshDatePickers();close()}
 function close(restore=true){closeChoice();if(dialog.hidden)return;dialog.hidden=true;document.body.append(dialog);const previous=trigger;previous?.setAttribute('aria-expanded','false');trigger=null;active=null;if(restore)previous?.focus({preventScroll:true})}
 function open(input,b){hideTimeWheel();if(trigger===b&&!dialog.hidden){close();return}close(false);active=input;trigger=b;let d=input.value?new Date(input.value):new Date($('date').value||Date.now());const min=lowerBound();if(min&&(!input.value||+d<+min))d=new Date(+min);if(Number.isNaN(+d))return;selected=cleanDate(d);shown=new Date(d.getFullYear(),d.getMonth(),1,12);q('#dp-title').textContent=labels[input.id];q('[data-dp="clear"]').hidden=input.id!=='end';setTime(d);draw();input.closest('label').insertAdjacentElement('afterend',dialog);dialog.hidden=false;b.setAttribute('aria-expanded','true');days.querySelector('[aria-pressed="true"]').focus({preventScroll:true});dialog.scrollIntoView({block:'nearest',behavior:'instant'})}
 for(const input of document.querySelectorAll('input[type="datetime-local"]')){const b=el('button',undefined,'dp-trigger');b.id=input.id+'-picker';b.type='button';b.dataset.label=labels[input.id];b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',dialog.id);if(input.hasAttribute('aria-describedby'))b.setAttribute('aria-describedby',input.getAttribute('aria-describedby'));b.innerHTML='<span class="dp-value"></span><svg viewBox="0 0 24 24" aria-hidden="true">'+icons.calendar+'</svg>';input.hidden=true;input.tabIndex=-1;input.insertAdjacentElement('afterend',b);if(input.id==='date'||input.id==='end')addInlineTime(input,b);b.addEventListener('click',()=>open(input,b));input.addEventListener('change',refreshDatePickers)}
 dialog.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;switch(b.dataset.dp){case 'prev':changeMonth(-1);break;case 'next':changeMonth(1);break;case 'today':selectDay(new Date());break;case 'tomorrow':selectDay(plusDays(new Date(),1));break;case 'now':setTime(new Date());break;case 'clear':apply(true);break;case 'apply':apply();break;case 'cancel':close();break}});
 q('.dp-close').addEventListener('click',()=>close());
 document.addEventListener('pointerdown',e=>{if(!dialog.hidden&&!dialog.contains(e.target)&&!trigger?.contains(e.target))close(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.hidden){e.preventDefault();close()}});
 for(const b of document.querySelectorAll('[data-view],#new-event,#cancel-edit'))b.addEventListener('click',()=>close(false));
 $('event-form').addEventListener('submit',()=>close(false));
 month.addEventListener('change',()=>{const d=new Date(shown.getFullYear(),Number(month.value),1,12);if(monthAllowed(d))shown=d;draw()});year.addEventListener('change',()=>{const y=Number(year.value),min=lowerBound();if(Number.isInteger(y)&&y>=Number(year.min)&&y<=9999){shown=new Date(y,min&&y===min.getFullYear()?Math.max(shown.getMonth(),min.getMonth()):shown.getMonth(),1,12);draw()}else year.value=shown.getFullYear()});
 for(const field of [hour,minute])field.addEventListener('change',preview);
 dialog.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input,select')){e.preventDefault();if(e.target===year)year.dispatchEvent(new Event('change'))}});
 days.addEventListener('keydown',e=>{const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(offset===undefined)return;const b=e.target.closest('[data-date]');if(!b)return;e.preventDefault();const d=plusDays(new Date(b.dataset.date+'T12:00:00'),offset);if(!dayAllowed(d))return;selectDay(d);days.querySelector('[data-date="'+dayKey(d)+'"]')?.focus()});
 refreshDatePickers();
})();

// Daily timeline model: clip intervals to the displayed day and allocate visible lanes.
function midnight(d){const a=new Date(d);a.setHours(0,0,0,0);return a}
function wallMinute(t,start,end){if(t<=+start)return 0;if(t>=+end)return 1440;const d=new Date(t);return d.getHours()*60+d.getMinutes()+d.getSeconds()/60}
function timelineSegments(records,day){
 const start=midnight(day),end=plusDays(start,1),items=[];
 for(const e of records){if(e.status==='deleted'||!onDay(e,start))continue;const a=eventStart(e),b=eventEnd(e),point=a===b,from=wallMinute(a,start,end),to=point?from:Math.max(from,wallMinute(b,start,end));items.push({e,from,to,point,continuesBefore:a<+start,continuesAfter:b>+end})}
 items.sort((a,b)=>a.from-b.from||b.to-a.to||a.e.id.localeCompare(b.e.id));
 // Give even coincident deadlines distinct hit targets; longer lines keep their exact end.
 const lanes=[];for(const item of items){const lane=lanes.findIndex(until=>until<=item.from);item.lane=lane===-1?lanes.length:lane;lanes[item.lane]=Math.max(item.to,item.from+28)}
 return {items,lanes:Math.max(1,lanes.length)}
}
function timelineMinuteAt(clientX,left,width){
 return width>0?Math.max(0,Math.min(1440,Math.round((clientX-left)/width*1440))):0;
}
function timelineMinuteLabel(minute){return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')}
function timelineInspect(e){
 $('tl-inspect-label').textContent=e?((e.category||'Deadline')+' · '+(e.status==='completed'?'Completed':isOverdue(e)?'Overdue':'Scheduled')):'EVENT DETAILS';
 $('tl-inspect-title').textContent=e?e.title:'Hover or select an event';
 $('tl-inspect-meta').textContent=e?[new Date(e.date).toLocaleDateString([], {month:'short',day:'numeric'}),rangeText(e),eventEnd(e)>eventStart(e)?durationLabel(eventEnd(e)-eventStart(e)):'Single deadline',e.location||''].filter(Boolean).join(' · '):'Start and end times appear here.';
}
function timelineWeekSummary(){const active=events.filter(e=>e.status==='active'),start=timelineStripWeek,end=plusDays(start,7),last=plusDays(start,6);$('tl-range').textContent=start.toLocaleDateString([], {month:'short',day:'numeric'})+' – '+last.toLocaleDateString([], {month:'short',day:'numeric',year:'numeric'});const count=active.filter(e=>eventStart(e)<+end&&(eventEnd(e)>+start||eventStart(e)>=+start)).length,hours=active.reduce((sum,e)=>sum+scheduledMs(e,start,end),0);$('tl-week-summary').textContent=count+' scheduled this week';$('tl-week-hours').textContent=hours?durationLabel(hours)+' booked':'No timed blocks'}
function renderTimelineStrip(){
 const box=$('tl-week'),focusDay=document.activeElement?.dataset?.timelineDay,active=events.filter(e=>e.status==='active'),today=dayKey(new Date());
 if(!timelineStripWeek)timelineStripWeek=startOfWeek(timelineDay);clearTimeout(timelineStripTimer);box.replaceChildren();timelineStripStart=plusDays(timelineStripWeek,-14);
 for(let i=0;i<35;i++){const d=plusDays(timelineStripStart,i),key=dayKey(d),count=active.filter(e=>onDay(e,d)).length,b=el('button',undefined,'week-day');b.type='button';b.dataset.timelineDay=key;b.setAttribute('aria-pressed',String(key===dayKey(timelineDay)));b.setAttribute('aria-label',d.toLocaleDateString([], {weekday:'long',month:'long',day:'numeric',year:'numeric'})+', '+count+' event'+(count===1?'':'s'));if(key===today)b.classList.add('today');if(count)b.classList.add('has-events');b.append(el('span',d.toLocaleDateString([], {weekday:'short'}),'weekday'),el('strong',String(d.getDate()),'day-number'),el('span',count?count+' event'+(count===1?'':'s'):'Free','day-load'));const booked=active.reduce((sum,e)=>sum+scheduledMs(e,d,plusDays(d,1)),0),bar=el('progress',undefined,'day-capacity');bar.max=+plusDays(d,1)-+d;bar.value=Math.min(bar.max,booked);bar.setAttribute('aria-label',booked?durationLabel(booked)+' booked':'No timed blocks');b.append(bar);b.addEventListener('click',()=>{timelineDay=d;renderTimeline();box.querySelector('[data-timeline-day="'+key+'"]')?.focus({preventScroll:true});$('tl-scroll').scrollLeft=0});b.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();(e.key==='ArrowRight'?b.nextElementSibling:b.previousElementSibling)?.focus()}});box.append(b)}
 if(box.clientWidth)box.scrollLeft=14*stripStep(box);if(focusDay)box.querySelector('[data-timeline-day="'+focusDay+'"]')?.focus({preventScroll:true});timelineWeekSummary();
}
function updateTimelineNow(){const d=new Date(),marker=$('tl-now');if(!marker)return;const today=dayKey(d)===dayKey(timelineDay);marker.hidden=!today;$('tl-jump').disabled=!today;if(today){marker.style.left=((d.getHours()*60+d.getMinutes()+d.getSeconds()/60)/1440*100)+'%';$('tl-now-time').textContent=timeText(d)}}
function bindTimelineEvent(b,e){b.type='button';b.setAttribute('aria-label',e.title+' · '+rangeText(e)+' · '+(e.status==='completed'?'Completed':'Scheduled')+' · View details');b.addEventListener('pointerenter',ev=>{timelineInspect(e);if(ev.pointerType!=='touch')showTimelineTip(e,ev)});b.addEventListener('pointermove',ev=>{if(ev.pointerType!=='touch')positionTimelineTip(ev)});b.addEventListener('focus',()=>timelineInspect(e));b.addEventListener('pointerleave',()=>{hideTimelineTip();if(document.activeElement!==b)timelineInspect(null)});b.addEventListener('blur',()=>timelineInspect(null));b.addEventListener('click',()=>{hideTimelineTip();showEvent(e)})}
function renderTimeline(){
 const chart=$('tl-chart'),lines=$('tl-lines'),labels=$('tl-labels'),ruler=$('tl-ruler');if(!chart)return;
 const d=timelineDay,records=events.filter(e=>e.status!=='deleted');
 $('tl-weekday').textContent=d.toLocaleDateString([], {weekday:'short'});$('tl-date').textContent=d.toLocaleDateString([], {day:'numeric',month:'short',year:'numeric'});
 $('tl-zone').textContent=new Intl.DateTimeFormat([], {timeZoneName:'short'}).formatToParts(d).find(p=>p.type==='timeZoneName')?.value||'Local time';renderTimelineStrip();
 if(!ruler.childElementCount){for(let h=0;h<=24;h++){const label=el('span',String(h).padStart(2,'0'),'tl-hour');label.style.left=(h/24*100)+'%';ruler.append(label)}}
 const {items}=timelineSegments(records,d);$('tl-count').textContent=items.length+' event'+(items.length===1?'':'s');$('tl-empty').hidden=items.length!==0;lines.replaceChildren();labels.replaceChildren();hideTimelineTip();timelineInspect(null);
 for(const [i,item] of items.entries()){const {e,from,to,point,continuesBefore,continuesAfter}=item,label=el('button',undefined,'tl-layer-label'),row=el('div',undefined,'tl-layer'),b=el('button',undefined,'tl-event');label.append(el('span','EVENT '+String(i+1).padStart(2,'0'),'tl-layer-num'),el('strong',e.title),el('span',rangeText(e),'tl-layer-time'));label.classList.toggle('tl-completed-label',e.status==='completed');bindTimelineEvent(label,e);labels.append(label);
  b.classList.toggle('tl-point',point);b.classList.toggle('tl-completed',e.status==='completed');b.classList.toggle('tl-cross-before',continuesBefore);b.classList.toggle('tl-cross-after',continuesAfter);b.style.setProperty('--tl-left',(from/1440*100)+'%');b.style.setProperty('--tl-width',((to-from)/1440*100)+'%');const line=el('span',undefined,'tl-event-line');line.setAttribute('aria-hidden','true');b.append(line);bindTimelineEvent(b,e);row.append(b);lines.append(row)
 }
 if(!items.length){labels.append(el('div','No events','tl-no-layer'));lines.append(el('div',undefined,'tl-layer tl-layer-empty'))}updateTimelineNow();
}
function hideTimelineTip(){const tip=$('tl-tip');if(tip)tip.hidden=true}
function positionTimelineTip(ev){const tip=$('tl-tip');if(!tip||tip.hidden)return;const r=tip.getBoundingClientRect();const x=Math.max(8,Math.min(innerWidth-r.width-8,ev.clientX+18));const y=Math.max(8,Math.min(innerHeight-r.height-8,ev.clientY+18));tip.style.left=x+'px';tip.style.top=y+'px'}
function showTimelineTip(e,ev){const tip=$('tl-tip');tip.replaceChildren(el('span',(e.category||'Deadline')+' · '+(e.status==='completed'?'Completed':'Scheduled'),'tl-tip-kicker'),el('strong',e.title),el('span',new Date(e.date).toLocaleDateString([], {month:'short',day:'numeric'})+' · '+rangeText(e)),el('span',eventEnd(e)>eventStart(e)?durationLabel(eventEnd(e)-eventStart(e)):'Single deadline'));if(e.location)tip.append(el('span',e.location));tip.hidden=false;positionTimelineTip(ev)}
(function initTimelineProbe(){
 const axis=document.querySelector('.tl-axis'),chart=$('tl-chart'),scroll=$('tl-scroll'),labels=document.querySelector('.tl-labels');
 const guide=el('div',undefined,'tl-probe');guide.setAttribute('aria-hidden','true');guide.hidden=true;
 const vertical=el('span',undefined,'tl-probe-v'),horizontal=el('span',undefined,'tl-probe-h'),badge=el('span',undefined,'tl-probe-label');
 guide.append(vertical,horizontal,badge);axis.append(guide);
 const fine=matchMedia('(hover:hover) and (pointer:fine)');let pointer=null;
 function hide(){guide.hidden=true;axis.classList.remove('is-time-probing');pointer=null}
 function draw(){
  if(!pointer||!fine.matches||view!=='timeline')return hide();
  const r=chart.getBoundingClientRect(),a=axis.getBoundingClientRect(),sc=scroll.getBoundingClientRect(),lb=labels.getBoundingClientRect();
  const x=pointer.x,y=pointer.y,visibleLeft=Math.max(a.left,sc.left,lb.right),visibleRight=Math.min(a.right,sc.right),visibleTop=Math.max(a.top,sc.top),visibleBottom=Math.min(a.bottom,sc.bottom);
  if(x<visibleLeft||x>visibleRight||y<visibleTop||y>visibleBottom||!r.width)return hide();
  const minute=timelineMinuteAt(x,r.left,r.width);
  guide.hidden=false;axis.classList.add('is-time-probing');badge.textContent=timelineMinuteLabel(minute);
  const relX=x-a.left,relY=y-a.top;
  vertical.style.left=relX+'px';horizontal.style.top=relY+'px';
  const badgeWidth=badge.getBoundingClientRect().width,badgeHeight=badge.getBoundingClientRect().height;
  badge.style.left=Math.max(visibleLeft-a.left+3,Math.min(visibleRight-a.left-badgeWidth-3,relX+10))+'px';
  badge.style.top=Math.max(visibleTop-a.top+3,Math.min(visibleBottom-a.top-badgeHeight-3,relY-badgeHeight-9))+'px';
 }
 function move(e){if(e.pointerType==='touch'||!fine.matches)return hide();pointer={x:e.clientX,y:e.clientY};draw()}
 axis.addEventListener('pointerenter',move,{passive:true});axis.addEventListener('pointermove',move,{passive:true});axis.addEventListener('pointerleave',hide,{passive:true});
 scroll.addEventListener('scroll',draw,{passive:true});window.addEventListener('scroll',draw,{passive:true});window.addEventListener('resize',draw);window.addEventListener('blur',hide);fine.addEventListener('change',hide);
 for(const b of document.querySelectorAll('[data-view]'))b.addEventListener('click',hide);
})();
(function initTimeline(){
 const tip=el('div',undefined,'tl-tip');tip.id='tl-tip';tip.hidden=true;tip.setAttribute('aria-hidden','true');document.body.append(tip);$('tl-scroll').addEventListener('scroll',hideTimelineTip,{passive:true});window.addEventListener('scroll',hideTimelineTip,{passive:true});
 const showDay=d=>{timelineDay=midnight(d);if(!timelineStripWeek||+timelineDay<+timelineStripWeek||+timelineDay>=+plusDays(timelineStripWeek,7))timelineStripWeek=startOfWeek(timelineDay);renderTimeline();$('tl-scroll').scrollLeft=0};
 $('tl-week-today').addEventListener('click',()=>{timelineStripWeek=startOfWeek(new Date());showDay(new Date())});
 for(const [id,n] of [['tl-week-prev',-7],['tl-week-next',7]])$(id).addEventListener('click',()=>{timelineStripWeek=plusDays(timelineStripWeek,n);renderTimelineStrip()});
 $('tl-week').addEventListener('scroll',()=>{if(view!=='timeline'||!timelineStripStart)return;clearTimeout(timelineStripTimer);timelineStripTimer=setTimeout(()=>{const box=$('tl-week'),step=stripStep(box);if(!step||!box.clientWidth)return;const i=Math.round(box.scrollLeft/step),next=plusDays(timelineStripStart,i);if(dayKey(next)!==dayKey(timelineStripWeek)){timelineStripWeek=next;timelineWeekSummary()}if(i<2||i>26)renderTimelineStrip()},100)},{passive:true});
 $('tl-show-all').addEventListener('click',()=>{selectedDay=null;filter='all';$('search').value='';setView('schedule');render()});
 $('tl-jump').addEventListener('click',()=>{if($('tl-now').hidden)return;const scroll=$('tl-scroll'),marker=$('tl-now');scroll.scrollTo({left:Math.max(0,marker.offsetLeft-100),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});
})();

// Four architectural sheet edges close in, change the destination, and open again.
let routeBusy=false;
const routeCurtain=el('div',undefined,'route-curtain');routeCurtain.setAttribute('aria-hidden','true');routeCurtain.hidden=true;
for(const side of ['left','right','top','bottom'])routeCurtain.append(el('span',undefined,'route-pane route-'+side));
const routeDetail=el('div',undefined,'route-detail');
routeDetail.innerHTML='<div class="route-registration"><i></i><i></i><i></i><i></i></div><div class="route-stamp"><span class="route-stamp-kicker">DP / NAVIGATION</span><div class="route-stamp-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="100" d="M12 2 22 8v9l-10 5L2 17V8Zm0 0v10m10-4-10 6L2 8m10 6v8M7 5l10 6v6"/></svg></div><strong>DEADLINEPILOT</strong><span class="route-stamp-target"></span></div>';
routeCurtain.append(routeDetail);
document.body.append(routeCurtain);
async function routeTransition(change,after=null,destination='WORKSPACE'){
 if(routeBusy)return;hideTimeWheel();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate){routeBusy=true;try{await change()}finally{routeBusy=false;after?.()}return}
 routeBusy=true;routeCurtain.hidden=false;const panes=[...routeCurtain.querySelectorAll('.route-pane')];
 routeDetail.querySelector('.route-stamp-target').textContent=destination;
 const animate=(close)=>{
  const duration=close?720:760;
  const sweep=panes.map((pane,i)=>{const scale=i<2?'scaleX':'scaleY',from=close?0:1,to=close?1:0;return pane.animate([{transform:scale+'('+from+')'},{transform:scale+'('+to+')'}],{duration,easing:close?'cubic-bezier(.67,0,.25,1)':'cubic-bezier(.22,.76,.28,1)',fill:'forwards'}).finished});
  const detail=routeDetail.animate(close?[{opacity:0,offset:0},{opacity:0,offset:.48},{opacity:1,offset:.86},{opacity:1,offset:1}]:[{opacity:1,offset:0},{opacity:0,offset:.29},{opacity:0,offset:1}],{duration,easing:'linear',fill:'forwards'});
  const mark=routeDetail.querySelector('svg path');
  const trace=mark.animate(close?[{strokeDashoffset:100,offset:0},{strokeDashoffset:100,offset:.28},{strokeDashoffset:0,offset:.92},{strokeDashoffset:0,offset:1}]:[{strokeDashoffset:0},{strokeDashoffset:0}],{duration,easing:'ease-out',fill:'forwards'});
  return Promise.all([...sweep,detail.finished,trace.finished]);
 };
 try{await animate(true);try{await change()}finally{await animate(false)}}finally{for(const node of [routeCurtain,...routeCurtain.querySelectorAll('*')])for(const a of node.getAnimations())a.cancel();routeCurtain.hidden=true;routeBusy=false;after?.()}
}
// Keep the original four-pane motion visible. A native modal sits above the curtain,
 // so ask for sign-in only after the reveal, not while the sheets are moving.
for(const b of document.querySelectorAll('[data-footer-view]'))b.addEventListener('click',()=>{
 routeTransition(()=>{if(workspaceReady())setView(b.dataset.footerView);window.scrollTo({top:0,behavior:'instant'})},()=>{if(!workspaceReady())openAccount()},b.classList.contains('footer-cta')?'OPEN WORKSPACE':b.textContent.trim().toUpperCase());
});
$('footer-workspace').addEventListener('click',()=>routeTransition(()=>{},openWorkspace));
// Activate external links when the sheet has closed, not after exposing the old page.
const replayingFooterLinks=new WeakSet();
for(const link of document.querySelectorAll('.site-footer a[href]')){
 link.addEventListener('click',e=>{
  if(replayingFooterLinks.has(link)||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  e.preventDefault();if(routeBusy)return;
  routeTransition(()=>{replayingFooterLinks.add(link);try{link.click()}finally{replayingFooterLinks.delete(link)}},null,link.protocol==='mailto:'?'CONTACT':link.textContent.replace('↗','').trim().toUpperCase());
 });
}

const aboutDialog=$('footer-about-dialog');
$('footer-about').addEventListener('click',()=>routeTransition(()=>{},()=>{aboutDialog.showModal();$('close-footer-about').focus()}));
$('close-footer-about').addEventListener('click',()=>aboutDialog.close());$('footer-about-done').addEventListener('click',()=>{aboutDialog.close();routeTransition(()=>{setView('schedule');window.scrollTo({top:0,behavior:'instant'})})});
aboutDialog.addEventListener('click',e=>{if(e.target===aboutDialog)aboutDialog.close()});
$('footer-subscribe').addEventListener('submit',async e=>{
 const form=e.currentTarget,status=$('footer-subscribe-status'),button=form.querySelector('button');
 if(form.dataset.newsletterAvailable==='external')return;
 e.preventDefault();
 if(form.dataset.newsletterAvailable==='false'){status.textContent='Email subscriptions are not available on the hosted site yet.';return}
 button.disabled=true;status.textContent='Saving your subscription…';
 try{
  const response=await fetch('/api/newsletter/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('footer-email').value.trim(),consent:true})});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'Subscription unavailable.');
  status.textContent=data.message;form.reset();
 }catch(err){status.textContent='Subscription could not be completed. Please try again later.'}
 finally{button.disabled=false}
});
$('footer-year').textContent=new Date().getFullYear();

// The private profile never reads the previous unscoped organizer localStorage key.
// The authenticated Mac workspace migrates once to this same account in Firebase.
const accountDialog=$('account-dialog'),signoutConfirm=$('account-signout-confirm'),accountService=window.DeadlinePilotAuth;
function accountText(message=''){
 $('account-feedback').textContent=message;
 $('account-tile').classList.toggle('is-connected',accountReady);
 $('account-tile').setAttribute('aria-label',accountReady?'Open your account':'Sign in with Google');
 $('account-name').textContent=accountReady?(accountUser.displayName||'Google account'):accountUser?'Account locked':'Sign in with Google';
 $('account-name-reveal').textContent=$('account-name').textContent;
 $('account-email').textContent=accountUser?(accountUser.email||'Google account'):'Local on this device · Sign in to sync';
 $('account-avatar').replaceChildren();
 if(accountUser){$('account-avatar').textContent=(accountUser.displayName||accountUser.email||'G').trim().slice(0,1).toUpperCase()}
 else {$('account-avatar').innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21c0-4 3.5-7 7.5-7s7.5 3 7.5 7"/></svg>'}
 // Display only identity supplied by the active Google session. Clear it on sign-out.
 $('account-profile-details').hidden=!accountUser;
 $('account-profile-name').textContent=accountUser?(accountUser.displayName||'Google account'):'';
 $('account-profile-email').textContent=accountUser?(accountUser.email||'Email unavailable'):'';
 $('account-profile-initial').textContent=accountUser?(accountUser.displayName||accountUser.email||'G').trim().slice(0,1).toUpperCase():'';
 $('account-profile-status').textContent=accountUser?(accountReady?'Connected':'Verification needed'):'';
 $('account-profile-state').setAttribute('data-connected',String(accountReady));
 $('account-profile-workspace').textContent=accountUser?(accountReady?'Private':'Locked'):'';
 $('account-profile-storage').textContent=accountUser?(accountService?.storageLabel||'Cloud sync'):'';
 $('account-retry').textContent=accountReady?'Refresh connection ↻':'Retry connection ↻';
 $('account-description').hidden=accountReady;
 $('account-description').textContent=accountReady?'':accountUser?'Account found, but schedule is locked until verified.':'Google sign-in shares your profile name, email and account identifier with DeadlinePilot. Your local events will be added to the selected account and stored privately in Firebase for access on any device. No Gmail or Google Calendar access is requested.';
 $('account-data-notice').hidden=!!accountUser;
 $('account-delete-data').hidden=!workspaceReady();
 $('account-delete-data').textContent=accountUser?'Delete workspace data':'Delete local workspace data';
 $('storage-caption').textContent=accountUser?(accountReady?'Your schedule syncs privately to your Google account.':'Verifying your private account.'):'Events stay on this device until you sign in.';
 $('workspace-status-label').textContent=accountUser?'Available / private cloud account':'Available / on this device';
 $('workspace-description').textContent=accountUser?'Manage your private schedule and history across devices.':'Manage your schedule on this browser. Sign in with Google to sync across devices.';
 $('workspace-backup-note').textContent='Download a private JSON backup or restore missing events. Existing records are never overwritten. Import only a backup you own. It will be saved '+(accountUser?'to the signed-in account.':'on this device.');
 $('account-live-label').textContent=accountUser?'[ LIVE / ACCOUNT ]':'[ LIVE / WORKSPACE ]';
 $('account-live-mode').textContent=accountUser?'CLOUD':'LOCAL';
 $('account-delete-account').hidden=!accountReady||!accountService?.canDeleteAccount;
 $('account-signin').hidden=!!accountUser;$('account-signout').hidden=!accountUser;$('account-retry').hidden=!accountUser;
 $('account-signin').disabled=!accountService;
}
function openAccount(message=''){accountText(message);if(!accountDialog.open)accountDialog.showModal();$('account-close').focus()}
function setLock(locked){
 document.body.classList.toggle('account-locked',locked);
 for(const id of ['account-overview','account-layout'])$(id).inert=locked;
 // Navigation remains interactive so its original label-roll and hover work.
 // setView() still requires the verified account before exposing a view.
 for(const b of document.querySelectorAll('nav [data-view]'))b.disabled=false;
 $('new-event').disabled=locked;
}
function clearAccount(){
 accountEpoch++;accountReady=false;guestReady=false;guestRaw=null;accountSaving=false;accountRevision=0;events=[];generation++;
 setLock(true);closeToast();$('toast-message').textContent='';$('undo').onclick=null;highlightId=null;hideTimeWheel();$('tl-tip')?.replaceChildren();
 for(const dialog of [$('workspace-dialog'),$('event-dialog'),$('pilot-dialog'),signoutConfirm])if(dialog?.open)dialog.close();
 clearBackupPreview();refreshWorkspaceStats();$('event-dialog-details').replaceChildren();$('event-dialog-actions').replaceChildren();$('event-dialog-title').textContent='';$('event-dialog-category').textContent='';
 $('blocks').replaceChildren();$('conflicts').replaceChildren();for(const key of ['allocated','missing','capacity'])$(key).textContent='0';
 $('state').textContent='Locked';$('search').value='';resetForm();
 selectedDay=null;filter='all';historyFilter='completed';view='schedule';for(const v of ['schedule','history','timeline','plan'])$(v+'-view').hidden=v!==view;for(const b of document.querySelectorAll('[data-view]')){b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-current',b.dataset.view===view?'page':'false')}setDraftHeading('Schedule');$('breadcrumb').textContent='Schedule';$('page-subtitle').textContent='A clear view of what is ahead.';weekStart=startOfWeek(new Date());timelineDay=midnight(new Date());timelineStripWeek=new Date(weekStart);
 hideTimelineTip();$('tl-inspect-title').textContent='No event selected';$('tl-inspect-meta').textContent='Sign in to see your schedule.';
 render();renderTimeline();accountText();
}
async function connectAccount(user){
 clearAccount();accountUser=user;accountText(user?'Verifying your account…':'');
 if(!user){
  try{const guest=readGuest();
   if(guest.owner){accountText('An earlier local transfer is pending. Sign in to the same Google account to finish it.');return}
   guestRaw=guest.raw;events=guest.events;guestReady=true;setLock(false);accountText('Local workspace ready. Sign in to sync.');render();renderTimeline();
  }catch{accountText('Local storage is unavailable. Sign in to use private cloud storage.')}
  return;
 }
 const epoch=accountEpoch;
 try{
  let data=await accountService.read(user);
  if(epoch!==accountEpoch||accountUser!==user)return;
  // Guest storage may be unavailable in a restricted browser; cloud still works without it.
  let guest;try{guest=readGuest()}catch{}
  if(guest?.events.length&&(!guest.owner||guest.owner===user.uid)){
   data=await transferGuest(user,data,epoch);
   if(epoch!==accountEpoch||accountUser!==user)return;
  }
  if(!Number.isInteger(data.revision)||data.revision<0)throw Error('Invalid workspace response.');
  const records=parseWorkspaceBackup(JSON.stringify({format:'deadlinepilot.workspace.v1',events:data.events}));
  accountRevision=data.revision;events=records;accountReady=true;setLock(false);accountText('Private account connected.');render();if(view==='plan')runPlan();if(accountDialog.open)accountDialog.close();
 }catch(err){if(epoch!==accountEpoch)return;accountText(err?.status===401?'Google session could not be verified. Sign out and try again.':'Private storage unavailable. Your schedule remains locked. Retry when connected. Unsynced local events are retained.')}
}
// Sign-out is committed only after the person explicitly chooses Yes.
function requestSignOut(){if(!accountService||!accountUser||signoutConfirm.open)return;signoutConfirm.showModal();$('account-signout-no').focus()}
function cancelSignOut(){if(signoutConfirm.open)signoutConfirm.close();$('account-signout').focus()}
async function confirmSignOut(){
 if(!accountService||!accountUser||!signoutConfirm.open)return;
 signoutConfirm.close();clearAccount();
 try{await accountService.signOut();if(accountUser||!guestReady)await connectAccount(null);if(guestReady)accountText('Signed out. Local workspace is ready.')}
 catch{accountText('Sign-out could not complete; schedule remains locked. Try again.')}
}
$('account-tile').addEventListener('click',()=>{if(accountReady)openAccount();else if(accountUser)openAccount('Retry verification or sign out.');else openAccount()});
$('account-close').addEventListener('click',()=>accountDialog.close());
$('account-signin').addEventListener('click',async()=>{
 if(!accountService||routeBusy)return;
 $('account-signin').disabled=true;accountText('Opening Google sign-in…');$('account-signin').disabled=true;
 try{
  // Finish closing the sheets while this click's browser activation is still live.
  // Keep the page covered while Google is in front; reopen on success or cancellation.
  accountDialog.close();
  await routeTransition(()=>accountService.signIn(),null,'GOOGLE SIGN-IN');
 }catch(error){
  const code=typeof error?.code==='string'&&/^auth\/[a-z-]+$/.test(error.code)?error.code:'auth/unknown';
  console.warn('DeadlinePilot Google sign-in:',code);
  const messages={'auth/operation-not-allowed':'Google sign-in is not enabled in the Firebase project yet.','auth/unauthorized-domain':'This local domain is not authorized for Google sign-in yet.','auth/popup-blocked':'Allow the sign-in popup and try again.','auth/popup-closed-by-user':'Sign-in was cancelled.','auth/network-request-failed':'Google sign-in could not connect. Try again.','auth/configuration-not-found':'Firebase Authentication is not configured yet.','auth/internal-error':'Google could not open the sign-in window. Check popup and cookie settings, then retry.'};
  openAccount(messages[code]||'Google sign-in could not complete ('+code+'). Try again.');
 }finally{if(!accountUser)$('account-signin').disabled=!accountService}
});
$('account-retry').addEventListener('click',()=>{if(accountUser)connectAccount(accountUser)});
$('account-signout').addEventListener('click',requestSignOut);
$('account-signout-no').addEventListener('click',cancelSignOut);
$('account-signout-yes').addEventListener('click',confirmSignOut);
signoutConfirm.addEventListener('click',e=>{if(e.target===signoutConfirm)cancelSignOut()});
$('account-dialog').addEventListener('click',e=>{if(e.target===accountDialog)accountDialog.close()});
setLock(true);accountText(accountService?'':'Google sign-in could not initialize. Refresh after checking your connection.');
if(accountService)accountService.observe(connectAccount);else connectAccount(null);
window.addEventListener('storage',e=>{
 if(e.key!==GUEST_KEY||accountUser||accountSaving)return;
 // Re-read only guest data, never expose any cloud account records on sign-out.
 connectAccount(null);
});

// Information and privacy controls are isolated in the existing dialog style.
const policies={
 privacy:{title:'Privacy policy',sections:[
 ['Operator and contact','DeadlinePilot is maintained by Gaurav Kangale. Questions, access or deletion requests: writtenby.grvua@gmail.com.'],
 ['Google sign-in','Firebase Authentication receives your Google profile name, verified email and account identifier to identify your private workspace. DeadlinePilot does not request Gmail, contacts or Google Calendar permissions. Google manages the sign-in process and may retain authentication records.'],
 ['Your schedule','Event names, dates, times, locations, optional links, notes and status are stored in your private Firebase Firestore workspace, shared between signed-in devices. Existing local preview records migrate once to the same Google account; a private original copy remains on the Mac as a backup. Access is restricted to the authenticated account. Never put sensitive credentials or private meeting passwords in an event.'],
 ['Use and sharing','Guest events are stored in this browser until you sign in. Sign-in adds them to your selected private Google account and removes the local guest copy only after the cloud save succeeds. Schedule data is used to display, edit, organize and export your events. Firebase and Google provide authentication and hosted storage. There is no advertising or analytics integration in this build. Opening an external link takes you to that provider and its own policies. The GRVUA newsletter stores email and consent separately in a private Google Apps Script property store for the live site, or a private SQLite database for the local preview. A confirmation email is sent first and only confirmed addresses receive announcements. Every announcement includes an unsubscribe link.'],
 ['Retention and control','Events remain until you delete them. Deleted history can be restored until permanently deleted. Use your account menu to delete workspace data, or delete your DeadlinePilot account on the hosted service. A downloaded backup is your responsibility and is not removed from your device by account deletion. Your original local migration backup may remain on the Mac and is separate from the synced schedule. Service-provider backup or operational records may remain for their applicable retention periods.'],
 ['Your choices','You can export your schedule, sign out, permanently delete events or erase your workspace. For assistance or additional privacy requests, reach the maintainer at the contact address above.']
 ]},
 terms:{title:'Terms of use',sections:[
 ['Personal planning','DeadlinePilot is a personal scheduling and deadline organization tool. You are responsible for entering accurate dates, time zones, event details and verifying deadlines with their original organizer.'],
 ['Reminders and availability','The countdown and schedule are informational. Notifications, alarms, email reminders and background delivery are not guaranteed; newsletter announcements are separate from event reminders. Network interruptions, device settings, browser closure and maintenance may affect access. Do not rely on DeadlinePilot alone for critical deadlines or emergencies.'],
 ['Accounts and security','Use your own Google account and keep it secure. Do not upload information you lack permission to store, or misuse the service. Your Google account remains governed by Google’s own terms. Sign out when using a shared device.'],
 ['Backups and limitations','The service is provided as available, without a guarantee of uninterrupted availability or that data will never be lost. Export a private backup for important schedules. Deleting an event permanently has no in-app undo. Nothing in these terms limits rights or remedies that cannot lawfully be excluded.'],
 ['Changes and contact','Feature and storage behavior may change. Contact writtenby.grvua@gmail.com for questions or problems.']
 ]},
 storage:{title:'Cookies & storage',sections:[
 ['Essential storage','Firebase Authentication uses browser storage and may use Google authentication cookies or other essential storage for sign-in. Your sign-in is remembered in this browser until you sign out, clear site data, or the session is revoked. Sign out on shared devices.'],
 ['Preferences and event data','Local storage remembers the selected theme and stores guest events until they are synced after sign-in. Clearing browser data also removes unsynced guest events. Schedule data is in Firebase Firestore, shared across devices using the same Google account. The original local migration backup is stored separately on the Mac. No optional advertising or tracking cookies are intentionally used in this build.'],
 ['Control','You can clear site data in your browser to reset preferences and remove the remembered sign-in. Clearing browser data does not erase your Firebase events; use the account deletion controls instead. Google may apply its own cookies when you use its sign-in page.']
 ]}
};
const policyDialog=$('policy-dialog');let policyReturn=null;
function openPolicy(key){const policy=policies[key];if(!policy)return;policyReturn=document.activeElement;$('policy-title').textContent=policy.title;const copy=$('policy-copy');copy.replaceChildren();for(const [heading,text] of policy.sections){copy.append(el('h3',heading),el('p',text))}policyDialog.showModal();$('policy-close').focus()}
for(const button of document.querySelectorAll('[data-policy]'))button.addEventListener('click',()=>openPolicy(button.dataset.policy));
for(const id of ['policy-close','policy-done'])$(id).addEventListener('click',()=>policyDialog.close());
policyDialog.addEventListener('close',()=>{if(policyReturn?.isConnected)policyReturn.focus()});
const eraseDialog=$('erase-dialog');let eraseRequest=null,eraseBusy=false;
function requestErase(kind,id=null){if(!requireAccount()||accountSaving||eraseDialog.open)return;const event=kind==='event'?events.find(e=>e.id===id&&e.status==='deleted'):null;if(kind==='event'&&!event)return;if(kind==='account'&&(!accountReady||!accountService?.canDeleteAccount))return;
 eraseRequest={kind,id,user:accountUser,epoch:accountEpoch};$('erase-title').textContent=kind==='event'?'Delete event permanently?':kind==='account'?'Delete DeadlinePilot account?':'Erase all workspace data?';
 $('erase-description').textContent=kind==='event'?'“'+event.title+'” will be removed permanently. This cannot be undone.':kind==='account'?'This deletes your hosted DeadlinePilot schedule and sign-in identity, not your Google account. You will be asked to authenticate again. Download a backup first if needed.':'All scheduled, completed and deleted events in this workspace will be permanently erased. Your Google account is not deleted. Download a backup first if needed.';
 $('erase-status').textContent='';$('erase-confirm').disabled=false;$('erase-cancel').disabled=false;eraseDialog.showModal();$('erase-cancel').focus();
}
$('account-delete-data').addEventListener('click',()=>requestErase('data'));
$('account-delete-account').addEventListener('click',()=>requestErase('account'));
$('erase-cancel').addEventListener('click',()=>{if(!eraseBusy)eraseDialog.close()});
eraseDialog.addEventListener('cancel',e=>{if(eraseBusy)e.preventDefault()});
eraseDialog.addEventListener('close',()=>{eraseRequest=null;const target=accountDialog.open?$('account-delete-data'):$(view==='history'?'history-heading':'agenda-heading');target?.focus({preventScroll:true})});
$('erase-confirm').addEventListener('click',async()=>{const request=eraseRequest;if(!request||eraseBusy||request.user!==accountUser||request.epoch!==accountEpoch)return;eraseBusy=true;$('erase-confirm').disabled=true;$('erase-cancel').disabled=true;$('erase-status').textContent='Deleting…';
 try{
  if(request.kind==='account'){await accountService.deleteAccount(request.user,accountRevision);eraseDialog.close();await connectAccount(null);accountText('DeadlinePilot account deleted.');accountDialog.close();toast('Account deleted.');return}
  const next=request.kind==='event'?events.filter(e=>e.id!==request.id):[];
  if(!await persist(next))throw Error('Could not delete. Your records have not been changed.');
  eraseDialog.close();if(request.kind==='event')await animateEventExit(request.id);render();if(accountDialog.open)accountDialog.close();refreshWorkspaceStats();toast(request.kind==='event'?'Event permanently deleted.':'Workspace data permanently erased.');
 }catch(err){$('erase-status').textContent=err.message||'Deletion could not be completed.'}finally{eraseBusy=false;$('erase-confirm').disabled=false;$('erase-cancel').disabled=false}
});
// Close destructive confirmation if authentication changes.
accountService?.observe(user=>{if(eraseDialog.open&&user?.uid!==eraseRequest?.user?.uid)eraseDialog.close()});
