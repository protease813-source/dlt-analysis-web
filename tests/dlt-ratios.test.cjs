const test=require('node:test'),assert=require('node:assert/strict');
const base=require('../public/scripts/auto-combo-v3.js'),ratio=require('../public/scripts/dlt-ratio-v33.js');
test('精确区间比 2:2:3 与前后区奇偶比',()=>{for(let i=0;i<12;i++){const t=ratio.generate(base,'dlt',{a:7,b:3,zones:[2,2,3],frontOdd:3,backOdd:2,minSpanA:25,minSpanB:3},'random',[],30);assert.deepEqual(t.zoneRatio,[2,2,3]);assert.equal(t.oddFront,3);assert.equal(t.oddBack,2);assert.equal(t.count,63);assert.ok(t.spanA>=25&&t.spanB>=3);}});
test('追加费用与复式注数正确',()=>{const t=ratio.generate(base,'dlt',{a:6,b:3,extra:true,zones:[2,2,2],frontOdd:3,backOdd:1},'random',[],30);assert.equal(t.count,18);assert.equal(t.cost,54);});
test('不选比例时原逻辑仍运行',()=>{const t=ratio.generate(base,'dlt',{a:6,b:3,minSpanA:25},'random',[],30);assert.equal(t.aNumbers.length,6);assert.equal(t.zoneRatio.reduce((a,b)=>a+b,0),6);});
test('冲突与非法区间比应立即拒绝',()=>{assert.throws(()=>ratio.generate(base,'dlt',{a:7,b:3,zones:[2,2,2]},'random',[],30),/区间比/);assert.throws(()=>ratio.generate(base,'dlt',{a:7,b:3,zones:[7,0,0],frontOdd:7},'random',[],30),/冲突/);assert.throws(()=>ratio.generate(base,'dlt',{a:7,b:3,frontOdd:9},'random',[],30),/奇偶比/);});
