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
 <p class="sp-help"><a href="https://doi.org/10.1126/science.1253932" target="_blank" rel="noopener">Published experiment ↗</a> · <a href="https://doi.org/10.7910/DVN/27366" target="_blank" rel="noopener">Research data ↗</a></p></details>`;
 $('csv').value=sample;weeks=parse(sample);
 $('method').onchange=forecast;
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
 const el=$(mode==='apply'?'result':'msg');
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
function forecast(){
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
