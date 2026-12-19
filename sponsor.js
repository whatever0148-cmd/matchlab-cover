(()=>{
'use strict';
const $=id=>document.getElementById('sp-'+id), week=604800000, iso=t=>new Date(t).toISOString().slice(0,10);
const monday=t=>t-(new Date(t).getUTCDay()+6)%7*86400000;
const current=()=>monday(Date.parse(iso(Date.now())));
const sample=['date,amount',...[220,350,130,440,280,320,980,250,500,120,365,400].map((x,i)=>iso(current()+(i-12)*week)+','+x)].join('\n');
let weeks,source='Fictional sample',busy=false;
function parse(csv){
 const rows=csv.trim().split(/\r?\n/);
 if(rows.length>20001)throw Error('Use up to 20,000 gift rows.');
 if(/^date\s*,\s*amount(_rm)?$/i.test(rows[0]))rows.shift();
 const sums=new Map(),end=current();
 for(const [i,line] of rows.entries()){
  const m=line.trim().match(/^(\d{4}-\d\d-\d\d)\s*,\s*(\d{1,7}(?:\.\d{1,2})?)$/);
  if(!m)throw Error('Gift '+(i+1)+' needs YYYY-MM-DD,amount.');
  const d=Date.parse(m[1]),a=Math.round(Number(m[2])*100);
  if(!Number.isFinite(d)||iso(d)!==m[1]||d>Date.now()||a<100||a>1000000)throw Error('Check gift '+(i+1)+'. Enter a valid past date and RM 1–10,000.');
  const w=monday(d);
  if(w<end)sums.set(w,(sums.get(w)||0)+window.fee(a));
 }
 if(sums.size<1)throw Error('No complete weeks found. Include gifts from four previous weeks.');
 const start=Math.min(...sums.keys()),n=(end-start)/week;
 if(n<4||n>260)throw Error('Use 4–260 complete weeks ending last Sunday.');
 return Array.from({length:n},(_,i)=>({at:start+i*week,total:sums.get(start+i*week)||0}));
}
function init(root){
 root.innerHTML=`
 <h1>Sponsor desk</h1>
 <div class="sp-grid">
 <div class="sp-balance"><div class="sp-label" id="sp-status"></div><strong id="sp-balance"></strong>
 <dl><div class="sp-line"><dt>Total grant</dt><dd id="sp-grant"></dd></div><div class="sp-line"><dt>Fixed costs</dt><dd id="sp-cost"></dd></div><div class="sp-line"><dt>Fees paid</dt><dd id="sp-paid"></dd></div></dl>
 <p id="sp-next"></p></div>
 <div><h2>Set the budget</h2>
 <form id="sp-form"><div class="sp-controls"><label>Grant (RM)<input id="sp-g" type="number" inputmode="decimal" min="0" max="1000000" step=".01" required></label>
 <label>Fixed costs (RM)<input id="sp-o" type="number" inputmode="decimal" min="0" max="1000000" step=".01" required></label></div>
 <div class="sp-controls"><button>Save budget</button><button type="button" class="sp-alt" id="sp-add">Top up 1 sen</button></div></form>
 <p class="sp-help">Reversed gifts still cost processing fees. The sponsor pays 3% plus RM 0.30 on each covered gift.</p>
 <div class="sp-controls"><button class="sp-alt" id="sp-short">Test 1 sen short →</button></div>
 <p class="sp-help">This resets the grant so the next RM 50 gift falls one sen short, then opens the donor view.</p>
 <p role="status" id="sp-msg"></p></div></div>
 <details open><summary>Plan next week’s fee reserve</summary>
 <div class="sp-grid"><div>
 <div class="sp-label" id="sp-source"></div>
 <div id="sp-bars" class="sp-chart" role="group" aria-label="Weekly fees, oldest to newest"></div>
 <div id="sp-read" class="sp-reading" aria-live="polite"></div>
 <p class="sp-help">Select a bar to see fees for that week. The forecast uses the latest four complete weeks.</p>
 <details id="sp-data"><summary>Import weekly gift history</summary>
 <label>CSV file, up to 1 MB<input type="file" id="sp-file" accept=".csv,text/csv"></label>
 <label>Or paste one gift per row, in RM<textarea id="sp-csv" rows="5" spellcheck="false"></textarea></label>
 <p class="sp-help">Use date,amount. Weeks start Monday UTC, from the first gift week through last Sunday. Blank weeks count as zero. The current week is excluded. Use complete records only. Dates and amounts stay in this browser tab.</p>
 <div class="sp-controls"><button id="sp-load">Use history</button><button id="sp-sample" class="sp-alt">Restore sample</button></div>
 <p role="status" id="sp-err" class="sp-error"></p></details></div>
 <div><label>Reserve method<select id="sp-method"><option value="1">Maximum of four weeks</option><option value="0">Average of four weeks</option></select></label>
 <div class="sp-callout"><span>Suggested reserve</span><b id="sp-rec"></b><span id="sp-to"></span></div>
 <p class="sp-help">The maximum protects against a repeat of recent peaks but may tie up extra funds. Either method can miss a larger surge.</p>
 <div class="sp-controls"><button id="sp-apply">Set grant to this target</button></div>
 <p class="sp-help">Replaces the current grant with saved fixed costs, committed fees and this reserve. It can reduce the grant.</p><p id="sp-result" role="status"></p></div></div>
 <details><summary>Check past forecasts</summary><p id="sp-stats"></p><p class="sp-help">Each row uses just the four preceding weeks. Slack is unused reserve. Underfunding is the amount the reserve missed.</p>
 <div class="sp-scroll"><table><thead><tr><th>Week of</th><th>Fees</th><th>Average</th><th>Maximum</th><th>Underfunding</th><th>Slack</th></tr></thead><tbody id="sp-table"></tbody></table></div></details></details>
 <details><summary>When does covering costs pay off?</summary>
 <p>Historical US dollars only. This comparison uses a 40,000-person fundraising experiment. It does not predict Malaysian gifts or change your RM budget.</p>
 <div class="sp-controls"><label>Contacts<input id="sp-count" type="number" value="10000" min="1" max="10000000" required></label>
 <label>Effect retained (%)<input id="sp-rate" type="number" min="0" max="100" value="10" step="0.1" required></label>
 <label>Later loss (USD total)<input id="sp-loss" type="number" min="0" max="100000000" value="0" step="0.01" required></label></div>
 <div id="sp-model" class="sp-callout" aria-live="polite"></div>
 <p class="sp-help">Compare full cost coverage with announcing a lead gift or offering an equal match. The same sponsor budget is used once in each case. After assumed fees of 3% plus $0.30, the historical advantage per contact was $0.94890 versus lead and $1.04585 versus match. Multiply by contacts and the retained fraction, then subtract future losses. This point estimate excludes uncertainty. It assumes sufficient funds for all campaign costs. Fee coverage alone was never tested.</p>
 <p class="sp-help"><a href="https://doi.org/10.1126/science.1253932" target="_blank" rel="noopener">Published experiment ↗</a> · <a href="https://doi.org/10.7910/DVN/27366" target="_blank" rel="noopener">Research data ↗</a></p></details>
 <details id="sp-long"><summary>Cat Heroes · Long histories</summary>
 <p class="sp-label">Historical replay · EUR</p>
 <h2>How many weeks would run short?</h2>
 <p>We replayed 104 weeks of public contributions to <a href="https://opencollective.com/cat-heroes" target="_blank" rel="noopener">Cat Heroes ↗</a>, a group helping stray cats in Greece. From 16 December 2024 through 13 December 2026, 164 credits totalled €3,373. Half the weeks had no gifts.</p>
 <p class="sp-help">A fictional 3% fee rounded to cents plus €0.30 per gift yields €150.39 in fees. Actual charges are unknown. The euro data cannot change your ringgit budget.</p>
 <div id="sp-replay"></div>
 <p class="sp-callout">The four-week maximum missed the fewest weeks. The adaptive rule left €153.98 less idle but ran short eight more times. The 52-week lag had the lowest weighted loss.</p>
 <p class="sp-help">The <a href="https://graphql-docs-v2.opencollective.com/" target="_blank" rel="noopener">Open Collective API ↗</a> supplied 291 positive euro contribution credits across 2022-01-31 to 2026-12-13, excluding the first and last observed weeks. Earlier weeks train the rules. Contributions can include sponsorships. Refund debits are excluded. This single-group replay cannot predict new giving. This independent analysis uses only public data and implies no endorsement.</p>
 <h2>Test your own history</h2>
 <p>Import at least 78 complete weeks in the reserve planner above. Week 79 starts the comparison. Every rule uses the same test weeks, resetting the balance each Monday.</p>
 <p id="sp-long-status" class="sp-callout" role="status"></p>
 <div id="sp-local"></div>
 <div class="sp-controls">
 <label>Long-history rule<select id="sp-long-method"><option value="">Select a rule</option><option value="3">52-week lag</option><option value="4">Adaptive 80th</option></select></label>
 <button class="sp-alt" id="sp-import">Import RM gifts ↑</button></div>
 <div class="sp-controls"><p id="sp-long-rec" aria-live="polite"></p><button id="sp-long-apply" disabled>Review grant change</button></div>
 <p id="sp-long-result" role="status"></p>
 <p class="sp-help">The seasonal rule repeats the fee from 52 weeks ago. The adaptive rule averages that fee with the four-week mean, rounds to the nearest sen and adds the 21st smallest of the last 26 errors (actual minus baseline). The result cannot fall below zero. The 80th percentile does not guarantee coverage.</p>
 <p class="sp-help">Weighted loss counts each unit of shortfall four times and each idle unit once. This assumption favours avoiding shortfalls. All five methods see only past fees. The ledger still checks each gift against funds remaining.</p>
 </details>`;
 $('csv').value=sample;weeks=parse(sample);
 $('method').onchange=forecast;
 compare($('replay'),catFees,catFees.length-104,'€');
 $('long-method').onchange=longTarget;
 $('long-apply').onclick=()=>{
  const reserve=longReserve();
  if(reserve===null)return;
  const target=base()+reserve;
  if(confirm('Change the saved grant from '+window.money(window.state.grant)+' to '+window.money(target)+'? This includes saved fixed costs, fees already committed and '+window.money(reserve)+' for next week.'))set(target,window.state.overhead,'long');
 };
 $('import').onclick=()=>{
  $('data').parentElement.closest('details').open=true;
  $('data').open=true;
  $('csv').focus()
 };
 $('sample').onclick=()=>{$('csv').value=sample;$('file').value='';load('Fictional sample')};
 $('load').onclick=()=>load('Imported history');
 $('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 try{if(f.size>1000000)throw Error('Use a CSV up to 1 MB.');$('csv').value=await f.text();load('Imported history')}catch(err){$('err').textContent=err.message}};
 $('form').onsubmit=e=>{e.preventDefault();set(Math.round(100*$('g').value),Math.round(100*$('o').value))};
 $('add').onclick=()=>set(window.state.grant+1,window.state.overhead);
 $('short').onclick=()=>set(base()+window.fee(5000)-1,window.state.overhead,'short');
 $('apply').onclick=()=>set(base()+recommended(),window.state.overhead,'apply');
 for(const k of ['count','rate','loss'])$(k).oninput=model;
 model();
}
function load(label){
 try{weeks=parse($('csv').value);source=label;$('err').textContent='';$('result').textContent='History updated.';forecast()}
 catch(e){$('err').textContent=e.message+' Previous history is still active.'}
}
const paid=()=>window.state.receipts.reduce((v,r)=>v+(r.covered?r.fee:0),0),base=()=>paid()+window.state.overhead;
async function set(grant,overhead,mode){
 if(busy)return;
 busy=true;
 const el=$(mode==='long'?'long-result':mode==='apply'?'result':'msg');
 el.className='';el.textContent='Saving…';
 try{
  if(grant>1e8)throw Error('Target exceeds RM 1,000,000. Choose a smaller reserve.');
  await window.action({type:'configure',grant,overhead});
  el.textContent='Budget saved at '+window.money(grant)+'.';
  if(mode==='short')window.go('give')
 }catch(e){el.className='sp-error';el.textContent=e.message}finally{busy=false}
}
function estimate(n){
 const a=weeks.slice(n-4,n).map(w=>w.total);
 return [Math.round(a.reduce((x,y)=>x+y,0)/4),Math.max(...a)];
}
const recommended=()=>estimate(weeks.length)[+$('method').value];
// Simulated weekly fee cents from the Cat Heroes replay. Never included in RM forecasts.
const catFees=[219, 39, 0, 0, 348, 0, 0, 0, 348, 39, 0, 0, 117, 270, 0, 0, 0, 309, 78, 0, 0, 387, 0, 0, 0, 0, 207, 0, 0, 180, 207, 0, 0, 0, 219, 90, 78, 0, 0, 348, 39, 0, 0, 387, 0, 0, 0, 117, 270, 0, 0, 0, 129, 258, 0, 0, 717, 0, 0, 0, 39, 348, 0, 0, 0, 270, 0, 0, 0, 270, 0, 0, 0, 180, 90, 0, 0, 0, 270, 0, 0, 0, 270, 0, 0, 0, 180, 90, 0, 0, 0, 270, 0, 0, 0, 270, 0, 0, 0, 0, 390, 0, 0, 90, 270, 0, 90, 0, 360, 0, 0, 0, 90, 270, 0, 0, 90, 270, 0, 0, 0, 270, 90, 0, 0, 90, 270, 45, 0, 90, 270, 0, 0, 0, 270, 90, 0, 0, 90, 270, 0, 0, 0, 360, 0, 217, 0, 270, 90, 0, 0, 90, 360, 90, 0, 0, 360, 0, 0, 0, 360, 0, 60, 0, 90, 420, 90, 60, 0, 330, 0, 0, 0, 180, 210, 0, 0, 0, 390, 0, 135, 0, 330, 150, 0, 90, 0, 390, 135, 0, 360, 480, 0, 0, 0, 480, 0, 0, 0, 60, 480, 0, 0, 0, 525, 0, 0, 0, 180, 345, 0, 0, 180, 345, 0, 0, 0, 645, 0, 0, 0, 465, 60, 45, 0, 60, 510, 33, 0, 90, 570, 0, 0, 90, 570, 0, 0, 0, 90, 660, 0, 0, 129, 660, 0, 0, 135, 300, 909, 39, 150, 90, 984, 0];
const rules=['Previous week','Four-week mean','Four-week maximum','52-week lag','Adaptive 80th'];
function predict(f,n){
 const total=i=>f[i-4]+f[i-3]+f[i-2]+f[i-1];
 const baseline=i=>Math.round((total(i)+4*f[i-52])/8);
 const errors=[];
 for(let j=n-26;j<n;j++)errors.push(f[j]-baseline(j));
 errors.sort((a,b)=>a-b);
 return [f[n-1],Math.round(total(n)/4),Math.max(...f.slice(n-4,n)),f[n-52],Math.max(0,baseline(n)+errors[20])]
}
function compare(box,f,start,symbol){
 box.replaceChildren();
 if(f.length<=start)return;
 const rows=rules.map(()=>({miss:0,short:0,idle:0,worst:0}));
 for(let i=start;i<f.length;i++){
  predict(f,i).forEach((v,j)=>{
   const d=f[i]-v,r=rows[j];
   if(d>0)r.miss++;
   r.short+=Math.max(d,0);r.idle+=Math.max(-d,0);r.worst=Math.max(r.worst,d)
  })
 }
 const scroll=document.createElement('div');scroll.className='sp-scroll';scroll.tabIndex=0;
 const table=document.createElement('table');
 table.innerHTML='<thead><tr><th>Rule</th><th>Weeks short</th><th>Deficit</th><th>Idle</th><th>Worst deficit</th><th>Weighted loss</th></tr></thead>';
 const body=table.createTBody(),cash=x=>symbol+(x/100).toFixed(2);
 rows.forEach((r,i)=>{
  const row=body.insertRow();
  for(const value of [rules[i],r.miss+'/'+(f.length-start),cash(r.short),cash(r.idle),cash(r.worst),((4*r.short+r.idle)/100).toFixed(2)])row.insertCell().textContent=value
 });
 scroll.append(table);box.append(scroll)
}
function longReserve(){
 const method=$('long-method').value;
 if(weeks.length<78||!['3','4'].includes(method))return null;
 return predict(weeks.map(w=>w.total),weeks.length)[+method]
}
function longTarget(){
 const r=longReserve(),valid=r!==null;
 $('long-apply').disabled=!valid;
 $('long-rec').textContent=valid?'Suggested reserve '+window.money(r)+' · Grant '+window.money(base()+r):'';
 $('long-result').textContent=''
}
function longHistory(){
 const n=weeks.length,ready=n>=78;
 $('long-method').disabled=!ready;
 if(!ready)$('long-method').value='';
 $('long-status').textContent=source+' · '+n+' weeks. '+(!ready?'Add '+(78-n)+' earlier weeks to enable both methods.':n===78?'Both rules can forecast. Add another earlier week to compare past performance.':'Test weeks starting '+iso(weeks[78].at)+' through '+iso(weeks[n-1].at)+'.');
 compare($('local'),weeks.map(w=>w.total),78,'RM ');
 longTarget()
}
function forecast(){
 longHistory();
 const m=window.money,method=+$('method').value,recommend=recommended();
 $('source').textContent=source+' · last '+Math.min(weeks.length,16)+' of '+weeks.length+' weeks';
 $('rec').textContent=m(recommend);
 $('to').textContent='Target grant '+m(base()+recommend);
 const bars=$('bars'),view=weeks.slice(-16),high=Math.max(1,...view.map(w=>w.total));
 bars.replaceChildren();
 for(const w of view){
  const b=document.createElement('button');
  b.style.height=(100*w.total/high)+'%';
  b.title='Week of '+iso(w.at)+' · '+m(w.total);
  b.setAttribute('aria-label',b.title);
  b.onclick=()=>{for(const a of bars.children)a.setAttribute('aria-pressed',String(a===b));$('read').textContent=b.title};
  bars.appendChild(b)
 }
 bars.lastChild.click();
 const table=$('table');table.replaceChildren();
 let short=0,slack=0,miss=0;
 for(let i=4;i<weeks.length;i++){
  const est=estimate(i),w=weeks[i],d=w.total-est[method];
  short+=Math.max(0,d);slack+=Math.max(0,-d);if(d>0)miss++;
  const row=table.insertRow();
  for(const s of [iso(w.at),m(w.total),m(est[0]),m(est[1]),m(Math.max(0,d)),m(Math.max(0,-d))])row.insertCell().textContent=s
 }
 $('stats').textContent=weeks.length===4?'Add an earlier week to test the forecast.':miss+' of '+(weeks.length-4)+' weeks underfunded. Total shortfall '+m(short)+'. Total slack '+m(slack)+'.';
}
function model(){
 const box=$('model');box.replaceChildren();
 if(['count','rate','loss'].some(k=>!$(k).checkValidity())){box.textContent='Enter valid values to compare offers.';return}
 const usd=x=>x.toLocaleString('en-US',{style:'currency',currency:'USD'});
 for(const [name,gap] of [['lead gift',.94890],['equal match',1.04585]]){
  const pre=gap*Number($('count').value)*Number($('rate').value)/100;
  const b=document.createElement('p');b.textContent='Versus '+name+' · '+usd(pre-Number($('loss').value))+' net difference. Break-even loss '+usd(pre)+'.';box.appendChild(b)
 }
}
window.renderSponsor=()=>{
 const root=document.getElementById('sponsor');
 if(!$('form'))init(root);
 const {grant,overhead}=window.state,bal=grant-base(),m=window.money;
 $('g').value=(grant/100).toFixed(2);$('o').value=(overhead/100).toFixed(2);
 $('grant').textContent=m(grant);$('cost').textContent=m(overhead);$('paid').textContent=m(paid());
 $('status').textContent=bal<0?'Fixed cost shortfall':'Available for fees';
 $('balance').textContent=m(Math.abs(bal));
 const diff=bal-window.fee(5000);
 $('next').textContent=diff>=0?'A new RM 50 gift qualifies for full coverage.':'A new RM 50 gift needs '+m(-diff)+' more for full coverage.';
 $('msg').textContent='';$('result').textContent='';
 forecast()
};
})();
