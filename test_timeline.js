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

vm.runInContext(src.slice(src.indexOf('function shiftedDateTime('),src.indexOf('function spinValue(')),ctx);
function shift(base,steps,unit,minimum){
 ctx.args=[base,steps,unit,minimum];return vm.runInContext('shiftedDateTime(args[0],args[1],args[2],args[3]?new Date(args[3]):null)?.getTime()??null',ctx);
}
function expect(base,steps,unit,expected,minimum){assert.equal(shift(base,steps,unit,minimum),expected===null?null:+new Date(expected),[base,steps,unit,expected,minimum].join(' '))}
expect('2027-01-02T23:59',1,'minute','2027-01-02T23:00');
expect('2027-01-02T04:00',-1,'minute','2027-01-02T04:59');
expect('2027-01-02T04:58',5,'minute','2027-01-02T04:03');
expect('2027-01-02T23:21',1,'hour','2027-01-02T00:21');
expect('2027-01-02T00:21',-1,'hour','2027-01-02T23:21');
expect('2027-01-02T15:21',-1,'hour',null,'2027-01-02T15:21');
expect('2027-01-02T15:59',1,'minute',null,'2027-01-02T15:21');
expect('2027-01-03T15:59',1,'minute','2027-01-03T15:00','2027-01-02T15:21');
expect('2027-01-02T15:21',1,'hour','2027-01-02T16:21');
expect('2027-12-31T15:21',1,'month','2027-01-31T15:21');
expect('2027-01-31T15:21',-1,'month','2027-12-31T15:21');
expect('2027-01-31T15:21',1,'month','2027-02-28T15:21');
expect('2028-02-29T15:21',1,'year','2029-02-28T15:21');
expect('2027-01-31T15:21',1,'day','2027-01-01T15:21');
expect('2027-02-01T15:21',-1,'day','2027-02-28T15:21');
expect('2028-02-29T15:21',1,'day','2028-02-01T15:21');
expect('2027-02-01T15:21',-1,'day',null,'2027-03-01T00:00');
expect('9999-01-01T15:21',1,'year',null);
expect('1900-01-01T15:21',-1,'year',null);
console.log('Independent wheel ranges: 19 assertions passed (minute/hour/day/month/year, leap dates, end minimum).');
