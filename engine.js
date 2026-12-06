/**
 * Ankara Fashion — Public Storefront Engine v4.0
 * - SafeStore (localStorage), CORS-safe text/plain Apps Script RPC
 * - Keepalive silent logging (works even while navigating to WhatsApp)
 * - WhatsApp URL builder with ~1,400-char safe guard + clipboard auto-copy
 */
window.AF = (function () {
  var SafeStore = {
    get: function (k, fb) { try { var v = localStorage.getItem(k); return v === null ? fb : v; } catch (e) { return fb; } },
    set: function (k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} },
    getJson: function (k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } },
    setJson: function (k, obj) { try { localStorage.setItem(k, JSON.stringify(obj)); } catch (e) {} }
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function lkr(n) {
    var v = Math.round(Number(n) || 0);
    return 'LKR ' + v.toLocaleString('en-LK');
  }

  function normPhone(p) {
    var d = String(p || '').replace(/[^0-9]/g, '');
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.length === 12 && d.indexOf('9407') === 0) return '94' + d.slice(3);
    if (d.length === 10 && d.indexOf('07') === 0) return '94' + d.slice(1);
    if (d.length === 9 && d.indexOf('7') === 0) return '94' + d;
    return d;
  }

  function copyText(txt) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt); } catch (e) {}
  }

  function waUrl(phone, text) {
    var num = normPhone(phone || '94740285558');
    var clean = String(text || '');
    if (clean.length > 1400) {
      copyText(clean);
      clean = clean.slice(0, 1340) + '\n…(full list copied to clipboard)';
    }
    return 'https://wa.me/' + encodeURIComponent(num) + '?text=' + encodeURIComponent(clean);
  }

  function fallbackThumb(img) {
    if (!img || img.dataset.fbDone) return;
    img.dataset.fbDone = '1';
    img.src = './icon.svg';
  }

  var toastTimer = null;
  function toast(msg, ms) {
    var t = document.getElementById('afToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'afToast';
      t.className = 'toast hidden';
      document.body.appendChild(t);
    }
    t.textContent = String(msg || '');
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, ms || 3200);
  }

  function setSync(on) {
    var b = document.getElementById('syncBar');
    if (b) b.classList.toggle('hidden', !on);
  }

  function rpc(action, args) {
    var url = window.AF_API_URL;
    if (!url) return Promise.reject(new Error('API URL missing in config.js'));
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, args: args || [] })
    }).then(function (r) { return r.json(); }).then(function (env) {
      if (!env || !env.ok) {
        var e = new Error((env && env.error && env.error.message) || 'Request failed');
        e.code = (env && env.error && env.error.code) || 'ERROR';
        throw e;
      }
      return env.data;
    });
  }

  /** Fires silent background log even as the browser navigates immediately to WhatsApp. */
  function rpcKeepalive(action, args) {
    var url = window.AF_API_URL;
    if (!url) return;
    try {
      fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: action, args: args || [] })
      }).catch(function () {});
    } catch (e) {}
  }

  function applyTheme(s) {
    if (!s) return;
    var r = document.documentElement.style;
    if (s.themeBg) r.setProperty('--bg', s.themeBg);
    if (s.themeCard) r.setProperty('--card', s.themeCard);
    if (s.themeAccent) r.setProperty('--accent', s.themeAccent);
    if (s.themeInk) r.setProperty('--ink', s.themeInk);
    if (s.themeBorder) r.setProperty('--border', s.themeBorder);
    if (s.publicGridColsMobile) r.setProperty('--grid-mob', String(s.publicGridColsMobile));
    if (s.publicGridColsDesktop) r.setProperty('--grid-desk', String(s.publicGridColsDesktop));
    if (s.cardImageRatio) {
      var map = { '3:4': '3 / 4', '4:5': '4 / 5', '1:1': '1 / 1' };
      r.setProperty('--img-ratio', map[s.cardImageRatio] || '3 / 4');
    }
  }

  return {
    SafeStore: SafeStore, esc: esc, lkr: lkr, normPhone: normPhone, copyText: copyText,
    waUrl: waUrl, fallbackThumb: fallbackThumb, toast: toast, setSync: setSync,
    rpc: rpc, rpcKeepalive: rpcKeepalive, applyTheme: applyTheme
  };
})();
