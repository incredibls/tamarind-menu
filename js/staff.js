/* Staff cabinet: live list of sent orders, confirm with a table, additions, paid / cancel, own stats, orders for guests without a phone. */
(function () {
  'use strict';

  var TABLES = 10, POLL_MS = 15000;

  window.CAB.start({ page: 'staff', langs: ['vi', 'en'], onReady: function (c) {
    var L = c.L, esc = c.esc, $ = c.$;
    var tab = 'orders', orders = [], stats = null, loaded = false, live = false, busy = false, listErr = '';
    var seenOrders = {}, seenLines = {}, ed = null, pick = '', refreshT = null, pollT = null, channel = null;
    var audio = null, on = true;

    // ---------- sound + vibration on a new order / addition
    function unlockAudio() {
      if (audio) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio = new AC();
      if (audio.resume) audio.resume();
      var n = $('sound-note');
      if (n) n.hidden = true;
    }
    function beep() {
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      if (!audio) return;
      [0, 0.25].forEach(function (t) {
        var o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
        o.connect(g); g.connect(audio.destination);
        o.start(at); o.stop(at + 0.22);
      });
    }

    // ---------- data
    function refresh() {
      return c.rpc('staff_open_orders').then(function (list) {
        list = list || [];
        var fresh = false;
        list.forEach(function (o) {
          if (o.status === 'new' && !seenOrders[o.id]) fresh = true;
          seenOrders[o.id] = true;
          o.items.forEach(function (i) {
            if (i.state === 'pending' && !seenLines[i.line]) fresh = true;
            seenLines[i.line] = true;
          });
        });
        if (fresh && loaded) beep();
        orders = list; loaded = true; listErr = '';
        render();
      }, function (e) {
        listErr = c.errText(e);
        render();
      });
    }
    function refreshSoon() { clearTimeout(refreshT); refreshT = setTimeout(refresh, 300); }
    function loadStats() {
      c.rpc('staff_my_stats').then(function (s) { stats = s; render(); }, function (e) { listErr = c.errText(e); render(); });
    }

    function subscribe() {
      channel = c.sb.channel('staff-orders')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, refreshSoon)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, refreshSoon)
        .subscribe(function (status) {
          var was = live;
          live = status === 'SUBSCRIBED';
          if (live && !was) refreshSoon();
          renderLive();
        });
      pollT = setInterval(function () { if (!document.hidden) refresh(); }, POLL_MS);
    }
    c.stop = function () {
      on = false;
      clearInterval(pollT);
      if (channel) c.sb.removeChannel(channel);
      channel = null;
      if (ed) closeEditor();
    };
    c.resume = function () {
      on = true;
      render();
      refresh();
      subscribe();
    };

    // ---------- rendering
    function lineHtml(i, mark) {
      var d = c.dishName(i.id, i.v, i.name);
      return '<li class="' + (mark && i.state === 'pending' ? 'pend' : '') + '"><span class="q">' + i.q + '×</span><span class="n">' + esc(d.name) +
        (d.variant ? ' <small>' + esc(d.variant) + '</small>' : '') + '</span><span class="p">' + esc(c.money(i.price * i.q)) + '</span></li>';
    }
    function cardHtml(o) {
      var items = o.items.filter(function (i) { return i.state !== 'removed'; });
      var pend = o.status === 'accepted' && items.some(function (i) { return i.state === 'pending'; });
      var h = '<article class="ocard st-' + o.status + (pend ? ' has-pend' : '') + '" data-order="' + esc(o.id) + '">' +
        '<header><b class="ocode">№ ' + esc(o.code) + '</b><span class="otime">' + esc(c.time(o.created_at)) + '</span>' +
        '<span class="otable' + (o.table_no ? '' : ' none') + '">' + esc(o.table_no ? L('table') + ' ' + o.table_no : L('noTable')) + '</span></header>' +
        (pend ? '<p class="pend-note">' + esc(L('pendAdd')) + '</p>' : '') +
        '<ul class="olines">' + items.map(function (i) { return lineHtml(i, pend); }).join('') + '</ul>' +
        '<div class="ototal"><span>' + esc(L('total')) + '</span><b>' + esc(c.money(+o.total + +o.pending_total)) + '</b></div><div class="oact">';
      if (o.status === 'new') {
        h += '<button class="btn btn-dark" type="button" data-s="edit">' + esc(L('confirm')) + '</button>';
      } else {
        h += '<button class="btn' + (pend ? ' btn-dark' : '') + '" type="button" data-s="edit">' + esc(L(pend ? 'confirmAdd' : 'edit')) + '</button>' +
          '<button class="btn btn-ok" type="button" data-s="paid"' + (pend ? ' disabled' : '') + '>' + esc(L('markPaid')) + '</button>';
      }
      return h + '<button class="btn btn-x" type="button" data-s="cancel" aria-label="' + esc(L('cancelOrder')) + '">' + esc(L('cancelOrder')) + '</button></div></article>';
    }
    function ordersHtml() {
      if (!loaded) return '<p class="cab-note">' + esc(L('loading')) + '</p>';
      var fresh = orders.filter(function (o) { return o.status === 'new'; });
      var acc = orders.filter(function (o) { return o.status === 'accepted'; });
      acc.sort(function (a, b) {
        var pa = a.items.some(function (i) { return i.state === 'pending'; }), pb = b.items.some(function (i) { return i.state === 'pending'; });
        return pb - pa || (a.table_no || 0) - (b.table_no || 0);
      });
      if (!orders.length) return '<p class="cab-msg">' + esc(L('noOrders')) + '</p>';
      return (fresh.length ? '<h2 class="cab-h">' + esc(L('newOrders')) + ' <span class="cnt">' + fresh.length + '</span></h2><div class="ogrid">' +
        fresh.map(cardHtml).join('') + '</div>' : '') +
        (acc.length ? '<h2 class="cab-h">' + esc(L('serving')) + ' <span class="cnt">' + acc.length + '</span></h2><div class="ogrid">' +
        acc.map(cardHtml).join('') + '</div>' : '');
    }
    function statsHtml() {
      if (!stats) return '<p class="cab-note">' + esc(L('loading')) + '</p>';
      return '<div class="kpis">' + [['today', stats.today], ['d7', stats.d7], ['d30', stats.d30]].map(function (p) {
        return '<div class="kpi"><small>' + esc(L(p[0])) + '</small><b>' + esc(c.money(p[1].revenue)) + '</b><span>' +
          esc(L('nOrders')) + ': ' + p[1].orders + '</span></div>';
      }).join('') + '</div><p class="cab-note">' + esc(L('paidOnly')) + '</p>';
    }
    function renderLive() {
      var el = $('live');
      if (!el) return;
      el.className = 'live' + (live ? ' on' : '');
      el.textContent = live ? '● ' + L('live') : '○ ' + L('offline');
    }
    function render() {
      if (!on) return;
      $('app').setAttribute('data-ready', '1');
      $('app').innerHTML = '<div class="cab-bar"><div class="cab-tabs">' +
        '<button class="chip" type="button" data-s="tab" data-tab="orders" aria-pressed="' + (tab === 'orders') + '">' + esc(L('orders')) + '</button>' +
        '<button class="chip" type="button" data-s="tab" data-tab="stats" aria-pressed="' + (tab === 'stats') + '">' + esc(L('myStats')) + '</button></div>' +
        '<span id="live"></span></div>' +
        '<button class="sound-note" id="sound-note" type="button"' + (audio ? ' hidden' : '') + '>' + esc(L('soundOn')) + '</button>' +
        (listErr ? '<p class="cab-err" role="alert">' + esc(listErr) + '</p>' : '') +
        (tab === 'orders' ? '<button class="btn btn-dark new-order" type="button" data-s="new">+ ' + esc(L('newOrder')) + '</button>' + ordersHtml() : statsHtml());
      renderLive();
      if (ed) renderEditor();
    }
    c.render = render;

    // ---------- editor: table, items, add dishes (o = null: a new order by the waiter)
    function openEditor(o) {
      ed = {
        order: o, table: (o && o.table_no) || 0, err: '', pickOpen: false,
        lines: !o ? [] : o.items.filter(function (i) { return i.state !== 'removed'; }).map(function (i) {
          return { line: i.line, id: i.id, v: i.v, name: i.name, q: i.q, q0: i.q, price: +i.price, state: i.state };
        })
      };
      pick = '';
      renderEditor();
      $('ed-ov').hidden = false;
      document.body.style.overflow = 'hidden';
    }
    function closeEditor() {
      ed = null;
      $('ed-ov').hidden = true;
      document.body.style.overflow = '';
    }
    function priceOf(id, v) {
      var it = c.items.filter(function (x) { return x.id === id; })[0];
      if (!it) return 0;
      if (!it.variants.length) return it.price || 0;
      var vv = it.variants.filter(function (x) { return x.key === v; })[0];
      return vv ? vv.price : 0;
    }
    function edTotal() {
      return ed.lines.reduce(function (s, l) { return s + l.q * l.price; }, 0);
    }
    function pickerHtml() {
      var q = pick.trim().toLowerCase();
      var list = c.items.filter(function (it) {
        if (!it.available) return false;
        if (!q) return true;
        return [it.name.en, it.name.vi, it.name[c.lang], it.id].join(' ').toLowerCase().indexOf(q) >= 0;
      }).slice(0, q ? 40 : 200);
      return '<div class="picker"><input type="search" id="pick-q" placeholder="' + esc(L('search')) + '" value="' + esc(pick) + '" autocomplete="off">' +
        '<ul class="plist">' + list.map(function (it) {
          var opts = it.variants.length ? it.variants.filter(function (v) { return v.price != null; }).map(function (v) { return { v: v.key, label: TT.t(v.label, c.lang), p: v.price }; })
            : (it.price != null ? [{ v: '', label: '', p: it.price }] : []);
          if (!opts.length) return '';
          return '<li><span class="pn">' + esc(TT.t(it.name, c.lang)) + '</span><span class="pv">' + opts.map(function (o) {
            return '<button type="button" class="chip" data-s="pick" data-id="' + esc(it.id) + '" data-v="' + esc(o.v) + '">+ ' +
              (o.label ? esc(o.label) + ' · ' : '') + esc(TT.fmtK(o.p)) + '</button>';
          }).join('') + '</span></li>';
        }).join('') + '</ul></div>';
    }
    function renderEditor() {
      if (!ed) return;
      var o = ed.order, isNew = !o || o.status === 'new';
      var hasPend = ed.lines.some(function (l) { return l.state === 'pending'; });
      $('ed-title').textContent = o ? L('order') + ' № ' + o.code : L('newOrder');
      var tables = '';
      for (var t = 1; t <= TABLES; t++) {
        tables += '<button type="button" class="tbl" data-s="table" data-t="' + t + '" aria-pressed="' + (ed.table === t) + '">' + t + '</button>';
      }
      var focusPick = document.activeElement && document.activeElement.id === 'pick-q';
      $('ed-body').innerHTML = '<h3 class="cab-sub">' + esc(L('chooseTable')) + '</h3><div class="tables' + (ed.table ? '' : ' need') + '">' + tables + '</div>' +
        '<ul class="ol ed-lines">' + ed.lines.map(function (l, k) {
          var d = c.dishName(l.id, l.v, l.name);
          var add = !isNew && l.state === 'pending', tag = add ? L('pendAdd') : (!l.line && o ? L('newLine') : '');
          return '<li class="' + (add ? 'pend' : '') + (l.q ? '' : ' gone') + '"><div class="on">' + esc(d.name) +
            (d.variant ? '<span class="ov">' + esc(d.variant) + '</span>' : '') + (tag ? '<span class="tag">' + esc(tag) + '</span>' : '') +
            (l.q ? '' : '<span class="tag">' + esc(L('willRemove')) + '</span>') + '</div>' +
            '<div class="lt">' + esc(TT.fmtK(l.q * l.price)) + '</div>' +
            '<div class="step"><button type="button" data-s="dec" data-k="' + k + '" aria-label="−1">−</button><output>' + l.q +
            '</output><button type="button" data-s="inc" data-k="' + k + '" aria-label="+1">+</button></div><div class="ou">' + esc(TT.fmtK(l.price)) + '</div></li>';
        }).join('') + '</ul>' +
        '<div class="tot"><span>' + esc(L('total')) + '</span><span>' + esc(c.money(edTotal())) + '</span></div>' +
        '<button class="btn add-dish" type="button" data-s="pick-toggle" aria-expanded="' + ed.pickOpen + '">＋ ' + esc(L('addDish')) + '</button>' +
        (ed.pickOpen ? pickerHtml() : '');
      $('ed-foot').innerHTML = (ed.err ? '<p class="cab-err" role="alert">' + esc(ed.err) + '</p>' : '') +
        '<div class="foot-btns"><button class="btn" type="button" data-s="ed-close">' + esc(L('close')) + '</button>' +
        '<button class="btn btn-dark" type="button" data-s="ed-save"' + (busy ? ' disabled' : '') + '>' +
        esc(L(isNew ? 'confirm' : hasPend ? 'confirmAdd' : 'save')) + '</button></div>';
      if (focusPick) { var inp = $('pick-q'); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }
    function saveEditor() {
      if (!ed.table) { ed.err = L('e_table_required'); renderEditor(); return; }
      var lines = ed.lines.filter(function (l) { return l.line || l.q > 0; }).map(function (l) {
        return l.line ? { line: l.line, q: l.q } : { id: l.id, v: l.v, q: l.q };
      });
      if (!ed.order && !lines.length) { ed.err = L('e_no_dishes'); renderEditor(); return; }
      busy = true; ed.err = '';
      renderEditor();
      (ed.order ? c.rpc('staff_save_order', { p_order: ed.order.id, p_table: ed.table, p_lines: lines })
        : c.rpc('staff_create_order', { p_table: ed.table, p_lines: lines })).then(function () {
        busy = false;
        closeEditor();
        refresh();
      }, function (e) {
        busy = false;
        if (ed) { ed.err = c.errText(e); renderEditor(); }
      });
    }
    function setStatus(o, status) {
      var ask = status === 'paid' ? L('askPaid', { n: o.code, sum: c.money(o.total) }) : L('askCancel', { n: o.code });
      if (!window.confirm(ask)) return;
      c.rpc('staff_set_status', { p_order: o.id, p_status: status }).then(function () {
        if (ed && ed.order && ed.order.id === o.id) closeEditor();
        refresh();
      }, function (e) {
        listErr = c.errText(e);
        if (ed) { ed.err = listErr; renderEditor(); } else render();
      });
    }

    // ---------- events
    function findOrder(el) {
      var card = el.closest('[data-order]'), id = card && card.getAttribute('data-order');
      return orders.filter(function (o) { return o.id === id; })[0] || (ed && ed.order);
    }
    document.addEventListener('click', function (e) {
      unlockAudio();
      var b = e.target.closest('[data-s]');
      if (!b) { if (e.target === $('ed-ov')) closeEditor(); return; }
      var s = b.getAttribute('data-s'), k = +b.getAttribute('data-k');
      switch (s) {
        case 'tab':
          tab = b.getAttribute('data-tab'); listErr = '';
          if (tab === 'stats') loadStats();
          render();
          break;
        case 'new': openEditor(null); break;
        case 'edit': openEditor(findOrder(b)); break;
        case 'paid': setStatus(findOrder(b), 'paid'); break;
        case 'cancel': setStatus(findOrder(b), 'cancelled'); break;
        case 'table': ed.table = +b.getAttribute('data-t'); ed.err = ''; renderEditor(); break;
        case 'inc': ed.lines[k].q = Math.min(99, ed.lines[k].q + 1); renderEditor(); break;
        case 'dec':
          ed.lines[k].q = Math.max(0, ed.lines[k].q - 1);
          if (!ed.lines[k].q && !ed.lines[k].line) ed.lines.splice(k, 1);
          renderEditor();
          break;
        case 'pick':
          var id = b.getAttribute('data-id'), v = b.getAttribute('data-v') || '';
          var ex = ed.lines.filter(function (l) { return !l.line && l.id === id && l.v === v; })[0];
          if (ex) ex.q = Math.min(99, ex.q + 1);
          else ed.lines.push({ line: null, id: id, v: v, name: id, q: 1, price: priceOf(id, v), state: 'new' });
          ed.err = '';
          renderEditor();
          break;
        case 'pick-toggle': ed.pickOpen = !ed.pickOpen; renderEditor(); if (ed.pickOpen) $('pick-q').focus(); break;
        case 'ed-close': closeEditor(); break;
        case 'ed-save': saveEditor(); break;
      }
    });
    document.addEventListener('input', function (e) {
      if (e.target.id === 'pick-q') { pick = e.target.value; renderEditor(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ed) closeEditor(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshSoon(); });

    render();
    refresh();
    subscribe();
  } });
})();
