(()=>{
'use strict'
const $=id=>document.getElementById(id), file=location.protocol==='file:',key='MatchLab.Sandbox.v1'
const fresh=()=>({grant:30000,overhead:10000,receipts:[],version:0})
window.state=fresh()
const fee=window.fee=n=>Math.floor((3*n+50)/100)+30
const money=window.money=n=>(n<0?'−':'')+'RM '+(Math.abs(n)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const balance=s=>s.grant-s.overhead-s.receipts.reduce((z,r)=>z+(r.covered?r.fee:0),0)
const net=r=>(r.reversed?0:r.amount)-(r.covered?0:r.fee)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let view='give',step='pick',value=5000,custom=false,review,done,busy=false,memory=false
const stale='Campaign updated. Check the refreshed amounts and confirm again.'
function warn(text=''){$('alert').textContent=text;if(text)$('alert').scrollIntoView({block:'nearest'})}
if(file)try{localStorage.setItem(key+'.probe','1');localStorage.removeItem(key+'.probe')}catch{memory=true}
$('storage').textContent=file?(memory?'Session only · sample records':'Saved in this browser · sample records'):'Local ledger · sample records'
function readLocal(){return memory?structuredClone(state):JSON.parse(localStorage.getItem(key)||'null')||fresh()}
function local(a){
 let s=readLocal(),r=s.receipts.find(x=>x.id===a.id)
 if(a.type==='give'&&r){if(r.amount===a.amount&&r.covered===a.covered)return s;throw Error('Receipt ID already used.')}
 if(a.version!==s.version)throw Error(stale)
 const cents=x=>Number.isInteger(x)&&x>=0&&x<=1e8
 if(a.type==='give'){
  if(typeof a.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(a.id)||typeof a.covered!=='boolean'||!cents(a.amount)||a.amount<100||a.amount>1e6)throw Error('Invalid gift.')
  if(a.covered&&balance(s)<fee(a.amount))throw Error(stale)
  s.receipts.push({id:a.id,amount:a.amount,fee:fee(a.amount),covered:a.covered,reversed:false,at:new Date().toISOString()})
 }else if(a.type==='configure'){
  if(!cents(a.grant)||!cents(a.overhead))throw Error('Enter valid amounts.')
  s.grant=a.grant;s.overhead=a.overhead
  if(s.receipts.some(x=>x.covered)&&balance(s)<0)throw Error('Existing sponsor fees must remain funded.')
 }else if(a.type==='reverse'){if(!r)throw Error('Unknown receipt.');if(r.reversed)return s;r.reversed=true}
 else if(a.type==='reset'){s={...fresh(),version:s.version}}
 else throw Error('Unknown action.')
 s.version++
 if(!memory)localStorage.setItem(key,JSON.stringify(s))
 return s
}
async function request(a){
 if(file)return a?(navigator.locks? navigator.locks.request(key,()=>local(a)):local(a)):readLocal()
 const res=await fetch(a?'/api/action':'/api/state',a?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(a)}:{cache:'no-store'})
 const s=await res.json()
 if(!res.ok)throw Error(res.status===409&&s.error.includes('Another tab')?stale:s.error)
 return s
}
window.action=async p=>{
 if(busy)throw Error('A transaction is still being recorded.')
 busy=true
 try{
  window.state=await request({version:state.version,...p})
  warn();step='pick';render();return state
 }catch(e){
  try{let latest=await request();if(latest.version!==state.version){window.state=latest;step='pick';render()}}catch{}
  throw e
 }finally{busy=false}
}
const arrow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 12H21M14 5L21 12L14 19"/></svg>'
const check='<svg viewBox="0 0 24 24" fill="#094f39" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7 12l3 3 7-7" stroke="white" stroke-width="2" fill="none"/></svg>'
const row=(k,v,c='')=>'<div class="hrow '+c+'"><span>'+k+'</span><b>'+v+'</b></div>'
function breakdown(a,c){
 return '<div class="proof">'+(c?check+'Sponsor covers the processing fee':'The sponsor cannot cover this fee')+'</div>'+row('Processing fee · 3% + RM 0.30',money(fee(a)))+row('For Milo’s care',money(a-(c?0:fee(a))),'net')
}
function quote(){
 const valid=Number.isSafeInteger(value)&&value>=100&&value<=1000000
 $('details').innerHTML=valid?breakdown(value,balance(state)>=fee(value)):'<p>Enter RM 1 to RM 10,000 with up to two decimals.</p>'
 $('review').disabled=!valid
}
function draw(){
 document.querySelector('.mast nav').hidden=step==='review'
 const root=$('checkout')
 if(step==='pick'){
 root.innerHTML='<div class="kicker">Veterinary recovery</div><h1>Help Milo <br><em>walk again<svg viewBox="0 0 290 13" aria-hidden="true"><path d="M3 9 Q124 -5 287 7 Q290 9 281 11 Q149 5 6 13Z" fill="#ffc34b"/></svg></em></h1><p class="intro">Your gift helps pay for Milo’s follow-up vet visits and physiotherapy after a leg injury.</p><div class="gift-head">Choose a one-time gift</div><div class="gift-grid">'+[2500,5000,10000,0].map(a=>'<button data-value="'+a+'" aria-pressed="'+(custom?a===0:value===a)+'">'+(a?'RM '+a/100:'Other')+'</button>').join('')+'</div>'+(custom?'<label class="custom">Amount in RM<input id="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00"></label>':'')+'<div id="details"></div><button id="review" class="cta">Review gift'+arrow+'</button><span class="faint">Practice gift · No payment details required</span>'
 if(custom){$('amount').value=value>0?(value/100).toFixed(2):'';$('amount').oninput=e=>{let t=e.target.value.trim();value=/^\d+(\.\d{0,2})?$/.test(t)?Math.round(+t*100):0;quote()}}
 quote()
 }else if(step==='review'){
 const r=review
 root.innerHTML='<button class="link" id="back">← Edit gift</button><h1>Review gift</h1><p>Cedar Lane Rescue will use your gift for Milo’s follow-up vet visits and physiotherapy.</p>'+row('One-time gift',money(r.amount))+breakdown(r.amount,r.covered)+(r.covered?'<p>The sponsor pays '+money(fee(r.amount))+' separately. Your full '+money(r.amount)+' goes to Milo’s care.</p>':'<label class="consent"><input type="checkbox" id="consent"> I agree to deduct '+money(fee(r.amount))+' from my gift for processing.</label>')+'<button class="cta" id="confirm" '+(r.covered?'':'disabled')+'>Confirm demo gift'+arrow+'</button><span class="faint">This is a demo. No money will be collected.</span>'
 if(!r.covered)$('consent').onchange=()=>$('confirm').disabled=!$('consent').checked
 }else{
 const r=done
 root.innerHTML='<div class="kicker">Sample receipt</div><h1>Gift recorded</h1><p class="receipt-id">'+esc(r.id)+'</p>'+row('Gift to Cedar Lane Rescue',money(r.amount))+row(r.covered?'Fee paid by sponsor':'Fee paid from gift',money(r.fee))+row('For Milo’s care',money(net(r)),'net')+'<p>No funds were transferred. This is a demonstration receipt.</p><button class="cta" id="download">Download receipt ↓</button><div class="buttons"><a href="#receipts">View all receipts</a><button class="link" id="again">Try another gift</button></div>'
 }
}
function reveal(){draw();if(innerWidth<=800)$('checkout').scrollIntoView({block:'start'})}
$('checkout').onclick=async e=>{
 let b=e.target.closest('button');if(!b||b.disabled)return
 if(b.hasAttribute('data-value')){value=+b.dataset.value;custom=!value;draw();if(custom)$('amount').focus();return}
 if(b.id==='review'){review={type:'give',version:state.version,id:'ML-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase(),amount:value,covered:balance(state)>=fee(value)};step='review';reveal()}
 if(b.id==='back'){step='pick';reveal()}
 if(b.id==='confirm'){
  if(!review.covered&&!$('consent').checked)return
  b.disabled=true
  let r=review
  try{let s=await action(r);done=s.receipts.find(x=>x.id===r.id);if(view==='give'){step='done';reveal()}}catch(err){b.disabled=false;warn(err.message)}
 }
 if(b.id==='download')download(done)
 if(b.id==='again')go('give')
}
function save(name,text,type='text/plain'){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function download(r){save(r.id+'.txt',['MATCHLAB  /  DEMO RECEIPT','Fictional Cedar Lane Rescue · Milo’s care','No actual payment. Not a tax receipt.',r.id,r.at,r.reversed?'Reversed':'Recorded','Gift: '+money(r.amount),'Fee: '+money(r.fee)+' paid by '+(r.covered?'sponsor':'shelter from gift'),'Net programme balance change: '+money(net(r))].join('\n'))}
function csv(){
 const cell=v=>{let s=String(v);return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'}
 save('MatchLab-demo.csv',['demo_id,utc,gift_sen,fee_sen,covered,reversed,net_sen',...state.receipts.map(r=>[r.id,r.at,r.amount,r.fee,r.covered,r.reversed,net(r)].map(cell).join(','))].join('\r\n'),'text/csv')
}
function ledger(){
 let rows=state.receipts
 $('receipts').innerHTML='<div class="kicker">Demo ledger</div><div class="ledger-top"><h1>Receipts</h1><div class="buttons"><button class="neutral" id="reset">Reset demo</button><button class="cta" id="export" '+(!rows.length?'disabled':'')+'>Export CSV ↓</button></div></div><h2>'+money(rows.reduce((n,r)=>n+net(r),0))+' net for care</h2><p>Reversals refund the full gift. The original processing fee stays with the processor, so a reversed ordinary gift costs the shelter that fee.</p>'+(!rows.length?'<p>No gifts yet. <a href="#give">Try a demo gift →</a></p>':rows.map((r,i)=>'<div class="record"><span class="receipt-id">'+esc(r.id)+'<small>'+esc(new Date(r.at).toLocaleString())+'</small></span><span>'+money(r.amount)+'<small>'+money(r.fee)+' fee · '+(r.covered?'Sponsor':'Ordinary')+'</small></span><span>'+money(net(r))+' net<small>'+(r.reversed?'Reversed':'Recorded')+'</small></span><div class="buttons"><button class="link" data-save="'+i+'">Receipt ↓</button>'+(r.reversed?'':'<button class="neutral" data-reverse="'+i+'">Reverse</button>')+'</div></div>').reverse().join(''))
}
function confirmAction(title,text,p){
 $('modalTitle').textContent=title;$('modalText').textContent=text;$('cancel').onclick=()=>$('modal').close()
 let version=state.version
 $('proceed').onclick=async()=>{$('modal').close();try{await action({...p,version})}catch(e){warn(e.message)}}
 $('modal').showModal()
}
$('receipts').onclick=e=>{
 let b=e.target.closest('button');if(!b)return
 if(b.id==='reset')confirmAction('Reset demo?','This removes all demo receipts and restores the original sponsor budget.',{type:'reset'})
 if(b.id==='export')csv()
 if(b.dataset.save)download(state.receipts[b.dataset.save])
 if(b.dataset.reverse){let r=state.receipts[b.dataset.reverse];confirmAction('Reverse '+money(r.amount)+'?',r.id+' will be marked reversed. The '+money(r.fee)+' processing fee is retained.',{type:'reverse',id:r.id})}
}
function render(){
 document.querySelector('.mast nav').hidden=false
 for(let v of ['give','sponsor','receipts'])$(v).hidden=v!==view
 document.querySelectorAll('.mast nav a').forEach(a=>{if(a.hash==='#'+view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})
 $('qty').textContent=state.receipts.length?' ('+state.receipts.length+')':''
 if(view==='give')draw();else if(view==='receipts')ledger();else window.renderSponsor()
}
window.go=v=>{
 view=['give','sponsor','receipts'].includes(v)?v:'give'
 if(location.hash!=='#'+view)history.pushState(null,'','#'+view)
 step='pick';value=5000;custom=false;warn();render();scrollTo(0,0)
}
onhashchange=()=>go(location.hash.slice(1))
document.querySelectorAll('.mast a').forEach(a=>a.onclick=e=>{e.preventDefault();go(a.hash.slice(1))})
async function sync(){
 if(busy)return
 try{const current=await request();if(!busy&&current.version>state.version){window.state=current;step='pick';render();warn(stale)}}catch(e){warn(e.message)}
}
if(file)addEventListener('storage',e=>{if(e.key===key)sync()})
addEventListener('focus',sync)
request().then(s=>{window.state=s;go(location.hash.slice(1))}).catch(e=>warn('Could not load demo. '+e.message))
})()
