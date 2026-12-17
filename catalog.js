// Единый источник карточек и текстов: копия из таблицы (кэш браузера) или запасные данные из objects.js.
// Рисует каталог, страницу участка и подставляет тексты. Подключается после objects.js и до app.js.
(function () {
  'use strict';
  var CACHE = 'axiom_data';
  var seed = window.AXIOM_SEED || { objects: [], texts: [] };
  var cfg = window.AXIOM = window.AXIOM || {};
  var page = document.body.getAttribute('data-page');
  var nf = new Intl.NumberFormat('ru-RU');

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function rub(n) { return nf.format(Math.round(n || 0)) + ' ₽'; }
  function src(u) { u = String(u || ''); return /^(img\/[\w\/.\-]+|https:\/\/.+|data:image\/)/.test(u) ? u : ''; }
  function url(u) { return /^https:\/\//i.test(String(u || '')) ? String(u) : ''; }
  function keyOf(o) { return /\.html$/.test(o.id) ? o.id : 'object.html?id=' + encodeURIComponent(o.id); }
  function sotok(o) { var a = Number(o.area) || 6, t = a % 100, d = a % 10; return nf.format(a) + ' ' + (d === 1 && t !== 11 ? 'сотка' : d >= 2 && d <= 4 && (t < 12 || t > 14) || a % 1 ? 'сотки' : 'соток'); }
  function ymap(o) { return o.lat && o.lon ? 'https://yandex.ru/maps/?pt=' + Number(o.lon) + ',' + Number(o.lat) + '&z=15&l=sat%2Cskl' : ''; }
  function list(v) { return Array.isArray(v) ? v : []; }
  function photo(o) { var p = list(o.photos)[0]; return p ? src(p.src) : ''; }

  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(CACHE)); } catch (e) { /* нет кэша */ }
  var data = cached && cached.objects ? cached : { objects: seed.objects, texts: {}, managed: false };
  var objects = list(data.managed ? data.objects : seed.objects).slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });

  // ---------- тексты и контакты ----------
  var texts = {};
  list(seed.texts).forEach(function (t) { texts[t[0]] = t[2]; });
  Object.keys(data.texts || {}).forEach(function (k) { if (data.texts[k] !== '') texts[k] = data.texts[k]; });
  cfg.CONTACTS = { manager: texts.manager_name, role: texts.manager_role, phone: texts.manager_phone,
    telegram: texts.manager_telegram, max: texts.manager_max, photo: src(texts.manager_photo), email: '', whatsapp: '' };

  // параметры финмодели: меняются в админке, при пустом или неверном значении берётся стандартное
  var model = {};
  list(seed.model).forEach(function (p) {
    var n = Number(String(texts[p[0]] || '').replace(/\s/g, '').replace(',', '.'));
    model[p[0].slice(6)] = texts[p[0]] && n >= 0 ? n : Number(p[2]);
  });
  function applyModel() {
    var v = { cost: rub(model.cost), entry: rub(model.cost * 10), price: rub(model.price), months: model.months + ' мес.' };
    document.querySelectorAll('[data-model]').forEach(function (el) { el.textContent = v[el.dataset.model]; });
  }

  function applyTexts() {
    document.querySelectorAll('[data-edit]').forEach(function (el) { var v = texts[el.dataset.edit]; if (v !== undefined && v !== '') el.textContent = v; });
    document.querySelectorAll('[data-edit-href]').forEach(function (el) { var v = url(texts[el.dataset.editHref]); if (v) el.href = v; });
    document.querySelectorAll('[data-edit-src]').forEach(function (el) { var v = src(texts[el.dataset.editSrc]); if (v) el.src = v; });
  }

  // ---------- данные в виде, который ждут подборки, избранное и финмодель ----------
  var map = {}, published = objects.filter(function (o) { return o.published !== false; });
  published.forEach(function (o) {
    map[keyOf(o)] = {
      name: o.name, location: o.district, address: o.address, map: ymap(o), price: 'от ' + rub(o.price), priceNum: o.price,
      area: sotok(o), use: o.use, lead: o.lead, tags: list(o.tags),
      photos: list(o.photos).map(function (p) { return src(p.src); }).filter(Boolean),
      facts: [['Участок', sotok(o)], ['Назначение', o.use], ['Электричество', o.electricity], ['Вода', o.water], ['Канализация', o.sewer]]
        .filter(function (f) { return f[1]; }),
      note: [o.lead, list(o.adv)[0] ? list(o.adv)[0] + '.' : ''].join(' ')
    };
    if (!map[keyOf(o)].photos.length) map[keyOf(o)].photos = [''];
  });
  window.AXIOM_OBJECTS = map;
  cfg.OBJECTS = published.map(function (o) { return o.name; });

  var HEART = '<svg class="i" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

  // ---------- каталог ----------
  function card(o) {
    var shots = list(o.photos).filter(function (p) { return !p.plan; }).slice(0, 5).map(function (p) { return src(p.src); }).filter(Boolean);
    var lead = String(o.lead || '').split(' — ').pop().replace(/\.$/, '');
    return '<article class="plot" data-price="' + Number(o.price) + '" data-area="' + Number(o.area) + '" data-map="' + esc(ymap(o)) + '" data-address="' + esc(o.address) + ', Крым">' +
      '<a href="' + esc(keyOf(o)) + '" class="plot-link"><div class="plot-photo" data-photos="' + esc(shots.join(',')) + '"><img src="' + esc(shots[0] || photo(o)) + '" alt="' + esc(o.name) + '">' +
      '<button type="button" class="fav" aria-label="Добавить в избранное">' + HEART + '</button></div>' +
      '<div class="plot-loc">' + esc(o.district) + '</div><h3>' + esc(o.name) + '</h3>' +
      '<div class="plot-meta"><span>Участок ' + esc(sotok(o)) + '</span><span>' + esc(lead.charAt(0).toUpperCase() + lead.slice(1)) + '</span></div>' +
      '<div class="tags">' + list(o.tags).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<div class="price">от ' + rub(o.price) + '</div></a></article>';
  }

  function renderHome() {
    var box = document.getElementById('plots');
    if (!box) return;
    box.innerHTML = published.map(card).join('');
    var count = document.querySelector('.tab small');
    if (count) count.textContent = published.length;
    var sel = document.querySelector('#request-form select[name="plot"]');
    if (sel) sel.innerHTML = published.map(function (o) { return '<option value="' + esc(o.name) + '" data-page="' + esc(keyOf(o)) + '">' + esc(o.name) + '</option>'; }).join('');
  }

  // ---------- страница участка ----------
  var SAFE = [['Проверено юристами', 'Документы по каждому участку'], ['Независимая оценка', 'Отчёт независимого оценщика'],
    ['Полная сумма в договоре', 'Без занижения стоимости'], ['Дистанционно через Сбер или ВТБ', 'Ехать в Крым не нужно'],
    ['СБР или аккредитив', 'Деньги поступают продавцу только после регистрации права собственности'],
    ['Регистрация в Росреестре', 'Документы российского образца']];

  function utilities(o) {
    return [['Электричество', o.electricity], ['Вода', o.water], ['Канализация', o.sewer]].filter(function (x) { return x[1]; });
  }
  function link(u, text) { return url(u) ? '<a class="btn btn-line btn-small" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(text) + '</a>' : ''; }
  function sources(p) {
    return list(p.sources).filter(function (s) { return url(s.url); }).map(function (s) {
      return '<a class="link-u" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title || 'Источник') + '</a>';
    }).join(' · ');
  }
  function arrow(cls, attr, label, d) {
    return '<button type="button" class="arrow ' + cls + '" ' + attr + ' aria-label="' + label + '"><svg class="i" viewBox="0 0 24 24"><path d="' + d + '"/></svg></button>';
  }

  function plotHtml(o) {
    var photos = list(o.photos).filter(function (p) { return src(p.src); });
    var p = Number(o.price), use = esc(o.use), size = esc(sotok(o)), c = cfg.CONTACTS, key = keyOf(o);
    var masses = list(o.masses).map(function (m) {
      return '<div class="variant"><div><strong>Массив ' + esc(m.n) + (m.note ? ' · ' + esc(m.note) : '') + '</strong><span>' + size + ' · ' + use +
        (m.kn ? ' · пример участка: ' + esc(m.kn) : '') + '</span><div class="variant-links">' + link(m.url, 'Кадастровая карта') + '</div></div>' +
        '<div class="variant-price">' + rub(m.price) + '<small>за участок</small></div></div>';
    }).join('');
    var tariffs = [['Стандартный', '1 участок в рассрочку', p, 'Без первого взноса, 12 платежей по ' + (p % 12 ? '≈ ' : '') + rub(p / 12)],
      ['Комфортный', '2 участка в рассрочку', 2 * p - 400000, 'Без первого взноса, 12 месяцев. Выгода 400 000 ₽'],
      ['Максимальная скидка', 'От 2 участков, 100% оплата', 2 * p - 800000, 'Цена за два участка. Выгода 800 000 ₽']]
      .map(function (t) { return '<div class="info"><small>' + t[1] + '</small><strong>' + t[0] + '</strong><span class="tariff-sum">' + rub(t[2]) + '</span><small>' + t[3] + '</small></div>'; }).join('');
    var projects = list(o.projects).map(function (pr) {
      var s = sources(pr);
      return '<article class="project">' + (src(pr.img) ? '<img src="' + esc(pr.img) + '" alt="' + esc(pr.name) + '" loading="lazy">' : '') +
        '<div><span class="tag">' + esc(pr.status) + '</span><h3>' + esc(pr.name) + '</h3><p>' + esc(pr.text) + '</p>' + (s ? '<p class="muted-line">Источник: ' + s + '</p>' : '') + '</div></article>';
    }).join('');
    var others = published.filter(function (x) { return x.id !== o.id; }).map(function (x) {
      return '<a href="' + esc(keyOf(x)) + '"><div class="sim-photo"><img src="' + esc(photo(x)) + '" alt=""></div><div><strong>' + esc(x.short || x.name) +
        '</strong><small>от ' + rub(x.price) + ' · ' + esc(sotok(x)) + '</small></div></a>';
    }).join('');
    var media = link(o.tour, '3D-тур по участкам') + link(o.video, 'Видео об участках');
    var shah = url(o.shah);

    return '<div class="crumbs"><a href="index.html">Участки</a> / <b>' + esc(o.short || o.name) + '</b></div>' +
      '<div class="subtabs"><a href="#about" class="subtab active">Об объекте</a>' + (masses ? '<a href="#variants" class="subtab">Участки и цены</a>' : '') +
      (projects ? '<a href="#near" class="subtab">Что рядом</a>' : '') + (shah ? '<a href="#docs" class="subtab">Документы</a>' : '') + '</div>' +
      '<div class="detail"><div class="col">' +
      '<section class="box" id="about"><div class="plot-loc">' + esc([o.label, o.district].filter(Boolean).join(' · ')) + '</div><h1>' + esc(o.name) + '</h1>' +
      '<div class="tags">' + list(o.tags).concat(sotok(o)).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      (photos.length ? '<div class="gallery" data-gallery><div class="gallery-main"><img src="' + esc(photos[0].src) + '" alt="' + esc(photos[0].alt) + '" data-gallery-img>' +
        arrow('l', 'data-gallery-prev', 'Предыдущее фото', 'M15 6l-6 6 6 6') + arrow('r', 'data-gallery-next', 'Следующее фото', 'M9 6l6 6-6 6') +
        '<span class="gallery-count" data-gallery-count>1 / ' + photos.length + '</span></div><div class="thumbs-scroll">' +
        photos.map(function (ph, i) { return '<button type="button" class="thumb' + (i ? '' : ' active') + '" aria-label="Фото ' + (i + 1) + '"><img src="' + esc(ph.src) + '" alt="' + esc(ph.alt) + '"' + (i > 4 ? ' loading="lazy"' : '') + '></button>'; }).join('') +
        '</div></div>' : '') +
      '<div class="doc-actions"><a class="btn btn-accent" href="presentation.html?object=' + encodeURIComponent(key) + '&print=1" target="_blank">Выгрузить презентацию о проекте</a>' +
      '<a class="btn btn-line" href="invest.html?object=' + encodeURIComponent(key) + '">Персональная финансовая модель</a></div>' +
      '<div class="duo"><div class="duo-card commission"><h2>Комиссия</h2><div class="commission-rate">10–20 %</div><p class="muted-line">Розничный инвестор (1–2 участка) — 20%: с участка за ' + rub(p) +
      ' это ' + rub(p * 0.2) + '. Оптовый инвестор (от 10 участков) — 10%. За приглашённого агента — 5% разово с его первой сделки.</p>' +
      '<button type="button" class="text-link" data-contacts>Комиссию уточняйте у менеджера</button></div>' +
      '<div class="duo-card"><h2>Адрес</h2><div><strong>' + esc(o.address) + '</strong><p class="muted-line">' + esc(o.district) + '</p></div>' +
      (ymap(o) ? '<a class="map-thumb" href="' + esc(ymap(o)) + '" target="_blank" rel="noopener">Показать на карте</a>' : '') + '</div></div>' +
      '<div class="facts"><div class="fact"><span>Цена</span><strong>от ' + rub(p) + '</strong></div><div class="fact"><span>Участок</span><strong>' + size + '</strong></div>' +
      '<div class="fact"><span>Назначение</span><strong>' + use + '</strong></div><div class="fact"><span>Рассрочка</span><strong>12 месяцев</strong></div></div>' +
      '<p class="desc">' + esc(o.lead) + '</p><ul class="desc adv">' + list(o.adv).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' +
      (media ? '<div class="sel-actions">' + media + '</div>' : '') + '</section>' +
      (masses ? '<section class="box" id="variants"><h2>Участки и цены</h2><p class="muted-line">Участки нарезаны по ' + size + ', границы вынесены, стоят на учёте в Росреестре. Кадастровый номер на карте приведён для примера: в массиве много участков.</p>' + masses + '</section>' : '') +
      (o.tariffs ? '<section class="box"><h2>Как можно купить</h2><div class="info-row">' + tariffs + '</div><p class="muted-line">Расчёт от минимальной цены локации, без учёта суммы бронирования. Окончательные условия фиксируются в договоре.</p></section>' : '') +
      '<div class="two"><section class="box"><h2>Коммуникации</h2><dl class="kv">' + utilities(o).map(function (u) { return '<div><dt>' + u[0] + '</dt><dd>' + esc(u[1]) + '</dd></div>'; }).join('') + '</dl></section>' +
      '<section class="box"><h2>Что можно на участке</h2><ul class="desc adv"><li>Модульный дом или автодом (некапитальное строение)</li><li>Сад, огород и теплица</li><li>Навес для машины и зона барбекю</li></ul></section></div>' +
      '<section class="box"><h2>Надёжная и безопасная сделка</h2><div class="info-row">' + SAFE.map(function (s) { return '<div class="info"><strong>' + s[0] + '</strong><small>' + s[1] + '</small></div>'; }).join('') + '</div></section>' +
      (projects ? '<section class="box" id="near"><h2>Что строится и планируется рядом</h2>' + projects + '<p class="muted-line">Сроки проектов зависят от их застройщиков. Роста цены на землю мы не гарантируем.</p></section>' : '') +
      (shah ? '<section class="box" id="docs"><h2>Документы и наличие</h2><p class="muted-line">Свободные участки смотрите в онлайн-шахматке. Цену перед сделкой уточняйте у менеджера.</p><div class="sel-actions">' + link(shah, 'Онлайн-шахматка') + '</div></section>' : '') +
      '</div><aside class="col col-side"><section class="box"><div class="price-big">от ' + rub(p) + '</div>' +
      '<div class="pair"><div><strong>' + size + '</strong><span>участок</span></div><div><strong>' + use + '</strong><span>назначение</span></div></div>' +
      '<div class="meta-line"><span>Рассрочка 12 месяцев без первого взноса и переплат</span></div>' +
      '<a href="index.html#request" class="btn btn-accent btn-block" data-request>Оставить заявку</a>' +
      '<button type="button" class="btn btn-dark btn-block" data-contacts>Показать контакты</button>' +
      (masses ? '<a href="#variants" class="btn btn-dark btn-block">Участки и цены</a>' : '') +
      '<div class="seller"><div class="avatar">' + (c.photo ? '<img src="' + esc(c.photo) + '" alt="">' : '') + '</div><div><strong>' + esc(c.manager) + '</strong><small>' + esc(c.role) + '</small></div></div>' +
      (o.updated ? '<div class="meta-line"><span>Обновлено ' + esc(o.updated) + '</span></div>' : '') + '</section>' +
      '<div class="actions2"><button type="button" class="action" data-share><svg class="i" viewBox="0 0 24 24"><path d="M12 15V4M8 8l4-4 4 4M5 14v6h14v-6"/></svg><span>Поделиться</span></button>' +
      '<button type="button" class="action" data-fav aria-pressed="false">' + HEART + '<span>Избранное</span></button></div>' +
      (others ? '<section class="box"><h2>Другие участки</h2><div class="similar">' + others + '</div></section>' : '') +
      '</aside></div>';
  }

  function current() {
    var id = document.body.dataset.object || new URLSearchParams(location.search).get('id');
    return published.filter(function (o) { return o.id === id; })[0];
  }

  function renderPlot() {
    var main = document.getElementById('object'), o = current();
    if (!main) return;
    if (!o) { main.innerHTML = '<h1 class="page-title">Участок не найден</h1><p class="sub">Возможно, он снят с публикации.</p><a class="btn btn-accent" href="index.html">К участкам</a>'; return; }
    document.body.dataset.key = keyOf(o);
    document.title = o.name + ' — Axiom Crim';
    main.innerHTML = plotHtml(o);
  }

  function renderWelcome() {
    var box = document.querySelector('.w-locs');
    if (box) box.innerHTML = published.map(function (o) {
      return '<article><img src="' + esc(photo(o)) + '" alt="' + esc(o.short || o.name) + '" loading="lazy"><h3>' + esc(o.short || o.name) + '</h3><p>' + esc(o.lead) + '</p></article>';
    }).join('');
  }

  window.AxiomData = { cacheKey: CACHE, esc: esc, rub: rub, src: src, url: url, keyOf: keyOf, sotok: sotok, texts: texts, model: model, objects: published, current: current, utilities: utilities, safe: SAFE };

  applyTexts();
  applyModel();
  if (page === 'home') renderHome();
  if (page === 'plot') renderPlot();
  if (page === 'welcome') renderWelcome();

  // ---------- свежие данные из таблицы ----------
  // Если они отличаются от показанных, страница перезагружается, пока человек ничего не нажимал и не вводил.
  var touched = false;
  ['pointerdown', 'keydown', 'input'].forEach(function (ev) { window.addEventListener(ev, function () { touched = true; }, { once: true, capture: true }); });
  if (cfg.API_URL && page !== 'admin') {
    fetch(cfg.API_URL + '?action=catalog').then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) return; // старый скрипт таблицы: остаёмся на запасных данных
      var next = JSON.stringify(d.data);
      var prev = localStorage.getItem(CACHE);
      if (next === prev) return;
      localStorage.setItem(CACHE, next);
      var differs = prev !== null || d.data.managed || Object.keys(d.data.texts || {}).length;
      if (differs && !touched) location.reload();
    }).catch(function () { /* нет сети или приватный режим: показываем то, что есть */ });
  }
})();
