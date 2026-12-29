'use strict';
const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=readFileSync('app.js','utf8');
const helpers=src.split('\n').filter(l=>/^(const (dateValid|eventStart|eventEnd)=|function (plusDays|onDay|minimumEnd)\()/.test(l)).join('\n');
const model=src.slice(src.indexOf('function midnight('),src.indexOf('function timelineInspect('));
const ctx=vm.createContext({});vm.runInContext(helpers+'\n'+model,ctx);
const make=(id,start,end,status='active')=>({id,date:`2027-01-${start}`,end:end?`2027-01-${end}`:null,status});
const records=[make('a','02T09:00','02T11:00'),make('b','02T10:00','02T12:00'),make('c','02T11:00',null),make('d','01T23:00','02T01:00','completed'),make('e','02T23:00','03T02:00'),make('f','02T09:00','02T10:00','deleted'),make('g','03T00:00',null),make('h','01T21:00','02T00:00')];
ctx.records=records;const out=vm.runInContext('timelineSegments(records,new Date(2027,0,2))',ctx);const by=Object.fromEntries(out.items.map(x=>[x.e.id,x]));
assert.equal(out.items.length,5);assert.equal(by.a.from,540);assert.equal(by.a.to,660);assert.notEqual(by.a.lane,by.b.lane);assert.equal(by.c.point,true);assert.equal(by.c.from,660);assert.equal(by.c.to,660);assert.equal(by.d.from,0);assert.equal(by.d.to,60);assert.equal(by.d.continuesBefore,true);assert.equal(by.e.to,1440);assert.equal(by.e.continuesAfter,true);assert.equal(by.f,undefined);assert.equal(by.g,undefined);assert.equal(by.h,undefined);assert.equal(out.lanes,2);
assert.equal(vm.runInContext("minimumEnd('2027-01-02T15:20').getTime()",ctx),+new Date('2027-01-02T15:21'));assert.equal(vm.runInContext("minimumEnd('2027-01-02T23:59').getTime()",ctx),+new Date('2027-01-03T00:00'));assert.equal(vm.runInContext("minimumEnd('')",ctx),null);console.log('Timeline and minimum end-time assertions passed');

assert.equal(vm.runInContext('timelineMinuteAt(430,100,960)',ctx),495);assert.equal(vm.runInContext('timelineMinuteAt(100,100,960)',ctx),0);assert.equal(vm.runInContext('timelineMinuteAt(1060,100,960)',ctx),1440);assert.equal(vm.runInContext('timelineMinuteAt(-5,100,960)',ctx),0);assert.equal(vm.runInContext('timelineMinuteLabel(495)',ctx),'08:15');assert.equal(vm.runInContext('timelineMinuteLabel(1440)',ctx),'24:00');console.log('Pointer time measurement assertions passed');

vm.runInContext(src.slice(src.indexOf('function shiftedDateTime('),src.indexOf('function spinValue(')),ctx);assert.equal(vm.runInContext("shiftedDateTime('2027-01-02T23:59',1,'minute').getTime()",ctx),+new Date('2027-01-03T00:00'));assert.equal(vm.runInContext("shiftedDateTime('2027-01-02T15:21',-1,'hour',new Date('2027-01-02T15:21')).getTime()",ctx),+new Date('2027-01-02T15:21'));assert.equal(vm.runInContext("shiftedDateTime('2027-01-02T15:21',1,'hour').getTime()",ctx),+new Date('2027-01-02T16:21'));console.log('Inline time adjustment assertions passed');

assert.equal(vm.runInContext("shiftedDateTime('2027-01-31T15:21',1,'month').getTime()",ctx),+new Date('2027-02-28T15:21'));assert.equal(vm.runInContext("shiftedDateTime('2028-02-29T15:21',1,'year').getTime()",ctx),+new Date('2029-02-28T15:21'));assert.equal(vm.runInContext("shiftedDateTime('2027-01-31T15:21',1,'day').getTime()",ctx),+new Date('2027-02-01T15:21'));console.log('Date wheel rollover assertions passed');
