/** @OnlyCurrentDoc */
const WELCOME_TEXT="Good to have you here.\n\nThanks for signing up. I'll send you new projects I'm building and useful things I discover along the way.\n\nConfirm your email to receive the next update:\nDP_CONFIRM_URL\n\nThis link expires in 24 hours. If you didn't request this, ignore the message. You won't be subscribed until you confirm.\n\nGaurav Kangale\nDeveloper & maker\nhttps://grvua.me/\n";
const WELCOME_HTML="<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><style type=\"text/css\">.confirm-cta {background-color:#f23f17;}.confirm-cta:hover {background-color:#262922 !important;border-color:#262922 !important;color:#ffffff !important;}</style></head><body style=\"margin:0;padding:0;\"><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" style=\"background-color:#ebeae2;color:#292b24;font-family:Arial,Helvetica,sans-serif;\"><tr><td align=\"center\" style=\"padding:24px 8px;\"><table role=\"presentation\" width=\"560\" cellspacing=\"0\" cellpadding=\"0\" style=\"width:100%;max-width:560px;border:1px solid #b4b5aa;background-color:#f5f4eb;\"><tr><td style=\"padding:20px 26px;border-bottom:1px solid #b4b5aa;\"><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\"><tr><td style=\"font:700 21px Arial,Helvetica,sans-serif;color:#292b24;letter-spacing:1px;\">GRVUA</td><td align=\"right\" style=\"font:11px 'Courier New',monospace;color:#5e6258;\">NOTES FROM GAURAV</td></tr></table></td></tr><tr><td style=\"padding:34px 26px 26px;\"><table role=\"presentation\" cellspacing=\"0\" cellpadding=\"0\"><tr><td style=\"width:8px;height:8px;background-color:#f23f17;font-size:1px;line-height:1px;\">&nbsp;</td><td style=\"padding-left:8px;font:11px 'Courier New',monospace;color:#696c61;letter-spacing:.5px;\">WELCOME / ONE LAST STEP</td></tr></table><h1 style=\"font:700 42px/1.05 Arial,Helvetica,sans-serif;letter-spacing:-1.7px;color:#292b24;margin:18px 0 18px;\">Good to have<br>you here.</h1><p style=\"font:16px/1.6 Arial,Helvetica,sans-serif;color:#41453b;margin:0 0 24px;\">Thanks for signing up. I'll share the projects I'm building and useful things I discover along the way.</p><p style=\"font:15px/1.5 Arial,Helvetica,sans-serif;color:#41453b;margin:0 0 20px;\">Confirm your email to receive the next update.</p><table role=\"presentation\" cellspacing=\"0\" cellpadding=\"0\"><tr><td><a class=\"confirm-cta\" href=\"DP_CONFIRM_URL\" style=\"display:inline-block;background-color:#f23f17;color:#ffffff;text-decoration:none;font:700 13px 'Courier New',monospace;padding:16px 19px;border:1px solid #f23f17;\">CONFIRM SUBSCRIPTION&nbsp;&nbsp;│&nbsp;&nbsp;→</a></td></tr></table><p style=\"font:11px/1.5 'Courier New',monospace;color:#6a6d62;margin:12px 0 0;\">EXPIRES IN 24 HOURS</p></td></tr><tr><td style=\"padding:18px 26px;border-top:1px dashed #b4b5aa;\"><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\"><tr><td style=\"font:700 15px Arial;color:#292b24;\">Gaurav Kangale<br><span style=\"font:12px Arial;color:#676a60;\">Developer &amp; maker</span></td><td align=\"right\"><a href=\"https://grvua.me/\" style=\"font:13px 'Courier New',monospace;color:#df3914;text-decoration:none;\">grvua.me ↗</a></td></tr></table></td></tr><tr><td style=\"padding:14px 26px;border-top:1px solid #b4b5aa;background-color:#e9e8df;font:11px/1.6 Arial;color:#66695d;\">Didn't request this? Simply ignore the message. You won't be subscribed until you confirm.</td></tr></table></td></tr></table></body></html>";
const OWNER='writtenby.grvua@gmail.com';
const SITE='https://dp.grvua.me/';
const SENDER='GRVUA';
const LIMIT=15, MAX_RECORDS=350;
const DAY_MS=86400000;
const GENERIC='If your email needs confirmation, check your inbox. You will not receive updates until you confirm.';
const store_=()=>PropertiesService.getScriptProperties();
const now_=()=>Date.now();
const day_=t=>Utilities.formatDate(new Date(t),'Asia/Kolkata','yyyy-MM-dd');
const hash_=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
const random_=()=>Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');
const esc_=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validEmail_=s=>typeof s==='string'&&s.length<=254&&/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s);
const tokenValid_=s=>typeof s==='string'&&/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(s);
function locked_(fn){
 const l=LockService.getScriptLock();l.waitLock(20000);try{return fn()}finally{l.releaseLock()}
}
function read_(p,k){const v=p.getProperty(k);return v?JSON.parse(v):null}
function set_(p,k,v){p.setProperty(k,JSON.stringify(v))}
function subscribers_(p){const props=p.getProperties();return Object.keys(props).filter(k=>k.startsWith('s:')).map(k=>[k,JSON.parse(props[k])])}
function deployment_(){
 const url=ScriptApp.getService().getUrl();
 if(!url||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url))throw Error('Publish the web app before enabling subscriptions.');
 return url;
}
function page_(heading,body,action,closeAfterConfirm){
 const css='body{box-sizing:border-box;margin:0;min-height:100vh;display:grid;place-items:center;padding:24px 12px;background:#eae9e0;color:#262922;font:16px/1.6 Arial,Helvetica,sans-serif}main{box-sizing:border-box;width:min(100%,540px);border:1px solid #b4b5aa;background:#f4f3eb}header{padding:25px 27px;display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1px solid #b4b5aa}header strong{font:bold 23px Arial;letter-spacing:1px}small,.kicker{font:11px/1.45 Courier New,monospace;letter-spacing:.055em;color:#63675b}section{padding:32px 27px}.kicker{display:flex;align-items:center;gap:9px;margin:0 0 18px}.kicker i{width:7px;height:11px;display:inline-block;background:#f23f17}h1{font:700 clamp(35px,7vw,52px)/1.02 Arial,Helvetica,sans-serif;letter-spacing:-.045em;margin:0 0 20px;color:#262922}p{font:16px/1.6 Arial;color:#41453b;margin:0 0 18px}input{width:100%;box-sizing:border-box;padding:13px;border:1px solid #b4b5aa;background:transparent}button{display:inline-flex;align-items:center;justify-content:space-between;gap:16px;background:#f23f17;color:#fff;border:1px solid #f23f17;border-radius:0;padding:13px 0 13px 16px;font:bold 12px/1.45 Courier New,monospace;cursor:pointer;transition:background .18s,border-color .18s}button span{border-left:1px dashed #fff;padding:0 16px;line-height:20px}button:hover{background:#262922;border-color:#262922}.check{display:grid;place-items:center;width:44px;height:44px;margin:0 0 14px;border:1px solid #70836b;color:#3b6443;font-size:25px}.note{font:13px/1.5 Arial;color:#63675b}footer{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px dashed #b4b5aa;padding:19px 27px;font:bold 14px/1.5 Arial}footer span{font:13px Arial;color:#63675b}a{font:12px Courier New,monospace;color:#e43c15}';
 const success=closeAfterConfirm?'<div class="check" aria-hidden="true">✓</div>':'';
 const fallback=closeAfterConfirm?'<p class="note">This tab will close automatically. If it stays open, you can close it safely.</p><button type="button" id="close-tab">CLOSE THIS TAB <span>×</span></button>':'';
 const autoClose=closeAfterConfirm?'<script>function closeTab(){try{window.top.close()}catch(e){}try{window.close()}catch(e){}}document.getElementById("close-tab").addEventListener("click",closeTab);setTimeout(closeTab,1400);</script>':'';
 const content='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><base target="_top"><style>'+css+'</style></head><body><main><header><strong>GRVUA</strong><small>NOTES FROM GAURAV</small></header><section><p class="kicker"><i></i>'+(closeAfterConfirm?'SUBSCRIPTION / COMPLETE':'SUBSCRIPTION / EMAIL')+'</p>'+success+'<h1>'+esc_(heading)+'</h1><p>'+esc_(body)+'</p>'+(action||'')+fallback+'</section><footer><div>Gaurav Kangale<br><span>Developer &amp; maker</span></div><a href="https://grvua.me/">grvua.me ↗</a></footer></main>'+autoClose+'</body></html>';
 return HtmlService.createHtmlOutput(content).setTitle('GRVUA Newsletter').addMetaTag('viewport','width=device-width, initial-scale=1');
}
function actionPage_(kind,token){
 const confirm=kind==='confirm';
 return page_(confirm?'One last step.':'Unsubscribe?',confirm?'Confirm your email to receive updates from Gaurav.':'You will stop receiving future email updates.',
 '<form method="post" action="'+esc_(deployment_())+'"><input type="hidden" name="kind" value="'+kind+'"><input type="hidden" name="token" value="'+esc_(token)+'"><button type="submit">'+(confirm?'CONFIRM MY SUBSCRIPTION':'UNSUBSCRIBE')+' <span>→</span></button></form>');
}
function doGet(e){
 const p=(e&&e.parameter)||{};
 if((p.kind==='confirm'||p.kind==='unsubscribe')&&tokenValid_(p.token))return actionPage_(p.kind,p.token);
 return page_('Good to have you here.','Occasional notes on projects and useful discoveries. We will send a confirmation email first.',
 '<form method="post" action="'+esc_(deployment_())+'"><input type="hidden" name="kind" value="subscribe"><input type="hidden" name="consent" value="yes"><input type="text" name="website" tabindex="-1" aria-hidden="true" autocomplete="off" style="position:absolute;left:-10000px"><label>Email address<input type="email" name="email" required maxlength="254"></label><button type="submit">SUBSCRIBE <span>→</span></button></form>');
}
function doPost(e){
 try{
  if(!e||!e.postData||e.postData.length>2048)return page_('Request unavailable','Try again from DeadlinePilot.');
  const p=e.parameter||{};
  if(p.kind==='confirm'||p.kind==='unsubscribe'){
   const result=applyToken_(p.kind,p.token);
   return page_(result.ok?(p.kind==='confirm'?'Thanks for subscribing.':'Unsubscribed.'): 'Link unavailable',result.message,'',result.ok&&p.kind==='confirm');
  }
  if(p.kind!=='subscribe'||p.consent!=='yes'||p.website||!validEmail_(p.email))return page_('Check your inbox.',GENERIC);
  subscribe_(p.email.trim().toLowerCase());
  return page_('Check your inbox.',GENERIC);
 }catch(err){return page_('Please try again later.','Email delivery is temporarily unavailable. No subscription is confirmed until you verify your address.')}
}
function subscribe_(email){
 return locked_(()=>{
  const p=store_(),now=now_(),key='s:'+hash_(email),row=read_(p,key);
  if(row&&(row.status==='confirmed'||now-(row.lastAttempt||0)<DAY_MS))return;
  const dailyKey='mail:'+day_(now),daily=Number(p.getProperty(dailyKey)||0);
  if(daily>=LIMIT||MailApp.getRemainingDailyQuota()<=10)return;
  const records=subscribers_(p);
  if(!row&&records.length>=MAX_RECORDS){
   for(const [k,r] of records)if(r.status==='pending'&&now-r.requested>7*DAY_MS)p.deleteProperty(k);
   if(subscribers_(p).length>=MAX_RECORDS)return;
  }
  const token=random_(),record={email,status:'pending',requested:now,lastAttempt:now,expires:now+DAY_MS,confirmHash:hash_(token),campaigns:row?.campaigns||[]};
  set_(p,key,record);p.setProperty(dailyKey,String(daily+1));
  const url=deployment_()+'?kind=confirm&token='+key.slice(2)+'.'+token;
  try{MailApp.sendEmail({to:email,subject:'Confirm your subscription | GRVUA',body:WELCOME_TEXT.replaceAll('DP_CONFIRM_URL',url),htmlBody:WELCOME_HTML.replaceAll('DP_CONFIRM_URL',esc_(url)),name:SENDER,replyTo:OWNER})}
  catch(err){record.lastAttempt=0;set_(p,key,record);throw err}
 });
}
function applyToken_(kind,token){
 if(!tokenValid_(token))return {ok:false,message:'Request a new link from DeadlinePilot.'};
 return locked_(()=>{
  const p=store_(),[id,secret]=token.split('.'),key='s:'+id,row=read_(p,key),now=now_();
  if(!row)return {ok:false,message:'This link is invalid or expired.'};
  if(kind==='confirm'){
   if(row.status!=='pending'||row.expires<now||row.confirmHash!==hash_(secret))return {ok:false,message:'This link is invalid or expired.'};
   row.status='confirmed';row.confirmed=now;row.unsubToken=random_();delete row.confirmHash;delete row.expires;
   set_(p,key,row);
   const day='confirmed:'+day_(now);p.setProperty(day,String(Number(p.getProperty(day)||0)+1));
   return {ok:true,message:'You’re on the list. I’ll share new projects and useful things I discover along the way.'};
  }
  if(kind==='unsubscribe'&&row.status==='confirmed'&&row.unsubToken===secret){
   row.status='unsubscribed';row.unsubscribed=now;delete row.email;delete row.unsubToken;set_(p,key,row);
   return {ok:true,message:'You will not receive further updates.'};
  }
  return {ok:false,message:'This link is invalid or has already been used.'};
 });
}
// Private owner controls. Trailing underscores cannot be called from the public HTML service.
function onOpen(){SpreadsheetApp.getUi().createMenu('GRVUA Newsletter').addItem('Set up / refresh dashboard','refreshDashboard_').addItem('Preview broadcast','previewBroadcast_').addItem('Send broadcast','sendBroadcast_').addToUi()}
function sheet_(name){const book=SpreadsheetApp.getActiveSpreadsheet();if(!book)throw Error('Open the private owner spreadsheet.');return book.getSheetByName(name)||book.insertSheet(name)}
function setupComposer_(){
 const sheet=sheet_('Broadcast');
 if(sheet.getRange('A1').getValue()==='GRVUA / BROADCAST')return;
 sheet.getRange('A1:B1').merge().setValue('GRVUA / BROADCAST').setFontWeight('bold').setBackground('#262922').setFontColor('#f5f4eb');
 sheet.getRange('A3:A5').setValues([['Subject'],['Message'],['Status']]);
 sheet.getRange('B3').setNote('Enter the email subject.');sheet.getRange('B4').setNote('Enter your message. Links and newlines are supported.');sheet.getRange('B4').setWrap(true);sheet.setRowHeight(4,220);sheet.setColumnWidth(1,150);sheet.setColumnWidth(2,620);
 sheet.getRange('A7:B7').merge().setValue('GRVUA Newsletter menu → Preview broadcast → Send broadcast. Only confirmed subscribers receive email.').setWrap(true);sheet.setRowHeight(7,50);
}
function dashboardRows_(records){
 const stamp=t=>t?Utilities.formatDate(new Date(t),'Asia/Kolkata','yyyy-MM-dd HH:mm'):'—';
 // Prevent formula evaluation for user-provided email addresses.
 const safeEmail=email=>email?(/^[=+@-]/.test(email)?"'"+email:email):'Removed';
 return [...records].sort((a,b)=>b.requested-a.requested).map(r=>[
  safeEmail(r.email),r.status.toUpperCase(),stamp(r.requested),stamp(r.confirmed),stamp(r.unsubscribed),(r.campaigns||[]).length
 ]);
}
function refreshDashboard_(){
 const sheet=sheet_('Subscribers');
 const snapshot=locked_(()=>{const p=store_();return {records:subscribers_(p).map(x=>x[1]),props:p.getProperties()}});
 const {records,props}=snapshot,byDate={};
 for(const r of records){const day=day_(r.requested);if(!byDate[day])byDate[day]=[0,0,0];byDate[day][0]++;if(r.status==='pending')byDate[day][1]++}
 for(const k of Object.keys(props).filter(k=>k.startsWith('confirmed:'))){const day=k.slice(10);if(!byDate[day])byDate[day]=[0,0,0];byDate[day][2]=Number(props[k])}
 const confirmed=records.filter(r=>r.status==='confirmed').length,pending=records.filter(r=>r.status==='pending').length,unsub=records.filter(r=>r.status==='unsubscribed').length;
 sheet.getRange('A1:K1').breakApart();sheet.clearContents();sheet.clearFormats();sheet.setHiddenGridlines(true);
 const ink='#262922',paper='#f5f4eb',line='#e7e6dd',accent='#df3914';
 sheet.getRange('A1:K1').merge().setValue('GRVUA / NEWSLETTER').setFontWeight('bold').setFontSize(19).setBackground(ink).setFontColor(paper);sheet.setRowHeight(1,46);
 sheet.getRange('A2:K2').merge().setValue('PRIVATE OWNER DASHBOARD  /  Updated '+Utilities.formatDate(new Date(),'Asia/Kolkata','dd MMM yyyy, HH:mm')+' IST  /  Refresh via GRVUA Newsletter menu').setFontColor('#696c61').setFontSize(10).setBackground(paper);sheet.setRowHeight(2,30);
 sheet.getRange('A3:D4').setValues([['CONFIRMED','PENDING','UNSUBSCRIBED','MAIL QUOTA TODAY'],[confirmed,pending,unsub,MailApp.getRemainingDailyQuota()]]).setBackground(paper).setFontColor(ink);
 sheet.getRange('A3:D3').setFontWeight('bold').setFontSize(10);sheet.getRange('A4:D4').setFontSize(26).setFontWeight('bold').setHorizontalAlignment('left');sheet.getRange('A4').setFontColor('#386242');sheet.getRange('B4').setFontColor(accent);sheet.setRowHeight(4,48);
 sheet.getRange('A5:D5').merge().setValue('DAILY ACTIVITY  /  IST').setFontWeight('bold').setFontColor(ink);sheet.getRange('F5:K5').merge().setValue('SUBSCRIBER DIRECTORY  /  PRIVATE').setFontWeight('bold').setFontColor(ink);sheet.setRowHeight(5,32);
 sheet.getRange('A6:D6').setValues([['DATE (IST)','SIGNUPS','PENDING','NEW CONFIRMATIONS']]).setFontWeight('bold').setBackground(line).setFontColor(ink);
 sheet.getRange('F6:K6').setValues([['EMAIL ADDRESS','STATUS','SUBSCRIBED / IST','CONFIRMED / IST','UNSUBSCRIBED / IST','UPDATES SENT']]).setFontWeight('bold').setBackground(line).setFontColor(ink);
 const dates=Object.keys(byDate).sort().reverse();if(dates.length)sheet.getRange(7,1,dates.length,4).setValues(dates.map(d=>[d,...byDate[d]]));
 const rows=dashboardRows_(records);if(rows.length){
  sheet.getRange(7,6,rows.length,6).setNumberFormat('@').setValues(rows).setFontColor(ink).setVerticalAlignment('middle');
  sheet.getRange(7,11,rows.length,1).setNumberFormat('0');
  sheet.getRange(7,6,rows.length,6).setBackgrounds(rows.map((r,i)=>Array(6).fill(i%2?paper:'#ffffff')));
  sheet.getRange(7,7,rows.length,1).setFontWeight('bold').setFontColors(rows.map(r=>[r[1]==='CONFIRMED'?'#386242':r[1]==='PENDING'?accent:'#696c61']));
 }else sheet.getRange('F7').setValue('No subscribers yet.');
 sheet.setColumnWidths(1,4,175);sheet.setColumnWidth(5,24);sheet.setColumnWidth(6,280);sheet.setColumnWidth(7,125);sheet.setColumnWidths(8,3,165);sheet.setColumnWidth(11,130);sheet.setFrozenRows(6);setupComposer_();
}
function draft_(){
 const sheet=sheet_('Broadcast'),subject=String(sheet.getRange('B3').getValue()).trim(),body=String(sheet.getRange('B4').getValue()).trim();
 if(!subject||subject.length>180||/[\r\n]/.test(subject)||!body||body.length>20000)throw Error('Enter a valid subject (up to 180 characters) and message.');
 return {sheet,subject,body,id:hash_(subject+'\n'+body)};
}
function previewBroadcast_(){
 const d=draft_(),recipients=subscribers_(store_()).filter(([k,r])=>r.status==='confirmed'&&!r.campaigns?.includes(d.id)).length;
 SpreadsheetApp.getUi().alert('Preview / '+recipients+' confirmed recipients',d.subject+'\n\n'+d.body.slice(0,1800)+'\n\nEvery message includes an unsubscribe link.',SpreadsheetApp.getUi().ButtonSet.OK);
}
function sendBroadcast_(){
 const d=draft_(),ui=SpreadsheetApp.getUi(),count=subscribers_(store_()).filter(([k,r])=>r.status==='confirmed'&&!r.campaigns?.includes(d.id)).length;
 if(!count){ui.alert('No confirmed recipients remain for this message.');return}
 if(ui.alert('Send this broadcast?',d.subject+'\n\n'+d.body.slice(0,900)+'\n\nSend to '+count+' confirmed subscribers, within today’s free mail quota?',ui.ButtonSet.YES_NO)!==ui.Button.YES)return;
 const result=locked_(()=>{
  const p=store_(),limit=Math.max(0,Math.min(60,MailApp.getRemainingDailyQuota()-10));let sent=0,failed=0,remaining=0;
  for(const [key,r] of subscribers_(p)){
   if(r.status!=='confirmed'||r.campaigns?.includes(d.id))continue;
   if(sent>=limit){remaining++;continue}
   const unsub=deployment_()+'?kind=unsubscribe&token='+key.slice(2)+'.'+r.unsubToken;
   const footer='\n\nYou received this because you confirmed your GRVUA subscription.\nUnsubscribe: '+unsub;
   try{
    MailApp.sendEmail({to:r.email,subject:d.subject,body:d.body+footer,htmlBody:'<div style="font:16px/1.6 Arial;color:#292b24;max-width:560px"><h2 style="border-bottom:1px solid #b4b5aa;padding-bottom:12px">GRVUA</h2><h1>'+esc_(d.subject)+'</h1><p>'+esc_(d.body).replace(/\n/g,'<br>')+'</p><hr><p style="font-size:12px">You received this because you confirmed your GRVUA subscription. <a href="'+esc_(unsub)+'">Unsubscribe</a>.</p></div>',name:SENDER,replyTo:OWNER});
    r.campaigns=[...(r.campaigns||[]),d.id];set_(p,key,r);sent++;
   }catch(err){failed++}
  }
  return {sent,failed,remaining};
 });
 d.sheet.getRange('B5').setValue('Sent '+result.sent+' · Failed '+result.failed+' · Remaining '+result.remaining+' · '+day_(now_()));
 refreshDashboard_();ui.alert('Broadcast result','Sent '+result.sent+' · Failed '+result.failed+' · Remaining '+result.remaining+'. Re-run the same draft to send only unsent recipients.',ui.ButtonSet.OK);
}
