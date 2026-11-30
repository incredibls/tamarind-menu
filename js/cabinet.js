/* Staff and owner cabinets: shared strings, Supabase sign-in / registration, helpers. */
(function () {
  'use strict';

  var TT = window.TT, esc = TT.esc;
  var TZ = 'Asia/Ho_Chi_Minh';
  var $ = function (id) { return document.getElementById(id); };

  var STR = {
    vi: {
      langName: 'Tiếng Việt', appStaff: 'Nhân viên', appOwner: 'Chủ quán',
      login: 'Đăng nhập', register: 'Đăng ký', email: 'Email', password: 'Mật khẩu', name: 'Tên', logout: 'Đăng xuất',
      pwHint: 'Ít nhất 6 ký tự', checkEmail: 'Đã đăng ký. Mở email để xác nhận, rồi đăng nhập.',
      pending: 'Tài khoản đang chờ chủ quán duyệt.', disabled: 'Tài khoản đã bị khóa. Liên hệ chủ quán.', refresh: 'Kiểm tra lại',
      ownerOnly: 'Trang này chỉ dành cho chủ quán.', notConfigured: 'Chưa cấu hình Supabase (data/config.json).',
      libFail: 'Không tải được thư viện. Kiểm tra internet và tải lại trang.', loading: 'Đang tải…',
      orders: 'Đơn hàng', myStats: 'Thống kê của tôi', stats: 'Thống kê', staffTab: 'Nhân viên',
      newOrders: 'Đơn mới', serving: 'Đang phục vụ', noOrders: 'Chưa có đơn nào.', newOrder: 'Đơn mới',
      order: 'Đơn', table: 'Bàn', noTable: 'Chưa có bàn', confirm: 'Xác nhận', confirmAdd: 'Xác nhận món thêm', edit: 'Sửa', save: 'Lưu',
      markPaid: 'Đã thanh toán', cancelOrder: 'Hủy đơn', close: 'Đóng',
      askPaid: 'Đơn № {n} đã thanh toán {sum}?', askCancel: 'Hủy đơn № {n}?',
      pendAdd: 'Khách gọi thêm — chờ xác nhận', newLine: 'Nhân viên thêm', willRemove: 'sẽ bỏ',
      addDish: 'Thêm món', search: 'Tìm món…', chooseTable: 'Chọn bàn', total: 'Tổng',
      today: 'Hôm nay', d7: '7 ngày', d30: '30 ngày', nOrders: 'Số đơn', revenue: 'Doanh thu', avgCheck: 'Trung bình/đơn',
      open: 'Đang mở', cancelled: 'Đã hủy', expired: 'Hết hạn', from: 'Từ', to: 'Đến', show: 'Xem',
      revByDay: 'Doanh thu theo ngày', byHour: 'Số đơn theo giờ', topDishes: 'Món bán chạy', perWaiter: 'Theo nhân viên', noData: 'Không có dữ liệu.',
      role: 'Vai trò', r_pending: 'Chờ duyệt', r_waiter: 'Phục vụ', r_owner: 'Chủ quán', active: 'Hoạt động', saved: 'Đã lưu',
      st_new: 'Mới', st_accepted: 'Đã nhận', st_paid: 'Đã thanh toán', st_cancelled: 'Đã hủy', st_expired: 'Hết hạn',
      soundOn: '🔔 Chạm để bật âm thanh báo đơn', live: 'Trực tuyến', offline: 'Mất kết nối — đang thử lại',
      waiter: 'Nhân viên', all: 'Tất cả', ownerLink: 'Trang chủ quán', staffLink: 'Trang nhân viên', paidOnly: 'Chỉ tính đơn đã thanh toán.',
      e_forbidden: 'Không có quyền.', e_expired: 'Đơn đã hết hạn (quá 30 phút).', e_closed: 'Đơn đã đóng.', e_table_required: 'Hãy chọn bàn.',
      e_empty: 'Đơn không còn món nào — hãy hủy đơn.', e_pending_items: 'Còn món thêm chưa xác nhận.', e_not_accepted: 'Đơn chưa được xác nhận.',
      e_unavailable: 'Món không có trong bảng giá.', e_no_dishes: 'Hãy thêm món.', e_too_many: 'Tối đa 30 món một đơn.', e_self: 'Không thể tự khóa tài khoản chủ quán.', e_network: 'Lỗi mạng. Thử lại.', e_bad_range: 'Khoảng ngày không hợp lệ (tối đa 400 ngày, “Từ” không sau “Đến”).', e_generic: 'Lỗi'
    },
    en: {
      langName: 'English', appStaff: 'Staff', appOwner: 'Owner',
      login: 'Log in', register: 'Register', email: 'Email', password: 'Password', name: 'Name', logout: 'Log out',
      pwHint: 'At least 6 characters', checkEmail: 'Registered. Confirm via the link in the email, then log in.',
      pending: 'Your account is waiting for the owner’s approval.', disabled: 'Your account is disabled. Contact the owner.', refresh: 'Check again',
      ownerOnly: 'This page is for the owner only.', notConfigured: 'Supabase is not configured (data/config.json).',
      libFail: 'Could not load the library. Check the internet and reload.', loading: 'Loading…',
      orders: 'Orders', myStats: 'My stats', stats: 'Statistics', staffTab: 'Staff',
      newOrders: 'New orders', serving: 'Being served', noOrders: 'No orders yet.', newOrder: 'New order',
      order: 'Order', table: 'Table', noTable: 'No table yet', confirm: 'Confirm', confirmAdd: 'Confirm additions', edit: 'Edit', save: 'Save',
      markPaid: 'Paid', cancelOrder: 'Cancel order', close: 'Close',
      askPaid: 'Mark order № {n} as paid ({sum})?', askCancel: 'Cancel order № {n}?',
      pendAdd: 'Guest added — awaiting confirmation', newLine: 'Added by staff', willRemove: 'will be removed',
      addDish: 'Add dish', search: 'Search…', chooseTable: 'Choose table', total: 'Total',
      today: 'Today', d7: '7 days', d30: '30 days', nOrders: 'Orders', revenue: 'Revenue', avgCheck: 'Average check',
      open: 'Open', cancelled: 'Cancelled', expired: 'Expired', from: 'From', to: 'To', show: 'Show',
      revByDay: 'Revenue per day', byHour: 'Orders by hour', topDishes: 'Top dishes', perWaiter: 'Per waiter', noData: 'No data.',
      role: 'Role', r_pending: 'Pending', r_waiter: 'Waiter', r_owner: 'Owner', active: 'Active', saved: 'Saved',
      st_new: 'New', st_accepted: 'Accepted', st_paid: 'Paid', st_cancelled: 'Cancelled', st_expired: 'Expired',
      soundOn: '🔔 Tap to enable the order sound', live: 'Live', offline: 'Connection lost — retrying',
      waiter: 'Waiter', all: 'All', ownerLink: 'Owner page', staffLink: 'Staff page', paidOnly: 'Only paid orders are counted.',
      e_forbidden: 'Not allowed.', e_expired: 'The order expired (30 min).', e_closed: 'The order is closed.', e_table_required: 'Choose a table.',
      e_empty: 'No dishes left — cancel the order instead.', e_pending_items: 'There are unconfirmed additions.', e_not_accepted: 'The order is not confirmed yet.',
      e_unavailable: 'The dish is not in the price list.', e_no_dishes: 'Add at least one dish.', e_too_many: 'Up to 30 dishes per order.', e_self: 'You cannot lock yourself out.', e_network: 'Network error. Try again.', e_bad_range: 'Invalid date range (max 400 days, “From” not after “To”).', e_generic: 'Error'
    },
    ru: {
      langName: 'Русский', appStaff: 'Официант', appOwner: 'Владелец',
      login: 'Войти', register: 'Регистрация', email: 'Email', password: 'Пароль', name: 'Имя', logout: 'Выйти',
      pwHint: 'Не меньше 6 символов', checkEmail: 'Готово. Подтвердите почту по ссылке из письма и войдите.',
      pending: 'Аккаунт ждёт одобрения владельца.', disabled: 'Аккаунт отключён. Обратитесь к владельцу.', refresh: 'Проверить снова',
      ownerOnly: 'Эта страница только для владельца.', notConfigured: 'Supabase не настроен (data/config.json).',
      libFail: 'Не загрузилась библиотека. Проверьте интернет и обновите страницу.', loading: 'Загрузка…',
      orders: 'Заказы', myStats: 'Моя статистика', stats: 'Статистика', staffTab: 'Персонал',
      newOrders: 'Новые заказы', serving: 'Обслуживаются', noOrders: 'Заказов пока нет.', newOrder: 'Новый заказ',
      order: 'Заказ', table: 'Стол', noTable: 'Стол не назначен', confirm: 'Подтвердить', confirmAdd: 'Подтвердить добавку', edit: 'Изменить', save: 'Сохранить',
      markPaid: 'Оплачен', cancelOrder: 'Отменить заказ', close: 'Закрыть',
      askPaid: 'Заказ № {n} оплачен ({sum})?', askCancel: 'Отменить заказ № {n}?',
      pendAdd: 'Гость добавил — ждёт подтверждения', newLine: 'Добавил официант', willRemove: 'будет убрано',
      addDish: 'Добавить блюдо', search: 'Поиск…', chooseTable: 'Выберите стол', total: 'Итого',
      today: 'Сегодня', d7: '7 дней', d30: '30 дней', nOrders: 'Заказов', revenue: 'Выручка', avgCheck: 'Средний чек',
      open: 'Открыты', cancelled: 'Отменены', expired: 'Просрочены', from: 'С', to: 'По', show: 'Показать',
      revByDay: 'Выручка по дням', byHour: 'Заказы по часам', topDishes: 'Популярные блюда', perWaiter: 'По официантам', noData: 'Нет данных.',
      role: 'Роль', r_pending: 'Ожидает', r_waiter: 'Официант', r_owner: 'Владелец', active: 'Активен', saved: 'Сохранено',
      st_new: 'Новый', st_accepted: 'Принят', st_paid: 'Оплачен', st_cancelled: 'Отменён', st_expired: 'Просрочен',
      soundOn: '🔔 Нажмите, чтобы включить звук заказов', live: 'Онлайн', offline: 'Нет связи — повтор',
      waiter: 'Официант', all: 'Все', ownerLink: 'Кабинет владельца', staffLink: 'Кабинет официанта', paidOnly: 'Считаются только оплаченные заказы.',
      e_forbidden: 'Нет доступа.', e_expired: 'Заказ просрочен (30 мин).', e_closed: 'Заказ уже закрыт.', e_table_required: 'Выберите стол.',
      e_empty: 'В заказе не осталось блюд — отмените его.', e_pending_items: 'Есть неподтверждённые добавки.', e_not_accepted: 'Заказ ещё не подтверждён.',
      e_unavailable: 'Блюда нет в прайсе.', e_no_dishes: 'Добавьте блюдо.', e_too_many: 'Не больше 30 блюд в заказе.', e_self: 'Нельзя отключить самого себя.', e_network: 'Ошибка сети. Повторите.', e_bad_range: 'Неверный период (не больше 400 дней, «С» не позже «По»).', e_generic: 'Ошибка'
    }
  };

  function sget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  // opts: { page: 'staff' | 'owner', langs: ['vi', 'en'], ownerOnly: bool, onReady: function (ctx) }
  function start(opts) {
    var LS_LANG = 'tt_cab_lang_' + opts.page;
    var lang = sget(LS_LANG);
    if (opts.langs.indexOf(lang) < 0) lang = opts.langs[0];
    var sb = null, M = null, byId = {}, ctx = null, profile = null;

    function L(key, vars) {
      var s = (STR[lang] && STR[lang][key]) || STR.en[key] || key;
      if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
      return s;
    }

    function renderHead() {
      document.documentElement.lang = lang;
      document.title = 'The Tamarind Tree — ' + L(opts.page === 'owner' ? 'appOwner' : 'appStaff');
      $('cab-title').textContent = L(opts.page === 'owner' ? 'appOwner' : 'appStaff');
      $('cab-langs').innerHTML = opts.langs.map(function (l) {
        return '<button type="button" data-cab="lang" data-lang="' + l + '" aria-pressed="' + (l === lang) + '" title="' + esc(STR[l].langName) + '">' +
          l.toUpperCase() + '</button>';
      }).join('');
      var u = '';
      if (profile) {
        if (profile.role === 'owner') {
          u += opts.page === 'owner' ? '<a class="btn btn-sm" href="staff.html">' + esc(L('staffLink')) + '</a>'
            : '<a class="btn btn-sm" href="owner.html">' + esc(L('ownerLink')) + '</a>';
        }
        u += '<button class="btn btn-sm" type="button" data-cab="logout" title="' + esc(profile.email || '') + '">' + esc(L('logout')) + '</button>';
      }
      $('cab-user').innerHTML = u;
    }

    function msg(text, extraHtml) {
      $('app').removeAttribute('data-ready');
      $('app').innerHTML = '<div class="cab-msg"><p>' + esc(text) + '</p>' + (extraHtml || '') + '</div>';
    }

    // ---------- sign in / registration
    var authMode = 'login', authNote = '', authErr = '';
    function showAuth() {
      if (profile && ctx.stop) ctx.stop();
      profile = null;
      $('app').removeAttribute('data-ready');
      renderHead();
      var reg = authMode === 'register';
      $('app').innerHTML = '<form class="cab-auth" id="auth-form" novalidate>' +
        '<div class="cab-tabs" role="tablist">' +
        '<button type="button" class="chip" data-cab="mode" data-mode="login" aria-pressed="' + !reg + '">' + esc(L('login')) + '</button>' +
        '<button type="button" class="chip" data-cab="mode" data-mode="register" aria-pressed="' + reg + '">' + esc(L('register')) + '</button></div>' +
        (reg ? '<label>' + esc(L('name')) + '<input name="name" autocomplete="name" required maxlength="60"></label>' : '') +
        '<label>' + esc(L('email')) + '<input name="email" type="email" autocomplete="email" required></label>' +
        '<label>' + esc(L('password')) + '<input name="password" type="password" minlength="6" autocomplete="' +
        (reg ? 'new-password' : 'current-password') + '" required>' + (reg ? '<small>' + esc(L('pwHint')) + '</small>' : '') + '</label>' +
        (authErr ? '<p class="cab-err" role="alert">' + esc(authErr) + '</p>' : '') +
        (authNote ? '<p class="cab-note">' + esc(authNote) + '</p>' : '') +
        '<button class="btn btn-dark" type="submit">' + esc(L(reg ? 'register' : 'login')) + '</button></form>';
    }
    function onAuthSubmit(form) {
      var f = form.elements, email = f.email.value.trim(), pw = f.password.value;
      authErr = ''; authNote = '';
      var p = authMode === 'register'
        ? sb.auth.signUp({ email: email, password: pw, options: { data: { name: f.name.value.trim() } } })
        : sb.auth.signInWithPassword({ email: email, password: pw });
      form.querySelector('[type="submit"]').disabled = true;
      p.then(function (r) {
        if (r.error) { authErr = r.error.message; showAuth(); return; }
        if (!r.data.session) { authMode = 'login'; authNote = L('checkEmail'); showAuth(); return; }
        loadProfile();
      }, function (e) { authErr = e.message; showAuth(); });
    }

    function loadProfile() {
      msg(L('loading'));
      sb.auth.getUser().then(function (r) {
        var user = r.data && r.data.user;
        if (!user) { showAuth(); return null; }
        return sb.from('profiles').select('*').eq('id', user.id).maybeSingle().then(function (pr) {
          if (pr.error) throw pr.error;
          profile = pr.data || { id: user.id, email: user.email, role: 'pending', active: true, name: '' };
          renderHead();
          var again = '<button class="btn" type="button" data-cab="recheck">' + esc(L('refresh')) + '</button>';
          if (!profile.active) return msg(L('disabled'), again);
          if (profile.role === 'pending') return msg(L('pending'), again);
          if (opts.ownerOnly && profile.role !== 'owner') return msg(L('ownerOnly'), '<a class="btn" href="staff.html">' + esc(L('staffLink')) + '</a>');
          ctx.profile = profile;
          if (ctx.started) { if (ctx.resume) ctx.resume(); } else { ctx.started = true; opts.onReady(ctx); }
        });
      }).catch(function (e) {
        msg(L('e_generic') + ': ' + (e.message || e), '<button class="btn" type="button" data-cab="recheck">' + esc(L('refresh')) + '</button>');
      });
    }

    // ---------- helpers for the page scripts
    function rpc(name, args) {
      return sb.rpc(name, args || {}).then(function (r) {
        if (r.error) {
          var e = new Error(r.error.message);
          e.code = r.error.message;
          throw e;
        }
        return r.data;
      });
    }
    function errText(e) {
      var code = e && e.code;
      if (code && STR.en['e_' + code]) return L('e_' + code);
      if (e && /fetch|network/i.test(e.message || '')) return L('e_network');
      return L('e_generic') + ': ' + ((e && e.message) || e);
    }
    function dishName(id, v, fallback) {
      var it = byId[id], vv = null;
      if (it && v) vv = it.variants.filter(function (x) { return x.key === v; })[0];
      var n = it ? TT.t(it.name, lang) : (fallback || id);
      return { name: n, variant: v ? (vv ? TT.t(vv.label, lang) : v) : '' };
    }
    function money(k) { return TT.fmtVnd(+k || 0); }
    function time(iso) {
      return iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '';
    }
    function dateTime(iso) {
      return iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '';
    }
    // YYYY-MM-DD in Vietnam time, days back from today
    function day(back) {
      return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(Date.now() - (back || 0) * 864e5));
    }

    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cab]');
      if (!b) return;
      var a = b.getAttribute('data-cab');
      if (a === 'lang') {
        lang = b.getAttribute('data-lang');
        sset(LS_LANG, lang);
        ctx.lang = lang;
        renderHead();
        if (profile && ctx.render && $('app').getAttribute('data-ready')) ctx.render();
        else if (!profile && sb) showAuth();
      } else if (a === 'logout') {
        sb.auth.signOut().then(showAuth, showAuth);
      } else if (a === 'mode') {
        authMode = b.getAttribute('data-mode'); authErr = ''; authNote = '';
        showAuth();
      } else if (a === 'recheck') {
        loadProfile();
      }
    });
    document.addEventListener('submit', function (e) {
      if (e.target.id !== 'auth-form') return;
      e.preventDefault();
      onAuthSubmit(e.target);
    });

    ctx = { L: L, lang: lang, esc: esc, rpc: rpc, errText: errText, dishName: dishName, money: money, time: time,
      dateTime: dateTime, day: day, $: $, items: [], render: null };

    renderHead();
    msg(L('loading'));
    TT.loadAll().then(function (m) {
      M = m;
      M.items.forEach(function (it) { byId[it.id] = it; });
      ctx.items = M.items;
      ctx.sections = M.sections;
      var c = M.config;
      if (!c.supabaseUrl || !c.supabaseAnonKey) return msg(L('notConfigured'));
      if (!window.supabase || !window.supabase.createClient) return msg(L('libFail'));
      sb = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tt-cabinet-auth' }
      });
      ctx.sb = sb;
      sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') showAuth(); });
      return sb.auth.getSession().then(function (r) {
        if (r.data && r.data.session) loadProfile(); else showAuth();
      });
    }).catch(function (e) {
      console.error(e);
      msg(L('e_generic') + ': ' + e.message);
    });
  }

  window.CAB = { start: start };
})();
