// Раздел «Избранное»: карточки объектов, отмеченных сердечком. Список хранится в браузере.
(function () {
  'use strict';
  if (document.body.dataset.page !== 'favorites') return;
  var UI = window.AxiomUI, OBJ = window.AXIOM_OBJECTS || {}, esc = UI.esc;
  var box = document.getElementById('plots'), empty = document.getElementById('fav-empty'), count = document.getElementById('fav-count');
  var HEART = '<svg class="i" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

  function card(key) {
    var fav = '<button type="button" class="fav on" aria-pressed="true" aria-label="Убрать из избранного">' + HEART + '</button>';
    var o = Object.prototype.hasOwnProperty.call(OBJ, key) ? OBJ[key] : null;
    if (!o) { // карточка-заглушка из каталога, данных по ней пока нет
      var n = (key.match(/^plot-(\d+)\.html$/) || [])[1];
      if (!n) return '';
      return '<article class="plot" data-key="' + esc(key) + '"><a href="index.html#plots" class="plot-link"><div class="plot-photo"><span class="ph">[ФОТО УЧАСТКА]</span>' + fav +
        '</div><h3>Участок ' + n + '</h3><div class="plot-meta"><span>Скоро появится на сайте</span></div></a></article>';
    }
    return '<article class="plot" data-key="' + esc(key) + '"><a href="' + esc(key) + '" class="plot-link">' +
      '<div class="plot-photo" data-photos="' + esc(o.photos.join(',')) + '"><img src="' + esc(o.photos[0]) + '" alt="' + esc(o.name) + '">' + fav + '</div>' +
      '<div class="plot-loc">' + esc(o.location) + '</div><h3>' + esc(o.name) + '</h3>' +
      '<div class="plot-meta"><span>Участок ' + esc(o.area) + '</span><span>Дома ' + esc(o.houses) + '</span></div>' +
      '<div class="tags">' + o.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<div class="price">' + esc(o.price) + '</div></a></article>';
  }

  function paintCount() {
    var n = box.children.length;
    count.textContent = n ? '(' + n + ')' : '';
    empty.hidden = n > 0;
  }

  box.innerHTML = UI.favs().map(String).map(card).join('');
  UI.initCardSliders(box);
  paintCount();

  box.addEventListener('click', function (e) {
    var b = e.target.closest('.fav'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var el = b.closest('.plot');
    UI.toggleFav(el.dataset.key);
    el.remove(); paintCount();
    UI.toast('Убрано из избранного');
  });
})();
