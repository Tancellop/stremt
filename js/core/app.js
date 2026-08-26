/* ==========================================================================
   Stremt — точка входа. Подключается последним на каждой странице.
   Инициализирует хранилище, каркас и запускает модуль текущей страницы.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  GH.pages = GH.pages || {};

  /** Страницы, доступные без авторизации */
  var PUBLIC = ["landing", "auth"];

  function boot() {
    var page = document.body.dataset.page || "";

    GH.store.init();

    /* Тема применяется до отрисовки, чтобы не мигало */
    GH.layout.applyPrefs();

    if (PUBLIC.indexOf(page) < 0) {
      if (!GH.auth.require()) return;
      GH.layout.mount(page);
      trackLevelUps();
    }

    /* Иконки, объявленные прямо в разметке: <i data-icon="search"></i> */
    GH.utils.$$("[data-icon]").forEach(function (el) {
      el.outerHTML = GH.icon(el.dataset.icon, Number(el.dataset.iconSize) || 18);
    });

    var mod = GH.pages[page];
    if (mod && typeof mod.init === "function") {
      try {
        mod.init();
      } catch (err) {
        console.error("[stremt] ошибка страницы «" + page + "»", err);
        var host = document.getElementById("content") || document.body;
        host.insertAdjacentHTML(
          "afterbegin",
          '<div class="banner banner--warn mb16">Не удалось загрузить страницу: ' +
          GH.utils.esc(err.message) + "</div>"
        );
      }
    }

    document.body.classList.add("is-ready");
  }

  /** Всплывающие уведомления об уровнях и достижениях */
  function trackLevelUps() {
    GH.on("level:up", function (data) {
      GH.ui.toast("Новый уровень: " + data.level + " 🎉", "ok", 4200);
    });
    GH.on("achievement:unlock", function (data) {
      GH.ui.toast("Достижение: " + data.achievement.icon + " " + data.achievement.title, "ok", 4200);
    });
    GH.on("xp:gain", function (data) {
      if (data.user.id === GH.store.sessionId() && data.amount >= 25) {
        var anchor = document.querySelector(".topnav__brand");
        GH.ui.floatXP(data.amount, anchor);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
