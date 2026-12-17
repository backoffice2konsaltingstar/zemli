// Презентация проекта из тех же данных, что и страница участка. «Сохранить в PDF» открывает печать браузера.
(function () {
  'use strict';
  var D = window.AxiomData, e = D.esc, rub = D.rub;
  var params = new URLSearchParams(location.search);
  var key = params.get('object');
  var o = D.objects.filter(function (x) { return D.keyOf(x) === key; })[0];
  var sheet = document.getElementById('sheet'), save = document.getElementById('save');
  if (!o) { sheet.innerHTML = '<section><h2>Участок не найден</h2></section>'; save.hidden = true; return; }

  var all = (o.photos || []).filter(function (p) { return D.src(p.src); });
  var photos = all.filter(function (p) { return !p.plan; }), plans = all.filter(function (p) { return p.plan; });
  var size = D.sotok(o);
  var specs = [['Площадь участка', size], ['Назначение', o.use], ['Локация', o.short || o.name], ['Адрес', o.address],
    ['Границы', 'Вынесены, на учёте в Росреестре'], ['Рассрочка', '12 месяцев без первого взноса']].filter(function (x) { return x[1]; });
  var rest = photos.slice(1), pairs = rest.length - rest.length % 2;
  function img(p, cls) { return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + e(p.src) + '" alt="' + e(p.alt) + '">'; }
  function sec(title, body) { return body ? '<section><h2>' + title + '</h2>' + body + '</section>' : ''; }

  var util = D.utilities(o).map(function (u) { return '<div><small>' + u[0] + '</small><b>' + e(u[1]).replace(' ₽', '&nbsp;₽') + '</b></div>'; }).join('');
  var masses = (o.masses || []).map(function (m) { return '<tr><td>Массив ' + e(m.n) + (m.note ? ' · ' + e(m.note) : '') + '<small>' + e(size + ' · ' + o.use) + '</small></td><td>' + rub(m.price) + '</td></tr>'; }).join('');
  var projects = (o.projects || []).map(function (p) {
    return '<div class="project">' + (D.src(p.img) ? '<img src="' + e(p.img) + '" alt="">' : '') + '<div><b>' + e(p.name) + '</b> · <span class="muted">' + e(p.status) + '</span><p>' + e(p.text) + '</p>' +
      (p.sources && p.sources.length ? '<p class="muted">Источник: ' + e(p.sources.map(function (s) { return s.title; }).join(', ')) + '</p>' : '') + '</div></div>';
  }).join('');

  sheet.innerHTML =
    (photos[0] ? '<div class="hero">' + img(photos[0]) + '<div><small>' + e(o.district) + '</small><h1>' + e(o.name) + '</h1><small>Земельные участки ' + e(size) + '</small></div></div>'
      : '<section><h1>' + e(o.name) + '</h1></section>') +
    '<section><div class="price">от ' + rub(o.price) + '</div><div class="muted">от ' + rub(o.price / (Number(o.area) || 6)) + ' за сотку</div></section>' +
    '<section><div class="grid">' + specs.map(function (x) { return '<div><small>' + x[0] + '</small><b>' + e(x[1]) + '</b></div>'; }).join('') + '</div></section>' +
    sec('Способы оплаты', '<div class="chips"><span>100% оплата</span><span>Рассрочка 12 месяцев</span><span>СБР или аккредитив</span></div>') +
    sec('Коммуникации', util && '<div class="three">' + util + '</div>') +
    sec('О локации', '<p>' + e(o.lead) + '</p><ul>' + (o.adv || []).map(function (a) { return '<li>' + e(a) + '</li>'; }).join('') + '</ul>') +
    sec('Участки и цены', masses && '<table>' + masses + '</table>') +
    sec('Безопасная сделка', '<ul>' + D.safe.map(function (s) { return '<li><b>' + s[0] + '</b> — ' + s[1].charAt(0).toLowerCase() + s[1].slice(1) + '</li>'; }).join('') + '</ul>') +
    sec('Что строится и планируется рядом', projects) +
    '<div class="photos">' + rest.slice(0, pairs).map(function (p) { return img(p); }).join('') + rest.slice(pairs).concat(plans).map(function (p) { return img(p, 'wide'); }).join('') + '</div>' +
    '<footer>' + (o.updated ? 'Цены и условия на ' + e(o.updated) + '. ' : '') + 'Не является публичной офертой, окончательные условия фиксируются в договоре. Сроки соседних проектов зависят от их застройщиков; роста цены на землю мы не гарантируем.</footer>';
  document.title = o.name;

  var ready = Promise.all(Array.prototype.map.call(document.images, function (i) {
    return i.complete ? null : new Promise(function (done) { i.onload = i.onerror = done; });
  }).concat(document.fonts.ready));

  function print() {
    ready.then(function () {
      // одна длинная страница, как выгрузка для телефона; где браузер это не умеет, получится обычный A4
      var style = document.getElementById('page-size') || document.head.appendChild(document.createElement('style'));
      style.id = 'page-size';
      sheet.style.width = '720px';
      style.textContent = '@page { size: 720px ' + (sheet.scrollHeight + 4) + 'px; margin: 0; }';
      sheet.style.width = '';
      window.print();
    });
  }
  save.addEventListener('click', print);
  if (params.get('print')) print();
})();
