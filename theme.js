// Светлая и тёмная тема. Подключается в <head>, чтобы страница не мигала. Выбор хранится в браузере.
(function () {
  var KEY = 'axiom_theme', root = document.documentElement;
  var theme = 'dark';
  try { if (localStorage.getItem(KEY) === 'light') theme = 'light'; } catch (e) { /* приватный режим */ }
  root.dataset.theme = theme;

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('button');
    b.type = 'button';
    function paint() {
      var light = root.dataset.theme === 'light';
      b.innerHTML = '<svg class="i" viewBox="0 0 24 24">' + (light
        ? '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'
        : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>') +
        '</svg>' + (light ? 'Тёмная тема' : 'Светлая тема');
    }
    var menu = document.querySelector('.side-user .menu-group');
    b.className = menu ? 'theme-btn' : 'theme-btn theme-float';
    (menu || document.body).appendChild(b);
    paint();
    b.addEventListener('click', function () {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem(KEY, root.dataset.theme); } catch (e) { /* приватный режим */ }
      paint();
    });
  });
})();
