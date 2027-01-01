const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const nodes=new Map(),listeners=new Map();let rec;
function make(){return {hidden:true,open:false,value:'',textContent:'',disabled:false,children:[],attrs:{},requestSubmit(){this.submit?.({preventDefault(){}})},classList:{states:new Set(),toggle(c,v){v?this.states.add(c):this.states.delete(c)},add(c){this.states.add(c)},remove(c){this.states.delete(c)}},setAttribute(k,v){this.attrs[k]=v},append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},addEventListener(k,fn){this[k]=fn},querySelectorAll(){return[]},focus(){},show(){this.open=true},close(){this.open=false;this.closeHandler?.()},scrollHeight:0}}
function $(id){if(!nodes.has(id)){const n=make();if(id==='pilot-dialog')n.addEventListener=(k,fn)=>{if(k==='close')n.closeHandler=fn;else n[k]=fn};nodes.set(id,n)}return nodes.get(id)}
class SpeechRecognition{constructor(){rec=this}start(){this.onstart()}stop(){this.onend()}abort(){this.onend()}}
const window={DeadlinePilotAssistantCore:require('./assistant-core.js'),SpeechRecognition,confirm:()=>true};
const context={window,$,el:()=>make(),requireAccount:()=>true,document:{body:make()},setTimeout:()=>1,clearTimeout:()=>{},Date,console,accountEpoch:1,workspaceReady:()=>true,events:[],safeLink:()=>''};
vm.runInNewContext(fs.readFileSync('assistant.js','utf8'),context);
$('pilot-open').onclick();$('pilot-mic').onclick();
assert.equal($('pilot-listening').hidden,false);assert.equal($('pilot-mic').attrs['aria-pressed'],'true');assert.equal($('pilot-mic-label').textContent,'Stop');
rec.onspeechstart();assert.equal($('pilot-voice-status').textContent,'Voice on · speaking');assert.equal($('pilot-listening').classList.states.has('speaking'),true);
rec.onresult({results:[[{transcript:'When is my hackathon?'}]]});assert.equal($('pilot-question').value,'When is my hackathon?');
rec.onspeechend();assert.equal($('pilot-voice-status').textContent,'Voice on · listening');
$('pilot-mic').onclick();assert.equal($('pilot-listening').hidden,true);assert.equal($('pilot-mic').attrs['aria-pressed'],'false');assert.equal($('pilot-question').value,'When is my hackathon?');
$('pilot-close').onclick();assert.equal($('pilot-question').value,'');assert.equal(context.document.body.classList.states.has('pilot-docked'),false);
console.log('Voice UI lifecycle: 12 checks passed (synthetic speech events; microphone not accessed)');

$('pilot-open').onclick();
$('pilot-demo').onclick();
const q=$('pilot-question'), form=$('pilot-form');
q.value='When is my next hackathon?';
q.keydown({key:'Enter',preventDefault(){}});
assert.equal(q.value,'');
assert.ok($('pilot-messages').children.at(-1).children.some(n=>n.children.length));
q.value='what is the timing';
q.keydown({key:'Enter',preventDefault(){}});
assert.equal(q.value,'');
assert.ok($('pilot-messages').children.at(-1).children.some(n=>n.children.length));
q.value='line one';
q.keydown({key:'Enter',shiftKey:true,preventDefault(){throw Error('Shift Enter blocked')}});
assert.equal(q.value,'line one');
q.keydown({key:'Enter',isComposing:true,preventDefault(){throw Error('IME blocked')}});
assert.equal(q.value,'line one');
console.log('6 composer and conversational follow-up checks passed');
