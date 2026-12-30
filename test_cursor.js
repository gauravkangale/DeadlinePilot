'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('app.js','utf8');
const code=source.slice(source.indexOf('(function draftingInteraction(){'),source.indexOf('// A single themed date/time editor'));
let time=100,callback=null,serial=0,stamps=[],squares=[];
const noop=()=>{};let origin=[0,0];
const ctx={strokeRect:(x,y,w,h)=>stamps.push({x,y,w,h,origin:[...origin]}),translate:(x,y)=>{origin=[x,y]},fillRect:(x,y,w,h)=>squares.push({x,y,w,h}),createImageData:()=>({data:new Uint8ClampedArray(160*160*4)}),createPattern:()=>({})};
for(const k of ['setTransform','clearRect','save','restore','beginPath','rect','clip','setLineDash','moveTo','lineTo','stroke','fillText','bezierCurveTo','putImageData','rotate'])ctx[k]=noop;
const handlers=new Map(),classes=new Set(),canvas={getContext:()=>ctx};
const doc={body:{classList:{contains:()=>true}},documentElement:{classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},addEventListener:noop},addEventListener:(name,fn)=>handlers.set(name,fn),createElement:()=>canvas};
const context={document:doc,$:id=>id==='theme'?{addEventListener:noop}:canvas,matchMedia:s=>({matches:s.includes('pointer:fine'),addEventListener:noop}),innerWidth:800,innerHeight:600,devicePixelRatio:1,performance:{now:()=>time},requestAnimationFrame:fn=>{callback=fn;return ++serial},cancelAnimationFrame:()=>{callback=null},addEventListener:noop,Math,Uint8ClampedArray};
vm.runInNewContext(code,context);
const pointer={button:0,pointerType:'mouse',clientX:250,clientY:170,target:{closest:()=>null}};
function frame(t){time=t;const fn=callback;callback=null;stamps=[];squares=[];if(fn)fn()}
handlers.get('pointerdown')(pointer);frame(120);assert.equal(stamps.length,1);assert.deepEqual(stamps[0].origin,[250,170]);const initial=stamps[0].w;assert.ok(squares.at(-1).w<8);
handlers.get('pointerup')();frame(230);assert.equal(stamps.length,1);assert.ok(stamps[0].w>initial);assert.ok(squares.at(-1).w>5);
frame(850);assert.equal(stamps.length,0);const final=squares.at(-1).w;frame(950);assert.equal(stamps.length,0);assert.ok(Math.abs((squares.at(-1)?.w??final)-8)<.05);assert.equal(callback,null);
console.log('Cursor tap: expanding square stamp, press/release, exact origin, expiry passed.');
