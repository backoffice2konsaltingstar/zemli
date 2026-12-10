// Объекты видят только вошедшие агенты. Остальных отправляем на страницу приветствия.
// Это пропуск на уровне страницы: настоящую проверку входа делает скрипт Google (кабинет, фиксации).
(function () {
  var KEY = 'axiom_token';
  function alive() {
    try {
      var t = localStorage.getItem(KEY);
      if (!t) return false;
      var p = t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
      while (p.length % 4) p += '=';
      if (JSON.parse(atob(p)).e > Date.now()) return true;
      localStorage.removeItem(KEY);
    } catch (e) { /* повреждённый ключ или приватный режим */ }
    return false;
  }
  function check() {
    if (!alive()) { document.documentElement.style.visibility = 'hidden'; location.replace('welcome.html'); }
  }
  check();
  window.addEventListener('pageshow', check); // возврат кнопкой «Назад» после выхода
  window.addEventListener('storage', function (e) { if (e.key === KEY) check(); });
})();
