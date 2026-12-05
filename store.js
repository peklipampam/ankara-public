(function () {
  // Auto-redirect legacy ?pick= links cleanly to pick.html so zero Pick links ever 404
  var qp = new URLSearchParams(window.location.search);
  if (qp.get('pick')) {
    window.location.replace('./pick.html?pick=' + encodeURIComponent(qp.get('pick')));
    return;
  }
  var initialCode = (qp.get('code') || '').trim();

  var CACHE_KEY = 'af_pub_catalog_v31';
  var SIZE_KEY = 'af_my_size_v31';
  var WISH_KEY = 'af_wishlist_v31';
  var RECENT_KEY = 'af_recent_v31';
  var BAG_KEY = 'af_bag_v31';
  var SIZE_LIST = ['All', 'Free Size', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL', '7XL', '8XL'];
  var PLUS_SIZES = { '4XL': 1, '5XL': 1, '6XL': 1, '7XL': 1, '8XL': 1 };

  var state = {
    settings: { brandName: 'Ankara Fashion', whatsappNumber: '94740285558', showPricePublicly: true, allowPublicOrders: true, islandWideDeliveryFeeLkr: 350, freeDeliveryThresholdLkr: 8000, pickupExchangeNote: 'Island-wide delivery or Mount Lavinia showroom pickup. Easy 7-day size exchange.', itemsPerPage: 30, categories: [] },
    products: [],
    mySize: AF.lsGet(SIZE_KEY, 'All'),
    wishlist: AF.lsGet(WISH_KEY, []),
    recent: AF.lsGet(RECENT_KEY, []),
    bag: AF.lsGet(BAG_KEY, []),
    collection: 'all',
    category: 'All',
    occasion: '',
    fabric: '',
    search: '',
    sort: 'featured',
    inStockOnly: true,
    pageLimit: 30,
    activeProd: null,
    activeSize: '',
    activeImgIdx: 0,
    bagOpenedAt: 0,
    lastOrderWaUrl: ''
  };

  function el(id) { return document.getElementById(id); }

  function renderSkeletons() {
    var html = '';
    for (var i = 0; i < 6; i++) {
      html += '<div class="card" style="padding:10px;"><div class="shimmer" style="height:220px;"></div><div class="shimmer" style="height:16px;margin-top:10px;width:75%;"></div><div class="shimmer" style="height:14px;margin-top:6px;width:45%;"></div></div>';
    }
    el('prodGrid').innerHTML = html;
  }

  function hydrateCatalog(data, fromCache) {
    if (!data || !Array.isArray(data.products)) return;
    state.settings = Object.assign({}, state.settings, data.settings || {});
    state.products = data.products;
    state.pageLimit = Number(state.settings.itemsPerPage) || 30;

    el('brandTitle').textContent = state.settings.brandName || 'Ankara Fashion';
    if (state.settings.logoUrl) el('brandLogo').src = state.settings.logoUrl;

    var fee = Number(state.settings.islandWideDeliveryFeeLkr) || 0;
    var freeAt = Number(state.settings.freeDeliveryThresholdLkr) || 0;
    var delTxt = (fee ? ('Island-wide delivery ' + AF.lkr(fee)) : 'Island-wide delivery')
      + (freeAt ? (' • Free over ' + AF.lkr(freeAt)) : '')
      + ' • Mount Lavinia Pickup';
    el('deliveryBanner').firstElementChild.textContent = delTxt;
    el('cacheStatus').textContent = fromCache ? 'Updating live stock...' : 'Live stock synced';

    populateDropdowns();
    renderSizeBar();
    renderCollectionChips();
    renderCategoryChips();
    renderRecent();
    renderGrid();
    updateCounters();

    if (initialCode) {
      var found = state.products.find(function (p) { return p.code.toLowerCase() === initialCode.toLowerCase(); });
      if (found) { initialCode = ''; openPdp(found); }
    }
  }

  function populateDropdowns() {
    var occs = {}, fabs = {};
    state.products.forEach(function (p) {
      if (p.occasion) occs[p.occasion] = 1;
      if (p.fabric) fabs[p.fabric] = 1;
    });
    el('selOccasion').innerHTML = '<option value="">All Occasions</option>' + Object.keys(occs).sort().map(function (o) { return '<option value="' + AF.esc(o) + '">' + AF.esc(o) + '</option>'; }).join('');
    el('selFabric').innerHTML = '<option value="">All Fabrics</option>' + Object.keys(fabs).sort().map(function (f) { return '<option value="' + AF.esc(f) + '">' + AF.esc(f) + '</option>'; }).join('');
  }

  function renderSizeBar() {
    el('mySizeHint').textContent = state.mySize === 'All' ? 'Tap your size to filter' : ('Showing ' + state.mySize + ' in stock');
    el('sizePills').innerHTML = SIZE_LIST.map(function (sz) {
      return '<button type="button" class="size-pill' + (state.mySize === sz ? ' active' : '') + '" data-sz="' + AF.esc(sz) + '">' + AF.esc(sz) + '</button>';
    }).join('');
  }

  function renderCollectionChips() {
    var cols = [
      { id: 'all', label: 'All Styles' },
      { id: 'new', label: '✨ New Arrivals' },
      { id: 'plus', label: 'Plus 4XL–8XL' },
      { id: 'sale', label: 'Sale & Last Pieces' }
    ];
    el('collectionChips').innerHTML = cols.map(function (c) {
      return '<button type="button" class="size-pill' + (state.collection === c.id ? ' active' : '') + '" data-col="' + c.id + '">' + c.label + '</button>';
    }).join('');
  }

  function renderCategoryChips() {
    var cats = ['All'].concat(state.settings.categories || []);
    el('categoryChips').innerHTML = cats.map(function (c) {
      return '<button type="button" class="size-pill' + (state.category === c ? ' active' : '') + '" data-cat="' + AF.esc(c) + '">' + AF.esc(c) + '</button>';
    }).join('');
  }

  function renderRecent() {
    var items = state.recent.map(function (id) { return state.products.find(function (p) { return p.id === id; }); }).filter(Boolean).slice(0, 6);
    el('recentWrap').classList.toggle('hidden', !items.length);
    el('recentStrip').innerHTML = items.map(function (p) {
      return '<button type="button" class="card recent-btn" data-id="' + AF.esc(p.id) + '" style="flex:0 0 auto;width:130px;padding:6px;text-align:left;cursor:pointer;">'
        + '<img src="' + AF.esc(p.thumbUrl) + '" referrerpolicy="no-referrer" loading="lazy" onerror="AF.fallbackThumb(this)" style="width:100%;height:110px;object-fit:cover;border-radius:8px;" />'
        + '<div style="font-size:11px;font-weight:700;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + AF.esc(p.title || p.code) + '</div>'
        + '</button>';
    }).join('');
  }

  function getFiltered() {
    var q = state.search.toLowerCase().trim();
    var nowMs = Date.now();
    var thirtyDays = 30 * 24 * 60 * 60 * 1000;

    var list = state.products.filter(function (p) {
      if (state.inStockOnly && !p.inStock) return false;
      if (state.mySize !== 'All') {
        var hasSz = (p.variants || []).some(function (v) { return v.size === state.mySize && v.avail > 0; })
          || (p.sizes || []).indexOf(state.mySize) !== -1;
        if (!hasSz) return false;
      }
      if (state.category !== 'All' && p.category !== state.category) return false;
      if (state.occasion && p.occasion !== state.occasion) return false;
      if (state.fabric && p.fabric !== state.fabric) return false;
      if (state.collection === 'new') {
        var t = p.arrivedAt ? Date.parse(p.arrivedAt) : 0;
        if (!t || (nowMs - t) > thirtyDays) return false;
      } else if (state.collection === 'plus') {
        var hasPlus = (p.sizes || []).some(function (sz) { return PLUS_SIZES[sz]; });
        if (!hasPlus) return false;
      } else if (state.collection === 'sale') {
        var isLow = (p.variants || []).some(function (v) { return v.avail > 0 && v.avail <= 2; });
        if (!(p.compareAtPrice > p.sellPrice) && !isLow) return false;
      }
      if (q) {
        var hay = (p.code + ' ' + p.title + ' ' + p.category + ' ' + p.color + ' ' + p.fabric + ' ' + p.occasion + ' ' + (p.sizes || []).join(' ')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (state.sort === 'newest') {
      list.sort(function (a, b) { return (Date.parse(b.arrivedAt || 0) || 0) - (Date.parse(a.arrivedAt || 0) || 0); });
    } else if (state.sort === 'price_asc') {
      list.sort(function (a, b) { return (a.sellPrice || 0) - (b.sellPrice || 0); });
    } else if (state.sort === 'price_desc') {
      list.sort(function (a, b) { return (b.sellPrice || 0) - (a.sellPrice || 0); });
    }
    return list;
  }

  function renderGrid() {
    var list = getFiltered();
    var anyFilter = state.mySize !== 'All' || state.category !== 'All' || state.collection !== 'all' || state.occasion || state.fabric || state.search;
    el('btnClearFilters').classList.toggle('hidden', !anyFilter);
    el('resultSummary').textContent = list.length + ' dress' + (list.length === 1 ? '' : 'es') + ' found';

    if (!list.length) {
      el('prodGrid').innerHTML = '<div class="card" style="grid-column:1/-1;text-align:center;padding:28px;color:var(--muted);">No dresses match your current filter. Try clearing your size or category filter.</div>';
      el('loadMoreWrap').classList.add('hidden');
      return;
    }

    var slice = list.slice(0, state.pageLimit);
    el('loadMoreWrap').classList.toggle('hidden', list.length <= state.pageLimit);

    el('prodGrid').innerHTML = slice.map(function (p) {
      var liked = state.wishlist.indexOf(p.id) !== -1;
      var lowVar = (p.variants || []).find(function (v) { return v.avail > 0 && v.avail <= 2 && (state.mySize === 'All' || v.size === state.mySize); });
      var priceHtml = state.settings.showPricePublicly && p.sellPrice > 0
        ? ('<span style="font-weight:800;color:var(--accent);">' + AF.lkr(p.sellPrice) + '</span>'
          + (p.compareAtPrice > p.sellPrice ? ' <span style="text-decoration:line-through;font-size:11px;color:var(--muted);">' + AF.lkr(p.compareAtPrice) + '</span>' : ''))
        : '<span style="font-size:12px;color:var(--muted);">Message for Price</span>';

      return '<div class="card prod-card" data-id="' + AF.esc(p.id) + '" style="padding:10px;cursor:pointer;position:relative;display:flex;flex-direction:column;">'
        + '<div style="position:relative;border-radius:12px;overflow:hidden;background:#F4EAE5;">'
        + '<img src="' + AF.esc(p.thumbUrl) + '" alt="' + AF.esc(p.title) + '" referrerpolicy="no-referrer" loading="lazy" onerror="AF.fallbackThumb(this)" style="width:100%;aspect-ratio:4/5;object-fit:cover;display:block;" />'
        + '<button type="button" class="heart-btn" data-id="' + AF.esc(p.id) + '" style="position:absolute;top:8px;right:8px;width:30px;height:30px;border-radius:999px;background:rgba(255,255,255,0.95);border:none;font-size:15px;cursor:pointer;color:' + (liked ? '#B83B78' : '#5E4F57') + ';">' + (liked ? '♥' : '♡') + '</button>'
        + (!p.inStock ? '<span style="position:absolute;bottom:8px;left:8px;background:rgba(35,28,32,0.84);color:#FFF;font-size:10px;font-weight:700;padding:3px 8px;border-radius:999px;">Sold Out</span>'
          : (lowVar ? '<span class="low-stock-tag" style="position:absolute;bottom:8px;left:8px;">Only ' + lowVar.avail + ' left in ' + AF.esc(lowVar.size) + '</span>' : ''))
        + '</div>'
        + '<div style="margin-top:8px;font-size:11px;color:var(--muted);font-weight:700;">' + AF.esc(p.code) + ' • ' + AF.esc(p.category) + '</div>'
        + '<div style="font-weight:700;font-size:14px;margin-top:2px;line-height:1.3;">' + AF.esc(p.title || p.code) + '</div>'
        + '<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;">' + (p.sizes || []).slice(0, 5).map(function (s) { return '<span style="font-size:10px;background:var(--bg);border:1px solid var(--border);padding:2px 6px;border-radius:6px;font-weight:700;">' + AF.esc(s) + '</span>'; }).join('') + '</div>'
        + '<div class="row-between" style="margin-top:auto;padding-top:8px;border-top:1px solid #F4EAE5;">' + priceHtml + '<span style="font-size:11px;font-weight:700;color:var(--ink);">View →</span></div>'
        + '</div>';
    }).join('');
  }

  function updateCounters() {
    el('wishCount').textContent = state.wishlist.length;
    el('bagCount').textContent = state.bag.reduce(function (a, b) { return a + (b.qty || 1); }, 0);
  }

  function toggleWish(pid) {
    var idx = state.wishlist.indexOf(pid);
    if (idx === -1) state.wishlist.push(pid); else state.wishlist.splice(idx, 1);
    AF.lsSet(WISH_KEY, state.wishlist);
    updateCounters();
    renderGrid();
  }

  function openPdp(p) {
    state.activeProd = p;
    state.activeImgIdx = 0;
    var availVars = (p.variants || []).filter(function (v) { return v.avail > 0; });
    var matchMy = state.mySize !== 'All' ? availVars.find(function (v) { return v.size === state.mySize; }) : null;
    state.activeSize = matchMy ? matchMy.size : (availVars[0] ? availVars[0].size : ((p.sizes && p.sizes[0]) || 'Free Size'));

    // Track recently viewed
    state.recent = [p.id].concat(state.recent.filter(function (id) { return id !== p.id; })).slice(0, 8);
    AF.lsSet(RECENT_KEY, state.recent);
    renderRecent();

    el('pdpCode').textContent = p.code + ' • ' + p.category;
    el('pdpTitle').textContent = p.title || p.code;
    el('pdpHeart').textContent = state.wishlist.indexOf(p.id) !== -1 ? '♥ Saved' : '♡ Save';
    el('pdpMeta').textContent = [p.fabric, p.color, p.occasion, p.sleeve ? ('Sleeve: ' + p.sleeve) : ''].filter(Boolean).join(' • ');
    el('pdpDesc').textContent = p.description || '';
    el('pdpDeliveryNote').textContent = state.settings.pickupExchangeNote || 'Island-wide delivery or Mount Lavinia showroom pickup. Easy 7-day size exchange.';
    el('fitGuideBox').classList.add('hidden');

    renderPdpGallery();
    renderPdpSizes();
    renderFitGuide(p);
    el('pdpModal').classList.remove('hidden');
  }

  function renderPdpGallery() {
    var p = state.activeProd;
    var imgs = (p.galleryHds && p.galleryHds.length) ? p.galleryHds : [p.hdUrl || p.thumbUrl];
    var thumbs = (p.galleryThumbs && p.galleryThumbs.length) ? p.galleryThumbs : imgs;
    if (state.activeImgIdx >= imgs.length) state.activeImgIdx = 0;
    el('pdpImg').src = imgs[state.activeImgIdx] || '';
    el('pdpPrev').classList.toggle('hidden', imgs.length <= 1);
    el('pdpNext').classList.toggle('hidden', imgs.length <= 1);
    el('pdpThumbs').innerHTML = imgs.length > 1 ? thumbs.map(function (t, i) {
      return '<img src="' + AF.esc(t) + '" referrerpolicy="no-referrer" data-idx="' + i + '" class="pdp-thumb" style="width:52px;height:66px;object-fit:cover;border-radius:8px;cursor:pointer;border:2px solid ' + (i === state.activeImgIdx ? '#B83B78' : 'transparent') + ';" />';
    }).join('') : '';
  }

  function renderPdpSizes() {
    var p = state.activeProd;
    var vars = (p.variants && p.variants.length) ? p.variants : (p.sizes || ['Free Size']).map(function (s) { return { size: s, avail: p.inStock ? 1 : 0, price: p.sellPrice }; });
    el('pdpSizes').innerHTML = vars.map(function (v) {
      var oos = v.avail <= 0;
      var active = v.size === state.activeSize;
      return '<button type="button" class="size-pill pdp-sz' + (active ? ' active' : '') + '" data-sz="' + AF.esc(v.size) + '" ' + (oos ? 'disabled style="opacity:0.4;text-decoration:line-through;"' : '') + '>' + AF.esc(v.size) + '</button>';
    }).join('');

    var sel = vars.find(function (v) { return v.size === state.activeSize; });
    var price = (sel && sel.price > 0) ? sel.price : p.sellPrice;
    el('pdpPrice').textContent = (state.settings.showPricePublicly && price > 0) ? AF.lkr(price) : 'Message for Price';
    el('pdpStockNote').innerHTML = (sel && sel.avail > 0 && sel.avail <= 2)
      ? '<span class="low-stock-tag">Only ' + sel.avail + ' left in ' + AF.esc(sel.size) + ' — order soon!</span>'
      : (p.inStock ? '<span style="font-size:12px;color:#2E7D32;font-weight:700;">✓ In Stock</span>' : '<span style="font-size:12px;color:#B71C1C;font-weight:700;">Currently Sold Out</span>');
    el('pdpAddBag').disabled = !p.inStock || (sel && sel.avail <= 0);
  }

  function toCm(val) {
    var num = parseFloat(String(val || '').replace(/[^0-9.]/g, ''));
    return num > 0 ? (val + ' (' + Math.round(num * 2.54) + ' cm)') : (val || '—');
  }

  function renderFitGuide(p) {
    var rows = (p.variants || []).filter(function (v) { return v.bust || v.length; });
    var html = '';
    if (rows.length) {
      html += '<table class="fit-table"><thead><tr><th>Size</th><th>Bust</th><th>Length</th></tr></thead><tbody>'
        + rows.map(function (v) { return '<tr><td><strong>' + AF.esc(v.size) + '</strong></td><td>' + AF.esc(toCm(v.bust)) + '</td><td>' + AF.esc(toCm(v.length)) + '</td></tr>'; }).join('')
        + '</tbody></table>';
    } else if (p.bust || p.length || p.sleeve) {
      html += '<div><strong>Bust:</strong> ' + AF.esc(toCm(p.bust)) + ' &nbsp;|&nbsp; <strong>Length:</strong> ' + AF.esc(toCm(p.length)) + (p.sleeve ? (' &nbsp;|&nbsp; <strong>Sleeve:</strong> ' + AF.esc(p.sleeve)) : '') + '</div>';
    } else {
      html += '<div>Standard modest relaxed cut. Message us on WhatsApp with your bust/length measurements for an instant fit check!</div>';
    }
    if (p.fabric) html += '<div style="margin-top:6px;"><strong>Fabric:</strong> ' + AF.esc(p.fabric) + '</div>';
    el('fitGuideContent').innerHTML = html;
  }

  function addToBag(p, size) {
    var v = (p.variants || []).find(function (x) { return x.size === size; });
    var unitPrice = (v && v.price > 0) ? v.price : (p.sellPrice || 0);
    var existing = state.bag.find(function (b) { return b.productId === p.id && b.size === size; });
    if (existing) existing.qty = Math.min(5, (existing.qty || 1) + 1);
    else state.bag.push({ productId: p.id, code: p.code, title: p.title || p.code, size: size, qty: 1, unitPrice: unitPrice, thumbUrl: p.thumbUrl });
    AF.lsSet(BAG_KEY, state.bag);
    updateCounters();
    AF.toast('Added ' + p.code + ' (' + size + ') to bag');
  }

  function renderBag() {
    el('orderSuccessBox').classList.add('hidden');
    if (!state.bag.length) {
      el('bagItems').innerHTML = '<div style="text-align:center;padding:24px;color:var(--muted);">Your shopping bag is empty.</div>';
      el('bagTotals').innerHTML = '';
      el('orderFormWrap').classList.add('hidden');
      el('orderPausedNote').classList.add('hidden');
      return;
    }
    var sub = 0;
    el('bagItems').innerHTML = state.bag.map(function (b, idx) {
      sub += (b.unitPrice || 0) * (b.qty || 1);
      return '<div class="row-between" style="gap:8px;padding:8px;border:1px solid var(--border);border-radius:10px;">'
        + '<div class="row-flex" style="gap:8px;">'
        + '<img src="' + AF.esc(b.thumbUrl) + '" referrerpolicy="no-referrer" style="width:44px;height:56px;object-fit:cover;border-radius:6px;" />'
        + '<div><div style="font-weight:700;font-size:13px;">' + AF.esc(b.code) + ' — ' + AF.esc(b.title) + '</div>'
        + '<div style="font-size:12px;color:var(--muted);">Size: ' + AF.esc(b.size) + (b.unitPrice ? (' • ' + AF.lkr(b.unitPrice)) : '') + '</div></div></div>'
        + '<div class="row-flex" style="gap:4px;">'
        + '<button type="button" class="btn btn-soft btn-sm bag-dec" data-i="' + idx + '">-</button>'
        + '<span style="font-weight:700;min-width:18px;text-align:center;">' + b.qty + '</span>'
        + '<button type="button" class="btn btn-soft btn-sm bag-inc" data-i="' + idx + '">+</button>'
        + '<button type="button" class="btn btn-soft btn-sm bag-del" data-i="' + idx + '">✕</button>'
        + '</div></div>';
    }).join('');

    var fee = Number(state.settings.islandWideDeliveryFeeLkr) || 0;
    var freeAt = Number(state.settings.freeDeliveryThresholdLkr) || 0;
    var isPickup = el('ordPayPref').value === 'Showroom Pickup';
    var del = isPickup ? 0 : ((freeAt > 0 && sub >= freeAt) ? 0 : fee);
    el('bagTotals').innerHTML = '<div class="row-between"><span>Subtotal</span><strong>' + AF.lkr(sub) + '</strong></div>'
      + '<div class="row-between" style="color:var(--muted);margin-top:4px;"><span>Delivery</span><span>' + (del === 0 ? 'FREE' : AF.lkr(del)) + '</span></div>'
      + '<div class="row-between" style="font-size:15px;margin-top:6px;color:var(--accent);"><strong>Estimated Total</strong><strong>' + AF.lkr(sub + del) + '</strong></div>';

    var allowed = state.settings.allowPublicOrders !== false && !state.settings.maintenanceMode;
    el('orderFormWrap').classList.toggle('hidden', !allowed);
    el('orderPausedNote').classList.toggle('hidden', allowed);
  }

  function buildBagWaText(orderNo) {
    var lines = state.bag.map(function (b) { return '- ' + b.code + ' ' + b.title + ' (' + b.size + ') x' + b.qty; }).join('\n');
    return 'Hi ' + (state.settings.brandName || 'Ankara Fashion') + '! '
      + (orderNo ? ('I just submitted Order Request ' + orderNo + ':\n') : 'I would like to order:\n')
      + lines;
  }

  // Event wiring
  el('sizePills').addEventListener('click', function (e) {
    var b = e.target.closest('.size-pill');
    if (!b) return;
    state.mySize = b.dataset.sz;
    AF.lsSet(SIZE_KEY, state.mySize);
    renderSizeBar();
    renderGrid();
  });
  el('collectionChips').addEventListener('click', function (e) {
    var b = e.target.closest('.size-pill');
    if (!b) return;
    state.collection = b.dataset.col;
    renderCollectionChips();
    renderGrid();
  });
  el('categoryChips').addEventListener('click', function (e) {
    var b = e.target.closest('.size-pill');
    if (!b) return;
    state.category = b.dataset.cat;
    renderCategoryChips();
    renderGrid();
  });
  el('qSearch').addEventListener('input', function (e) { state.search = e.target.value; renderGrid(); });
  el('selSort').addEventListener('change', function (e) { state.sort = e.target.value; renderGrid(); });
  el('selOccasion').addEventListener('change', function (e) { state.occasion = e.target.value; renderGrid(); });
  el('selFabric').addEventListener('change', function (e) { state.fabric = e.target.value; renderGrid(); });
  el('chkInStock').addEventListener('change', function (e) { state.inStockOnly = e.target.checked; renderGrid(); });
  el('btnClearFilters').addEventListener('click', function () {
    state.mySize = 'All'; state.category = 'All'; state.collection = 'all';
    state.occasion = ''; state.fabric = ''; state.search = '';
    el('qSearch').value = ''; el('selOccasion').value = ''; el('selFabric').value = '';
    AF.lsSet(SIZE_KEY, 'All');
    renderSizeBar(); renderCollectionChips(); renderCategoryChips(); renderGrid();
  });
  el('btnLoadMore').addEventListener('click', function () { state.pageLimit += 30; renderGrid(); });
  el('btnHeroWa').addEventListener('click', function () {
    window.open(AF.waUrl(state.settings.whatsappNumber, 'Hi ' + state.settings.brandName + '! I would like to inquire about your collection.'), '_blank');
  });

  el('prodGrid').addEventListener('click', function (e) {
    var hb = e.target.closest('.heart-btn');
    if (hb) { e.stopPropagation(); toggleWish(hb.dataset.id); return; }
    var card = e.target.closest('.prod-card');
    if (!card) return;
    var p = state.products.find(function (x) { return x.id === card.dataset.id; });
    if (p) openPdp(p);
  });
  el('recentStrip').addEventListener('click', function (e) {
    var btn = e.target.closest('.recent-btn');
    if (!btn) return;
    var p = state.products.find(function (x) { return x.id === btn.dataset.id; });
    if (p) openPdp(p);
  });

  // PDP controls + swipe gallery
  el('pdpClose').addEventListener('click', function () { el('pdpModal').classList.add('hidden'); });
  el('pdpHeart').addEventListener('click', function () {
    if (!state.activeProd) return;
    toggleWish(state.activeProd.id);
    el('pdpHeart').textContent = state.wishlist.indexOf(state.activeProd.id) !== -1 ? '♥ Saved' : '♡ Save';
  });
  el('pdpSizes').addEventListener('click', function (e) {
    var b = e.target.closest('.pdp-sz');
    if (!b || b.disabled) return;
    state.activeSize = b.dataset.sz;
    renderPdpSizes();
  });
  el('btnFitGuideToggle').addEventListener('click', function () { el('fitGuideBox').classList.toggle('hidden'); });
  el('pdpThumbs').addEventListener('click', function (e) {
    var t = e.target.closest('.pdp-thumb');
    if (!t) return;
    state.activeImgIdx = Number(t.dataset.idx) || 0;
    renderPdpGallery();
  });
  el('pdpPrev').addEventListener('click', function () {
    var n = (state.activeProd.galleryHds || [1]).length;
    state.activeImgIdx = (state.activeImgIdx - 1 + n) % n;
    renderPdpGallery();
  });
  el('pdpNext').addEventListener('click', function () {
    var n = (state.activeProd.galleryHds || [1]).length;
    state.activeImgIdx = (state.activeImgIdx + 1) % n;
    renderPdpGallery();
  });
  var touchStartX = 0;
  el('pdpGalleryStage').addEventListener('touchstart', function (e) { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
  el('pdpGalleryStage').addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - touchStartX;
    var n = (state.activeProd && state.activeProd.galleryHds) ? state.activeProd.galleryHds.length : 1;
    if (n <= 1 || Math.abs(dx) < 40) return;
    state.activeImgIdx = dx < 0 ? ((state.activeImgIdx + 1) % n) : ((state.activeImgIdx - 1 + n) % n);
    renderPdpGallery();
  }, { passive: true });
  el('pdpAddBag').addEventListener('click', function () {
    if (!state.activeProd) return;
    addToBag(state.activeProd, state.activeSize);
    el('pdpModal').classList.add('hidden');
  });
  el('pdpWa').addEventListener('click', function () {
    if (!state.activeProd) return;
    var p = state.activeProd;
    window.open(AF.waUrl(state.settings.whatsappNumber, 'Hi ' + state.settings.brandName + '! I am interested in ' + p.code + ' (' + p.title + ') in size ' + state.activeSize + '.'), '_blank');
  });

  // Wishlist modal
  el('btnWishOpen').addEventListener('click', function () {
    var items = state.wishlist.map(function (id) { return state.products.find(function (p) { return p.id === id; }); }).filter(Boolean);
    el('wishList').innerHTML = items.length ? items.map(function (p) {
      return '<div class="row-between" style="padding:8px;border:1px solid var(--border);border-radius:10px;cursor:pointer;" class="wish-row" data-id="' + AF.esc(p.id) + '">'
        + '<div class="row-flex" style="gap:8px;"><img src="' + AF.esc(p.thumbUrl) + '" referrerpolicy="no-referrer" style="width:42px;height:54px;object-fit:cover;border-radius:6px;" />'
        + '<div><strong>' + AF.esc(p.code) + '</strong><div style="font-size:12px;">' + AF.esc(p.title) + '</div></div></div>'
        + '<button type="button" class="btn btn-soft btn-sm wish-open-btn" data-id="' + AF.esc(p.id) + '">View</button></div>';
    }).join('') : '<div style="text-align:center;padding:20px;color:var(--muted);">No saved dresses yet. Tap ♡ on any dress to save it.</div>';
    el('wishModal').classList.remove('hidden');
  });
  el('wishClose').addEventListener('click', function () { el('wishModal').classList.add('hidden'); });
  el('wishList').addEventListener('click', function (e) {
    var b = e.target.closest('.wish-open-btn');
    if (!b) return;
    el('wishModal').classList.add('hidden');
    var p = state.products.find(function (x) { return x.id === b.dataset.id; });
    if (p) openPdp(p);
  });

  // Bag & Order Request modal
  el('btnBagOpen').addEventListener('click', function () {
    state.bagOpenedAt = Date.now();
    renderBag();
    el('bagModal').classList.remove('hidden');
  });
  el('bagClose').addEventListener('click', function () { el('bagModal').classList.add('hidden'); });
  el('ordPayPref').addEventListener('change', renderBag);
  el('bagItems').addEventListener('click', function (e) {
    var idx = Number(e.target.dataset.i);
    if (isNaN(idx)) return;
    if (e.target.classList.contains('bag-inc')) state.bag[idx].qty = Math.min(5, (state.bag[idx].qty || 1) + 1);
    else if (e.target.classList.contains('bag-dec')) state.bag[idx].qty = Math.max(1, (state.bag[idx].qty || 1) - 1);
    else if (e.target.classList.contains('bag-del')) state.bag.splice(idx, 1);
    else return;
    AF.lsSet(BAG_KEY, state.bag);
    updateCounters();
    renderBag();
  });
  el('btnBagWaOnly').addEventListener('click', function () { window.open(AF.waUrl(state.settings.whatsappNumber, buildBagWaText('')), '_blank'); });
  el('btnBagWaPaused').addEventListener('click', function () { window.open(AF.waUrl(state.settings.whatsappNumber, buildBagWaText('')), '_blank'); });

  el('btnSubmitOrder').addEventListener('click', function () {
    var name = el('ordName').value.trim();
    var phone = el('ordPhone').value.trim();
    if (name.length < 2) return AF.toast('Please enter your name.');
    if (phone.replace(/\D/g, '').length < 9) return AF.toast('Please enter a valid WhatsApp phone number.');
    var btn = el('btnSubmitOrder');
    btn.disabled = true; btn.textContent = 'Submitting...';
    AF.setSync(true);

    var txId = 'web_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    var payload = {
      customerName: name,
      customerPhone: phone,
      address: el('ordAddr').value.trim(),
      paymentPreference: el('ordPayPref').value,
      note: el('ordNote').value.trim(),
      hp: el('ordHp').value,
      formElapsedMs: Date.now() - (state.bagOpenedAt || 0),
      clientTxId: txId,
      lines: state.bag.map(function (b) { return { productId: b.productId, size: b.size, qty: b.qty }; })
    };

    AF.rpc('apiSubmitPublicOrder', [payload]).then(function (res) {
      var waMsg = buildBagWaText(res.orderNo) + '\nName: ' + name + '\nPhone: ' + phone + '\nTotal: ' + AF.lkr(res.totalAmount);
      state.lastOrderWaUrl = AF.waUrl(state.settings.whatsappNumber, waMsg);
      state.bag = [];
      AF.lsSet(BAG_KEY, []);
      updateCounters();
      el('bagItems').innerHTML = '';
      el('bagTotals').innerHTML = '';
      el('orderFormWrap').classList.add('hidden');
      el('orderSuccessText').innerHTML = 'Your request <strong>' + AF.esc(res.orderNo) + '</strong> (' + AF.lkr(res.totalAmount) + ') has been received. Tap below to confirm availability &amp; delivery on WhatsApp.';
      el('orderSuccessBox').classList.remove('hidden');
    }).catch(function (err) {
      AF.toast(err.message || 'Could not submit order request.', 4500);
    }).finally(function () {
      AF.setSync(false);
      btn.disabled = false; btn.textContent = 'Submit Order Request';
    });
  });

  el('btnOrderSuccessWa').addEventListener('click', function () {
    if (state.lastOrderWaUrl) window.open(state.lastOrderWaUrl, '_blank');
  });

  // Boot: Instant Stale-While-Revalidate cache + live refresh
  var cached = AF.lsGet(CACHE_KEY, null);
  if (cached && cached.products && cached.products.length) {
    hydrateCatalog(cached, true);
  } else {
    renderSkeletons();
  }
  AF.setSync(true);
  AF.rpc('apiGetPublicCatalog', []).then(function (fresh) {
    AF.lsSet(CACHE_KEY, fresh);
    hydrateCatalog(fresh, false);
  }).catch(function (err) {
    el('cacheStatus').textContent = 'Offline / Retry';
    if (!cached) el('prodGrid').innerHTML = '<div class="card" style="grid-column:1/-1;text-align:center;padding:24px;color:var(--muted);">Could not load catalog: ' + AF.esc(err.message) + '</div>';
  }).finally(function () { AF.setSync(false); });
})();
