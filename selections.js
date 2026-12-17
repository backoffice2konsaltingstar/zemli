// Подборки: агент собирает объекты под клиента и отправляет ссылку.
// Подборки агента хранятся в его браузере. Вся подборка зашита в саму ссылку (после #),
// поэтому клиенту она открывается без сервера и без входа.
(function () {
  'use strict';
  var UI = window.AxiomUI, OBJ = window.AXIOM_OBJECTS || {};
  var esc = UI.esc, page = document.body.dataset.page;
  var KEY = 'axiom_selections', AGENT_KEY = 'axiom_agent';
  var BOX_ICON = '<svg class="i" viewBox="0 0 24 24"><path d="M4 8h16v12H4zM3 4h18v4H3zM12 17v-6M9.5 13.5L12 11l2.5 2.5"/></svg>';

  function read(k, def) { try { return JSON.parse(localStorage.getItem(k)) || def; } catch (e) { return def; } }
  function write(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { UI.toast('Браузер не даёт сохранить (приватный режим?)'); return false; }
  }
  function all() { var l = read(KEY, []); return Array.isArray(l) ? l : []; }
  function find(id) { return all().filter(function (s) { return s.id === id; })[0]; }
  function create(title) {
    var l = all(), s = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: title, items: [] };
    l.unshift(s); write(KEY, l); return s;
  }
  function toggle(id, key) {
    var l = all(), added = false;
    l.forEach(function (s) {
      if (s.id !== id) return;
      var i = s.items.indexOf(key);
      if (i === -1) { s.items.push(key); added = true; } else s.items.splice(i, 1);
    });
    write(KEY, l); return added;
  }
  function remove(id) { write(KEY, all().filter(function (s) { return s.id !== id; })); }
  function known(key) { return Object.prototype.hasOwnProperty.call(OBJ, key); }
  function plural(n) {
    var a = n % 10, b = n % 100;
    return n + ' ' + (a === 1 && b !== 11 ? 'объект' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'объекта' : 'объектов');
  }

  // подробности участка из полных данных каталога
  function full(key) {
    var D = window.AxiomData;
    return D.objects.filter(function (o) { return D.keyOf(o) === key; })[0];
  }
  function details(key) {
    var D = window.AxiomData, o = full(key);
    if (!o) return { per: '', list: [] };
    return { per: D.rub(o.price / (Number(o.area) || 6)) + ' за сотку', lead: o.lead,
      list: [['Площадь', D.sotok(o)], ['Назначение', o.use]].concat(D.utilities(o)).filter(function (x) { return x[1]; }) };
  }
  function kv(rows) { return '<dl class="kv">' + rows.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>'; }

  // ---------- ссылка для клиента ----------
  function encode(data) {
    var bytes = new TextEncoder().encode(JSON.stringify(data)), bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(str) {
    try {
      var bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); })));
    } catch (e) { return null; }
  }
  function linkFor(s, agent, shareId) {
    var data = { t: s.title, n: agent.name, p: agent.phone, o: s.items.filter(known) };
    if (shareId) data.s = shareId;
    if (agent.hide) data.h = agent.hide;   // a — адрес и карта, d — описание, c — контакты
    return new URL('share.html', location.href).href + '#' + encode(data);
  }

  // ---------- запросы к скрипту таблицы (аналитика подборок) ----------
  var API = (window.AXIOM || {}).API_URL || '';
  function call(action, payload) {
    var body = Object.assign({ action: action, token: localStorage.getItem('axiom_token') }, payload);
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (!d.ok) throw new Error(d.error); return d.data; });
  }
  function duration(sec) {
    sec = Math.round(sec);
    return sec < 60 ? sec + ' сек' : Math.floor(sec / 60) + ' мин' + (sec % 60 ? ' ' + sec % 60 + ' сек' : '');
  }

  function showReport(s) {
    var m = UI.openModal('<h2>Аналитика: ' + esc(s.title) + '</h2><div class="an-body"><p class="muted-line">Загружаем…</p></div>', 'modal-wide');
    var body = m.querySelector('.an-body');
    call('share_report', { sel_id: s.id }).then(function (r) {
      if (!r.visits.length) {
        body.innerHTML = '<p class="muted-line">' + (r.sent ? 'Клиент ещё не открывал ссылку.' : 'По этой подборке пока нет данных. Нажмите «Отправить ссылку» и отправьте клиенту новую ссылку.') + '</p>';
        return;
      }
      var total = r.visits.reduce(function (a, v) { return a + v.seconds; }, 0);
      var max = Math.max.apply(null, r.objects.map(function (o) { return o.s; }).concat(1));
      var seen = r.objects.map(function (o) { return o.key; });
      var rows = r.objects.concat(s.items.filter(function (k) { return seen.indexOf(k) === -1; }).map(function (k) { return { key: k, s: 0, n: 0 }; }));
      body.innerHTML =
        '<dl class="sh-stats"><div><dt>Визитов</dt><dd>' + r.visits.length + '</dd></div><div><dt>Всего времени</dt><dd>' + duration(total) + '</dd></div>' +
        '<div><dt>Последний раз</dt><dd>' + esc(new Date(r.visits[0].first).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) + '</dd></div></dl>' +
        '<ul class="an-list">' + rows.map(function (x, i) {
          var o = OBJ[x.key]; if (!o) return '';
          return '<li><img src="' + esc(o.photos[0]) + '" alt=""><div><strong>' + esc(o.name) + '</strong>' + (i === 0 && x.s ? '<em>Больше всего интереса</em>' : '') +
            '<span class="an-bar"><i style="width:' + Math.round(x.s / max * 100) + '%"></i></span>' +
            '<small>' + (x.s || x.n ? duration(x.s) + ' · открывали подробности: ' + x.n : 'не смотрели') + '</small></div></li>';
        }).join('') + '</ul>' +
        '<h3>Визиты</h3><ul class="an-visits">' + r.visits.slice(0, 15).map(function (v) {
          return '<li><span>' + esc(new Date(v.first).toLocaleString('ru-RU')) + '</span><b>' + duration(v.seconds) + '</b></li>';
        }).join('') + '</ul>';
    }).catch(function (x) {
      body.innerHTML = '<p class="muted-line">' + (x.message === 'Неизвестное действие' ? 'Аналитика заработает после обновления скрипта таблицы.' : 'Не получилось загрузить: ' + esc(x.message)) + '</p>';
    });
  }

  // ---------- что клиент смотрит: считаем секунды по участкам ----------
  // Свои просмотры агента не считаются: в его браузере есть вход в кабинет.
  function track(shareId, root, keys) {
    if (!API || localStorage.getItem('axiom_token')) return;
    var store = 'axiom_view_' + shareId, state;
    try { state = JSON.parse(sessionStorage.getItem(store)); } catch (e) { /* первый визит */ }
    state = state || { visitor: Date.now().toString(36) + Math.random().toString(36).slice(2, 10), objects: {} };
    var opened = null, hover = null, active = Date.now(), changed = true;
    function item(k) { return state.objects[k] || (state.objects[k] = { s: 0, n: 0 }); }
    ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) {
      window.addEventListener(ev, function () { active = Date.now(); }, { passive: true, capture: true });
    });
    root.addEventListener('pointerover', function (e) {
      var card = e.pointerType === 'mouse' && e.target.closest('.sh-card'); hover = card ? card.dataset.i : null;
    });
    root.addEventListener('click', function (e) {
      var more = e.target.closest('[data-more]'); if (!more) return;
      opened = more.dataset.more; item(keys[opened]).n++; changed = true;
    });
    function visible(card) {
      var r = card.getBoundingClientRect();
      return Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) > Math.min(r.height, window.innerHeight) * 0.6;
    }
    setInterval(function () {
      if (document.hidden || Date.now() - active > 60000) return;   // вкладка свёрнута или человек отошёл
      var now = [];
      if (document.querySelector('.modal.modal-wide')) now = [opened];
      else if (hover !== null) now = [hover];
      else Array.prototype.forEach.call(root.querySelectorAll('.sh-card'), function (c) { if (visible(c)) now.push(c.dataset.i); });
      now.forEach(function (i) { if (keys[i]) { item(keys[i]).s += 1 / now.length; changed = true; } });
      try { sessionStorage.setItem(store, JSON.stringify(state)); } catch (e) { /* приватный режим */ }
    }, 1000);
    function send() {
      if (!changed) return;
      changed = false;
      var body = JSON.stringify({ action: 'view', id: shareId, visitor: state.visitor, objects: state.objects });
      // text/plain и no-cors: Apps Script принимает, а страница может закрыться, не дожидаясь ответа
      fetch(API, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body }).catch(function () { changed = true; });
    }
    setTimeout(send, 3000);
    setInterval(send, 15000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) send(); });
    window.addEventListener('pagehide', send);
  }

  // ---------- окно «Добавить в подборку» ----------
  function openAdd(key) {
    var o = OBJ[key];
    var m = UI.openModal('<h2>Добавить в подборку</h2>' +
      '<div class="sel-preview"><img src="' + esc(o.photos[0]) + '" alt=""><div><small>' + esc(o.location) + '</small><strong>' + esc(o.name) +
      '</strong><span>Участок ' + esc(o.area) + '</span><b>' + esc(o.price) + '</b></div></div>' +
      '<form class="sel-new"><input class="copy-field" name="title" maxlength="80" placeholder="Название новой подборки" aria-label="Название новой подборки" required>' +
      '<button type="submit" class="btn btn-accent btn-small">Создать</button></form>' +
      '<div class="sel-list"></div>' +
      '<a class="link-u" href="selections.html">Мои подборки</a>', 'modal-sm');
    var list = m.querySelector('.sel-list');
    function paint() {
      var l = all();
      list.innerHTML = l.length ? l.map(function (s) {
        var on = s.items.indexOf(key) !== -1;
        return '<button type="button" class="sel-row' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-id="' + esc(s.id) + '"><span><strong>' + esc(s.title) +
          '</strong><small>' + plural(s.items.length) + '</small></span><em>' + (on ? '✓ Добавлен' : 'Добавить') + '</em></button>';
      }).join('') : '<p class="muted-line">Создайте первую подборку: соберите подходящие участки в одном месте, чтобы отправить их клиенту.</p>';
    }
    paint();
    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-id]'); if (!b) return;
      UI.toast(toggle(b.dataset.id, key) ? 'Добавлено в подборку' : 'Убрано из подборки');
      paint();
    });
    m.querySelector('.sel-new').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = e.target.title.value.trim(); if (!title) return;
      toggle(create(title).id, key);
      e.target.reset(); paint(); UI.toast('Подборка создана, участок добавлен');
    });
  }

  // кнопка на карточках каталога
  function initCards() {
    document.querySelectorAll('#plots .plot').forEach(function (card) {
      var a = card.querySelector('.plot-link'), photo = card.querySelector('.plot-photo');
      var key = a && a.getAttribute('href');
      if (!photo || !known(key)) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'sel-add'; b.innerHTML = BOX_ICON;
      b.setAttribute('aria-label', 'Добавить в подборку'); b.title = 'Добавить в подборку';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openAdd(key); });
      photo.appendChild(b);
    });
  }

  // кнопка на странице участка
  function initPlotButton() {
    var key = document.body.dataset.key;
    var row = document.querySelector('.actions2');
    if (!row || !known(key)) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'action action-wide'; b.innerHTML = BOX_ICON + '<span>В подборку</span>';
    b.addEventListener('click', function () { openAdd(key); });
    row.appendChild(b);
  }

  // ---------- страница «Мои подборки» ----------
  function initList() {
    var root = document.getElementById('selections');

    function paint() {
      var l = all();
      if (!l.length) {
        root.innerHTML = '<div class="sel-empty">' + BOX_ICON + '<h2>Соберите первую подборку</h2><p>Подборка — витрина участков для клиента: он видит участки и цены, но не видит контакты продавца.</p>' +
          '<button type="button" class="btn btn-accent" data-new>Создать подборку</button></div>';
        return;
      }
      root.innerHTML = l.map(function (s) {
        var items = s.items.filter(known);
        return '<section class="panel" data-sel="' + esc(s.id) + '"><div class="panel-head"><div><h2>' + esc(s.title) + '</h2><p class="sub">' + plural(items.length) + '</p></div>' +
          '<div class="sel-actions"><button type="button" class="btn btn-accent btn-small" data-pdf' + (items.length ? '' : ' disabled') + '>Сформировать PDF</button>' +
          '<button type="button" class="btn btn-line btn-small" data-send' + (items.length ? '' : ' disabled') + '>Отправить ссылку</button>' +
          '<button type="button" class="btn btn-line btn-small" data-report>Аналитика</button>' +
          '<button type="button" class="btn btn-line btn-small" data-rename>Переименовать</button>' +
          '<button type="button" class="btn btn-line btn-small" data-delete>Удалить</button></div></div>' +
          (items.length ? '<ul class="sel-cards">' + items.map(function (k) {
            var o = OBJ[k], d = details(k);
            return '<li><a class="sel-photo" href="' + esc(k) + '"><img src="' + esc(o.photos[0]) + '" alt="' + esc(o.name) + '"></a>' +
              '<div class="sel-info"><div class="plot-loc">' + esc(o.location) + ' · ' + esc(o.address) + '</div><h3><a href="' + esc(k) + '">' + esc(o.name) + '</a></h3>' +
              '<div class="sel-price"><b>' + esc(o.price) + '</b><span>' + esc(d.per) + '</span></div>' + (d.lead ? '<p class="desc">' + esc(d.lead) + '</p>' : '') + kv(d.list) +
              '<div class="sel-foot"><label class="check"><input type="checkbox" data-pick="' + esc(k) + '" checked><span>Включить в PDF</span></label>' +
              '<span class="sel-actions"><button type="button" class="btn btn-line btn-small" data-up="' + esc(k) + '">Выше</button>' +
              '<button type="button" class="btn btn-line btn-small" data-remove="' + esc(k) + '">Убрать</button></span></div></div></li>';
          }).join('') + '</ul>' : '<p class="muted-line">Пока пусто. Откройте <a class="link-u" href="index.html">каталог</a> и нажмите значок подборки на карточке участка.</p>') +
          '</section>';
      }).join('');
    }

    function askTitle(heading, value, done) {
      var m = UI.openModal('<h2>' + heading + '</h2><form class="fix-form"><label class="field">Название<input name="title" maxlength="80" placeholder="Например, Участки у моря для Анны" required></label>' +
        '<button type="submit" class="btn btn-accent">Сохранить</button></form>', 'modal-sm');
      var f = m.querySelector('form');
      f.title.value = value; f.title.focus();
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = f.title.value.trim(); if (!v) return;
        UI.closeModal(); done(v); paint();
      });
    }

    function send(s) {
      var agent = read(AGENT_KEY, {});
      var m = UI.openModal('<h2>Отправить клиенту</h2><p class="muted-line">Клиент увидит участки, цены и ваши контакты. Название подборки он тоже увидит.</p>' +
        '<form class="fix-form"><label class="field">Ваше имя<input name="agent" maxlength="60" autocomplete="name" required></label>' +
        '<label class="field">Ваш телефон<input name="phone" type="tel" maxlength="20" autocomplete="tel" placeholder="+7" required></label>' +
        '<fieldset class="sel-show"><legend>Что видно по ссылке</legend>' + [['a', 'Адрес и карта'], ['d', 'Описание участков'], ['c', 'Мои контакты']].map(function (x) {
          return '<label class="check"><input type="checkbox" data-show="' + x[0] + '"' + (String(agent.hide || '').indexOf(x[0]) === -1 ? ' checked' : '') + '><span>' + x[1] + '</span></label>';
        }).join('') + '</fieldset>' +
        '<button type="submit" class="btn btn-accent">Получить ссылку</button></form><div class="sel-result" hidden></div>', 'modal-sm');
      var f = m.querySelector('form'), out = m.querySelector('.sel-result');
      f.agent.value = agent.name || ''; f.phone.value = agent.phone || '';
      f.addEventListener('input', function () { out.hidden = true; });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var a = { name: f.agent.value.trim(), phone: f.phone.value.trim() };
        if (!a.name || a.phone.replace(/\D/g, '').length < 10) { UI.toast('Укажите имя и телефон полностью'); return; }
        a.hide = Array.prototype.map.call(f.querySelectorAll('[data-show]:not(:checked)'), function (c) { return c.dataset.show; }).join('');
        write(AGENT_KEY, a);
        out.innerHTML = '<p class="muted-line">Готовим ссылку…</p>'; out.hidden = false;
        var created = API ? call('share_create', { sel_id: s.id, title: s.title, items: s.items.filter(known) }) : Promise.reject();
        created.then(function (d) { return d.id; }, function () { return ''; }).then(function (shareId) {
        var url = linkFor(s, a, shareId), text = 'Подборка участков: ' + s.title;
        out.innerHTML = '<input class="copy-field" readonly aria-label="Ссылка на подборку" value="' + esc(url) + '">' +
          '<button type="button" class="btn btn-accent" data-copy>Скопировать ссылку</button>' +
          '<div class="actions2"><a class="btn btn-line" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(text + '\n' + url) + '">WhatsApp</a>' +
          '<a class="btn btn-line" target="_blank" rel="noopener" href="https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text) + '">Telegram</a></div>' +
          '<a class="link-u" target="_blank" href="' + esc(url) + '">Посмотреть, как увидит клиент</a>' +
          '<p class="muted-line">' + (shareId ? 'Время, которое клиент проведёт на участках, появится по кнопке «Аналитика».' : 'Ссылка работает, но без аналитики: скрипт таблицы не ответил или ещё не обновлён.') + '</p>' +
          (location.protocol === 'file:' ? '<p class="muted-line">Сейчас сайт открыт с вашего компьютера, и у клиента такая ссылка не откроется. Отправляйте ссылки с опубликованного сайта.</p>' : '');
        out.hidden = false;
        out.querySelector('[data-copy]').addEventListener('click', function () {
          var field = out.querySelector('.copy-field');
          function manual() { field.focus(); field.select(); UI.toast('Выделил ссылку — нажмите Cmd+C или Ctrl+C'); }
          if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(function () { UI.toast('Ссылка скопирована'); }, manual);
          else manual();
        });
        });
      });
    }

    function makePdf(s, panel) {
      var keys = Array.prototype.map.call(panel.querySelectorAll('[data-pick]:checked'), function (c) { return c.dataset.pick; });
      if (!keys.length) { UI.toast('Отметьте хотя бы один участок'); return; }
      var agent = read(AGENT_KEY, {});
      var m = UI.openModal('<h2>PDF для клиента</h2><p class="muted-line">' + plural(keys.length) + ' в одном файле: сводная таблица и подробности по каждому. Ваши контакты будут на первой и последней странице, поля можно оставить пустыми.</p>' +
        '<form class="fix-form" novalidate><label class="field">Ваше имя<input name="agent" maxlength="60" autocomplete="name"></label>' +
        '<label class="field">Ваш телефон<input name="phone" type="tel" maxlength="20" autocomplete="tel" placeholder="+7"></label>' +
        '<button type="submit" class="btn btn-accent">Открыть PDF</button></form>', 'modal-sm');
      var f = m.querySelector('form');
      f.agent.value = agent.name || ''; f.phone.value = agent.phone || '';
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var digits = f.phone.value.replace(/\D/g, '');
        if (digits.length > 1 && digits.length < 11) { UI.toast('Укажите телефон полностью или оставьте поле пустым'); return; }
        write(AGENT_KEY, { name: f.agent.value.trim(), phone: digits.length > 1 ? f.phone.value.trim() : '' });
        var url = 'presentation.html?print=1&title=' + encodeURIComponent(s.title) + '&objects=' + encodeURIComponent(keys.join(','));
        UI.closeModal();
        if (!window.open(url, '_blank')) location.href = url;
      });
    }

    document.querySelector('main').addEventListener('click', function (e) {
      if (e.target.closest('[data-new]')) { askTitle('Новая подборка', '', create); return; }
      var panel = e.target.closest('[data-sel]'); if (!panel) return;
      var s = find(panel.dataset.sel); if (!s) return;
      var rm = e.target.closest('[data-remove]');
      var up = e.target.closest('[data-up]');
      if (up) {
        write(KEY, all().map(function (x) {
          var i = x.items.indexOf(up.dataset.up);
          if (x.id === s.id && i > 0) x.items.splice(i - 1, 0, x.items.splice(i, 1)[0]);
          return x;
        }));
        paint();
      }
      else if (rm) { toggle(s.id, rm.dataset.remove); paint(); }
      else if (e.target.closest('[data-pdf]')) makePdf(s, panel);
      else if (e.target.closest('[data-send]')) send(s);
      else if (e.target.closest('[data-report]')) showReport(s);
      else if (e.target.closest('[data-rename]')) askTitle('Переименовать подборку', s.title, function (v) {
        write(KEY, all().map(function (x) { if (x.id === s.id) x.title = v; return x; }));
      });
      else if (e.target.closest('[data-delete]')) {
        var m = UI.openModal('<h2>Удалить подборку?</h2><p class="muted-line">«' + esc(s.title) + '» исчезнет из списка. Уже отправленная клиенту ссылка продолжит открываться.</p>' +
          '<button type="button" class="btn btn-accent" data-yes>Удалить</button><button type="button" class="btn btn-line" data-close>Отмена</button>', 'modal-sm');
        m.querySelector('[data-yes]').addEventListener('click', function () { UI.closeModal(); remove(s.id); paint(); });
      }
    });
    paint();
  }

  // ---------- витрина для клиента ----------
  function initShare() {
    var root = document.getElementById('share');
    var d = decode(location.hash.slice(1));
    var items = d && Array.isArray(d.o) ? d.o.filter(known) : [];
    if (!items.length) {
      root.innerHTML = '<h1 class="page-title">Подборка не открылась</h1><p class="sub">Ссылка неполная или устарела. Попросите отправить её ещё раз.</p>';
      return;
    }
    var D = window.AxiomData;
    var title = String(d.t || 'Подборка участков').slice(0, 80);
    var hide = String(d.h || ''), showAddress = hide.indexOf('a') === -1, showText = hide.indexOf('d') === -1, showContacts = hide.indexOf('c') === -1;
    var name = showContacts ? String(d.n || '').slice(0, 60) : '', phone = showContacts ? String(d.p || '').slice(0, 20) : '';
    var digits = phone.replace(/\D/g, '');
    if (digits.length === 11 && digits.charAt(0) === '8') digits = '7' + digits.slice(1);
    document.title = title + ' — Axiom Crim';
    var list = items.map(full).filter(Boolean);

    function ask(label, text, cls) {
      return digits ? '<a class="btn ' + cls + '" target="_blank" rel="noopener" href="https://wa.me/' + digits + '?text=' + encodeURIComponent(text) + '">' + label + '</a>' : '';
    }
    function telegram(cls) { return digits ? '<a class="btn ' + cls + '" target="_blank" rel="noopener" href="https://t.me/+' + digits + '">Telegram</a>' : ''; }
    function contacts() {
      if (!digits) return '';
      return '<strong>' + esc(name || 'Ваш менеджер') + '</strong><a class="link-accent" href="tel:+' + digits + '">' + esc(phone) + '</a>' +
        '<div class="sh-btns">' + ask('WhatsApp', 'Здравствуйте! Смотрю вашу подборку участков.', 'btn-accent btn-small') + telegram('btn-line btn-small') + '</div>';
    }
    function range(values, fmt) {
      var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
      return min === max ? fmt(min) : fmt(min) + ' – ' + fmt(max);
    }
    function mln(n) { return (Math.round(n / 1e5) / 10).toLocaleString('ru-RU') + ' млн'; }
    function photos(o) { return (o.photos || []).filter(function (p) { return D.src(p.src) && !p.plan; }).map(function (p) { return p.src; }); }
    function per(o) { return D.rub(o.price / (Number(o.area) || 6)) + ' за сотку'; }
    function place(o) { return o.district || o.short || o.name; }

    var points = list.filter(function (o) { return o.lat && o.lon; }).map(function (o) { return Number(o.lon) + ',' + Number(o.lat); });
    // в ленте участки чередуются, чтобы сразу были видны все
    var strip = [0, 1, 2, 3].map(function (n) {
      return list.map(function (o) {
        var p = photos(o)[n];
        return p ? '<figure><img src="' + esc(p) + '" alt="' + esc(o.name) + '" loading="lazy"><figcaption>' + esc(String(o.district || o.short || o.name).split(' · ').pop()) + ' · ' + mln(o.price) + '</figcaption></figure>' : '';
      }).join('');
    }).join('');

    root.innerHTML =
      '<header class="sh-head"><div><div class="sh-kicker">Персональная подборка</div><h1 class="page-title">' + esc(title) + '</h1>' +
        '<p class="sub">' + (name ? esc(name) + ' · ' : '') + plural(list.length) + '</p>' +
        '<dl class="sh-stats"><div><dt>Цены</dt><dd>' + range(list.map(function (o) { return o.price; }), mln) + ' ₽</dd></div>' +
        '<div><dt>Площадь участка</dt><dd>' + range(list.map(function (o) { return Number(o.area) || 6; }), function (n) { return n.toLocaleString('ru-RU'); }) + ' сот.</dd></div>' +
        '<div><dt>Рассрочка</dt><dd>12 месяцев</dd></div></dl></div>' +
        (digits ? '<div class="panel sh-agent">' + contacts() + '</div>' : '') + '</header>' +
      '<div class="sh-strip">' + strip + '</div>' +
      '<div class="sh-bar"><h2>' + plural(list.length) + '</h2>' +
        (showAddress && points.length ? '<a class="btn btn-line btn-small" target="_blank" rel="noopener" href="https://yandex.ru/maps/?pt=' + points.join('~') + '&l=sat%2Cskl">Показать на карте</a>' : '') + '</div>' +
      '<div class="sh-grid">' + list.map(function (o, i) {
        return '<article class="panel sh-card" data-i="' + i + '"><div class="plot-photo" data-photos="' + esc(photos(o).join(',')) + '"><img src="' + esc(photos(o)[0] || '') + '" alt="' + esc(o.name) + '"><span class="sh-num">' + (i + 1) + '</span></div>' +
          '<div class="plot-loc">' + esc(place(o)) + '</div><h3>' + esc(o.name) + '</h3><p class="muted-line">' + esc(D.sotok(o) + (o.use ? ' · ' + o.use : '')) + '</p>' +
          '<div class="sel-price"><b>от ' + esc(D.rub(o.price)) + '</b><span>' + esc(per(o)) + '</span></div>' +
          '<div class="sel-actions"><button type="button" class="btn btn-accent btn-small" data-more="' + i + '">Подробнее</button>' +
          ask('Мне интересно', 'Здравствуйте! Меня заинтересовал участок «' + o.name + '» из подборки.', 'btn-line btn-small') + '</div></article>';
      }).join('') + '</div>' +
      (digits ? '<section class="panel sh-cta"><div><h2>Что-то понравилось? Напишите мне</h2><p class="muted-line">Отвечу на вопросы, расскажу об условиях покупки и подберу похожие участки.</p></div><div class="sh-agent">' + contacts() + '</div></section>' : '') +
      '<p class="muted-line">Не является публичной офертой, окончательные условия фиксируются в договоре.' +
        (d.s ? ' Тот, кто прислал ссылку, увидит, какие участки вы смотрели и сколько времени; имя и другие данные о вас не собираются.' : '') + '</p>';

    root.onclick = function (e) {
      var more = e.target.closest('[data-more]'); if (!more) return;
      var o = list[more.dataset.more], rows = [['Площадь', D.sotok(o)], ['Назначение', o.use], ['Адрес', showAddress ? o.address : '']].concat(D.utilities(o)).filter(function (x) { return x[1]; });
      var plans = (o.photos || []).filter(function (p) { return p.plan && D.src(p.src); });
      UI.openModal('<h2>' + esc(o.name) + '</h2><div class="sel-price"><b>от ' + esc(D.rub(o.price)) + '</b><span>' + esc(per(o)) + '</span></div>' + kv(rows) +
        (showText ? '<p>' + esc(o.lead || '') + '</p><ul class="sh-adv">' + (o.adv || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
        '<div class="sh-photos">' + photos(o).concat(plans.map(function (p) { return p.src; })).map(function (p) { return '<img src="' + esc(p) + '" alt="" loading="lazy">'; }).join('') + '</div>' +
        '<button type="button" class="btn btn-line" data-close>Закрыть</button>', 'modal-wide');
    };
    UI.initCardSliders(root);
    if (d.s) track(String(d.s), root, list.map(D.keyOf));
  }

  if (page === 'home' || page === 'favorites') initCards();
  if (page === 'plot') initPlotButton();
  if (page === 'selections') initList();
  if (page === 'share') { initShare(); window.addEventListener('hashchange', initShare); }
})();
