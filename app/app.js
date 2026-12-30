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
  var SITE = new URL("../", location.href).href;  // согласие и оферта — с того же адреса, что приложение: их два, github.io и vvod.vseti-site.ru (KATE a930bb3c)
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  var MONTHS_N = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
  var WD = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];

  var S = { services: [], slots: [], days: [], busy: {}, picked: [], order: "", files: 0, project: "", bot: "", phone: "",
            date: "", slot: "", payUrl: "", offer: SITE + "offerta.html" };
  function $(id) { return document.getElementById(id); }
  // порядок по слову Сергея 04.12.2026: сначала данные заказчика (паспорт), потом адрес и проект, потом оплата; услуги — на главном экране
  var STEP_OF = { "s-svc": 0, "s-pass": 1, "s-obj": 2, "s-visit": 3, "s-pay": 4 };
  var STEP_NAME = { "s-pass": "Данные заказчика", "s-obj": "Адрес", "s-visit": "Выезд", "s-pay": "Оплата" };
  function needsPass() { return picked().some(function (s) { return s.code === "paket"; }); }  // паспорт — только для договоров пакета
  function stepSeq() { return ["s-pass", "s-obj", "s-visit", "s-pay"].filter(function (id) { return id === "s-pass" ? needsPass() : id === "s-visit" ? needsVisit() : true; }); }
  function stepNo(id) { return stepSeq().indexOf(id) + 1; }
  function stepsHtml(id) {
    var L = stepSeq().map(function (x) { return STEP_NAME[x]; }), n = id ? stepNo(id) : 0;
    return L.map(function (x, i) {
      var k = i + 1, cls = k < n ? " done" : k === n ? " cur" : "";  // n = 0 — главный экран: шаги видны, ни один не начат
      return (i ? '<b class="' + (i < n ? "done" : "") + '"></b>' : "") + '<div class="sp' + cls + '"><i>' + (k < n ? "✓" : k) + '</i><span>' + x + '</span></div>';
    }).join("");
  }
  function show(id) {
    ev("screen", id);
    Array.prototype.forEach.call(document.querySelectorAll(".screen"), function (s) { s.classList.add("hidden"); });
    var sc = $(id); sc.classList.remove("hidden"); window.scrollTo(0, 0);
    var st = sc.querySelector(".steps"); if (st && STEP_OF[id] !== undefined && !(id === "s-pass" && PASS.after)) { st.innerHTML = stepsHtml(id === "s-svc" ? "" : id); st.classList.toggle("many", stepSeq().length > 3); st.classList.remove("hidden"); }
    else if (st) st.classList.add("hidden");
    var lt = leadText(id), ld = sc.querySelector(".lead");
    if (lt) {
      if (!ld) { ld = document.createElement("p"); ld.className = "lead"; if (st) st.parentNode.insertBefore(ld, st.nextSibling); else sc.insertBefore(ld, sc.firstChild); }
      ld.innerHTML = lt; ld.classList.remove("hidden");
    } else if (ld) ld.classList.add("hidden");
  }
  // сверху каждого экрана — какой это шаг из скольких и что делаем (задание KATE 04.12.2026)
  function leadText(id) {
    var seq = stepSeq(), m = seq.length, n = stepNo(id);
    if (id === "s-svc") return "Отметьте, что заказать, и нажмите «Начать оформление». Дальше " + m + " " + (m > 4 ? "шагов" : "шага") + ": "
      + seq.map(function (x) { return STEP_NAME[x].toLowerCase(); }).join(", ") + ". Оплатить можно и потом — заказ сохранится.";
    if (id === "s-pass" && PASS.after) return "<b>Паспортные данные заказчика</b> — нужны для договоров по оплаченному заказу.";
    var what = { "s-pass": custIds().length ? "выберите заказчика или впишите нового — для договоров." : "данные заказчика для договоров. Обязательна только фамилия.",
                 "s-obj": (needsVisit() ? "телефон для инженера, " : "") + (needsProject() ? "адрес квартиры и данные проекта" : "адрес квартиры")
                   + ". " + (needsVisit() ? "Кроме телефона, всё" : "Всё") + " по желанию — вписанное запоминаем.",
                 "s-visit": "день и время выезда кадастрового инженера.",
                 "s-pay": "проверьте заказ и оплатите по СБП (QR-код или приложение банка) или картой." }[id];
    return what ? "<b>Шаг " + n + " из " + m + "</b> — " + what : "";
  }
  function auth(o) { o.platform = PLATFORM; o.initData = INIT; if (TK) o.tk = TK; if (PREVIEW) o.preview = PREVIEW; return o; }
  function post(path, body) {
    return fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(auth(body)) })
      .then(function (r) { return r.json(); });
  }
  // --- учёт пути клиента (задание KATE 04.12.2026): экраны, нажатия, какие поля тронуты (без значений), ошибки — пачкой на наш сервер ---
  var EVQ = [], EVT = null, EVLAST = ["", 0];
  function ev(kind, what) {
    if (!AUTH) return;
    EVQ.push([Date.now(), kind, String(what || "").replace(/\s+/g, " ").trim().slice(0, 80)]);
    if (EVQ.length > 60) evFlush(); else if (!EVT) EVT = setTimeout(evFlush, 5000);
  }
  function evFlush() {
    if (EVT) { clearTimeout(EVT); EVT = null; }
    if (!EVQ.length) return;
    var b = JSON.stringify(auth({ ev: EVQ.splice(0, 150), now: Date.now() }));
    try { fetch(API + "ev", { method: "POST", headers: { "Content-Type": "text/plain" }, body: b, keepalive: b.length < 60000 }).catch(function () {}); } catch (e) {}
  }
  function evName(t) {
    var cb = t.closest("#cust-box"); if (cb) return /Другой заказчик/.test((t.closest("label, .svc, button") || t).textContent) ? "Другой заказчик" : "Заказчик тот же";  // фамилий в учёт не пишем
    var x = (t.getAttribute("aria-label") || t.innerText || t.value || "").replace(/\s+/g, " ").trim();
    if (t.tagName === "LABEL" && t.closest("#svc-list")) x = (t.querySelector("b") || t).textContent;
    return (x || t.id || t.tagName).slice(0, 50);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("button, a, label, .day, .slot, [data-d]");
    if (!t) return;
    var n = evName(t), now = Date.now();
    if (EVLAST[0] === n && now - EVLAST[1] < 80) return;  // щелчок по подписи галочки даёт второй щелчок по самой галочке
    EVLAST = [n, now]; ev("click", n);
  }, true);
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t || !t.id || t.type === "checkbox" || t.type === "radio") return;
    ev("field", t.id === "works_start" || t.id === "works_end" ? "works" : t.id);
  }, true);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") { ev("hide"); evFlush(); } else ev("show"); });
  window.addEventListener("pagehide", evFlush);
  function openLink(url) { try { if (TG) { TG.openLink(url); return; } if (MX) { MX.openLink(url); return; } } catch (e) {} window.open(url, "_blank"); }
  var toastT = null;
  function toast(text) {
    var t = $("toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.textContent = text; t.classList.remove("hidden"); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add("hidden"); }, 7000);
  }
  // --- файл клиенту: скачать, показать здесь, прислать в чат, переслать (14.12.2026, вид принят Сергеем у «Выписок ЕГРН»).
  // f = { ref, url (на скачивание), name, view, adm }; n — строка состояния под кнопкой. Ссылку на файл в браузере не открываем:
  // там виден адрес сервера. MAX и Telegram качают своим методом downloadFile (dev.max.ru/docs/webapps/bridge).
  var WA = TG || MX || (PLATFORM === "max" ? window.WebApp : null), PLAT = (WA && WA.platform) || "", MOB = PLAT === "ios" || /^android/.test(PLAT);
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function note(n, html, kind) {
    if (!n || !document.body.contains(n)) { if (html) toast(html.replace(/<button[\s\S]*?<\/button>/g, "").replace(/<[^>]+>/g, " ")); return; }
    n.className = "dlnote" + (kind ? " " + kind : "") + (html ? "" : " hidden"); n.innerHTML = html || "";
    var b = n.querySelector("[data-bot]"), w = n.querySelector("[data-fwd]");
    if (b) b.onclick = openBot; if (w) w.onclick = function () { forward(n.file, n); };
  }
  function press(what, f) { if (AUTH && f) post("fpress", { what: what, ref: f.ref, plat: PLAT }).catch(function () {}); }
  function saveFile(f, n) {
    var t0 = Date.now(), place = PLAT === "ios" ? "Он сохранён в телефоне, ищите его в приложении «Файлы»" : MOB ? "Он в «Загрузках» телефона" : "Он в папке «Загрузки»";
    // где искать — по телефону; тот же файл второй раз за 15 минут — первый, похоже, не нашли: подсказка крупнее и с выходами (KATE 23.12.2026)
    var how = PLAT === "ios" ? "Найдите его там по названию." : MOB ? "Откройте приложение «Файлы» или «Мои файлы» → «Загрузки»." : "";
    var key = "dl:" + f.ref, prev = 0;
    try { prev = +localStorage.getItem(key) || 0; } catch (e) {}
    var again = prev && t0 - prev < 15 * 60000;
    var done = function () {
      try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
      var name = ":<br><b>" + esc(f.name) + "</b>" + (how ? "<br>" + how : "");
      if (!again) { note(n, "✅ <b>Файл скачан.</b> " + place + name, "good"); return; }
      note(n, "📂 <b>Этот файл вы уже скачивали.</b> " + place + name
        + (f.view ? "<br>Прочитать его можно и здесь" + (DOC === f ? ", на этом экране." : " — нажмите на него выше.") : "")
        + (f.chat ? (f.view ? " Или нажмите" : "<br>Не нашли? Нажмите") + " «Прислать в чат»." : ""), "loud");
    };
    var fail = function () { press("fail", f); ev("error", "Файл не скачался"); note(n, "Телефон не скачал файл. " + (f.view ? "Откройте его здесь" + (f.adm ? "." : " или нажмите «Прислать в чат».") : f.adm ? "Попробуйте ещё раз." : "Нажмите «Прислать в чат»."), "bad"); };
    var wait = function (left) {  // «скачан» пишем, когда сервер отдал файл
      post("fstate", { ref: f.ref }).then(function (d) {
        if (d.ago != null && d.ago * 1000 < Date.now() - t0 + 2000) { setTimeout(done, 800); return; }
        if (left > 0) setTimeout(function () { wait(left - 1); }, 1500);
        else note(n, "⏳ Файл ещё скачивается. " + place + ", когда закончится." + (f.adm ? "" : " Нет файла? Нажмите «Прислать в чат»."));
      }).catch(function () { note(n, "Нет связи. Проверьте загрузки телефона или попробуйте ещё раз.", "bad"); });
    };
    var no = function () { press("no", f); note(n, "Скачивание отменено."); };
    var blob = function () {  // компьютер, приложение в браузере — обычное сохранение, без новой вкладки
      fetch(f.url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) {
        var a = document.createElement("a"), u = URL.createObjectURL(b);
        a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 60000); done();
      }).catch(fail);
    };
    press("dl", f); note(n, "⏳ Скачиваем файл…");
    try {
      if (TG && TG.downloadFile && TG.isVersionAtLeast && TG.isVersionAtLeast("8.0")) {
        TG.downloadFile({ url: f.url, file_name: f.name }, function (y) { if (y) wait(8); else no(); }); return;
      }
      if (MX && MX.downloadFile && PLAT !== "web") {
        Promise.resolve(MX.downloadFile(f.url, f.name)).then(function (r) { if (r && r.status === "cancelled") no(); else wait(8); },
          function () {  // MAX ответил отказом или молчал минуту: забрал ли телефон файл, знает наш сервер
            if (!MOB) { blob(); return; }
            post("fstate", { ref: f.ref }).then(function (d) { if (d.ago != null && d.ago * 1000 < Date.now() - t0 + 2000) done(); else fail(); }).catch(fail);
          });
        return;
      }
    } catch (e) {}
    if (MOB) fail(); else blob();
  }
  function openBot() {  // чат с ботом, приложение не закрываем
    try { if (TG) { TG.openTelegramLink("https://t.me/" + (S.bot || "vvod_spb_bot")); return; } if (MX) { MX.openMaxLink(MAX_BOT); return; } } catch (e) {}
    window.open(PLATFORM === "max" ? MAX_BOT : "https://t.me/" + (S.bot || "vvod_spb_bot"), "_blank");
  }
  var BOT_BTN = '<button type="button" class="link" data-bot="1">Открыть чат</button>';
  function canForward(f) { return !!(MX && MX.shareMaxContent && PLAT !== "web" && f.mid); }
  function toChat(f, n) {
    note(n, "⏳ Отправляем в чат…");
    var sent = false, go = function () {
      if (sent) return; sent = true;
      post("tochat", { ref: f.ref }).then(function (d) {
        if (d.ok) {
          f.mid = d.mid || f.mid || ""; if (n) n.file = f;
          note(n, "✅ " + (d.again ? "Файл уже" : "Файл") + " в чате с ботом. Там его можно открыть, сохранить и переслать." + BOT_BTN
            + (canForward(f) ? '<button type="button" class="link" data-fwd="1">Переслать в MAX</button>' : ""), "good");
        } else if (d.nochat) note(n, "Чат с ботом у вас ещё не открыт. Откройте его, нажмите «Начать», вернитесь сюда и нажмите ещё раз." + BOT_BTN, "bad");
        else note(n, "Отправить в чат не получилось. Скачайте файл или попробуйте ещё раз.", "bad");
      }).catch(function () { note(n, "Нет связи. Попробуйте ещё раз.", "bad"); });
    };
    if (TG && TG.requestWriteAccess) { try { TG.requestWriteAccess(go); return; } catch (e) {} }
    go();
  }
  function forward(f, n) {  // переслать сообщение бота с файлом — окно выбора чата самого MAX
    Promise.resolve(MX.shareMaxContent({ mid: f.mid, chatType: "DIALOG" })).then(function (r) { if (r && r.status === "shared") { press("share", f); toast("Переслали."); } },
      function () { note(n, "Переслать отсюда не получилось. Файл в чате с ботом, перешлите его оттуда." + BOT_BTN, "bad"); });
  }
  // Файл на экране: страницы PDF или фото. pages — готовые картинки (чек), нет — спрашиваем сервер
  var DOC = null;
  function viewDoc(f, title, hint, pages) {
    var box = $("doc-pages"), n = $("doc-note"); DOC = f; n.file = f; note(n, "");
    $("doc-title").textContent = title || "Файл"; $("doc-hint").textContent = hint || "";
    box.className = "scroll doc"; $("doc-zoom").textContent = "🔍 Крупнее"; box.scrollTop = 0;
    $("doc-dl").textContent = /\.pdf$/i.test(f.name) ? "📥 Скачать файл PDF" : "📥 Скачать файл";
    $("doc-row").classList.toggle("hidden", !!f.adm);
    $("doc-sheet").classList.remove("hidden");
    var draw = function (list, cut) {
      box.innerHTML = list.map(function (u, i) { return '<img alt="Страница ' + (i + 1) + '" src="' + esc(u) + '"' + (i > 1 ? ' loading="lazy"' : "") + ">"; }).join("")
        + (cut ? '<p class="muted">Показаны первые ' + list.length + " страниц, остальные — в файле.</p>" : "");
    };
    if (pages) { draw(pages); return; }
    box.innerHTML = '<p class="muted">Готовим страницы…</p>'; press("open", f);
    post("view", { ref: f.ref }).then(function (r) {
      if (DOC !== f) return;
      if (r.ok) draw(r.pages, r.cut); else box.innerHTML = '<p class="muted">Показать здесь не получилось. Скачайте файл кнопкой ниже или напишите нам.</p>';
    }).catch(function () { if (DOC === f) box.innerHTML = '<p class="muted">Нет связи. Закройте и попробуйте ещё раз.</p>'; });
  }
  $("doc-close").onclick = function () { DOC = null; $("doc-sheet").classList.add("hidden"); $("doc-pages").innerHTML = ""; };
  $("doc-zoom").onclick = function () { $("doc-zoom").textContent = $("doc-pages").classList.toggle("big") ? "🔍 Мельче" : "🔍 Крупнее"; };
  $("doc-dl").onclick = function () { if (DOC) saveFile(DOC, $("doc-note")); };
  $("doc-chat").onclick = function () { if (DOC) toChat(DOC, $("doc-note")); };
  $("doc-share").onclick = function () { if (DOC) { if (canForward(DOC)) forward(DOC, $("doc-note")); else toChat(DOC, $("doc-note")); } };
  function writeUs() { openMsgs(""); }  // вопросы — только в приложении (указание Сергея 09.12.2026)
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
      if (o.dlv_stage === "shipped" || o.dlv_stage === "delivered") {  // передан в доставку: трек и «Отследить» (задание KATE 09.12.2026)
        var sh = document.createElement("small"); sh.className = "dl";
        sh.textContent = o.dlv_text || (o.dlv_stage === "shipped" ? "🚚 В пути" : "✅ Вручено") + (o.track && o.track.indexOf("http") !== 0 ? " · трек " + o.track : "");
        d.appendChild(sh);
        if (o.track_url && o.dlv_stage === "shipped") {
          var tr = document.createElement("div"); tr.className = "myact";
          tr.innerHTML = '<button type="button" class="ghost">📍 Отследить посылку</button>';
          tr.firstChild.onclick = function () { openLink(o.track_url); };
          d.appendChild(tr);
        }
      }
      if (o.passport === "done" || (o.pass_given && o.can_pay)) { var pd = document.createElement("small"); pd.className = "dl"; pd.textContent = "📝 Паспортные данные получены"; d.appendChild(pd); }
      if (o.receipt) {  // копия кассового чека — бот пришлёт файл в чат (слово Сергея 07.12.2026)
        var rr = document.createElement("div"); rr.className = "myact";
        rr.innerHTML = '<button type="button" class="ghost">🧾 Получить копию чека</button>';
        rr.firstChild.onclick = function () { getReceipt(o, rr.firstChild); };
        d.appendChild(rr);
      }
      if (o.delivery_ask || o.dlv_stage === "to_ship") {  // доставка — только здесь (указание Сергея 09.12.2026)
        var dv = document.createElement("div"); dv.className = "myact";
        dv.innerHTML = o.delivery_ask ? '<button type="button" class="main pay">📦 Оформить доставку</button>' : '<button type="button" class="ghost">✏️ Изменить доставку</button>';
        dv.firstChild.onclick = function () { openDlv(o); };
        d.appendChild(dv);
      }
      if (["paid", "scheduled", "done"].indexOf(o.status) >= 0) {
        var wq = document.createElement("div"); wq.className = "myact";
        wq.innerHTML = '<button type="button" class="ghost">💬 Написать по заказу</button>';
        wq.firstChild.onclick = function () { openMsgs(o.id); };
        d.appendChild(wq);
      }
      if (o.can_pay) {  // неоплаченный заказ висит здесь: дописать и оплатить, когда удобно (слово Сергея 04.12.2026)
        var row = document.createElement("div"); row.className = "myact";
        row.innerHTML = '<button type="button" class="ghost">✏️ Продолжить</button><button type="button" class="main pay">💳 Оплатить</button>';
        row.firstChild.onclick = function () { resumeOrder(o); };
        row.lastChild.onclick = function () { payOrder(o, row.lastChild); };
        d.appendChild(row);
        var ip = document.createElement("div"); ip.className = "myact";
        ip.innerHTML = '<button type="button" class="ghost">🌐 Оплатить в браузере</button>';
        ip.firstChild.onclick = function () { payOrder(o, ip.firstChild, true); };
        d.appendChild(ip);
      }
      box.appendChild(d);
    });
    $("my-box").classList.remove("hidden");
    renderTodo(list);
  }
  function resumeOrder(o) {  // «Продолжить»: заказ со всем вписанным — снова в шаги
    var e = o.edit || {};
    S.order = o.id; S.passDone = !!o.pass_given; S.passFrom = "";
    if (e.services && e.services.length) { S.picked = e.services.slice(); renderSvc(); updSvc(); }
    Object.keys(DRAFT).forEach(function (k) { if (e[k] !== undefined) $(DRAFT[k]).value = e[k]; });
    if (e.phone) { S.phone = e.phone; renderPhone(); }
    var free = e.visit_date && S.days.indexOf(e.visit_date) >= 0;  // выбранное окно выезда; день прошёл — выбрать заново
    S.own = { date: e.visit_date || "", slot: o.status === "pending" ? e.visit_slot : "" };
    if (free && !ownSlot(e.visit_date, e.visit_slot) && (S.busy[e.visit_date] || []).indexOf(e.visit_slot) >= 0) free = false;
    S.date = free ? e.visit_date : ""; S.slot = free ? e.visit_slot : "";
    periodShow(); if (needsPass()) passStep(); else goObj();
  }
  function ownSlot(d, s) { return !!(S.own && S.own.date === d && S.own.slot && S.own.slot === s); }  // занято самим этим заказом
  function getReceipt(o, btn) {  // копия чека — прямо здесь, картинкой, и «Скачать PDF» (слово Сергея 07.12.2026)
    if (btn) { btn.disabled = true; btn.textContent = "⏳ Готовим чек…"; }
    post("receipt", { order_id: o.id }).then(function (r) {
      if (btn) { btn.disabled = false; btn.textContent = "🧾 Получить копию чека"; }
      if (!r.ok) { alert(r.error || "Не получилось. Попробуйте ещё раз."); return; }
      viewDoc({ ref: "chek." + o.id, url: r.pdf_url, name: r.file_name, view: true, adm: /[?&]a=1/.test(r.pdf_url), chat: !/[?&]a=1/.test(r.pdf_url) }, "Кассовый чек", r.caption,
              r.png ? ["data:image/png;base64," + r.png] : null);
      ev("click", "Копия чека " + o.id);
    }).catch(function () { if (btn) { btn.disabled = false; btn.textContent = "🧾 Получить копию чека"; } alert("Нет связи с сервером. Попробуйте ещё раз."); });
  }
  // ссылку на оплату даёт только сервер: он знает, жива ли прежняя и не оплачена ли она. ЮKassa молчит — пробуем сами ещё дважды (16.12.2026)
  function askPay(r, left) {
    if (r.ok || !r.retry || left <= 0) return Promise.resolve(r);
    return new Promise(function (k) { setTimeout(k, 4000); }).then(function () { return post("pay", { order_id: r.order_id }); }).then(function (x) { return askPay(x, left - 1); });
  }
  function payLink(oid) { return post("pay", { order_id: oid }).then(function (r) { return askPay(r, 2); }); }
  function openedText(iphone) {
    return (iphone && S.iphoneUrl ? "Открываем оплату в браузере: картой, SberPay или по СБП." : "Открыли оплату по СБП: на компьютере там QR-код, на телефоне — выбор банка. Картой — кнопка ниже.")
      + " После оплаты вернётесь сюда сами, оплата подтвердится в течение минуты. Ссылка действует 1 час.";
  }
  function paidAlready(oid) { S.order = oid; $("done-summary").textContent = "🧾 Заказ " + oid; doneButtons(false); show("s-done"); watch(true); }
  function setPay(r) { S.order = r.order_id; S.payUrl = r.pay_url || ""; S.cardUrl = r.card_url || ""; S.iphoneUrl = r.iphone_url || ""; S.payAt = Date.now(); }
  // «Оплатить в браузере»: страница перехода открывает оплату в браузере телефона — во встроенном окне страница ЮKassa бывает белой (iPhone, Android; KATE ec29e237, 30.12.2026)
  function payHref(kind) { return (kind === "iphone" && S.iphoneUrl) || (kind && S.cardUrl) || S.payUrl; }
  function payAgain(btn, kind) {  // кнопки экрана «Оплата открыта»
    var t = btn.textContent, oid = S.order; if (!oid) return;
    btn.disabled = true; btn.textContent = "⏳ Открываем оплату…";
    function back() { btn.disabled = false; btn.textContent = t; }
    payLink(oid).then(function (r) {
      back();
      if (r.paid) { paidAlready(oid); return; }
      if (!r.ok) { alert(r.error || "Не получилось. Попробуйте ещё раз."); return; }
      setPay(r); doneButtons(true); openLink(payHref(kind)); watch();
    }).catch(function () {
      back(); var old = payHref(kind);  // до нашего сервера не достучались: ссылка моложе 50 минут ещё жива
      if (old && Date.now() - S.payAt < 3000000) openLink(old); else alert("Нет связи с сервером. Попробуйте ещё раз.");
    });
  }
  function payOrder(o, btn, iphone) {  // «Оплатить» прямо из «Ваших заказов»
    var t = btn.textContent; btn.disabled = true; btn.textContent = "⏳ Открываем оплату…";
    payLink(o.id).then(function (r) {
      btn.disabled = false; btn.textContent = t;
      if (r.paid) { paidAlready(o.id); return; }
      if (!r.ok) { alert(r.error || "Не получилось. Попробуйте ещё раз."); return; }
      setPay(r); S.passDone = !!o.pass_given;
      $("done-icon").textContent = "💳"; $("done-title").textContent = "Оплата открыта";
      $("done-summary").textContent = "🧾 Заказ " + r.order_id + "\n" + o.services_ru.map(function (x) { return "• " + x; }).join("\n") + "\n💰 Итого: " + rub(r.price);
      if (r.test) { $("done-text").textContent = "Просмотр: оплата выключена."; doneButtons(false); show("s-done"); return; }
      $("done-text").textContent = openedText(iphone);
      doneButtons(true); show("s-done"); openLink(payHref(iphone && "iphone")); watch();
    }).catch(function () { btn.disabled = false; btn.textContent = t; alert("Нет связи с сервером. Попробуйте ещё раз."); });
  }
  // --- что ждёт клиента по оплаченным заказам: паспорт для договора, выбор доставки — карточками вверху первого экрана ---
  var MY = [];
  function renderTodo(list) {
    MY = list || []; var box = $("todo"); box.innerHTML = "";
    if (UNREAD) todoCard(box, "💬 Новое сообщение от нас", "Открыть сообщения", function () { openMsgs(""); });
    MY.forEach(function (o) {
      if (o.passport === "need") todoCard(box, "📝 Заказ " + o.id + ": для договоров нужны паспортные данные заказчика", "Вписать паспортные данные", function () { openPass(o.id); });
      if (o.delivery_ask) todoCard(box, "📦 Документы " + (o.address ? "по адресу " + o.address + " (заказ " + o.id + ")" : "по заказу " + o.id) + " готовы. Выберите, как доставить", "Выбрать доставку", function () { openDlv(o); });
    });
    box.classList.toggle("hidden", !box.firstChild);
  }
  function todoCard(box, text, btn, fn) {
    var d = document.createElement("div"); d.className = "todo"; d.innerHTML = "<p></p><button class='main pay' type='button'></button>";
    d.firstChild.textContent = text; d.lastChild.textContent = btn; d.lastChild.onclick = fn; box.appendChild(d);
  }
  // --- паспорт заказчика: реквизиты уходят прямо на reg.ru (Россия), наш сервер даёт только ключ формы (слово Сергея 03.12.2026) ---
  var PASS = { order: "", after: false };
  function openPass(oid) { PASS.order = oid; PASS.after = true; $("pass-order").textContent = "Заказ " + oid; S.cust = "new"; renderCust(); $("pass-skip").classList.add("hidden"); err("pass-error", ""); show("s-pass"); }
  function passStep() {  // шаг 1: выбор сохранённого заказчика по фамилии или «Другой заказчик» с формой (задание KATE 04.12.2026)
    PASS.after = false; PASS.order = S.order; $("pass-order").textContent = ""; $("pass-skip").classList.remove("hidden");
    var ids = custIds();
    if (!S.cust || (S.cust !== "new" && ids.indexOf(S.cust) < 0)) S.cust = ids.length ? ids[0] : "new";
    renderCust(); err("pass-error", ""); show("s-pass");
  }
  function custIds() {  // по этому заказу паспорт уже получен — он первый в списке; дальше заказчики прошлых заказов
    var ids = (S.customers || []).slice();
    if (S.passDone && S.order && ids.indexOf(S.order) < 0) ids.unshift(S.order);
    return PASS.after ? [] : ids;
  }
  function custName(id) { return (S.labels && S.labels[id]) || "заказчик"; }
  function renderCust() {
    var box = $("cust-box"), ids = custIds(); box.innerHTML = "";
    box.classList.toggle("hidden", !ids.length);
    ids.concat(["new"]).forEach(function (id) {
      var l = document.createElement("label"); l.className = "svc cust" + (S.cust === id ? " on" : "");
      l.innerHTML = "<b></b><small></small>";
      var nm = S.labels && S.labels[id];
      l.querySelector("b").textContent = id === "new" ? "Другой заказчик" : nm ? "Заказчик тот же: " + nm : "Заказчик тот же, что в заказе " + id;
      l.querySelector("small").textContent = id === "new" ? "вписать данные из паспорта" : (id === S.order ? "данные по этому заказу уже получены" : "данные из заказа " + id + " — вписывать не нужно");
      l.onclick = function (e) { e.preventDefault(); S.cust = id; renderCust(); err("pass-error", ""); };
      box.appendChild(l);
    });
    var form = S.cust === "new" || !ids.length;
    $("pass-form").classList.toggle("hidden", !form);
    $("pass-intro").classList.toggle("hidden", !form);
    $("pass-send").textContent = form ? "Отправить" : "Дальше";
  }
  function loadLabels(url) {
    if (!url) return;
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.labels) { S.labels = d.labels; if (!$("s-pass").classList.contains("hidden")) renderCust(); }
    }).catch(function () {});
  }
  $("pass-skip").onclick = function () { goObj(); };
  $("p-consent").onclick = function (e) { e.preventDefault(); openLink(SITE + "soglasie.html"); };
  function shortFio(f) { var w = f.trim().split(/\s+/); return w[0] + w.slice(1, 3).map(function (x) { return " " + x.charAt(0).toUpperCase() + "."; }).join(""); }
  // «что впишут, то впишут» (слово Сергея 04.12.2026): обязательны только ФИО в любом виде и согласие, остальное — как ввели
  var NET_ERR = "Нет связи с сервером. Проверьте интернет и нажмите «Отправить» ещё раз — вписанное не пропадёт.";
  function isNet(e) { return !e || e.name === "TypeError" || /fetch|network|load failed/i.test(e.message || ""); }
  function retry(fn, n) { return fn().catch(function (e) { if (n > 0 && isNet(e)) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return retry(fn, n - 1); }); throw e; }); }
  $("pass-send").onclick = function () {
    err("pass-error", "");
    if (!PASS.after && S.cust && S.cust !== "new" && custIds().length) {  // выбран сохранённый заказчик — ничего не вписываем
      S.passFrom = S.cust === S.order && S.passDone ? "" : S.cust; goObj(); return;
    }
    if ($("ph-pass-on").checked) {  // прислал фото паспорта вместо ввода
      if (!PH.pass) { err("pass-error", "Прикрепите фото паспорта — или снимите галочку и впишите данные."); return; }
      if (!PASS.after) {
        S.passDone = true; S.passFrom = "";
        if (S.order) { S.customers = [S.order].concat((S.customers || []).filter(function (x) { return x !== S.order; })); S.cust = S.order; }
        goObj(); return;
      }
      $("done-icon").textContent = "✅"; $("done-title").textContent = "Фото паспорта получены";
      $("done-text").textContent = "Спасибо! Сами перепишем данные в договоры по заказу " + PASS.order + ".";
      $("done-summary").textContent = ""; doneButtons(false); show("s-done");
      MY.forEach(function (o) { if (o.id === PASS.order) o.passport = "done"; }); renderMy(MY);
      return;
    }
    var v = { fio: $("p-fio").value.trim(), birth_date: $("p-birth").value, birth_place: $("p-bplace").value.trim(), ser: $("p-ser").value.trim(),
              num: $("p-num").value.trim(), issued_date: $("p-idate").value, issued_by: $("p-iby").value.trim(), code: $("p-code").value.trim(),
              reg_addr: $("p-reg").value.trim(), consent: !!S.consent };
    var bad = !v.consent ? "Отметьте согласие на обработку персональных данных — вверху экрана." : !v.fio ? "Впишите фамилию заказчика." : "";
    if (bad) { err("pass-error", bad); return; }
    var b = $("pass-send"); b.disabled = true; b.textContent = "⏳ Отправляем…";
    retry(function () { return post("passtoken", { order_id: PASS.order, early: !PASS.after }); }, 2).then(function (t) {
      if (!t.ok) { var e = new Error(t.error || "Не получилось. Закройте приложение и откройте снова."); e.name = "AppError"; throw e; }
      v.token = t.token; if (!PASS.after && t.order_id) { S.order = PASS.order = t.order_id; }
      return retry(function () {
        return fetch(t.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) }).then(function (r) { return r.json(); });
      }, 2);
    }).then(function (r) {
      b.disabled = false; b.textContent = "Отправить";
      if (!r.ok) { err("pass-error", r.error || "Не получилось. Нажмите «Отправить» ещё раз."); return; }
      ["p-fio", "p-birth", "p-bplace", "p-ser", "p-num", "p-idate", "p-iby", "p-code", "p-reg"].forEach(function (id) { $(id).value = ""; });
      if (!PASS.after) {
        S.passDone = true; S.passFrom = "";
        if (S.order) { S.customers = [S.order].concat((S.customers || []).filter(function (x) { return x !== S.order; })); S.labels = S.labels || {}; S.labels[S.order] = shortFio(v.fio); S.cust = S.order; }
        goObj(); return;
      }  // шаг 1 пройден — сразу шаг 2
      $("done-icon").textContent = "✅"; $("done-title").textContent = "Паспортные данные получены";
      $("done-text").textContent = "Спасибо! Подставим их в договоры по заказу " + PASS.order + ". Больше ничего делать не нужно.";
      $("done-summary").textContent = ""; doneButtons(false); show("s-done");
      MY.forEach(function (o) { if (o.id === PASS.order) o.passport = "done"; }); renderMy(MY);
    }).catch(function (e) { b.disabled = false; b.textContent = "Отправить"; err("pass-error", e && e.name === "AppError" ? e.message : NET_ERR); });
  };
  // --- фото вместо ввода (задание KATE 04.12.2026, слово Сергея): паспорт, выписка ЕГРН, титульный лист. Файл уходит прямо на reg.ru
  // (photo.php) и хранится на ПК «Рязань», как паспортные данные; наш сервер его не видит. Читают люди по ссылке из бота.
  var PH_MARK = { egrn: "по выписке ЕГРН", title: "по согласованному листу" };  // выписку ЕГРН из формы убрали (Сергей 04.12.2026), фото по ней принимает только сервер  // что встаёт в поле вместо вписанного
  var PH = { pass: 0, egrn: 0, title: 0 }, PHTOK = null;
  function phToken(oid, early) {
    if (PHTOK && PHTOK.order === oid && PHTOK.until > Date.now()) return Promise.resolve(PHTOK);
    return retry(function () { return post("passtoken", { order_id: oid, early: early }); }, 2).then(function (t) {
      if (!t.ok) { var e = new Error(t.error || "Не получилось. Закройте приложение и откройте снова."); e.name = "AppError"; throw e; }
      PHTOK = { order: t.order_id || oid, token: t.token, url: t.url.replace(/save\.php$/, "photo.php"), until: Date.now() + 2 * 3600 * 1000 };
      return PHTOK;
    });
  }
  function shrink(f) {  // фото — до 2000 пикселей по длинной стороне, JPEG: быстрее грузится, текст читается; PDF и прочее — как есть
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 900000) return Promise.resolve(f);
    return new Promise(function (ok) {
      var img = new Image(), u = URL.createObjectURL(f);
      img.onload = function () {
        var k = Math.min(1, 2000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(function (b) { ok(b && b.size < f.size ? b : f); }, "image/jpeg", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(u); ok(f); };
      img.src = u;
    });
  }
  function phPaint(kind) {
    var on = $("ph-" + kind + "-on").checked;
    $("ph-" + kind + "-box").classList.toggle("hidden", !on);
    if (kind === "pass") $("pass-fields").classList.toggle("hidden", on);
    if (kind === "title") {  // согласованный лист закрывает адрес, шифр, организацию и дату согласования (Сергей 04.12.2026)
      $("proj-fields").classList.toggle("hidden", on);
      $("proj-count").textContent = on ? "· всё возьмём с листа" : "· 4 поля — или фото согласованного листа";
      if (!on) { if ($("project_code").value === PH_MARK.title) $("project_code").value = ""; if ($("addr").value === PH_MARK.title) $("addr").value = ""; }
    }
  }
  function phSync() {  // вернулся к черновику, где уже стоит «по выписке ЕГРН» — галочка и отметка, что прислано
    ["title"].forEach(function (k) {
      var f = $("project_code");
      if (f.value === PH_MARK[k] && !$("ph-" + k + "-on").checked) {
        $("ph-" + k + "-on").checked = true; phPaint(k);
        if (!PH[k]) { var st = $("ph-" + k + "-st"); st.className = "status ok"; st.textContent = "✅ Уже прислано раньше. Можно добавить ещё."; }
      }
    });
  }
  ["pass", "title"].forEach(function (kind) {
    $("ph-" + kind + "-on").onchange = function () { phPaint(kind); err("pass-error", ""); err("obj-error", ""); };
    $("ph-" + kind + "-file").onchange = function () {
      var inp = this, fs = Array.prototype.slice.call(inp.files || []), st = $("ph-" + kind + "-st");
      if (!fs.length) return;
      if (!S.consent) {
        inp.value = ""; st.className = "status err"; st.textContent = "Сначала отметьте согласие на обработку персональных данных — вверху экрана.";
        if (kind !== "pass") $("consent2-blk").classList.remove("hidden");
        return;
      }
      st.className = "status"; st.textContent = "⏳ Загружаем " + fs.length + " " + (fs.length === 1 ? "файл" : "файла") + "…";
      var oid = kind === "pass" ? PASS.order : S.order, n0 = PH[kind];
      phToken(oid, !(kind === "pass" && PASS.after)).then(function (t) {
        if (kind === "pass") { if (!PASS.after) S.order = PASS.order = t.order; } else S.order = t.order;
        return fs.reduce(function (p, f) {
          return p.then(function () { return shrink(f); }).then(function (b) {
            var fd = new FormData(); fd.append("token", t.token); fd.append("kind", kind); fd.append("consent", "1");
            fd.append("f", b, (f.name || "photo").replace(/\.(heic|png|webp)$/i, b.type === "image/jpeg" ? ".jpg" : "$&"));
            return retry(function () { return fetch(t.url, { method: "POST", body: fd }).then(function (r) { return r.json(); }); }, 2);
          }).then(function (r) { if (!r.ok) { var e = new Error(r.error || "Не загрузилось."); e.name = "AppError"; throw e; } PH[kind]++; });
        }, Promise.resolve());
      }).then(function () {
        inp.value = ""; st.className = "status ok";
        st.textContent = "✅ Загружено: " + PH[kind] + ". Сами прочитаем, вписывать не нужно." + (kind === "pass" ? " Нажмите «Отправить»." : "");
        var dt = $("ph-" + kind + "-dt"); if (!dt.dataset.t) dt.dataset.t = dt.textContent; dt.textContent = "➕ Добавить ещё";
        if (PH_MARK[kind]) {
          if (kind === "egrn") $("addr").value = PH_MARK.egrn;
          else { $("project_code").value = PH_MARK.title; if (!$("addr").value.trim()) $("addr").value = PH_MARK.title; }
          saveDraft();
        }
        if (kind === "pass") S.passPhoto = true;
      }).catch(function (e) {
        inp.value = ""; st.className = "status err";
        st.textContent = (PH[kind] > n0 ? "Загружено " + (PH[kind] - n0) + " из " + fs.length + ". " : "") + (e && e.name === "AppError" ? e.message : "Нет связи. Прикрепите ещё раз.");
      });
    };
  });
  Array.prototype.forEach.call(document.querySelectorAll(".ph-consent"), function (a) { a.onclick = function (e) { e.preventDefault(); openLink(SITE + "soglasie.html"); }; });
  // одно согласие на всё — паспорт и фото документов, первым блоком (Сергей 04.12.2026); галочки на разных экранах — одна и та же
  Array.prototype.forEach.call(document.querySelectorAll(".consent-cb"), function (cb) {
    cb.onchange = function () { S.consent = cb.checked; Array.prototype.forEach.call(document.querySelectorAll(".consent-cb"), function (o) { o.checked = S.consent; }); err("pass-error", ""); };
  });
  // сроки работ: сами или «Квартира готова к вводу — текущие даты»; даты тогда ставим сами, как — скажет Сергей (04.12.2026)
  function worksPaint() { var on = $("works_now").value === "1"; $("works-now").checked = on; $("works-fields").classList.toggle("hidden", on); }
  $("works-now").onchange = function () { $("works_now").value = this.checked ? "1" : ""; worksPaint(); saveDraft(); };

  // --- выбор доставки, когда документы готовы: Ozon или Яндекс, 1–2 дня, входит в стоимость (слово Сергея 03.12.2026);
  // только до пункта выдачи; телефон, на который у клиента оформлен Ozon или Яндекс, — дальше он следит за посылкой там (слово Сергея 09.12.2026) ---
  var DLV = { order: "", pvz: "", manual: false };
  // карта пунктов Яндекса — официальный виджет Яндекс Доставки (widget-pvz.dostavka.yandex.net, без ключа и договора).
  // Только ПВЗ Яндекса (operator market_l4g). Карта не открылась — запасной ручной ввод адреса.
  var PVZ = { state: "", timer: 0 };
  function pvzFail() {
    clearTimeout(PVZ.timer); PVZ.state = "fail"; $("pvz-sheet").classList.add("hidden");
    DLV.manual = true; dlvPaint(); err("dlv-error", "Карта не открылась. Напишите адрес пункта Яндекса вручную — как можно точнее.");
  }
  function pvzStart() {
    clearTimeout(PVZ.timer); PVZ.state = "ok";
    var h = Math.max(320, window.innerHeight - 96);
    try {
      window.YaDelivery.createWidget({ containerId: "delivery-widget", params: {
        city: "Санкт-Петербург", size: { height: h + "px", width: "100%" }, delivery_price: "входит в стоимость", delivery_term: "1–2 дня",
        show_select_button: true, filter: { type: ["pickup_point", "terminal"], operator_ids: ["market_l4g"], payment_methods: ["already_paid"] } } });
    } catch (e) { pvzFail(); }
  }
  function pvzOpen() {
    err("dlv-error", ""); $("pvz-sheet").classList.remove("hidden");
    if (PVZ.state === "ok" || PVZ.state === "load") return;
    PVZ.state = "load"; PVZ.timer = setTimeout(pvzFail, 20000);
    if (window.YaDelivery) { pvzStart(); return; }
    document.addEventListener("YaNddWidgetLoad", pvzStart);
    var sc = document.createElement("script"); sc.async = true; sc.src = "https://widget-pvz.dostavka.yandex.net/widget.js?v=2";
    sc.onerror = pvzFail; document.head.appendChild(sc);
  }
  document.addEventListener("YaNddWidgetPointSelected", function (e) {
    var d = (e && e.detail) || {}, a = (d.address && d.address.full_address) || "";
    if (!a) return;
    DLV.pvz = "Пункт Яндекса: " + a; $("pvz-sheet").classList.add("hidden"); err("dlv-error", ""); dlvPaint(); ev("pvz", d.id || "");
  });
  $("dlv-map").onclick = pvzOpen;
  $("pvz-close").onclick = function () { $("pvz-sheet").classList.add("hidden"); };
  function dlvMethod() { var r = document.querySelector('input[name="dlv"]:checked'); return r ? r.value : ""; }
  function dlvPaint() {
    var m = dlvMethod();
    Array.prototype.forEach.call(document.querySelectorAll('input[name="dlv"]'), function (r) { r.parentNode.classList.toggle("on", r.checked); });
    var who = m === "yandex" ? "Яндекса" : "Ozon", map = m === "yandex" && !DLV.manual;
    $("dlv-lbl").textContent = map ? "Пункт выдачи Яндекса" : "Адрес пункта " + who + " или ваш адрес — отправим в ближайший пункт";
    $("dlv-map").classList.toggle("hidden", !map); $("dlv-addr").classList.toggle("hidden", map);
    $("dlv-map").textContent = DLV.pvz ? "🗺 Выбрать другой пункт" : "🗺 Выбрать пункт на карте";
    $("dlv-picked").textContent = DLV.pvz ? "📍 " + DLV.pvz.replace("Пункт Яндекса: ", "") : ""; $("dlv-picked").classList.toggle("hidden", !(map && DLV.pvz));
    $("dlv-ph-lbl").textContent = m === "yandex" ? "Телефон, на который у вас оформлен Яндекс" : "Телефон, на который у вас оформлен Ozon";
  }
  Array.prototype.forEach.call(document.querySelectorAll('input[name="dlv"]'), function (r) { r.onchange = dlvPaint; });
  function openDlv(o) {
    DLV.order = o.id; DLV.pvz = ""; $("dlv-order").textContent = (o.address ? o.address + " · " : "") + "заказ " + o.id; err("dlv-error", "");
    if (!$("dlv-phone").value) $("dlv-phone").value = o.dlv_phone || "";
    var m = o.delivery_method || "ozon";
    Array.prototype.forEach.call(document.querySelectorAll('input[name="dlv"]'), function (r) { r.checked = r.value === m; });
    dlvPaint(); show("s-dlv");
  }
  $("dlv-send").onclick = function () {
    err("dlv-error", "");
    var m = dlvMethod(), a = $("dlv-addr").value.trim(), ph = $("dlv-phone").value.trim();
    if (!m) { err("dlv-error", "Выберите способ доставки."); return; }
    if (m === "yandex" && !DLV.manual) { if (!DLV.pvz) { err("dlv-error", "Выберите пункт выдачи на карте."); return; } a = DLV.pvz; }
    if (a.length < 5) { err("dlv-error", "Напишите адрес доставки."); return; }
    if (ph.replace(/\D/g, "").length < 6) { err("dlv-error", "Напишите телефон, на который у вас оформлен " + (m === "ozon" ? "Ozon." : "Яндекс.")); return; }
    var b = $("dlv-send"); b.disabled = true; b.textContent = "⏳ Сохраняем…";
    post("delivery", { order_id: DLV.order, method: m, address: a, phone: ph }).then(function (r) {
      b.disabled = false; b.textContent = "Сохранить";
      if (!r.ok) { err("dlv-error", r.error || "Не получилось. Попробуйте ещё раз."); return; }
      $("dlv-addr").value = ""; DLV.pvz = "";
      $("done-icon").textContent = "📦"; $("done-title").textContent = "Доставку записали";
      $("done-text").textContent = r.delivery + ". Когда передадим документы в доставку, в чат придёт уведомление с трек-номером. Дальше следите за посылкой "
        + (m === "ozon" ? "в приложении Ozon" : "в приложении Яндекса (Go или Маркет)") + ", с номером " + ph + ".";
      $("done-summary").textContent = ""; doneButtons(false); show("s-done");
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
    saveDraft();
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
  function err(id, text) { var e = $(id); if (!text) { e.classList.add("hidden"); return; } ev("error", text); e.textContent = text; e.classList.remove("hidden"); }

  // --- 1. услуги ---
  function renderSvc() {
    $("svc-list").innerHTML = "";
    S.services.forEach(function (s, i) {
      var l = document.createElement("label"); l.className = "svc" + (S.picked.indexOf(s.code) >= 0 ? " on" : "");
      l.innerHTML = '<input type="checkbox"><div class="row"><div><b></b><small></small></div><span class="price"></span></div>';
      l.querySelector("b").textContent = (i + 1) + ". " + s.title;
      l.querySelector("small").textContent = s.about + (s.visit ? " Нужен выезд кадастрового инженера." : "");
      if (s.includes) {  // «Что входит в пакет» — раскрывается по нажатию (слово Сергея 03.12.2026)
        var cnt = s.includes.reduce(function (a, g) { return a + g[1].length; }, 0), lbl = "📄 Что входит в пакет — " + cnt + " документ" + (cnt % 10 === 1 && cnt % 100 !== 11 ? "" : cnt % 10 >= 2 && cnt % 10 <= 4 && (cnt % 100 < 12 || cnt % 100 > 14) ? "а" : "ов") + " ▾";
        var t = document.createElement("a"); t.className = "inc-btn"; t.href = "#"; t.textContent = lbl;
        var box = document.createElement("div"); box.className = "inc hidden";
        s.includes.forEach(function (g) {
          var h = document.createElement("b"); h.textContent = g[0]; box.appendChild(h);
          var ul = document.createElement("ol"); g[1].forEach(function (x) { var li = document.createElement("li"); li.textContent = x; ul.appendChild(li); }); box.appendChild(ul);
        });
        if (s.includes_note) { var n = document.createElement("p"); n.textContent = s.includes_note; box.appendChild(n); }
        t.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var open = box.classList.toggle("hidden"); t.textContent = open ? lbl : "Свернуть ▴"; };
        box.onclick = function (e) { e.preventDefault(); e.stopPropagation(); };
        var col = l.querySelector(".row > div"), sm = col.querySelector("small"); col.insertBefore(t, sm); col.insertBefore(box, sm);  // сразу под названием (Сергей 04.12.2026: «так и не видел»)
      }
      if (s.write) {  // техплан: «есть возможность подать удалённо — свяжитесь с нами» → «Сообщения» в приложении (09.12.2026)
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
    var st = $("s-svc").querySelector(".steps"); if (st) { st.innerHTML = stepsHtml(""); st.classList.toggle("many", stepSeq().length > 3); }
    var ld = $("s-svc").querySelector(".lead"); if (ld) ld.innerHTML = leadText("s-svc");  // шагов 3 или 4 — смотря нужен ли выезд
    b.disabled = !n; b.textContent = n ? "Начать оформление" : "Отметьте услугу";
  }
  // «Начать оформление» — всегда новый заказ (Сергей 04.12.2026: у клиента может быть несколько заказов и адресов); брошенный до
  // сохранения черновик продолжаем. Сохранённые и неоплаченные — в «Ваших заказах», кнопка «Продолжить».
  $("to-obj").onclick = function () {
    S.order = S.draftOrder || ""; S.passDone = !!S.draftPass; S.own = null;
    if (!S.order) {  // новый заказ: фото согласованного листа было к прошлому заказу — пометку «по листу» не переносим
      if ($("project_code").value === PH_MARK.title) $("project_code").value = "";
      if ($("addr").value === PH_MARK.title) $("addr").value = "";
      PH.title = 0; PH.pass = 0; $("ph-title-on").checked = false; $("ph-pass-on").checked = false; phPaint("title"); phPaint("pass");
      ["title", "pass"].forEach(function (k) { $("ph-" + k + "-st").classList.add("hidden"); var dt = $("ph-" + k + "-dt"); if (dt.dataset.t) dt.textContent = dt.dataset.t; });
    }
    if (needsPass()) passStep(); else goObj();
  };
  function goObj() {
    $("proj-box").classList.toggle("hidden", !needsProject());
    $("obj-h").textContent = needsProject() ? "Адрес и проект" : "Адрес";
    $("phone-box").classList.toggle("hidden", !needsVisit());  // связь — в Telegram или MAX; телефон нужен только инженеру на выезд
    var proj = needsProject();  // пакет: адрес — в блоке «Проект» (берём с титула); без пакета — свой блок с выпиской ЕГРН
    (proj ? $("proj-addr-slot") : $("addr-blk")).appendChild($("addr-wrap"));
    $("addr-blk").classList.toggle("hidden", proj);
    $("works-box").classList.toggle("hidden", !proj);
    $("consent2-blk").classList.toggle("hidden", !!S.consent);
    phSync(); worksPaint();
    show("s-obj");
  }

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
    if (needsVisit() && !S.phone) { err("obj-error", "Для выезда инженера нужен телефон — поделитесь им кнопкой вверху или впишите номер."); return; }  // телефон — только для переобмера (Сергей 04.12.2026)
    // адрес, шифр, фирма, даты — по желанию и без сверки дат: «что впишут, то впишут» (слово Сергея 04.12.2026)
    saveDraft();
    if (needsVisit()) { renderCal(); renderSlots(); updVisit(); show("s-visit"); } else { summary(); show("s-pay"); }
  };

  // --- 3. день выезда ---
  function renderCal() {
    var box = $("cal"); box.innerHTML = "";
    if (!S.days.length) { box.textContent = "Свободных дней пока нет — напишите нам: «Задать вопрос» внизу."; return; }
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
      b.disabled = (S.busy[S.date] || []).indexOf(s) >= 0 && !ownSlot(S.date, s); b.classList.toggle("on", s === S.slot);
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
    var v = function (id) { return $(id).value.trim(); }, bySheet = needsProject() && v("project_code") === PH_MARK.title;
    var L = bySheet ? ["📐 Адрес и данные проекта — по согласованному листу"] : ["🏠 " + v("addr")];
    if (needsProject() && !bySheet) {
      var pr = [v("project_code"), v("project_org")].filter(Boolean).join(" · ");
      if (pr) L.push("📐 Проект " + pr);
      if (v("project_date")) L.push("📅 Согласован " + ruDate(v("project_date")));
    }
    if (needsProject()) {
      var ws = v("works_start"), we = v("works_end");
      if (v("works_now") === "1") L.push("🛠 Сроки работ: текущие даты — квартира готова к вводу");
      else if (ws || we) L.push("🛠 Работы: " + (ws ? ruDate(ws) : "…") + " — " + (we ? ruDate(we) : "…"));
    }
    if (needsVisit()) L.push("📅 Выезд: " + ruDate(S.date) + ", " + S.slot);
    if (needsVisit() && S.phone) L.push("📞 " + S.phone);
    if (S.files) L.push("📎 Файлов: " + S.files);
    if (needsProject()) { L.push("⏱ Пакет готовим 3 дня"); L.push(S.passDone || S.passFrom ? "📝 Данные заказчика для договоров получены" : "📝 После оплаты попросим паспортные данные заказчика для договоров"); }
    L.push("📦 Доставка входит в стоимость: до пункта выдачи Ozon или Яндекса, 1–2 дня. Адрес спросим, когда документы будут готовы");
    p.textContent = L.join("\n");
    box.appendChild(p);
    payLabel();
  }
  function payLabel() { $("pay").textContent = $("promo").value.trim() ? "Оплатить промокодом" : "Оплатить " + rub(total()); }
  $("promo").oninput = function () { err("pay-error", ""); payLabel(); };
  $("pay-back").onclick = function () { show(needsVisit() ? "s-visit" : "s-obj"); };
  $("obj-back").onclick = function () { saveDraft(); if (needsPass()) passStep(); else show("s-svc"); };
  $("offer").onclick = function (e) { e.preventDefault(); openLink(S.offer); };
  $("pay-later").onclick = function () { sendOrder(true); };
  $("pay").onclick = function () { sendOrder(false); };
  $("pay-iphone").onclick = function () { sendOrder(false, true); };
  function sendOrder(later, iphone) {
    err("pay-error", "");
    var email = "";  // почту не спрашиваем: чек — на почту магазина (Сергей 03.12 и 04.12.2026)
    var promo = $("promo").value.trim();
    if (later) promo = "";
    var b = $(later ? "pay-later" : iphone ? "pay-iphone" : "pay"), t = b.textContent; b.disabled = true; b.textContent = later ? "⏳ Сохраняем…" : promo ? "⏳ Проверяем промокод…" : "⏳ Создаём ссылку на оплату…";
    post("order", { order_id: S.order, services: S.picked, address: $("addr").value.trim(), phone: S.phone, email: email,
                    project_code: $("project_code").value.trim(), project_org: $("project_org").value.trim(),
                    project_date: $("project_date").value, works_start: $("works_start").value, works_end: $("works_end").value, works_now: $("works_now").value === "1",
                    visit_date: needsVisit() ? S.date : null, visit_slot: needsVisit() ? S.slot : null, promo: promo,
                    pass_from: S.passFrom || "", later: later })
    .then(function (r) { if (r.order_id) S.order = r.order_id; return askPay(r, 2); })
    .then(function (r) {
      b.disabled = false; b.textContent = t; summary();
      if (r.paid) { paidAlready(r.order_id); return; }
      if (!r.ok) {
        err("pay-error", r.error || "Не получилось. Попробуйте ещё раз.");
        if (r.busy) fetch(API + "config").then(function (x) { return x.json(); }).then(function (c) { S.busy = c.busy || {}; S.slot = ""; renderCal(); renderSlots(); updVisit(); show("s-visit"); });
        return;
      }
      setPay(r); doneButtons(true);
      $("done-summary").textContent = "🧾 Заказ " + r.order_id + "\n" + picked().map(function (s) { return "• " + s.short + " — " + rub(s.price); }).join("\n") + "\n💰 Итого: " + rub(r.price);
      if (r.saved) {
        $("done-icon").textContent = "📝"; $("done-title").textContent = "Заказ сохранён";
        $("done-text").textContent = "Всё вписанное сохранено. Заказ — в «Ваших заказах»: можно вернуться, дописать или поправить («Продолжить») и оплатить, когда будет удобно («Оплатить»). В работу берём после оплаты. Кнопка оплаты пришла и в чат с ботом.";
        doneButtons(false); S.order = r.order_id; orderClosed(); loadMy();
      } else if (r.promo) {
        $("done-icon").textContent = "✅"; $("done-title").textContent = "Оплата получена — проба";
        $("done-text").textContent = "Промокод: деньги не списывались, заказ пробный, исполнителям ничего не ушло. "
          + "В чат с ботом пришло то же сообщение, что получит клиент после настоящей оплаты.";
        doneButtons(false); orderClosed();
      } else if (r.test) {
        $("done-icon").textContent = "🧪"; $("done-title").textContent = "Просмотр: оплата выключена";
        $("done-text").textContent = "В настоящем приложении здесь откроется оплата ЮKassa.";
        doneButtons(false);
      } else {
        $("done-text").textContent = (r.again ? "Этот заказ уже создан — даём ту же ссылку. " : "")
          + openedText(iphone);
        openLink(payHref(iphone && "iphone")); watch();
      }
      show("s-done");
    }).catch(function () { b.disabled = false; b.textContent = t; summary(); err("pay-error", "Нет связи с сервером. Попробуйте ещё раз."); });
  }
  $("pay-again").onclick = function () { payAgain($("pay-again"), ""); };
  // «Вернуться в чат» — точно в чат с ботом «Ввода», а не туда, где Telegram был до приложения (задание KATE 04.12.2026)
  function toBot() {
    try { if (TG) { TG.openTelegramLink("https://t.me/" + (S.bot || "vvod_spb_bot")); TG.close(); return; } if (MX) { MX.openMaxLink(MAX_BOT); MX.close(); return; } } catch (e) {}
    window.open("https://t.me/" + (S.bot || "vvod_spb_bot"), "_blank");
  }
  $("close").onclick = function () { try { if (TG) { TG.close(); return; } if (MX) { MX.close(); return; } } catch (e) {} toBot(); };
  $("pay-card").onclick = function () { payAgain($("pay-card"), "card"); };
  $("done-iphone").onclick = function () { payAgain($("done-iphone"), "iphone"); };
  $("to-home").onclick = function () { clearInterval(timer); loadMy(); show("s-svc"); };
  function doneButtons(pay) { $("pay-again").classList.toggle("hidden", !pay || !S.payUrl); $("pay-card").classList.toggle("hidden", !pay || !S.cardUrl);
    $("done-iphone").classList.toggle("hidden", !pay || !S.iphoneUrl); $("iphone-line").classList.toggle("hidden", !pay || !S.iphoneUrl); }
  Array.prototype.forEach.call(document.querySelectorAll("[data-back]"), function (b) { b.onclick = function () { show(b.getAttribute("data-back")); }; });

  function orderClosed() {  // заказ оплачен или сохранён: следующий — новый, паспорт можно взять из этого
    S.cust = S.passFrom || (S.passDone ? S.order : S.cust); S.passFrom = ""; S.order = ""; S.passDone = false; S.draftOrder = ""; S.draftPass = false;
  }
  // статус оплаты — раз в 25 с и только пока открыт экран оплаты; вернулся из банка — спрашиваем сразу (было каждые 5 с; KATE 22.12.2026, разгрузка хостинга)
  var timer = null;
  document.addEventListener("visibilitychange", function () { if (timer && document.visibilityState === "visible") watchTick(); });
  function watch(now) {
    clearInterval(timer);
    timer = setInterval(watchTick, 25000); if (now) watchTick();
  }
  function watchTick() {
      if ($("s-done").classList.contains("hidden")) { clearInterval(timer); timer = null; return; }
      if (document.visibilityState === "hidden") return;
      post("status", { order_id: S.order }).then(function (r) {
        if (r.ok && ["paid", "scheduled", "done"].indexOf(r.status) >= 0) {
          clearInterval(timer); timer = null;
          $("done-icon").textContent = "✅"; $("done-title").textContent = "Оплата получена";
          $("done-text").textContent = "Заказ в работе. " + (needsProject() ? "Пакет готовим 3 дня — сколько осталось, видно в «Ваших заказах». " : "")
            + (needsVisit() ? "Специалист позвонит накануне выезда. " : "") + "Когда документы будут готовы, здесь у заказа появится «Оформить доставку», а в чат придёт уведомление.";
          doneButtons(false); orderClosed();
        } else if (r.ok && r.status === "cancelled") {
          clearInterval(timer); timer = null;
          $("done-icon").textContent = "⌛"; $("done-title").textContent = "Ссылка на оплату истекла";
          $("done-text").textContent = "Деньги не списаны. Заказ сохранён: оплатить можно кнопкой в чате с ботом.";
          doneButtons(false);
        }
      }).catch(function () {});
  }

  window.VV = { post: post, show: show, openLink: openLink, INIT: INIT || TK, PREVIEW: PREVIEW, rub: rub, ruDate: ruDate,
                upload: function (p, f, fs) { return upload(p, f, fs); }, attEl: function (m) { return attEl(m, true); } };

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
  W.mode = "period";  // "period" — начало и конец работ; "one" — дата согласования проекта
  function wsHint() {
    var h = $("ws-hint"), b = $("ws-done");
    if (W.mode === "one") {
      if (!W.a) { h.innerHTML = "Нажмите день, когда проект <b>согласовали</b>"; b.disabled = true; b.textContent = "Выберите дату"; }
      else { h.innerHTML = "Согласован — <b>" + shortRu(W.a) + "</b>"; b.disabled = false; b.textContent = "Готово"; }
      return;
    }
    if (!W.a) { h.innerHTML = "Нажмите день <b>начала</b> работ — можно и будущий"; b.disabled = true; b.textContent = "Выберите начало работ"; }
    else if (!W.b) { h.innerHTML = "Начало — <b>" + shortRu(W.a) + "</b>. Теперь нажмите день <b>окончания</b> работ"; b.disabled = true; b.textContent = "Выберите конец работ"; }
    else { h.innerHTML = "<b>" + shortRu(W.a) + " — " + shortRu(W.b) + "</b> · " + dWord(daysBetween(W.a, W.b)); b.disabled = false; b.textContent = "Готово"; }
  }
  function wsPaint() {
    Array.prototype.forEach.call($("ws-scroll").querySelectorAll("button[data-d]"), function (c) {
      var d = c.getAttribute("data-d");
      c.classList.remove("sel", "in"); c.innerHTML = String(+d.slice(8));
      if (d === W.a || d === W.b) {
        c.classList.add("sel");
        if (W.mode === "period") {
          if (W.b && W.a !== W.b) c.innerHTML += "<small>" + (d === W.a ? "начало" : "конец") + "</small>";
          else if (!W.b) c.innerHTML += "<small>начало</small>";
        }
      } else if (W.mode === "period" && W.a && W.b && d > W.a && d < W.b) c.classList.add("in");
    });
    wsHint();
  }
  var WS_BACK = 36, WS_AHEAD = 24;  // три года назад и два года вперёд, без запретов (слово Сергея 04.12.2026)
  function wsBuild() {
    var sc = $("ws-scroll"); sc.innerHTML = "";
    var now = new Date(), today = isoOf(now);
    for (var k = -WS_BACK; k <= WS_AHEAD; k++) {
      var first = new Date(now.getFullYear(), now.getMonth() + k, 1), y = first.getFullYear(), m = first.getMonth();
      var h = document.createElement("div"); h.className = "month"; h.textContent = MONTHS_N[m] + " " + y; h.setAttribute("data-m", y + "-" + ("0" + (m + 1)).slice(-2)); sc.appendChild(h);
      var g = document.createElement("div"); g.className = "grid";
      for (var i = 0, pad = (first.getDay() + 6) % 7; i < pad; i++) { var e = document.createElement("div"); e.className = "empty"; g.appendChild(e); }
      for (var d = 1, dim = new Date(y, m + 1, 0).getDate(); d <= dim; d++) {
        var iso = isoOf(new Date(y, m, d)), c = document.createElement("button"); c.type = "button"; c.setAttribute("data-d", iso); c.textContent = d;
        if (iso === today) c.classList.add("today");
        c.onclick = (function (iso) { return function () {
          if (W.mode === "one") W.a = iso;
          else if (!W.a || W.b) { W.a = iso; W.b = ""; }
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
  function wsOpen(mode, a, b, title) {
    W.mode = mode; W.a = a || ""; W.b = mode === "period" ? (b || "") : "";
    $("ws-title").textContent = title;
    if (!$("ws-scroll").firstChild) wsBuild();
    wsPaint(); $("wsheet").classList.remove("hidden");
    // открывается на месяце выбранной даты, а если её нет — на текущем месяце (слово Сергея 04.12.2026)
    var key = (W.a || isoOf(new Date())).slice(0, 7), sc = $("ws-scroll");
    var hd = sc.querySelector('.month[data-m="' + key + '"]');
    var go = function () { if (hd) sc.scrollTop += hd.getBoundingClientRect().top - sc.getBoundingClientRect().top - 4; };
    go(); if (window.requestAnimationFrame) requestAnimationFrame(go);
  }
  function periodShow() {
    var a = $("works_start").value, b = $("works_end").value, p = $("period");
    p.classList.toggle("empty", !(a && b)); p.classList.toggle("ok", !!(a && b)); if (a && b) p.classList.remove("need");
    $("period-text").textContent = a && b ? shortRu(a) + " — " + shortRu(b) + " · " + dWord(daysBetween(a, b)) : "Выберите на календаре";
    var d = $("project_date").value, q = $("pdate");
    q.classList.toggle("empty", !d); q.classList.toggle("ok", !!d);
    $("pdate-text").textContent = d ? shortRu(d) + " " + new Date(d + "T12:00:00").getFullYear() : "Выберите на календаре";
  }
  $("period").onclick = function () { wsOpen("period", $("works_start").value, $("works_end").value, "Период работ"); };
  $("pdate").onclick = function () { wsOpen("one", $("project_date").value, "", "Дата согласования проекта"); };
  $("ws-cancel").onclick = function () { $("wsheet").classList.add("hidden"); };
  $("ws-reset").onclick = function () { W.a = W.b = ""; wsPaint(); };
  $("ws-done").onclick = function () {
    if (W.mode === "one") { if (!W.a) return; $("project_date").value = W.a; }
    else { if (!(W.a && W.b)) return; $("works_start").value = W.a; $("works_end").value = W.b; }
    periodShow(); $("wsheet").classList.add("hidden"); err("obj-error", ""); saveDraft();
  };

  // --- узнаём вернувшегося клиента: вписанное хранится на сервере как черновик (задание KATE 04.12.2026) ---
  var DRAFT = { addr: "addr", project_code: "project_code", project_org: "project_org", project_date: "project_date", works_now: "works_now",
                works_start: "works_start", works_end: "works_end", email: "email" }, draftTimer = null;
  var typed = false;  // вписал и тут же закрыл приложение — сохранить, не дожидаясь паузы
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && typed) saveDraft(); });
  function saveDraft() {
    if (!AUTH) return;
    clearTimeout(draftTimer); typed = false;
    var d = {}; Object.keys(DRAFT).forEach(function (k) { d[k] = $(DRAFT[k]).value.trim(); });
    if (S.order) {  // продолжаем неоплаченный заказ: вписанное — сразу и в него, и в список на экране, чтобы «Продолжить» не вернуло старое
      d.order_id = S.order; d.phone = S.phone;
      MY.forEach(function (o) { if (o.id === S.order && o.edit) Object.keys(d).forEach(function (k) { if (k !== "order_id") o.edit[k] = d[k]; }); });
    }
    post("draft", d).catch(function () {});
  }
  function fillDraft(d) {
    if (!d) return;
    Object.keys(DRAFT).forEach(function (k) { var el = $(DRAFT[k]); if (d[k] && !el.value) el.value = d[k]; });
    periodShow();
  }
  ["addr", "project_code", "project_org", "email"].forEach(function (id) {
    $(id).addEventListener("input", function () { clearTimeout(draftTimer); typed = true; draftTimer = setTimeout(saveDraft, 1200); });
  });

  // --- «Также у нас» внизу главной (задание KATE 04.12.2026, слово Сергея): выписки ЕГРН — их канал, справки КГИОП — их бот;
  // адреса дали «Выписки ЕГРН» и «Справки КГИОП» 04.12.2026. В Telegram — телеграм-адреса, в MAX — MAX-адреса.
  var ALSO = { egrn: { tg: "https://t.me/plan_egrn_spb", max: "https://max.ru/channel_egrn_spravka" },
               kgiop: { tg: "https://t.me/kgiop_spravka_bot", max: "https://max.ru/id780453702801_1_bot" } };
  Array.prototype.forEach.call(document.querySelectorAll("[data-also]"), function (a) {
    var u = ALSO[a.getAttribute("data-also")][PLATFORM === "max" ? "max" : "tg"]; a.href = u;
    a.onclick = function (e) {
      e.preventDefault();
      try { if (TG && TG.openTelegramLink) { TG.openTelegramLink(u); return; } if (MX && MX.openMaxLink) { MX.openMaxLink(u); return; } } catch (x) {}
      openLink(u);
    };
  });

  // --- обратная связь: «Задать вопрос» на каждом экране клиента (слово Сергея 03.12.2026) ---
  Array.prototype.forEach.call(document.querySelectorAll(".screen"), function (sc) {
    if (sc.id === "s-cab" || sc.id === "s-msg") return;
    var b = document.createElement("button"); b.type = "button"; b.className = "link ask"; b.textContent = "💬 Задать вопрос";
    b.onclick = writeUs;
    var sp = sc.querySelector(".spacer"); sc.insertBefore(b, sp || null);
  });

  function loadMy(first) {
    if (!AUTH) return;
    post("my", {}).then(function (r) {
      if (!r.ok) return; UNREAD = r.unread || 0; renderMy(r.orders);
      var dv = first && Q.get("dostavka");  // кнопка «Открыть приложение» под «Документы готовы» — сразу на доставку этого заказа
      if (dv) r.orders.forEach(function (o) { if (o.id === dv && (o.delivery_ask || o.dlv_stage === "to_ship")) openDlv(o); });
      if (first && Q.get("msgs")) fromChat(r);
      var want = first && Q.get("pasport");  // кнопка «Вписать паспортные данные» под «Оплата получена» — сразу на форму
      if (want && r.orders.some(function (o) { return o.id === want && o.passport === "need"; })) openPass(want);
      var ch = first && Q.get("chek");  // кнопка «Получить копию чека» в боте — сразу чек этого заказа
      if (ch) getReceipt({ id: ch }, null);  // чужой или неоплаченный заказ сервер не отдаст
    }).catch(function () {});
  }
  // кнопка под ответом бота (&msgs=1): «Сообщения» — только если там есть наш ответ, иначе человек остаётся на начале заказа (KATE 17.12.2026).
  // Без заказа ответ должен быть новым: непрочитанным или последним в переписке — дописал «хочу заказать», значит, к заказу.
  function fromChat(r) {
    if (r.unread) { openMsgs(""); return; }
    post("msgs", {}).then(function (m) {
      var l = (m.ok && m.msgs) || [], last = l[l.length - 1];
      var ours = r.orders.length ? l.some(function (x) { return x.who === "a"; }) : !!last && last.who === "a";
      if (ours && !$("s-svc").classList.contains("hidden")) openMsgs("");  // уже начал оформлять — не уводим
    }).catch(function () {});
  }
  // --- сообщения: переписка с нами прямо в приложении (указание Сергея 09.12.2026) ---
  var UNREAD = 0, MSG = { order: "", back: "s-svc" };
  function openMsgs(oid) {
    var cur = document.querySelector(".screen:not(.hidden)");
    MSG.order = oid || ""; MSG.back = cur && cur.id !== "s-msg" ? cur.id : "s-svc";
    $("msg-order").textContent = oid ? "По заказу " + oid : "Вопрос по услугам или заказу — ответим здесь же.";
    err("msg-error", ""); show("s-msg"); loadMsgs();
  }
  function loadMsgs() {
    if (!AUTH) { renderMsgs([]); return; }
    post("msgs", {}).then(function (r) { if (r.ok) { renderMsgs(r.msgs); UNREAD = 0; renderTodo(MY); } }).catch(function () {});
  }
  function renderMsgs(list) {
    var box = $("msg-list"); box.innerHTML = "";
    if (!list.length) { var p = document.createElement("p"); p.className = "muted"; p.textContent = "Сообщений пока нет. Напишите вопрос — ответим здесь, а в чат придёт уведомление."; box.appendChild(p); return; }
    list.forEach(function (m) {
      var d = document.createElement("div"); d.className = "msg " + (m.who === "a" ? "in" : "out");
      if (m.file_url) d.appendChild(attEl(m));
      if (m.text) { var t = document.createElement("div"); t.textContent = m.text; d.appendChild(t); }
      var s = document.createElement("small"); s.textContent = (m.who === "a" ? "Мы" : "Вы") + " · " + m.ts + (m.order_id ? " · " + m.order_id : ""); d.appendChild(s);
      box.appendChild(d);
    });
    box.lastChild.scrollIntoView({ block: "end" });
  }
  // вложение к сообщению (задание KATE 10.12.2026): фото, скан, PDF — уходит вместе с текстом
  function attEl(m, adm) {  // нажать на имя или фото — на экране; Word, DWG, архив телефон не покажет — сразу скачиваем
    var box = document.createElement("div"), row = document.createElement("div"), n = document.createElement("div"), a;
    var f = { ref: "m" + m.id, url: m.file_dl || m.file_url, name: m.file_save || m.file_name || "file", view: m.file_view !== false, adm: !!adm, chat: !adm && m.who === "a" };
    var btn = function (cls, text, fn) { var b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = text; b.onclick = fn; return b; };
    var open = function () { if (f.view) viewDoc(f, m.file_name || "Файл"); else saveFile(f, n); };
    if (m.file_img) { a = document.createElement("img"); a.className = "att"; a.src = m.file_url; a.alt = m.file_name || "фото"; a.loading = "lazy"; a.onclick = open; }
    else a = btn("att", "📎 " + (m.file_name || "файл"), open);
    row.className = "att-row"; row.appendChild(btn("att-dl", "📥 Скачать", function () { saveFile(f, n); }));
    if (!adm && m.who === "a") row.appendChild(btn("att-dl", "💬 Прислать в чат", function () { toChat(f, n); }));
    n.className = "dlnote hidden"; n.file = f;
    box.appendChild(a); box.appendChild(row); box.appendChild(n);
    return box;
  }
  function upload(path, fields, files) {
    var fd = new FormData(); var a = auth({});
    Object.keys(a).forEach(function (k) { fd.append(k, a[k]); });
    Object.keys(fields || {}).forEach(function (k) { fd.append(k, fields[k]); });
    Array.prototype.forEach.call(files, function (f) { fd.append("files[]", f, f.name); });
    return fetch(API + path, { method: "POST", body: fd }).then(function (r) { return r.json(); });
  }
  function fileNames(inp, box) {
    var fs = inp.files || [];
    box.textContent = fs.length ? Array.prototype.map.call(fs, function (f) { return "📎 " + f.name; }).join("\n") : "";
    box.classList.toggle("hidden", !fs.length);
  }
  $("msg-file").onchange = function () { fileNames(this, $("msg-files")); err("msg-error", ""); };
  $("msg-send").onclick = function () {
    var t = $("msg-text").value.trim(); err("msg-error", "");
    var fs = $("msg-file").files || [];
    if (!t && !fs.length) { err("msg-error", "Напишите сообщение или прикрепите файл."); return; }
    var b = $("msg-send"); b.disabled = true; b.textContent = "⏳";
    var go = fs.length ? upload("msgfile", { text: t, order_id: MSG.order }, fs) : post("msg", { text: t, order_id: MSG.order });
    go.then(function (r) {
      b.disabled = false; b.textContent = "Отправить";
      if (!r.ok) { err("msg-error", r.error || "Не получилось. Попробуйте ещё раз."); return; }
      $("msg-text").value = ""; $("msg-file").value = ""; fileNames($("msg-file"), $("msg-files"));
      if (r.skipped && r.skipped.length) err("msg-error", "Не приняты (не тот формат или больше 25 МБ): " + r.skipped.join(", "));
      loadMsgs();
    }).catch(function () { b.disabled = false; b.textContent = "Отправить"; err("msg-error", "Нет связи с сервером. Попробуйте ещё раз."); });
  };
  $("msg-back").onclick = function () { show(MSG.back || "s-svc"); };
  // --- старт ---
  $("how-btn").onclick = function () { $("how").classList.toggle("hidden"); };
  if (TG) { TG.ready(); TG.expand(); }
  if (MX) { try { MX.ready(); } catch (e) {} }
  if (PREVIEW) $("preview-note").classList.remove("hidden");
  fetch(API + "config").then(function (r) { return r.json(); }).then(function (c) {
    S.services = c.services; S.slots = c.slots || []; S.days = c.days || []; S.busy = c.busy || {}; if (c.offer_url) S.offer = c.offer_url; S.bot = c.bot || "";
    renderSvc(); show("s-svc"); renderPhone();
    if (AUTH) { loadMy(true);
                post("whoami", {}).then(function (r) {
                  if (r.phone) { S.phone = r.phone; renderPhone(); } if (r.tester) $("promo-box").classList.remove("hidden");
                  fillDraft(r.draft);
                  if (r.cur) { S.draftOrder = r.cur.id; S.draftPass = !!r.cur.passport; }  // брошенный до сохранения черновик: продолжаем его
                  S.customers = r.customers || []; loadLabels(r.labels_url);
                }).catch(function () {}); }
    var sp = (TG && TG.initDataUnsafe && TG.initDataUnsafe.start_param) || (MX && MX.initDataUnsafe && MX.initDataUnsafe.start_param) || Q.get("tgWebAppStartParam") || Q.get("WebAppStartParam") || Q.get("startapp") || "";
    ev("open", (sp ? "по ссылке «" + String(sp).slice(0, 20) + "»" : TK ? "кнопкой в чате" : "из меню бота"));
    // вошёл по ссылке мимо «Старт» (карточка через @, ссылки соседей): просим разрешить боту писать — иначе ни оплата, ни документы до него не дойдут
    if (TG && sp && !/^o-/.test(sp) && TG.requestWriteAccess) { try { TG.requestWriteAccess(function (ok) { ev("click", ok ? "разрешил боту писать" : "не разрешил боту писать"); }); } catch (e) {} }
    if (/^o-V-\d{6}-\d{2,3}$/.test(sp)) {  // вернулся со страницы оплаты (back.html): сразу к заказу
      S.order = sp.slice(2); S.payUrl = S.cardUrl = S.iphoneUrl = ""; doneButtons(false);
      $("done-icon").textContent = "⏳"; $("done-title").textContent = "Проверяем оплату";
      $("done-text").textContent = "Заказ " + S.order + ". Оплата подтверждается в течение минуты — эта страница обновится сама.";
      $("done-summary").textContent = ""; show("s-done"); watch();
    }
  }).catch(function () { $("svc-list").textContent = "Нет связи с сервером. Закройте и откройте приложение ещё раз."; });
})();
