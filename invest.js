/* Персональная финансовая модель инвестора. Структура и ставки — из шаблона «Прогноз доходности… для оптовых инвесторов». */
(function () {
  'use strict';
  var COST = 500000;          // участок 6 соток в оптовом массиве
  var SALE_FEE = 20;          // услуги отдела продаж УК, % выручки
  var ADS = 30;               // привлечение клиентов, % выручки
  var LAND_TAX = 0.0003;      // 0,03% в год; как в шаблоне — от стоимости одного участка
  var DEF = { wholesale: { count: 10, price: 1800000 }, retail: { count: 1, price: 1800000 } };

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
  function num(name) {
    var v = el[name].value.replace(/\s/g, '').replace(',', '.');
    return v === '' || !/^\d+(\.\d+)?$/.test(v) ? NaN : Number(v);
  }
  function esc(v) {
    return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function setType(type) {
    el.type.value = type;
    el.count.value = DEF[type].count;
    el.price.value = object ? object.priceNum : DEF[type].price;
    form.querySelector('[data-price-label]').textContent = type === 'retail' ? 'Цена покупки участка, ₽' : 'Средняя цена участка в розницу, ₽';
    form.querySelectorAll('[data-only]').forEach(function (x) { x.hidden = x.dataset.only !== type; });
    box.hidden = true; err.style.display = 'none';
  }

  function read() {
    var type = el.type.value, retail = type === 'retail';
    var d = { type: type, investor: el.investor.value.trim(), count: num('count'), tax: num('tax'), months: num('months'), share: num('share') };
    var price = num('price');
    d.cost = retail ? price : COST;
    d.sale = retail ? num('sale') : price;
    d.fee = retail ? num('fee') : SALE_FEE;
    d.ads = retail ? num('ads') : ADS;
    if (retail && !(d.count === 1 || d.count === 2)) return 'Розничный инвестор покупает 1 или 2 участка';
    if (!retail && !(d.count >= 10 && d.count % 1 === 0)) return 'Оптовый инвестор покупает от 10 участков';
    if (!(price > 0)) return 'Укажите цену участка';
    if (!(d.sale > 0)) return 'Укажите ожидаемую цену продажи';
    if (!(d.months >= 1 && d.months <= 120)) return 'Срок — от 1 до 120 месяцев';
    if (!(d.tax >= 0 && d.tax <= 100)) return 'Налог — от 0 до 100%';
    if (!(d.share >= 0 && d.share <= 100)) return 'Прибыль инвестора — от 0 до 100%';
    if (!(d.fee >= 0 && d.ads >= 0 && d.fee + d.ads <= 100)) return 'Проверьте проценты расходов';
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
    m.landTax = d.cost * LAND_TAX * d.months / 12;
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
    var m = calc(d), retail = d.type === 'retail';
    var title = 'Прогноз доходности инвестиций в земельные ' + (retail ? 'участки Крыма' : 'массивы Крыма для оптовых инвесторов');
    var today = new Date().toLocaleDateString('ru-RU');
    document.getElementById('sheet').innerHTML =
      '<h2>' + title + '</h2>' +
      (object ? '<div class="sheet-object"><img src="' + esc(object.photos[0]) + '" alt=""><div><strong>' + esc(object.name) +
        '</strong><span>' + esc(object.location) + '</span><p>' + esc(object.lead) + '</p></div></div>' : '') +
      '<p class="sheet-who">' + (d.investor ? 'Для: <b>' + esc(d.investor) + '</b> · ' : '') + 'Расчёт от ' + today + '</p>' +
      '<table><thead><tr><th>№</th><th>Прогнозируемый срок возврата инвестированного капитала</th><th>' + d.months + ' мес.</th></tr></thead><tbody>' +
      row('1.1', retail ? 'Стоимость земельного участка 6 соток' : 'Стоимость упакованного и подготовленного к продаже земельного участка 6 соток', rub(d.cost)) +
      row('1.2', retail ? 'Количество участков' : 'Кол-во участков после межевания в 1-м массиве', d.count) +
      row('1', 'Итого сумма инвестиций', rub(m.invest), 'total') + GAP +
      row('2.1', 'Потенциальная цена продажи по рынку в розницу за 1 участок', rub(d.sale)) +
      row('2.2', 'Кол-во участков в реализацию', d.count) +
      row('2', 'Выручка от продажи земельных участков', rub(m.revenue), 'total') + GAP +
      row('3.1', 'Услуги отдела продаж УК по реализации земельных участков, ' + pct(d.fee), rub(m.fee)) +
      row('3.2', 'Привлечение клиентов (маркетинг, брокеры, трафик и т. п.), ' + pct(d.ads), rub(m.ads)) +
      row('3', 'Расходы на продажу земельных участков', rub(m.costs), 'total') + GAP +
      row('4.1', 'Операционная прибыль (EBITDA)', rub(m.ebitda), 'strong') +
      row('4.2', 'Ставка земельного налога, в год', '0,03%') +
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

  el.type.addEventListener('change', function () { setType(el.type.value); });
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
  setType(new URLSearchParams(location.search).get('type') === 'wholesale' ? 'wholesale' : 'retail');
})();
