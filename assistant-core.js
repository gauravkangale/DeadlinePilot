(function(root){
 'use strict';
 const ignored=new Set('when what where which is are was my the a an next upcoming schedule show tell me find give information about do i have any on for of with at please this today tomorrow week date time link deadline deadlines event events timing timings scheduled happen happens happening start starts starting end ends ending its it that one does will be held can could would you us get know details exact about how long duration'.split(' '));
 const words=s=>String(s).toLowerCase().match(/[a-z0-9]+/g)||[];
 const categories={hackathons:'hackathon',hackmas:'hackathon',competitions:'competition',meetings:'meeting',interviews:'interview',workshops:'workshop'};
 const normalize=s=>words(String(s).replace(/hack[ -]?mas/gi,'hackathon')).map(w=>categories[w]||w);
 function search(query,records,now=new Date()){
  const q=normalize(query), tokens=q.filter(w=>!ignored.has(w));
  const today=/\btoday\b/i.test(query), tomorrow=/\btomorrow\b/i.test(query), week=/\b(?:this|next) week\b/i.test(query);
  const start=new Date(now);start.setHours(0,0,0,0);
  if(tomorrow)start.setDate(start.getDate()+1);
  if(/\bnext week\b/i.test(query)){start.setDate(start.getDate()+((8-start.getDay())%7||7))}else if(/\bthis week\b/i.test(query)){start.setDate(start.getDate()-((start.getDay()+6)%7))}
  const end=new Date(start);end.setDate(end.getDate()+(week?7:1));
  let list=records.filter(e=>e.status==='active'&&Number.isFinite(+new Date(e.date)));
  if(today||tomorrow||week)list=list.filter(e=>+new Date(e.date)>=+start&&+new Date(e.date)<+end);
  else list=list.filter(e=>+new Date(e.end||e.date)>=+now);
  const scored=list.map(e=>{const hay=normalize([e.title,e.category,e.location].join(' '));return {e,score:tokens.reduce((n,w)=>n+(hay.some(x=>x===w||x.startsWith(w)&&w.length>=5)?1:0),0)}});
  return scored.filter(x=>!tokens.length||x.score>0).sort((a,b)=>b.score-a.score||+new Date(a.e.date)-+new Date(b.e.date)).map(x=>x.e).slice(0,8);
 }
 function resolve(query,records,previous=[],now=new Date()){
  const q=String(query).trim(), tokens=normalize(q).filter(w=>!ignored.has(w));
  if(/^(?:hi|hello|hey|good morning|good afternoon|good evening)[! .?]*$/i.test(q))return {kind:'greeting',message:'Hello! Ask me anything, or we can look at your schedule.'};
  if(/^(?:thanks|thank you|okay|ok|got it|understood)[! .?]*$/i.test(q))return {kind:'greeting',message:'You’re welcome. Let me know if you need anything else.'};
  const follow=/\b(?:timings?|time|when|where|link|date|details|start|end|how long|it|that|one|duration)\b/i.test(q)&&!tokens.length&&!/\b(today|tomorrow|week|next|upcoming|schedule|events|deadlines)\b/i.test(q);
  if(follow){
   const matches=previous.map(id=>records.find(e=>e.id===id&&e.status==='active')).filter(Boolean);
   if(matches.length===1)return {kind:'matches',matches};
   if(matches.length>1)return {kind:'clarify',message:'Which event do you mean? '+matches.map(e=>e.title).join('; ')+'.'};
   return {kind:'clarify',message:'Which event are you asking about? Tell me its name or category.'};
  }
  if(/\b(?:first|next)\b/i.test(q)&&tokens.length===0&&!/\bweek\b/i.test(q)){const matches=search(q,records,now).slice(0,1);return {kind:'matches',matches}}
  const matches=search(q,records,now);
  return {kind:'matches',matches:/\bnext\b/i.test(q)&&!(/\bweek\b/i.test(q))?matches.slice(0,1):matches};
 }
 function conflicts(records,now=new Date()){
  const active=records.filter(e=>e.status==='active'&&e.end&&+new Date(e.end)>+now).sort((a,b)=>+new Date(a.date)-+new Date(b.date));
  const found=[];for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length&&+new Date(active[j].date)<+new Date(active[i].end);j++){if(+new Date(active[j].end)>+new Date(active[i].date))found.push([active[i],active[j]]);if(found.length>=8)return found}return found;
 }
 function draft(query,now=new Date()){
  const source=String(query).trim(), relative=source.match(/\b(today|tomorrow)\b/i), iso=source.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  const dateWord=source.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i)||source.match(/\bat\s+(\d{1,2}):(\d{2})\b/i);
  if(!dateWord||(!relative&&!iso))return null;
  const date=new Date(now), hour=Number(dateWord[1]),minute=Number(dateWord[2]||0),period=dateWord[3]?.toLowerCase();
  if(minute>59||period&&(hour<1||hour>12)||!period&&hour>23)return null;
  if(relative){date.setHours(0,0,0,0);if(relative[1].toLowerCase()==='tomorrow')date.setDate(date.getDate()+1)}
  else{date.setFullYear(Number(iso[1]),Number(iso[2])-1,Number(iso[3]));if(date.getFullYear()!==Number(iso[1])||date.getMonth()!==Number(iso[2])-1||date.getDate()!==Number(iso[3]))return null}
  date.setHours(period?hour%12+(period==='pm'?12:0):hour,minute,0,0);
  const title=source.replace(/^(?:please\s+)?(?:add|schedule|create|remind me (?:about|of)|save)\s+/i,'').replace(relative?.[0]||iso[0],'').replace(dateWord[0],'').replace(/\b(?:on|at)\s*$/i,'').replace(/https?:\/\/\S+/g,'').trim().slice(0,100);
  const link=source.match(/https?:\/\/[^\s<>"']+/)?.[0]||'';
  return title?{title,date:date.toISOString(),link}:null;
 }
 const isCapture=q=>/^(?:please\s+)?(?:add|schedule|create|remind me|save|extract)\b/i.test(q);
 function route(query,records=[],previous=[],lastRoute=''){
  const q=String(query).trim();
  if(/^(?:hi|hello|hey|good morning|good afternoon|good evening|thanks|thank you|okay|ok|got it|understood)[! .?]*$/i.test(q))return 'greeting';
  if(/^(?:what(?:'s| is)|define|explain)\s+(?:a|an|the meaning of)\b/i.test(q))return 'general';
  if(/^(?:please\s+)?(?:schedule|remind me|save|extract)\b/i.test(q)||/^(?:please\s+)?add\b/i.test(q)&&!/^(?:please\s+)?add\s+\d/i.test(q)||/^(?:please\s+)?create\s+(?:an?\s+)?(?:event|meeting|reminder|deadline|appointment)\b/i.test(q))return 'schedule';
  if(/\b(?:my|our)\s+(?:next\s+|upcoming\s+)?(?:schedule|agenda|calendar|event|events|deadline|deadlines|hackathon|hackathons|meeting|meetings|interview|workshop|appointment|task|tasks)\b/i.test(q)||/\b(?:schedule|calendar|agenda)\s+(?:today|tomorrow|this week|next week)\b/i.test(q)||/^(?:any\s+)?(?:schedule\s+)?(?:conflicts?|overlaps?|clashes?)\??$/i.test(q)||/^(?:today|tomorrow|this week|next week|next event|next hackathon)\??$/i.test(q)||/\bwhat(?:'s| is)\s+(?:on|coming up)\s+(?:my |the )?(?:schedule|agenda|calendar)\b/i.test(q)||/\bdo i have\b/i.test(q))return 'schedule';
  const asksTiming=/\b(?:when|where|time|timing|date|link|venue|start|end|duration|how long)\b/i.test(q);
  if(asksTiming&&(/\b(?:hackathon|hack-mas|meeting|interview|workshop|deadline|event|appointment)\b/i.test(q)&&!/\b(?:history|invented|first ever|founded|definition)\b/i.test(q)))return 'schedule';
  const qwords=normalize(q).filter(w=>!ignored.has(w));
  if(asksTiming&&previous.length&&lastRoute==='schedule'&&!qwords.length)return 'schedule';
  if(asksTiming&&records.some(e=>{const title=normalize(e.title).filter(w=>!ignored.has(w)&&w.length>2);return title.length&&title.every(w=>normalize(q).includes(w))}))return 'schedule';
  return 'general';
 }
 const flatWave='M0 16 L160 16';
 function wavePath(samples,speaking){
  if(!speaking||!samples?.length)return flatWave;
  const rms=Math.sqrt(Array.from(samples,x=>Number.isFinite(x)?x*x:0).reduce((a,b)=>a+b,0)/samples.length);
  if(rms<0.012)return flatWave;
  const points=[];
  for(let i=0;i<=48;i++){const x=160*i/48, sample=samples[Math.floor(i*(samples.length-1)/48)]||0;const taper=Math.sin(Math.PI*i/48);points.push([x,16-Math.max(-1,Math.min(1,sample*3.5))*13*taper])}
  let d='M0 16';
  for(let i=1;i<points.length-1;i++){const a=points[i],b=points[i+1];d+=' Q'+a[0].toFixed(2)+' '+a[1].toFixed(2)+' '+((a[0]+b[0])/2).toFixed(2)+' '+((a[1]+b[1])/2).toFixed(2)}
  return d+' L160 16';
 }
 const core={search,resolve,conflicts,draft,isCapture,route,wavePath,flatWave};
 if(typeof module!=='undefined'&&module.exports)module.exports=core;else root.DeadlinePilotAssistantCore=core;
})(globalThis);
