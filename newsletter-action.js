'use strict';
const param=new URLSearchParams(location.hash.slice(1));
const kind=param.has('confirm')?'confirm':param.has('unsubscribe')?'unsubscribe':null;
const token=kind?param.get(kind):'';
const button=document.getElementById('mail-action-confirm'),status=document.getElementById('mail-action-status'),text=document.getElementById('mail-action-text');
button.textContent=kind==='confirm'?'Confirm my subscription':kind==='unsubscribe'?'Unsubscribe':'Invalid link';
text.textContent=kind==='confirm'?'Confirm that you want to receive occasional DeadlinePilot email updates.':kind==='unsubscribe'?'Stop receiving DeadlinePilot newsletter updates.':'This link is invalid.';
button.disabled=!kind||!token;
button.addEventListener('click',async()=>{button.disabled=true;status.textContent='Updating…';try{const response=await fetch('/api/newsletter/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,token})});const data=await response.json();if(!response.ok)throw Error(data.error);status.textContent=data.message;history.replaceState(null,'',location.pathname)}catch{status.textContent='This link is invalid, expired or unavailable.';button.disabled=false}});
