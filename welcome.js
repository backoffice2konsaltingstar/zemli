// Страница приветствия: запоминает приглашение из ссылки и показывает вошедшему кнопку «К участкам».
(function () {
  var ref = (new URLSearchParams(location.search).get('ref') || '').trim();
  if (!/^[A-Za-z0-9]{4,20}$/.test(ref)) ref = '';
  var token = null;
  try {
    if (ref) localStorage.setItem('axiom_ref', ref); else ref = localStorage.getItem('axiom_ref') || '';
    token = localStorage.getItem('axiom_token');
    if (token && !(JSON.parse(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).e > Date.now())) token = null;
  } catch (e) { token = null; }

  if (token) {
    document.querySelectorAll('[data-enter], [data-join]').forEach(function (a) { a.href = 'index.html'; a.textContent = 'Перейти к участкам'; });
  } else if (ref) {
    var q = '?ref=' + encodeURIComponent(ref);
    document.querySelectorAll('[data-join]').forEach(function (a) { a.href = 'register.html' + q; a.textContent = 'Зарегистрироваться'; });
    document.querySelector('.w-invited').hidden = false;
  }
})();
