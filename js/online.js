/* Online orders for guests: Supabase RPCs over plain fetch (supabase-js is not needed on the menu page).
   The phone keeps its open order (id + secret token) in localStorage. */
(function () {
  'use strict';

  var LS_DEVICE = 'tt_device', LS_ACTIVE = 'tt_active_order';
  var TIMEOUT = 12000, POPULAR_TIMEOUT = 3000;

  function sget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function sdel(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  function deviceId() {
    var d = sget(LS_DEVICE);
    if (!d || !/^[A-Za-z0-9-]{8,64}$/.test(d)) {
      var a = new Uint8Array(16);
      (window.crypto || window.msCrypto).getRandomValues(a);
      d = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      sset(LS_DEVICE, d);
    }
    return d;
  }

  // Returns null when config has no Supabase URL / key: the menu then works without online orders.
  function create(config) {
    var url = String(config.supabaseUrl || '').trim().replace(/\/+$/, ''), key = String(config.supabaseAnonKey || '').trim();
    if (!url || !key) return null;

    function rpc(name, args, timeout) {
      var headers = { 'Content-Type': 'application/json', apikey: key };
      if (/^eyJ/.test(key)) headers.Authorization = 'Bearer ' + key;   // legacy JWT anon key; sb_publishable_ keys go in apikey only
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, timeout || TIMEOUT) : null;
      return fetch(url + '/rest/v1/rpc/' + name, {
        method: 'POST', headers: headers, body: JSON.stringify(args), cache: 'no-store', signal: ctl ? ctl.signal : undefined
      }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          clearTimeout(timer);
          if (!r.ok) {
            var e = new Error((j && j.message) || 'HTTP ' + r.status);
            e.code = (j && j.message) || 'http';
            e.detail = j && j.details;
            throw e;
          }
          return j;
        });
      }, function (e) {
        clearTimeout(timer);
        e.code = 'network';
        throw e;
      });
    }

    function active() {
      var a;
      try { a = JSON.parse(sget(LS_ACTIVE) || 'null'); } catch (e) { a = null; }
      return a && a.id && a.token ? a : null;
    }
    function remember(a, data) {
      a.data = data;
      a.seen = Date.now();
      sset(LS_ACTIVE, JSON.stringify(a));
      return a;
    }
    function forget() { sdel(LS_ACTIVE); }

    // lines: [{id, v, q}]; adds to the open order, or the server starts a new one
    function send(lines) {
      var a = active();
      return rpc('submit_order', {
        p_device: deviceId(),
        p_items: lines,
        p_order: a ? a.id : null,
        p_token: a ? a.token : null
      }).then(function (res) {
        if (res.new || !a) a = { id: res.id, token: res.token };
        return remember(a, res);
      });
    }

    function poll() {
      var a = active();
      if (!a) return Promise.resolve(null);
      return rpc('get_order_status', { p_order: a.id, p_token: a.token }).then(function (res) {
        return remember(a, res);
      }, function (e) {
        if (e.code === 'not_found') { forget(); return null; }
        throw e;
      });
    }

    // Best sellers of the last 30 days: {orders, items: [{id, kind: 'dish' | 'drink', qty}]}
    function popular() {
      return rpc('popular_dishes', { p_days: 30, p_limit: 3 }, POPULAR_TIMEOUT);
    }

    return { active: active, send: send, poll: poll, forget: forget, popular: popular };
  }

  window.TT_ONLINE = { create: create };
})();
