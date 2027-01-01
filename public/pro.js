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
  nav.innerHTML=[['dashboard','Overview'],['journal','Journal'],['analytics','Analytics'],['news','News'],['settings','Settings']].map(([k,l])=>`<button data-tab="${k}">${l}</button>`).join('');
  document.body.appendChild(nav);
  nav.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$$('#bottomnav button').forEach(x=>x.classList.toggle('on',x===b));document.body.classList.remove('open');const target=document.querySelector(`#nav button[data-tab="${b.dataset.tab}"]`);if(target)target.click();setTimeout(syncNav,0);window.scrollTo({top:0,behavior:'smooth'})});
 }
 function syncNav(){const h1=document.querySelector('#app h1')?.textContent||'';const byH1={'Overview':'dashboard','Trade Journal':'journal','Strategy Analytics':'analytics','News':'news','Settings':'settings'}[h1];$$('#bottomnav button').forEach(b=>b.classList.toggle('on',byH1?b.dataset.tab===byH1:!!document.querySelector(`#nav button[data-tab="${b.dataset.tab}"].on`)))}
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
  <p class="mu">Team access is allowlist-only: a teammate must sign up first, then the owner adds their email in Supabase (team_members). Never share your password.</p>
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

// Improvements 2027-01-02: weekly report, mistake/emotion tags, risk, goal,
// streaks, session stats, leaderboard, news links, local price alerts,
// rule-based review, funded tracker (Settings only), print/PDF.
(function(){
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const num=v=>{const x=parseFloat(v);return isFinite(x)?x:null};
 const fmt=v=>v==null||!isFinite(v)?'–':(Math.round(v*100)/100).toLocaleString();
 const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const EMOTIONS=['Not recorded','Calm','Confident','Fearful','Greedy','Frustrated','Bored','Rushed'];
 const MISTAKES=['None','FOMO','Revenge','Overtrading','Early entry','Late entry','Moved SL','Oversized','News trade','No confirmation','Other'];
 const all=()=>{try{return trades()}catch(e){return[]}};
 const closed=()=>all().filter(t=>t.result&&t.result!=='Open'&&(t.date||'')).sort((a,b)=>a.date<b.date?-1:1);
 const pl=t=>num(t.pnl)??((num(t.r)??0)*(num(t.riskAmt)??0));
 const sumR=ts=>ts.reduce((a,t)=>a+(num(t.r)??0),0);
 const winPct=ts=>ts.length?fmt(ts.filter(t=>t.result==='Win').length/ts.length*100)+'%':'–';
 const dayMs=864e5, dstr=d=>d.toISOString().slice(0,10);
 function weekReport(){
  const now=Date.now(),c=closed();
  const cur=c.filter(t=>now-new Date(t.date)<7*dayMs),prev=c.filter(t=>{const a=now-new Date(t.date);return a>=7*dayMs&&a<14*dayMs});
  const row=(l,ts)=>`<tr><td>${l}</td><td>${ts.length}</td><td>${winPct(ts)}</td><td class="${sumR(ts)>=0?'pos':'neg'}">${fmt(sumR(ts))}R</td><td class="${ts.reduce((a,t)=>a+pl(t),0)>=0?'pos':'neg'}">${fmt(ts.reduce((a,t)=>a+pl(t),0))}</td></tr>`;
  return `<div class="card"><b style="font-size:15px">Weekly report</b><div class="wrap"><table><tr><th>Period</th><th>Closed</th><th>Win rate</th><th>Net R</th><th>Net P&L</th></tr>${row('Last 7 days',cur)}${row('Previous 7 days',prev)}</table></div></div>`;
 }
 function groupTable(title,key,fallback){
  const m={};closed().forEach(t=>{let v=t[key];if(!v&&fallback)v=fallback(t);v=v||'Not recorded';(m[v]=m[v]||[]).push(t)});
  const rows=Object.entries(m).sort((a,b)=>sumR(b[1])-sumR(a[1])).map(([v,ts])=>`<tr><td>${esc(v)}</td><td>${ts.length}</td><td>${winPct(ts)}</td><td class="${sumR(ts)>=0?'pos':'neg'}">${fmt(sumR(ts))}R</td><td>${fmt(ts.reduce((a,t)=>a+pl(t),0))}</td></tr>`).join('');
  return `<div class="card"><b style="font-size:15px">${title}</b>${rows?`<div class="wrap"><table><tr><th>${title.split(' ')[0]}</th><th>Closed</th><th>Win rate</th><th>Net R</th><th>Net P&L</th></tr>${rows}</table></div>`:'<p class="mu">No closed trades yet.</p>'}</div>`;
 }
 const mistakeOf=t=>{const txt=((t.mistakes||'')+' '+(t.violations||'')).toLowerCase();const hit=MISTAKES.slice(1).find(x=>txt.includes(x.toLowerCase().split(' ')[0]));return hit||'None recorded'};
 function streaks(){
  const c=closed();let cur=0,curKind='–',best=0,run=0;
  for(let i=c.length-1;i>=0;i--){if(i===c.length-1){curKind=c[i].result;cur=1}else if(c[i].result===curKind)cur++;else break}
  c.forEach(t=>{run=t.result==='Win'?run+1:0;best=Math.max(best,run)});
  const days=new Set(c.map(t=>t.date.slice(0,10)));let journal=0;for(let i=0;i<7;i++){if(days.has(dstr(new Date(Date.now()-i*dayMs))))journal++}
  return `<div class="card"><b style="font-size:15px">Streaks</b><p>Current: <b>${c.length?cur+' × '+esc(curKind):'–'}</b> · Best win streak: <b>${best}</b> · Traded ${journal}/7 last days</p></div>`;
 }
 function goal(){
  const target=num(localStorage.getItem('decodeGoalR'))||10,pre=dstr(new Date()).slice(0,7);
  const got=sumR(closed().filter(t=>t.date.slice(0,7)===pre)),pct=Math.max(0,Math.min(100,target?got/target*100:0));
  return `<div class="card"><b style="font-size:15px">Monthly goal</b><p>${fmt(got)}R of ${fmt(target)}R this month (${fmt(pct)}%)</p><div class="bt"><div class="bf" style="width:${pct}%"></div></div><label style="margin-top:8px">Goal (R / month)<input id="pro-goal" type="number" step="any" min="1" value="${esc(target)}"></label></div>`;
 }
 function riskWarn(){
  const today=dstr(new Date()),c=closed(),td=c.filter(t=>t.date.slice(0,10)===today);
  const net=td.reduce((a,t)=>a+pl(t),0),losses=td.filter(t=>t.result==='Loss').length;
  const limit=num(localStorage.getItem('decodeDailyLossLimit'))||0;
  const open=all().filter(t=>!t.result||t.result==='Open'),bigRisk=open.filter(t=>(num(t.riskPct)??0)>2);
  let msg='';
  if(limit>0&&net<=-limit)msg=`Daily loss limit hit (${fmt(net)}). Stop trading today.`;
  else if(losses>=3)msg=`${losses} losses today. Consider stopping.`;
  else if(bigRisk.length)msg=`${bigRisk.length} open trade(s) risking over 2%. Check size.`;
  return `<div class="card"><b style="font-size:15px">Risk check</b>${msg?`<div class="warn">${esc(msg)}</div>`:`<div class="ok">Today: ${td.length} closed · net ${fmt(net)} · ${losses} losses · ${open.length} open. No risk warning.</div>`}<label style="margin-top:8px">Daily loss limit ($, 0 = off)<input id="pro-dlimit" type="number" step="any" min="0" value="${esc(limit)}"></label></div>`;
 }
 function review(){
  const c=closed();if(c.length<3)return `<div class="card"><b style="font-size:15px">Smart review</b><p class="mu">Close at least 3 trades for a rule-based review. This is simple rules on your data, not an AI model.</p></div>`;
  const by=(fn)=>{const m={};c.forEach(t=>{const v=fn(t);(m[v]=m[v]||[]).push(t)});return Object.entries(m).filter(([,ts])=>ts.length>=2).sort((a,b)=>sumR(b[1])/b[1].length-sumR(a[1])/a[1].length)};
  const ses=by(t=>t.session||'Not recorded'),emo=by(t=>t.emotion||'Not recorded'),mis=by(t=>t.mistakeTag||mistakeOf(t));
  const pts=[`Overall: ${c.length} closed, ${winPct(c)} wins, ${fmt(sumR(c))}R net, avg ${fmt(sumR(c)/c.length)}R/trade.`];
  if(ses.length)pts.push(`Best session: ${ses[0][0]} (${fmt(sumR(ses[0][1]))}R, ${ses[0][1].length} trades). Weakest: ${ses[ses.length-1][0]} (${fmt(sumR(ses[ses.length-1][1]))}R).`);
  if(emo.length>1)pts.push(`Emotion: best when ${emo[0][0]}, weakest when ${emo[emo.length-1][0]}.`);
  const badMis=mis.filter(([v])=>v!=='None'&&v!=='None recorded').sort((a,b)=>sumR(a[1])-sumR(b[1]))[0];
  if(badMis)pts.push(`Most costly mistake tag: ${badMis[0]} (${fmt(sumR(badMis[1]))}R over ${badMis[1].length} trades). Fix this first.`);
  else pts.push('No mistake tags recorded yet — tag mistakes in the trade form so patterns show here.');
  return `<div class="card"><b style="font-size:15px">Smart review</b><p class="mu">Rule-based on your journal data — not an AI model, no invented numbers.</p><ul>${pts.map(p=>`<li>${esc(p)}</li>`).join('')}</ul></div>`;
 }
 function leaderboard(){
  if(typeof S==='undefined'||S.ws!=='team')return '';
  const m={};closed().forEach(t=>{const v=t.byName||'Member';(m[v]=m[v]||[]).push(t)});
  const rows=Object.entries(m).sort((a,b)=>sumR(b[1])-sumR(a[1])).map(([v,ts],i)=>`<tr><td>${i+1}. ${esc(v)}</td><td>${ts.length}</td><td>${winPct(ts)}</td><td class="${sumR(ts)>=0?'pos':'neg'}">${fmt(sumR(ts))}R</td><td>${fmt(ts.reduce((a,t)=>a+pl(t),0))}</td></tr>`).join('');
  return `<div class="card"><b style="font-size:15px">Team leaderboard</b>${rows?`<div class="wrap"><table><tr><th>Member</th><th>Closed</th><th>Win rate</th><th>Net R</th><th>Net P&L</th></tr>${rows}</table></div>`:'<p class="mu">No closed team trades yet.</p>'}</div>`;
 }
 function alerts(){
  let list=[];try{list=JSON.parse(localStorage.getItem('decodeAlerts')||'[]')}catch(e){}
  return `<div class="card"><b style="font-size:15px">Price alerts (local)</b><p class="mu">Saved on this device only. decode has no live price feed, so check your chart — no push notification is sent.</p>
  ${list.map((a,i)=>`<div class="row" style="justify-content:space-between"><span>${esc(a.pair)} @ ${esc(a.price)} ${a.note?'· '+esc(a.note):''}</span><button type="button" data-pro="delalert" data-i="${i}">Delete</button></div>`).join('')||'<p class="mu">No alerts saved.</p>'}
  <div class="f" style="margin-top:8px"><label>Pair<input id="al-pair" placeholder="XAUUSD"></label><label>Price<input id="al-price" type="number" step="any" placeholder="2650"></label><label>Note<input id="al-note" placeholder="Breakout"></label></div>
  <button type="button" class="pri" data-pro="addalert" style="margin-top:8px">Save alert</button></div>`;
 }
 function funded(){
  if(typeof S==='undefined'||S.ws!=='personal'||!S.accts||!S.accts.length)return '';
  const rows=S.accts.map(a=>{
   const ts=closed().filter(t=>t.acct===a.id||t.account_id===a.id),net=ts.reduce((x,t)=>x+pl(t),0),size=num(a.size)||0,target=size*0.08;
   const pct=target?Math.max(0,Math.min(100,net/target*100)):0;
   return `<div style="margin-top:10px"><div class="row" style="justify-content:space-between"><span>${esc(a.prop)} · ${esc(a.name)} <span class="mu">${esc(a.phase||a.status||'')}</span></span><span class="${net>=0?'pos':'neg'}">${fmt(net)} / ${fmt(target)} target</span></div><div class="bt"><div class="bf" style="width:${pct}%"></div></div><span class="mu">${ts.length} closed trades · ${fmt(pct)}% of an 8% profit target (check your firm rules)</span></div>`;
  }).join('');
  return `<div class="card pro" id="pro-funded"><b style="font-size:15px">Funded challenge tracker</b>${rows}</div>`;
 }
 function extraHTML(){
  return `<h2>Insights</h2><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">${weekReport()}${riskWarn()}${goal()}${streaks()}</div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));margin-top:12px">${groupTable('Session stats','session')}${groupTable('Emotion stats','emotion')}${groupTable('Mistake tags','mistakeTag',mistakeOf)}</div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));margin-top:12px">${review()}${leaderboard()}${alerts()}</div>
  <div class="row" style="margin-top:12px"><button type="button" data-pro="print">Export / Print PDF</button><span class="mu">Opens print — choose “Save as PDF”.</span></div>`;
 }
 function formTags(){
  const app=$('#app');if(!app||$('#emotion')||!$('#mistakes'))return;
  const t=(typeof S!=='undefined'&&S.form)||{};
  const fs=document.createElement('fieldset');fs.id='pro-form-tags';
  fs.innerHTML=`<legend>Emotion & mistake</legend><div class="f">
   <label>Emotion<select id="emotion">${EMOTIONS.map(x=>`<option ${t.emotion===x?'selected':''}>${x}</option>`).join('')}</select></label>
   <label>Mistake tag<select id="mistakeTag">${MISTAKES.map(x=>`<option ${t.mistakeTag===x?'selected':''}>${x}</option>`).join('')}</select></label></div>`;
  const review=$('#mistakes').closest('fieldset');if(review)review.after(fs);
 }

 // Live headlines: public RSS via rss2json, fallback allorigins XML, then links.
 let feedBusy=false,feedAt=0;
 async function loadFeed(){
  const box=$('#news-feed');if(!box||feedBusy||Date.now()-feedAt<55000)return;feedBusy=true;feedAt=Date.now();
  const sources=[['ForexLive','https://www.forexlive.com/feed/news'],['Investing.com','https://www.investing.com/rss/news_25.rss']];
  const ist=d=>new Date(d).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hour12:true});
  const render=(name,items)=>{
   box.innerHTML=`<p class="mu">Source: ${esc(name)} RSS · updated ${ist(Date.now())} IST · auto-refresh every 5 min · headlines open on the source site</p>`+
    items.slice(0,8).map(i=>`<a class="news-item" href="${esc(i.link)}" target="_blank" rel="noopener"><b>${esc(i.title)}</b><span class="mu">${i.date?ist(i.date)+' IST':''}</span></a>`).join('');
  };
  for(const [name,url] of sources){
   try{
    const r=await fetch('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url)+'&_='+Date.now(),{cache:'no-store'});
    const j=await r.json();
    if(j.status==='ok'&&j.items&&j.items.length){render(name,j.items.map(i=>({title:i.title,link:i.link,date:i.pubDate})));feedBusy=false;return}
   }catch(e){}
  }
  for(const [name,url] of sources){
   try{
    const r=await fetch('https://api.allorigins.win/raw?url='+encodeURIComponent(url)+'&_='+Date.now(),{cache:'no-store'});
    const xml=new DOMParser().parseFromString(await r.text(),'text/xml');
    const items=[...xml.querySelectorAll('item')].map(i=>({title:i.querySelector('title')?.textContent||'',link:i.querySelector('link')?.textContent||'',date:i.querySelector('pubDate')?.textContent||''})).filter(i=>i.title&&i.link);
    if(items.length){render(name,items);feedBusy=false;return}
   }catch(e){}
  }
  box.innerHTML='<p class="mu">Live headlines could not load here (feed blocked or offline). Use the Forex Factory / Investing.com cards above — they always work.</p>';
  feedBusy=false;
 }
 setInterval(()=>{if(document.querySelector('#app h1')?.textContent==='News')loadFeed()},5*60*1000);
 function inject(){
  const app=$('#app');if(!app||document.body.classList.contains('gate'))return;
  const h1=app.querySelector('h1')?.textContent||'';
  formTags();
  if(h1==='News')loadFeed();
  if(h1==='Overview'&&!$('#pro-extra')){const d=document.createElement('div');d.id='pro-extra';d.className='pro';d.innerHTML=extraHTML();app.appendChild(d)}
  if(h1==='Strategy Analytics'&&!$('#pro-extra')){const d=document.createElement('div');d.id='pro-extra';d.className='pro';d.innerHTML=extraHTML();app.appendChild(d)}
  if(h1==='Settings'&&!$('#pro-funded')){const h=funded();if(h){const d=document.createElement('div');d.innerHTML=h;app.appendChild(d.firstChild)}}
 }
 document.addEventListener('click',e=>{
  const b=e.target&&e.target.closest?e.target.closest('[data-pro]'):null;if(!b)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  const a=b.dataset.pro;
  if(a==='print')window.print();
  if(a==='addalert'){
   const pair=($('#al-pair')||{}).value?.trim(),price=($('#al-price')||{}).value?.trim(),note=($('#al-note')||{}).value?.trim();
   if(!pair||!price)return;
   let list=[];try{list=JSON.parse(localStorage.getItem('decodeAlerts')||'[]')}catch(x){}
   list.push({pair:pair.toUpperCase(),price,note,at:Date.now()});localStorage.setItem('decodeAlerts',JSON.stringify(list));
   const d=$('#pro-extra');if(d){d.innerHTML=extraHTML()}
  }
  if(a==='delalert'){
   let list=[];try{list=JSON.parse(localStorage.getItem('decodeAlerts')||'[]')}catch(x){}
   list.splice(+b.dataset.i,1);localStorage.setItem('decodeAlerts',JSON.stringify(list));
   const d=$('#pro-extra');if(d){d.innerHTML=extraHTML()}
  }
 },true);
 document.addEventListener('change',e=>{
  if(e.target.id==='pro-goal'){localStorage.setItem('decodeGoalR',e.target.value);const d=$('#pro-extra');if(d)d.innerHTML=extraHTML()}
  if(e.target.id==='pro-dlimit'){localStorage.setItem('decodeDailyLossLimit',e.target.value);const d=$('#pro-extra');if(d)d.innerHTML=extraHTML()}
 },true);
 new MutationObserver(()=>setTimeout(inject,60)).observe(document.body,{childList:true,subtree:true});
 setTimeout(inject,700);
})();

// Free prices 2027-01-02: Binance Vision crypto live, gold-api indicative,
// open.er-api forex daily reference (labelled, not live). No key, no paid.
(function(){
 const $=s=>document.querySelector(s);
 const ist=()=>new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true});
 const money=(v,d=2)=>v==null||!isFinite(v)?'–':'$'+Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
 let busy=false,at=0,cache=null;
 function cardHTML(){
  return `<div class="card pro" id="price-ticker"><div class="row" style="justify-content:space-between;align-items:center"><b style="font-size:15px">Prices</b><span class="mu" id="price-updated">${cache?'Updated '+cache.at+' IST':'Loading free prices…'}</span></div>
  <div class="grid" id="price-grid" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));margin-top:10px">${cache?cache.html:'<p class="mu">BTC · ETH · Gold · Silver · Forex</p>'}</div>
  <p class="mu" style="margin-top:8px">BTC/ETH live via Binance Vision · Gold/Silver indicative via gold-api.com · EURUSD/GBPUSD/USDJPY/USDINR daily reference via open.er-api.com (not live, updates ~daily). Not broker prices — check your chart before trading. Auto-refresh 45s.</p></div>`;
 }
 function cell(name,price,sub,cls=''){
  return `<div class="card" style="padding:12px"><span class="mu">${name}</span><b style="display:block;font-size:18px" class="${cls}">${price}</b><span class="mu">${sub}</span></div>`;
 }
 async function loadPrices(force){
  if(busy||(!force&&Date.now()-at<40000))return; busy=true; at=Date.now();
  const out={},errs={};
  // NOTE: no cache-bust query params — Binance rejects unknown params (400)
  // and gold-api 404s with them. cache:'no-store' is enough.
  const getJSON=async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);return r.json()};
  const num=v=>{const n=parseFloat(v);return isFinite(n)&&n>0?n:null};
  const jobs=[
   ...['BTC','ETH'].map(k=>({k,run:async()=>{const j=await getJSON('https://data-api.binance.vision/api/v3/ticker/24hr?symbol='+k+'USDT');const p=num(j&&j.lastPrice);if(!p)throw new Error('bad price');return{p,c:parseFloat(j.priceChangePercent)}}})),
   ...['XAU','XAG'].map(k=>({k,run:async()=>{const j=await getJSON('https://api.gold-api.com/price/'+k);const p=num(j&&j.price);if(!p)throw new Error('bad price');return{p}}})),
   {k:'FX',run:async()=>{const j=await getJSON('https://open.er-api.com/v6/latest/USD');if(!j||!j.rates||!num(j.rates.EUR))throw new Error('bad rates');return{eur:1/j.rates.EUR,gbp:1/j.rates.GBP,jpy:j.rates.JPY,inr:j.rates.INR}}}
  ];
  const settled=await Promise.allSettled(jobs.map(j=>j.run()));
  settled.forEach((s,i)=>{if(s.status==='fulfilled')out[jobs[i].k]=s.value;else errs[jobs[i].k]=(s.reason&&s.reason.message)||'feed error'});
  // Crypto fallback: CoinGecko if Binance failed for either coin.
  if(!out.BTC||!out.ETH){
   try{
    const j=await getJSON('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true');
    if(!out.BTC&&num(j&&j.bitcoin&&j.bitcoin.usd)){out.BTC={p:j.bitcoin.usd,c:j.bitcoin.usd_24h_change};delete errs.BTC}
    if(!out.ETH&&num(j&&j.ethereum&&j.ethereum.usd)){out.ETH={p:j.ethereum.usd,c:j.ethereum.usd_24h_change};delete errs.ETH}
   }catch(e){}
  }
  const errSub=k=>errs[k]?'feed error ('+errs[k]+') — retrying':null;
  const pct=v=>v==null||!isFinite(v)?'live':(v>=0?'+':'')+v.toFixed(2)+'% 24h · live';
  const html=[
   cell('BTCUSD',money(out.BTC?.p,0),errSub('BTC')||pct(out.BTC?.c),(out.BTC?.c??0)>=0?'pos':'neg'),
   cell('ETHUSD',money(out.ETH?.p,0),errSub('ETH')||pct(out.ETH?.c),(out.ETH?.c??0)>=0?'pos':'neg'),
   cell('XAUUSD Gold',money(out.XAU?.p),errSub('XAU')||'indicative'),
   cell('XAGUSD Silver',money(out.XAG?.p),errSub('XAG')||'indicative'),
   cell('EURUSD',out.FX?out.FX.eur.toFixed(4):'–',errSub('FX')||'daily reference'),
   cell('GBPUSD',out.FX?out.FX.gbp.toFixed(4):'–',errSub('FX')||'daily reference'),
   cell('USDJPY',out.FX?out.FX.jpy.toFixed(2):'–',errSub('FX')||'daily reference'),
   cell('USDINR',out.FX?'₹'+out.FX.inr.toFixed(2):'–',errSub('FX')||'daily reference')
  ].join('');
  cache={html,at:ist()};
  document.querySelectorAll('#price-grid').forEach(g=>g.innerHTML=html);
  document.querySelectorAll('#price-updated').forEach(g=>g.textContent='Updated '+cache.at+' IST');
  busy=false;
 }
 function inject(){
  const app=$('#app');if(!app||document.body.classList.contains('gate'))return;
  const h1=app.querySelector('h1')?.textContent||'';
  // Prices live in one section only: Overview (not News).
  if(h1!=='Overview'){$('#price-ticker')?.remove();return}
  if(!$('#price-ticker')){
   const d=document.createElement('div');d.innerHTML=cardHTML();
   const ph=app.querySelector('.ph');
   if(ph)ph.after(d.firstChild);else app.prepend(d.firstChild);
   loadPrices(true);
  }
 }
 setInterval(()=>{const h1=document.querySelector('#app h1')?.textContent;if(h1==='Overview')loadPrices(false)},45000);
 new MutationObserver(()=>setTimeout(inject,60)).observe(document.body,{childList:true,subtree:true});
 setTimeout(inject,800);
})();
