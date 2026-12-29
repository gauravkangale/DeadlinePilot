'use strict';
(function(root){
  const HOUR=3600000, DAY=24*HOUR;
  function timestamp(value){
    if(typeof value!=='string'||!/(?:Z|[+-]\d\d:\d\d)$/.test(value))throw Error('Dates must include their timezone offset.');
    const ms=Date.parse(value);if(!Number.isFinite(ms))throw Error('Choose valid dates.');
    return ms;
  }
  function offset(value){
    if(value.endsWith('Z'))return 0;
    const m=value.match(/([+-])(\d\d):(\d\d)$/);
    if(!m||Number(m[2])>23||Number(m[3])>59)throw Error('Invalid timezone offset.');
    return (m[1]==='-'?-1:1)*(Number(m[2])*60+Number(m[3]));
  }
  function iso(ms,zone){
    const abs=Math.abs(zone);
    return new Date(ms+zone*60000).toISOString().slice(0,19)+(zone<0?'-':'+')+String(Math.floor(abs/60)).padStart(2,'0')+':'+String(abs%60).padStart(2,'0');
  }
  function plan(data){
    const now=timestamp(data.now),zone=offset(data.now),hours=Number(data.hours),days=Number(data.days);
    if(!Number.isInteger(hours)||hours<1||hours>12||!Number.isInteger(days)||days<1||days>60)throw Error('Use 1–12 hours and 1–60 days.');
    if(!Array.isArray(data.tasks)||data.tasks.length<1||data.tasks.length>30)throw Error('Provide 1 to 30 tasks.');
    const seen=new Set(),tasks=data.tasks.map(t=>{
      const name=String(t.name||'').trim(),deadline=timestamp(t.deadline),effort=Number(t.hours),priority=Number(t.priority??3);
      if(!name||name.length>100||seen.has(name)||!Number.isInteger(effort)||effort<1||effort>100||!Number.isInteger(priority)||priority<1||priority>5)throw Error('Use unique names, 1–100 hours and priority 1–5.');
      seen.add(name);return {name,deadline,deadlineZone:offset(t.deadline),effort,priority};
    }).sort((a,b)=>a.deadline-b.deadline||b.priority-a.priority||(a.name<b.name?-1:a.name>b.name?1:0));
    const midnight=Math.floor((now+zone*60000)/DAY)*DAY-zone*60000,slots=[];
    for(let d=0;d<days;d++)for(let h=0;h<hours;h++){const s=midnight+d*DAY+(17+h)*HOUR;if(s>=now)slots.push(s);}
    const used=new Set(),schedule=[],blocked=[];
    for(const t of tasks){
      let assigned=0;
      for(const s of slots){
        if(assigned===t.effort)break;
        if(used.has(s)||s+HOUR>t.deadline)continue;
        used.add(s);assigned++;
        schedule.push({task:t.name,start:iso(s,zone),end:iso(s+HOUR,zone)});
      }
      if(assigned<t.effort)blocked.push({task:t.name,hours_missing:t.effort-assigned,deadline:iso(t.deadline,t.deadlineZone)});
    }
    schedule.sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
    return {schedule,blocked,capacity_hours:slots.length,allocated_hours:used.size};
  }
  function advice(result){
    const first=result.schedule[0],short=result.blocked.reduce((n,x)=>n+x.hours_missing,0);
    return [
      first?'Start with '+first.task+' in the earliest available block.':'No eligible work block is available before these deadlines.',
      short?'Capacity shortfall: '+short+' hour(s). '+result.blocked.map(x=>x.task+': '+x.hours_missing+'h missing').join('; ')+'.':'All estimated work fits in the selected time window.',
      short?'Reduce scope, widen available hours, or adjust the relevant deadline before recalculating.':'Protect your reserved blocks and recalculate when your agenda changes.'
    ].join('\n');
  }
  async function api(path,data){
    if(path==='/api/plan')return plan(data);
    if(path==='/api/explain'&&data.explain===true)return {advice:advice(plan(data)),provider:'Local deterministic planner'};
    throw Error('Unsupported planning action.');
  }
  const exported={plan,advice,api};
  if(typeof module!=='undefined'&&module.exports)module.exports=exported;
  else root.DeadlinePilotLocal=exported;
})(typeof window!=='undefined'?window:globalThis);
