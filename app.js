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

  /* ---------- каталог на главной ---------- */

  function plotCard(p, i) {
    var photo = safeUrl(p.photo_url);
    var inner = photo
      ? '<img src="' + esc(photo) + '" alt="' + esc(p.name) + '">'
      : '<svg class="shape" viewBox="0 0 240 140" aria-hidden="true"><polygon points="' + SHAPES[i % 4] +
        '" fill="rgba(238,242,236,.08)" stroke="#9db8aa" stroke-width="2" stroke-linejoin="round"/></svg>';
    var tags = [p.category, p.vri].filter(Boolean).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
    return '<article class="plot"><a href="plot.html?id=' + encodeURIComponent(p.id) + '" class="plot-link">' +
      '<div class="plot-photo">' + inner +
      (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '') + '</div>' +
      '<div class="plot-loc">' + esc(dash(p.location)) + '</div>' +
      '<h3>' + esc(p.name) + '</h3>' +
      '<div class="plot-meta"><span>' + esc(perSot(p)) + ' за сотку</span><span>' + esc(area(p.area)) + '</span></div>' +
      '<div class="tags">' + tags + '</div>' +
      '<div class="price">' + esc(money(p.price)) + '</div></a></article>';
  }

  function initCatalog() {
    var box = document.getElementById('plots-grid') || document.getElementById('plots');
    var select = document.querySelector('#request-form select[name="plot"]');
    var count = document.querySelector('.tab small');
    get('plots').then(function (plots) {
      if (box) box.innerHTML = plots.map(plotCard).join('');
      if (count) count.textContent = plots.length;
      if (select) select.innerHTML = plots.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('');
      var search = document.querySelector('.search input');
      if (search) search.addEventListener('input', function () {
        var q = search.value.trim().toLowerCase();
        box.innerHTML = plots.filter(function (p) { return String(p.name).toLowerCase().indexOf(q) !== -1 || String(p.location).toLowerCase().indexOf(q) !== -1; }).map(plotCard).join('');
      });
    }).catch(function () { /* оставляем статичную вёрстку */ });
  }

  /* ---------- страница участка ---------- */

  var KV = {
    'Категория земель': 'category', 'Вид использования': 'vri', 'Форма участка': 'shape', 'Рельеф': 'relief',
    'Подъезд': 'road', 'Ограждение': 'fence', 'Электричество': 'comm_electric', 'Газ': 'comm_gas',
    'Водоснабжение': 'comm_water', 'Канализация': 'comm_sewer', 'Оформление': 'contract',
    'Сумма в договоре': 'contract_sum', 'Адрес': 'address', 'Район': 'district'
  };

  function setText(sel, val) { var el = document.querySelector(sel); if (el) el.textContent = val; }
  function tagsHtml(list) {
    var items = list.filter(Boolean);
    return items.length ? items.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') : '<span class="tag">—</span>';
  }

  function initPlot() {
    var id = new URLSearchParams(location.search).get('id');
    get('plots').then(function (plots) {
      var i = plots.findIndex(function (p) { return String(p.id) === String(id); });
      var p = plots[i >= 0 ? i : 0];
      if (!p) return;
      document.title = p.name + ' — Axiom Crim';
      setText('[data-f="name"]', p.name);
      setText('.crumbs b', p.name);
      var tags = document.querySelector('[data-f="tags"]');
      if (tags) tags.innerHTML = tagsHtml([p.category, p.vri]);
      setText('[data-f="price"]', money(p.price));
      setText('[data-f="price2"]', money(p.price));
      setText('[data-f="persot"]', perSot(p));
      setText('[data-f="persot2"]', perSot(p));
      setText('[data-f="area"]', area(p.area));
      setText('[data-f="area2"]', area(p.area));
      setText('[data-f="cadastral"]', dash(p.cadastral));
      setText('[data-f="comment"]', dash(p.comment));
      setText('[data-f="description"]', dash(p.description));
      setText('[data-f="manager"]', dash(p.manager));
      setText('[data-f="manager_role"]', dash(p.manager_role));
      setText('[data-f="avatar"]', p.manager ? String(p.manager).trim().charAt(0).toUpperCase() : '—');
      setText('[data-f="date"]', p.date ? dateRu(p.date) : '—');
      var pay = document.querySelector('[data-f="payment"]');
      if (pay) pay.innerHTML = tagsHtml(String(p.payment || '').split(',').map(function (s) { return s.trim(); }));
      var docs = document.querySelector('[data-f="docs"]');
      if (docs) {
        var u = safeUrl(p.docs_url);
        if (u) { docs.href = u; docs.target = '_blank'; docs.rel = 'noopener'; docs.textContent = u; } else { docs.removeAttribute('href'); docs.textContent = 'Документы будут добавлены позже'; }
      }
      document.querySelectorAll('.kv').forEach(function (kv) {
        kv.querySelectorAll('div').forEach(function (row) {
          var dt = row.querySelector('dt'), dd = row.querySelector('dd');
          if (dt && dd && KV[dt.textContent.trim()]) dd.textContent = dash(p[KV[dt.textContent.trim()]]);
        });
      });
      var photo = safeUrl(p.photo_url), main = document.querySelector('.gallery-main');
      if (main && photo) { main.innerHTML = '<img src="' + esc(photo) + '" alt="' + esc(p.name) + '" style="width:100%;height:100%;object-fit:cover;border-radius:14px">'; }
      var similar = document.querySelector('.similar');
      if (similar) similar.innerHTML = plots.filter(function (x) { return x !== p; }).slice(0, 3).map(function (x) {
        return '<a href="plot.html?id=' + encodeURIComponent(x.id) + '"><div class="sim-photo"></div><div><strong>' + esc(x.name) +
          '</strong><small>' + esc(money(x.price)) + ' · ' + esc(area(x.area)) + '</small></div></a>';
      }).join('');
    }).catch(function () { /* статичные плейсхолдеры остаются */ });
  }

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
        .then(function (d) { localStorage.setItem(TOKEN_KEY, d.token); location.href = 'cabinet.html'; })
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
      if (!/^[+\d][\d\s()\-]{5,}$/.test(f.phone.value.trim())) return show(regErr, 'Укажите телефон');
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

  function initCabinet() {
    document.querySelectorAll('a[href="login.html"]').forEach(function (a) {
      if (/Выйти/.test(a.textContent)) a.addEventListener('click', function () { localStorage.removeItem(TOKEN_KEY); });
    });
    var cfg = window.AXIOM || {};
    var reward = document.querySelector('[data-reward]');
    if (reward && cfg.AGENT_REWARD) reward.textContent = cfg.AGENT_REWARD;
    var fixBtn = document.querySelector('[data-fix-open]');
    if (!API) { if (fixBtn) fixBtn.addEventListener('click', function () { toast('Фиксация заработает после подключения таблицы'); }); return; }
    var token = localStorage.getItem(TOKEN_KEY);
    if (!token) { location.href = 'login.html'; return; }
    var plots = [];

    function logoutIfSession(ex) {
      if (/Сесси/.test(ex.message)) { localStorage.removeItem(TOKEN_KEY); location.href = 'login.html'; return true; }
      return false;
    }
    function plotName(id) { var p = plots.filter(function (x) { return String(x.id) === String(id); })[0]; return p ? p.name : dash(id); }

    function renderInvite(me) {
      var field = document.getElementById('invite-link'), btn = document.getElementById('invite-copy'), count = document.getElementById('invite-count');
      if (!field) return;
      var code = cleanRef(me.profile && me.profile.ref_code);
      if (!code) { field.value = 'Ссылка появится после обновления скрипта таблицы'; return; }
      field.value = new URL('welcome.html?ref=' + code, location.href).href;
      btn.disabled = false;
      btn.onclick = function () {
        function manual() { field.focus(); field.select(); toast('Выделил ссылку — скопируйте её'); }
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(field.value).then(function () { toast('Ссылка скопирована'); }, manual);
        else manual();
      };
      var list = me.invited || [];
      count.textContent = list.length ? 'Приглашено вами: ' + list.length + ' — ' + list.join(', ') : 'По вашей ссылке пока никто не зарегистрировался.';
    }

    function render(me) {
      renderInvite(me);
      setText('#user-name', dash(me.profile.name));
      var stats = document.querySelectorAll('.stat strong');
      if (stats[0]) stats[0].textContent = dash(me.profile.status);
      if (stats[1]) stats[1].textContent = me.profile.plot_id ? plotName(me.profile.plot_id) : '—';
      if (stats[2]) stats[2].textContent = dash(me.profile.manager);
      document.getElementById('requests-body').innerHTML = me.requests.length ? me.requests.map(function (r) {
        return '<tr><td>' + esc(dateRu(r.date)) + '</td><td>' + esc(plotName(r.plot_id)) + '</td><td>' + esc(money(r.amount)) +
          '</td><td>' + statusHtml(r.status) + '</td></tr>';
      }).join('') : '<tr><td colspan="4" style="color:var(--muted)">Заявок пока нет. Оставьте заявку на главной странице.</td></tr>';
      var days = document.querySelector('[data-fix-days]');
      if (days && me.fix_days) days.textContent = me.fix_days;
      var cl = me.clients || [];
      document.getElementById('clients-body').innerHTML = cl.length ? cl.map(function (c) {
        var rw = c.reward ? money(c.reward) + (c.reward_status ? ' · ' + c.reward_status : '') : (c.reward_status || '—');
        return '<tr><td>' + esc(dash(c.client_name)) + '</td><td>' + esc(dash(c.client_phone)) + '</td><td>' + esc(dash(c.plot)) +
          '</td><td>' + esc(c.show_date ? dateRu(c.show_date) : '—') + '</td><td>' + statusHtml(c.status) +
          '</td><td>' + esc(c.expires ? dateRu(c.expires) : '—') + '</td><td>' + esc(rw) + '</td></tr>';
      }).join('') : '<tr><td colspan="7" style="color:var(--muted)">Закреплённых клиентов пока нет. Нажмите «Закрепить клиента».</td></tr>';
    }

    function load() {
      return post('me', { token: token }).then(render).catch(function (ex) { if (!logoutIfSession(ex)) toast(ex.message); });
    }

    get('plots').then(function (p) { plots = p || []; }).catch(function () {}).then(load);

    function openFix() {
      var objs = (cfg.OBJECTS || []).map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('');
      var m = openModal('<h2>Закрепить клиента</h2>' +
        '<form class="fix-form" novalidate>' +
        '<div class="login-error" role="alert"></div>' +
        '<label class="field">Имя клиента<input name="client_name" maxlength="80" autocomplete="off" required></label>' +
        '<label class="field">Телефон клиента<input name="client_phone" type="tel" maxlength="30" placeholder="+7" autocomplete="off" required></label>' +
        '<div class="row2"><label class="field">Объект<select name="plot" required><option value="">Выберите</option>' + objs +
        '<option>Другой объект (укажу в комментарии)</option></select></label>' +
        '<label class="field">Дата показа<input name="show_date" type="date" required max="' + todayIso() + '" value="' + todayIso() + '"></label></div>' +
        '<label class="field">Комментарий<textarea name="comment" maxlength="300" placeholder="Что смотрел клиент, его пожелания"></textarea></label>' +
        '<label class="check"><input type="checkbox" name="consent"><span>Клиент согласен на передачу своих данных Axiom Crim для связи по объекту</span></label>' +
        '<button type="submit" class="btn btn-accent">Закрепить</button>' +
        '</form>');
      var f = m.querySelector('form'), err = f.querySelector('.login-error');
      function bad(t) { err.textContent = t; err.style.display = 'block'; }
      f.client_name.focus();
      f.addEventListener('submit', function (e) {
        e.preventDefault(); err.style.display = 'none';
        if (!f.client_name.value.trim()) return bad('Укажите имя клиента');
        if (f.client_phone.value.replace(/\D/g, '').length < 10) return bad('Укажите телефон клиента полностью');
        if (!f.plot.value) return bad('Выберите объект');
        if (!f.show_date.value) return bad('Укажите дату показа');
        if (!f.consent.checked) return bad('Подтвердите согласие клиента на передачу данных');
        var btn = f.querySelector('button[type="submit"]');
        btn.disabled = true; btn.textContent = 'Закрепляем…';
        post('fix_client', { token: token, client_name: f.client_name.value, client_phone: f.client_phone.value, plot: f.plot.value,
          show_date: f.show_date.value, comment: f.comment.value, consent: true })
          .then(function (d) {
            closeModal();
            toast('Клиент закреплён до ' + dateRu(d.expires) + '. Ждите подтверждения менеджера');
            load();
          })
          .catch(function (ex) { if (!logoutIfSession(ex)) { bad(ex.message); btn.disabled = false; btn.textContent = 'Закрепить'; } });
      });
    }
    if (fixBtn) fixBtn.addEventListener('click', openFix);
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
  function pageKey(href) { return String(href || '').split('#')[0].split('?')[0].split('/').pop() || 'plot.html'; }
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
      '<div class="seller"><div class="avatar">' + esc(c.manager ? c.manager.trim().charAt(0).toUpperCase() : 'ИМ') + '</div><div><strong>' + esc(name) +
      '</strong><small>' + esc(c.role || (c.manager ? '' : '[ДОЛЖНОСТЬ]')) + '</small></div></div>' +
      '<ul class="contact-list">' + rows.join('') + '</ul>' +
      '<a href="' + esc(requestHref()) + '" class="btn btn-accent btn-block">Оставить заявку</a>';
  }

  function requestHref() { return 'index.html?plot=' + encodeURIComponent(pageKey(location.pathname)) + '#request'; }

  function initPlotUi() {
    var key = pageKey(location.pathname);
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
  if (page === 'home') { initHomeUi(); initRequestForm(); }
  if (page === 'login') initLogin();
  if (page === 'register') initRegister();
  // общее для selections.js
  window.AxiomUI = { favs: favs, toggleFav: toggleFav, esc: esc, openModal: openModal, closeModal: closeModal, toast: toast, initCardSliders: initCardSliders };

  if (!API) return;
  // Каталог на главной статичный: карточки и страницы объектов собраны вручную и богаче листа plots.
  // Чтобы снова брать каталог из таблицы, верните здесь вызов initCatalog().
  // Страница объекта берёт данные из таблицы только по ссылке с ?id=, иначе остаётся статичной.
  if (page === 'plot' && new URLSearchParams(location.search).get('id')) initPlot();
  if (page === 'cabinet') initCabinet();
})();
