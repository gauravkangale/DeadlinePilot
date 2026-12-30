'use strict';
const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=readFileSync('app.js','utf8');
const helpers=src.split('\n').filter(x=>/^(const (dateValid|safeLink)=)/.test(x)).join('\n');
const ctx=vm.createContext({URL});
vm.runInContext(helpers+'\n'+src.slice(src.indexOf('function parseWorkspaceBackup('),src.indexOf('let pendingBackup=')),ctx);
const a={id:'a',title:'Existing event',date:'2027-01-02T09:00:00.000Z',end:'2027-01-02T10:00:00.000Z',status:'completed',location:'Room 2',link:'https://example.com/',effort:2,priority:5,notes:'Keep history',changedAt:'2027-01-02T12:00:00.000Z'};
const b={...a,id:'b',title:'Restored event',status:'active'};
const pack=events=>JSON.stringify({format:'deadlinepilot.workspace.v1',events});
ctx.raw=pack([a,b]);const records=vm.runInContext('parseWorkspaceBackup(raw)',ctx);
assert.equal(records[0].status,'completed');assert.equal(records[0].notes,a.notes);assert.equal(records[0].changedAt,a.changedAt);assert.equal(records[1].end,b.end);
ctx.current=[{...a,title:'Edited locally'}];ctx.records=[...records,records[1]];
let result=vm.runInContext('mergeWorkspaceBackup(current,records)',ctx);
assert.equal(result.added,1);assert.equal(result.skipped,2);assert.equal(result.events.length,2);assert.equal(result.events[0].title,'Edited locally');
ctx.current=result.events;result=vm.runInContext('mergeWorkspaceBackup(current,records)',ctx);assert.equal(result.added,0);assert.equal(result.skipped,3);
for(const bad of [{...a,title:''},{...a,link:'javascript:alert(1)'},{...a,end:'2027-01-01'},{...a,category:{}},{...a,priority:6},{...a,effort:-1},{...a,status:'fake'},{...a,id:''}]){
 ctx.raw=pack([b,bad]);assert.throws(()=>vm.runInContext('parseWorkspaceBackup(raw)',ctx),/Invalid event at row 2/);
}
ctx.raw=JSON.stringify({format:'unknown',events:[]});assert.throws(()=>vm.runInContext('parseWorkspaceBackup(raw)',ctx),/DeadlinePilot JSON/);
ctx.raw='not json';assert.throws(()=>vm.runInContext('parseWorkspaceBackup(raw)',ctx));
console.log('20 workspace backup assertions passed');

// Exercise the actual import listeners with an in-memory file and simulated storage.
const nodes=new Map();
const getNode=id=>{
 if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',hidden:true,disabled:true,handlers:{},addEventListener(name,fn){this.handlers[name]=fn},close(){this.handlers.close?.()},click(){}});
 return nodes.get(id)
};
const ui=vm.createContext({URL,$:getNode,events:[{...a,title:'Edited locally'}],view:'schedule',accountUser:{email:'owner@example.test'},requireAccount(){return true},render(){},runPlan(){},toast(){},persist(next){ui.events=next;return true}});
vm.runInContext(helpers+'\n'+src.slice(src.indexOf('function parseWorkspaceBackup('),src.indexOf("$('workspace').addEventListener"))+'\n'+src.slice(src.indexOf("$('workspace-dialog').addEventListener('close',clearBackupPreview)"),src.indexOf("$('workspace-history').addEventListener")),ui);
(async()=>{
 const file={size:100,text:async()=>pack([a,b,b])};
 const input=getNode('workspace-file'),status=getNode('workspace-import-status'),confirm=getNode('workspace-import-confirm');
 await input.handlers.change({target:{files:[file]}});
 assert.match(status.textContent,/1 new event · 2 existing or duplicate records skipped/);
 assert.equal(ui.events.length,1);assert.equal(confirm.disabled,false);
 getNode('workspace-import-cancel').handlers.click();assert.equal(ui.events.length,1);assert.equal(confirm.disabled,true);
 await input.handlers.change({target:{files:[file]}});await confirm.handlers.click();
 assert.equal(ui.events.length,2);assert.equal(ui.events[0].title,'Edited locally');assert.equal(ui.events[1].id,'b');
 await input.handlers.change({target:{files:[file]}});assert.equal(confirm.disabled,true);assert.match(status.textContent,/0 new events · 3 existing/);
 await input.handlers.change({target:{files:[{size:12,text:async()=>'{bad'}]}});assert.match(status.textContent,/not valid JSON/);assert.equal(ui.events.length,2);assert.equal(confirm.disabled,true);
 const c={...b,id:'c'};await input.handlers.change({target:{files:[{size:100,text:async()=>pack([c])}]}});
 ui.persist=()=>false;await confirm.handlers.click();assert.match(status.textContent,/No records changed/);assert.equal(ui.events.length,2);
 console.log('15 import interaction assertions passed');
})().catch(err=>{console.error(err);process.exitCode=1});
