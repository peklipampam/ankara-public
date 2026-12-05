(function () {
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function lkr(n) {
    var v = Math.round(Number(n) || 0);
    return 'LKR ' + v.toLocaleString('en-LK');
  }
  function waUrl(phone, text) {
    var clean = String(phone || '94740285558').replace(/\D/g, '');
    if (clean.indexOf('0') === 0) clean = '94' + clean.slice(1);
    return 'https://' + 'wa.me/' + clean + '?text=' + encodeURIComponent(text || '');
  }
  function fallbackThumb(img) {
    if (!img || img.dataset.fb) return;
    img.dataset.fb = '1';
    img.src = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="450" viewBox="0 0 360 450">'
      + '<rect width="360" height="450" fill="#F4EAE5"/>'
      + '<text x="180" y="220" text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="#B83B78">Ankara Fashion</text>'
      + '<text x="180" y="248" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#7A6B73">Photo loading...</text></svg>'
    );
  }
  function toast(msg, ms) {
    var wrap = document.getElementById('toastWrap');
    if (!wrap) return;
    wrap.innerHTML = '';
    var box = document.createElement('div');
    box.className = 'toast';
    box.textContent = String(msg || '');
    wrap.appendChild(box);
    clearTimeout(window.__afToastT);
    window.__afToastT = setTimeout(function () { wrap.innerHTML = ''; }, ms || 3200);
  }
  function setSync(on) {
    var el = document.getElementById('syncBar');
    if (el) el.classList.toggle('hidden', !on);
  }
  function lsGet(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  /**
   * CORS-safe Apps Script JSON POST bridge (text/plain avoids OPTIONS preflight).
   */
  function rpc(action, args) {
    var url = window.AF_API_URL;
    if (!url) return Promise.reject(new Error('API URL not configured in config.js'));
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);
    return fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, args: args || [] }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (resp) {
      clearTimeout(timer);
      return resp.json();
    }).then(function (res) {
      if (res && res.ok === false) {
        var e = new Error((res.error && res.error.message) || 'Request failed');
        e.code = (res.error && res.error.code) || 'INTERNAL';
        throw e;
      }
      return res && res.data !== undefined ? res.data : res;
    }).catch(function (err) {
      clearTimeout(timer);
      if (err && err.name === 'AbortError') throw new Error('Connection timed out. Please try again.');
      throw err;
    });
  }

  window.AF = {
    esc: esc, lkr: lkr, waUrl: waUrl, fallbackThumb: fallbackThumb,
    toast: toast, setSync: setSync, lsGet: lsGet, lsSet: lsSet, rpc: rpc
  };
})();
