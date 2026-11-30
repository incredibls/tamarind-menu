/* The Tamarind Tree — web menu v2: languages, sections nav, filters, order, photo viewer. */
(function () {
  'use strict';

  var TT = window.TT, I18N = window.TT_I18N, esc = TT.esc;
  var LS_LANG = 'tt_lang', LS_ORDER = 'tt_order';
  var FILTERS = [
    { tag: 'veg', icon: '🥬', key: 'f_veg' },
    { tag: 'vegan', icon: '🌱', key: 'f_vegan' },
    { tag: 'spicy', icon: '🌶', key: 'f_spicy' },
    { tag: 'seafood', icon: '🦐', key: 'f_seafood' },
    { tag: 'hit', icon: '⭐', key: 'f_hit' }
  ];

  var M = null, byId = {}, lang = 'en', filters = [], order = [];
  // online orders (null when config has no Supabase): act = the phone's sent order with its last known server state
  var online = null, act = null, sending = false, sendErr = '', connLost = false, pollT = null;
  var POLL_MS = 5000, MAX_SEND = 30;
  // Guest favourites: 3 dishes + 1 drink. From 30-day sales when there is enough data, otherwise manual `hit` tags
  // (dishes) and a `hit` drink or DEFAULT_DRINK. The ⭐ badge follows the tiles shown.
  var DRINK_SECS = ['coffee', 'juices', 'bar', 'tea'], EXTRA_SEC = 'extras', DEFAULT_DRINK = 'coconut-coffee';
  var FAV_DISHES = 3, MIN_SALES_ORDERS = 20;
  var sales = null, favs = [], favSet = {};
  var $ = function (id) { return document.getElementById(id); };

  // ---------- storage (private mode / blocked storage must not break the menu)
  function sget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  function L(key) { return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key; }

  function detectLang() {
    var saved = sget(LS_LANG);
    if (saved && I18N[saved]) return saved;
    var list = navigator.languages || [navigator.language || 'en'];
    for (var i = 0; i < list.length; i++) {
      var p = String(list[i]).toLowerCase().slice(0, 2);
      if (I18N[p]) return p;
    }
    return 'en';
  }

  // ---------- prices
  function variantOf(item, v) {
    if (!v) return null;
    for (var i = 0; i < item.variants.length; i++) if (item.variants[i].key === v) return item.variants[i];
    return null;
  }
  function priceOf(item, v) {
    if (!item.variants.length) return v ? null : item.price;
    var vv = variantOf(item, v);
    return vv ? vv.price : null;
  }
  function canOrder(item, v) { return item.available && priceOf(item, v) != null; }

  // ---------- order (kept in this browser until it is sent to the waiter)
  function loadOrder() {
    var raw;
    try { raw = JSON.parse(sget(LS_ORDER) || '[]'); } catch (e) { raw = []; }
    order = (Array.isArray(raw) ? raw : []).filter(function (o) {
      var it = o && byId[o.id];
      return it && o.q > 0 && canOrder(it, o.v || '');
    }).map(function (o) { return { id: o.id, v: o.v || '', q: Math.min(99, Math.floor(o.q)) }; });
  }
  function saveOrder() { sset(LS_ORDER, JSON.stringify(order)); }
  function findLine(id, v) {
    for (var i = 0; i < order.length; i++) if (order[i].id === id && order[i].v === v) return order[i];
    return null;
  }
  function qtyOf(id, v) { var l = findLine(id, v); return l ? l.q : 0; }
  function changeQty(id, v, delta) {
    var it = byId[id];
    if (!it || !canOrder(it, v)) return;
    var l = findLine(id, v);
    if (!l && delta > 0) { l = { id: id, v: v, q: 0 }; order.push(l); }
    if (!l) return;
    l.q = Math.max(0, Math.min(99, l.q + delta));
    if (!l.q) order.splice(order.indexOf(l), 1);
    saveOrder();
    updateOrderUI();
  }
  function totals() {
    var n = 0, sum = 0;
    order.forEach(function (o) { n += o.q; sum += priceOf(byId[o.id], o.v) * o.q; });
    return { n: n, sum: sum };
  }

  // ---------- guest favourites
  function isDrink(it) { return DRINK_SECS.indexOf(it.section) >= 0; }
  function isDish(it) { return !isDrink(it) && it.section !== EXTRA_SEC; }
  function hasTag(it, t) { return it.tags.indexOf(t) >= 0; }
  function computeFavs() {
    var dishes = M.items.filter(function (it) { return hasTag(it, 'hit') && isDish(it); }).slice(0, FAV_DISHES);
    var drink = M.items.filter(function (it) { return hasTag(it, 'hit') && isDrink(it); })[0] || byId[DEFAULT_DRINK] || null;
    if (sales && sales.orders >= MIN_SALES_ORDERS) {
      var sold = (sales.items || []).map(function (s) { return byId[s.id]; }).filter(function (it) { return it && it.available; });
      var sd = sold.filter(isDish).slice(0, FAV_DISHES), sk = sold.filter(isDrink)[0];
      if (sd.length >= FAV_DISHES) dishes = sd;
      if (sk) drink = sk;
    }
    favs = drink ? dishes.concat([drink]) : dishes;
    favSet = {};
    favs.forEach(function (it) { favSet[it.id] = true; });
  }
  function isHit(it) { return !!favSet[it.id]; }
  function loadSales() {
    if (!online) return;
    online.popular().then(function (res) {
      if (!res || !Array.isArray(res.items)) return;
      var before = favs.map(function (it) { return it.id; }).join();
      sales = res;
      computeFavs();
      if (favs.map(function (it) { return it.id; }).join() !== before) refreshFavs(before.split(','));
    }, function (e) {
      console.warn('popular dishes:', e.message);
    });
  }
  // swap the favourites block and the cards whose ⭐ changed, without re-rendering the whole menu
  function refreshFavs(oldIds) {
    if (filters.length) { renderMenu(); updateOrderUI(); return; }
    var box = $('favs');
    if (box) box.outerHTML = favsHtml();
    oldIds.concat(favs.map(function (it) { return it.id; })).forEach(function (id) {
      var el = $('d-' + id);
      if (el && byId[id]) el.outerHTML = dishHtml(byId[id]);
    });
    updateOrderUI();
  }

  // ---------- rendering
  function marksHtml(it) {
    var h = '';
    if (isHit(it)) h += '<span class="mark mark-hit">⭐ ' + esc(L('f_hit')) + '</span>';
    if (it.tags.indexOf('new') >= 0) h += '<span class="mark mark-new">' + esc(L('isNew')) + '</span>';
    var star = it.variants.length > 1 ? '*' : '';
    if (it.tags.indexOf('vegan') >= 0) h += '<span class="mark">🌱 ' + esc(L('f_vegan')) + star + '</span>';
    else if (it.tags.indexOf('veg') >= 0) h += '<span class="mark">🥬 ' + esc(L('f_veg')) + star + '</span>';
    if (it.tags.indexOf('spicy') >= 0) h += '<span class="mark">🌶 ' + esc(L('f_spicy')) + star + '</span>';
    if (it.tags.indexOf('seafood') >= 0) h += '<span class="mark">🦐 ' + esc(L('f_seafood')) + star + '</span>';
    return h ? '<div class="marks">' + h + '</div>' : '';
  }

  function addBtn(it, v, label) {
    if (!canOrder(it, v)) return '';
    var q = qtyOf(it.id, v), h = q ? '' : ' hidden';
    var a = ' data-id="' + esc(it.id) + '" data-v="' + esc(v) + '"';
    return '<span class="qctl"' + a + '>' +
      '<button class="add dec" type="button" data-act="dec"' + a + ' aria-label="' + esc('−1: ' + label) + '"' + h + '>−</button>' +
      '<output class="qn"' + h + '>' + q + '</output>' +
      '<button class="add" type="button" data-act="add"' + a + ' aria-label="' + esc(L('add') + ': ' + label) + '">+</button></span>';
  }

  function dishHtml(it) {
    var name = TT.t(it.name, lang), desc = TT.t(it.desc, lang);
    var out = !it.available;
    var h = '<article class="dish' + (out ? ' is-out' : '') + '" id="d-' + esc(it.id) + '"><div class="top">';
    if (it.photo) {
      h += '<button class="ph" type="button" data-act="photo" data-id="' + esc(it.id) + '" aria-label="' + esc(L('photoOf') + ': ' + name) +
        '"><img src="' + esc(it.photo) + '" alt="" loading="lazy" width="88" height="88"></button>';
    } else {
      h += '<div class="ph ph-empty" aria-hidden="true">🌿</div>';
    }
    h += '<div class="body"><h3 class="nm">' + esc(name) + '</h3>';
    if (desc) h += '<p class="ds">' + esc(desc) + '</p>';
    h += marksHtml(it);
    if (out) h += '<span class="flag">' + esc(it.tags.indexOf('new') >= 0 ? L('comingSoon') : L('outOfStock')) + '</span>';
    h += '</div></div><ul class="buy">';
    function priceCell(p) { return '<span class="pr">' + esc(TT.fmtK(p)) + '</span>'; }
    if (it.variants.length) {
      it.variants.forEach(function (v) {
        var vl = TT.t(v.label, lang);
        h += '<li><span class="vl">' + esc(vl) + (v.featured && isHit(it) ? ' ⭐' : '') + '</span>' + priceCell(v.price) +
          addBtn(it, v.key, name + ' — ' + vl) + '</li>';
      });
    } else {
      h += '<li class="single">' + priceCell(it.price) + addBtn(it, '', name) + '</li>';
    }
    h += '</ul></article>';
    return h;
  }

  function matches(it) {
    return filters.every(function (f) {
      if (f === 'veg') return it.tags.indexOf('veg') >= 0 || it.tags.indexOf('vegan') >= 0;
      if (f === 'hit') return isHit(it);
      return it.tags.indexOf(f) >= 0;
    });
  }

  function renderHeader() {
    document.documentElement.lang = lang;
    $('langs').innerHTML = TT.LANGS.map(function (l) {
      return '<button type="button" data-act="lang" data-lang="' + l + '" aria-pressed="' + (l === lang) + '" title="' +
        esc(I18N[l].langName) + '" lang="' + l + '">' + l.toUpperCase() + '</button>';
    }).join('');
    $('info-link').innerHTML = 'ⓘ<span class="lbl"> ' + esc(L('info')) + '</span>';
    $('info-link').setAttribute('aria-label', L('info'));
    $('ob-title').textContent = L('myOrder');
    $('order-title').textContent = L('myOrder');
    $('order-close').setAttribute('aria-label', L('close'));
    $('lb-close').setAttribute('aria-label', L('close'));
  }

  function renderMenu() {
    var visible = M.items.filter(matches);
    var h = '<section class="intro">' +
      '<div class="filters" role="group" aria-label="' + esc(L('filters')) + '">' +
      FILTERS.map(function (f) {
        return '<button class="chip" type="button" data-act="filter" data-tag="' + f.tag + '" aria-pressed="' + (filters.indexOf(f.tag) >= 0) + '">' +
          f.icon + ' ' + esc(L(f.key)) + '</button>';
      }).join('') +
      (filters.length ? '<button class="chip reset" type="button" data-act="reset">' + esc(L('reset')) + '</button>' : '') +
      '</div></section>';

    if (!filters.length) h += favsHtml();

    var navH = '';
    M.sections.forEach(function (s) {
      var list = visible.filter(function (it) { return it.section === s.id; });
      if (!list.length) return;
      var title = TT.t(s.title, lang);
      navH += '<button class="chip" type="button" data-act="sec" data-sec="' + esc(s.id) + '">' + esc(title) + '</button>';
      h += '<section class="sec" id="s-' + esc(s.id) + '" data-sec="' + esc(s.id) + '"><h2 class="sec-title">' + esc(title) +
        '</h2>' + (TT.t(s.note, lang) ? '<p class="sec-note">' + esc(TT.t(s.note, lang)) + '</p>' : '') +
        '<div class="grid">' + list.map(dishHtml).join('') + '</div></section>';
    });
    if (!visible.length) h += '<p class="empty-msg">' + esc(L('nothing')) + '</p>';
    h += infoHtml();
    h += '<section class="thanks"><div class="emblem" aria-hidden="true"><img src="img/brand/emblem.svg" alt="">' +
      '<div class="emblem-name"><span class="e-the">The</span> <span>Tamarind</span> <span class="e-tree">Tree</span></div></div>' +
      '<p class="thanks-msg">' + esc(L('thanks')) + '</p><p class="thanks-sub">' + esc(L('seeYou')) + '</p>' +
      ((M.config.reviewUrl || M.config.mapsUrl) ? '<a class="btn btn-dark thanks-btn" href="' + esc(M.config.reviewUrl || M.config.mapsUrl) +
        '" target="_blank" rel="noopener">⭐ Google Maps</a><p class="thanks-note">' + esc(L('reviewAsk')) + '</p>' : '') + '</section>';

    $('main').innerHTML = h;
    $('secnav').innerHTML = navH;
    measureHead();
    onScroll();
  }

  function favsHtml() {
    if (!favs.length) return '';
    return '<section class="favs" id="favs"><h2 class="sec-title">⭐ ' + esc(L('favourites')) + '</h2><div class="fav-list">' +
      favs.map(function (it) {
        return '<button class="fav" type="button" data-act="goto" data-id="' + esc(it.id) + '">' +
          (it.photo ? '<img src="' + esc(it.photo) + '" alt="" loading="lazy">' : '<div class="ph-empty">🌿</div>') +
          '<span>' + esc(TT.t(it.name, lang)) + '</span><b>' + favPriceHtml(it) + '</b></button>';
      }).join('') + '</div></section>';
  }

  function infoHtml() {
    var c = M.config, rows = '', links = '';
    function row(label, valueHtml) { rows += '<div><dt>' + esc(label) + '</dt><dd>' + valueHtml + '</dd></div>'; }
    if (c.address) row(L('address'), esc(c.address));
    if (c.hours) row(L('hours'), esc(c.hours));
    if (c.breakfastHours) row(L('breakfastHours'), esc(c.breakfastHours));
    if (c.wifiName) row(L('wifi'), esc(c.wifiName));
    if (c.wifiPassword) row(L('password'), '<span id="wifi-pass">' + esc(c.wifiPassword) + '</span>' +
      '<button class="btn btn-sm" type="button" data-act="copy">' + esc(L('copyPass')) + '</button>');
    var wq = TT.wifiQr(c);
    if (wq) rows += '<div class="wifi-qr"><button type="button" data-act="wifiqr" aria-label="' + esc(L('wifiScan')) + '"><img src="' + wq +
      '" alt="Wi-Fi QR"></button><span>' + esc(L('wifiScan')) + '</span></div>';
    if (c.phone) row(L('phone'), '<a href="tel:' + esc(c.phone.replace(/[^\d+]/g, '')) + '">' + esc(c.phone) + '</a>');
    if (c.zalo) links += '<a class="btn" href="https://zalo.me/' + esc(c.zalo.replace(/[^\d]/g, '')) + '" target="_blank" rel="noopener">Zalo</a>';
    if (c.whatsapp) links += '<a class="btn" href="https://wa.me/' + esc(c.whatsapp.replace(/[^\d]/g, '')) + '" target="_blank" rel="noopener">WhatsApp</a>';
    if (c.mapsUrl) links += '<a class="btn" href="' + esc(c.mapsUrl) + '" target="_blank" rel="noopener">📍 ' + esc(L('maps')) + '</a>';
    if (c.reviewUrl) links += '<a class="btn btn-dark" href="' + esc(c.reviewUrl) + '" target="_blank" rel="noopener">⭐ ' + esc(L('review')) + '</a>';
    var qr = payHtml();
    var howTo = '<details class="howto"><summary class="btn btn-dark">📖 ' + esc(L('howTo')) + '</summary><ol>' +
      [1, 2, 3, 4, 5].map(function (n) {
        return '<li>' + esc(L('howTo' + n).replace('%1', L('myOrder')).replace('%2', L('sendToWaiter')).replace('%3', L('sendMore')).replace('%4', L('saveQr'))) + '</li>';
      }).join('') + '</ol></details>';
    return '<section class="info sec" id="info" aria-labelledby="info-title"><h2 class="sec-title" id="info-title">' + esc(c.name || L('restaurant')) +
      '</h2><div class="info-card">' + howTo + (rows ? '<dl>' + rows + '</dl>' : '') + (links ? '<div class="links">' + links + '</div>' : '') + qr + '</div></section>';
  }

  function favPriceHtml(it) {
    var f = TT.favPrice(it);
    return (f.label ? esc(TT.t(f.label, lang)) + ' · ' : '') + esc(TT.fmtK(f.price)) + (f.plus ? '+' : '');
  }

  var payCache = null;
  function pays() {
    if (!payCache) payCache = TT.payQrs(M.config);
    return payCache;
  }
  function payHtml() {
    var list = pays();
    if (!list.length) return '';
    return '<div class="pay"><h3>' + esc(L('payQr')) + '</h3><div class="pay-list">' + list.map(function (p, i) {
      return '<div class="pay-card"><b>' + esc(p.bank) + '</b><small>' + esc(p.sub) + '</small>' +
        '<button class="qr-btn" type="button" data-act="payqr" data-i="' + i + '" aria-label="' + esc(p.bank + ': ' + L('scanBank')) +
        '"><img src="' + p.img + '" alt="' + esc(p.bank + ' QR') + '"></button>' +
        '<span class="pay-cap">' + esc(L('scanBank')) + '</span>' +
        '<a class="btn btn-sm" href="' + p.file + '" download="' + esc(p.fileName) + '">⬇ ' + esc(L('saveQr')) + '</a></div>';
    }).join('') + '</div></div>';
  }

  function updateOrderUI() {
    var tt = totals();
    var bar = $('orderbar'), d = !tt.n && act && act.data;
    bar.hidden = tt.n === 0 && !d;
    $('ob-count').textContent = d ? '№ ' + d.code : tt.n;
    $('ob-title').textContent = d ? statusText(d) : L('myOrder');
    $('ob-sum').textContent = TT.fmtK(d ? sentTotal(d) : tt.sum);
    var ctls = document.querySelectorAll('.qctl');
    for (var i = 0; i < ctls.length; i++) {
      var q = qtyOf(ctls[i].getAttribute('data-id'), ctls[i].getAttribute('data-v'));
      var n = ctls[i].querySelector('.qn');
      n.textContent = q;
      n.hidden = !q;
      ctls[i].querySelector('.dec').hidden = !q;
    }
    if (!$('order-ov').hidden) renderSheet();
  }

  // ---------- sent order (online)
  function isOpen(d) { return !!d && (d.status === 'new' || d.status === 'accepted'); }
  function sentTotal(d) { return (+d.total || 0) + (+d.pending_total || 0); }
  function statusText(d) {
    return L('st_' + d.status) + (d.status === 'accepted' && d.table_no ? ' · ' + L('table') + ' ' + d.table_no : '');
  }
  function lineName(id, v) {
    var it = byId[id], vv = it && variantOf(it, v);
    return esc(it ? TT.t(it.name, lang) : id) + (v ? '<span class="ov">' + esc(vv ? TT.t(vv.label, lang) : v) + '</span>' : '');
  }
  function sentHtml() {
    var d = act.data;
    var h = '<div class="ost st-' + esc(d.status) + '" id="order-status">' +
      (isOpen(d) ? '' : '<button class="ost-x" type="button" data-act="forget-order" aria-label="' + esc(L('close')) + '">×</button>') + '<div class="ost-no"><small>' + esc(L('orderNo')) + '</small><b>№ ' +
      esc(d.code) + '</b></div>' + (isOpen(d) ? '<p class="ost-show">' + esc(L('showNumber')) + '</p>' : '') +
      '<p class="ost-st">' + esc(statusText(d)) + '</p>';
    if (d.items && d.items.length) {
      h += '<ul class="ol ol-sent">' + d.items.map(function (i) {
        return '<li' + (i.state === 'pending' ? ' class="pend"' : '') + '><div class="on">' + lineName(i.id, i.v) + '</div><div class="lt">' +
          esc(TT.fmtK(i.price * i.q)) + '</div><div class="ou">' + i.q + ' × ' + esc(TT.fmtK(+i.price)) +
          (i.state === 'pending' ? ' · <span class="aw">⏳ ' + esc(L('awaiting')) + '</span>' : '') + '</div></li>';
      }).join('') + '</ul><div class="tot"><span>' + esc(L('total')) + '</span><span id="sent-total">' + esc(TT.fmtVnd(sentTotal(d))) + '</span></div>';
    }
    if (connLost) h += '<p class="ost-warn">' + esc(L('connLost')) + '</p>';
    return h + '</div>';
  }
  function sendErrText(e) {
    var map = { rate_limited: 'errRate', too_many: 'errTooMany', unavailable: 'errUnavail', busy: 'errBusy' };
    return L(map[e && e.code] || 'errSend');
  }
  function sendOrder() {
    if (sending || !online || !order.length) return;
    if (totals().n > MAX_SEND) { sendErr = L('errTooMany'); renderSheet(); return; }
    sending = true; sendErr = '';
    renderSheet();
    online.send(order.map(function (o) { return { id: o.id, v: o.v, q: o.q }; })).then(function (a) {
      act = a; sending = false; connLost = false;
      order = []; saveOrder();
      updateOrderUI();
      $('order-body').scrollTop = 0;
      startPoll();
    }, function (e) {
      console.warn('send order:', e.message);
      sending = false; sendErr = sendErrText(e);
      updateOrderUI();
    });
  }
  function pollOnce() {
    if (!online || !act) return;
    online.poll().then(function (a) {
      act = a; connLost = false;
      if (!a || !isOpen(a.data)) stopPoll();
      updateOrderUI();
    }, function (e) {
      console.warn('order status:', e.message);
      if (!connLost) { connLost = true; updateOrderUI(); }
    });
  }
  function startPoll() {
    stopPoll();
    if (online && act && isOpen(act.data) && !$('order-ov').hidden) {
      pollT = setInterval(function () { if (!document.hidden) pollOnce(); }, POLL_MS);
    }
  }
  function stopPoll() { clearInterval(pollT); pollT = null; }

  function renderSheet() {
    var tt = totals();
    var body = act && act.data ? sentHtml() : '';
    if (!order.length) {
      if (!body) body = '<p class="empty-msg">' + esc(L('empty')) + '</p>';
    } else {
      if (body) body += '<h3 class="sub-h">' + esc(L('notSent')) + '</h3>';
      body += '<ul class="ol">' + order.map(function (o) {
        var it = byId[o.id], p = priceOf(it, o.v), vv = variantOf(it, o.v);
        var lbl = esc(TT.t(it.name, lang)) + (vv ? '<span class="ov">' + esc(TT.t(vv.label, lang)) + '</span>' : '');
        var a = ' data-id="' + esc(o.id) + '" data-v="' + esc(o.v) + '"';
        return '<li><div class="on">' + lbl + '</div><div class="lt">' + esc(TT.fmtK(p * o.q)) + '</div>' +
          '<div class="step"><button type="button" data-act="dec"' + a + ' aria-label="−1">−</button><output>' + o.q +
          '</output><button type="button" data-act="inc"' + a + ' aria-label="+1">+</button></div>' +
          '<div class="ou">' + o.q + ' × ' + esc(TT.fmtK(p)) + '</div></li>';
      }).join('') + '</ul>';
    }
    if (order.length || !act) {
      body += '<div class="sum-block"><div class="tot"><span>' + esc(L('total')) + '</span><span id="order-total">' + esc(TT.fmtVnd(tt.sum)) + '</span></div></div>';
    }
    $('order-body').innerHTML = body;

    var more = act && isOpen(act.data);
    $('order-foot').innerHTML =
      (sendErr ? '<p class="send-err" role="alert">' + esc(sendErr) + '</p>' :
        (!more ? '<p class="hint">' + esc(L(online ? 'orderHintOnline' : 'orderHint')) + '</p>' : '')) +
      (online && order.length ? '<button class="btn btn-send" type="button" data-act="send"' + (sending ? ' disabled' : '') + '>' +
        esc(sending ? L('sending') : L(more ? 'sendMore' : 'sendToWaiter')) + '</button>' : '') +
      '<div class="foot-btns">' + (order.length ? '<button class="btn" type="button" data-act="clear">' + esc(L('clear')) + '</button>' : '') +
      '<button class="btn btn-dark" type="button" data-act="close-order">' + esc(L('close')) + '</button></div>';
  }

  // ---------- overlays
  var lastFocus = null;
  function openOverlay(el, focusEl) {
    lastFocus = document.activeElement;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    if (focusEl) focusEl.focus();
  }
  function closeOverlay(el) {
    if (el.hidden) return;
    el.hidden = true;
    if (el === $('order-ov')) stopPoll();
    if ($('order-ov').hidden && $('lightbox').hidden) document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function openOrder() {
    sendErr = '';
    renderSheet();
    openOverlay($('order-ov'), $('order-close'));
    if (act && isOpen(act.data)) { pollOnce(); startPoll(); }
  }
  function openPhoto(id) {
    var it = byId[id];
    if (!it || !it.photo) return;
    showLightbox(it.photo, TT.t(it.name, lang));
  }
  function showLightbox(src, caption, isQr) {
    $('lightbox').classList.toggle('is-qr', !!isQr);
    $('lb-img').src = src;
    $('lb-img').alt = caption;
    $('lb-cap').textContent = caption;
    openOverlay($('lightbox'), $('lb-close'));
  }

  // ---------- section nav
  var headH = 112;
  function measureHead() {
    headH = $('head').offsetHeight;
    document.documentElement.style.setProperty('--head-h', headH + 'px');
  }
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var secs = document.querySelectorAll('section.sec[data-sec]'), active = null;
      for (var i = 0; i < secs.length; i++) {
        if (secs[i].getBoundingClientRect().top - headH <= 24) active = secs[i].getAttribute('data-sec');
      }
      var nav = $('secnav'), chips = nav.querySelectorAll('.chip');
      for (var k = 0; k < chips.length; k++) {
        var on = chips[k].getAttribute('data-sec') === active;
        if (on && !chips[k].classList.contains('active')) {
          nav.scrollTo({ left: chips[k].offsetLeft - nav.clientWidth / 2 + chips[k].offsetWidth / 2, behavior: 'smooth' });
        }
        chips[k].classList.toggle('active', on);
        if (on) chips[k].setAttribute('aria-current', 'true'); else chips[k].removeAttribute('aria-current');
      }
    });
  }

  // ---------- hero snap: a short scroll down from the first screen glides to the menu start,
  // a scroll up that stops inside the hero glides back to the top. Below the hero scrolling is untouched.
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var snapFrom = 0, snapping = false, touching = false, settleT = null;
  function settle() {
    clearTimeout(settleT);
    if (touching || !$('order-ov').hidden || !$('lightbox').hidden) return;
    var y = window.pageYOffset, top = $('head').offsetTop;
    if (snapping) { snapping = false; snapFrom = y; return; }
    if (y > 0 && y < top - 1) {
      snapping = true;
      window.scrollTo({ top: y > snapFrom ? top : 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      return;
    }
    snapFrom = y;
  }
  function settleSoon() { clearTimeout(settleT); settleT = setTimeout(settle, 150); }

  function copyFallback(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        if (!copyFallback(text)) throw new Error('copy failed');
      });
    }
    return copyFallback(text) ? Promise.resolve() : Promise.reject(new Error('copy failed'));
  }
  function flashLabel(btn, text) {
    var orig = L('copyPass');
    btn.textContent = text;
    setTimeout(function () { btn.textContent = orig; }, 2000);
  }

  // ---------- events
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) {
      if (e.target === $('order-ov')) closeOverlay($('order-ov'));
      if (e.target === $('lightbox') || e.target.closest('#lightbox figure')) closeOverlay($('lightbox'));
      return;
    }
    var cmd = b.getAttribute('data-act'), id = b.getAttribute('data-id'), v = b.getAttribute('data-v') || '';
    switch (cmd) {
      case 'lang':
        lang = b.getAttribute('data-lang');
        sset(LS_LANG, lang);
        renderHeader(); renderMenu(); updateOrderUI();
        break;
      case 'filter':
        var tag = b.getAttribute('data-tag'), i = filters.indexOf(tag);
        if (i >= 0) filters.splice(i, 1); else filters.push(tag);
        renderMenu(); updateOrderUI();
        break;
      case 'reset': filters = []; renderMenu(); updateOrderUI(); break;
      case 'sec':
        var s = $('s-' + b.getAttribute('data-sec'));
        if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      case 'goto':
        var d = $('d-' + id);
        if (d) { d.scrollIntoView({ behavior: 'smooth', block: 'start' }); d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash'); }
        break;
      case 'add': case 'inc': changeQty(id, v, 1); break;
      case 'dec': changeQty(id, v, -1); break;
      case 'photo': openPhoto(id); break;
      case 'wifiqr': showLightbox(TT.wifiQr(M.config), M.config.wifiName + ' — ' + L('wifiScan'), true); break;
      case 'payqr':
        var pq = pays()[+b.getAttribute('data-i')];
        if (pq) showLightbox(pq.img, pq.bank + ' — ' + L('scanBank'), true);
        break;
      case 'clear':
        if (window.confirm(L('confirmClear'))) { order = []; saveOrder(); updateOrderUI(); }
        break;
      case 'close-order': closeOverlay($('order-ov')); break;
      case 'send': sendOrder(); break;
      case 'forget-order':
        if (online) online.forget();
        act = null; connLost = false;
        updateOrderUI();
        break;
      case 'copy':
        copyText(M.config.wifiPassword || '').then(function () { flashLabel(b, L('copied')); }, function () { flashLabel(b, L('copyFail')); });
        break;
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeOverlay($('lightbox')); closeOverlay($('order-ov')); }
  });
  $('orderbar').addEventListener('click', openOrder);
  $('order-close').addEventListener('click', function () { closeOverlay($('order-ov')); });
  $('lb-close').addEventListener('click', function () { closeOverlay($('lightbox')); });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('scroll', settleSoon, { passive: true });
  if ('onscrollend' in window) window.addEventListener('scrollend', settle);
  window.addEventListener('touchstart', function () { touching = true; }, { passive: true });
  ['touchend', 'touchcancel'].forEach(function (t) {
    window.addEventListener(t, function () { touching = false; settleSoon(); }, { passive: true });
  });
  window.addEventListener('resize', function () { measureHead(); onScroll(); });

  // ---------- start
  lang = detectLang();
  TT.loadAll().then(function (m) {
    M = m;
    M.items.forEach(function (it) { byId[it.id] = it; });
    loadOrder();
    online = window.TT_ONLINE ? window.TT_ONLINE.create(M.config) : null;
    act = online && online.active();
    // a finished order seen more than 12 h ago is not shown again
    if (act && (!act.data || (!isOpen(act.data) && Date.now() - (act.seen || 0) > 12 * 3600e3))) { online.forget(); act = null; }
    computeFavs();
    renderHeader();
    renderMenu();
    updateOrderUI();
    if (act && isOpen(act.data)) pollOnce();
    loadSales();
  }).catch(function (e) {
    console.error(e);
    $('main').innerHTML = '<p class="error">Menu could not be loaded. Please refresh the page.</p>';
  });
})();
