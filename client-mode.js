// Режим «С клиентом»: риелтор показывает сайт клиенту, служебная информация скрыта.
// Что именно прячется, перечислено в style.css (блок «С клиентом»). Подключается в <head>, чтобы не было вспышки.
// Это защита от взгляда через плечо, а не от доступа: данные остаются в коде страницы.
(function () {
  var KEY = 'axiom_client_mode', root = document.documentElement;
  function saved() { try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; } }
  var on = saved();
  function apply() { if (on) root.dataset.client = 'on'; else delete root.dataset.client; }
  apply();

  // Комиссию видит только тот, кто вошёл в кабинет (ключ входа ставит app.js).
  function checkAgent() {
    var token = null;
    try { token = sessionStorage.getItem('axiom_token'); } catch (e) { /* приватный режим */ }
    if (token) root.dataset.agent = 'on'; else delete root.dataset.agent;
  }
  checkAgent();
  window.addEventListener('pageshow', checkAgent); // возврат кнопкой «Назад» после выхода

  document.addEventListener('DOMContentLoaded', function () {
    var menu = document.querySelector('.side-user .menu-group');
    if (!menu) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'theme-btn client-btn'; b.setAttribute('role', 'switch');
    b.title = 'Скрывает продавца, контакты, документы, подборки и кабинет. Включайте, когда показываете участки клиенту.';
    b.innerHTML = '<svg class="i" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.500 3-5.500 6.500-5.500s6.500 2 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.800c2.100.7 3.500 2.500 3.500 5.200"/></svg><span>С клиентом</span><i class="switch" aria-hidden="true"></i>';
    menu.insertBefore(b, menu.firstChild);
    function paint() { b.setAttribute('aria-checked', on); }
    paint();

    var page = document.body.dataset.page, main = document.querySelector('.main');
    if (main && (page === 'selections' || page === 'cabinet')) {
      main.insertAdjacentHTML('beforeend', '<div class="client-lock sel-empty"><h2>Раздел скрыт</h2><p>Включён режим «С клиентом». Выключите его в меню, чтобы увидеть этот раздел.</p><a href="index.html" class="btn btn-accent">К участкам</a></div>');
    }

    b.addEventListener('click', function () {
      on = !on; apply(); paint();
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* приватный режим */ }
      var m = document.querySelector('.modal'); if (m) { m.remove(); document.body.classList.remove('no-scroll'); }
      if (window.AxiomUI) window.AxiomUI.toast(on ? 'Режим «С клиентом» включён' : 'Режим «С клиентом» выключен');
    });
    // переключили в другой вкладке — повторяем здесь
    window.addEventListener('storage', function (e) { if (e.key === KEY) { on = saved(); apply(); paint(); } });
  });
})();
