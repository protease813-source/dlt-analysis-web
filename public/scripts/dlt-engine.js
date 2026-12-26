/* DLT V2.0: independent, pure analysis core for browser and Node. */
(function(root, factory){
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DLTEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  const range = n => Array.from({length:n}, (_,i)=>i+1);
  function zone(values, size, max){
    if (!Array.isArray(values) || values.length !== size || values.some(v=>!Number.isInteger(v)||v<1||v>max)||new Set(values).size!==size) throw new Error('号码数量、范围或唯一性错误');
    return [...values].sort((a,b)=>a-b);
  }
  function validateDraw(row){
    if (!row || typeof row !== 'object') throw new Error('开奖记录无效');
    const issue=String(row.issue ?? '');
    const date=String(row.date ?? '');
    if (!/^\d{5}$/.test(issue)||issue.slice(2)==='000') throw new Error('期号无效');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||issue.slice(0,2)!==date.slice(2,4))throw new Error('日期或期号年份无效');
    return {issue,date,front:zone(row.front,5,35),back:zone(row.back,2,12)};
  }
  function normalize(rows){
    if(!Array.isArray(rows))throw new Error('历史记录必须为数组');
    const byIssue=new Map();
    for(const row of rows){
      const d=validateDraw(row),old=byIssue.get(d.issue);
      if(old&&JSON.stringify(old)!==JSON.stringify(d))throw new Error('同一期号数据冲突：'+d.issue);
      byIssue.set(d.issue,d);
    }
    const result=[...byIssue.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.issue.localeCompare(b.issue));
    for(let i=1;i<result.length;i++){
      if(result[i].date===result[i-1].date||result[i].issue<=result[i-1].issue)throw new Error('日期或期号顺序冲突');
    }
    return result;
  }
  function sampleWithoutReplacement(max,count,random=Math.random){
    if(!Number.isInteger(max)||!Number.isInteger(count)||count<0||count>max)throw new Error('抽样参数无效');
    const pool=range(max);
    for(let i=0;i<count;i++){
      const r=random();
      if(!Number.isFinite(r)||r<0||r>=1)throw new Error('随机数必须位于[0,1)');
      const j=i+Math.floor(r*(max-i)); [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    return pool.slice(0,count).sort((a,b)=>a-b);
  }
  function randomTicket(random=Math.random){
    return {front:sampleWithoutReplacement(35,5,random),back:sampleWithoutReplacement(12,2,random)};
  }
  function statistics(rows,window=100){
    if(!Number.isInteger(window)||window<1)throw new Error('统计窗口必须为正整数');
    const all=normalize(rows), data=all.slice(-window);
    const calc=(key,max)=>range(max).map(number=>{
      const count=data.reduce((n,row)=>n+Number(row[key].includes(number)),0);
      let omission=null;
      for(let i=all.length-1;i>=0;i--)if(all[i][key].includes(number)){omission=all.length-1-i;break}
      return {number,count,frequency:data.length?count/data.length:null,omission,omissionLowerBound:omission===null?all.length:null};
    });
    return {drawCount:data.length,historyCount:all.length,front:calc('front',35),back:calc('back',12),latest:all.at(-1)||null};
  }
  const modes=['random','hot','cold','omission','balanced','combined'];
  function canonical(mode){return ({uniform:'random',frequency:'hot',inverse:'cold'})[mode]||mode}
  function weight(s,mode){
    const f=s.frequency??0, o=s.omission??s.omissionLowerBound??0;
    switch(mode){
      case 'hot':return 1+5*f;
      case 'cold':return 1+5*(1-f);
      case 'omission':return 1+Math.log1p(o);
      case 'combined':return 1+2*f+Math.log1p(o);
      default:return 1;
    }
  }
  function weightedPick(stats,count,mode,random){
    const pool=stats.map(s=>({number:s.number,weight:weight(s,mode)})), result=[];
    for(let i=0;i<count;i++){
      const total=pool.reduce((n,s)=>n+s.weight,0);
      const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw new Error('随机数无效');
      let target=r*total,j=0;
      while(j<pool.length-1&&target>=pool[j].weight)target-=pool[j++].weight;
      result.push(pool.splice(j,1)[0].number);
    }
    return result.sort((a,b)=>a-b);
  }
  function ticketSummary(ticket){
    const front=zone(ticket.front,5,35),back=zone(ticket.back,2,12);
    const odd=front.filter(n=>n%2).length;
    return {odd,even:5-odd,sum:front.reduce((a,b)=>a+b,0),zones:[front.filter(n=>n<=12).length,front.filter(n=>n>=13&&n<=24).length,front.filter(n=>n>=25).length],backSum:back.reduce((a,b)=>a+b,0),backOdd:back.filter(n=>n%2).length};
  }
  function balanced(front){
    const s=ticketSummary({front,back:[1,2]});
    return s.odd>=2&&s.odd<=3&&s.sum>=60&&s.sum<=120&&s.zones.every(n=>n>=1&&n<=3);
  }
  function statisticalSample(rows,mode='hot',window=100,random=Math.random){
    mode=canonical(mode);
    if(!modes.includes(mode))throw new Error('未知抽样模式');
    if(mode==='random')return randomTicket(random);
    const stats=statistics(rows,window);
    if(mode!=='balanced'&&!stats.drawCount)throw new Error('请先载入历史开奖数据');
    for(let i=0;i<1000;i++){
      const front=weightedPick(stats.front,5,mode,random);
      if(mode==='balanced'&&!balanced(front))continue;
      return {front,back:weightedPick(stats.back,2,mode,random)};
    }
    throw new Error('未抽到符合均衡条件的组合，请重试');
  }
  function batch(rows,mode,window,count,random=Math.random){
    if(!Number.isInteger(count)||count<1||count>20)throw new Error('数量须为 1–20');
    const result=[],seen=new Set();
    for(let i=0;i<count*100&&result.length<count;i++){
      const t=statisticalSample(rows,mode,window,random),key=t.front.join(',')+'+'+t.back.join(',');
      if(!seen.has(key)){seen.add(key);result.push(t)}
    }
    if(result.length!==count)throw new Error('无法生成足够的不同组合，请重试');
    return result;
  }
  function omissionDetails(rows,key){
    const data=normalize(rows);
    if(!['front','back'].includes(key))throw new Error('号码区无效');
    return range(key==='front'?35:12).map(number=>{
      let last=-1;const intervals=[];
      for(let i=0;i<data.length;i++)if(data[i][key].includes(number)){
        if(last>=0)intervals.push(i-last-1);last=i;
      }
      return {number,current:last>=0?data.length-1-last:null,lowerBound:last<0?data.length:null,max:intervals.length?Math.max(...intervals):null,average:intervals.length?intervals.reduce((a,b)=>a+b,0)/intervals.length:null,lastIssue:last>=0?data[last].issue:null};
    });
  }
  function trend(rows,key,window=30){
    const data=normalize(rows);
    if(!['front','back'].includes(key)||!Number.isInteger(window)||window<1)throw new Error('走势参数无效');
    const max=key==='front'?35:12,miss=Array(max).fill(null),unseen=Array(max).fill(0),result=[];
    for(const d of data){
      const cells=range(max).map(n=>{
        if(d[key].includes(n)){miss[n-1]=0;return {number:n,hit:true,omission:0,lowerBound:null}}
        if(miss[n-1]===null){unseen[n-1]++;return {number:n,hit:false,omission:null,lowerBound:unseen[n-1]}}
        miss[n-1]++;return {number:n,hit:false,omission:miss[n-1],lowerBound:null};
      });
      result.push({issue:d.issue,date:d.date,cells});
    }
    return result.slice(-window);
  }
  function matches(ticket,draw){
    const a=zone(ticket.front,5,35),b=zone(ticket.back,2,12);
    const d=validateDraw(draw);
    return {front:a.filter(n=>d.front.includes(n)).length,back:b.filter(n=>d.back.includes(n)).length};
  }
  function backtest(rows,mode='frequency',window=100,random=Math.random){
    const data=normalize(rows);
    let front=0,back=0,n=0;
    const histogram={};
    for(let i=1;i<data.length;i++){
      const m=matches(statisticalSample(data.slice(Math.max(0,i-window),i),mode,window,random),data[i]);
      front+=m.front;back+=m.back;n++;const k=m.front+'+'+m.back;histogram[k]=(histogram[k]||0)+1;
    }
    return {tested:n,averageFront:n?front/n:null,averageBack:n?back/n:null,histogram};
  }
  return {validateDraw,normalize,randomTicket,statistics,statisticalSample,matches,backtest,modes,balanced,batch,ticketSummary,omissionDetails,trend};
});
