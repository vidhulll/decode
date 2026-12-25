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
  return `<div class="ok">Today: ${todays.length} closed · net ${fmt(net)} · ${losses} losses. ${limit?'Daily loss limit -'+fmt(limit):'Set a daily loss limit in Risk Calculator.'}</div>`;
 }
 function riskCalc(){
  return `<div class="card pro" id="pro-risk"><h2>Risk calculator</h2>
  <div class="f">
   <label>Account size<input id="pr-acct" type="number" value="${esc(localStorage.getItem('decodeAcct')||10000)}"></label>
   <label>Risk %<input id="pr-risk" type="number" step="0.1" value="${esc(localStorage.getItem('decodeRisk')||1)}"></label>
   <label>Entry<input id="pr-entry" type="number" step="any" placeholder="1.0850"></label>
   <label>Stop loss<input id="pr-sl" type="number" step="any" placeholder="1.0800"></label>
   <label>Take profit<input id="pr-tp" type="number" step="any"></label>
   <label>Value per 1.0 price move / lot<input id="pr-val" type="number" value="100000"></label>
   <label>Daily loss limit<input id="pr-dll" type="number" value="${esc(localStorage.getItem('decodeDailyLossLimit')||'')}"></label>
  </div><div class="out" id="pr-out" style="margin-top:10px"></div>
  <p class="mu">Lot formula: risk amount ÷ (entry−SL distance × value per lot). For forex standard lot value is usually 100,000 units; adjust for gold/indices/crypto.</p></div>`;
 }
 function calcRisk(){
  const g=id=>num(($('#'+id)||{}).value),acct=g('pr-acct'),risk=g('pr-risk'),e=g('pr-entry'),sl=g('pr-sl'),tp=g('pr-tp'),val=g('pr-val')||100000,out=$('#pr-out');
  if(!out)return;
  localStorage.setItem('decodeAcct',acct||'');localStorage.setItem('decodeRisk',risk||'');
  const dll=g('pr-dll'); if(dll!=null)localStorage.setItem('decodeDailyLossLimit',dll);
  if(!acct||!risk){out.textContent='Enter account size and risk %.';return}
  const amt=acct*risk/100; let h=`Risk amount: <b>${fmt(amt)}</b>`;
  if(e!=null&&sl!=null&&e!==sl){const dist=Math.abs(e-sl),lots=amt/(dist*val);
    h+=`<br>Stop distance: ${dist} · Suggested size: <b>${fmt(lots)} lots</b> (${fmt(lots*100)} mini / ${fmt(lots*1000)} micro)`;
    if(tp!=null)h+=`<br>Reward:risk = <b>${fmt(Math.abs(tp-e)/dist)}R</b> · Potential profit ${fmt(amt*Math.abs(tp-e)/dist)}`;
  } else h+='<br><span class="mu">Add entry + stop loss for lot size.</span>';
  out.innerHTML=h;
 }
 function inject(){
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
    d.addEventListener('input',calcRisk);
  }
  if(h1==='Trade Journal'&&!$('#pro-tools')){
    const bar=document.createElement('div');bar.id='pro-tools';bar.className='pro-tools';
    bar.innerHTML=`<input id="pro-search" placeholder="Search pair, result, quality, date, ID…">
     <select id="pro-result"><option value="">All results</option><option>Win</option><option>Loss</option><option>Breakeven</option><option>Open</option></select>
     <button id="pro-print">Print / PDF</button>`;
    const h2=[...app.querySelectorAll('h2')].find(x=>x.textContent==='Trades');
    if(h2)h2.after(bar); else app.prepend(bar);
    const filter=()=>{const q=($('#pro-search').value||'').toLowerCase(),r=$('#pro-result').value;
      $$('#app table tr').slice(1).forEach(tr=>{const tx=tr.textContent.toLowerCase();
        tr.style.display=(!q||tx.includes(q))&&(!r||tx.includes(r.toLowerCase()))?'':'none'})};
    bar.addEventListener('input',filter);bar.addEventListener('change',filter);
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
  nav.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const target=document.querySelector(`#nav button[data-tab="${b.dataset.tab}"]`);if(target)target.click();window.scrollTo({top:0,behavior:'smooth'})});
 }
 function syncNav(){$$('#bottomnav button').forEach(b=>b.classList.toggle('on',!!document.querySelector(`#nav button[data-tab="${b.dataset.tab}"].on`)))}
 new MutationObserver(()=>setTimeout(inject,50)).observe(document.body,{childList:true,subtree:true});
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
  if(document.querySelector('#team-banner'))return;
  const app=document.querySelector('#app');if(!app)return;
  const b=document.createElement('div');b.id='team-banner';b.className='warn';
  b.innerHTML=document.body.classList.contains('gate')
   ?'👥 You were invited to a <b>Team Journal</b> (code <b>MAIN</b>). Sign up / sign in below, then select <b>Team Journal</b> workspace.'
   :'👥 Team invite accepted (code <b>MAIN</b>). Select <b>Team Journal</b> in the workspace menu to see shared trades. <button id="team-banner-open">Open Team Journal</button>';
  app.prepend(b);
  const o=b.querySelector('#team-banner-open');if(o)o.onclick=()=>{const x=document.querySelector('#ws button[data-ws="team"]');if(x)x.click()};
 }
 new MutationObserver(()=>setTimeout(()=>{panel();banner()},60)).observe(document.body,{childList:true,subtree:true});
 setTimeout(()=>{panel();banner()},600);
})();
