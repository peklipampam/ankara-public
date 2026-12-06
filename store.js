(function () {
  var el = function (id) { return document.getElementById(id); };
  var qp = new URLSearchParams(window.location.search);
  var deepCode = (qp.get('code') || '').trim().toUpperCase();

  var st = {
    settings: { brandName: 'Ankara Fashion', whatsappNumber: '94740285558', showPricePublicly: true, allowPublicOrders: true, itemsPerPage: 30, islandWideDeliveryFeeLkr: 350, freeDeliveryThresholdLkr: 8000 },
    products: [],
    box: AF.SafeStore.getJson('af_pub_box_v4', []),
    profile: AF.SafeStore.getJson('af_pub_profile_v4', { name: '', phone: '', address: '', payPref: 'COD' }),
    q: '', cat: 'All', size: 'All', occ: 'All', fab: 'All', inStockOnly: true, sort: 'featured', limit: 30,
    pdpProd: null, pdpSize: '', boxMode: 'order'
  };

  function saveBox() { AF.SafeStore.setJson('af_pub_box_v4', st.box); updateBoxBadges(); }
  function updateBoxBadges() {
    var totalQty = st.box.reduce(function (s, b) { return s + (b.qty || 1); }, 0);
    el('boxCountTop').textContent = String(totalQty);
    el('boxCountFab').textContent = String(totalQty);
    el('fabBox').classList.toggle('hidden', totalQty === 0);
  }

  function applySettings() {
    var s = st.settings;
    AF.applyTheme(s);
    document.title = (s.brandName || 'Ankara Fashion') + ' — Boutique Storefront';
    el('brandName').textContent = s.brandName || 'Ankara Fashion';
    el('brandTag').textContent = s.brandTagline || '';
    if (s.logoUrl) el('brandLogo').src = s.logoUrl;

    var ann = el('announceBar');
    if (s.announcementEnabled && s.announcementText) {
      ann.textContent = s.announcementText;
      ann.style.background = s.announcementBg || '#231C20';
      ann.classList.remove('hidden');
    } else ann.classList.add('hidden');

    el('heroBanner').classList.toggle('hidden', s.showHeroBanner === false);
    el('catStrip').classList.toggle('hidden', s.showCategoryStrip === false);
    el('sizeStrip').classList.toggle('hidden', s.showSizeQuickBar === false);
    el('deliveryStrip').classList.toggle('hidden', s.showDeliveryStrip === false);
    el('deepFilters').classList.toggle('hidden', s.showCustomerDeepFilters === false);
    el('maintBanner').classList.toggle('hidden', !s.maintenanceMode);

    el('deliveryNoteText').textContent = s.pickupExchangeNote || '';
    var feeText = s.islandWideDeliveryFeeLkr > 0
      ? ('Delivery ' + AF.lkr(s.islandWideDeliveryFeeLkr) + (s.freeDeliveryThresholdLkr > 0 ? (' • Free over ' + AF.lkr(s.freeDeliveryThresholdLkr)) : ''))
      : 'Free Delivery';
    el('deliveryFeePill').textContent = feeText;
    el('footerAddr').textContent = s.showroomAddress || '';
    el('footerSocial').textContent = [s.igHandle, s.whatsappNumber ? ('WhatsApp +' + s.whatsappNumber) : ''].filter(Boolean).join(' • ');
    el('lnkHeroWa').href = AF.waUrl(s.whatsappNumber, 'Hi ' + (s.brandName || 'Ankara Fashion') + '! I am browsing your online store.');

    st.sort = s.defaultPublicSort || 'featured';
    el('sortSel').value = st.sort;
    st.limit = s.itemsPerPage || 30;
  }

  function buildFilterOptions() {
    var cats = ['All'].concat(st.settings.categories || []);
    st.products.forEach(function (p) { if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category); });
    el('catStrip').innerHTML = cats.map(function (c) {
      return '<button type="button" class="pill' + (st.cat === c ? ' active' : '') + '" data-cat="' + AF.esc(c) + '">' + AF.esc(c) + '</button>';
    }).join('');

    var sizes = ['All'].concat(st.settings.sizes || ['Free Size', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL', '7XL', '8XL']);
    el('sizeStrip').innerHTML = sizes.map(function (sz) {
      return '<button type="button" class="pill' + (st.size === sz ? ' active' : '') + '" data-sz="' + AF.esc(sz) + '">' + AF.esc(sz === 'All' ? 'All Sizes' : sz) + '</button>';
    }).join('');

    var occs = ['All'], fabs = ['All'];
    st.products.forEach(function (p) {
      if (p.occasion && occs.indexOf(p.occasion) === -1) occs.push(p.occasion);
      if (p.fabric && fabs.indexOf(p.fabric) === -1) fabs.push(p.fabric);
    });
    el('fOccasion').innerHTML = occs.map(function (o) { return '<option value="' + AF.esc(o) + '">' + AF.esc(o === 'All' ? 'All Occasions' : o) + '</option>'; }).join('');
    el('fFabric').innerHTML = fabs.map(function (f) { return '<option value="' + AF.esc(f) + '">' + AF.esc(f === 'All' ? 'All Fabrics' : f) + '</option>'; }).join('');
  }

  function getFiltered() {
    var q = st.q.trim().toLowerCase();
    var list = st.products.filter(function (p) {
      if (st.inStockOnly && !p.inStock) return false;
      if (st.cat !== 'All' && p.category !== st.cat) return false;
      if (st.size !== 'All' && (p.sizes || []).indexOf(st.size) === -1) return false;
      if (st.occ !== 'All' && p.occasion !== st.occ) return false;
      if (st.fab !== 'All' && p.fabric !== st.fab) return false;
      if (q) {
        var hay = (p.code + ' ' + p.title + ' ' + p.color + ' ' + p.fabric + ' ' + p.category).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (st.sort === 'newest') list.sort(function (a, b) { return String(b.arrivedAt || '').localeCompare(String(a.arrivedAt || '')); });
    else if (st.sort === 'price_asc') list.sort(function (a, b) { return (a.sellPrice || 999999) - (b.sellPrice || 999999); });
    else if (st.sort === 'price_desc') list.sort(function (a, b) { return (b.sellPrice || 0) - (a.sellPrice || 0); });
    return list;
  }

  function renderGrid() {
    var list = getFiltered();
    var shown = list.slice(0, st.limit);
    el('resultCount').textContent = 'Showing ' + shown.length + ' of ' + list.length + ' pieces';
    var hasFilter = st.cat !== 'All' || st.size !== 'All' || st.occ !== 'All' || st.fab !== 'All' || st.q.trim() !== '' || !st.inStockOnly;
    el('btnResetFilters').classList.toggle('hidden', !hasFilter);
    el('loadMoreWrap').classList.toggle('hidden', shown.length >= list.length);

    if (!shown.length) {
      el('prodGrid').innerHTML = '<div class="card" style="grid-column:1/-1;text-align:center;padding:28px;color:var(--muted);">No dresses match your current filters.</div>';
      return;
    }

    el('prodGrid').innerHTML = shown.map(function (p) {
      var hasSale = p.compareAtPrice > p.sellPrice && p.sellPrice > 0;
      var hasLow = p.inStock && (p.variants || []).some(function (v) { return v.avail === 1; });
      var badge = !p.inStock
        ? '<span class="badge-float badge-sold">Sold Out</span>'
        : (hasLow ? '<span class="badge-float badge-low">Last Piece</span>' : '');
      var priceHtml = (st.settings.showPricePublicly !== false && p.sellPrice > 0)
        ? ('<span class="price-now">' + AF.lkr(p.sellPrice) + '</span>' + (hasSale ? '<span class="price-old">' + AF.lkr(p.compareAtPrice) + '</span>' : ''))
        : '<span class="price-now" style="font-size:12px;">Ask Price</span>';

      return '<article class="prod-card">'
        + '<div class="prod-img-wrap open-pdp" data-id="' + AF.esc(p.id) + '">'
        + '<img src="' + AF.esc(p.thumbUrl) + '" alt="' + AF.esc(p.title) + '" referrerpolicy="no-referrer" loading="lazy" onerror="AF.fallbackThumb(this)" />'
        + (hasSale ? '<span class="badge-float badge-sale">SALE</span>' : '')
        + badge + '</div>'
        + '<div class="prod-body">'
        + '<div class="prod-code">' + AF.esc(p.code) + '</div>'
        + '<div class="prod-title open-pdp" data-id="' + AF.esc(p.id) + '" style="cursor:pointer;">' + AF.esc(p.title) + '</div>'
        + '<div class="row-flex" style="gap:4px;">' + (p.sizes || []).slice(0, 5).map(function (sz) { return '<span class="size-chip">' + AF.esc(sz) + '</span>'; }).join('') + '</div>'
        + '<div class="price-row">' + priceHtml + '</div>'
        + '<button type="button" class="btn btn-soft btn-sm btn-sq open-pdp" data-id="' + AF.esc(p.id) + '" style="margin-top:6px;width:100%;">View &amp; Add to Box</button>'
        + '</div></article>';
    }).join('');
  }

  function openPdp(prod) {
    if (!prod) return;
    st.pdpProd = prod;
    var availVars = (prod.variants || []).filter(function (v) { return v.avail > 0; });
    st.pdpSize = (availVars[0] && availVars[0].size) || ((prod.variants && prod.variants[0]) ? prod.variants[0].size : 'Free Size');

    el('pdpCode').textContent = prod.code + ' • ' + (prod.category || '');
    el('pdpImg').src = prod.hdUrl || prod.thumbUrl;
    el('pdpTitle').textContent = prod.title;
    el('pdpMeta').textContent = [prod.color, prod.fabric, prod.occasion, prod.bust ? ('Bust ' + prod.bust) : '', prod.length ? ('Len ' + prod.length) : ''].filter(Boolean).join(' • ');
    el('pdpDesc').textContent = prod.description || '';

    var thumbs = prod.galleryThumbs || [];
    var hds = prod.galleryHds || [];
    el('pdpThumbs').innerHTML = thumbs.length > 1 ? thumbs.map(function (t, idx) {
      return '<img src="' + AF.esc(t) + '" data-hd="' + AF.esc(hds[idx] || t) + '" referrerpolicy="no-referrer" class="pdp-thumb" style="width:52px;height:66px;object-fit:cover;border-radius:8px;cursor:pointer;border:1.5px solid var(--border);" />';
    }).join('') : '';

    renderPdpSizeState();
    el('modalPdp').classList.remove('hidden');
  }

  function renderPdpSizeState() {
    var p = st.pdpProd;
    if (!p) return;
    var vars = (p.variants && p.variants.length) ? p.variants : [{ size: 'Free Size', avail: p.inStock ? 2 : 0, price: p.sellPrice }];
    var sel = vars.find(function (v) { return v.size === st.pdpSize; }) || vars[0];
    st.pdpSize = sel.size;

    var selPrice = Number(sel.sellPrice || sel.price || 0); var price = selPrice > 0 ? selPrice : p.sellPrice;
    el('pdpPrice').innerHTML = (st.settings.showPricePublicly !== false && price > 0)
      ? ('<span class="price-now" style="font-size:19px;">' + AF.lkr(price) + '</span>' + (p.compareAtPrice > price ? '<span class="price-old">' + AF.lkr(p.compareAtPrice) + '</span>' : ''))
      : '<span class="price-now">Ask Price on WhatsApp</span>';

    el('pdpSizes').innerHTML = vars.map(function (v) {
      var cls = 'size-btn' + (v.size === st.pdpSize ? ' active' : '') + (v.avail <= 0 ? ' oos' : '');
      return '<button type="button" class="' + cls + '" data-sz="' + AF.esc(v.size) + '">' + AF.esc(v.size) + (v.avail <= 0 ? ' (Ask)' : '') + '</button>';
    }).join('');

    el('pdpSizeInfo').textContent = sel.avail === 1
      ? ('Last piece in ' + sel.size + ' — reserve on WhatsApp soon!')
      : (sel.avail <= 0 ? (sel.size + ' is currently sold out — add to Box to request a Price/Restock Quote.') : ('In stock in ' + sel.size + (sel.bust ? (' • Bust ' + sel.bust) : '') + (sel.length ? (' • Length ' + sel.length) : '')));

    var askMsg = 'Hi ' + (st.settings.brandName || 'Ankara Fashion') + '! I am interested in ' + p.code + ' — ' + p.title + ' (Size: ' + st.pdpSize + ').';
    el('btnPdpDirectWa').href = AF.waUrl(st.settings.whatsappNumber, askMsg);
  }

  function addToBox(prod, size) {
    var vars = prod.variants || [];
    var v = vars.find(function (x) { return x.size === size; });
    var vPrice = v ? Number(v.sellPrice || v.price || 0) : 0; var price = vPrice > 0 ? vPrice : (prod.sellPrice || 0);
    var inStock = v ? (v.avail > 0) : prod.inStock;
    var existing = st.box.find(function (b) { return b.productId === prod.id && b.size === size; });
    if (existing) existing.qty = Math.min(5, (existing.qty || 1) + 1);
    else st.box.push({ productId: prod.id, code: prod.code, title: prod.title, size: size, qty: 1, price: price, thumbUrl: prod.thumbUrl, inStock: inStock });
    saveBox();
    AF.toast('Added ' + prod.code + ' (' + size + ') to Selection Box!');
  }

  function renderBoxModal() {
    el('boxSuccess').classList.add('hidden');
    if (!st.box.length) {
      el('boxList').innerHTML = '<div style="text-align:center;color:var(--muted);padding:24px 0;">Your Selection Box is empty. Tap any dress to add it!</div>';
      el('boxTotals').innerHTML = '';
      el('boxFormWrap').classList.add('hidden');
      return;
    }

    var subtotal = 0;
    var hasOos = false;
    el('boxList').innerHTML = st.box.map(function (b, idx) {
      if (!b.inStock) hasOos = true;
      var line = (b.price || 0) * (b.qty || 1);
      subtotal += line;
      return '<div class="row-between" style="padding:8px;border:1px solid var(--border);border-radius:12px;">'
        + '<div class="row-flex" style="gap:10px;flex-wrap:nowrap;">'
        + '<img src="' + AF.esc(b.thumbUrl) + '" referrerpolicy="no-referrer" onerror="AF.fallbackThumb(this)" style="width:48px;height:62px;object-fit:cover;border-radius:8px;" />'
        + '<div><div style="font-size:11px;font-weight:800;color:var(--muted);">' + AF.esc(b.code) + ' • ' + AF.esc(b.size) + (!b.inStock ? ' (Restock Quote)' : '') + '</div>'
        + '<div style="font-size:13px;font-weight:700;">' + AF.esc(b.title) + '</div>'
        + '<div style="font-size:12px;color:var(--accent);font-weight:800;">' + (st.settings.showPricePublicly !== false && b.price > 0 ? (AF.lkr(b.price) + ' × ' + b.qty) : ('Qty ' + (b.qty || 1) + ' • Ask Price')) + '</div></div></div>'
        + '<div class="row-flex" style="gap:4px;flex-wrap:nowrap;">'
        + '<button type="button" class="btn btn-ghost btn-sm bx-dec" data-i="' + idx + '" style="padding:4px 9px;">−</button>'
        + '<button type="button" class="btn btn-ghost btn-sm bx-inc" data-i="' + idx + '" style="padding:4px 9px;">+</button>'
        + '<button type="button" class="btn btn-ghost btn-sm bx-rm" data-i="' + idx + '" style="padding:4px 9px;color:#B91C1C;">×</button>'
        + '</div></div>';
    }).join('');

    var ordersAllowed = st.settings.allowPublicOrders !== false;
    el('modeOrder').classList.toggle('hidden', !ordersAllowed);
    if (!ordersAllowed && st.boxMode === 'order') {
      st.boxMode = 'quote';
    } else if (hasOos && st.boxMode === 'order') {
      st.boxMode = 'quote';
      AF.toast('Switched to Price/Fit Quote because an item needs restock check.');
    }

    var fee = (st.boxMode === 'quote') ? 0 : ((st.settings.freeDeliveryThresholdLkr > 0 && subtotal >= st.settings.freeDeliveryThresholdLkr) ? 0 : (st.settings.islandWideDeliveryFeeLkr || 0));
    el('boxTotals').innerHTML = st.settings.showPricePublicly !== false
      ? ('<div class="row-between"><span>Items Subtotal</span><strong>' + AF.lkr(subtotal) + '</strong></div>'
        + (st.boxMode === 'order' ? ('<div class="row-between" style="color:var(--muted);font-size:12px;"><span>Est. Island-wide Delivery</span><span>' + (fee > 0 ? AF.lkr(fee) : 'FREE') + '</span></div>') : ''))
      : '<div style="color:var(--muted);font-size:12px;">Prices will be confirmed on WhatsApp.</div>';

    el('modeOrder').classList.toggle('active', st.boxMode === 'order');
    el('modeQuote').classList.toggle('active', st.boxMode === 'quote');
    el('bxOrderOnly').classList.toggle('hidden', st.boxMode === 'quote');
    el('btnSendBoxWa').textContent = st.boxMode === 'quote' ? 'Ask Quote on WhatsApp' : 'Send Order Request on WhatsApp';

    el('bxName').value = st.profile.name || '';
    el('bxPhone').value = st.profile.phone || '';
    el('bxAddress').value = st.profile.address || '';
    el('bxPayPref').value = st.profile.payPref || 'COD';
    el('boxFormWrap').classList.remove('hidden');
  }

  function makeClientRef(mode) {
    var pfx = mode === 'quote' ? 'QTE' : 'REQ';
    var rand = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    var t = String(Date.now()).slice(-3);
    return pfx + '-' + rand + t;
  }

  // Events
  el('qInput').addEventListener('input', function (e) { st.q = e.target.value; renderGrid(); });
  el('sortSel').addEventListener('change', function (e) { st.sort = e.target.value; renderGrid(); });
  el('fOccasion').addEventListener('change', function (e) { st.occ = e.target.value; renderGrid(); });
  el('fFabric').addEventListener('change', function (e) { st.fab = e.target.value; renderGrid(); });
  el('fInStock').addEventListener('change', function (e) { st.inStockOnly = e.target.checked; renderGrid(); });
  el('btnLoadMore').addEventListener('click', function () { st.limit += (st.settings.itemsPerPage || 30); renderGrid(); });
  el('btnResetFilters').addEventListener('click', function () {
    st.q = ''; st.cat = 'All'; st.size = 'All'; st.occ = 'All'; st.fab = 'All'; st.inStockOnly = true;
    el('qInput').value = ''; el('fOccasion').value = 'All'; el('fFabric').value = 'All'; el('fInStock').checked = true;
    buildFilterOptions(); renderGrid();
  });

  el('catStrip').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat]'); if (!b) return;
    st.cat = b.getAttribute('data-cat'); buildFilterOptions(); renderGrid();
  });
  el('sizeStrip').addEventListener('click', function (e) {
    var b = e.target.closest('[data-sz]'); if (!b) return;
    st.size = b.getAttribute('data-sz'); buildFilterOptions(); renderGrid();
  });
  el('prodGrid').addEventListener('click', function (e) {
    var t = e.target.closest('.open-pdp'); if (!t) return;
    var p = st.products.find(function (x) { return x.id === t.getAttribute('data-id'); });
    openPdp(p);
  });

  el('btnClosePdp').addEventListener('click', function () { el('modalPdp').classList.add('hidden'); });
  el('pdpThumbs').addEventListener('click', function (e) {
    var img = e.target.closest('.pdp-thumb'); if (img) el('pdpImg').src = img.getAttribute('data-hd');
  });
  el('pdpSizes').addEventListener('click', function (e) {
    var b = e.target.closest('[data-sz]'); if (!b) return;
    st.pdpSize = b.getAttribute('data-sz'); renderPdpSizeState();
  });
  el('btnPdpAddBox').addEventListener('click', function () {
    if (!st.pdpProd) return;
    addToBox(st.pdpProd, st.pdpSize);
    el('modalPdp').classList.add('hidden');
  });

  function openBox() { renderBoxModal(); el('modalBox').classList.remove('hidden'); }
  el('btnOpenBoxTop').addEventListener('click', openBox);
  el('fabBox').addEventListener('click', openBox);
  el('btnCloseBox').addEventListener('click', function () { el('modalBox').classList.add('hidden'); });
  el('modeOrder').addEventListener('click', function () { st.boxMode = 'order'; renderBoxModal(); });
  el('modeQuote').addEventListener('click', function () { st.boxMode = 'quote'; renderBoxModal(); });

  el('boxList').addEventListener('click', function (e) {
    var dec = e.target.closest('.bx-dec'), inc = e.target.closest('.bx-inc'), rm = e.target.closest('.bx-rm');
    if (dec) { var i = Number(dec.dataset.i); st.box[i].qty = Math.max(1, (st.box[i].qty || 1) - 1); saveBox(); renderBoxModal(); }
    if (inc) { var j = Number(inc.dataset.i); st.box[j].qty = Math.min(5, (st.box[j].qty || 1) + 1); saveBox(); renderBoxModal(); }
    if (rm) { st.box.splice(Number(rm.dataset.i), 1); saveBox(); renderBoxModal(); }
  });

  // Dual-Output Send: Synchronous WhatsApp open + keepalive silent Admin log
  el('btnSendBoxWa').addEventListener('click', function () {
    var name = el('bxName').value.trim();
    var phone = AF.normPhone(el('bxPhone').value.trim());
    var address = el('bxAddress').value.trim();
    var payPref = el('bxPayPref').value;
    var note = el('bxNote').value.trim();
    if (name.length < 2) return AF.toast('Please enter your name.');
    if (!phone || phone.length < 9) return AF.toast('Please enter a valid WhatsApp phone number.');
    if (!st.box.length) return AF.toast('Your Selection Box is empty.');

    st.profile = { name: name, phone: el('bxPhone').value.trim(), address: address, payPref: payPref };
    AF.SafeStore.setJson('af_pub_profile_v4', st.profile);

    var ref = makeClientRef(st.boxMode);
    var header = st.boxMode === 'quote'
      ? (st.settings.waQuoteHeader || 'Hi Ankara Fashion! Could you share price/size details for:')
      : (st.settings.waOrderHeader || 'Hi Ankara Fashion! I would like to order:');

    var linesTxt = st.box.map(function (b) {
      return '• ' + b.code + ' (' + b.size + ') × ' + b.qty + (b.price > 0 && st.settings.showPricePublicly !== false ? (' — ' + AF.lkr(b.price * b.qty)) : '');
    }).join('\n');

    var waText = header + '\nRef: ' + ref + '\n' + linesTxt
      + '\n\nName: ' + name + '\nPhone: ' + el('bxPhone').value.trim()
      + (st.boxMode === 'order' && address ? ('\nAddress: ' + address) : '')
      + (st.boxMode === 'order' ? ('\nPayment: ' + payPref) : '')
      + (note ? ('\nNote: ' + note) : '');

    var waLink = AF.waUrl(st.settings.whatsappNumber, waText);

    // 1. Fire silent Admin log with keepalive (works even as page switches to WhatsApp)
    AF.rpcKeepalive('apiLogPublicRequest', [{
      requestType: st.boxMode,
      clientRef: ref,
      clientTxId: ref + '_' + Date.now(),
      hp: el('bxHp').value,
      customerName: name,
      customerPhone: phone,
      address: address,
      paymentPreference: st.boxMode === 'quote' ? 'Quote Inquiry' : payPref,
      note: note,
      lines: st.box.map(function (b) { return { productId: b.productId, size: b.size, qty: b.qty }; })
    }]);

    // 2. Show instant confirmation + fallback button and clear box
    el('boxFormWrap').classList.add('hidden');
    el('boxSuccessMsg').innerHTML = 'Reference <strong>' + AF.esc(ref) + '</strong> has been logged for our team. Tap below if WhatsApp did not open automatically.';
    el('lnkBoxSuccessWa').href = waLink;
    el('boxSuccess').classList.remove('hidden');
    st.box = []; saveBox();

    // 3. Synchronously open WhatsApp in the exact click gesture (zero iOS popup blocking!)
    window.location.href = waLink;
  });

  // Boot
  updateBoxBadges();
  AF.setSync(true);
  AF.rpc('apiGetPublicCatalog', []).then(function (data) {
    st.settings = Object.assign(st.settings, data.settings || {});
    st.products = data.products || [];
    applySettings();
    buildFilterOptions();
    renderGrid();
    if (deepCode) {
      var found = st.products.find(function (p) { return String(p.code).toUpperCase() === deepCode; });
      if (found) openPdp(found);
    }
  }).catch(function (err) {
    el('prodGrid').innerHTML = '<div class="card" style="grid-column:1/-1;text-align:center;padding:24px;color:var(--muted);">Could not load collection: ' + AF.esc(err.message) + '</div>';
  }).finally(function () { AF.setSync(false); });
})();
