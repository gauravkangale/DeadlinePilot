'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app.js','utf8');
const code=src.slice(src.indexOf(' let activeChoice=null;'),src.indexOf(' const monthChoice=makeChoice'));
class Element{
 constructor(tag,text='',cls=''){this.tag=tag;this.textContent=text;this.className=cls;this.children=[];this.attrs={};this.listeners={};this.hidden=false;this.disabled=false}
 append(...items){this.children.push(...items)}
 setAttribute(k,v){this.attrs[k]=String(v)}
 getAttribute(k){return this.attrs[k]??null}
 insertAdjacentElement(_where,e){this.adjacent=e}
 addEventListener(n,fn){this.listeners[n]=fn}
 dispatchEvent(e){this.listeners[e.type]?.(e)}
 focus(){this.focused=true}
 scrollIntoView(){}
 click(){if(!this.disabled)this.listeners.click?.()}
}
const ctx=vm.createContext({el:(...args)=>new Element(...args),Event:class{constructor(type){this.type=type}}});
vm.runInContext(code+'\nthis.makeChoice=makeChoice;this.syncChoices=syncChoices;this.closeChoice=closeChoice;',ctx);
function fixture(id,values,selected,disabled=[]){
 const field=new Element('select');field.id=id;field.setAttribute('aria-label',id);
 field.options=values.map((v,i)=>({value:String(i),textContent:v,disabled:disabled.includes(i)}));
 let value=String(selected);Object.defineProperties(field,{value:{get:()=>value,set:v=>{value=String(v)}},selectedIndex:{get:()=>Number(value)}});
 let changes=0;field.addEventListener('change',()=>changes++);const anchor=new Element('div');
 const button=ctx.makeChoice(field,id,anchor,1),panel=anchor.adjacent||anchor.children[0];
 ctx.syncChoices();return {field,button,panel,changes:()=>changes};
}
const month=fixture('month',['January','February','March'],2,[0]),hour=fixture('hour',Array.from({length:24},(_,i)=>String(i).padStart(2,'0')),14,[0,1]),minute=fixture('minute',Array.from({length:60},(_,i)=>String(i).padStart(2,'0')),37);
assert.ok(month.field.hidden&&hour.field.hidden&&minute.field.hidden);
assert.equal(hour.panel.children.length,24);assert.equal(minute.panel.children.length,60);assert.equal(month.panel.children[2].attrs['aria-selected'],'true');
month.button.click();assert.equal(month.panel.hidden,false);assert.equal(month.panel.children[0].disabled,true);month.panel.children[0].click();assert.equal(month.field.value,'2');
month.panel.children[1].click();assert.equal(month.field.value,'1');assert.equal(month.changes(),1);assert.equal(month.panel.hidden,true);
hour.button.click();minute.button.click();assert.equal(hour.panel.hidden,true);assert.equal(minute.panel.hidden,false);
minute.panel.children[38].click();assert.equal(minute.field.value,'38');assert.equal(hour.field.value,'14');assert.equal(minute.changes(),1);
hour.button.click();ctx.closeChoice(true);assert.equal(hour.panel.hidden,true);assert.equal(hour.button.attrs['aria-expanded'],'false');
console.log('Themed picker choices: native hidden, option counts, disabled choices, selection, isolation and close passed.');
