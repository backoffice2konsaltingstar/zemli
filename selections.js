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
  function linkFor(s, agent) {
    var data = { t: s.title, n: agent.name, p: agent.phone, o: s.items.filter(known) };
    return new URL('share.html', location.href).href + '#' + encode(data);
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
    var key = location.pathname.split('/').pop() || 'plot.html';
    if (!/\.html$/.test(key)) key += '.html';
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
          '<div class="sel-actions"><button type="button" class="btn btn-accent btn-small" data-send' + (items.length ? '' : ' disabled') + '>Отправить клиенту</button>' +
          '<button type="button" class="btn btn-line btn-small" data-rename>Переименовать</button>' +
          '<button type="button" class="btn btn-line btn-small" data-delete>Удалить</button></div></div>' +
          (items.length ? '<ul class="sel-items">' + items.map(function (k) {
            var o = OBJ[k];
            return '<li><a href="' + esc(k) + '"><img src="' + esc(o.photos[0]) + '" alt=""><span><strong>' + esc(o.name) + '</strong><small>' + esc(o.price) + ' · участок ' + esc(o.area) + '</small></span></a>' +
              '<button type="button" class="btn btn-line btn-small" data-remove="' + esc(k) + '">Убрать</button></li>';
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
        '<button type="submit" class="btn btn-accent">Получить ссылку</button></form><div class="sel-result" hidden></div>', 'modal-sm');
      var f = m.querySelector('form'), out = m.querySelector('.sel-result');
      f.agent.value = agent.name || ''; f.phone.value = agent.phone || '';
      f.addEventListener('input', function () { out.hidden = true; });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var a = { name: f.agent.value.trim(), phone: f.phone.value.trim() };
        if (!a.name || a.phone.replace(/\D/g, '').length < 10) { UI.toast('Укажите имя и телефон полностью'); return; }
        write(AGENT_KEY, a);
        var url = linkFor(s, a), text = 'Подборка участков: ' + s.title;
        out.innerHTML = '<input class="copy-field" readonly aria-label="Ссылка на подборку" value="' + esc(url) + '">' +
          '<button type="button" class="btn btn-accent" data-copy>Скопировать ссылку</button>' +
          '<div class="actions2"><a class="btn btn-line" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(text + '\n' + url) + '">WhatsApp</a>' +
          '<a class="btn btn-line" target="_blank" rel="noopener" href="https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text) + '">Telegram</a></div>' +
          '<a class="link-u" target="_blank" href="' + esc(url) + '">Посмотреть, как увидит клиент</a>' +
          (location.protocol === 'file:' ? '<p class="muted-line">Сейчас сайт открыт с вашего компьютера, и у клиента такая ссылка не откроется. Отправляйте ссылки с опубликованного сайта.</p>' : '');
        out.hidden = false;
        out.querySelector('[data-copy]').addEventListener('click', function () {
          var field = out.querySelector('.copy-field');
          function manual() { field.focus(); field.select(); UI.toast('Выделил ссылку — нажмите Cmd+C или Ctrl+C'); }
          if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(function () { UI.toast('Ссылка скопирована'); }, manual);
          else manual();
        });
      });
    }

    document.querySelector('main').addEventListener('click', function (e) {
      if (e.target.closest('[data-new]')) { askTitle('Новая подборка', '', create); return; }
      var panel = e.target.closest('[data-sel]'); if (!panel) return;
      var s = find(panel.dataset.sel); if (!s) return;
      var rm = e.target.closest('[data-remove]');
      if (rm) { toggle(s.id, rm.dataset.remove); paint(); }
      else if (e.target.closest('[data-send]')) send(s);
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
    var title = String(d.t || 'Подборка участков').slice(0, 80);
    var name = String(d.n || '').slice(0, 60), phone = String(d.p || '').slice(0, 20);
    var digits = phone.replace(/\D/g, '');
    if (digits.length === 11 && digits.charAt(0) === '8') digits = '7' + digits.slice(1);
    document.title = title + ' — Axiom Crim';
    function ask(label, text, cls) {
      return digits ? '<a class="btn ' + cls + '" target="_blank" rel="noopener" href="https://wa.me/' + digits + '?text=' + encodeURIComponent(text) + '">' + label + '</a>' : '';
    }
    root.innerHTML = '<div><h1 class="page-title">' + esc(title) + '</h1><p class="sub">' + plural(items.length) + (name ? ' · подготовил(а) ' + esc(name) : '') + '</p></div>' +
      items.map(function (k) {
        var o = OBJ[k];
        return '<article class="panel share-item"><div class="plot-photo" data-photos="' + esc(o.photos.join(',')) + '"><img src="' + esc(o.photos[0]) + '" alt="' + esc(o.name) + '"></div>' +
          '<div class="share-body"><div class="plot-loc">' + esc(o.location) + ' · ' + esc(o.address) + '</div><h2>' + esc(o.name) + '</h2><div class="price">' + esc(o.price) + '</div>' +
          '<p class="desc">' + esc(o.note) + '</p><dl class="kv">' + o.facts.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>' +
          '<div class="sel-actions">' + ask('Мне интересно', 'Здравствуйте! Меня заинтересовал участок «' + o.name + '» из подборки.', 'btn-accent btn-small') +
          '<a class="btn btn-line btn-small" target="_blank" rel="noopener" href="' + esc(o.map) + '">Показать на карте</a></div></div></article>';
      }).join('') +
      (phone ? '<section class="panel share-agent"><div><h2>' + esc(name || 'Ваш менеджер') + '</h2><a class="link-accent" href="tel:' + esc(phone.replace(/[^\d+]/g, '')) + '">' + esc(phone) + '</a></div>' +
        ask('Написать в WhatsApp', 'Здравствуйте! Смотрю вашу подборку участков.', 'btn-accent') + '</section>' : '');
    UI.initCardSliders(root);
  }

  if (page === 'home' || page === 'favorites') initCards();
  if (page === 'plot') initPlotButton();
  if (page === 'selections') initList();
  if (page === 'share') { initShare(); window.addEventListener('hashchange', initShare); }
})();
