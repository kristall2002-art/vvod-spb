(function () {
  "use strict";
  // Telegram: по платформе, а не по initData — с зелёной кнопки под полем ввода Telegram initData не даёт (02.12.2026)
  var TGW = window.Telegram && window.Telegram.WebApp;
  var TG = TGW && (TGW.initData || (TGW.platform && TGW.platform !== "unknown")) ? TGW : null;
  var MX = !TG && window.WebApp && window.WebApp.initData ? window.WebApp : null;  // MAX (st.max.ru/js/max-web-app.js)
  var Q = new URLSearchParams(location.search);
  var PLATFORM = TG ? "tg" : MX ? "max" : (Q.get("p") === "max" ? "max" : "tg");
  var MAX_BOT = "https://max.ru/id780453702801_4_bot";
  var INIT = TG ? TG.initData : MX ? MX.initData : "";
  var TK = Q.get("tk") || "";  // ключ запуска от бота: клиент узнаётся и без initData
  var AUTH = !!(INIT || TK);
  var PREVIEW = AUTH ? "" : (Q.get("preview") || "");
  var API = "https://rinazolotareva.ru/vvod-api/";  // посредник на reg.ru: адрес нашего сервера из России не открывается (02.12.2026)
  var SITE = "https://kristall2002-art.github.io/vvod-spb/";
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  var MONTHS_N = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
  var WD = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];

  var S = { services: [], slots: [], days: [], busy: {}, picked: [], order: "", files: 0, project: "", bot: "", phone: "",
            date: "", slot: "", payUrl: "", offer: SITE + "offerta.html" };
  function $(id) { return document.getElementById(id); }
  var STEP_OF = { "s-svc": 1, "s-obj": 2, "s-visit": 3, "s-pay": 4 };
  function stepsHtml(n) {
    var second = needsProject() ? "Проект и квартира" : "Квартира";
    var L = needsVisit() ? ["Услуги", second, "Выезд", "Оплата"] : ["Услуги", second, "Оплата"];
    if (!needsVisit() && n === 4) n = 3;
    return L.map(function (x, i) {
      var k = i + 1, cls = k < n ? " done" : k === n ? " cur" : "";
      return (i ? '<b class="' + (i < n ? "done" : "") + '"></b>' : "") + '<div class="sp' + cls + '"><i>' + (k < n ? "✓" : k) + '</i><span>' + x + '</span></div>';
    }).join("");
  }
  function show(id) {
    Array.prototype.forEach.call(document.querySelectorAll(".screen"), function (s) { s.classList.add("hidden"); });
    $(id).classList.remove("hidden"); window.scrollTo(0, 0);
    var st = $(id).querySelector(".steps"); if (st && STEP_OF[id]) { st.innerHTML = stepsHtml(STEP_OF[id]); st.classList.toggle("many", needsVisit()); }
  }
  function auth(o) { o.platform = PLATFORM; o.initData = INIT; if (TK) o.tk = TK; if (PREVIEW) o.preview = PREVIEW; return o; }
  function post(path, body) {
    return fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(auth(body)) })
      .then(function (r) { return r.json(); });
  }
  function openLink(url) { try { if (TG) { TG.openLink(url); return; } if (MX) { MX.openLink(url); return; } } catch (e) {} window.open(url, "_blank"); }
  function writeUs() {
    var link = "https://t.me/" + (S.bot || "vvod_spb_bot");
    try { if (TG) { TG.openTelegramLink(link); TG.close(); return; } if (MX) { MX.openMaxLink(MAX_BOT); MX.close(); return; } } catch (e) {}
    window.open(link, "_blank");
  }
  function renderMy(list) {
    var box = $("my-list"); box.innerHTML = "";
    if (!list || !list.length) { $("my-box").classList.add("hidden"); return; }
    list.forEach(function (o) {
      var d = document.createElement("div"); d.className = "my";
      d.innerHTML = "<b></b><span></span>";
      d.firstChild.textContent = o.id + " · " + rub(o.price) + " · " + o.status_ru;
      d.lastChild.textContent = o.services_ru.join(", ") + (o.visit_ru ? " · выезд " + o.visit_ru : "");
      if (o.progress) {  // срок готовности: прошло / осталось (слово Сергея 03.12.2026)
        var pr = document.createElement("div"); pr.className = "prog" + (o.progress.ready ? " ready" : "");
        pr.innerHTML = '<div class="bar"><i></i></div><small></small>';
        pr.querySelector("i").style.width = o.progress.pct + "%"; pr.querySelector("small").textContent = o.progress.text;
        d.appendChild(pr);
      }
      if (o.delivery) { var dl = document.createElement("small"); dl.className = "dl"; dl.textContent = "📦 Доставка: " + o.delivery; d.appendChild(dl); }
      if (o.passport === "done") { var pd = document.createElement("small"); pd.className = "dl"; pd.textContent = "🪪 Паспортные данные получены"; d.appendChild(pd); }
      if (o.pay_url) { var a = document.createElement("a"); a.href = "#"; a.textContent = " Оплатить"; a.onclick = function (e) { e.preventDefault(); openLink(o.pay_url); }; d.lastChild.appendChild(a); }
      box.appendChild(d);
    });
    $("my-box").classList.remove("hidden");
    renderTodo(list);
  }
  // --- что ждёт клиента по оплаченным заказам: паспорт для договора, выбор доставки — карточками вверху первого экрана ---
  var MY = [];
  function renderTodo(list) {
    MY = list || []; var box = $("todo"); box.innerHTML = "";
    MY.forEach(function (o) {
      if (o.passport === "need") todoCard(box, "🪪 Заказ " + o.id + ": для договоров нужны паспортные данные заказчика", "Вписать паспортные данные", function () { openPass(o.id); });
      if (o.delivery_ask) todoCard(box, "📦 Заказ " + o.id + ": документы готовы. Выберите, как доставить", "Выбрать доставку", function () { openDlv(o); });
    });
    box.classList.toggle("hidden", !box.firstChild);
  }
  function todoCard(box, text, btn, fn) {
    var d = document.createElement("div"); d.className = "todo"; d.innerHTML = "<p></p><button class='main pay' type='button'></button>";
    d.firstChild.textContent = text; d.lastChild.textContent = btn; d.lastChild.onclick = fn; box.appendChild(d);
  }
  // --- паспорт заказчика: реквизиты уходят прямо на reg.ru (Россия), наш сервер даёт только ключ формы (слово Сергея 03.12.2026) ---
  var PASS = { order: "" };
  function openPass(oid) { PASS.order = oid; $("pass-order").textContent = "Заказ " + oid; err("pass-error", ""); show("s-pass"); }
  $("p-consent").onclick = function (e) { e.preventDefault(); openLink(SITE + "soglasie.html"); };
  // «что впишут, то впишут» (слово Сергея 04.12.2026): обязательны только ФИО в любом виде и согласие, остальное — как ввели
  var NET_ERR = "Нет связи с сервером. Проверьте интернет и нажмите «Отправить» ещё раз — вписанное не пропадёт.";
  function isNet(e) { return !e || e.name === "TypeError" || /fetch|network|load failed/i.test(e.message || ""); }
  function retry(fn, n) { return fn().catch(function (e) { if (n > 0 && isNet(e)) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return retry(fn, n - 1); }); throw e; }); }
  $("pass-send").onclick = function () {
    err("pass-error", "");
    var v = { fio: $("p-fio").value.trim(), birth_date: $("p-birth").value, birth_place: $("p-bplace").value.trim(), ser: $("p-ser").value.trim(),
              num: $("p-num").value.trim(), issued_date: $("p-idate").value, issued_by: $("p-iby").value.trim(), code: $("p-code").value.trim(),
              reg_addr: $("p-reg").value.trim(), consent: $("p-ok").checked };
    var bad = !v.fio ? "Впишите фамилию заказчика." : !v.consent ? "Отметьте согласие на обработку персональных данных." : "";
    if (bad) { err("pass-error", bad); return; }
    var b = $("pass-send"); b.disabled = true; b.textContent = "⏳ Отправляем…";
    retry(function () { return post("passtoken", { order_id: PASS.order }); }, 2).then(function (t) {
      if (!t.ok) { var e = new Error(t.error || "Не получилось. Закройте приложение и откройте снова."); e.name = "AppError"; throw e; }
      v.token = t.token;
      return retry(function () {
        return fetch(t.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) }).then(function (r) { return r.json(); });
      }, 2);
    }).then(function (r) {
      b.disabled = false; b.textContent = "Отправить";
      if (!r.ok) { err("pass-error", r.error || "Не получилось. Нажмите «Отправить» ещё раз."); return; }
      ["p-fio", "p-birth", "p-bplace", "p-ser", "p-num", "p-idate", "p-iby", "p-code", "p-reg"].forEach(function (id) { $(id).value = ""; });
      $("p-ok").checked = false;
      $("done-icon").textContent = "✅"; $("done-title").textContent = "Паспортные данные получены";
      $("done-text").textContent = "Спасибо! Подставим их в договоры по заказу " + PASS.order + ". В чат с ботом их писать не нужно.";
      $("done-summary").textContent = ""; $("pay-again").classList.add("hidden"); show("s-done");
      MY.forEach(function (o) { if (o.id === PASS.order) o.passport = "done"; }); renderMy(MY);
    }).catch(function (e) { b.disabled = false; b.textContent = "Отправить"; err("pass-error", e && e.name === "AppError" ? e.message : NET_ERR); });
  };
  // --- выбор доставки, когда документы готовы: Ozon по умолчанию, Яндекс — срочно; входит в стоимость (слово Сергея 03.12.2026) ---
  var DLV = { order: "" };
  function dlvMethod() { var r = document.querySelector('input[name="dlv"]:checked'); return r ? r.value : ""; }
  function dlvPaint() {
    var m = dlvMethod();
    Array.prototype.forEach.call(document.querySelectorAll('input[name="dlv"]'), function (r) { r.parentNode.classList.toggle("on", r.checked); });
    $("dlv-lbl").textContent = m === "yandex" ? "Адрес в Петербурге и удобное время" : "Адрес пункта Ozon или домашний адрес";
    $("dlv-addr").placeholder = m === "yandex" ? "Улица, дом, квартира, подъезд, этаж; когда удобно" : "Город, улица, дом, квартира или адрес пункта Ozon";
  }
  Array.prototype.forEach.call(document.querySelectorAll('input[name="dlv"]'), function (r) { r.onchange = dlvPaint; });
  function openDlv(o) {
    DLV.order = o.id; $("dlv-order").textContent = "Заказ " + o.id; err("dlv-error", "");
    var m = o.delivery_method || "ozon";
    Array.prototype.forEach.call(document.querySelectorAll('input[name="dlv"]'), function (r) { r.checked = r.value === m; });
    dlvPaint(); show("s-dlv");
  }
  $("dlv-send").onclick = function () {
    err("dlv-error", "");
    var m = dlvMethod(), a = $("dlv-addr").value.trim();
    if (!m) { err("dlv-error", "Выберите способ доставки."); return; }
    if (a.length < 5) { err("dlv-error", "Напишите адрес доставки."); return; }
    var b = $("dlv-send"); b.disabled = true; b.textContent = "⏳ Сохраняем…";
    post("delivery", { order_id: DLV.order, method: m, address: a }).then(function (r) {
      b.disabled = false; b.textContent = "Сохранить";
      if (!r.ok) { err("dlv-error", r.error || "Не получилось. Попробуйте ещё раз."); return; }
      $("dlv-addr").value = "";
      $("done-icon").textContent = "📦"; $("done-title").textContent = "Доставку записали";
      $("done-text").textContent = r.delivery + ". Когда передадим документы в доставку, напишем в чат с ботом.";
      $("done-summary").textContent = ""; $("pay-again").classList.add("hidden"); show("s-done");
      MY.forEach(function (o) { if (o.id === DLV.order) { o.delivery_ask = false; o.delivery = r.delivery; } }); renderMy(MY);
    }).catch(function () { b.disabled = false; b.textContent = "Сохранить"; err("dlv-error", "Нет связи с сервером. Попробуйте ещё раз."); });
  };
  function rub(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽"; }
  function picked() { return S.services.filter(function (s) { return S.picked.indexOf(s.code) >= 0; }); }
  function total() { return picked().reduce(function (a, s) { return a + s.price; }, 0); }
  function needsVisit() { return picked().some(function (s) { return s.visit; }); }
  function needsProject() { return picked().some(function (s) { return s.project; }); }
  // --- телефон на шаге 2, после выбора услуг (слово Сергея 02.12.2026): «Поделиться телефоном» (requestContact → контакт приходит боту, приложение опрашивает сервер), как у Ольги
  function renderPhone() {
    var have = !!S.phone;
    $("phone-ask").classList.toggle("hidden", have); $("phone-have").classList.toggle("hidden", !have);
    $("phone-box").classList.toggle("need", !have); $("phone-box").classList.toggle("ok", have);
    if (have) $("phone-val").textContent = S.phone;
  }
  function phoneTyped() { return $("phone").value.trim(); }
  function showPhoneInput() { $("phone").focus(); }
  // номер любой записью: 8 921…, +7 921…, 921… без кода, со скобками и дефисами; 7 цифр — городской петербургский (812)
  function normPhone(v) {
    var plus = /^\s*\+/.test(v), d = String(v).replace(/\D/g, "");
    if (d.length === 11 && (d[0] === "8" || d[0] === "7")) d = d.slice(1);
    else if (d.length === 7) d = "812" + d;
    else if (plus && d.length >= 11 && d.length <= 15) return "+" + d;  // номер другой страны — как есть
    if (d.length !== 10) return "";
    return "+7 " + d.slice(0, 3) + " " + d.slice(3, 6) + "-" + d.slice(6, 8) + "-" + d.slice(8);
  }
  function savePhone() {
    var ph = normPhone(phoneTyped());
    if (!ph) { err("phone-err", phoneTyped() ? "Не похоже на номер. Например: 8\u00a0921\u00a0123\u201145\u201167 или 123\u201145\u201167" : "Впишите номер телефона."); return; }
    err("phone-err", ""); S.phone = ph; renderPhone();
    if (AUTH) post("phone", { phone: ph }).catch(function () {});
  }
  function pollPhone(n) {
    post("whoami", {}).then(function (r) {
      if (r.phone) { S.phone = r.phone; renderPhone(); return; }
      if (n > 0) setTimeout(function () { pollPhone(n - 1); }, 1500); else showPhoneInput();
    }).catch(function () { if (n > 0) setTimeout(function () { pollPhone(n - 1); }, 1500); });
  }
  $("phone-share").onclick = function () {
    if (MX && MX.requestContact) {  // MAX отдаёт номер прямо приложению — сохраняем на сервере
      try {
        MX.requestContact().then(function (r) {
          var ph = findPhone(r);
          if (!ph) { showPhoneInput(); return; }
          S.phone = ph; renderPhone(); post("phone", { phone: ph }).catch(function () {});
        }).catch(showPhoneInput);
      } catch (e) { showPhoneInput(); }
      return;
    }
    if (!(TG && TG.requestContact)) { showPhoneInput(); return; }
    try { TG.requestContact(function (ok) { if (ok) pollPhone(8); else showPhoneInput(); }); } catch (e) { showPhoneInput(); }
  };
  function findPhone(o) {  // номер в ответе MAX: ищем первое поле, похожее на телефон
    if (o == null) return "";
    if (typeof o === "string" || typeof o === "number") { var t = String(o).replace(/[^\d+]/g, ""); return /^\+?\d{10,15}$/.test(t) ? (t[0] === "+" ? t : "+" + t) : ""; }
    if (typeof o === "object") { for (var k in o) { var f = findPhone(o[k]); if (f) return f; } }
    return "";
  }
  $("phone-save").onclick = savePhone;
  $("phone").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); savePhone(); } };
  $("phone").oninput = function () { err("phone-err", ""); };
  $("phone-change").onclick = function () { $("phone").value = S.phone; S.phone = ""; renderPhone(); showPhoneInput(); };
  function ruDate(iso) { var d = new Date(iso + "T12:00:00"); return WD[(d.getDay() + 6) % 7] + ", " + d.getDate() + " " + MONTHS[d.getMonth()]; }
  function err(id, text) { var e = $(id); if (!text) { e.classList.add("hidden"); return; } e.textContent = text; e.classList.remove("hidden"); }

  // --- 1. услуги ---
  function renderSvc() {
    $("svc-list").innerHTML = "";
    S.services.forEach(function (s, i) {
      var l = document.createElement("label"); l.className = "svc" + (S.picked.indexOf(s.code) >= 0 ? " on" : "");
      l.innerHTML = '<input type="checkbox"><div class="row"><div><b></b><small></small></div><span class="price"></span></div>';
      l.querySelector("b").textContent = (i + 1) + ". " + s.title;
      l.querySelector("small").textContent = s.about + (s.visit ? " Нужен выезд кадастрового инженера." : "");
      if (s.includes) {  // «Что входит в пакет» — раскрывается по нажатию (слово Сергея 03.12.2026)
        var t = document.createElement("a"); t.className = "write inc-btn"; t.href = "#"; t.textContent = "Что входит в пакет ▾";
        var box = document.createElement("div"); box.className = "inc hidden";
        s.includes.forEach(function (g) {
          var h = document.createElement("b"); h.textContent = g[0]; box.appendChild(h);
          var ul = document.createElement("ol"); g[1].forEach(function (x) { var li = document.createElement("li"); li.textContent = x; ul.appendChild(li); }); box.appendChild(ul);
        });
        if (s.includes_note) { var n = document.createElement("p"); n.textContent = s.includes_note; box.appendChild(n); }
        t.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var open = box.classList.toggle("hidden"); t.textContent = open ? "Что входит в пакет ▾" : "Свернуть ▴"; };
        box.onclick = function (e) { e.preventDefault(); e.stopPropagation(); };
        var col = l.querySelector(".row > div"); col.appendChild(t); col.appendChild(box);
      }
      if (s.write) {  // техплан: «есть возможность подать удалённо — свяжитесь с нами» → кнопка в чат с ботом
        var w = document.createElement("a"); w.className = "write"; w.textContent = "Написать"; w.href = "#";
        w.onclick = function (e) { e.preventDefault(); e.stopPropagation(); writeUs(); };
        l.querySelector(".row > div").appendChild(w);  // под описанием: в ряду с ценой на узком экране сжимал заголовок в столбик
      }
      l.querySelector(".price").textContent = rub(s.price);
      var cb = l.querySelector("input"); cb.checked = S.picked.indexOf(s.code) >= 0;
      cb.onchange = function () {
        S.picked = S.services.map(function (x) { return x.code; }).filter(function (c) { return c === s.code ? cb.checked : S.picked.indexOf(c) >= 0; });
        l.classList.toggle("on", cb.checked);
        updSvc();
      };
      $("svc-list").appendChild(l);
    });
    updSvc();
  }
  function updSvc() {
    var b = $("to-obj"), n = S.picked.length;
    $("svc-list").classList.toggle("need", !n);
    var st = $("s-svc").querySelector(".steps"); if (st) { st.innerHTML = stepsHtml(1); st.classList.toggle("many", needsVisit()); }  // шагов 3 или 4 — смотря нужен ли выезд
    b.disabled = !n; b.textContent = n ? "Далее" : "Отметьте услугу";
  }
  $("to-obj").onclick = function () {
    $("proj-box").classList.toggle("hidden", !needsProject());
    $("obj-h").textContent = needsProject() ? "Проект и квартира" : "Квартира";
    show("s-obj");
  };

  // --- 2. проект и квартира ---
  $("file").onchange = function () {
    var fs = this.files; if (!fs || !fs.length) return;
    var fd = new FormData(); var a = auth({});
    Object.keys(a).forEach(function (k) { fd.append(k, a[k]); });
    if (S.order) fd.append("order_id", S.order);
    Array.prototype.forEach.call(fs, function (f) { fd.append("files[]", f, f.name); });
    var st = $("file-status"); st.className = "status"; st.textContent = "⏳ Загружаем…"; st.classList.remove("hidden");
    fetch(API + "upload", { method: "POST", body: fd }).then(function (r) { return r.json(); }).then(function (d) {
      $("file").value = "";
      if (!d.ok) { st.className = "status err"; st.textContent = d.error || "Не получилось. Попробуйте ещё раз."; return; }
      S.order = d.order_id; S.files = d.files;
      st.textContent = "✅ Файлов прикреплено: " + d.files + (d.limit ? ". Больше не поместится." : "");
      $("drop-text").textContent = "📎 Добавить ещё";
    }).catch(function () { st.className = "status err"; st.textContent = "Нет связи с сервером. Попробуйте ещё раз."; });
  };
  $("to-visit").onclick = function () {
    err("obj-error", "");
    if (!S.phone && phoneTyped()) savePhone();  // вписал номер, но «Сохранить» не нажал
    if (!S.phone) { err("obj-error", "Нужен телефон — поделитесь им кнопкой вверху или впишите номер."); return; }
    if ($("addr").value.trim().length < 5) { err("obj-error", "Напишите точный адрес квартиры — как в проекте."); return; }
    if (needsProject()) {
      if ($("project_code").value.trim().length < 2) { err("obj-error", "Укажите шифр проекта, согласованного в МВК."); return; }
      if ($("project_org").value.trim().length < 2) { err("obj-error", "Укажите проектную организацию — кто сделал проект."); return; }
      if (!$("project_date").value) { err("obj-error", "Укажите дату согласования проекта."); return; }
      if (!$("works_start").value || !$("works_end").value) { err("obj-error", "Выберите на календаре начало и конец работ."); $("period").classList.add("need"); return; }
      if ($("works_end").value < $("project_date").value) { err("obj-error", "Дата окончания работ раньше даты согласования проекта — проверьте даты."); return; }
    }
    if (needsVisit()) { renderCal(); show("s-visit"); } else { summary(); show("s-pay"); }
  };

  // --- 3. день выезда ---
  function renderCal() {
    var box = $("cal"); box.innerHTML = "";
    if (!S.days.length) { box.textContent = "Свободных дней пока нет — напишите в чат с ботом."; return; }
    var byMonth = {};
    S.days.forEach(function (d) { var k = d.slice(0, 7); (byMonth[k] = byMonth[k] || []).push(d); });
    Object.keys(byMonth).sort().forEach(function (k) {
      var y = +k.slice(0, 4), m = +k.slice(5, 7) - 1;
      var h = document.createElement("div"); h.className = "month"; h.textContent = MONTHS_N[m] + (y !== new Date().getFullYear() ? " " + y : ""); box.appendChild(h);
      var g = document.createElement("div"); g.className = "grid" + (S.date ? "" : " need");
      WD.forEach(function (w) { var e = document.createElement("div"); e.className = "wd"; e.textContent = w; g.appendChild(e); });
      var first = new Date(y, m, 1), pad = (first.getDay() + 6) % 7;
      for (var i = 0; i < pad; i++) { var e = document.createElement("div"); e.className = "empty"; g.appendChild(e); }
      var dim = new Date(y, m + 1, 0).getDate();
      for (var d = 1; d <= dim; d++) {
        var iso = k + "-" + (d < 10 ? "0" + d : d);
        var b = document.createElement("button"); b.textContent = d; b.type = "button";
        var ok = byMonth[k].indexOf(iso) >= 0 && (S.busy[iso] || []).length < S.slots.length;
        b.disabled = !ok; if (iso === S.date) b.classList.add("on");
        b.onclick = (function (iso) { return function () { S.date = iso; S.slot = ""; renderCal(); renderSlots(); updVisit(); }; })(iso);
        g.appendChild(b);
      }
      box.appendChild(g);
    });
  }
  function renderSlots() {
    var box = $("slots"); box.innerHTML = ""; box.classList.toggle("hidden", !S.date);
    box.classList.toggle("need", !!S.date && !S.slot);
    if (!S.date) return;
    S.slots.forEach(function (s) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = s;
      b.disabled = (S.busy[S.date] || []).indexOf(s) >= 0; b.classList.toggle("on", s === S.slot);
      b.onclick = function () { S.slot = s; renderSlots(); updVisit(); };
      box.appendChild(b);
    });
  }
  function updVisit() {
    var b = $("to-pay");
    b.disabled = !(S.date && S.slot);
    b.textContent = S.date && S.slot ? "Далее" : (S.date ? "Выберите время" : "Выберите день");
  }
  $("to-pay").onclick = function () { summary(); show("s-pay"); };

  // --- 4. оплата ---
  function summary() {
    var box = $("summary"); box.innerHTML = "";
    picked().forEach(function (s) { var d = document.createElement("div"); d.innerHTML = "<span></span><b></b>"; d.firstChild.textContent = s.short; d.lastChild.textContent = rub(s.price); box.appendChild(d); });
    var t = document.createElement("div"); t.className = "sum"; t.innerHTML = "<span>Итого, одной оплатой</span><b></b>"; t.lastChild.textContent = rub(total()); box.appendChild(t);
    var p = document.createElement("p"); p.className = "muted small";
    p.textContent = "🏠 " + $("addr").value.trim() + (needsProject() ? "\n📐 Проект " + $("project_code").value.trim() + " · " + $("project_org").value.trim() + "\n📅 Согласован " + ruDate($("project_date").value) + "\n🛠 Работы: " + ruDate($("works_start").value) + " — " + ruDate($("works_end").value) : "")
      + (needsVisit() ? "\n📅 Выезд: " + ruDate(S.date) + ", " + S.slot : "") + "\n📞 " + S.phone + (S.files ? "\n📎 Файлов: " + S.files : "")
      + (needsProject() ? "\n⏱ Пакет готовим 3 дня\n🪪 После оплаты попросим паспортные данные заказчика для договоров" : "") + "\n📦 Доставка входит в стоимость: Ozon или, если срочно, Яндекс. Адрес спросим, когда документы будут готовы";
    box.appendChild(p);
    payLabel();
  }
  function payLabel() { $("pay").textContent = $("promo").value.trim() ? "Оплатить промокодом" : "Оплатить " + rub(total()); }
  $("promo").oninput = function () { err("pay-error", ""); payLabel(); };
  $("pay-back").onclick = function () { show(needsVisit() ? "s-visit" : "s-obj"); };
  $("offer").onclick = function (e) { e.preventDefault(); openLink(S.offer); };
  $("pay").onclick = function () {
    err("pay-error", "");
    var email = $("email").value.trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err("pay-error", "Проверьте адрес почты."); return; }
    var promo = $("promo").value.trim();
    var b = $("pay"); b.disabled = true; b.textContent = promo ? "⏳ Проверяем промокод…" : "⏳ Создаём ссылку на оплату…";
    post("order", { order_id: S.order, services: S.picked, address: $("addr").value.trim(), phone: S.phone, email: email,
                    project_code: $("project_code").value.trim(), project_org: $("project_org").value.trim(),
                    project_date: $("project_date").value, works_start: $("works_start").value, works_end: $("works_end").value,
                    visit_date: needsVisit() ? S.date : null, visit_slot: needsVisit() ? S.slot : null, promo: promo })
    .then(function (r) {
      b.disabled = false; summary();
      if (!r.ok) {
        err("pay-error", r.error || "Не получилось. Попробуйте ещё раз.");
        if (r.busy) fetch(API + "config").then(function (x) { return x.json(); }).then(function (c) { S.busy = c.busy || {}; S.slot = ""; renderCal(); renderSlots(); updVisit(); show("s-visit"); });
        return;
      }
      S.order = r.order_id; S.payUrl = r.pay_url || "";
      $("done-summary").textContent = "🧾 Заказ " + r.order_id + "\n" + picked().map(function (s) { return "• " + s.short + " — " + rub(s.price); }).join("\n") + "\n💰 Итого: " + rub(r.price);
      if (r.promo) {
        $("done-icon").textContent = "✅"; $("done-title").textContent = "Оплата получена — проба";
        $("done-text").textContent = "Промокод: деньги не списывались, заказ пробный, исполнителям ничего не ушло. "
          + "В чат с ботом пришло то же сообщение, что получит клиент после настоящей оплаты.";
        $("pay-again").classList.add("hidden");
      } else if (r.test) {
        $("done-icon").textContent = "🧪"; $("done-title").textContent = "Просмотр: оплата выключена";
        $("done-text").textContent = "В настоящем приложении здесь откроется оплата ЮKassa, а в чат с ботом придёт заказ с кнопкой «Оплатить».";
        $("pay-again").classList.add("hidden");
      } else {
        $("done-text").textContent = (r.again ? "Этот заказ уже создан — даём ту же ссылку. " : "")
          + "Оплатите заказ на странице ЮKassa. Оплата подтвердится сама в течение минуты. Ссылка действует 1 час. Заказ с кнопкой оплаты продублировали в чат с ботом.";
        openLink(S.payUrl); watch();
      }
      show("s-done");
    }).catch(function () { b.disabled = false; summary(); err("pay-error", "Нет связи с сервером. Попробуйте ещё раз."); });
  };
  $("pay-again").onclick = function () { if (S.payUrl) openLink(S.payUrl); };
  $("close").onclick = function () { try { if (TG) { TG.close(); return; } if (MX) { MX.close(); return; } } catch (e) {} history.back(); };
  Array.prototype.forEach.call(document.querySelectorAll("[data-back]"), function (b) { b.onclick = function () { show(b.getAttribute("data-back")); }; });

  var timer = null;
  function watch() {
    clearInterval(timer);
    timer = setInterval(function () {
      post("status", { order_id: S.order }).then(function (r) {
        if (r.ok && ["paid", "scheduled", "done"].indexOf(r.status) >= 0) {
          clearInterval(timer);
          $("done-icon").textContent = "✅"; $("done-title").textContent = "Оплата получена";
          $("done-text").textContent = "Заказ в работе. " + (needsProject() ? "Пакет готовим 3 дня — сколько осталось, видно в «Ваших заказах». " : "")
            + (needsVisit() ? "Специалист позвонит накануне выезда. " : "") + (needsProject() ? "Для договоров впишите паспортные данные заказчика — кнопка в чате с ботом или в «Ваших заказах». " : "") + "Как только документы будут готовы, пришлём их в чат и спросим, как доставить.";
          $("pay-again").classList.add("hidden");
        } else if (r.ok && r.status === "cancelled") {
          clearInterval(timer);
          $("done-icon").textContent = "⌛"; $("done-title").textContent = "Ссылка на оплату истекла";
          $("done-text").textContent = "Деньги не списаны. Заказ сохранён: оплатить можно кнопкой в чате с ботом.";
          $("pay-again").classList.add("hidden");
        }
      }).catch(function () {});
    }, 5000);
  }

  window.VV = { post: post, show: show, openLink: openLink, INIT: INIT || TK, PREVIEW: PREVIEW, rub: rub, ruDate: ruDate };

  // --- размер текста A−/A+ и тема ☀/☾ — как у Ольги Шевелевой (слово Сергея 03.12.2026) ---
  var FSL = [.9, 1, 1.1, 1.2, 1.32, 1.45], FSI = typeof window.__fsi === "number" ? window.__fsi : 1;
  function fsApply(save) {
    document.documentElement.style.setProperty("--k", FSL[FSI]);
    Array.prototype.forEach.call(document.querySelectorAll("[data-fs]"), function (b) { b.disabled = (+b.dataset.fs < 0 && FSI <= 0) || (+b.dataset.fs > 0 && FSI >= FSL.length - 1); });
    if (save) try { localStorage.setItem("vvod_fs", String(FSI)); } catch (e) {}
  }
  var THC = null; try { var tv = localStorage.getItem("vvod_th"); if (tv === "d" || tv === "l") THC = tv; } catch (e) {}
  function thSys() { try { return !!(window.__thSys && window.__thSys()); } catch (e) { return false; } }
  function thDark() { return THC === "d" || (THC !== "l" && thSys()); }
  function thApply() {
    var d = thDark(), r = document.documentElement; r.classList.toggle("dk", d); r.style.colorScheme = d ? "dark" : "light";
    Array.prototype.forEach.call(document.querySelectorAll("[data-th]"), function (b) { b.setAttribute("aria-checked", d ? "true" : "false"); });
    var c = d ? "#0f1729" : "#fbfcfe";
    if (TG) try { TG.setHeaderColor(c); TG.setBackgroundColor(c); if (TG.isVersionAtLeast && TG.isVersionAtLeast("7.10")) TG.setBottomBarColor(c); } catch (e) {}
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-fs]"), function (b) {
    b.onclick = function () { var n = Math.max(0, Math.min(FSL.length - 1, FSI + (+b.dataset.fs))); if (n === FSI) return; FSI = n; fsApply(true); };
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-th]"), function (b) {
    b.onclick = function () {
      THC = thDark() ? "l" : "d"; var r = document.documentElement; r.classList.add("thx"); thApply(); setTimeout(function () { r.classList.remove("thx"); }, 380);
      try { localStorage.setItem("vvod_th", THC); } catch (e) {}
      if (TG && TG.HapticFeedback) try { TG.HapticFeedback.selectionChanged(); } catch (e) {}
    };
  });
  fsApply(false); thApply();

  // --- период работ: начало и конец на одном календаре, как календарь Ольги (слово Сергея 03.12.2026) ---
  var W = { a: "", b: "" };
  function isoOf(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function shortRu(iso) { var d = new Date(iso + "T12:00:00"); return d.getDate() + " " + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : ""); }
  function daysBetween(a, b) { return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5) + 1; }
  function dWord(n) { var m = n % 10, h = n % 100; return n + " " + (m === 1 && h !== 11 ? "день" : m >= 2 && m <= 4 && (h < 12 || h > 14) ? "дня" : "дней"); }
  function wsHint() {
    var h = $("ws-hint"), b = $("ws-done");
    if (!W.a) { h.innerHTML = "Нажмите день, когда <b>начались</b> работы"; b.disabled = true; b.textContent = "Выберите начало работ"; }
    else if (!W.b) { h.innerHTML = "Начало — <b>" + shortRu(W.a) + "</b>. Теперь нажмите день, когда работы <b>закончились</b>"; b.disabled = true; b.textContent = "Выберите конец работ"; }
    else { h.innerHTML = "<b>" + shortRu(W.a) + " — " + shortRu(W.b) + "</b> · " + dWord(daysBetween(W.a, W.b)); b.disabled = false; b.textContent = "Готово"; }
  }
  function wsPaint() {
    Array.prototype.forEach.call($("ws-scroll").querySelectorAll("button[data-d]"), function (c) {
      var d = c.getAttribute("data-d"), end = W.b || W.a;
      c.classList.remove("sel", "in"); c.innerHTML = String(+d.slice(8));
      if (d === W.a || d === W.b) {
        c.classList.add("sel");
        if (W.b && W.a !== W.b) c.innerHTML += "<small>" + (d === W.a ? "начало" : "конец") + "</small>";
        else if (!W.b) c.innerHTML += "<small>начало</small>";
      } else if (W.a && W.b && d > W.a && d < W.b) c.classList.add("in");
    });
    wsHint();
  }
  function wsBuild() {
    var sc = $("ws-scroll"); sc.innerHTML = "";
    var now = new Date(), today = isoOf(now);
    for (var k = 23; k >= 0; k--) {  // два года назад — по текущий месяц: работы уже закончены
      var first = new Date(now.getFullYear(), now.getMonth() - k, 1), y = first.getFullYear(), m = first.getMonth();
      var h = document.createElement("div"); h.className = "month"; h.textContent = MONTHS_N[m] + " " + y; sc.appendChild(h);
      var g = document.createElement("div"); g.className = "grid";
      for (var i = 0, pad = (first.getDay() + 6) % 7; i < pad; i++) { var e = document.createElement("div"); e.className = "empty"; g.appendChild(e); }
      for (var d = 1, dim = new Date(y, m + 1, 0).getDate(); d <= dim; d++) {
        var iso = isoOf(new Date(y, m, d)), c = document.createElement("button"); c.type = "button"; c.setAttribute("data-d", iso); c.textContent = d;
        if (iso > today) c.disabled = true;
        if (iso === today) c.classList.add("today");
        c.onclick = (function (iso) { return function () {
          if (!W.a || W.b) { W.a = iso; W.b = ""; }
          else if (iso < W.a) { W.b = W.a; W.a = iso; }
          else W.b = iso;
          if (TG && TG.HapticFeedback) try { TG.HapticFeedback.selectionChanged(); } catch (e) {}
          wsPaint();
        }; })(iso);
        g.appendChild(c);
      }
      sc.appendChild(g);
    }
  }
  function periodShow() {
    var a = $("works_start").value, b = $("works_end").value, p = $("period");
    p.classList.toggle("empty", !(a && b)); p.classList.toggle("ok", !!(a && b)); if (a && b) p.classList.remove("need");
    $("period-text").textContent = a && b ? shortRu(a) + " — " + shortRu(b) + " · " + dWord(daysBetween(a, b)) : "Выберите на календаре";
  }
  $("period").onclick = function () {
    W.a = $("works_start").value; W.b = $("works_end").value;
    if (!$("ws-scroll").firstChild) wsBuild();
    wsPaint(); $("wsheet").classList.remove("hidden");
    var target = $("ws-scroll").querySelector('button[data-d="' + (W.a || isoOf(new Date())) + '"]');
    var sc = $("ws-scroll"); sc.scrollTop = target ? Math.max(0, target.offsetTop - sc.clientHeight / 2) : sc.scrollHeight;
  };
  $("ws-cancel").onclick = function () { $("wsheet").classList.add("hidden"); };
  $("ws-reset").onclick = function () { W.a = W.b = ""; wsPaint(); };
  $("ws-done").onclick = function () {
    if (!(W.a && W.b)) return;
    $("works_start").value = W.a; $("works_end").value = W.b; periodShow(); $("wsheet").classList.add("hidden"); err("obj-error", "");
  };

  // --- обратная связь: «Задать вопрос» на каждом экране клиента (слово Сергея 03.12.2026) ---
  Array.prototype.forEach.call(document.querySelectorAll(".screen"), function (sc) {
    if (sc.id === "s-cab") return;
    var b = document.createElement("button"); b.type = "button"; b.className = "link ask"; b.textContent = "💬 Задать вопрос — ответим в чате с ботом";
    b.onclick = writeUs;
    var sp = sc.querySelector(".spacer"); sc.insertBefore(b, sp || null);
  });

  // --- старт ---
  $("how-btn").onclick = function () { $("how").classList.toggle("hidden"); };
  if (TG) { TG.ready(); TG.expand(); }
  if (MX) { try { MX.ready(); } catch (e) {} }
  if (PREVIEW) $("preview-note").classList.remove("hidden");
  fetch(API + "config").then(function (r) { return r.json(); }).then(function (c) {
    S.services = c.services; S.slots = c.slots || []; S.days = c.days || []; S.busy = c.busy || {}; if (c.offer_url) S.offer = c.offer_url; S.bot = c.bot || "";
    renderSvc(); show("s-svc"); renderPhone();
    if (AUTH) { post("my", {}).then(function (r) {
                  if (!r.ok) return; renderMy(r.orders);
                  var want = Q.get("pasport");  // кнопка «Вписать паспортные данные» под «Оплата получена» — сразу на форму
                  if (want && r.orders.some(function (o) { return o.id === want && o.passport === "need"; })) openPass(want);
                }).catch(function () {});
                post("whoami", {}).then(function (r) { if (r.phone) { S.phone = r.phone; renderPhone(); } if (r.tester) $("promo-box").classList.remove("hidden"); }).catch(function () {}); }
  }).catch(function () { $("svc-list").textContent = "Нет связи с сервером. Закройте и откройте приложение ещё раз."; });
})();
