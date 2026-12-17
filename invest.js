/* Персональная финансовая модель инвестора. Структура и ставки — из шаблона «Прогноз доходности… для оптовых инвесторов». */
(function () {
  'use strict';
  // все параметры, кроме количества участков, задаются в админке (вкладка «Финмодель»)
  var P = window.AxiomData.model;
  var MIN_COUNT = 10;

  var form = document.getElementById('model-form');
  var box = document.getElementById('model');
  var err = form.querySelector('.login-error');
  var el = form.elements;
  var nf = new Intl.NumberFormat('ru-RU');
  // участок, с карточки которого открыли модель
  var key = new URLSearchParams(location.search).get('object');
  var object = (window.AXIOM_OBJECTS || {})[key];
  if (object && !Object.prototype.hasOwnProperty.call(window.AXIOM_OBJECTS, key)) object = null;

  function rub(n) { return nf.format(Math.round(n)) + ' ₽'; }
  function pct(n) { return nf.format(Math.round(n * 100) / 100) + '%'; }
  function esc(v) {
    return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function read() {
    var count = Number(el.count.value);
    if (!(count >= MIN_COUNT && count <= 1000 && count % 1 === 0)) return 'Укажите целое количество участков от 10 до 1000';
    var d = { investor: el.investor.value.trim(), count: count, cost: P.cost, sale: (object && object.priceNum) || P.price,
      months: P.months, fee: P.fee, ads: P.ads, tax: P.tax, landRate: P.land_tax, share: P.share };
    if (!(d.cost > 0 && d.sale > 0 && d.months > 0 && d.fee + d.ads <= 100)) return 'Параметры модели заданы неверно, сообщите администратору';
    return d;
  }

  function calc(d) {
    var m = {};
    m.invest = d.cost * d.count;
    m.revenue = d.sale * d.count;
    m.fee = m.revenue * d.fee / 100;
    m.ads = m.revenue * d.ads / 100;
    m.costs = m.fee + m.ads;
    m.ebitda = m.revenue - m.costs;
    m.landTax = d.cost * d.landRate / 100 * d.months / 12;
    m.saleTax = m.revenue * d.tax / 100;
    m.net = m.ebitda - m.landTax - m.saleTax;
    m.spread = m.net - m.invest;
    // убыток целиком на инвесторе, долей делится только прибыль
    m.profit = m.spread > 0 ? m.spread * d.share / 100 : m.spread;
    m.roi = m.profit / m.invest * 100;
    m.annual = m.roi * 12 / d.months;
    return m;
  }

  function row(n, name, value, cls) {
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + n + '</td><td>' + name + '</td><td>' + value + '</td></tr>';
  }
  var GAP = '<tr class="gap"><td></td><td></td><td></td></tr>';

  function render(d) {
    var m = calc(d);
    var title = 'Прогноз доходности инвестиций в земельные массивы Крыма для оптовых инвесторов';
    var today = new Date().toLocaleDateString('ru-RU');
    document.getElementById('sheet').innerHTML =
      '<h2>' + title + '</h2>' +
      (object ? '<div class="sheet-object"><img src="' + esc(object.photos[0]) + '" alt=""><div><strong>' + esc(object.name) +
        '</strong><span>' + esc(object.location) + '</span><p>' + esc(object.lead) + '</p></div></div>' : '') +
      '<p class="sheet-who">' + (d.investor ? 'Для: <b>' + esc(d.investor) + '</b> · ' : '') + 'Расчёт от ' + today + '</p>' +
      '<table><thead><tr><th>№</th><th>Прогнозируемый срок возврата инвестированного капитала</th><th>' + d.months + ' мес.</th></tr></thead><tbody>' +
      row('1.1', 'Стоимость упакованного и подготовленного к продаже земельного участка 6 соток', rub(d.cost)) +
      row('1.2', 'Кол-во участков после межевания в 1-м массиве', d.count) +
      row('1', 'Итого сумма инвестиций', rub(m.invest), 'total') + GAP +
      row('2.1', 'Потенциальная цена продажи по рынку в розницу за 1 участок', rub(d.sale)) +
      row('2.2', 'Кол-во участков в реализацию', d.count) +
      row('2', 'Выручка от продажи земельных участков', rub(m.revenue), 'total') + GAP +
      row('3.1', 'Услуги отдела продаж УК по реализации земельных участков, ' + pct(d.fee), rub(m.fee)) +
      row('3.2', 'Привлечение клиентов (маркетинг, брокеры, трафик и т. п.), ' + pct(d.ads), rub(m.ads)) +
      row('3', 'Расходы на продажу земельных участков', rub(m.costs), 'total') + GAP +
      row('4.1', 'Операционная прибыль (EBITDA)', rub(m.ebitda), 'strong') +
      row('4.2', 'Ставка земельного налога, в год', nf.format(d.landRate) + '%') +
      row('4.3', 'Сумма земельного налога за срок', rub(m.landTax)) +
      row('4.4', 'Ставка налога с продажи', pct(d.tax)) +
      row('4.5', 'Сумма налога с продажи', rub(m.saleTax)) +
      row('4.6', 'Чистая прибыль', rub(m.net), 'strong') +
      row('4.7', 'Возврат тела инвестиций инвестору', rub(m.invest)) +
      row('4.8', 'Прибыль к распределению', rub(m.spread)) +
      row('4.9', 'Доля инвестора (от прибыли к распределению)', pct(d.share)) +
      row('4', 'Чистая прибыль инвестора', rub(m.profit), 'total') + GAP +
      row('', 'ROI за весь период', Math.round(m.roi) + '%') +
      row('', 'Возврат инвестиций, годовых', Math.round(m.annual) + '%', 'strong') +
      '</tbody></table>' +
      '<p class="sheet-note">Расчёт прогнозный и не является гарантией дохода или публичной офертой. Фактические цена продажи, срок, расходы и налоги могут отличаться.</p>';
    document.title = 'Финансовая модель' + (object ? ' — ' + object.name : '') + (d.investor ? ' — ' + d.investor : '') + ' — Axiom Crim';
    box.hidden = false;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = read();
    if (typeof d === 'string') { err.textContent = d; err.style.display = 'block'; box.hidden = true; return; }
    err.style.display = 'none';
    render(d);
    box.scrollIntoView({ behavior: 'smooth' });
  });
  // изменили значения — старый расчёт убираем, чтобы не отправить неактуальный
  form.addEventListener('input', function () { box.hidden = true; });
  document.getElementById('model-print').addEventListener('click', function () { window.print(); });
})();
