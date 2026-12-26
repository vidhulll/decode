// Supabase adapter: provides the small runtime API the Decode app expects.
(function () {
  const C = window.DECODE || {};
  const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
  let session = null;
  const listeners = {};
  const ready = sb.auth.getSession().then(r => { session = r.data && r.data.session; });

  sb.auth.onAuthStateChange((ev, s) => {
    session = s;
    if (ev === 'PASSWORD_RECOVERY') {
      const p = prompt('Enter your new password (min 8 characters):');
      if (p) sb.auth.updateUser({ password: p }).then(r => alert(r.error ? r.error.message : 'Password updated.'));
    }
  });

  const refetch = path => listeners[path] && listeners[path].forEach(f => f());

  const db = {
    collection: path => ({
      onSnapshot(cb, onErr) {
        const run = async () => {
          const { data, error } = await sb.from('docs').select('id,data').eq('path', path);
          if (error) { onErr && onErr(error); return; }
          cb({ docs: data.map(r => ({ data: () => r.data })) });
        };
        (listeners[path] = listeners[path] || []).push(run);
        run();
        const ch = sb.channel('c:' + path + ':' + Math.random())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'path=eq.' + path }, run)
          .subscribe();
        return () => { sb.removeChannel(ch); listeners[path] = listeners[path].filter(f => f !== run); };
      },
      doc: id => ({
        set: async data => {
          const { error } = await sb.from('docs').upsert({ path, id, data, updated_at: new Date().toISOString() });
          if (error) throw error;
          refetch(path);
        },
        delete: async () => {
          const { error } = await sb.from('docs').delete().eq('path', path).eq('id', id);
          if (error) throw error;
          refetch(path);
        }
      })
    })
  };

  window.claude = {
    use: async name => {
      await ready;
      if (!session) return null;
      const u = session.user;
      if (name === 'user') return {
        id: async () => u.id,
        me: async () => ({ name: (u.user_metadata && u.user_metadata.name) || u.email, email: u.email }),
        isOwner: async () => (C.ADMIN_EMAILS || []).map(x => x.toLowerCase()).includes((u.email || '').toLowerCase())
      };
      if (name === 'db') return db;
      if (name === 'assets') return {
        upload: async file => {
          const p = u.id + '/' + Date.now() + '-' + file.name.replace(/[^\w.]/g, '_');
          const up = await sb.storage.from('shots').upload(p, file);
          if (up.error) throw up.error;
          const s = await sb.storage.from('shots').createSignedUrl(p, 31536000);
          if (s.error) throw s.error;
          return { url: s.data.signedUrl };
        }
      };
      if (name === 'downloads') return {
        save: async ({ filename, data }) => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([data]));
          a.download = filename; a.click();
        }
      };
      return null; // 'sample' (AI) is not available without a server-side proxy
    }
  };

  // Auth UI: separate Sign In / Sign Up tabs, like normal apps.
  const escA = s => String(s || '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const authCSS = '<style>'
    + '.dxauth{display:flex;flex-direction:column;gap:12px}'
    + '.dxtabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:rgba(255,255,255,.05);border:1px solid var(--bd,#2a313a);border-radius:12px;padding:4px}'
    + '.login .dxtabs button{width:auto;padding:11px;border:0;background:transparent;color:var(--mu,#8a94a1);border-radius:9px;font-weight:600;min-height:44px}'
    + '.login .dxtabs button.on{background:var(--ac,#b4f06a);color:#0a1a0c}'
    + '.dxauth h3{margin:2px 0 0;font-size:19px}.dxauth .sub{color:var(--mu,#8a94a1);font-size:13px;margin:0}'
    + '.dxauth label{display:flex;flex-direction:column;gap:5px;font-size:13px;color:var(--mu,#8a94a1);text-align:left}'
    + '.dxauth input{width:100%;padding:13px 12px;font-size:16px;border-radius:11px;min-height:48px}'
    + '.dxpw{position:relative}.dxpw input{padding-right:64px}'
    + '.login .dxpw button{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:auto;padding:8px 10px;min-height:38px;background:none;border:0;color:var(--ac,#b4f06a);font-size:13px;font-weight:600}'
    + '.login .dxmain{width:100%;padding:14px;font-size:15px;min-height:50px;border-radius:11px}'
    + '.login .dxmain:disabled{opacity:.55;cursor:wait}'
    + '.dxrow{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px}'
    + '.login .dxlink{width:auto;padding:6px 2px;min-height:36px;background:none;border:0;color:var(--ac,#b4f06a);font-weight:600}'
    + '.dxmsg{display:none;padding:11px 12px;border-radius:10px;font-size:13.5px;line-height:1.45;text-align:left}'
    + '.dxmsg.err{display:block;background:rgba(239,107,107,.12);color:#ff9a9a;border:1px solid rgba(239,107,107,.35)}'
    + '.dxmsg.ok{display:block;background:rgba(180,240,106,.10);color:#c8f79a;border:1px solid rgba(180,240,106,.35)}'
    + '.dxhint{font-size:12px;color:var(--mu,#8a94a1)}'
    + '</style>';
  const pwField = (id, label, ac, ph) =>
    '<label>' + label + '<span class="dxpw"><input id="' + id + '" type="password" placeholder="' + ph + '" autocomplete="' + ac + '">'
    + '<button type="button" data-a="dxtoggle" data-t="' + id + '" aria-label="Show password">Show</button></span></label>';
  window.dxLoginHTML = () => {
    const savedEmail = escA(localStorage.getItem('decodeEmail') || '');
    return authCSS + '<div class="dxauth" id="dxauth">'
      + '<div class="dxtabs" role="tablist"><button type="button" class="on" data-a="dxtab" data-m="in" role="tab">Sign In</button>'
      + '<button type="button" data-a="dxtab" data-m="up" role="tab">Sign Up</button></div>'
      + '<div class="dxmsg" id="dxmsg" aria-live="polite"></div>'
      // Sign In panel
      + '<div id="dxpanel-in" style="display:flex;flex-direction:column;gap:12px">'
      + '<h3>Welcome back</h3><p class="sub">Sign in to your trading journal.</p>'
      + '<label>Email<input id="dxe" type="email" placeholder="you@example.com" autocomplete="username" inputmode="email" value="' + savedEmail + '"></label>'
      + pwField('dxp', 'Password', 'current-password', 'Your password')
      + '<button type="button" class="pri dxmain" data-a="dxin">Sign In</button>'
      + '<div class="dxrow"><button type="button" class="dxlink" data-a="dxforgot">Forgot password?</button></div>'
      + '<p class="sub">New here? <button type="button" class="dxlink" data-a="dxtab" data-m="up">Create account</button></p>'
      + '</div>'
      // Sign Up panel
      + '<div id="dxpanel-up" style="display:none;flex-direction:column;gap:12px">'
      + '<h3>Create account</h3><p class="sub">Start your free trading journal.</p>'
      + '<label>Name <span class="dxhint">(optional)</span><input id="dxname" type="text" placeholder="Your name" autocomplete="name"></label>'
      + '<label>Email<input id="dxe2" type="email" placeholder="you@example.com" autocomplete="email" inputmode="email" value="' + savedEmail + '"></label>'
      + pwField('dxp2', 'Password', 'new-password', 'At least 8 characters')
      + pwField('dxp3', 'Confirm password', 'new-password', 'Type password again')
      + '<button type="button" class="pri dxmain" data-a="dxup">Create Account</button>'
      + '<p class="sub">Already have an account? <button type="button" class="dxlink" data-a="dxtab" data-m="in">Sign in</button></p>'
      + '</div></div>';
  };
  const dxVal = id => ((document.getElementById(id) || {}).value || '').trim();
  const dxSay = (m, ok) => { const x = document.getElementById('dxmsg'); if (x) { x.textContent = m; x.className = 'dxmsg ' + (ok ? 'ok' : 'err'); } };
  const dxMode = m => {
    const pin = document.getElementById('dxpanel-in'), pup = document.getElementById('dxpanel-up');
    if (!pin || !pup) return;
    pin.style.display = m === 'in' ? 'flex' : 'none';
    pup.style.display = m === 'up' ? 'flex' : 'none';
    document.querySelectorAll('.dxtabs button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    const msg = document.getElementById('dxmsg'); if (msg) { msg.textContent = ''; msg.className = 'dxmsg'; }
    const first = document.getElementById(m === 'in' ? 'dxe' : 'dxname'); if (first && !first.value) first.focus();
  };
  const dxBusy = (btn, busy, label) => { if (!btn) return; btn.disabled = busy; btn.textContent = busy ? label : btn.dataset.label; };
  const dxRedirect = () => location.origin + location.pathname + location.search; // keeps ?team=main
  const dxEmailOk = em => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em);
  async function dxSubmit(a, btn) {
    const isUp = a === 'dxup';
    const em = dxVal(isUp ? 'dxe2' : 'dxe');
    const pw = (document.getElementById(isUp ? 'dxp2' : 'dxp') || {}).value || '';
    if (!dxEmailOk(em)) return dxSay('Enter a valid email address.');
    if (a === 'dxforgot') {
      btn.dataset.label = btn.textContent; dxBusy(btn, true, 'Sending…');
      const r = await sb.auth.resetPasswordForEmail(em, { redirectTo: dxRedirect() });
      dxBusy(btn, false);
      return dxSay(r.error ? r.error.message : 'Password reset email sent. Check your inbox.', !r.error);
    }
    if (!pw) return dxSay('Enter your password.');
    if (isUp) {
      if (pw.length < 8) return dxSay('Password must be at least 8 characters.');
      const pw2 = (document.getElementById('dxp3') || {}).value || '';
      if (pw !== pw2) return dxSay('Passwords do not match.');
    }
    btn.dataset.label = btn.textContent;
    dxBusy(btn, true, isUp ? 'Creating account…' : 'Signing in…');
    try {
      const r = isUp
        ? await sb.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: dxRedirect(), data: { name: dxVal('dxname') || undefined } } })
        : await sb.auth.signInWithPassword({ email: em, password: pw });
      if (r.error) { dxBusy(btn, false); return dxSay(r.error.message); }
      localStorage.setItem('decodeEmail', em);
      if (isUp && !(r.data && r.data.session)) {
        dxBusy(btn, false); dxMode('in');
        const e1 = document.getElementById('dxe'); if (e1) e1.value = em;
        return dxSay('Account created. Check your email and confirm your account, then sign in here.', true);
      }
      dxSay(isUp ? 'Account created. Opening your journal…' : 'Signed in. Opening your journal…', true);
      location.reload(); // same URL, so ?team=main invite is preserved; session persists for easy login
    } catch (err) { dxBusy(btn, false); dxSay('Something went wrong. Check your connection and try again.'); }
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a && a.indexOf('dx') === 0) { e.preventDefault(); e.stopPropagation(); } // stop app render() wiping the form
    if (a === 'dxtab') return dxMode(b.dataset.m);
    if (a === 'dxtoggle') {
      const inp = document.getElementById(b.dataset.t); if (!inp) return;
      const show = inp.type === 'password'; inp.type = show ? 'text' : 'password';
      b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      inp.focus(); return;
    }
    if (a === 'dxin' || a === 'dxup' || a === 'dxforgot') return dxSubmit(a, b);
    if (a === 'logout') { await sb.auth.signOut(); location.reload(); }
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.closest || !e.target.closest('#dxauth')) return;
    e.preventDefault(); e.stopPropagation();
    const up = document.getElementById('dxpanel-up');
    const btn = document.querySelector(up && up.style.display !== 'none' ? '[data-a="dxup"]' : '[data-a="dxin"]');
    if (btn && !btn.disabled) dxSubmit(btn.dataset.a, btn);
  }, true);
})();
