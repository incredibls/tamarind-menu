/* Print version: all languages at once, A4, rendered from the same data as the web menu. */
(function () {
  'use strict';

  var TT = window.TT, I18N = window.TT_I18N, esc = TT.esc;
  var OTHER = ['ru', 'ko', 'zh', 'vi'];
  var MARKS = [['hit', '⭐', 'f_hit'], ['veg', '🥬', 'f_veg'], ['vegan', '🌱', 'f_vegan'], ['spicy', '🌶', 'f_spicy'], ['seafood', '🦐', 'f_seafood']];
  var M = null;

  function allLangs(key) {
    return TT.LANGS.map(function (l) { return I18N[l][key]; });
  }
  function others(map) {
    return OTHER.map(function (l) { return map[l]; }).filter(function (s, i, a) { return s && s !== map.en && a.indexOf(s) === i; });
  }
  function marks(it) {
    var h = '';
    MARKS.forEach(function (m) {
      if (m[0] === 'veg' && it.tags.indexOf('vegan') >= 0) return;
      if (it.tags.indexOf(m[0]) >= 0) h += m[1];
    });
    if (h && it.variants.length > 1 && /🥬|🌱|🌶|🦐/.test(h)) h += '*';
    return h ? ' <span class="mk">' + h + '</span>' : '';
  }

  function favPrice(it) {
    var f = TT.favPrice(it);
    return (f.label ? esc(f.label.en) + ' · ' : '') + esc(TT.fmtK(f.price)) + (f.plus ? '+' : '');
  }

  function dish(it) {
    var h = '<article class="d">';
    if (it.photo) h += '<img class="ph" src="' + esc(it.photo) + '" alt="">';
    h += '<div class="db"><div class="dn"><span class="en">' + esc(it.name.en) + marks(it) + '</span>';
    if (!it.variants.length) h += '<span class="pr">' + esc(TT.fmtK(it.price)) + '</span>';
    h += '</div><div class="tr">' + others(it.name).map(esc).join(' · ') + '</div>';
    var ds = [it.desc.en].concat(others(it.desc)).filter(Boolean);
    if (ds.length) h += '<div class="ds">' + ds.map(esc).join(' · ') + '</div>';
    if (it.variants.length) {
      h += '<ul class="vs">' + it.variants.map(function (v) {
        return '<li><span>' + esc([v.label.en].concat(others(v.label)).join(' · ')) + '</span><span class="pr">' + esc(TT.fmtK(v.price)) + '</span></li>';
      }).join('') + '</ul>';
    }
    return h + '</div></article>';
  }

  function render() {
    var c = M.config;
    var items = M.items.filter(function (it) { return it.available; });
    var hidden = M.items.filter(function (it) { return !it.available; });
    var h = '<header class="top"><div class="brand-row"><img class="branch" src="img/brand/branch-left.svg" alt="">' +
      '<div class="brand-name"><h1>' + esc(c.name || 'The Tamarind Tree') + '</h1><p class="sub">Restaurant &amp; Coffee</p></div>' +
      '<div class="emblem" aria-hidden="true"><img src="img/brand/emblem.svg" alt=""><span class="emblem-name"><span class="e-the">The</span> <span>Tamarind</span> <span class="e-tree">Tree</span></span></div></div>' +
      '<p class="addr">' + esc([c.address, c.hours].filter(Boolean).join(' · ')) + '</p>' +
      '<p class="lang-line">' + allLangs('menu').map(esc).join(' · ') + '</p></header>';

    h += '<div class="notes"><p class="legend">' + MARKS.map(function (m) { return '<span>' + m[1] + ' ' + allLangs(m[2]).map(esc).join(' / ') + '</span>'; }).join('') + '</p></div>';

    var scan = '';
    if (c.wifiName) {
      var wq = TT.wifiQr(c);
      scan += '<div class="wifi">' + (wq ? '<img src="' + wq + '" alt="Wi-Fi QR">' : '') + '<div><b>Wi-Fi: ' + esc(c.wifiName) + '</b>' +
        (c.wifiPassword ? '<b>' + allLangs('password').filter(function (s, i, a) { return a.indexOf(s) === i; }).map(esc).join(' / ') + ': ' + esc(c.wifiPassword) + '</b>' : '') +
        (wq ? '<span>' + allLangs('wifiScan').map(esc).join('<br>') + '</span>' : '') + '</div></div>';
    }
    var pq = TT.payQrs(c);
    if (pq.length) {
      scan += '<div class="pay"><b>' + allLangs('payQr').map(esc).join(' · ') + '</b><div class="pl">' + pq.map(function (q) {
        return '<div class="pq"><img src="' + q.img + '" alt="' + esc(q.bank) + ' QR"><b>' + esc(q.bank) + '</b><small>' + esc(q.sub) + '</small></div>';
      }).join('') + '</div><span>' + allLangs('scanBank').map(esc).join(' · ') + '</span></div>';
    }

    var hits = items.filter(function (it) { return it.tags.indexOf('hit') >= 0; });
    if (hits.length) {
      h += '<section class="favs"><h2>⭐ ' + esc(I18N.en.favourites) + '<small>' + others({ en: '', ru: I18N.ru.favourites, ko: I18N.ko.favourites, zh: I18N.zh.favourites, vi: I18N.vi.favourites }).map(esc).join(' · ') + '</small></h2><div class="fl">' +
        hits.map(function (it) {
          return '<div class="f">' + (it.photo ? '<img class="ph" src="' + esc(it.photo) + '" alt="">' : '') + '<b>' + esc(it.name.en) + '</b><span>' +
            others(it.name).map(esc).join(' · ') + '</span><span class="pr">' + favPrice(it) + '</span></div>';
        }).join('') + '</div></section>';
    }

    M.sections.forEach(function (s) {
      var list = items.filter(function (it) { return it.section === s.id; });
      if (!list.length) return;
      h += '<section class="sec"><h2>' + esc(s.title.en) + '<small>' + others(s.title).map(esc).join(' · ') + '</small></h2>' +
        (s.note && s.note.en ? '<p class="sec-note">' + [s.note.en].concat(others(s.note)).map(esc).join(' · ') + '</p>' : '') +
        '<div class="grid">' + list.map(dish).join('') + '</div></section>';
    });

    if (scan) h += '<div class="scan">' + scan + '</div>';

    h += '<section class="thanks-page"><div class="emblem" aria-hidden="true"><img src="img/brand/emblem.svg" alt="">' +
      '<span class="emblem-name"><span class="e-the">The</span> <span>Tamarind</span> <span class="e-tree">Tree</span></span></div>' +
      TT.LANGS.map(function (l) {
        return '<p lang="' + l + '"><b>' + esc(I18N[l].thanks) + '</b><span>' + esc(I18N[l].seeYou) + '</span></p>';
      }).join('') + '</section>';

    document.getElementById('page').innerHTML = h;
    document.getElementById('tb-info').textContent = (hidden.length ? 'Not printed (available = no): ' + hidden.map(function (it) { return it.name.en; }).join(', ') + '. ' : '') +
      'Data: ' + (M.source === 'sheet' ? 'Google Sheet' : 'data/menu.csv');
  }

  var photos = document.getElementById('opt-photos');
  try { photos.checked = localStorage.getItem('tt_print_photos') === '1'; } catch (e) { /* ignore */ }
  function applyPhotos() {
    document.body.classList.toggle('no-photos', !photos.checked);
    try { localStorage.setItem('tt_print_photos', photos.checked ? '1' : '0'); } catch (e) { /* ignore */ }
  }
  photos.addEventListener('change', applyPhotos);
  applyPhotos();
  document.getElementById('btn-print').addEventListener('click', function () { window.print(); });

  TT.loadAll().then(function (m) { M = m; render(); }).catch(function (e) {
    console.error(e);
    document.getElementById('page').innerHTML = '<p>Menu could not be loaded.</p>';
  });
})();
