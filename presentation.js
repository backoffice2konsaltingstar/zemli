// Презентация участка или подборки из тех же данных, что и страница участка. «Сохранить в PDF» открывает печать браузера.
(function () {
  'use strict';
  var D = window.AxiomData, e = D.esc, rub = D.rub;
  var params = new URLSearchParams(location.search);
  var sheet = document.getElementById('sheet'), save = document.getElementById('save');
  function find(key) { return D.objects.filter(function (x) { return D.keyOf(x) === key; })[0]; }
  // ?object=… — презентация одного участка, ?objects=a,b,c — общий PDF по подборке
  var multi = params.has('objects');
  var list = (multi ? params.get('objects').split(',') : [params.get('object')]).map(find).filter(Boolean);
  if (!list.length) { sheet.innerHTML = '<section><h2>Участок не найден</h2></section>'; save.hidden = true; return; }

  function img(p, cls) { return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + e(p.src) + '" alt="' + e(p.alt) + '">'; }
  function sec(title, body) { return body ? '<section><h2>' + title + '</h2>' + body + '</section>' : ''; }
  function perSotka(o) { return rub(o.price / (Number(o.area) || 6)); }

  var payment = sec('Способы оплаты', '<div class="chips"><span>100% оплата</span><span>Рассрочка 12 месяцев</span><span>СБР или аккредитив</span></div>');
  var safe = sec('Безопасная сделка', '<ul>' + D.safe.map(function (s) { return '<li><b>' + s[0] + '</b> — ' + s[1].charAt(0).toLowerCase() + s[1].slice(1) + '</li>'; }).join('') + '</ul>');
  var LEGAL = 'Не является публичной офертой, окончательные условия фиксируются в договоре. Сроки соседних проектов зависят от их застройщиков; роста цены на землю мы не гарантируем.';

  function object(o) {
    var all = (o.photos || []).filter(function (p) { return D.src(p.src); });
    var photos = all.filter(function (p) { return !p.plan; }), plans = all.filter(function (p) { return p.plan; });
    var size = D.sotok(o);
    var specs = [['Площадь участка', size], ['Назначение', o.use], ['Локация', o.short || o.name], ['Адрес', o.address],
      ['Границы', 'Вынесены, на учёте в Росреестре'], ['Рассрочка', '12 месяцев без первого взноса']].filter(function (x) { return x[1]; });
    var rest = photos.slice(1, multi ? 5 : photos.length), pairs = rest.length - rest.length % 2;   // в подборке фото меньше, чтобы PDF не раздувался
    var util = D.utilities(o).map(function (u) { return '<div><small>' + u[0] + '</small><b>' + e(u[1]).replace(' ₽', '&nbsp;₽') + '</b></div>'; }).join('');
    var masses = (o.masses || []).map(function (m) { return '<tr><td>Массив ' + e(m.n) + (m.note ? ' · ' + e(m.note) : '') + '<small>' + e(size + ' · ' + o.use) + '</small></td><td>' + rub(m.price) + '</td></tr>'; }).join('');
    var projects = (o.projects || []).map(function (p) {
      return '<div class="project">' + (D.src(p.img) ? '<img src="' + e(p.img) + '" alt="">' : '') + '<div><b>' + e(p.name) + '</b> · <span class="muted">' + e(p.status) + '</span><p>' + e(p.text) + '</p>' +
        (p.sources && p.sources.length ? '<p class="muted">Источник: ' + e(p.sources.map(function (s) { return s.title; }).join(', ')) + '</p>' : '') + '</div></div>';
    }).join('');
    return (photos[0] ? '<div class="hero">' + img(photos[0]) + '<div><small>' + e(o.district) + '</small><h1>' + e(o.name) + '</h1><small>Земельные участки ' + e(size) + '</small></div></div>'
        : '<section><h1>' + e(o.name) + '</h1></section>') +
      '<section><div class="price">от ' + rub(o.price) + '</div><div class="muted">от ' + perSotka(o) + ' за сотку</div></section>' +
      '<section><div class="grid">' + specs.map(function (x) { return '<div><small>' + x[0] + '</small><b>' + e(x[1]) + '</b></div>'; }).join('') + '</div></section>' +
      (multi ? '' : payment) +
      sec('Коммуникации', util && '<div class="three">' + util + '</div>') +
      sec('О локации', '<p>' + e(o.lead) + '</p><ul>' + (o.adv || []).map(function (a) { return '<li>' + e(a) + '</li>'; }).join('') + '</ul>') +
      sec('Участки и цены', masses && '<table>' + masses + '</table>') +
      (multi ? '' : safe) +
      sec('Что строится и планируется рядом', projects) +
      '<div class="photos">' + rest.slice(0, pairs).map(function (p) { return img(p); }).join('') + rest.slice(pairs).concat(plans).map(function (p) { return img(p, 'wide'); }).join('') + '</div>';
  }

  if (!multi) {
    var o = list[0];
    sheet.innerHTML = object(o) + '<footer>' + (o.updated ? 'Цены и условия на ' + e(o.updated) + '. ' : '') + LEGAL + '</footer>';
    document.title = o.name;
  } else {
    var agent = {};
    try { agent = JSON.parse(localStorage.getItem('axiom_agent')) || {}; } catch (x) { /* без контактов */ }
    var title = (params.get('title') || 'Подборка участков').slice(0, 80);
    var contacts = agent.name || agent.phone ? '<div class="agent"><small>Подборку подготовил(а)</small><b>' + e(agent.name || '') + '</b><span>' + e(agent.phone || '') + '</span></div>' : '';
    var table = '<table class="compare"><thead><tr><th>Участок</th><th>Площадь</th><th>За сотку</th><th>Цена</th></tr></thead><tbody>' + list.map(function (o, i) {
      var p = (o.photos || []).filter(function (x) { return D.src(x.src) && !x.plan; })[0];
      return '<tr><td><div>' + (p ? img(p) : '') + '<span>' + (i + 1) + '. ' + e(o.name) + '<small>' + e(o.district || o.address || '') + '</small></span></div></td>' +
        '<td>' + e(D.sotok(o)) + '</td><td>от&nbsp;' + perSotka(o) + '</td><td>от&nbsp;' + rub(o.price) + '</td></tr>';
    }).join('') + '</tbody></table>';
    sheet.innerHTML = '<div class="cover"><div class="brand">Axiom Crim</div><h1>' + e(title) + '</h1><p class="muted">Участков в подборке: ' + list.length + ' · от ' + rub(Math.min.apply(null, list.map(function (o) { return o.price; }))) + ' · ' + new Date().toLocaleDateString('ru-RU') + '</p></div>' +
      '<section>' + table + '</section>' + (contacts ? '<section>' + contacts + '</section>' : '') +
      list.map(function (o) { return '<div class="object">' + object(o) + '</div>'; }).join('') +
      '<div class="object">' + payment + safe + (contacts ? '<section>' + contacts + '</section>' : '') + '<footer>' + LEGAL + '</footer></div>';
    document.title = title;
    var back = document.querySelector('.bar a');
    back.href = 'selections.html'; back.textContent = '← К подборкам';
  }

  var ready = Promise.all(Array.prototype.map.call(document.images, function (i) {
    return i.complete ? null : new Promise(function (done) { i.onload = i.onerror = done; });
  }).concat(document.fonts.ready));

  function print() {
    ready.then(function () {
      var style = document.getElementById('page-size') || document.head.appendChild(document.createElement('style'));
      style.id = 'page-size';
      if (multi) style.textContent = '@page { size: A4; margin: 8mm 0; }';   // подборка: каждый участок с новой страницы
      else {
        // одна длинная страница, как выгрузка для телефона; где браузер это не умеет, получится обычный A4
        sheet.style.width = '720px';
        style.textContent = '@page { size: 720px ' + (sheet.scrollHeight + 4) + 'px; margin: 0; }';
        sheet.style.width = '';
      }
      window.print();
    });
  }
  save.addEventListener('click', print);
  if (params.get('print')) print();
})();
