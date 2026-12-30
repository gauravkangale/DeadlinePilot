'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('app.js','utf8');
const state=src.slice(src.indexOf('let accountUser='),src.indexOf('function closeToast'));
const lifecycle=src.slice(src.indexOf('const accountDialog='),src.indexOf("$('account-tile').addEventListener"));
const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',value:'',open:false,inert:false,hidden:false,classList:{toggle(){}},setAttribute(){},replaceChildren(){this.textContent=''},close(){this.open=false},showModal(){this.open=true},focus(){}});return nodes.get(id)};
const A={uid:'a',displayName:'Account A',email:'a@example.test'},B={uid:'b',displayName:'Account B',email:'b@example.test'};
const data=id=>({revision:0,events:[{id,title:'PRIVATE '+id}]});
let read=async user=>data(user.uid),write=async()=>({revision:1});
let signoutCalls=0,cloudMerges=0,failMerge=false,writes=0;
const mem=new Map(),localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};

const service={signOut:async()=>{signoutCalls++},read:(...args)=>read(...args),write:(...args)=>{writes++;return write(...args)},mergeGuest:async(user,events)=>{if(failMerge)throw Error('offline');cloudMerges++;return {revision:1,events:[...data(user.uid).events,...events]}}};
const noop=()=>{};
const c=vm.createContext({localStorage,TextEncoder,$:node,window:{DeadlinePilotAuth:service},document:{body:{classList:{toggle(){}}},querySelectorAll:()=>[]},
events:[],generation:0,highlightId:null,selectedDay:null,filter:'all',historyFilter:'completed',view:'schedule',weekStart:null,timelineDay:null,timelineStripWeek:null,
closeToast:noop,hideTimeWheel:noop,clearBackupPreview:noop,refreshWorkspaceStats:noop,resetForm:noop,startOfWeek:d=>d,midnight:d=>d,setDraftHeading:noop,hideTimelineTip:noop,render:noop,renderTimeline:noop,runPlan:noop,parseWorkspaceBackup:s=>JSON.parse(s).events,toast:noop,A,B});
const run=s=>vm.runInContext(s,c);
vm.runInContext(state+lifecycle,c);
(async()=>{
 await run('connectAccount(A)');
 assert.equal(run('events[0].title'),'PRIVATE a');assert.equal(node('account-layout').inert,false);assert.equal(node('account-profile-name').textContent,'Account A');assert.equal(node('account-profile-email').textContent,'a@example.test');assert.equal(node('account-profile-status').textContent,'Connected');
 let delayed;read=user=>user===A?new Promise(r=>{delayed=r}):Promise.resolve(data(user.uid));
 const old=run('connectAccount(A)');assert.equal(node('account-layout').inert,true);
 await run('connectAccount(B)');assert.equal(run('events[0].title'),'PRIVATE b');
 delayed(data('a'));await old;assert.equal(run('events[0].title'),'PRIVATE b');assert.equal(node('account-profile-email').textContent,'b@example.test');
 let finishWrite;write=()=>new Promise(r=>{finishWrite=r});
 const pending=run("persist([{id:'b',title:'B edit'}])");
 read=async user=>data(user.uid);await run('connectAccount(A)');
 finishWrite({revision:1});assert.equal(await pending,false);assert.equal(run('events[0].title'),'PRIVATE a');
 run('requestSignOut()');assert.equal(node('account-signout-confirm').open,true);assert.equal(signoutCalls,0);
 run('cancelSignOut()');assert.equal(node('account-signout-confirm').open,false);assert.equal(run('accountReady'),true);assert.equal(signoutCalls,0);
 await run('confirmSignOut()');assert.equal(signoutCalls,0);
 run('requestSignOut()');await run('confirmSignOut()');assert.equal(signoutCalls,1);assert.equal(node('account-signout-confirm').open,false);
 await run('connectAccount(null)');assert.equal(run('events.length'),0);assert.equal(node('account-layout').inert,false);assert.equal(node('account-profile-details').hidden,true);assert.equal(node('account-profile-email').textContent,'');assert.equal(node('account-profile-name').textContent,'');
 assert.equal(await run('persist([])'),true);assert.equal(run('workspaceReady()'),true);
 assert.equal(run('accountReady'),false);assert.equal(node('account-name').textContent,'Sign in with Google');
 const prevWrites=writes;
 await run("persist([{id:'guest-1',title:'LOCAL GUEST'}])");assert.equal(writes,prevWrites);
 await run('connectAccount(null)');assert.equal(run('events[0].title'),'LOCAL GUEST');assert.equal(run('guestReady'),true);
 await run('connectAccount(A)');assert.equal(cloudMerges,1);assert.equal(run('events.length'),2);assert.equal(localStorage.getItem('deadlinepilot.guest.v1'),null);
 await run('connectAccount(null)');assert.equal(run('events.length'),0);
 await run("persist([{id:'guest-2',title:'LOCAL RETRY'}])");failMerge=true;
 await run('connectAccount(A)');assert.equal(run('accountReady'),false);assert.equal(node('account-layout').inert,true);assert.equal(JSON.parse(localStorage.getItem('deadlinepilot.guest.v1')).owner,'a');
 await run('connectAccount(B)');assert.equal(run('events[0].title'),'PRIVATE b');assert.equal(run('events.length'),1);assert.equal(cloudMerges,1);
 failMerge=false;await run('connectAccount(A)');assert.equal(cloudMerges,2);assert.equal(run('events[1].title'),'LOCAL RETRY');assert.equal(localStorage.getItem('deadlinepilot.guest.v1'),null);
 await run('connectAccount(null)');assert.equal(run('events.length'),0);assert.equal(run('guestReady'),true);
 console.log('Account UI isolation and guest workflow: local-only save/reload, account transfer, retry, cross-account protection and sign-out passed');
})().catch(err=>{console.error(err);process.exitCode=1});
