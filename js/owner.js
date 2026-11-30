/* Owner cabinet: statistics for a date range, all orders, staff approval and roles. */
(function () {
  'use strict';

  window.CAB.start({ page: 'owner', langs: ['vi', 'en', 'ru'], ownerOnly: true, onReady: function (c) {
    var L = c.L, esc = c.esc, $ = c.$;
    var tab = 'stats', from = c.day(6), to = c.day(0), stats = null, list = null, people = null;
    var err = '', note = '', fStatus = '', on = true;

    function load() {
      err = '';
      var p;
      if (tab === 'stats') { stats = null; p = c.rpc('owner_stats', { p_from: from, p_to: to }).then(function (s) { stats = s; }); }
      else if (tab === 'orders') { list = null; p = c.rpc('owner_orders', { p_from: from, p_to: to }).then(function (l) { list = l || []; }); }
      else { people = null; p = c.rpc('owner_profiles').then(function (l) { people = l || []; }); }
      render();
      p.then(render, function (e) { err = c.errText(e); render(); });
    }
    c.stop = function () { on = false; };
    c.resume = function () { on = true; load(); };

    // ---------- charts (plain SVG)
    function barsSvg(data, labelOf, valueOf, fmt) {
      var max = Math.max.apply(null, data.map(valueOf).concat([1]));
      var n = data.length, w = Math.max(320, n * 28), h = 180, top = 18, bottom = 22, bw = w / n;
      var g = data.map(function (d, i) {
        var v = valueOf(d), bh = Math.round((h - top - bottom) * v / max), x = i * bw;
        return '<g><title>' + esc(labelOf(d) + ': ' + fmt(v)) + '</title>' +
          '<rect x="' + (x + bw * 0.15).toFixed(1) + '" y="' + (h - bottom - bh) + '" width="' + (bw * 0.7).toFixed(1) + '" height="' + bh + '" rx="3"></rect>' +
          (v && n <= 31 ? '<text class="v" x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - bottom - bh - 4) + '">' + esc(fmt(v, true)) + '</text>' : '') +
          '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - 6) + '">' + esc(labelOf(d)) + '</text></g>';
      }).join('');
      return '<div class="chart' + (n <= 16 ? ' fit' : '') + '"><svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img">' + g + '</svg></div>';
    }
    function short(k) { return k >= 1000 ? (Math.round(k / 100) / 10) + 'M' : Math.round(k) + 'k'; }

    function statsHtml() {
      if (!stats) return '<p class="cab-note">' + esc(L('loading')) + '</p>';
      var s = stats;
      var h = '<div class="kpis">' +
        '<div class="kpi"><small>' + esc(L('revenue')) + '</small><b>' + esc(c.money(s.revenue)) + '</b></div>' +
        '<div class="kpi"><small>' + esc(L('nOrders')) + '</small><b>' + s.orders + '</b></div>' +
        '<div class="kpi"><small>' + esc(L('avgCheck')) + '</small><b>' + esc(c.money(s.avg)) + '</b></div>' +
        '<div class="kpi"><small>' + esc(L('open')) + ' / ' + esc(L('cancelled')) + ' / ' + esc(L('expired')) + '</small><b>' +
        s.open + ' / ' + s.cancelled + ' / ' + s.expired + '</b></div></div>' +
        '<p class="cab-note">' + esc(L('paidOnly')) + '</p>';
      h += '<h2 class="cab-h">' + esc(L('revByDay')) + '</h2>' + barsSvg(s.days || [], function (d) { return d.day.slice(8, 10) + '.' + d.day.slice(5, 7); },
        function (d) { return +d.revenue; }, function (v, sh) { return sh ? short(v) : c.money(v); });
      var hours = [];
      for (var i = 7; i <= 22; i++) hours.push({ hour: i, orders: 0 });
      (s.hours || []).forEach(function (x) {
        var e = hours.filter(function (y) { return y.hour === x.hour; })[0];
        if (e) e.orders = x.orders; else hours.push({ hour: x.hour, orders: x.orders });
      });
      hours.sort(function (a, b) { return a.hour - b.hour; });
      h += '<h2 class="cab-h">' + esc(L('byHour')) + '</h2>' + barsSvg(hours, function (d) { return String(d.hour); },
        function (d) { return d.orders; }, function (v) { return String(v); });
      var top = s.top || [], tmax = Math.max.apply(null, top.map(function (t) { return +t.qty; }).concat([1]));
      h += '<h2 class="cab-h">' + esc(L('topDishes')) + '</h2>' + (top.length ? '<ol class="hbars">' + top.map(function (t) {
        var d = c.dishName(t.id, t.v, t.name);
        return '<li><span class="hn">' + esc(d.name) + (d.variant ? ' <small>' + esc(d.variant) + '</small>' : '') + '</span>' +
          '<span class="hb"><i style="width:' + Math.round(100 * t.qty / tmax) + '%"></i></span><span class="hv">' + t.qty + ' · ' +
          esc(c.money(t.revenue)) + '</span></li>';
      }).join('') + '</ol>' : '<p class="cab-note">' + esc(L('noData')) + '</p>');
      var ws = s.waiters || [];
      h += '<h2 class="cab-h">' + esc(L('perWaiter')) + '</h2>' + (ws.length ? '<table class="cab-table"><thead><tr><th>' + esc(L('waiter')) +
        '</th><th>' + esc(L('nOrders')) + '</th><th>' + esc(L('revenue')) + '</th></tr></thead><tbody>' + ws.map(function (w) {
        return '<tr><td>' + esc(w.name || w.email || '—') + '</td><td>' + w.orders + '</td><td>' + esc(c.money(w.revenue)) + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p class="cab-note">' + esc(L('noData')) + '</p>');
      return h;
    }

    function ordersHtml() {
      if (!list) return '<p class="cab-note">' + esc(L('loading')) + '</p>';
      var shown = list.filter(function (o) { return !fStatus || o.status === fStatus; });
      var h = '<div class="cab-tabs filters">' + ['', 'new', 'accepted', 'paid', 'cancelled', 'expired'].map(function (st) {
        var n = list.filter(function (o) { return !st || o.status === st; }).length;
        return '<button class="chip" type="button" data-o="fstatus" data-st="' + st + '" aria-pressed="' + (fStatus === st) + '">' +
          esc(st ? L('st_' + st) : L('all')) + ' (' + n + ')</button>';
      }).join('') + '</div>';
      if (!shown.length) return h + '<p class="cab-note">' + esc(L('noData')) + '</p>';
      return h + '<div class="olist">' + shown.map(function (o) {
        return '<details class="orow st-' + o.status + '"><summary><span class="od">' + esc(c.dateTime(o.created_at)) + '</span><b>№ ' + o.code + '</b>' +
          '<span>' + esc(o.table_no ? L('table') + ' ' + o.table_no : '—') + '</span><span class="ow">' + esc(o.waiter || '') + '</span>' +
          '<span class="badge st-' + o.status + '">' + esc(L('st_' + o.status)) + '</span><b class="ot">' + esc(c.money(+o.total + +o.pending_total)) +
          '</b></summary><ul class="olines">' + o.items.map(function (i) {
          var d = c.dishName(i.id, i.v, i.name);
          return '<li class="' + i.state + '"><span class="q">' + i.q + '×</span><span class="n">' + esc(d.name) +
            (d.variant ? ' <small>' + esc(d.variant) + '</small>' : '') + (i.by === 'waiter' ? ' <small>(' + esc(L('waiter')) + ')</small>' : '') +
            '</span><span class="p">' + esc(c.money(i.price * i.q)) + '</span></li>';
        }).join('') + '</ul></details>';
      }).join('') + '</div>';
    }

    function peopleHtml() {
      if (!people) return '<p class="cab-note">' + esc(L('loading')) + '</p>';
      if (!people.length) return '<p class="cab-note">' + esc(L('noData')) + '</p>';
      return '<div class="people">' + people.map(function (p) {
        var me = p.id === c.profile.id;
        return '<form class="person' + (p.role === 'pending' ? ' is-pending' : '') + (p.active ? '' : ' is-off') + '" data-id="' + esc(p.id) + '">' +
          '<div class="pn"><b>' + esc(p.name || '—') + '</b><small>' + esc(p.email || '') + '</small></div>' +
          '<label>' + esc(L('role')) + ' <select name="role"' + (me ? ' disabled' : '') + '>' + ['pending', 'waiter', 'owner'].map(function (r) {
            return '<option value="' + r + '"' + (p.role === r ? ' selected' : '') + '>' + esc(L('r_' + r)) + '</option>';
          }).join('') + '</select></label>' +
          '<label class="chk"><input type="checkbox" name="active"' + (p.active ? ' checked' : '') + (me ? ' disabled' : '') + '> ' + esc(L('active')) + '</label>' +
          (me ? '' : '<button class="btn btn-sm btn-dark" type="submit">' + esc(L('save')) + '</button>') + '</form>';
      }).join('') + '</div>';
    }

    function render() {
      if (!on) return;
      $('app').setAttribute('data-ready', '1');
      var range = tab === 'staff' ? '' : '<form class="range" id="range"><label>' + esc(L('from')) + ' <input type="date" name="from" value="' + from +
        '" required></label><label>' + esc(L('to')) + ' <input type="date" name="to" value="' + to + '" required></label>' +
        '<button class="btn btn-sm btn-dark" type="submit">' + esc(L('show')) + '</button>' +
        [['today', 0], ['d7', 6], ['d30', 29]].map(function (q) {
          return '<button class="chip" type="button" data-o="quick" data-back="' + q[1] + '" aria-pressed="' + (from === c.day(q[1]) && to === c.day(0)) + '">' +
            esc(L(q[0])) + '</button>';
        }).join('') + '</form>';
      $('app').innerHTML = '<div class="cab-bar"><div class="cab-tabs">' + [['stats', 'stats'], ['orders', 'orders'], ['staff', 'staffTab']].map(function (t) {
        return '<button class="chip" type="button" data-o="tab" data-tab="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + esc(L(t[1])) + '</button>';
      }).join('') + '</div></div>' + range +
        (err ? '<p class="cab-err" role="alert">' + esc(err) + '</p>' : '') + (note ? '<p class="cab-ok">' + esc(note) + '</p>' : '') +
        (tab === 'stats' ? statsHtml() : tab === 'orders' ? ordersHtml() : peopleHtml());
      note = '';
    }
    c.render = render;

    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-o]');
      if (!b) return;
      var a = b.getAttribute('data-o');
      if (a === 'tab') { tab = b.getAttribute('data-tab'); load(); }
      else if (a === 'quick') { from = c.day(+b.getAttribute('data-back')); to = c.day(0); load(); }
      else if (a === 'fstatus') { fStatus = b.getAttribute('data-st'); render(); }
    });
    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (f.id === 'range') {
        e.preventDefault();
        if (f.elements.from.value && f.elements.to.value) { from = f.elements.from.value; to = f.elements.to.value; load(); }
      } else if (f.classList.contains('person')) {
        e.preventDefault();
        c.rpc('owner_set_profile', { p_id: f.getAttribute('data-id'), p_role: f.elements.role.value, p_active: f.elements.active.checked })
          .then(function (p) {
            people = people.map(function (x) { return x.id === p.id ? p : x; });
            note = L('saved'); err = '';
            render();
          }, function (er) { err = c.errText(er); render(); });
      }
    });

    load();
  } });
})();
