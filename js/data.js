/* Shared data layer for index.html and print.html.
   Loads data/config.json, data/sections.csv, data/menu.csv
   (or the published Google Sheet CSVs when config.sheetCsvUrl is filled). */
(function () {
  'use strict';

  var LANGS = ['en', 'ru', 'ko', 'zh', 'vi'];
  // Order of translations inside a variant label: "Chicken/Курица/닭고기/鸡肉/Gà=80"
  var VARIANT_LANGS = ['en', 'ru', 'ko', 'zh', 'vi'];
  var OTHER = { id: 'other', order: 1e9, title: { en: 'Other', ru: 'Другое', ko: '기타', zh: '其他', vi: 'Khác' } };
  var SHEET_TIMEOUT = 5000;

  // Small CSV parser (RFC 4180): quoted fields, "" escapes, commas/newlines inside quotes, CRLF, BOM.
  function parseCSV(text) {
    var rows = [], row = [], field = '', i = 0, q = false, c;
    text = String(text).replace(/^﻿/, '');
    while (i < text.length) {
      c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else { q = false; }
        } else { field += c; }
      } else if (c === '"') {
        q = true;
      } else if (c === ',') {
        row.push(field); field = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else {
        field += c;
      }
      i++;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (v) { return v.trim() !== ''; }); });
  }

  function toObjects(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, k) { o[h] = (r[k] || '').trim(); });
      return o;
    });
  }

  // Prices are in thousand VND (70 = 70 000 ₫). A value >= 1000 is taken as full dong (70000 -> 70).
  function parsePrice(v) {
    v = String(v == null ? '' : v).replace(/[^\d.]/g, '');
    if (!v) return null;
    var n = parseFloat(v);
    if (!isFinite(n)) return null;
    return n >= 1000 ? n / 1000 : n;
  }

  // available = no / false / 0 / нет / không / hết (any case, with or without diacritics)
  function isUnavailable(v) {
    var s = String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').trim();
    return /^(no|false|0|нет|khong|het)$/.test(s);
  }

  function langMap(o, prefix) {
    var m = {};
    LANGS.forEach(function (l) { m[l] = o[prefix + l] || ''; });
    return m;
  }

  function parseVariants(s) {
    if (!s) return [];
    return s.split('|').map(function (part) {
      part = part.trim();
      if (!part) return null;
      var eq = part.lastIndexOf('=');
      var labelPart = eq >= 0 ? part.slice(0, eq) : part;
      var price = eq >= 0 ? parsePrice(part.slice(eq + 1)) : null;
      // "*" before a label marks the featured variant (shown in Guest favourites)
      var featured = /^\s*\*/.test(labelPart);
      var names = labelPart.replace(/^\s*\*/, '').split('/').map(function (x) { return x.trim(); });
      var label = {};
      VARIANT_LANGS.forEach(function (l, k) { label[l] = names[k] || names[0]; });
      return { key: names[0], label: label, price: price, featured: featured };
    }).filter(Boolean);
  }

  function buildMenu(sectionRows, menuRows) {
    var sections = toObjects(sectionRows).filter(function (s) { return s.id; }).map(function (s) {
      return { id: s.id, order: parseFloat(s.order) || 0, title: langMap(s, 'title_'), note: langMap(s, 'note_') };
    }).sort(function (a, b) { return a.order - b.order; });
    var known = {};
    sections.forEach(function (s) { known[s.id] = true; });

    // Rows with an unknown section or without an English name are not dropped: they go to "Other"
    var other = false;
    var items = toObjects(menuRows).map(function (r, k) {
      var name = langMap(r, 'name_');
      var id = r.id || 'row-' + (k + 2);
      if (!name.en) {
        name.en = LANGS.map(function (l) { return name[l]; }).filter(Boolean)[0] || id;
        console.warn('menu.csv: empty name_en for ' + id);
      }
      var section = r.section;
      if (!known[section]) {
        console.warn('menu.csv: unknown section "' + section + '" for ' + id + ', shown under "Other"');
        section = OTHER.id;
        other = true;
      }
      return {
        id: id,
        section: section,
        order: parseFloat(r.order) || 0,
        name: name,
        desc: langMap(r, 'desc_'),
        price: parsePrice(r.price),
        variants: parseVariants(r.variants),
        tags: (r.tags || '').toLowerCase().split(',').map(function (t) { return t.trim(); }).filter(Boolean),
        available: !isUnavailable(r.available),
        photo: r.photo || ''
      };
    }).sort(function (a, b) { return a.order - b.order; });
    if (other) sections.push(OTHER);

    if (!sections.length || !items.length) throw new Error('empty menu data');
    return { sections: sections, items: items };
  }

  function fetchText(url, timeout) {
    var ctl = timeout && window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, timeout) : null;
    return fetch(url, { cache: 'no-cache', signal: ctl ? ctl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
      return r.text();
    }).then(function (t) { clearTimeout(timer); return t; }, function (e) { clearTimeout(timer); throw e; });
  }

  function loadLocal() {
    return Promise.all([fetchText('data/sections.csv'), fetchText('data/menu.csv')]).then(function (t) {
      return buildMenu(parseCSV(t[0]), parseCSV(t[1]));
    });
  }

  function loadAll() {
    return fetch('data/config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (config) {
      var sheet = config.sheetCsvUrl || {};
      var menuUrl = typeof sheet === 'string' ? sheet : sheet.menu;
      var secUrl = typeof sheet === 'string' ? '' : sheet.sections;
      var p;
      if (menuUrl) {
        p = Promise.all([secUrl ? fetchText(secUrl, SHEET_TIMEOUT) : fetchText('data/sections.csv'), fetchText(menuUrl, SHEET_TIMEOUT)]).then(function (t) {
          var m = buildMenu(parseCSV(t[0]), parseCSV(t[1]));
          m.source = 'sheet';
          return m;
        }).catch(function (e) {
          console.warn('Google Sheet not loaded, using local CSV:', e.message);
          return loadLocal();
        });
      } else {
        p = loadLocal();
      }
      return p.then(function (m) { m.config = config; m.source = m.source || 'local'; return m; });
    });
  }

  function t(map, lang) { return (map && (map[lang] || map.en)) || ''; }

  function minPrice(item) {
    if (!item.variants.length) return item.price;
    var ps = item.variants.map(function (v) { return v.price; }).filter(function (p) { return p != null; });
    return ps.length ? Math.min.apply(null, ps) : null;
  }

  // Price shown for a favourite: the featured ("*") variant, else the lowest price with "+" when variants differ
  function favPrice(item) {
    var f = item.variants.filter(function (v) { return v.featured; })[0];
    if (f) return { label: f.label, price: f.price, plus: false };
    var min = minPrice(item);
    var plus = item.variants.some(function (v) { return v.price != null && v.price !== min; });
    return { label: null, price: min, plus: plus };
  }

  // Prices in the data are in thousand VND: 70 -> "70k"
  function fmtK(p) { return p == null ? '—' : String(p) + 'k'; }
  function fmtVnd(thousands) { return Math.round(thousands * 1000).toLocaleString('en-US').replace(/,/g, '.') + ' ₫'; }

  // Standard Wi-Fi join string; \ ; , : " in SSID/password are escaped with a backslash
  function wifiString(c) {
    if (!c.wifiName) return '';
    var e = function (s) { return String(s).replace(/([\\;,:"])/g, '\\$1'); };
    var type = c.wifiPassword ? (c.wifiSecurity || 'WPA') : 'nopass';
    return 'WIFI:T:' + type + ';S:' + e(c.wifiName) + ';' + (c.wifiPassword ? 'P:' + e(c.wifiPassword) + ';' : '') + ';';
  }

  // QR as a PNG data URL (qrcode-generator from CDN; '' if the library did not load).
  // Quiet zone = 4 modules. opts.label / opts.sub add a title above and a small line below (for saved files).
  function qrPng(text, opts) {
    opts = opts || {};
    if (!text || typeof window.qrcode !== 'function') return '';
    try {
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
      var qr = window.qrcode(0, opts.ec || 'M');
      qr.addData(text, 'Byte');
      qr.make();
      var n = qr.getModuleCount(), cell = opts.cell || 8, quiet = 4;
      var size = (n + 2 * quiet) * cell, top = opts.label ? 64 : 0, bottom = opts.sub ? 40 : 0;
      var cv = document.createElement('canvas');
      cv.width = size;
      cv.height = size + top + bottom;
      var g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = '#000';
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect((c + quiet) * cell, top + (r + quiet) * cell, cell, cell);
      }
      g.textAlign = 'center';
      if (opts.label) { g.font = 'bold 34px Arial, sans-serif'; g.fillText(opts.label, size / 2, 48); }
      if (opts.sub) { g.fillStyle = '#555'; g.font = '20px Arial, sans-serif'; g.fillText(opts.sub, size / 2, size + top + 22); }
      return cv.toDataURL('image/png');
    } catch (e) { return ''; }
  }

  function wifiQr(c) { return qrPng(wifiString(c)); }

  // Payment QRs from config.paymentQrs: payloads are used verbatim
  var PAY_SUB = 'VietQR · napas 247';
  function payQrs(c) {
    return (c.paymentQrs || []).filter(function (p) { return p && p.payload; }).map(function (p) {
      var bank = p.bank || '';
      return {
        bank: bank,
        sub: PAY_SUB,
        img: qrPng(p.payload),
        file: qrPng(p.payload, { label: bank, sub: PAY_SUB }),
        fileName: 'tamarind-pay-' + (bank.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'qr') + '.png'
      };
    }).filter(function (p) { return p.img; });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  window.TT = {
    LANGS: LANGS,
    parseCSV: parseCSV,
    parseVariants: parseVariants,
    buildMenu: buildMenu,
    loadAll: loadAll,
    t: t,
    minPrice: minPrice,
    favPrice: favPrice,
    fmtK: fmtK,
    fmtVnd: fmtVnd,
    esc: esc,
    wifiString: wifiString,
    wifiQr: wifiQr,
    payQrs: payQrs
  };
})();
