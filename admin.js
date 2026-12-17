// Админка: карточки участков, фото, тексты и выплаты. Права проверяет скрипт Google-таблицы.
(function () {
  'use strict';
  var API = window.AXIOM.API_URL, D = window.AxiomData, UI = window.AxiomUI, seed = window.AXIOM_SEED;
  var e = D.esc, rub = D.rub, toast = UI.toast;
  var token = localStorage.getItem('axiom_token');
  var errBox = document.getElementById('adm-error'), root = document.getElementById('adm');
  var tabObjects = document.getElementById('tab-objects'), tabDeals = document.getElementById('tab-deals'), tabTexts = document.getElementById('tab-texts');
  var data = null, draft = null, dirty = false;

  function fail(text) { errBox.textContent = text; errBox.style.display = 'block'; }
  function api(action, payload) {
    var body = JSON.stringify(Object.assign({ action: action, token: token }, payload || {}));
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) {
          var text = (d && d.error) || 'Ошибка. Попробуйте позже';
          if (/Сесси/.test(text)) { localStorage.removeItem('axiom_token'); location.href = 'login.html'; }
          throw new Error(text === 'Неизвестное действие' ? 'Скрипт таблицы старый: вставьте новый Code.gs, выполните setup и выпустите новую версию.' : text);
        }
        return d.data;
      });
  }
  window.addEventListener('beforeunload', function (ev) { if (dirty) { ev.preventDefault(); ev.returnValue = ''; } });

  document.querySelectorAll('[data-tab]').forEach(function (t) {
    t.addEventListener('click', function () {
      document.querySelectorAll('[data-tab]').forEach(function (x) {
        x.classList.toggle('active', x === t); document.getElementById('tab-' + x.dataset.tab).hidden = x !== t;
      });
      if (t.dataset.tab === 'deals') loadDeals();
    });
  });

  function load() {
    return api('admin_catalog').then(function (d) {
      data = d;
      data.objects.sort(function (a, b) { return a.sort - b.sort; });
      // чтобы на этом компьютере сайт сразу показывал свежие карточки
      try { localStorage.setItem(D.cacheKey, JSON.stringify({ managed: d.managed, objects: d.objects.filter(function (o) { return o.published; }), texts: d.texts })); } catch (x) { /* приватный режим */ }
      root.hidden = false;
      renderList(); renderTexts(); renderModel();
    }).catch(function (x) { fail(x.message); });
  }

  /* ---------- список ---------- */

  function renderList() {
    draft = null; dirty = false;
    if (!data.managed) {
      tabObjects.innerHTML = '<div class="panel"><h2>Карточки ещё не перенесены в таблицу</h2><p class="sub">Сейчас на сайте ' + seed.objects.length +
        ' участка из файлов сайта. Перенесите их один раз, после этого их можно менять и добавлять новые.</p><button type="button" class="btn btn-accent" data-import>Перенести карточки сайта</button></div>';
      return;
    }
    tabObjects.innerHTML = '<div class="adm-top"><button type="button" class="btn btn-accent" data-new>Добавить участок</button></div>' +
      data.objects.map(function (o) {
        var ph = (o.photos || [])[0];
        return '<div class="adm-row">' + (ph ? '<img src="' + e(ph.src) + '" alt="">' : '<span class="adm-noimg">нет фото</span>') +
          '<div><strong>' + e(o.name) + '</strong><small>от ' + rub(o.price) + ' · ' + (o.published ? 'на сайте' : '<b class="adm-off">скрыт</b>') + '</small></div>' +
          '<button type="button" class="btn btn-line btn-small" data-edit-id="' + e(o.id) + '">Изменить</button></div>';
      }).join('');
  }

  /* ---------- форма карточки ---------- */

  function field(key, label, opts) {
    opts = opts || {};
    var v = draft[key] === undefined || draft[key] === null ? '' : draft[key];
    var input = opts.area ? '<textarea data-f="' + key + '" rows="' + (opts.rows || 3) + '">' + e(v) + '</textarea>'
      : '<input data-f="' + key + '" value="' + e(v) + '"' + (opts.num ? ' inputmode="decimal"' : '') + '>';
    return '<label class="field' + (opts.wide ? ' deal-wide' : '') + '">' + label + input + '</label>';
  }
  function sub(listName, i, key, label, area) {
    var v = draft[listName][i][key]; v = v === undefined ? '' : v;
    return '<label class="field' + (area ? ' deal-wide' : '') + '">' + label + (area ? '<textarea data-l="' + listName + '" data-i="' + i + '" data-k="' + key + '" rows="3">' + e(v) + '</textarea>'
      : '<input data-l="' + listName + '" data-i="' + i + '" data-k="' + key + '" value="' + e(v) + '">') + '</label>';
  }
  function tools(listName, i) {
    return '<span class="adm-tools"><button type="button" data-move="' + listName + '" data-i="' + i + '" data-d="-1" title="Выше / левее">←</button>' +
      '<button type="button" data-move="' + listName + '" data-i="' + i + '" data-d="1" title="Ниже / правее">→</button>' +
      '<button type="button" data-del="' + listName + '" data-i="' + i + '" title="Убрать">✕</button></span>';
  }
  function upload(label, target, many) {
    return '<label class="btn btn-line btn-small adm-upload">' + label + '<input type="file" accept="image/*"' + (many ? ' multiple' : '') + ' data-upload="' + target + '" hidden></label>';
  }

  function renderForm() {
    var photos = draft.photos.map(function (p, i) {
      return '<figure><img src="' + e(p.src) + '" alt="">' + tools('photos', i) +
        '<input data-l="photos" data-i="' + i + '" data-k="alt" value="' + e(p.alt) + '" placeholder="Подпись" aria-label="Подпись к фото">' +
        '<label class="check"><input type="checkbox" data-l="photos" data-i="' + i + '" data-k="plan"' + (p.plan ? ' checked' : '') + '><span>Это схема или план</span></label>' +
        (i === 0 ? '<figcaption>Главное фото</figcaption>' : '') + '</figure>';
    }).join('');
    var masses = draft.masses.map(function (m, i) {
      return '<div class="adm-item">' + tools('masses', i) + '<div class="deal-grid">' + sub('masses', i, 'n', 'Номер массива') + sub('masses', i, 'note', 'Пометка (расстояние и т. п.)') +
        sub('masses', i, 'price', 'Цена за участок, ₽') + sub('masses', i, 'kn', 'Кадастровый номер') + sub('masses', i, 'url', 'Ссылка на кадастровую карту', true) + '</div></div>';
    }).join('');
    var projects = draft.projects.map(function (p, i) {
      return '<div class="adm-item">' + tools('projects', i) + '<div class="adm-proj">' + (p.img ? '<img src="' + e(p.img) + '" alt="">' : '') + upload(p.img ? 'Заменить фото' : 'Загрузить фото', 'project:' + i) + '</div>' +
        '<div class="deal-grid">' + sub('projects', i, 'name', 'Название') + sub('projects', i, 'status', 'Стадия (строится, проектируется…)') + sub('projects', i, 'srcTitle', 'Источник: название') +
        sub('projects', i, 'srcUrl', 'Источник: ссылка', true) + sub('projects', i, 'text', 'Описание', true) + '</div></div>';
    }).join('');

    tabObjects.innerHTML = '<div class="adm-top"><button type="button" class="btn btn-line btn-small" data-back>← К списку</button>' +
      (draft.id ? '<a class="btn btn-line btn-small" target="_blank" href="' + e(D.keyOf(draft)) + '">Открыть на сайте</a>' : '') + '</div>' +
      '<form class="panel deal-form fix-form" id="obj-form" novalidate>' +
      '<label class="check"><input type="checkbox" data-f="published"' + (draft.published ? ' checked' : '') + '><span>Показывать на сайте</span></label>' +
      '<h2>Основное</h2><div class="deal-grid">' + field('name', 'Название') + field('short', 'Короткое название') + field('price', 'Цена «от», ₽', { num: true }) +
      field('area', 'Площадь участка, соток', { num: true }) + field('use', 'Назначение') + field('label', 'Метка (например, Локация 1)') +
      field('district', 'Район') + field('address', 'Адрес') + field('sort', 'Порядок в каталоге', { num: true }) +
      field('lat', 'Широта (для карты)', { num: true }) + field('lon', 'Долгота (для карты)', { num: true }) + field('updated', 'Условия на дату') +
      field('lead', 'Краткое описание', { area: true, wide: true, rows: 2 }) + field('advText', 'Преимущества: каждое с новой строки', { area: true, wide: true, rows: 6 }) +
      field('tagsText', 'Метки через запятую') + field('electricity', 'Электричество') + field('water', 'Вода') + field('sewer', 'Канализация') +
      field('tour', 'Ссылка на 3D-тур') + field('video', 'Ссылка на видео') + field('shah', 'Ссылка на шахматку') + '</div>' +
      '<label class="check"><input type="checkbox" data-f="tariffs"' + (draft.tariffs ? ' checked' : '') + '><span>Показывать тарифы «Стандартный / Комфортный / Максимальная скидка» (скидки 400 000 и 800 000 ₽ за два участка)</span></label>' +
      '<h2>Фото</h2><div class="adm-photos">' + photos + '</div><div>' + upload('Добавить фото', 'photos', true) + '</div>' +
      '<h2>Участки и цены</h2>' + masses + '<div><button type="button" class="btn btn-line btn-small" data-add="masses">Добавить массив</button></div>' +
      '<h2>Что строится рядом</h2>' + projects + '<div><button type="button" class="btn btn-line btn-small" data-add="projects">Добавить проект</button></div>' +
      '<div class="login-error" role="alert"></div><div class="adm-save"><button type="submit" class="btn btn-accent">Сохранить</button></div></form>';
  }

  function openForm(o) {
    draft = JSON.parse(JSON.stringify(o));
    draft.advText = (draft.adv || []).join('\n');
    draft.tagsText = (draft.tags || []).join(', ');
    draft.photos = draft.photos || []; draft.masses = draft.masses || [];
    draft.projects = (draft.projects || []).map(function (p) { var s = (p.sources || [])[0] || {}; p.srcTitle = s.title || ''; p.srcUrl = s.url || ''; return p; });
    renderForm();
    window.scrollTo(0, 0);
  }

  function blank() {
    var last = data.objects[data.objects.length - 1];
    return { id: '', published: false, sort: (last ? last.sort : 0) + 10, name: '', area: 6, use: 'ЛПХ', tags: ['ЛПХ', 'Рассрочка 12 мес.'], adv: [], photos: [], masses: [], projects: [], tariffs: false };
  }

  function collect() {
    var o = JSON.parse(JSON.stringify(draft));
    o.adv = o.advText.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    o.tags = o.tagsText.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    o.price = Number(String(o.price || '').replace(/\s/g, ''));
    ['area', 'lat', 'lon', 'sort'].forEach(function (k) { o[k] = Number(String(o[k] || '').replace(',', '.')) || 0; });
    o.masses.forEach(function (m) { m.price = Number(String(m.price || '').replace(/\s/g, '')); });
    o.projects.forEach(function (p) {
      // первый источник редактируется в форме, остальные сохраняются как были
      p.sources = (p.srcUrl ? [{ title: p.srcTitle, url: p.srcUrl }] : []).concat((p.sources || []).slice(1));
    });
    return o;
  }

  function onInput(ev) {
    var t = ev.target;
    if (!draft || t.type === 'file') return;
    var v = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.f) draft[t.dataset.f] = v;
    else if (t.dataset.l) draft[t.dataset.l][t.dataset.i][t.dataset.k] = v;
    else return;
    dirty = true;
  }
  tabObjects.addEventListener('input', onInput);

  // уменьшаем фото в браузере: быстрее грузится и на сайте, и на Диск
  function shrink(file) {
    return createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bmp) {
      var k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      var c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.85).split(',')[1];
    }, function () { throw new Error('Не удалось открыть «' + file.name + '». Нужен JPG или PNG (HEIC с iPhone сначала сохраните как JPG).'); });
  }

  // файлы грузятся по очереди; done вызывается после каждого
  function sendFiles(input, done) {
    var files = Array.prototype.slice.call(input.files), label = input.parentNode, was = label.firstChild.textContent, n = 0;
    label.classList.add('busy');
    return files.reduce(function (chain, file) {
      return chain.then(function () {
        label.firstChild.textContent = 'Загружаем ' + (++n) + ' из ' + files.length + '…';
        return shrink(file).then(function (b64) { return api('admin_upload', { data: b64 }); }).then(function (r) { done(r.url); });
      });
    }, Promise.resolve())
      .catch(function (x) { toast(x.message); })
      .then(function () { label.classList.remove('busy'); label.firstChild.textContent = was; input.value = ''; });
  }

  var uploading = false;
  tabObjects.addEventListener('change', function (ev) {
    var input = ev.target;
    if (input.type !== 'file') { onInput(ev); return; }
    var target = input.dataset.upload.split(':'), form = draft;
    uploading = true;
    sendFiles(input, function (url) {
      if (draft !== form) return;
      if (target[0] === 'photos') draft.photos.push({ src: url, alt: '', plan: false });
      else draft.projects[target[1]].img = url;
      dirty = true;
    }).then(function () { uploading = false; if (draft === form) renderForm(); });
  });

  tabObjects.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    if (uploading) { ev.preventDefault(); return toast('Дождитесь окончания загрузки фото'); }
    if (b.hasAttribute('data-import')) {
      b.disabled = true; b.textContent = 'Переносим…';
      api('admin_import', { objects: seed.objects }).then(load).then(function () { toast('Карточки перенесены'); })
        .catch(function (x) { toast(x.message); b.disabled = false; b.textContent = 'Перенести карточки сайта'; });
    } else if (b.hasAttribute('data-new')) openForm(blank());
    else if (b.dataset.editId) openForm(data.objects.filter(function (o) { return o.id === b.dataset.editId; })[0]);
    else if (b.hasAttribute('data-back')) {
      if (dirty && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Выйти без сохранения?'; return; }
      renderList();
    } else if (b.dataset.add) {
      draft[b.dataset.add].push({}); dirty = true; renderForm();
    } else if (b.dataset.move || b.dataset.del) {
      var list = draft[b.dataset.move || b.dataset.del], i = Number(b.dataset.i);
      if (b.dataset.del) list.splice(i, 1);
      else { var j = i + Number(b.dataset.d); if (j < 0 || j >= list.length) return; list.splice(j, 0, list.splice(i, 1)[0]); }
      dirty = true; renderForm();
    }
  });

  tabObjects.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var form = ev.target, btn = form.querySelector('[type="submit"]'), err = form.querySelector('.login-error');
    function bad(t) { err.textContent = t; err.style.display = 'block'; btn.disabled = false; btn.textContent = 'Сохранить'; }
    if (uploading) return bad('Дождитесь окончания загрузки фото');
    var o = collect();
    if (!String(o.name || '').trim()) return bad('Укажите название участка');
    if (!(o.price > 0)) return bad('Укажите цену числом');
    if (o.published && !o.photos.length) return bad('Добавьте хотя бы одно фото или снимите «Показывать на сайте»');
    err.style.display = 'none'; btn.disabled = true; btn.textContent = 'Сохраняем…';
    api('admin_save', { object: o }).then(function () { dirty = false; return load(); })
      .then(function () { toast('Сохранено. Посетители увидят изменения при следующем открытии страницы'); })
      .catch(function (x) { bad(x.message); });
  });

  /* ---------- сделки и выплаты ---------- */

  function sel(d, field, list, label) {
    return '<select data-deal="' + e(d.id) + '" data-field="' + field + '" aria-label="' + label + '">' + list.map(function (x) {
      return '<option value="' + e(x[0]) + '"' + (x[0] === d[field] ? ' selected' : '') + '>' + e(x[1]) + '</option>';
    }).join('') + '</select>';
  }
  function renderDeals(rows) {
    tabDeals.innerHTML = '<div class="panel"><p class="sub">Проверьте сделку и выберите «Подтверждено»: сумма уйдёт агенту в «К выплате». После перевода денег поставьте «Выплачено».</p>' +
      (rows.length ? '<div class="table-wrap"><table class="deals"><thead><tr><th>Агент</th><th>Инвестор</th><th>Этап</th><th class="n">Сумма</th><th>Закрепление</th><th>Агенту</th><th>Пригласившему 5%</th></tr></thead><tbody>' +
        rows.map(function (d) {
          var statuses = ['На проверке', 'Закреплён', 'Отклонён', 'Сделка'].map(function (x) { return [x, x]; });
          var current = d.status === 'Срок истёк' || d.status === 'Освобождён' ? '<small>' + e(d.status) + '</small>' : '';
          return '<tr><td>' + e(d.agent) + '</td><td>' + e(d.client_name) + '<small>' + e(d.client_phone) + '</small><small>' + e(d.plot) + '</small></td>' +
            '<td>' + e(d.stage) + '<small>' + (d.investor_type === 'wholesale' ? 'оптовый' : 'розничный') + '</small></td>' +
            '<td class="n">' + (d.deal_sum ? rub(d.deal_sum) : '—') + '</td><td>' + sel(d, 'status', statuses, 'Закрепление') + current + '</td>' +
            '<td>' + (d.stage === 'Сделка' && d.reward ? '<b>' + rub(d.reward) + '</b>' + sel(d, 'payout', [['', 'Не подтверждено'], ['Подтверждено', 'Подтверждено'], ['Выплачено', 'Выплачено']], 'Выплата агенту') : '—') + '</td>' +
            '<td>' + (d.ref_bonus && d.stage === 'Сделка' && d.payout ? '<b>' + rub(d.ref_bonus) + '</b><small>' + e(d.inviter) + '</small>' + sel(d, 'ref_payout', [['', 'Не выплачено'], ['Выплачено', 'Выплачено']], 'Выплата пригласившему') : '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="muted-line">Агенты пока не добавляли инвесторов.</p>') + '</div>';
  }
  function loadDeals() {
    tabDeals.innerHTML = '<p class="muted-line">Загружаем…</p>';
    api('admin_deals').then(renderDeals).catch(function (x) { tabDeals.innerHTML = '<p class="muted-line">' + e(x.message) + '</p>'; });
  }
  tabDeals.addEventListener('change', function (ev) {
    var s = ev.target;
    if (!s.dataset.deal) return;
    s.disabled = true;
    api('admin_deal', { id: s.dataset.deal, field: s.dataset.field, value: s.value })
      .then(function (d) { renderDeals(d.rows); toast('Сохранено'); })
      .catch(function (x) { toast(x.message); loadDeals(); });
  });

  /* ---------- тексты ---------- */

  function renderTexts() {
    tabTexts.innerHTML = '<form class="panel deal-form fix-form"><p class="sub">Пустое поле вернёт стандартный текст.</p>' + seed.texts.map(function (t) {
      var key = t[0], v = data.texts[key] || t[2];
      if (key === 'manager_photo') return '<div class="field">' + e(t[1]) + '<div class="adm-proj"><img src="' + e(v) + '" alt="">' + upload('Заменить фото', 'manager') + '</div><input type="hidden" name="' + key + '" value="' + e(v) + '"></div>';
      var long = /lead/.test(key);
      return '<label class="field">' + e(t[1]) + (long ? '<textarea name="' + key + '" rows="3" maxlength="600">' + e(v) + '</textarea>' : '<input name="' + key + '" maxlength="600" value="' + e(v) + '">') + '</label>';
    }).join('') + '<div><button type="submit" class="btn btn-accent">Сохранить тексты</button></div></form>';
  }
  tabTexts.addEventListener('change', function (ev) {
    var input = ev.target;
    if (input.type !== 'file') return;
    sendFiles(input, function (url) {
      var form = tabTexts.querySelector('form');
      form.elements.manager_photo.value = url;
      input.closest('.adm-proj').querySelector('img').src = url;
      toast('Фото загружено. Нажмите «Сохранить тексты»');
    });
  });
  tabTexts.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var form = ev.target, btn = form.querySelector('[type="submit"]'), out = {};
    seed.texts.forEach(function (t) {
      var v = form.elements[t[0]].value.trim();
      out[t[0]] = v === t[2] ? '' : v;   // стандартный текст в таблицу не пишем
    });
    btn.disabled = true;
    api('admin_texts', { texts: out }).then(load).then(function () { toast('Тексты сохранены'); })
      .catch(function (x) { toast(x.message); btn.disabled = false; });
  });

  /* ---------- параметры финмодели (хранятся в листе texts) ---------- */

  var tabModel = document.getElementById('tab-model');
  function renderModel() {
    tabModel.innerHTML = '<form class="panel deal-form fix-form" novalidate><p class="sub">Эти значения подставляются в финансовую модель. Агент выбирает только количество участков. Пустое поле вернёт стандартное значение.</p>' +
      '<div class="login-error" role="alert"></div><div class="deal-grid">' + seed.model.map(function (p) {
        return '<label class="field">' + e(p[1]) + '<input name="' + p[0] + '" inputmode="decimal" maxlength="12" value="' + e(data.texts[p[0]] || p[2]) + '"></label>';
      }).join('') + '</div><div><button type="submit" class="btn btn-accent">Сохранить параметры</button></div></form>';
  }
  tabModel.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var form = ev.target, btn = form.querySelector('[type="submit"]'), err = form.querySelector('.login-error'), out = {}, val = {}, bad = '';
    seed.model.forEach(function (p) {
      var v = form.elements[p[0]].value.replace(/\s/g, '').replace(',', '.') || p[2], n = Number(v);
      var money = /_(cost|price)$/.test(p[0]), months = /_months$/.test(p[0]);
      var ok = /^\d+(\.\d+)?$/.test(v) && (money ? n > 0 : months ? n >= 1 && n <= 120 && n % 1 === 0 : n <= 100);
      if (!ok && !bad) bad = 'Проверьте поле «' + p[1] + '»';
      val[p[0]] = n;
      out[p[0]] = n === Number(p[2]) ? '' : v;
    });
    if (!bad && val.model_fee + val.model_ads > 100) bad = 'Услуги отдела продаж и привлечение клиентов вместе не больше 100%';
    err.textContent = bad; err.style.display = bad ? 'block' : 'none';
    if (bad) return;
    btn.disabled = true;
    api('admin_texts', { texts: out }).then(load).then(function () { toast('Параметры сохранены'); })
      .catch(function (x) { toast(x.message); btn.disabled = false; });
  });

  if (!API) fail('Админка заработает после подключения таблицы.');
  else load();
})();
