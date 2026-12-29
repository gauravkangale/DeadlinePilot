"use strict";
const $ = id => document.getElementById(id);
const tasks = $("tasks");
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function localValue(date){const d=new Date(date.getTime()-date.getTimezoneOffset()*60000);return d.toISOString().slice(0,16)}
function isoLocal(value){const date=new Date(value);if(!Number.isFinite(date.getTime()))throw Error("Choose valid dates");const minutes=-date.getTimezoneOffset();const sign=minutes>=0?"+":"-";const abs=Math.abs(minutes);return localValue(date)+":00"+sign+String(Math.floor(abs/60)).padStart(2,"0")+":"+String(abs%60).padStart(2,"0")}
function input(type,value,description,min,max){const i=el("input");i.type=type;i.value=value;i.setAttribute("aria-label",description);if(min!==undefined)i.min=min;if(max!==undefined)i.max=max;return i}
function row(task={name:"",deadline:localValue(new Date(Date.now()+86400000)),hours:2,priority:3}){
  if(tasks.children.length>=30)return;
  const r=el("div",undefined,"task");const details=el("div",undefined,"details");
  const name=input("text",task.name,"Task name");name.maxLength=100;name.placeholder="Project or task";
  details.append(name,input("datetime-local",task.deadline,"Deadline"));
  const hours=input("number",task.hours,"Estimated hours",1,100);
  const priority=el("select");priority.setAttribute("aria-label","Priority");
  for(let i=5;i>=1;i--){const opt=el("option",String(i));opt.value=i;priority.append(opt)}priority.value=task.priority;
  const remove=el("button","×","remove");remove.setAttribute("aria-label","Remove task");remove.addEventListener("click",()=>{r.remove();invalidate()});
  r.append(details,hours,priority,remove);tasks.append(r);
}
const dateAt=(days,hour)=>{const d=new Date($("now").value);d.setDate(d.getDate()+days);d.setHours(hour,0,0,0);return localValue(d)};
let last=null;
function invalidate(){$("ask").disabled=true;last=null;$("state").textContent="Plan changed"}
function sample(){
  tasks.replaceChildren();$("now").value=localValue(new Date(new Date().setHours(16,0,0,0)));$("hours").value=3;$("days").value=7;
  row({name:"Hack-mas working demo",deadline:dateAt(1,19),hours:7,priority:5});
  row({name:"Project report",deadline:dateAt(2,20),hours:4,priority:4});
  row({name:"Open-source review",deadline:dateAt(4,21),hours:3,priority:3});
  invalidate();
}
function payload(){
 return {now:isoLocal($("now").value),hours:Number($("hours").value),days:Number($("days").value),
  tasks:[...tasks.children].map(r=>{const fields=r.querySelectorAll("input,select");return {name:fields[0].value.trim(),deadline:isoLocal(fields[1].value),hours:Number(fields[2].value),priority:Number(fields[3].value)}})};
}
async function api(path,data){
 const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
 const response=await res.json();if(!res.ok)throw Error(response.error||"Request failed");return response;
}
function display(result){
 const total=result.blocked.reduce((n,t)=>n+t.hours_missing,0);
 $("allocated").textContent=result.allocated_hours;$("missing").textContent=total;$("capacity").textContent=result.capacity_hours;
 $("progress").style.width=(result.capacity_hours?100*result.allocated_hours/result.capacity_hours:0)+"%";
 $("conflicts").replaceChildren();
 for(const b of result.blocked)$("conflicts").append(el("div",b.task+" needs "+b.hours_missing+" more hour"+(b.hours_missing===1?"":"s")+" before its deadline.","conflict"));
 if(!total)$("conflicts").append(el("div","Everything fits your current time budget.","success"));
 $("agenda").replaceChildren();let previous="";
 for(const s of result.schedule){
  const start=new Date(s.start), end=new Date(s.end), date=start.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
  if(date!==previous){$("agenda").append(el("div",date,"day"));previous=date}
  const block=el("div",undefined,"block"), time=el("time",start.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})+" – "+end.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}));
  block.append(time,el("span",s.task));$("agenda").append(block);
 }
 if(!result.schedule.length)$("agenda").append(el("p","No available time blocks before these deadlines."));
 $("state").textContent=total?"Conflict detected":"Plan ready";$("insights").textContent="Ask Cohere for three practical next steps.";
}
$("sample").addEventListener("click",()=>{sample();$("run").click()});
$("add").addEventListener("click",()=>{row();invalidate()});$("tasks").addEventListener("input",invalidate);
for(const id of ["now","hours","days"])$(id).addEventListener("input",invalidate);
$("run").addEventListener("click",async()=>{
 $("run").disabled=true;$("ask").disabled=true;$("state").textContent="Planning";last=null;
 try{const p=payload();const result=await api("/api/plan",p);display(result);if(JSON.stringify(payload())===JSON.stringify(p)){last=p;$("ask").disabled=false}else invalidate()}
 catch(e){$("state").textContent="Check input";$("conflicts").replaceChildren(el("div",e.message,"conflict"))}
 finally{$("run").disabled=false}
});
$("ask").addEventListener("click",async()=>{
 if(!last)return;const current=last;$("ask").disabled=true;$("insights").textContent="Asking Cohere through Sprite connector…";
 try{const result=await api("/api/explain",{...current,explain:true});if(last===current)$("insights").textContent=result.advice+"\n\n"+result.provider+" • Advisory only."}
 catch(e){if(last===current)$("insights").textContent=e.message}
 finally{if(last===current)$("ask").disabled=false}
});
sample();$("run").click();
