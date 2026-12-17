(function () {
  'use strict';

  var API = (window.AXIOM && window.AXIOM.API_URL) || '';
  var TOKEN_KEY = 'axiom_token';
  var page = document.body.getAttribute('data-page');
  var nf = new Intl.NumberFormat('ru-RU');

  var SHAPES = [
    '30,105 55,35 190,25 215,100',
    '25,90 120,25 215,50 200,115 50,120',
    '40,110 40,40 210,30 190,115',
    '35,95 90,30 200,45 215,105 120,120'
  ];

  /* ---------- утилиты ---------- */

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function dash(v) { return v === undefined || v === null || v === '' ? '—' : String(v); }
  function money(n) { n = Number(n); return isFinite(n) && n > 0 ? nf.format(Math.round(n)) + ' ₽' : '—'; }
  function area(n) { n = Number(n); return isFinite(n) && n > 0 ? nf.format(n) + ' сот.' : '—'; }
  function perSot(p) { var a = Number(p.area), pr = Number(p.price); return a > 0 && pr > 0 ? money(pr / a) : '—'; }
  function dateRu(v) {
    var d = new Date(v);
    return isNaN(d) ? dash(v) : d.toLocaleDateString('ru-RU');
  }
  function safeUrl(u) { return /^https:\/\//i.test(String(u || '')) ? String(u) : ''; }

  function post(action, payload) {
    var body = JSON.stringify(Object.assign({ action: action }, payload || {}));
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body })
      .then(function (r) { return r.json(); })
      .then(unwrap);
  }
  function get(action) {
    return fetch(API + '?action=' + encodeURIComponent(action))
      .then(function (r) { return r.json(); })
      .then(unwrap);
  }
  function unwrap(d) {
    if (!d || !d.ok) {
      var err = new Error((d && d.error) || 'Ошибка. Попробуйте позже');
      err.code = (d && d.code) || '';
      throw err;
    }
    return d.data;
  }

  /* ---------- телефон: поле сразу начинается с +7 ---------- */

  function phoneFormat(v) {
    if (/^\+\d/.test(v) && !/^\+7/.test(v)) return v; // другая страна: не переделываем
    var d = v.replace(/^\s*\+\s*7/, '').replace(/\D/g, '');
    if (d.length > 10 && /^[78]/.test(d)) d = d.slice(1); // вставили 8 990… или 7 990…
    d = d.slice(0, 10);
    var out = '+7 ' + d.slice(0, 3);
    if (d.length > 3) out += ' ' + d.slice(3, 6);
    if (d.length > 6) out += '-' + d.slice(6, 8);
    if (d.length > 8) out += '-' + d.slice(8);
    return out;
  }
  function phoneFull(v) {
    var n = String(v).replace(/\D/g, '').length;
    return /^\s*\+7/.test(v) ? n === 11 : n >= 11 && n <= 15;
  }
  function phoneCheck(el) { el.setCustomValidity(phoneFull(el.value) ? '' : 'Введите номер телефона полностью'); }
  function phoneSetup(el) {
    if (el.dataset.phone) return;
    el.dataset.phone = '1';
    var v = el.value ? phoneFormat(el.value) : '+7 ';
    if (!el.value) el.defaultValue = v; // чтобы +7 оставалось и после очистки формы
    el.value = v;
    phoneCheck(el);
  }
  function initPhones() {
    var sel = 'input[type="tel"]';
    function scan() { document.querySelectorAll(sel).forEach(phoneSetup); }
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true }); // поля в окнах
    document.addEventListener('input', function (e) {
      var el = e.target;
      if (!el.matches || !el.matches(sel)) return;
      var v = el.value, caret = el.selectionStart, out = phoneFormat(v);
      if (out !== v) {
        var atEnd = caret >= v.length, digits = v.slice(0, caret).replace(/\D/g, '').length;
        el.value = out;
        if (!atEnd) {
          var i = 0;
          while (i < out.length && digits > 0) { if (/\d/.test(out.charAt(i))) digits--; i++; }
          el.setSelectionRange(Math.max(i, 3), Math.max(i, 3));
        }
      }
      phoneCheck(el);
    });
    document.addEventListener('reset', function (e) {
      setTimeout(function () { e.target.querySelectorAll(sel).forEach(phoneCheck); }, 0);
    });
  }

  /* ---------- админ: ссылка в меню (права всё равно проверяет скрипт таблицы) ---------- */

  function setAdmin(on) { try { if (on) localStorage.setItem('axiom_admin', '1'); else localStorage.removeItem('axiom_admin'); } catch (e) { /* приватный режим */ } }
  function initAdminLink() {
    var on = false;
    try { on = localStorage.getItem('axiom_admin') === '1'; } catch (e) { /* приватный режим */ }
    var menu = document.querySelector('.side-user .menu-group');
    if (!on || !menu || menu.querySelector('.admin-link')) return;
    var a = document.createElement('a');
    a.href = 'admin.html'; a.className = 'admin-link';
    a.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>Управление';
    menu.insertBefore(a, menu.firstChild);
  }

  /* ---------- розничные и оптовые продажи ---------- */

  var WHOLESALE_PLOT = 'Оптовая покупка: от 10 участков';
  function initModes() {
    var btns = document.querySelectorAll('[data-mode]');
    var select = document.querySelector('#request-form select[name="plot"]');
    function set(mode) {
      btns.forEach(function (b) {
        var on = b.dataset.mode === mode;
        b.classList.toggle('active', on); b.setAttribute('aria-selected', on);
      });
      document.querySelectorAll('[data-mode-box]').forEach(function (el) { el.hidden = el.dataset.modeBox !== mode; });
      if (select) {
        var opt = select.querySelector('[data-wholesale]');
        if (mode === 'wholesale') {
          if (!opt) { opt = new Option(WHOLESALE_PLOT); opt.setAttribute('data-wholesale', ''); select.add(opt); }
          select.value = WHOLESALE_PLOT;
        } else if (opt) { opt.remove(); }
      }
      try { localStorage.setItem('axiom_mode', mode); } catch (e) { /* приватный режим */ }
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { set(b.dataset.mode); }); });
    var saved = 'retail';
    try { saved = localStorage.getItem('axiom_mode') || saved; } catch (e) { /* приватный режим */ }
    // ссылка на объект или на карту всегда открывает розницу
    if (saved === 'wholesale' && !location.search && location.hash !== '#map') set('wholesale');
  }

  function setText(sel, val) { var el = document.querySelector(sel); if (el) el.textContent = val; }

  /* ---------- форма заявки ---------- */

  function initRequestForm() {
    var form = document.getElementById('request-form');
    if (!form) return;
    var msg = document.createElement('p');
    msg.setAttribute('role', 'status');
    msg.style.cssText = 'font-size:15px;min-height:1.4em;margin:0';
    form.appendChild(msg);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!API) { msg.textContent = 'Заявки заработают после подключения таблицы.'; return; }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; msg.textContent = 'Отправляем…';
      post('request', { name: form.name.value, phone: form.phone.value, plot: form.plot.value })
        .then(function () { form.reset(); msg.textContent = 'Заявка принята. Мы свяжемся с вами.'; })
        .catch(function (err) { msg.textContent = err.message; })
        .then(function () { btn.disabled = false; });
    });
  }

  /* ---------- вход ---------- */

  function initLogin() {
    var form = document.getElementById('login-form');
    var err = document.getElementById('login-error');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!API) { location.href = 'cabinet.html'; return; } // демо без бэкенда
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; err.style.display = 'none';
      post('login', { login: form.login.value, password: form.password.value })
        .then(function (d) { localStorage.setItem(TOKEN_KEY, d.token); setAdmin(d.is_admin); location.href = 'cabinet.html'; })
        .catch(function (ex) {
          if (ex.code === 'NEED_VERIFY') { location.href = 'register.html?step=code&email=' + encodeURIComponent(form.login.value.trim()); return; }
          err.textContent = ex.message; err.style.display = 'block'; btn.disabled = false;
        });
    });
  }

  /* ---------- регистрация ---------- */

  var REF_KEY = 'axiom_ref';
  function cleanRef(v) { v = String(v || '').trim(); return /^[A-Za-z0-9]{4,20}$/.test(v) ? v : ''; }

  function initRegister() {
    var reg = document.getElementById('register-form');
    var ver = document.getElementById('verify-form');
    if (!reg || !ver) return;
    var regErr = document.getElementById('register-error');
    var verErr = document.getElementById('verify-error');
    var verOk = document.getElementById('verify-ok');
    var email = '';

    function show(el, text) { el.textContent = text; el.style.display = text ? 'block' : 'none'; }
    function toCode(addr) {
      email = addr;
      document.getElementById('verify-email').textContent = addr;
      reg.hidden = true; ver.hidden = false;
      ver.code.focus();
    }
    function busy(btn, on, text) { btn.disabled = on; if (text) btn.textContent = text; }

    var qs = new URLSearchParams(location.search);
    var ref = cleanRef(qs.get('ref'));
    try { if (ref) localStorage.setItem(REF_KEY, ref); else ref = cleanRef(localStorage.getItem(REF_KEY)); } catch (e) { /* приватный режим */ }
    var noInvite = document.getElementById('no-invite');
    if (!ref && qs.get('step') !== 'code') { reg.hidden = true; noInvite.hidden = false; return; }
    if (qs.get('step') === 'code' && qs.get('email')) {
      toCode(qs.get('email'));
      show(verOk, 'Почта ещё не подтверждена. Введите код из письма или запросите новый.');
    }

    if (!API) {
      show(regErr, 'Регистрация заработает после подключения таблицы.');
      reg.querySelector('button[type="submit"]').disabled = true;
      return;
    }

    reg.addEventListener('submit', function (e) {
      e.preventDefault();
      show(regErr, '');
      var f = reg, pass = f.password.value;
      if (!f.name.value.trim()) return show(regErr, 'Укажите имя');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) return show(regErr, 'Укажите корректный email');
      if (!phoneFull(f.phone.value)) return show(regErr, 'Укажите телефон полностью');
      if (pass.length < 8) return show(regErr, 'Пароль должен быть не короче 8 символов');
      if (pass !== f.password2.value) return show(regErr, 'Пароли не совпадают');
      if (!f.consent.checked) return show(regErr, 'Нужно согласие на обработку персональных данных');
      var btn = f.querySelector('button[type="submit"]');
      busy(btn, true, 'Отправляем код…');
      post('register', { ref: ref, name: f.name.value, email: f.email.value, phone: f.phone.value, password: pass, consent: true })
        .then(function (d) { f.password.value = ''; f.password2.value = ''; toCode(d.email); show(verOk, ''); })
        .catch(function (ex) { show(regErr, ex.message); })
        .then(function () { busy(btn, false, 'Зарегистрироваться'); });
    });

    ver.addEventListener('submit', function (e) {
      e.preventDefault();
      show(verErr, ''); show(verOk, '');
      var code = ver.code.value.replace(/\D/g, '');
      if (code.length !== 6) return show(verErr, 'Введите 6 цифр из письма');
      var btn = ver.querySelector('button[type="submit"]');
      busy(btn, true, 'Проверяем…');
      post('verify', { email: email, code: code })
        .then(function (d) { localStorage.setItem(TOKEN_KEY, d.token); location.href = 'cabinet.html'; })
        .catch(function (ex) { show(verErr, ex.message); busy(btn, false, 'Подтвердить'); });
    });

    var resend = document.getElementById('resend-btn');
    resend.addEventListener('click', function () {
      show(verErr, ''); show(verOk, '');
      busy(resend, true, 'Отправляем…');
      post('resend', { email: email })
        .then(function () { show(verOk, 'Новый код отправлен. Проверьте почту.'); })
        .catch(function (ex) { show(verErr, ex.message); })
        .then(function () { setTimeout(function () { busy(resend, false, 'Отправить код ещё раз'); }, 3000); });
    });
  }

  /* ---------- кабинет ---------- */

  function statusTone(st) {
    st = String(st || '');
    if (/Закреплён|Сделка|Выплачен/i.test(st)) return 'ok';
    if (/Отклон/i.test(st)) return 'bad';
    if (/истёк|истек/i.test(st)) return 'off';
    return '';
  }
  function statusHtml(st) {
    var t = statusTone(st);
    return '<span class="status"' + (t ? ' data-tone="' + t + '"' : '') + '>' + esc(dash(st)) + '</span>';
  }
  function todayIso() {
    var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }

  var STAGES = ['Новый', 'Показ проведён', 'Бронь', 'Сделка', 'Отказ'];
  var TYPES = [['retail', 'Розничный — 20%'], ['wholesale', 'Оптовый — 10%']];
  var STATES = { wait: ['Ждёт подтверждения', ''], ok: ['К выплате', 'ok'], paid: ['Выплачено', 'off'] };

  function rub(n) { return nf.format(Math.round(n || 0)) + ' ₽'; }
  function options(list, cur) {
    return list.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(t) + '</option>';
    }).join('');
  }
  function stateHtml(st) {
    var s = STATES[st];
    return s ? '<span class="status"' + (s[1] ? ' data-tone="' + s[1] + '"' : '') + '>' + s[0] + '</span>' : '—';
  }
  function sumValue(v) { return String(v || '').replace(/\s/g, ''); }
  function checkDeal(stage, sum) {
    if (sum && !/^\d{1,10}$/.test(sum)) return 'Сумму сделки укажите числом в рублях';
    if (stage === 'Сделка' && !Number(sum)) return 'Укажите сумму сделки';
    return '';
  }

  function initCabinet() {
    document.querySelectorAll('a[href="login.html"]').forEach(function (a) {
      if (/Выйти/.test(a.textContent)) a.addEventListener('click', function () { localStorage.removeItem(TOKEN_KEY); setAdmin(false); });
    });
    var cfg = window.AXIOM || {};
    var form = document.getElementById('add-client');
    var errBox = form.querySelector('.login-error');
    var topErr = document.getElementById('cab-error');
    var submit = form.querySelector('button[type="submit"]');
    var body = document.getElementById('clients-body');
    var data = null, drafts = {};

    // объектов может быть несколько: храним одной строкой через «; »
    function plotList(v) { return String(v || '').split('; ').filter(Boolean); }
    function plotChecks(selected) {
      var names = (cfg.OBJECTS || []).concat('Другой объект');
      selected.forEach(function (n) { if (names.indexOf(n) === -1) names.push(n); });   // снятые с сайта не теряем
      return names.map(function (n) {
        return '<label class="check"><input type="checkbox" data-plot value="' + esc(n) + '"' + (selected.indexOf(n) !== -1 ? ' checked' : '') + '><span>' + esc(n) + '</span></label>';
      }).join('');
    }
    function picked(box) { return Array.prototype.map.call(box.querySelectorAll('[data-plot]:checked'), function (c) { return c.value; }).join('; '); }
    document.getElementById('plot-pick').innerHTML = plotChecks([]);
    form.stage.innerHTML = options(STAGES, 'Новый');
    form.investor_type.innerHTML = options(TYPES, 'retail');
    form.show_date.max = todayIso();

    var tabs = document.querySelectorAll('[data-tab]');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        tabs.forEach(function (x) {
          var on = x === t;
          x.classList.toggle('active', on); x.setAttribute('aria-selected', on);
          document.getElementById('tab-' + x.dataset.tab).hidden = !on;
        });
      });
    });

    function fail(text) { topErr.textContent = text; topErr.style.display = 'block'; }
    function formError(text) { errBox.textContent = text; errBox.style.display = text ? 'block' : 'none'; }

    if (!API) { submit.disabled = true; fail('Кабинет заработает после подключения таблицы.'); return; }
    var token = localStorage.getItem(TOKEN_KEY);
    if (!token) { location.href = 'login.html'; return; }

    function logoutIfSession(ex) {
      if (/Сесси/.test(ex.message)) { localStorage.removeItem(TOKEN_KEY); location.href = 'login.html'; return true; }
      return false;
    }

    function renderTotals() {
      var sums = { clients: { ok: 0, wait: 0, paid: 0 }, refs: { ok: 0, wait: 0, paid: 0 } };
      data.clients.forEach(function (c) { if (c.state) sums.clients[c.state] += Number(c.reward) || 0; });
      data.referrals.forEach(function (r) { if (r.state) sums.refs[r.state] += Number(r.bonus) || 0; });
      ['ok', 'wait', 'paid'].forEach(function (k) {
        document.querySelector('[data-sum="' + k + '"]').textContent = rub(sums.clients[k] + sums.refs[k]);
        document.querySelector('[data-split="' + k + '"]').innerHTML =
          '<div>По клиентам <b>' + rub(sums.clients[k]) + '</b></div><div>По рефералам <b>' + rub(sums.refs[k]) + '</b></div>';
      });
    }

    function clientRow(c) {
      var d = drafts[c.id] || c;
      var off = c.locked ? ' disabled' : '';
      var who = c.client_phone || '';
      var plots = plotList(c.plot).map(function (n) { return '<small>• ' + esc(n) + '</small>'; }).join('');
      var fix = c.status + (c.expires && c.stage !== 'Сделка' && c.status !== 'Освобождён' ? ', до ' + dateRu(c.expires) : '');
      return '<tr data-id="' + esc(c.id) + '"><td><b>' + esc(dash(c.client_name)) + '</b><small>' + esc(who) + '</small>' + plots + '<small>' + esc(fix) + '</small>' +
        (c.locked ? '' : '<button type="button" class="link-u obj-edit" data-objects>Изменить объекты</button>') + '</td>' +
        '<td><select data-k="stage" aria-label="Статус клиента"' + off + '>' + options(STAGES, d.stage) + '</select></td>' +
        '<td class="n"><input data-k="deal_sum" class="deal-sum" inputmode="numeric" maxlength="13" aria-label="Сумма сделки" placeholder="—" value="' + esc(d.deal_sum) + '"' + off + '></td>' +
        '<td><select data-k="investor_type" aria-label="Тип клиента"' + off + '>' + options(TYPES, d.investor_type) + '</select></td>' +
        '<td class="n"><b>' + (c.reward ? rub(c.reward) : '—') + '</b></td>' +
        '<td>' + stateHtml(c.state) + (c.locked ? '' : '<button type="button" class="btn btn-accent btn-small deal-save" data-save' + (drafts[c.id] ? '' : ' hidden') + '>Сохранить</button>') + '</td></tr>';
    }

    function renderClients() {
      body.innerHTML = data.clients.length ? data.clients.map(clientRow).join('')
        : '<tr><td colspan="6" class="muted-line">Клиентов пока нет. Добавьте первого в форме выше.</td></tr>';
      document.getElementById('clients-count').textContent = data.clients.length;
    }

    function renderRefs() {
      document.getElementById('refs-body').innerHTML = data.referrals.length ? data.referrals.map(function (r) {
        return '<tr><td><b>' + esc(dash(r.name)) + '</b>' + (r.since ? '<small>с ' + esc(dateRu(r.since)) + '</small>' : '') + '</td><td class="n">' + esc(r.deals) +
          '</td><td class="n">' + (r.first_sum ? rub(r.first_sum) : '—') + '</td><td class="n"><b>' + (r.bonus ? rub(r.bonus) : '—') +
          '</b></td><td>' + (r.state ? stateHtml(r.state) : 'Сделок пока нет') + '</td></tr>';
      }).join('') : '<tr><td colspan="5" class="muted-line">По вашей ссылке пока никто не зарегистрировался.</td></tr>';
      document.getElementById('refs-count').textContent = data.referrals.length;
    }

    function renderInvite(me) {
      var field = document.getElementById('invite-link'), btn = document.getElementById('invite-copy');
      var code = cleanRef(me.profile && me.profile.ref_code);
      if (!code) { field.value = 'Ссылка появится после обновления скрипта таблицы'; return; }
      field.value = new URL('welcome.html?ref=' + code, location.href).href;
      btn.disabled = false;
      btn.onclick = function () {
        function manual() { field.focus(); field.select(); toast('Выделил ссылку — скопируйте её'); }
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(field.value).then(function () { toast('Ссылка скопирована'); }, manual);
        else manual();
      };
    }

    function render(me) {
      setText('#user-name', dash(me.profile.name));
      setAdmin(me.is_admin); initAdminLink();
      renderInvite(me);
      document.querySelector('[data-fix-days]').textContent = me.fix_days || 90;
      // старый скрипт таблицы не знает сделок: не показываем нули вместо настоящих сумм
      if (!me.referrals) {
        submit.disabled = true;
        body.innerHTML = document.getElementById('refs-body').innerHTML = '';
        fail('Кабинет обновляется: сделки и выплаты появятся после обновления скрипта таблицы.');
        return;
      }
      data = me;
      renderClients(); renderRefs(); renderTotals();
    }

    function load() {
      return post('me', { token: token }).then(render).catch(function (ex) { if (!logoutIfSession(ex)) fail(ex.message); });
    }
    load();

    // правки в строке копятся до «Сохранить»
    function onEdit(e) {
      var k = e.target.dataset.k;
      if (!k) return;
      var tr = e.target.closest('tr'), id = tr.dataset.id;
      var c = data.clients.filter(function (x) { return String(x.id) === id; })[0];
      drafts[id] = drafts[id] || { stage: c.stage, deal_sum: c.deal_sum, investor_type: c.investor_type };
      drafts[id][k] = e.target.value;
      tr.querySelector('[data-save]').hidden = false;
    }
    body.addEventListener('input', onEdit);
    body.addEventListener('change', onEdit);
    function editObjects(id) {
      var c = data.clients.filter(function (x) { return String(x.id) === id; })[0];
      var m = openModal('<h2>Объекты клиента</h2><p class="muted-line">' + esc(c.client_name) + '</p><form class="fix-form"><div class="obj-list">' + plotChecks(plotList(c.plot)) +
        '</div><button type="submit" class="btn btn-accent">Сохранить</button></form>', 'modal-sm');
      var f = m.querySelector('form');
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var plot = picked(f), btn = f.querySelector('[type="submit"]');
        if (!plot) return toast('Отметьте хотя бы один объект');
        btn.disabled = true;
        post('update_deal', { token: token, id: id, stage: c.stage, deal_sum: sumValue(c.deal_sum), investor_type: c.investor_type, plot: plot })
          .then(function (row) {
            data.clients = data.clients.map(function (x) { return String(x.id) === id ? row : x; });
            closeModal(); renderClients(); renderTotals();
            toast(row.plot === plot ? 'Сохранено' : 'Объекты не сохранились: обновите скрипт таблицы');
          })
          .catch(function (ex) { if (!logoutIfSession(ex)) { toast(ex.message); btn.disabled = false; } });
      });
    }
    body.addEventListener('click', function (e) {
      var obj = e.target.closest('[data-objects]');
      if (obj) return editObjects(obj.closest('tr').dataset.id);
      var btn = e.target.closest('[data-save]');
      if (!btn) return;
      var id = btn.closest('tr').dataset.id, d = drafts[id];
      if (!d) return;
      var sum = sumValue(d.deal_sum), bad = checkDeal(d.stage, sum);
      if (bad) return toast(bad);
      btn.disabled = true; btn.textContent = 'Сохраняем…';
      post('update_deal', { token: token, id: id, stage: d.stage, deal_sum: sum, investor_type: d.investor_type })
        .then(function (row) {
          delete drafts[id];
          data.clients = data.clients.map(function (x) { return String(x.id) === id ? row : x; });
          renderClients(); renderTotals();
          toast('Сохранено');
        })
        .catch(function (ex) { if (!logoutIfSession(ex)) { toast(ex.message); btn.disabled = false; btn.textContent = 'Сохранить'; } });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault(); formError('');
      var sum = sumValue(form.deal_sum.value);
      if (!form.client_name.value.trim()) return formError('Укажите имя клиента');
      if (!phoneFull(form.client_phone.value)) return formError('Укажите телефон клиента полностью');
      var plot = picked(form);
      if (!plot) return formError('Отметьте хотя бы один объект');
      var bad = checkDeal(form.stage.value, sum);
      if (bad) return formError(bad);
      if (!form.consent.checked) return formError('Подтвердите согласие клиента на передачу данных');
      submit.disabled = true; submit.textContent = 'Добавляем…';
      post('fix_client', { token: token, client_name: form.client_name.value, client_phone: form.client_phone.value, plot: plot,
        stage: form.stage.value, deal_sum: sum, investor_type: form.investor_type.value, show_date: form.show_date.value,
        comment: form.comment.value, consent: true })
        .then(function (d) {
          form.reset();
          toast('Клиент закреплён до ' + dateRu(d.expires) + '. Ждите подтверждения менеджера');
          return load();
        })
        .catch(function (ex) { if (!logoutIfSession(ex)) formError(ex.message); })
        .then(function () { submit.disabled = false; submit.textContent = 'Добавить клиента'; });
    });
  }

  /* ---------- галерея фото ---------- */

  function initGallery() {
    var g = document.querySelector('[data-gallery]');
    if (!g) return;
    var img = g.querySelector('[data-gallery-img]');
    var count = g.querySelector('[data-gallery-count]');
    var thumbs = Array.prototype.slice.call(g.querySelectorAll('.thumb'));
    if (!img || !thumbs.length) return;
    var cur = 0;
    function show(i) {
      cur = (i + thumbs.length) % thumbs.length;
      var t = thumbs[cur].querySelector('img');
      img.src = t.src; img.alt = t.alt;
      thumbs.forEach(function (b, k) { b.classList.toggle('active', k === cur); });
      if (count) count.textContent = (cur + 1) + ' / ' + thumbs.length;
      thumbs[cur].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    thumbs.forEach(function (b, k) { b.addEventListener('click', function () { show(k); }); });
    var prev = g.querySelector('[data-gallery-prev]'), next = g.querySelector('[data-gallery-next]');
    if (prev) prev.addEventListener('click', function () { show(cur - 1); });
    if (next) next.addEventListener('click', function () { show(cur + 1); });
    g.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') show(cur - 1);
      if (e.key === 'ArrowRight') show(cur + 1);
    });
  }

  /* ---------- окно, уведомление ---------- */

  var lastFocus = null;
  function closeModal() {
    var m = document.querySelector('.modal');
    if (!m) return;
    m.remove();
    document.body.classList.remove('no-scroll');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function openModal(html, cls) {
    closeModal();
    lastFocus = document.activeElement;
    var m = document.createElement('div');
    m.className = 'modal' + (cls ? ' ' + cls : '');
    m.innerHTML = '<div class="modal-box" role="dialog" aria-modal="true">' +
      '<button type="button" class="modal-close" aria-label="Закрыть"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      html + '</div>';
    m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('.modal-close') || e.target.closest('[data-close]')) closeModal(); });
    document.body.appendChild(m);
    document.body.classList.add('no-scroll');
    m.querySelector('.modal-close').focus();
    return m;
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  var toastTimer;
  function toast(text) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  /* ---------- избранное (хранится в браузере) ---------- */

  var FAV_KEY = 'axiom_favs';
  function favs() { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch (e) { return []; } }
  function isFav(k) { return favs().indexOf(k) !== -1; }
  function toggleFav(k) {
    var f = favs(), i = f.indexOf(k);
    if (i === -1) f.push(k); else f.splice(i, 1);
    try { localStorage.setItem(FAV_KEY, JSON.stringify(f)); } catch (e) { /* приватный режим */ }
    return i === -1;
  }
  // ключ участка для избранного и подборок: «plot-2.html» или «object.html?id=…»
  function pageKey(href) {
    var parts = String(href || '').split('#')[0].split('?');
    var name = parts[0].split('/').pop() || 'plot.html';
    return name === 'object.html' ? name + '?' + (parts[1] || '') : name;
  }
  function cardKey(card) { var a = card.querySelector('.plot-link'); return a ? pageKey(a.getAttribute('href')) : ''; }

  function paintFavs() {
    document.querySelectorAll('.plot').forEach(function (card) {
      var b = card.querySelector('.fav'), on = isFav(cardKey(card));
      if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Убрать из избранного' : 'Добавить в избранное'); }
    });
  }

  /* ---------- главная: поиск, сортировка, избранное, карта ---------- */

  function priceOf(card) {
    var n = parseInt((card.querySelector('.price') || {}).textContent.replace(/\D/g, ''), 10);
    return isFinite(n) && n > 0 ? n : Infinity;
  }

  // карточка без данных (цена или площадь не заполнены) скрывается, когда задан этот фильтр
  function inRange(raw, min, max) {
    if (min === undefined && max === undefined) return true;
    var v = parseFloat(raw);
    return isFinite(v) && (min === undefined || v >= min) && (max === undefined || v <= max);
  }

  // листание фото прямо в каталоге: стрелки, точки, свайп
  function initCardSliders(box) {
    box.querySelectorAll('[data-photos]').forEach(function (el) {
      var list = el.dataset.photos.split(','), img = el.querySelector('img'), cur = 0, startX = null, swiped = false;
      if (!img || list.length < 2) return;
      el.insertAdjacentHTML('beforeend',
        '<button type="button" class="slide l" data-step="-1" aria-label="Предыдущее фото"><svg class="i" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>' +
        '<button type="button" class="slide r" data-step="1" aria-label="Следующее фото"><svg class="i" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>' +
        '<span class="dots" aria-hidden="true">' + list.map(function (x, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</span>');
      var dots = el.querySelectorAll('.dots i');
      function step(d) {
        cur = (cur + d + list.length) % list.length;
        img.src = list[cur];
        dots.forEach(function (x, i) { x.classList.toggle('on', i === cur); });
      }
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-step]');
        if (b || swiped) { e.preventDefault(); e.stopPropagation(); }
        if (b) step(Number(b.dataset.step));
        swiped = false;
      });
      el.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; swiped = false; }, { passive: true });
      el.addEventListener('touchend', function (e) {
        var dx = e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 40) { swiped = true; step(dx < 0 ? 1 : -1); }
      });
    });
  }

  function initHomeUi() {
    var box = document.getElementById('plots');
    if (!box) return;
    var cards = Array.prototype.slice.call(box.querySelectorAll('.plot'));
    cards.forEach(function (c, i) { c.dataset.order = i; });
    var state = { q: '', sort: 'default' };
    var filters = document.getElementById('filters');
    var range = {};
    var empty = document.createElement('p');
    empty.className = 'empty-note'; empty.hidden = true;
    box.after(empty);

    function apply() {
      var list = cards.slice();
      if (state.sort === 'cheap') list.sort(function (a, b) { return priceOf(a) - priceOf(b); });
      else if (state.sort === 'dear') list.sort(function (a, b) { var pa = priceOf(a), pb = priceOf(b); return (pb === Infinity ? -1 : pb) - (pa === Infinity ? -1 : pa); });
      else list.sort(function (a, b) { return a.dataset.order - b.dataset.order; });
      var shown = 0;
      list.forEach(function (c) {
        var text = (c.querySelector('h3').textContent + ' ' + (c.querySelector('.plot-loc') || {}).textContent).toLowerCase();
        var ok = text.indexOf(state.q) !== -1 && (state.sort !== 'fav' || isFav(cardKey(c))) &&
          inRange(c.dataset.price, range.priceMin, range.priceMax) && inRange(c.dataset.area, range.areaMin, range.areaMax);
        c.hidden = !ok; if (ok) shown++;
        box.appendChild(c);
      });
      empty.hidden = shown > 0;
      empty.textContent = state.sort === 'fav' && !state.q ? 'В избранном пока пусто. Нажмите ♡ на карточке, чтобы добавить объект.' : 'Ничего не найдено. Измените запрос или фильтры.';
    }

    var search = document.querySelector('.search input');
    if (search) search.addEventListener('input', function () { state.q = search.value.trim().toLowerCase(); apply(); });

    // фильтры по цене и площади участка
    var filterBtn = document.querySelector('[data-filter-btn]');
    if (filters && filterBtn) {
      var badge = filterBtn.querySelector('.filter-count');
      var read = function () {
        var n = 0;
        range = {};
        Array.prototype.forEach.call(filters.querySelectorAll('input'), function (i) {
          var v = parseFloat(i.value);
          if (isFinite(v)) { range[i.name] = v; n++; }
        });
        badge.hidden = !n; badge.textContent = n;
        apply();
      };
      filterBtn.addEventListener('click', function () {
        filters.hidden = !filters.hidden; filterBtn.setAttribute('aria-expanded', !filters.hidden);
      });
      filters.addEventListener('input', read);
      filters.addEventListener('reset', function () { setTimeout(read, 0); });
      filters.addEventListener('submit', function (e) { e.preventDefault(); });
    }

    initCardSliders(box);

    box.addEventListener('click', function (e) {
      var b = e.target.closest('.fav');
      if (!b) {
        var soon = e.target.closest('[data-soon]');
        if (soon) { e.preventDefault(); toast('Этот объект скоро появится на сайте'); }
        return;
      }
      e.preventDefault(); e.stopPropagation();
      var on = toggleFav(cardKey(b.closest('.plot')));
      paintFavs();
      toast(on ? 'Добавлено в избранное' : 'Убрано из избранного');
      if (state.sort === 'fav') apply();
    });
    paintFavs();

    // сортировка
    var sortBtn = document.querySelector('[data-sort-btn]');
    var SORTS = { 'default': 'Актуальные', cheap: 'Сначала дешевле', dear: 'Сначала дороже', fav: 'Избранное' };
    if (sortBtn) {
      var menu = document.createElement('div');
      menu.className = 'dropdown'; menu.hidden = true; menu.setAttribute('role', 'menu');
      menu.innerHTML = Object.keys(SORTS).map(function (k) { return '<button type="button" role="menuitemradio" data-sort="' + k + '">' + SORTS[k] + '</button>'; }).join('');
      sortBtn.parentNode.insertBefore(menu, sortBtn.nextSibling);
      var label = sortBtn.querySelector('[data-sort-label]');
      function paintMenu() { menu.querySelectorAll('[data-sort]').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.sort === state.sort); }); }
      paintMenu();
      sortBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        menu.hidden = !menu.hidden; sortBtn.setAttribute('aria-expanded', !menu.hidden);
        var r = sortBtn.getBoundingClientRect(), pr = sortBtn.offsetParent.getBoundingClientRect();
        menu.style.left = (r.left - pr.left) + 'px'; menu.style.top = (r.bottom - pr.top + 8) + 'px';
      });
      menu.addEventListener('click', function (e) {
        var b = e.target.closest('[data-sort]'); if (!b) return;
        state.sort = b.dataset.sort; label.textContent = SORTS[state.sort];
        menu.hidden = true; sortBtn.setAttribute('aria-expanded', false);
        paintMenu(); apply();
      });
      document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target)) { menu.hidden = true; sortBtn.setAttribute('aria-expanded', false); } });
    }

    // карта
    function openMap() {
      var rows = cards.map(function (c) {
        var link = safeUrl(c.dataset.map), name = c.querySelector('h3').textContent;
        var where = c.dataset.address || (c.querySelector('.plot-loc') || {}).textContent || '';
        return '<li><div><strong>' + esc(name) + '</strong><small>' + esc(where) + '</small></div>' +
          (link ? '<a class="btn btn-line" href="' + esc(link) + '" target="_blank" rel="noopener">Открыть карту</a>' : '<span class="muted-line">Адрес уточняется</span>') + '</li>';
      }).join('');
      openModal('<h2>Объекты на карте</h2><p class="muted-line">Карта откроется в Яндекс.Картах в новой вкладке.</p><ul class="map-list">' + rows + '</ul>');
    }
    document.querySelectorAll('[data-open-map]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); openMap(); }); });
    if (location.hash === '#map') openMap();
    window.addEventListener('hashchange', function () { if (location.hash === '#map') openMap(); });

    // выбор объекта в форме по ссылке ?plot=
    var want = new URLSearchParams(location.search).get('plot');
    var sel = document.querySelector('#request-form select[name="plot"]');
    if (want && sel) Array.prototype.forEach.call(sel.options, function (o) { if (o.dataset.page === want) sel.value = o.value; });
  }

  /* ---------- страница объекта: контакты, поделиться, избранное, вкладки ---------- */

  function contactsHtml() {
    var c = (window.AXIOM && window.AXIOM.CONTACTS) || {};
    var any = c.phone || c.email || c.telegram || c.whatsapp || c.max;
    var rows = [];
    if (!any) {
      rows.push('<li><span>Телефон</span><strong>[ТЕЛЕФОН]</strong></li>', '<li><span>Почта</span><strong>[EMAIL]</strong></li>');
    } else {
      if (c.phone) rows.push('<li><span>Телефон</span><a href="tel:' + esc(String(c.phone).replace(/[^\d+]/g, '')) + '">' + esc(c.phone) + '</a></li>');
      if (c.email) rows.push('<li><span>Почта</span><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a></li>');
      if (safeUrl(c.telegram)) rows.push('<li><span>Telegram</span><a href="' + esc(c.telegram) + '" target="_blank" rel="noopener">Написать в Telegram</a></li>');
      if (safeUrl(c.max)) rows.push('<li><span>MAX</span><a href="' + esc(c.max) + '" target="_blank" rel="noopener">Написать в MAX</a></li>');
      if (safeUrl(c.whatsapp)) rows.push('<li><span>WhatsApp</span><a href="' + esc(c.whatsapp) + '" target="_blank" rel="noopener">Написать в WhatsApp</a></li>');
    }
    var name = c.manager || '[ИМЯ МЕНЕДЖЕРА]';
    return '<h2>Контакты</h2>' +
      '<div class="seller"><div class="avatar">' + (c.photo ? '<img src="' + esc(c.photo) + '" alt="">' : esc(String(c.manager || 'ИМ').trim().charAt(0).toUpperCase())) + '</div><div><strong>' + esc(name) +
      '</strong><small>' + esc(c.role || (c.manager ? '' : '[ДОЛЖНОСТЬ]')) + '</small></div></div>' +
      '<ul class="contact-list">' + rows.join('') + '</ul>' +
      '<a href="' + esc(requestHref()) + '" class="btn btn-accent btn-block">Оставить заявку</a>';
  }

  function requestHref() { return 'index.html?plot=' + encodeURIComponent(document.body.dataset.key || '') + '#request'; }

  function initPlotUi() {
    var key = document.body.dataset.key || pageKey(location.pathname);
    document.querySelectorAll('[data-request]').forEach(function (a) { a.href = requestHref(); });
    document.querySelectorAll('[data-contacts]').forEach(function (b) { b.addEventListener('click', function () { openModal(contactsHtml(), 'modal-sm'); }); });

    var share = document.querySelector('[data-share]');
    if (share) share.addEventListener('click', function () {
      var url = location.href.split('#')[0], title = document.title;
      if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(function () { toast('Ссылка скопирована'); }, function () { promptCopy(url); });
      } else promptCopy(url);
    });
    function promptCopy(url) {
      var m = openModal('<h2>Поделиться</h2><p class="muted-line">Скопируйте ссылку на объект:</p><input class="copy-field" readonly value="' + esc(url) + '">', 'modal-sm');
      var f = m.querySelector('.copy-field'); f.focus(); f.select();
    }

    var fav = document.querySelector('[data-fav]');
    if (fav) {
      var label = fav.querySelector('span');
      var paint = function () { var on = isFav(key); fav.classList.toggle('on', on); fav.setAttribute('aria-pressed', on); if (label) label.textContent = on ? 'В избранном' : 'Избранное'; };
      paint();
      fav.addEventListener('click', function () { var on = toggleFav(key); paint(); toast(on ? 'Добавлено в избранное' : 'Убрано из избранного'); });
    }

    // вкладки подсвечиваются по разделу на экране
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.subtab'));
    var secs = tabs.map(function (t) { return document.querySelector(t.getAttribute('href')); });
    function setTab(i) { tabs.forEach(function (t, k) { t.classList.toggle('active', k === i); }); }
    var lock = 0;
    tabs.forEach(function (t, i) { t.addEventListener('click', function () { setTab(i); lock = Date.now() + 1200; }); });
    function onScroll() {
      if (Date.now() < lock || !secs.every(Boolean)) return;
      var line = window.innerHeight * 0.35, cur = 0;
      secs.forEach(function (s, i) { if (s.offsetParent && s.getBoundingClientRect().top <= line) cur = i; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        secs.forEach(function (s, i) { if (s.offsetParent && s.getBoundingClientRect().top < window.innerHeight) cur = Math.max(cur, i); });
      }
      setTab(cur);
    }
    var ticking = false;
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; onScroll(); }); } }, { passive: true });

    // полноэкранный просмотр фото
    var main = document.querySelector('[data-gallery-img]');
    if (main) {
      main.style.cursor = 'zoom-in';
      main.addEventListener('click', function () {
        var thumbs = Array.prototype.slice.call(document.querySelectorAll('[data-gallery] .thumb img'));
        var cur = Math.max(0, thumbs.findIndex(function (t) { return t.src === main.src; }));
        var m = openModal('<img class="lightbox-img" alt=""><span class="gallery-count"></span>' +
          '<button type="button" class="arrow l" aria-label="Предыдущее фото"><svg class="i" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>' +
          '<button type="button" class="arrow r" aria-label="Следующее фото"><svg class="i" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>', 'modal-photo');
        var img = m.querySelector('.lightbox-img'), cnt = m.querySelector('.gallery-count');
        function show(i) { cur = (i + thumbs.length) % thumbs.length; img.src = thumbs[cur].src; img.alt = thumbs[cur].alt; cnt.textContent = (cur + 1) + ' / ' + thumbs.length; }
        m.querySelector('.arrow.l').addEventListener('click', function () { show(cur - 1); });
        m.querySelector('.arrow.r').addEventListener('click', function () { show(cur + 1); });
        m.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });
        show(cur);
      });
    }
  }

  /* ---------- запуск ---------- */

  if (page === 'plot') { initGallery(); initPlotUi(); }
  if (page === 'home') { initHomeUi(); initRequestForm(); initModes(); }
  if (page === 'login') initLogin();
  if (page === 'register') initRegister();
  // общее для selections.js
  window.AxiomUI = { favs: favs, toggleFav: toggleFav, esc: esc, openModal: openModal, closeModal: closeModal, toast: toast, initCardSliders: initCardSliders };

  initAdminLink();
  if (!API) return;
  initPhones();
  if (page === 'cabinet') initCabinet();
})();
