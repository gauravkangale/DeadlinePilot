'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('app.js','utf8');
const section=src.slice(src.indexOf('let themeRevealBusy=false;'),src.indexOf("$('theme').addEventListener('click',switchTheme)"));
let light=true,reduced=false,stored,refreshes=0,seen=[];
const classes=new Set();
const root={classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},animate:(frames,opts)=>{seen.push({frames,opts});return {finished:Promise.resolve()}}};
const document={documentElement:root,body:{classList:{contains:()=>light,toggle:(_,next)=>{light=next}}},startViewTransition:apply=>{apply();return {ready:Promise.resolve(),finished:Promise.resolve()}}};
const c=vm.createContext({document,window:{innerWidth:1000,innerHeight:700},$:()=>({getBoundingClientRect:()=>({left:940,top:0,width:60,height:60})}),refreshTheme:()=>refreshes++,localStorage:{setItem:(_,v)=>{stored=v}},matchMedia:()=>({matches:reduced}),Math});
vm.runInContext(section,c);const run=s=>vm.runInContext(s,c);
(async()=>{
 await run('switchTheme({detail:1,clientX:960,clientY:25})');
 assert.equal(light,false);assert.equal(stored,'dark');assert.equal(seen[0].frames.clipPath[0],'circle(0px at 960px 25px)');assert.ok(Number(seen[0].frames.clipPath[1].match(/circle\((\d+)px/)[1])>=Math.hypot(960,675));assert.equal(seen[0].opts.pseudoElement,'::view-transition-new(root)');assert.equal(classes.size,0);
 await run('switchTheme({detail:0})');assert.equal(light,true);assert.equal(stored,'light');assert.equal(seen[1].frames.clipPath[0],'circle(0px at 970px 30px)');
 reduced=true;await run('switchTheme({detail:0})');assert.equal(light,false);assert.equal(seen.length,2);
 reduced=false;document.startViewTransition=undefined;await run('switchTheme({detail:0})');assert.equal(light,true);assert.equal(refreshes,4);
 console.log('Theme reveal: click origin, full-screen radius, keyboard origin, persistence and reduced-motion fallback passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
