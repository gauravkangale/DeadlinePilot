'use strict';
(()=>{
 const core=window.DeadlinePilotAssistantCore, dialog=$('pilot-dialog'), messages=$('pilot-messages'), form=$('pilot-form'), question=$('pilot-question'), demo=$('pilot-demo'), send=$('pilot-send');
 let sample=false, session=0, listening=null, lastAnswer='', previous=[], submitAfterVoice=false, generalHistory=[], generalConsent=false, lastRoute='', pendingConsent=null;
 const composerHint='Enter to send · Shift+Enter for a new line';
 const examples=()=>{const a=new Date();a.setDate(a.getDate()+1);a.setHours(13,29,0,0);const b=new Date(a);b.setDate(b.getDate()+2);b.setHours(19,30,0,0);const c=new Date(b);c.setMinutes(15);const d=new Date(b);d.setHours(20,30,0,0);return [{id:'demo1',title:'Fly.io Hack-mas submission',category:'Hackathon',date:a.toISOString(),link:'https://fly.io/hackmas/',status:'active'},{id:'demo2',title:'Cloud engineering workshop',category:'Workshop',date:b.toISOString(),end:d.toISOString(),status:'active'},{id:'demo3',title:'Study group meeting',category:'Meeting',date:new Date(+b+1800000).toISOString(),end:new Date(+d+1800000).toISOString(),status:'active'}]};
 const getRecords=()=>sample?examples():events.filter(e=>e.status==='active');
 const stamp=d=>new Date(d).toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 function message(role,text){const row=el('article',undefined,'pilot-message '+role);row.append(el('span',role==='user'?'YOU':'PILOT','pilot-role'),el('p',text));messages.append(row);messages.scrollTop=messages.scrollHeight;if(role==='assistant')lastAnswer=text;return row}
 function requestConsent(text){
  return new Promise(resolve=>{
   const row=message('assistant',text);const actions=el('div',undefined,'pilot-consent-actions');const yes=el('button','Continue','primary'),no=el('button','Not now','secondary');
   yes.type=no.type='button';actions.append(yes,no);row.append(actions);messages.scrollTop=messages.scrollHeight;
   const finish=allow=>{if(pendingConsent!==finish)return;pendingConsent=null;yes.disabled=no.disabled=true;actions.replaceChildren(el('span',allow?'AI access approved for this request.':'AI access declined.','pilot-role'));resolve(allow)};
   pendingConsent=finish;yes.onclick=()=>finish(true);no.onclick=()=>finish(false);$('pilot-status').textContent='Waiting for your choice';
  });
 }
 function reset(){session++;if(pendingConsent)pendingConsent(false);sample=false;demo.setAttribute('aria-pressed','false');messages.replaceChildren();lastAnswer='';previous=[];submitAfterVoice=false;generalHistory=[];generalConsent=false;lastRoute='';question.value='';send.disabled=false;message('assistant','Ask me anything, check your schedule or describe a new event. General chat uses AI; saved events stay private unless you approve sharing.');$('pilot-context').textContent='Your private workspace';$('pilot-provider').textContent=composerHint;$('pilot-status').textContent='Ready';$('pilot-speak').disabled=true}
 function cards(row,list){for(const e of list){const card=el('div',undefined,'pilot-card');card.append(el('strong',e.title),el('span',stamp(e.date)+(e.end?' – '+stamp(e.end):'')));if(safeLink(e.link)){const a=el('a','Open link ↗');a.href=safeLink(e.link);a.target='_blank';a.rel='noopener noreferrer';card.append(a)}row.append(card)}}
 function showDraft(row,d,epoch){if(!d||!dateValid(d.date)||typeof d.title!=='string'||!d.title.trim()||d.title.length>100)return;const card=el('div',undefined,'pilot-card pilot-draft');card.append(el('span','PROPOSED EVENT · NOT SAVED','pilot-role'),el('strong',d.title),el('span',stamp(d.date)));const button=el('button','Review in Quick Capture →','secondary');button.type='button';button.onclick=()=>{if(epoch!==accountEpoch||!workspaceReady())return;dialog.close();if(editId)resetForm();setView('schedule');$('title').value=d.title;$('date').value=localValue(new Date(d.date));$('end').value='';$('link').value=safeLink(d.link);$('location').value='';updateTiming();$('title').focus({preventScroll:true});$('quick-panel').scrollIntoView({block:'nearest'});toast('Review the event and select Add to schedule.');};card.append(button);row.append(card)}
 function answerMatches(q,list){
  previous=list.map(e=>e.id);
  if(!list.length){message('assistant','I couldn’t find that event in your '+(sample?'sample agenda.':'saved schedule.')+' Try its exact name or add the event first.');return}
  let response;
  if(list.length===1){
   const e=list[0], when=stamp(e.date);
   if(/\b(?:how long|duration)\b/i.test(q)){
    const mins=e.end?Math.round((+new Date(e.end)-+new Date(e.date))/60000):0;
    response=mins>0?e.title+' lasts '+Math.floor(mins/60)+'h '+mins%60+'m.':'There is no end time saved for '+e.title+'.';
   }else if(/\b(?:end|ends|ending|finish|finishes)\b/i.test(q)){
    response=e.end?e.title+' ends '+stamp(e.end)+'.':'There is no end time saved for '+e.title+'.';
   }else if(/\b(?:link|url)\b/i.test(q)){
    response=safeLink(e.link)?'Here is the saved link for '+e.title+'.':'There is no link saved for '+e.title+'.';
   }else if(/\b(?:where|location|venue)\b/i.test(q)){
    response=e.location?e.title+' is at '+e.location+'.':'There is no location saved for '+e.title+'.';
   }else response=e.title+' is scheduled for '+when+(e.end?' through '+stamp(e.end):'')+'.';
  }else response='Here are '+list.length+' events in your '+(sample?'sample agenda.':'schedule.');
  cards(message('assistant',response),list);
  if(list.length>1)lastAnswer=list.map(e=>e.title+', '+stamp(e.date)).join('. ');
 }
 function localAnswer(q,items,epoch){
  if(/\b(conflicts?|overlap|clashes?)\b/i.test(q)){const pairs=core.conflicts(items);previous=[];const r=message('assistant',pairs.length?'I found '+pairs.length+' overlapping event pair(s). Review their times before making changes.':'No overlapping timed events found in upcoming saved events.');pairs.forEach(p=>cards(r,p));return true}
  if(core.isCapture(q)){const d=core.draft(q);if(d){showDraft(message('assistant','I prepared an event for your review.'),d,epoch);return true}return false}
  const resolved=core.resolve(q,items,previous);
  if(resolved.kind!=='matches'){message('assistant',resolved.message);return true}
  if(resolved.matches.length){answerMatches(q,resolved.matches);return true}
  previous=[];
  if(!items.length){message('assistant','Your schedule is empty. Add an event first, or try the sample agenda.');return true}
  return false;
 }
 $('pilot-open').onclick=()=>{if(!requireAccount())return;if(dialog.open){question.focus();return}reset();dialog.show();question.focus()};
 $('pilot-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{session++;if(pendingConsent)pendingConsent(false);submitAfterVoice=false;previous=[];generalHistory=[];generalConsent=false;lastRoute='';if(listening)listening.abort();clearTimeout(voiceTimer);clearMeter();voiceState('');if(window.speechSynthesis)window.speechSynthesis.cancel();messages.replaceChildren();question.value='';lastAnswer=''});
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dialog.close()}});
 demo.onclick=()=>{sample=!sample;previous=[];lastRoute='';demo.setAttribute('aria-pressed',String(sample));$('pilot-context').textContent=sample?'Sample agenda · not saved':'Your private workspace';message('assistant',sample?'Sample agenda enabled. Ask “When is my hackathon?” or “Any conflicts?”':'Back to your own schedule. Sample events were never saved.')};
 question.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(!e.repeat&&question.value.trim()&&!send.disabled)form.requestSubmit()}});
 form.addEventListener('submit',async e=>{
  e.preventDefault();const q=question.value.trim();if(!q||send.disabled||!workspaceReady())return;
  if(listening){submitAfterVoice=true;listening.stop();return}
  const key=session,epoch=accountEpoch,items=getRecords();question.value='';message('user',q);send.disabled=true;$('pilot-status').textContent='Reading your schedule…';
  const route=core.route(q,items,previous,lastRoute), capture=route==='schedule'&&core.isCapture(q);
  try{
   if(route==='greeting'){message('assistant',core.resolve(q,items,previous).message);return}
   if(route==='general'){
    if(!generalConsent){
     const allowed=await requestConsent('General chat sends your questions and recent general-chat replies to Cohere via Fly for this conversation. No saved schedule or account details are included.');if(key!==session||epoch!==accountEpoch||!dialog.open)return;if(!allowed){message('assistant','General chat needs AI access. Your schedule remains available privately.');return}
     generalConsent=true;
    }
    lastRoute='general';previous=[];
    $('pilot-status').textContent='Thinking…';
    const r=await api('/api/assistant',{question:q,events:[],intent:'general',history:generalHistory.slice(-6),now:new Date().toISOString(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,consent:true});
    if(key!==session||epoch!==accountEpoch||!dialog.open)return;
    if(r.mode!=='answer'||!r.message)throw Error('Invalid general answer');
    message('assistant',r.message);
    generalHistory.push({role:'user',text:q},{role:'assistant',text:r.message.slice(0,1600)});generalHistory=generalHistory.slice(-6);
    return;
   }
   lastRoute='schedule';
   if(localAnswer(q,items,epoch))return;
   // Never send private questions or agenda data to a provider merely because the checkbox was removed.
   const eligible=items.filter(x=>+new Date(x.end||x.date)>=Date.now()).sort((a,b)=>+new Date(a.date)-+new Date(b.date));
   const candidates=capture?[]:[...new Map([...core.search(q,eligible),...eligible].map(x=>[x.id,x])).values()].slice(0,30);
   const allowed=await requestConsent('Pilot needs help interpreting this question. Send your question'+(candidates.length?' and up to '+candidates.length+' event titles and times':'')+' to Cohere via Fly? Saved links, notes and account details are not sent.');if(key!==session||epoch!==accountEpoch||!dialog.open)return;if(!allowed){
    if(capture)message('assistant','Please provide an event title, date and time, such as “Add project deadline tomorrow at 6 pm”.');else answerMatches(q,[]);
    return;
   }
   $('pilot-status').textContent='Thinking…';
   const r=await api('/api/assistant',{question:q,events:candidates.map((x,ref)=>({ref,title:x.title,date:x.date})),now:new Date().toISOString(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,consent:true});
   if(key!==session||epoch!==accountEpoch||!dialog.open)return;
   if(r.mode==='lookup'){answerMatches(q,r.refs.map(i=>candidates[i]).filter(Boolean))}
   else if(r.mode==='capture')showDraft(message('assistant','I extracted a proposed event. Check the title and date before saving.'),r.draft,epoch);
   else message('assistant',r.message||'Please clarify your date, time or event name.');
  }catch(err){if(key!==session||epoch!==accountEpoch||!dialog.open)return;message('assistant',route==='general'?'General AI is temporarily unavailable or its free usage limit has been reached. Try again later. Your private schedule still works.':capture?'I couldn’t extract an exact date and time. Please give an event title, date and time.':'I couldn’t find a reliable match. Could you tell me the event name or category?')}
  finally{if(key===session){send.disabled=false;$('pilot-status').textContent='Ready';$('pilot-speak').disabled=!lastAnswer;messages.scrollTop=messages.scrollHeight;question.focus()}}
 });
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition, mic=$('pilot-mic'), voiceBar=$('pilot-listening'), voiceLabel=$('pilot-voice-status'), micLabel=$('pilot-mic-label');
 let voiceTimer=0, meterStream=null, meterContext=null, meterFrame=0, speechActive=false, meterGeneration=0;
 const wave=$('pilot-wave-path');
 function clearMeter(){meterGeneration++;speechActive=false;if(meterFrame&&window.cancelAnimationFrame)window.cancelAnimationFrame(meterFrame);meterFrame=0;meterStream?.getTracks().forEach(track=>track.stop());meterStream=null;if(meterContext)meterContext.close().catch(()=>{});meterContext=null;wave.setAttribute('d','M0 16 L160 16')}
 async function openMeter(rec){const generation=++meterGeneration,Audio=window.AudioContext||window.webkitAudioContext;if(!Audio||!window.navigator?.mediaDevices?.getUserMedia)return;try{const stream=await window.navigator.mediaDevices.getUserMedia({audio:true,video:false});if(generation!==meterGeneration||listening!==rec||!dialog.open){stream.getTracks().forEach(track=>track.stop());return}meterStream=stream;meterContext=new Audio();await meterContext.resume();if(generation!==meterGeneration||listening!==rec)return;const source=meterContext.createMediaStreamSource(stream),analyser=meterContext.createAnalyser();analyser.fftSize=1024;source.connect(analyser);const samples=new Float32Array(analyser.fftSize);const draw=()=>{if(generation!==meterGeneration||listening!==rec||!dialog.open)return;analyser.getFloatTimeDomainData(samples);wave.setAttribute('d',core.wavePath(samples,speechActive));meterFrame=window.requestAnimationFrame(draw)};draw()}catch{if(generation===meterGeneration){clearMeter();/* Speech recognition can still run without a waveform. */}}}
 function voiceState(state){voiceBar.hidden=!state;voiceBar.classList.toggle('speaking',state==='speaking');speechActive=state==='speaking';if(!speechActive)wave.setAttribute('d','M0 16 L160 16');mic.setAttribute('aria-pressed',String(!!state));micLabel.textContent=state?'Stop':'Voice';mic.setAttribute('aria-label',state?'Stop voice input':'Voice input');if(state)voiceLabel.textContent=state==='speaking'?'Voice on · speaking':'Voice on · listening'}
 if(!SR){mic.disabled=true;mic.title='Speech recognition is unavailable in this browser.'}else mic.onclick=()=>{
  if(listening){listening.stop();return}
  if(!window.confirm('Start voice input? The waveform reads microphone audio locally. Your browser may use an online speech recognition service. Review the transcription before sending.'))return;
  const rec=new SR(),key=session,base=question.value.trim();listening=rec;rec.lang='en-IN';rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1;
  rec.onstart=()=>{if(key!==session||!dialog.open){rec.abort();return}voiceState('listening');void openMeter(rec);$('pilot-status').textContent='Listening';voiceTimer=setTimeout(()=>{if(listening===rec)rec.stop()},60000)};
  rec.onspeechstart=()=>{if(key===session&&dialog.open)voiceState('speaking')};
  rec.onspeechend=()=>{if(key===session&&dialog.open)voiceState('listening')};
  rec.onresult=ev=>{if(key!==session||!dialog.open)return;const transcript=Array.from(ev.results).map(r=>r[0].transcript).join(' ');question.value=[base,transcript].filter(Boolean).join(' ').slice(0,1500);question.scrollTop=question.scrollHeight};
  rec.onerror=()=>{if(key===session)$('pilot-status').textContent='Microphone unavailable; type instead.'};
  rec.onend=()=>{clearTimeout(voiceTimer);if(listening===rec){listening=null;clearMeter()}voiceState('');if(key===session&&dialog.open&&$('pilot-status').textContent==='Listening')$('pilot-status').textContent='Review and send';if(submitAfterVoice&&key===session&&dialog.open){submitAfterVoice=false;form.requestSubmit()}};
  try{rec.start()}catch{listening=null;voiceState('');$('pilot-status').textContent='Microphone unavailable.'}
 };
 $('pilot-speak').onclick=()=>{if(!lastAnswer||!window.speechSynthesis)return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(lastAnswer);u.lang='en-IN';window.speechSynthesis.speak(u)};
})();
