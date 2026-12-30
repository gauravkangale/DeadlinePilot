'use strict';
document.getElementById('legacy-download').addEventListener('click',()=>{
 const status=document.getElementById('legacy-status');
 try{
  const raw=localStorage.getItem('deadlinepilot.organizer.v1');
  if(raw===null){status.textContent='No previous browser-local schedule was found on this website.';return}
  const events=JSON.parse(raw);
  if(!Array.isArray(events))throw Error('Invalid legacy schedule');
  const data=JSON.stringify({format:'deadlinepilot.workspace.v1',exportedAt:new Date().toISOString(),events},null,2);
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='deadlinepilot-legacy-backup.json';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  status.textContent='Backup downloaded. Nothing was uploaded or removed.';
 }catch{status.textContent='Could not export the previous schedule. Your original data was not changed.'}
});
