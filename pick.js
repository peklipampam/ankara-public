(function () {
  var el = function (id) { return document.getElementById(id); };
  var qp = new URLSearchParams(window.location.search);
  var token = (qp.get('pick') || '').trim();
  var DATA = null;
  var chosen = {}; // { productId: { picked: true, size: '...' } }

  var prof = AF.SafeStore.getJson('af_pub_profile_v4', {});
  if (prof.name) el('pkName').value = prof.name;

  if (!token) {
    el('pkList').innerHTML = '<div class="card" style="text-align:center;padding:28px;">Invalid or missing selection link. <a href="./index.html" style="color:var(--accent);font-weight:700;">Browse full store →</a></div>';
    return;
  }

  function getItems() { return (DATA && (DATA.items || DATA.products)) || []; }

  function render() {
    if (!DATA || !DATA.valid) {
      el('pkList').innerHTML = '<div class="card" style="text-align:center;padding:28px;">' + AF.esc((DATA && DATA.reason) || 'This selection link has expired.') + ' <a href="./index.html" style="color:var(--accent);font-weight:700;">Browse full store →</a></div>';
      return;
    }
    var s = DATA.settings || {};
    AF.applyTheme(s);
    el('pkBrand').textContent = s.brandName || 'Ankara Fashion';
    if (s.logoUrl) el('pkLogo').src = s.logoUrl;
    el('pkFooter').classList.remove('hidden');

    var items = getItems();
    var selCount = items.filter(function (p) { return chosen[p.id] && chosen[p.id].picked; }).length;
    el('pkSelCount').textContent = String(selCount);

    el('pkList').innerHTML = items.map(function (p) {
      var stItem = chosen[p.id] || { picked: false, size: (p.sizes && p.sizes[0]) || 'Free Size' };
      var sizesHtml = (p.sizes && p.sizes.length ? p.sizes : ['Free Size']).map(function (sz) {
        return '<button type="button" class="size-btn pk-sz' + (stItem.size === sz ? ' active' : '') + '" data-id="' + AF.esc(p.id) + '" data-sz="' + AF.esc(sz) + '" style="padding:4px 9px;font-size:11px;">' + AF.esc(sz) + '</button>';
      }).join('');

      return '<div class="card" style="border:2px solid ' + (stItem.picked ? 'var(--accent)' : 'var(--border)') + ';">'
        + '<div class="row-flex pk-toggle" data-id="' + AF.esc(p.id) + '" style="gap:12px;flex-wrap:nowrap;cursor:pointer;align-items:flex-start;">'
        + '<img src="' + AF.esc(p.thumbUrl) + '" referrerpolicy="no-referrer" loading="lazy" onerror="AF.fallbackThumb(this)" style="width:94px;height:122px;object-fit:cover;border-radius:10px;flex-shrink:0;" />'
        + '<div style="flex:1;">'
        + '<div style="font-size:11px;color:var(--muted);font-weight:800;">' + AF.esc(p.code) + '</div>'
        + '<div style="font-weight:800;font-size:16px;line-height:1.25;">' + AF.esc(p.title) + '</div>'
        + (s.showPricePublicly !== false && p.sellPrice > 0 ? ('<div style="font-weight:800;color:var(--accent);font-size:16px;margin-top:4px;">' + AF.lkr(p.sellPrice) + '</div>') : '')
        + '<div style="font-size:11px;color:var(--muted);margin-top:3px;">' + AF.esc([p.color, p.fabric].filter(Boolean).join(' • ')) + '</div>'
        + '</div>'
        + '<div style="font-size:24px;color:' + (stItem.picked ? 'var(--accent)' : '#C5B5BE') + ';">' + (stItem.picked ? '☑' : '☐') + '</div>'
        + '</div>'
        + '<div class="row-flex" style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);gap:5px;">'
        + '<span style="font-size:11px;color:var(--muted);font-weight:700;">Size:</span>' + sizesHtml
        + '</div></div>';
    }).join('');
  }

  el('pkList').addEventListener('click', function (e) {
    var szBtn = e.target.closest('.pk-sz');
    if (szBtn) {
      var pid = szBtn.dataset.id;
      chosen[pid] = { picked: true, size: szBtn.dataset.sz };
      render();
      return;
    }
    var tog = e.target.closest('.pk-toggle');
    if (tog) {
      var id = tog.dataset.id;
      var p = getItems().find(function (x) { return x.id === id; });
      var cur = chosen[id] || { picked: false, size: (p && p.sizes && p.sizes[0]) || 'Free Size' };
      chosen[id] = { picked: !cur.picked, size: cur.size };
      render();
    }
  });

  el('btnPkSubmit').addEventListener('click', function () {
    var picked = getItems().filter(function (p) { return chosen[p.id] && chosen[p.id].picked; });
    if (!picked.length) return AF.toast('Tap at least one dress to select it.');

    var name = el('pkName').value.trim();
    var note = el('pkNote').value.trim();
    var subId = 'pk_' + Date.now();
    var payloadSel = picked.map(function (p) {
      return { productId: p.id, code: p.code, title: p.title, size: (chosen[p.id] && chosen[p.id].size) || 'Free Size' };
    });

    var lines = payloadSel.map(function (x) { return '• ' + x.code + ' ' + x.title + ' (' + x.size + ')'; }).join('\n');
    var waLink = AF.waUrl((DATA.settings && DATA.settings.whatsappNumber) || '94740285558',
      'Hi! I picked these from my curated Ankara Fashion selection:\n' + lines
      + (name ? ('\nName: ' + name) : '')
      + (note ? ('\nNote: ' + note) : ''));

    // Fire silent background save + open WhatsApp synchronously (no iOS popup block!)
    AF.rpcKeepalive('apiSubmitPick', [token, payloadSel, note, subId, name, prof.phone || '']);
    window.location.href = waLink;
  });

  AF.setSync(true);
  AF.rpc('apiGetPickPayload', [token]).then(function (d) {
    DATA = d;
    render();
  }).catch(function (err) {
    el('pkList').innerHTML = '<div class="card" style="text-align:center;padding:24px;color:var(--muted);">Could not load selection: ' + AF.esc(err.message) + '</div>';
  }).finally(function () { AF.setSync(false); });
})();
