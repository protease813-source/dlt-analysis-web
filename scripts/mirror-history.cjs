'use strict';
// Download only the already public, bounded history; validate before writing.
// No access to the private development repository or personal token.
const fs=require('node:fs/promises');
const E=require('../public/scripts/dlt-engine.js');
const URL='https://dlt-analysis-v1-813.littlepopcorn256.chatgpt.site/api/history';
const RANGE_START='2023-12-01';
const SECOND='https://www.shsportslottery.com/dlt/kjgg.html';
const PRIMARY='https://www.fjtc.com.cn/node_309522.htm?gameType=dlt';
const PATH='public/data/history.json';
function checked(input,previous,now=new Date()){
 const raw=input?.rows;
 if(input?.schema!==1||input?.rangeStart!==RANGE_START||input?.rangeComplete!==true||input?.sourceUrl!==PRIMARY||!Array.isArray(raw)||raw.length<462||raw.length>10000)throw Error('Invalid public range');
 const rows=E.normalize(raw),old=E.normalize(previous.rows);
 if(rows.length!==raw.length||rows.length<old.length||rows[0].issue!=='23138')throw Error('History incomplete');
 const today=now.toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
 for(let i=0;i<rows.length;i++){
  const b=rows[i];if(b.date<RANGE_START||b.date>today)throw Error('Invalid date');
  if(i){const a=rows[i-1],ay=+a.date.slice(0,4),by=+b.date.slice(0,4);
   if(ay===by?+b.issue!==+a.issue+1:by!==ay+1||b.issue.slice(2)!=='001')throw Error('Missing draw')}
 }
 const byIssue=new Map(rows.map(d=>[d.issue,JSON.stringify(d)]));for(const d of old)if(byIssue.get(d.issue)!==JSON.stringify(d))throw Error('Existing history changed');
 const result={schema:1,source:'福建体彩 · 超级大乐透历史开奖',sourceUrl:PRIMARY,scope:'2023 年 12 月起的官方开奖记录',rangeStart:RANGE_START,rangeComplete:true,rows,origin:input.origin==='github-actions'?'github-actions':'seed'};
 const v=input.verification;
 if(v?.issue===rows.at(-1).issue&&v.sourceUrl===SECOND&&['matched','unavailable'].includes(v.status)&&Number.isFinite(Date.parse(v.checkedAt)))
  result.verification={issue:v.issue,status:v.status,sourceUrl:SECOND,checkedAt:v.checkedAt};
 if(Number.isFinite(Date.parse(input.lastSynced)))result.lastSynced=input.lastSynced;
 return result;
}
async function main(){
 const previous=JSON.parse(await fs.readFile(PATH,'utf8'));
 const response=await fetch(URL,{signal:AbortSignal.timeout(30000),redirect:'error'});
 if(!response.ok)throw Error('Public history endpoint HTTP '+response.status);
 const text=await response.text();if(text.length>2000000)throw Error('History exceeds size limit');
 const next=checked(JSON.parse(text),previous);
 await fs.writeFile(PATH+'.tmp',JSON.stringify(next,null,2)+'\n');
 await fs.rename(PATH+'.tmp',PATH);
 console.log('Validated '+next.rows.length+' draws '+next.rows[0].issue+'–'+next.rows.at(-1).issue);
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={checked};
