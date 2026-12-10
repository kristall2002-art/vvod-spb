(function () {
  "use strict";
  // Кабинет админа: виден только тем, кого сервер по подписи признал админом (переключатель — как у справок и у Ольги)
  var K = window.VV; if (!K || !(K.INIT || K.PREVIEW)) return;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var D = null, tab = "orders", lastClient = "s-svc";

  K.post("whoami", {}).then(function (r) {
    if (!r.admin && !K.PREVIEW) return;
    $("adm-switch").classList.remove("hidden");
    Array.prototype.forEach.call(document.querySelectorAll("#adm-switch button"), function (b) { b.onclick = function () { view(b.getAttribute("data-v")); }; });
  }).catch(function () {});

  function view(v) {
    Array.prototype.forEach.call(document.querySelectorAll("#adm-switch button"), function (b) { b.classList.toggle("on", b.getAttribute("data-v") === v); });
    if (v === "client") { K.show(lastClient); return; }
    var cur = document.querySelector(".screen:not(.hidden)");
    if (cur && cur.id !== "s-cab") lastClient = cur.id;
    K.show("s-cab"); load();
  }
  function load() { return K.post("admin", {}).then(function (r) { if (!r.ok) { said(["Кабинет недоступен: " + (r.error || "")], true); return; } D = r; render(); }); }
  Array.prototype.forEach.call(document.querySelectorAll("#cab-tabs button"), function (b) { b.onclick = function () { tab = b.getAttribute("data-t"); render(); }; });
  function said(list, isErr) { var s = $("cab-said"); s.className = isErr ? "status err" : "status"; s.textContent = (list || []).join("\n") || "Готово."; s.classList.remove("hidden"); setTimeout(function () { s.classList.add("hidden"); }, 6000); }
  function act(body, btn) {
    if (btn) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = "⏳"; }
    return K.post("admin/act", body).then(function (r) {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.t; }
      said(r.ok ? r.said : [r.error || "Не получилось."], !r.ok);
      if (r.ok) load();
    }).catch(function () { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.t; } said(["Нет связи с сервером."], true); });
  }

  function render() {
    if (!D) return;
    Array.prototype.forEach.call(document.querySelectorAll("#cab-tabs button"), function (b) { b.classList.toggle("on", b.getAttribute("data-t") === tab); });
    $("t-orders").classList.toggle("hidden", tab !== "orders"); $("t-week").classList.toggle("hidden", tab !== "week");
    var active = D.orders.filter(function (o) { return o.status === "paid" || o.status === "scheduled"; }).length;
    $("n-orders").textContent = active ? String(active) : "";
    if (tab === "orders") renderOrders(); else renderWeek();
  }
  var CHIP = { pending: "warn", paid: "", scheduled: "ok", done: "off", cancelled: "off" };
  // доставка бумажного комплекта (задание KATE 09.12.2026): ждёт адреса → к отправке → в пути → вручено
  var STAGE_CHIP = { wait_addr: "warn", to_ship: "", shipped: "ok", delivered: "off" };
  function renderOrders() {
    var box = $("t-orders"); box.innerHTML = "";
    if (!D.orders.length) { box.appendChild(el("p", "muted", "Заказов пока нет.")); return; }
    D.orders.forEach(function (o) {
      var c = el("div", "card");
      var top = el("div", "top"); top.appendChild(el("div", "name", o.id + (o.test ? " (тест)" : "") + " · " + K.rub(o.price || 0)));
      var stg = o.status !== "done" && o.status !== "cancelled" ? o.dlv_stage : "";
      top.appendChild(el("span", "chip " + (stg ? STAGE_CHIP[stg] : (CHIP[o.status] || "")), stg ? o.dlv_stage_ru : o.status_ru)); c.appendChild(top);
      var sub = [o.services_ru.join(", "), "🏠 " + (o.address || ""), o.visit_ru ? "📅 " + o.visit_ru : "", o.project_code ? "📐 Проект " + o.project_code + (o.project_org ? " · " + o.project_org : "") : "",
                 o.project_date ? "📅 Согласован " + K.ruDate(o.project_date) + (o.works_end ? ", работы окончены " + K.ruDate(o.works_end) : "") : "", o.phone ? "📞 " + o.phone : "", o.email ? "✉️ " + o.email : "",
                 "👤 " + (o.user_name || "") + (o.username ? " @" + o.username : "") + " · " + o.created_ru, o.photos ? "📎 файлов: " + o.photos : "",
                 o.dlv_how ? "📦 " + o.dlv_how + " — пункт или адрес: " + (o.delivery_address || "") : "", o.dlv_how && o.dlv_phone ? ((o.delivery_method || "ozon") === "ozon" ? "📞 Кабинет Ozon: " : "📞 Кабинет Яндекса: ") + o.dlv_phone : "",
                 o.track ? "🔢 Трек: " + o.track : "", o.note ? "📝 " + o.note : ""]
                .filter(Boolean).join("\n");
      c.appendChild(el("div", "sub", sub));
      var acts = el("div", "acts");
      if (o.status === "paid" && o.visit_date) { var b1 = el("button", "pri", "Подтвердить выезд"); b1.onclick = function () { act({ order_id: o.id, action: "confirm" }, b1); }; acts.appendChild(b1); }
      if (["paid", "scheduled"].indexOf(o.status) >= 0 && o.visit_date) { var b2 = el("button", "", "Перенести"); b2.onclick = function () { toggleBox(c, "move", o); }; acts.appendChild(b2); }
      var work = ["paid", "scheduled"].indexOf(o.status) >= 0;
      if (work && o.paper) {  // пакет и техпаспорт: «Документы готовы» → адрес от клиента → «Передан в доставку» → «Вручено»
        var nx = { "": ["ready", "📦 Документы готовы"], to_ship: ["shipped", "🚚 Передан в доставку"], shipped: ["delivered", "✅ Вручено"] }[o.dlv_stage || ""];
        if (nx) { var bd = el("button", "pri", nx[1]); bd.onclick = function () { toggleBox(c, nx[0], o); }; acts.appendChild(bd); }
        if (o.dlv_stage === "shipped") { var bt = el("button", "", "Изменить трек"); bt.onclick = function () { toggleBox(c, "shipped", o); }; acts.appendChild(bt); }
      } else if (work) { var b3 = el("button", "", "Готово"); b3.onclick = function () { toggleBox(c, "done", o); }; acts.appendChild(b3); }
      if (o.status !== "cancelled" && o.status !== "done") { var b4 = el("button", "", "Написать"); b4.onclick = function () { toggleBox(c, "message", o); }; acts.appendChild(b4); }
      var b5 = el("button", "", "Заметка"); b5.onclick = function () { toggleBox(c, "note", o); }; acts.appendChild(b5);
      if (["pending", "paid", "scheduled"].indexOf(o.status) >= 0) { var b6 = el("button", "", "Отменить"); b6.onclick = function () { toggleBox(c, "cancel", o); }; acts.appendChild(b6); }
      c.appendChild(acts); box.appendChild(c);
    });
  }
  var HINT = { shipped: "Трек-номер или ссылка для отслеживания", delivered: "Что написать клиенту (по желанию)", move: "Сообщение клиенту к переносу (по желанию)", done: "Что написать клиенту (по желанию)", message: "Сообщение клиенту", note: "Заметка для себя", cancel: "Что написать клиенту об отмене (по желанию)" };
  function toggleBox(card, kind, o) {
    var old = card.querySelector(".reply"); if (old) { old.remove(); if (old.dataset.k === kind) return; }
    var r = el("div", "reply"); r.dataset.k = kind;
    var ta = el("textarea"); ta.placeholder = HINT[kind] || ""; if (kind === "note") ta.value = o.note || ""; if (kind === "shipped") { ta.value = o.track || ""; ta.rows = 2; }
    if (kind === "ready") r.appendChild(el("p", "muted", o.test && !o.paid_via ? "Тестовый заказ: отметится «ждёт адреса», сообщение никому не уйдёт."
      : "Клиенту в чат уйдёт уведомление: «Документы для ввода в эксплуатацию " + (o.obj_ref || (o.address ? "по адресу " + o.address + " (заказ " + o.id + ")" : "по заказу " + o.id)) + " готовы. Оформите доставку в приложении» — с кнопкой «Открыть приложение». В приложении у заказа появится «Оформить доставку»: Ozon или Яндекс, адрес и телефон."));
    else r.appendChild(ta);
    var row = el("div", "row"), sd, ss;
    if (kind === "move") {
      sd = el("select"); (D.days || []).forEach(function (d) { var op = el("option", "", K.ruDate(d)); op.value = d; if (d === o.visit_date) op.selected = true; sd.appendChild(op); }); row.appendChild(sd);
      ss = el("select"); (D.slots || []).forEach(function (s) { var op = el("option", "", s); op.value = s; if (s === o.visit_slot) op.selected = true; ss.appendChild(op); }); row.appendChild(ss);
    }
    var go = el("button", "pri", { ready: "Отправить клиенту", shipped: "Передан в доставку", delivered: "Вручено — выполнен", move: "Перенести", done: "Отметить выполненным", message: "Отправить", note: "Сохранить", cancel: "Отменить заказ" }[kind]);
    go.onclick = function () { act({ order_id: o.id, action: kind, text: ta.value.trim(), date: sd ? sd.value : "", slot: ss ? ss.value : "" }, go); };
    row.appendChild(go); r.appendChild(row); card.appendChild(r); if (kind !== "ready") ta.focus();
  }
  function renderWeek() {
    var box = $("t-week"); box.innerHTML = "";
    (D.week || []).forEach(function (d) {
      var row = el("div", "day"); row.appendChild(el("b", "", d.ru + (d.visits.length ? "" : " — свободно")));
      d.visits.forEach(function (v) { row.appendChild(el("div", "v", v.visit_slot + " · " + v.id + " · " + (v.address || "") + " · " + v.status_ru + (v.phone ? " · " + v.phone : ""))); });
      box.appendChild(row);
    });
  }
})();
