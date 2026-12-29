// decode professional upgrade layer — preserves existing data/auth
(function(){
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const num=v=>{const x=parseFloat(v);return isFinite(x)?x:null};
 const fmt=v=>v==null?'–':(Math.round(v*100)/100).toLocaleString();
 const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function allTrades(){try{return trades()}catch(e){return[]}}
 function closed(){return allTrades().filter(t=>t.result&&t.result!=='Open').sort((a,b)=>(a.date||'')<(b.date||'')?-1:1)}
 function pl(t){return num(t.pnl)??((num(t.r)??0)*(num(t.riskAmt)??0))}
 function equitySVG(){
  const c=closed(); if(!c.length) return '<p class="mu">Close trades to see equity curve.</p>';
  let eq=0; const pts=[0,...c.map(t=>eq+=pl(t))];
  const mx=Math.max(...pts,0),mn=Math.min(...pts,0),rg=(mx-mn)||1;
  const X=i=>20+i*(560/Math.max(pts.length-1,1)), Y=v=>170-((v-mn)/rg)*140;
  return `<svg viewBox="0 0 600 200" style="width:100%;height:auto" role="img" aria-label="Equity curve"><line x1="20" x2="580" y1="${Y(0)}" y2="${Y(0)}" stroke="#445" stroke-dasharray="4"/><polyline points="${pts.map((v,i)=>X(i)+','+Y(v)).join(' ')}" fill="none" stroke="#b4f06a" stroke-width="3" stroke-linejoin="round"/><text x="20" y="16" fill="#9aa" font-size="12">Equity (P&L) peak ${fmt(mx)} · now ${fmt(eq)}</text></svg>`;
 }
 function byDay(){
  const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],m={};
  closed().forEach(t=>{const d=new Date(t.date);if(isNaN(d))return;const k=days[d.getDay()];(m[k]=m[k]||[]).push(t)});
  const rows=days.filter(d=>m[d]).map(d=>{const ts=m[d],w=ts.filter(t=>t.result==='Win').length,net=ts.reduce((a,t)=>a+pl(t),0);
   return `<tr><td>${d}</td><td>${ts.length}</td><td>${fmt(w/ts.length*100)}%</td><td class="${net>=0?'pos':'neg'}">${fmt(net)}</td></tr>`}).join('');
  return rows?`<div class="wrap"><table><tr><th>Day</th><th>Closed</th><th>Win rate</th><th>Net P&L</th></tr>${rows}</table></div>`:'<p class="mu">No dated closed trades yet.</p>';
 }
 function dailyWarning(){
  const today=new Date().toISOString().slice(0,10);
  const todays=closed().filter(t=>(t.date||'').slice(0,10)===today);
  const net=todays.reduce((a,t)=>a+pl(t),0), losses=todays.filter(t=>t.result==='Loss').length;
  const limit=num(localStorage.getItem('decodeDailyLossLimit'))||0;
  if(limit>0&&net<=-limit) return `<div class="warn"><b>Daily loss limit hit:</b> today ${fmt(net)} (limit -${fmt(limit)}). Stop trading, review tomorrow.</div>`;
  if(losses>=3) return `<div class="warn"><b>Risk warning:</b> ${losses} losses today, net ${fmt(net)}. Consider stopping for the day.</div>`;
  return `<div class="ok">Today: ${todays.length} closed · net ${fmt(net)} · ${losses} losses. ${limit?'Daily loss limit -'+fmt(limit):''}</div>`;
 }
 const INSTRUMENTS={
  XAUUSD:{label:'XAUUSD · Gold',contract:100,pip:0.1,price:2650,lev:25,note:'1 pip = $0.10 move · 1 lot = 100 oz · pip value $10/lot'},
  XAGUSD:{label:'XAGUSD · Silver',contract:5000,pip:0.01,price:31,lev:25,note:'1 pip = $0.01 · 1 lot = 5,000 oz · pip value $50/lot'},
  EURUSD:{label:'EURUSD',contract:100000,pip:0.0001,price:1.085,lev:100,note:'1 pip = 0.0001 · pip value $10/lot'},
  GBPUSD:{label:'GBPUSD',contract:100000,pip:0.0001,price:1.27,lev:100,note:'1 pip = 0.0001 · pip value $10/lot'},
  AUDUSD:{label:'AUDUSD',contract:100000,pip:0.0001,price:0.65,lev:100,note:'1 pip = 0.0001 · pip value $10/lot'},
  NZDUSD:{label:'NZDUSD',contract:100000,pip:0.0001,price:0.59,lev:100,note:'1 pip = 0.0001 · pip value $10/lot'},
  USDJPY:{label:'USDJPY',contract:100000,pip:0.01,price:155,lev:100,jpy:true,note:'1 pip = 0.01 · pip value ≈ 1000 ÷ price'},
  GBPJPY:{label:'GBPJPY',contract:100000,pip:0.01,price:197,lev:100,jpy:true,gbpjpy:true,note:'1 pip = 0.01 · pip value uses USDJPY approx (price ÷ 1.27)'},
  EURJPY:{label:'EURJPY',contract:100000,pip:0.01,price:168,lev:100,jpy:true,eurjpy:true,note:'1 pip = 0.01 · pip value uses USDJPY approx (price ÷ 1.085)'},
  USDCAD:{label:'USDCAD',contract:100000,pip:0.0001,price:1.36,lev:100,quote:true,note:'Pip value ≈ $10 ÷ price'},
  USDCHF:{label:'USDCHF',contract:100000,pip:0.0001,price:0.88,lev:100,quote:true,note:'Pip value ≈ $10 ÷ price'},
  BTCUSD:{label:'BTCUSD · Bitcoin',contract:1,pip:1,price:97000,lev:5,note:'1 point = $1 move · 1 lot = 1 BTC · $1/point/lot'},
  ETHUSD:{label:'ETHUSD · Ethereum',contract:10,pip:0.1,price:3400,lev:5,note:'1 pip = $0.10 · 1 lot = 10 ETH · pip value $1/lot'},
  US30:{label:'US30 · Dow Jones',contract:1,pip:1,price:44000,lev:15,note:'1 point = 1 index point · $1/point/lot (verify broker spec)'},
  NAS100:{label:'NAS100 · Nasdaq',contract:1,pip:1,price:21000,lev:15,note:'1 point = 1 index point · $1/point/lot (verify broker spec)'},
  SPX500:{label:'SPX500 · S&P 500',contract:1,pip:1,price:6000,lev:15,note:'1 point = 1 index point · $1/point/lot (verify broker spec)'},
  USOIL:{label:'USOIL · Crude Oil',contract:1000,pip:0.01,price:70,lev:15,note:'1 pip = $0.01 · 1 lot = 1,000 barrels · pip value $10/lot'}
 };
 function pipValue(spec,price){
  if(spec.jpy){const usdjpy=spec.gbpjpy?price/1.27:spec.eurjpy?price/1.085:price;return 1000/usdjpy}
  if(spec.quote)return 10/price;
  return spec.contract*spec.pip;
 }
 function riskCalc(){
  const sel=localStorage.getItem('decodeInstr')||'XAUUSD',spec=INSTRUMENTS[sel]||INSTRUMENTS.XAUUSD;
  const opts=Object.entries(INSTRUMENTS).map(([k,v])=>`<option value="${k}" ${k===sel?'selected':''}>${v.label}</option>`).join('');
  return `<div class="card pro" id="pro-risk"><h2>Lot Size Calculator</h2>
  <div class="f">
   <label>Account Balance<input id="pr-acct" type="number" inputmode="decimal" min="0" step="any" value="${esc(localStorage.getItem('decodeAcct')||10000)}"></label>
   <label>Risk Percentage<input id="pr-risk" type="number" inputmode="decimal" min="0" step="any" value="${esc(localStorage.getItem('decodeRisk')||1)}"></label>
   <label>Instrument<select id="pr-instr">${opts}</select></label>
   <label>Entry Price<input id="pr-entry" type="number" inputmode="decimal" min="0" step="any" placeholder="Entry price" value="${esc(localStorage.getItem('decodeEntry')||spec.price)}"></label>
   <label>Exit Price<input id="pr-exit" type="number" inputmode="decimal" min="0" step="any" placeholder="Stop loss exit price" value="${esc(localStorage.getItem('decodeExit')||+(spec.price-spec.pip*50).toFixed(5))}"></label>
  </div>
  <button type="button" class="pri" id="pr-calc" style="min-height:44px;padding:10px 22px;margin-top:10px">Calculate</button>
  <div class="out" id="pr-out" style="margin-top:12px"></div>
  <p class="mu">Exit Price is your stop-loss price. Lot Size = Risk Amount ÷ loss per lot, rounded down to 0.01.</p></div>`;
 }
 function calcRisk(){
  const g=id=>num(($('#'+id)||{}).value),out=$('#pr-out'); if(!out)return;
  const key=($('#pr-instr')||{}).value||'XAUUSD',spec=INSTRUMENTS[key];
  localStorage.setItem('decodeInstr',key);
  const acct=g('pr-acct'),riskPct=g('pr-risk'),entry=g('pr-entry'),exit=g('pr-exit');
  const raw=id=>{const el=$('#'+id);return el?el.value:''};
  localStorage.setItem('decodeAcct',raw('pr-acct'));localStorage.setItem('decodeRisk',raw('pr-risk'));
  localStorage.setItem('decodeEntry',raw('pr-entry'));localStorage.setItem('decodeExit',raw('pr-exit'));
  if(acct==null||riskPct==null||entry==null||exit==null){out.innerHTML='<p class="warn">Enter Account Balance, Risk Percentage, Entry Price and Exit Price.</p>';return}
  if(acct<=0){out.innerHTML='<p class="warn">Account Balance must be greater than 0.</p>';return}
  if(riskPct<=0||riskPct>100){out.innerHTML='<p class="warn">Risk Percentage must be between 0 and 100 (example: 1 for 1%).</p>';return}
  if(entry<=0||exit<=0){out.innerHTML='<p class="warn">Entry Price and Exit Price must be greater than 0.</p>';return}
  const riskAmt=acct*riskPct/100;
  const distance=Math.abs(entry-exit);
  if(!distance){out.innerHTML='<p class="warn">Entry Price and Exit Price cannot be the same.</p>';return}
  const pips=distance/spec.pip;
  const pv=pipValue(spec,entry);
  const lossPerLot=pips*pv;
  const lots=Math.floor((riskAmt/lossPerLot)*100+1e-9)/100;
  out.innerHTML=`<div style="font-size:28px">Lot Size: <b class="pos">${lots.toFixed(2)}</b></div>
   <div class="grid" style="margin-top:10px">
    <div class="card"><span class="mu">Risk Amount</span><b>$${fmt(riskAmt)}</b></div>
    <div class="card"><span class="mu">Price Distance</span><b>${fmt(distance)}</b></div>
    <div class="card"><span class="mu">Distance (pips/points)</span><b>${fmt(pips)}</b></div>
   </div>
   ${lots<0.01?'<p class="warn">Risk too small for minimum 0.01 lot at this distance.</p>':''}`;
 }


 // BUGFIX: index.html has a global document click handler that calls render()
 // for ANY button, rewriting #app and destroying this calculator (looks like
 // a page refresh with cleared boxes). Intercept Calculate in capture phase
 // before it bubbles there, and just recalculate in place.
 document.addEventListener('click',e=>{
  const b=e.target&&e.target.closest?e.target.closest('#pr-calc'):null;
  if(!b)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  calcRisk();
 },true);
 let injecting=false;
 function inject(){
  if(injecting)return; injecting=true;
  try{ injectOnce(); } finally { injecting=false; }
 }
 function injectOnce(){
  const app=$('#app'); if(!app||document.body.classList.contains('gate'))return;
  const h1=app.querySelector('h1')?.textContent||'';
  if(h1==='Overview'&&!$('#pro-dash')){
    const d=document.createElement('div');d.id='pro-dash';d.className='pro';
    const c=closed(),net=c.reduce((a,t)=>a+pl(t),0),exp=c.length?net/c.length:null;
    const best=c.length?Math.max(...c.map(pl)):null,worst=c.length?Math.min(...c.map(pl)):null;
    d.innerHTML=`<h2>Professional dashboard</h2>${dailyWarning()}
     <div class="grid" style="margin-top:12px">
      <div class="card"><span class="mu">Expectancy / trade</span><b class="${exp>=0?'pos':'neg'}">${fmt(exp)}</b></div>
      <div class="card"><span class="mu">Best trade</span><b class="pos">${fmt(best)}</b></div>
      <div class="card"><span class="mu">Worst trade</span><b class="neg">${fmt(worst)}</b></div>
      <div class="card"><span class="mu">Closed trades</span><b>${c.length}</b></div></div>
     <div class="card" style="margin-top:12px"><b style="font-size:15px">Equity curve</b>${equitySVG()}</div>
     <div class="card" style="margin-top:12px"><b style="font-size:15px">Performance by day</b>${byDay()}</div>
     ${riskCalc()}`;
    app.appendChild(d); calcRisk();
    d.addEventListener('input',calcRisk); d.addEventListener('change',calcRisk); const cb=d.querySelector('#pr-calc'); if(cb)cb.addEventListener('click',calcRisk); const ins=d.querySelector('#pr-instr'); if(ins)ins.addEventListener('change',()=>{const s=INSTRUMENTS[ins.value]; if(s){const e=d.querySelector('#pr-entry'),x=d.querySelector('#pr-exit'); if(e)e.value=s.price; if(x)x.value=+(s.price-s.pip*50).toFixed(5);} calcRisk();});
  }
  if(h1==='Trade Journal'&&!$('#pro-tools')){
    const bar=document.createElement('div');bar.id='pro-tools';bar.className='pro-tools';
    const saved=window.__proSearch||{q:'',r:''};
    bar.innerHTML=`<input id="pro-search" placeholder="Search pair, result, quality, date, ID…" value="${esc(saved.q)}">
     <select id="pro-result"><option value="">All results</option>${['Win','Loss','Breakeven','Open'].map(x=>`<option ${saved.r===x?'selected':''}>${x}</option>`).join('')}</select>
     <button id="pro-print">Print / PDF</button>`;
    const h2=[...app.querySelectorAll('h2')].find(x=>x.textContent==='Trades');
    if(h2)h2.after(bar); else app.prepend(bar);
    const filter=()=>{window.__proSearch={q:$('#pro-search').value||'',r:$('#pro-result').value};const q=window.__proSearch.q.toLowerCase(),r=window.__proSearch.r;
      $$('#app table tr').slice(1).forEach(tr=>{const tx=tr.textContent.toLowerCase();
        tr.style.display=(!q||tx.includes(q))&&(!r||tx.includes(r.toLowerCase()))?'':'none'})};
    bar.addEventListener('input',filter);bar.addEventListener('change',filter);if(saved.q||saved.r)filter();
    $('#pro-print').onclick=()=>window.print();
  }
  if(h1==='Strategy Analytics'&&!$('#pro-analytics')){
    const d=document.createElement('div');d.id='pro-analytics';d.className='pro card';
    d.innerHTML=`<h2>By day of week</h2>${byDay()}<p class="mu">Pair, setup quality, strategy and session breakdowns are in the tables above. Export CSV from Trade Journal for Excel analysis.</p>`;
    app.appendChild(d);
  }
 }
 function bottomNav(){
  if($('#bottomnav')||document.body.classList.contains('gate'))return;
  const nav=document.createElement('div');nav.id='bottomnav';nav.setAttribute('aria-label','Main navigation');
  nav.innerHTML=[['dashboard','Overview'],['journal','Journal'],['analytics','Analytics'],['settings','Settings']].map(([k,l])=>`<button data-tab="${k}">${l}</button>`).join('');
  document.body.appendChild(nav);
  nav.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$$('#bottomnav button').forEach(x=>x.classList.toggle('on',x===b));document.body.classList.remove('open');const target=document.querySelector(`#nav button[data-tab="${b.dataset.tab}"]`);if(target)target.click();setTimeout(syncNav,0);window.scrollTo({top:0,behavior:'smooth'})});
 }
 function syncNav(){const h1=document.querySelector('#app h1')?.textContent||'';const byH1={'Overview':'dashboard','Trade Journal':'journal','Strategy Analytics':'analytics','Settings':'settings'}[h1];$$('#bottomnav button').forEach(b=>b.classList.toggle('on',byH1?b.dataset.tab===byH1:!!document.querySelector(`#nav button[data-tab="${b.dataset.tab}"].on`)))}
 new MutationObserver(()=>setTimeout(()=>{inject();bottomNav();syncNav()},50)).observe(document.body,{childList:true,subtree:true});
 document.addEventListener('click',()=>setTimeout(syncNav,0),true);
 setTimeout(()=>{inject();bottomNav();syncNav()},500); setInterval(()=>{bottomNav();syncNav()},1000);
})();
// Team invite layer
(function(){
 const invite=()=>location.origin+location.pathname+'?team=main';
 function panel(){
  if(document.querySelector('#team-invite')||document.body.classList.contains('gate'))return;
  const app=document.querySelector('#app'); if(!app)return;
  const h1=app.querySelector('h1')?.textContent||'';
  if(!['Settings','Overview'].includes(h1))return;
  const d=document.createElement('div');d.id='team-invite';d.className='card pro team-invite';
  d.innerHTML=`<h2>👥 Team Journal sharing</h2>
  <p>Share this invite link with your team. They sign up / sign in, then tap <b>Team Journal</b> in the workspace menu — everyone sees and can add the same shared trades. Personal Journal stays private.</p>
  <label>Invite link<input id="team-link" readonly value="${invite()}"></label>
  <label>Invite code<input id="team-code" readonly value="MAIN"></label>
  <div class="row" style="margin-top:10px">
   <button class="pri" id="team-copy">Copy invite link</button>
   <button id="team-share">Share…</button>
   <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Join my decode Team Journal: '+invite()+' (code MAIN)')}"><button>WhatsApp</button></a>
   <button id="team-open">Open Team Journal</button>
  </div>
  <ol class="mu"><li>Teammate opens invite link</li><li>Signs up with email + password (confirm email if asked)</li><li>Signs in and selects <b>Team Journal</b> workspace</li><li>Adds trades with + New trade — visible to whole team</li></ol>
  <p class="mu">⚠️ Anyone who signs up can access the shared Team Journal, so share the link only with trusted teammates. Never share your password.</p>
  <p id="team-msg" class="pos"></p>`;
  app.appendChild(d);
  const msg=t=>{const m=document.querySelector('#team-msg');if(m)m.textContent=t};
  d.querySelector('#team-copy').onclick=async()=>{try{await navigator.clipboard.writeText(invite());msg('Invite link copied ✓')}catch(e){document.querySelector('#team-link').select();document.execCommand('copy');msg('Invite link copied ✓')}};
  d.querySelector('#team-share').onclick=async()=>{if(navigator.share){try{await navigator.share({title:'decode Team Journal',text:'Join my decode Team Journal (code MAIN)',url:invite()})}catch(e){}}else msg('Use Copy invite link or WhatsApp.')};
  d.querySelector('#team-open').onclick=()=>{const b=document.querySelector('#ws button[data-ws="team"]');if(b)b.click();window.scrollTo({top:0,behavior:'smooth'})};
 }
 function banner(){
  if(!new URLSearchParams(location.search).has('team'))return;
  try{if(sessionStorage.getItem('decodeTeamBannerDismissed'))return}catch(e){}
  const inTeam=typeof S!=='undefined'&&!S.gate&&S.ws==='team';
  const old=document.querySelector('#team-banner');if(inTeam){if(old)old.remove();return}
  if(old)return;
  const app=document.querySelector('#app');if(!app)return;
  const b=document.createElement('div');b.id='team-banner';b.className='warn';
  b.innerHTML=document.body.classList.contains('gate')
   ?'👥 You were invited to a <b>Team Journal</b> (code <b>MAIN</b>). Sign up / sign in below, then select <b>Team Journal</b> workspace.'
   :'👥 Team invite accepted (code <b>MAIN</b>). Select <b>Team Journal</b> in the workspace menu to see shared trades. <button id="team-banner-open">Open Team Journal</button>';
  b.innerHTML+=' <button id="team-banner-close" aria-label="Dismiss" title="Dismiss">×</button>';
  app.prepend(b);
  const dismiss=()=>{try{sessionStorage.setItem('decodeTeamBannerDismissed','1')}catch(e){}b.remove()};
  const c=b.querySelector('#team-banner-close');if(c)c.onclick=dismiss;
  const o=b.querySelector('#team-banner-open');if(o)o.onclick=()=>{dismiss();const x=document.querySelector('#ws button[data-ws="team"]');if(x)x.click()};
 }
 new MutationObserver(()=>setTimeout(()=>{panel();banner()},60)).observe(document.body,{childList:true,subtree:true});
 setTimeout(()=>{panel();banner()},600);
})();
