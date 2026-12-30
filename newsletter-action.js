'use strict';
const param=new URLSearchParams(location.hash.slice(1));
const kind=param.has('confirm')?'confirm':param.has('unsubscribe')?'unsubscribe':null;
const token=kind?param.get(kind):'';
const $=id=>document.getElementById(id);
const button=$('mail-action-confirm'),status=$('mail-action-status'),text=$('mail-action-text'),heading=$('mail-action-heading'),closeButton=$('mail-action-close');
button.firstChild.textContent=kind==='confirm'?'Confirm my subscription ':kind==='unsubscribe'?'Unsubscribe ':'Invalid link ';
heading.textContent=kind==='confirm'?'One last step.':kind==='unsubscribe'?'Unsubscribe?':'Link unavailable.';
text.textContent=kind==='confirm'?'Confirm your email to receive notes on new projects and useful discoveries.':kind==='unsubscribe'?'You will stop receiving future GRVUA updates.':'This link is invalid.';
button.disabled=!kind||!token;
function closeConfirmedTab(){try{window.close()}catch{}}
closeButton.addEventListener('click',closeConfirmedTab);
button.addEventListener('click',async()=>{
 button.disabled=true;status.textContent='Updating…';
 try{
  const response=await fetch('/api/newsletter/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,token})});
  const data=await response.json();if(!response.ok)throw Error(data.error);
  history.replaceState(null,'',location.pathname);button.hidden=true;status.textContent='';
  $('mail-action-success').hidden=false;$('mail-action-kicker').textContent='SUBSCRIPTION / COMPLETE';
  heading.textContent=kind==='confirm'?'Thanks for subscribing.':'Unsubscribed.';
  text.textContent=kind==='confirm'?'You’re on the list. I’ll share new projects and useful things I discover along the way.':'You will no longer receive GRVUA updates.';
  closeButton.hidden=false;
  if(kind==='confirm'){status.textContent='This tab will close automatically. If it stays open, you can close it safely.';setTimeout(closeConfirmedTab,1400)}
 }catch{status.textContent='This link is invalid, expired or unavailable.';button.disabled=false}
});
