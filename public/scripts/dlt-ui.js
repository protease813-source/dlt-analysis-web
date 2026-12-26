'use strict';
const e=DLTEngine,$=id=>document.getElementById(id),pad=n=>String(n).padStart(2,'0'),RANGE_START='2023-12-01',STORAGE='dlt-v1-custom-history';
const description={random:'均匀随机抽取不同号码，不依赖历史记录。',hot:'提高统计窗口内高频号码的抽样权重。',cold:'提高统计窗口内低频号码的抽样权重。',omission:'按统计窗口内当前遗漏期数调整抽样权重。',balanced:'前区奇数 2–3 个，和值 60–120，三个分区各至少 1 个；后区随机。',combined:'同时使用历史出现频率和遗漏期数调整抽样权重。'};
const labels={random:'纯随机',hot:'热号',cold:'冷号',omission:'遗漏',balanced:'均衡',combined:'综合'};
let rows=[],page=0,tickets=[],focused=0,generatedMode='random',loadRequest=0;
const limit=(id)=>$(id).value==='all'?Math.max(rows.length,1):Number($(id).value);
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function ball(n,back=false,small=false){return node('span',pad(n),'ball'+(back?' back':'')+(small?' small':''))}
function balls(ticket,small=false,zone=null){
 const out=node('div',undefined,'balls');
 if(zone!=='back')for(const n of ticket.front)out.append(ball(n,false,small));
 if(zone===null)out.append(node('span',undefined,'separator'));
 if(zone!=='front')for(const n of ticket.back)out.append(ball(n,true,small));
 return out;
}
function status(s){$('status').textContent=s}
function formatDate(s){try{return new Date(s).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}catch{return ''}}
function blank(s){return node('p',s,'empty')}
function resetAnalysis(){
 $('test-result').replaceChildren();
 tickets=[];focused=0;renderTickets();
}
function loadData(input,label,persist=true){
 const updated=e.normalize(input).filter(d=>d.date>=RANGE_START);
 if(!updated.length)throw new Error('指定日期范围内没有有效记录');
 rows=updated;page=0;
 if(persist){$('coverage').textContent='自定义数据：仅当前设备保存，由导入者确认来源。';$('verification').textContent='自定义数据未经双来源核验。';try{localStorage.setItem(STORAGE,JSON.stringify(rows))}catch{}}
 status(label);resetAnalysis();render();
}
async function loadOfficial(){
 const request=++loadRequest;$('sample').disabled=true;status('正在读取最新官方历史…');
 try{
  const response=await fetch(document.documentElement.dataset.historyUrl||'./api/history',{cache:'no-store'});
  if(!response.ok)throw new Error('数据服务暂不可用');
  const data=await response.json();
  if(data.schema!==1||!Array.isArray(data.rows))throw new Error('数据格式异常');
  if(request!==loadRequest)return;
  const offline=response.headers.get('X-DLT-Offline')==='1';
  loadData(data.rows,(offline?'离线缓存 · ':'')+'福建体彩官方数据 · '+(data.origin==='github-actions'?'自动同步':data.origin==='seed'?'初始快照':'仓库数据'),false);
  const t=data.lastSynced?' · 最近同步 '+formatDate(data.lastSynced):'';
  $('coverage').textContent=(data.rangeComplete?'已覆盖 2023 年 12 月起的目标范围':'范围以当前记录为准')+t;
  const v=data.verification,latest=rows.at(-1);
  $('verification').textContent=v?.issue===latest.issue&&v.status==='matched'?'最新一期已获福建体彩、上海体彩两方核验一致'+(v.checkedAt?' · '+formatDate(v.checkedAt):''):v?.status==='unavailable'?'最新一期第二来源暂不可用，当前为福建体彩数据。':'最新一期的第二来源核验状态暂未记录。';
  try{localStorage.removeItem(STORAGE)}catch{}
 }catch(err){if(request===loadRequest)status('官方数据读取失败，保留当前记录：'+err.message)}
 finally{if(request===loadRequest)$('sample').disabled=false}
}
function renderOverview(){
 const latest=rows.at(-1),box=$('latest');box.replaceChildren();
 $('total').textContent=rows.length||'—';$('dateRange').textContent=latest?rows[0].date+' 至 '+latest.date:'2023 年 12 月至今';
 if(latest){const d=node('div',undefined,'latest-number');d.append(node('h3','第 '+latest.issue+' 期 · '+latest.date),balls(latest));box.append(d)}else box.append(blank('暂无开奖记录'));
}
function renderFrequency(){
 const s=e.statistics(rows,limit('freqWindow'));$('span').textContent='实际统计 '+s.drawCount+' 期';
 for(const key of ['front','back']){
  const out=$(key),ex=$(key+'Extrema');out.replaceChildren();
  if(!s.drawCount){ex.textContent='暂无数据';continue}
  const sorted=[...s[key]].sort((a,b)=>b.count-a.count||a.number-b.number),hi=sorted[0].count,lo=sorted.at(-1).count;
  ex.textContent='最高频 '+sorted.filter(v=>v.count===hi).map(v=>pad(v.number)).join('、')+' · 最低频 '+sorted.filter(v=>v.count===lo).map(v=>pad(v.number)).join('、');
  for(const v of sorted){
   const line=node('div',undefined,'freq-row'),info=node('div'),bar=node('div',undefined,'bar'),fill=node('span');
   fill.style.width=(100*v.count/Math.max(hi,1))+'%';bar.append(fill);
   info.append(node('div',v.count+' 次 · '+(v.frequency*100).toFixed(1)+'%','freqdesc'),bar);line.append(node('strong',pad(v.number)),info);out.append(line);
  }
 }
}
function renderOmission(){
 const key=$('omissionZone').value,sort=$('omissionSort').value;
 const info=e.omissionDetails(rows,key);
 const value=(a)=>sort==='current'?(a.current??a.lowerBound??-1):a[sort]??-1;
 info.sort((a,b)=>sort==='number'?a.number-b.number:value(b)-value(a)||a.number-b.number);
 $('omissionInfo').textContent='统计全部 '+rows.length+' 期 · '+(key==='front'?'前区 35 个号码':'后区 12 个号码');
 const out=$('omissionRows');out.replaceChildren();
 if(!rows.length){const tr=node('tr'),td=node('td','暂无历史记录');td.colSpan=5;tr.append(td);out.append(tr);return}
 for(const v of info){
  const tr=node('tr'),cell=node('td');cell.append(ball(v.number,key==='back',true));tr.append(cell);
  for(const text of [v.current??('≥'+v.lowerBound),v.max??'—',v.average!==null?v.average.toFixed(1):'—',v.lastIssue??'—'])tr.append(node('td',String(text)));
  out.append(tr)
 }
}
function renderTrend(){
 const key=$('trendZone').value,n=Number($('trendWindow').value),data=e.trend(rows,key,n),max=key==='front'?35:12;
 $('trendInfo').textContent='展示最近 '+data.length+' 期 · '+(key==='front'?'前区 01–35':'后区 01–12')+' · 从早到晚';
 const head=$('trendHead'),out=$('trendRows');head.replaceChildren();out.replaceChildren();
 head.closest('table').classList.toggle('back',key==='back');const h=node('tr');h.append(node('th','期号 / 日期'));for(let i=1;i<=max;i++)h.append(node('th',pad(i)));head.append(h);
 for(const d of data){
  const tr=node('tr'),first=node('td');first.append(node('strong',d.issue),node('span',d.date));tr.append(first);
  for(const c of d.cells){const td=node('td');if(c.hit)td.append(node('span',pad(c.number),'hit'));else td.append(node('span',c.omission??('≥'+c.lowerBound),'miss'));tr.append(td)}out.append(tr);
 }
}
function filtered(){
 const q=$('historySearch').value.trim(),from=$('fromDate').value,to=$('toDate').value;
 return [...rows].reverse().filter(d=>(!q||d.issue.includes(q)||d.date.includes(q))&&(!from||d.date>=from)&&(!to||d.date<=to));
}
function renderHistory(){
 const all=filtered(),pages=Math.max(1,Math.ceil(all.length/20));page=Math.min(Math.max(page,0),pages-1);
 const out=$('history');out.replaceChildren();
 for(const d of all.slice(page*20,page*20+20)){
  const tr=node('tr'),first=node('td'),f=node('td'),b=node('td');
  first.append(node('strong',d.issue+' 期'),node('span',d.date));f.append(balls(d,true,'front'));b.append(balls(d,true,'back'));tr.append(first,f,b);out.append(tr)
 }
 if(!all.length){const tr=node('tr'),cell=node('td','没有匹配的开奖记录','muted');cell.colSpan=3;tr.append(cell);out.append(tr)}
 $('historyMatches').textContent='匹配 '+all.length+' / '+rows.length+' 期';$('page').textContent=(page+1)+' / '+pages;
 $('prev').disabled=page===0;$('next').disabled=page+1>=pages;$('exportHistory').disabled=!all.length;$('exportCsv').disabled=!all.length;
}
function render(){
 renderOverview();renderFrequency();renderOmission();renderTrend();renderHistory();
 $('test').disabled=rows.length<2;
}
function showTicketStats(){
 const out=$('ticketStats');out.replaceChildren();if(!tickets.length){$('ticketFocus').textContent='生成号码后，可点选任意一组查看统计。';return}
 const s=e.ticketSummary(tickets[focused]);$('ticketFocus').replaceChildren(node('p','第 '+(focused+1)+' 组 · '+labels[generatedMode]),balls(tickets[focused],true));
 const entries=[['前区奇数',s.odd],['前区偶数',s.even],['前区和值',s.sum],['一区 01–12',s.zones[0]],['二区 13–24',s.zones[1]],['三区 25–35',s.zones[2]],['后区和值',s.backSum],['后区奇数',s.backOdd],['后区偶数',2-s.backOdd]];
 for(const [label,v] of entries){const d=node('div');d.append(node('span',label),node('strong',String(v)));out.append(d)}
}
function renderTickets(){
 const out=$('tickets');out.replaceChildren();$('copyTickets').disabled=!tickets.length;$('copyStatus').textContent='';
 if(!tickets.length)out.append(blank('点击上方按钮生成号码。'));
 for(let i=0;i<tickets.length;i++){
  const b=node('button',undefined,'ticket'+(focused===i?' selected':''));b.setAttribute('aria-pressed',String(i===focused));b.append(node('span',String(i+1).padStart(2,'0'),'ticket-index'),balls(tickets[i],true));b.onclick=()=>{focused=i;for(const [j,btn] of [...out.querySelectorAll('button')].entries()){btn.classList.toggle('selected',i===j);btn.setAttribute('aria-pressed',String(i===j))}showTicketStats()};out.append(b)
 }
 showTicketStats()
}
function generate(mode,count){
 try{const next=e.batch(rows,mode,limit('window'),count);tickets=next;generatedMode=mode;focused=0;renderTickets()}catch(err){$('tickets').replaceChildren(node('p',err.message,'alert'));tickets=[];showTicketStats();$('copyTickets').disabled=true}
}
function download(content,name,mime){
 const blob=new Blob([content],{type:mime}),link=node('a'),url=URL.createObjectURL(blob);
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
$('sample').onclick=loadOfficial;$('clear').onclick=()=>{try{localStorage.removeItem(STORAGE)}catch{}loadOfficial()};
$('upload').onchange=async ev=>{try{const f=ev.target.files[0];if(!f)return;const value=JSON.parse(await f.text());const data=Array.isArray(value)?value:value.rows;loadData(data,'自定义历史数据');loadRequest++;$('sample').disabled=false}catch(err){status('导入失败，保留原记录：'+err.message)}finally{ev.target.value=''}};
function modeChange(){$('modeDescription').textContent=description[$('mode').value];$('test-result').replaceChildren()}
$('mode').onchange=modeChange;$('window').onchange=()=>{$('test-result').replaceChildren()};
$('generate').onclick=()=>generate($('mode').value,Number($('count').value));$('randomOne').onclick=()=>generate('random',1);$('randomBatch').onclick=()=>generate('random',Number($('count').value));
$('copyTickets').onclick=async()=>{const text=tickets.map(t=>t.front.map(pad).join(' ')+' + '+t.back.map(pad).join(' ')).join('\n');try{await navigator.clipboard.writeText(text);$('copyStatus').textContent='已复制'}catch{$('copyStatus').textContent='无法访问剪贴板，请长按号码手动复制。'}};
$('freqWindow').onchange=renderFrequency;$('omissionZone').onchange=renderOmission;$('omissionSort').onchange=renderOmission;$('trendZone').onchange=renderTrend;$('trendWindow').onchange=renderTrend;
for(const id of ['historySearch','fromDate','toDate'])$(id).oninput=()=>{page=0;renderHistory()};
$('resetHistory').onclick=()=>{for(const id of ['historySearch','fromDate','toDate'])$(id).value='';page=0;renderHistory()};
$('prev').onclick=()=>{page--;renderHistory()};$('next').onclick=()=>{page++;renderHistory()};
$('exportHistory').onclick=()=>download(JSON.stringify(filtered().reverse(),null,2),'DLT-history.json','application/json');
$('exportCsv').onclick=()=>download('\uFEFF期号,开奖日期,前区1,前区2,前区3,前区4,前区5,后区1,后区2\r\n'+filtered().reverse().map(d=>[d.issue,d.date,...d.front.map(pad),...d.back.map(pad)].join(',')).join('\r\n'),'DLT-history.csv','text/csv;charset=utf-8');
$('test').onclick=async()=>{
 const box=$('test-result'),mode=$('mode').value,w=limit('window'),snapshot=rows;
 $('test').disabled=true;box.replaceChildren(node('p','回测计算中…','muted'));
 await new Promise(r=>setTimeout(r,40));
 try{
  const a=e.backtest(snapshot,mode,w),b=e.backtest(snapshot,'random',w);if(snapshot!==rows||mode!==$('mode').value||w!==limit('window'))return;
  const table=node('table'),thead=node('thead'),tbody=node('tbody'),tr=node('tr');for(const x of ['方法','平均前区匹配数','平均后区匹配数'])tr.append(node('th',x));thead.append(tr);
  for(const [label,result] of [[labels[mode],a],['随机对照',b]]){const row=node('tr');for(const x of [label,result.averageFront.toFixed(2),result.averageBack.toFixed(2)])row.append(node('td',x));tbody.append(row)}
  table.append(thead,tbody);const wrap=node('div',undefined,'table-scroll');wrap.append(table);
  box.replaceChildren(node('p','已回测 '+a.tested+' 期，当前窗口 '+w+' 期'),wrap,node('p','随机模拟存在波动，不能证明任何策略能提高未来中奖概率。','note'))
 }catch(err){box.replaceChildren(node('p',err.message,'alert'))}finally{$('test').disabled=rows.length<2}
};
modeChange();render();renderTickets();try{const saved=localStorage.getItem(STORAGE);if(saved)loadData(JSON.parse(saved),'此前保存的自定义数据');else loadOfficial()}catch{loadOfficial()}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
