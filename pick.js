(function () {
  var qp = new URLSearchParams(window.location.search);
  var token = (qp.get('pick') || '').trim();
  var DATA = null;
  var chosen = {};

  function el(id) { return document.getElementById(id); }

  if (!token) {
    el('pkList').innerHTML = '<div class="card" style="text-align:center;padding:28px;">Invalid or missing selection link. <a href="./index.html" style="color:var(--accent);font-weight:700;">Browse full store →</a></div>';
    return;
  }

  function render() {
    if (!DATA || !DATA.valid) {
      el('pkList').innerHTML = '<div class="card" style="text-align:center;padding:28px;">' + AF.esc((DATA && DATA.reason) || 'This selection link has expired.') + ' <a href="./index.html" style="color:var(--accent);font-weight:700;">Browse full store →</a></div>';
      return;
    }
    el('pkBrand').textContent = (DATA.settings && DATA.settings.brandName) || 'Ankara Fashion';
    el('pkFooter').classList.remove('hidden');
    el('pkList').innerHTML = (DATA.products || []).map(function (p) {
      var isSel = Boolean(chosen[p.id]);
      return '<div class="card pk-item" data-id="' + AF.esc(p.id) + '" style="display:flex;gap:12px;align-items:center;cursor:pointer;border:2px solid ' + (isSel ? '#B83B78' : 'var(--border)') + ';">'
        + '<img src="' + AF.esc(p.thumbUrl) + '" referrerpolicy="no-referrer" loading="lazy" onerror="AF.fallbackThumb(this)" style="width:86px;height:112px;object-fit:cover;border-radius:10px;" />'
        + '<div style="flex:1;">'
        + '<div style="font-size:11px;color:var(--muted);font-weight:700;">' + AF.esc(p.code) + '</div>'
        + '<div style="font-weight:700;font-size:15px;">' + AF.esc(p.title) + '</div>'
        + '<div style="font-size:12px;color:var(--muted);margin-top:3px;">Sizes: ' + AF.esc((p.sizes || []).join(', ')) + '</div>'
        + (p.sellPrice > 0 ? ('<div style="font-weight:800;color:var(--accent);margin-top:4px;">' + AF.lkr(p.sellPrice) + '</div>') : '')
        + '</div>'
        + '<div style="font-size:20px;color:' + (isSel ? '#B83B78' : '#C5B5BE') + ';">' + (isSel ? '☑' : '☐') + '</div>'
        + '</div>';
    }).join('');
  }

  el('pkList').addEventListener('click', function (e) {
    var row = e.target.closest('.pk-item');
    if (!row) return;
    var id = row.dataset.id;
    chosen[id] = !chosen[id];
    render();
  });

  el('btnPkSubmit').addEventListener('click', function () {
    var ids = Object.keys(chosen).filter(function (k) { return chosen[k]; });
    if (!ids.length) return AF.toast('Tap at least one dress to select it.');
    var note = el('pkNote').value.trim();
    var subId = 'pk_' + Date.now();
    var pickedProds = (DATA.products || []).filter(function (p) { return chosen[p.id]; });
    var lines = pickedProds.map(function (p) { return '- ' + p.code + ' ' + p.title; }).join('\n');
    var waLink = AF.waUrl((DATA.settings && DATA.settings.whatsappNumber) || '94740285558',
      'Hi! I picked these from my curated selection:\n' + lines + (note ? ('\nNote: ' + note) : ''));

    AF.setSync(true);
    AF.rpc('apiSubmitPick', [token, pickedProds.map(function (p) { return { id: p.id, code: p.code, title: p.title }; }), note, subId])
      .then(function () {
        AF.toast('Selection saved! Opening WhatsApp...');
        window.open(waLink, '_blank');
      })
      .catch(function (err) { AF.toast(err.message || 'Could not save selection.'); })
      .finally(function () { AF.setSync(false); });
  });

  AF.setSync(true);
  AF.rpc('apiGetPickPayload', [token]).then(function (d) {
    DATA = d;
    render();
  }).catch(function (err) {
    el('pkList').innerHTML = '<div class="card" style="text-align:center;padding:24px;color:var(--muted);">Could not load selection: ' + AF.esc(err.message) + '</div>';
  }).finally(function () { AF.setSync(false); });
})();
