/* ==========================================================================
   Stremt — настройки: внешний вид, профиль, приватность, данные
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { section: "appearance" };

  var SECTIONS = [
    { id: "appearance", icon: "sun", label: "Внешний вид" },
    { id: "account", icon: "user", label: "Аккаунт" },
    { id: "notifications", icon: "bell", label: "Уведомления" },
    { id: "privacy", icon: "lock", label: "Приватность" },
    { id: "data", icon: "layers", label: "Данные" },
    { id: "about", icon: "info", label: "О проекте" }
  ];

  var ACCENTS = [
    { id: "teal", color: "linear-gradient(135deg,#2e8177,#296b63)", label: "Изумруд" },
    { id: "indigo", color: "linear-gradient(135deg,#6366f1,#4338ca)", label: "Индиго" },
    { id: "violet", color: "linear-gradient(135deg,#8b5cf6,#6d28d9)", label: "Фиолет" },
    { id: "cyan", color: "linear-gradient(135deg,#06b6d4,#0e7490)", label: "Циан" },
    { id: "rose", color: "linear-gradient(135deg,#f43f5e,#be123c)", label: "Роза" },
    { id: "amber", color: "linear-gradient(135deg,#f59e0b,#b45309)", label: "Янтарь" }
  ];

  GH.pages.settings = {
    init: function () {
      state.section = U.qs("s", "appearance");
      this.renderNav();
      this.renderSection();
    },

    renderNav: function () {
      var host = document.getElementById("settings-nav");
      host.innerHTML = SECTIONS.map(function (s) {
        return '<button class="' + (s.id === state.section ? "is-active" : "") + '" data-s="' + s.id + '">' +
          GH.icon(s.icon, 17) + s.label + "</button>";
      }).join("");
      if (host.dataset.bound) return;
      host.dataset.bound = "1";
      host.addEventListener("click", function (e) {
        var b = e.target.closest("[data-s]");
        if (!b) return;
        state.section = b.dataset.s;
        U.setQs({ s: state.section }, true);
        U.$$("button", host).forEach(function (x) { x.classList.toggle("is-active", x === b); });
        GH.pages.settings.renderSection();
      });
    },

    renderSection: function () {
      var old = document.getElementById("settings-panel");
      var host = old.cloneNode(false);
      host.className = "settings-panel";
      old.parentNode.replaceChild(host, old);
      this["section" + state.section.charAt(0).toUpperCase() + state.section.slice(1)](host);
    },

    /* ------------------------------------------------------- Внешний вид */
    sectionAppearance: function (host) {
      var p = GH.store.prefs();
      host.innerHTML =
        card("Тема оформления",
          '<div class="grid grid--2" style="gap:12px">' +
          themeTile("light", "Светлая", p.theme === "light") +
          themeTile("dark", "Тёмная", p.theme === "dark") +
          "</div>") +
        card("Акцентный цвет",
          '<div class="row wrap g10" id="accents">' +
          ACCENTS.map(function (a) {
            return '<button class="swatch' + (p.accent === a.id ? " is-active" : "") +
              '" data-accent="' + a.id + '" style="background:' + a.color + '" title="' + a.label + '"></button>';
          }).join("") + "</div>") +
        card("Плотность и текст",
          '<div class="switch-row"><div class="switch-row__text"><strong>Компактный режим</strong>' +
          "<span>Меньше отступов, больше контента на экране</span></div>" +
          '<button class="switch' + (p.density === "compact" ? " is-on" : "") + '" data-pref="density"></button></div>' +
          '<div class="switch-row"><div class="switch-row__text"><strong>Размер шрифта</strong>' +
          "<span>Подберите комфортный масштаб</span></div>" +
          '<div class="btn-group" id="fontsize">' +
          ["s", "m", "l"].map(function (f) {
            return '<button data-font="' + f + '"' + (p.fontsize === f ? ' class="is-active"' : "") + ">" +
              (f === "s" ? "S" : f === "m" ? "M" : "L") + "</button>";
          }).join("") + "</div></div>" +
          '<div class="switch-row"><div class="switch-row__text"><strong>Анимации</strong>' +
          "<span>Плавные переходы и появления</span></div>" +
          '<button class="switch' + (p.motion === "on" ? " is-on" : "") + '" data-pref="motion"></button></div>') +
        card("Хранилище",
          '<p class="dim t-sm mb12">Профиль, посты и загруженные картинки лежат в localStorage ' +
          "этого браузера.</p>" +
          '<div class="row between t-sm semi"><span>Занято сейчас</span>' +
          '<span class="accent" id="storage-used">' + GH.media.humanSize(GH.media.storageUsed()) + "</span></div>" +
          '<p class="field__hint mt8">Лимит браузера — около 5 МБ. Если места мало, ' +
          "удалите старые посты с фотографиями или выгрузите резервную копию.</p>");

      host.addEventListener("click", function (e) {
        var theme = e.target.closest("[data-theme-set]");
        if (theme) {
          GH.store.setPref("theme", theme.dataset.themeSet);
          GH.layout.applyPrefs();
          GH.layout.syncThemeButton();
          GH.pages.settings.renderSection();
          return;
        }
        var acc = e.target.closest("[data-accent]");
        if (acc) {
          GH.store.setPref("accent", acc.dataset.accent);
          GH.layout.applyPrefs();
          U.$$("#accents .swatch", host).forEach(function (x) { x.classList.toggle("is-active", x === acc); });
          return;
        }
        var font = e.target.closest("[data-font]");
        if (font) {
          GH.store.setPref("fontsize", font.dataset.font);
          GH.layout.applyPrefs();
          U.$$("#fontsize button", host).forEach(function (x) { x.classList.toggle("is-active", x === font); });
          return;
        }
        var sw = e.target.closest("[data-pref]");
        if (sw) {
          var key = sw.dataset.pref;
          var on = !sw.classList.contains("is-on");
          sw.classList.toggle("is-on", on);
          if (key === "density") GH.store.setPref("density", on ? "compact" : "cozy");
          else if (key === "motion") GH.store.setPref("motion", on ? "on" : "off");
          else GH.store.setPref(key, on);
          GH.layout.applyPrefs();
        }
      });

      function themeTile(id, label, active) {
        return (
          '<button class="tile-radio' + (active ? " is-active" : "") + '" data-theme-set="' + id + '" style="flex-direction:column;align-items:stretch;gap:10px">' +
          '<div class="theme-preview" style="' +
          (id === "dark" ? "background:#0b1210" : "background:#f9fafb") + '">' +
          '<div class="theme-preview__side" style="background:' + (id === "dark" ? "#111a17" : "#fff") + '"></div>' +
          '<div class="theme-preview__main" style="background:' + (id === "dark" ? "#0b1210" : "#f9fafb") + '">' +
          '<div class="theme-preview__bar"></div>' +
          '<div class="theme-preview__line" style="background:' + (id === "dark" ? "#1b2723" : "#e5e7eb") + '"></div>' +
          '<div class="theme-preview__line" style="width:60%;background:' + (id === "dark" ? "#1b2723" : "#e5e7eb") + '"></div>' +
          "</div></div>" +
          '<span class="semi">' + label + "</span></button>"
        );
      }
    },

    /* ----------------------------------------------------------- Аккаунт */
    sectionAccount: function (host) {
      var me = GH.store.me();
      host.innerHTML =
        card("Профиль",
          '<div class="row g16 wrap">' + U.avatar(me, "xl") +
          '<div class="grow"><div class="bold t-lg">' + U.esc(me.name) + "</div>" +
          '<div class="muted">@' + U.esc(me.username) + " · " + U.esc(me.email) + "</div>" +
          '<div class="row g8 mt12"><button class="btn btn--soft btn--sm" id="edit-p">' +
          GH.icon("edit", 15) + "Редактировать профиль</button>" +
          '<a class="btn btn--ghost btn--sm" href="' + GH.pageUrl("profile.html") + "?u=" + me.username + '">' +
          GH.icon("eye", 15) + "Открыть профиль</a></div></div></div>") +
        card("Смена пароля",
          '<div class="col g12" style="max-width:420px">' +
          '<input class="input" type="password" id="pw-old" placeholder="Текущий пароль">' +
          '<input class="input" type="password" id="pw-new" placeholder="Новый пароль">' +
          '<input class="input" type="password" id="pw-rep" placeholder="Повторите новый пароль">' +
          '<button class="btn btn--primary" id="pw-save">Сохранить пароль</button></div>') +
        card("Сессия",
          '<div class="row between wrap g12"><div class="switch-row__text">' +
          "<strong>Выйти из аккаунта</strong><span>Данные останутся в этом браузере</span></div>" +
          '<button class="btn btn--ghost" id="logout">' + GH.icon("logout", 16) + "Выйти</button></div>") +
        card("Опасная зона",
          '<div class="row between wrap g12"><div class="switch-row__text">' +
          "<strong>Удалить аккаунт</strong><span>Профиль, посты и переписки будут стёрты безвозвратно</span></div>" +
          '<button class="btn btn--danger" id="del-acc">' + GH.icon("trash", 16) + "Удалить аккаунт</button></div>");

      host.addEventListener("click", function (e) {
        if (e.target.closest("#edit-p")) {
          location.href = GH.pageUrl("profile.html") + "?u=" + me.username;
          return;
        }
        if (e.target.closest("#pw-save")) {
          var oldPw = host.querySelector("#pw-old").value;
          var newPw = host.querySelector("#pw-new").value;
          var rep = host.querySelector("#pw-rep").value;
          if (newPw !== rep) {
            GH.ui.toast("Пароли не совпадают", "error");
            return;
          }
          try {
            GH.auth.changePassword(oldPw, newPw);
            GH.ui.toast("Пароль обновлён", "ok");
            host.querySelector("#pw-old").value = "";
            host.querySelector("#pw-new").value = "";
            host.querySelector("#pw-rep").value = "";
          } catch (err) {
            GH.ui.toast(err.message, "error");
          }
          return;
        }
        if (e.target.closest("#logout")) {
          GH.auth.logout();
          location.href = GH.pageUrl("auth.html");
          return;
        }
        if (e.target.closest("#del-acc")) {
          GH.ui.confirm({
            title: "Удалить аккаунт?",
            text: "Профиль, публикации, отзывы и переписки будут удалены без возможности восстановления.",
            okLabel: "Удалить навсегда", danger: true
          }).then(function (ok) {
            if (!ok) return;
            GH.auth.deleteAccount();
            location.href = GH.pageUrl("auth.html");
          });
        }
      });
    },

    /* ------------------------------------------------------- Уведомления */
    sectionNotifications: function (host) {
      var p = GH.store.prefs();
      host.innerHTML = card("Что присылать",
        row("notifyLikes", "Лайки", "Когда кто-то оценил вашу публикацию", p.notifyLikes) +
        row("notifyComments", "Комментарии", "Ответы на ваши посты", p.notifyComments) +
        row("notifyFollows", "Подписки", "Новые подписчики", p.notifyFollows) +
        row("notifyTournaments", "Турниры", "Напоминания о начале турниров", p.notifyTournaments));

      host.addEventListener("click", function (e) {
        var sw = e.target.closest("[data-pref]");
        if (!sw) return;
        var on = !sw.classList.contains("is-on");
        sw.classList.toggle("is-on", on);
        GH.store.setPref(sw.dataset.pref, on);
        GH.ui.toast("Настройка сохранена", "ok", 1400);
      });

      function row(key, title, sub, on) {
        return (
          '<div class="switch-row"><div class="switch-row__text"><strong>' + title + "</strong><span>" + sub +
          '</span></div><button class="switch' + (on ? " is-on" : "") + '" data-pref="' + key + '"></button></div>'
        );
      }
    },

    /* -------------------------------------------------------- Приватность */
    sectionPrivacy: function (host) {
      var p = GH.store.prefs();
      host.innerHTML =
        card("Видимость",
          '<div class="switch-row"><div class="switch-row__text"><strong>Скрывать статус «в сети»</strong>' +
          "<span>Другие игроки не увидят, когда вы онлайн</span></div>" +
          '<button class="switch' + (p.privatePresence ? " is-on" : "") + '" data-pref="privatePresence"></button></div>' +
          '<div class="switch-row"><div class="switch-row__text"><strong>Скрыть библиотеку</strong>' +
          "<span>Список игр будет виден только вам</span></div>" +
          '<button class="switch' + (p.privateLibrary ? " is-on" : "") + '" data-pref="privateLibrary"></button></div>') +
        card("Заблокированные",
          '<p class="muted t-sm">Список пуст. Заблокировать игрока можно из меню его профиля.</p>');

      host.addEventListener("click", function (e) {
        var sw = e.target.closest("[data-pref]");
        if (!sw) return;
        var on = !sw.classList.contains("is-on");
        sw.classList.toggle("is-on", on);
        GH.store.setPref(sw.dataset.pref, on);
        var me = GH.store.me();
        if (sw.dataset.pref === "privatePresence") {
          me.presence = on ? "offline" : "online";
          GH.store.commit("user:update", me);
        }
      });
    },

    /* -------------------------------------------------------------- Данные */
    sectionData: function (host) {
      var db = GH.store.db;
      host.innerHTML =
        card("Что накопилось",
          '<p class="dim t-sm mb16">Stremt работает без сервера: всё лежит в localStorage этого браузера ' +
          "(занято " + GH.media.humanSize(GH.media.storageUsed()) + ").</p>" +
          '<div class="stat-grid">' +
          tile(db.users.length, "профилей") + tile(db.posts.length, "постов") +
          tile(db.games.length, "игр") + tile(db.clans.length, "кланов") +
          tile(db.chats.length, "чатов") + tile(db.tournaments.length, "турниров") +
          "</div>") +
        card("Экспорт и импорт",
          '<div class="row g10 wrap">' +
          '<button class="btn btn--soft" id="export">' + GH.icon("download", 16) + "Скачать данные (JSON)</button>" +
          '<button class="btn btn--ghost" id="import">' + GH.icon("upload", 16) + "Загрузить из файла</button>" +
          '<input type="file" id="import-file" accept="application/json" class="hidden"></div>' +
          '<p class="muted t-xs mt12">Импорт полностью заменит текущие данные.</p>') +
        card("Сброс",
          '<div class="row between wrap g12"><div class="switch-row__text">' +
          "<strong>Сбросить к демо-данным</strong><span>Вернуть исходные игры, посты и профили</span></div>" +
          '<button class="btn btn--danger" id="reset">' + GH.icon("refresh", 16) + "Сбросить</button></div>");

      host.addEventListener("click", function (e) {
        if (e.target.closest("#export")) {
          U.download("stremt-backup-" + new Date().toISOString().slice(0, 10) + ".json", GH.store.exportJSON());
          GH.ui.toast("Файл сформирован", "ok");
          return;
        }
        if (e.target.closest("#import")) {
          host.querySelector("#import-file").click();
          return;
        }
        if (e.target.closest("#reset")) {
          GH.ui.confirm({
            title: "Сбросить данные?",
            text: "Текущие публикации, профили и настройки будут заменены демонстрационными.",
            okLabel: "Сбросить", danger: true
          }).then(function (ok) {
            if (!ok) return;
            GH.store.resetAll();
            location.href = GH.pageUrl("auth.html");
          });
        }
      });

      host.querySelector("#import-file").addEventListener("change", function () {
        var file = this.files[0];
        if (!file) return;
        U.readFile(file).then(function (text) {
          try {
            GH.store.importJSON(text);
            GH.ui.toast("Данные загружены", "ok");
            setTimeout(function () { location.reload(); }, 700);
          } catch (err) {
            GH.ui.toast("Не удалось прочитать файл: " + err.message, "error", 5000);
          }
        });
      });

      function tile(v, l) {
        return '<div class="stat-tile"><div class="stat-block__value">' + U.formatNum(v) +
          '</div><div class="stat-block__label">' + l + "</div></div>";
      }
    },

    /* ----------------------------------------------------------- О проекте */
    sectionAbout: function (host) {
      host.innerHTML =
        card("Stremt",
          '<p class="dim">Демонстрационная социальная сеть для игроков: лента, кланы, турниры, ' +
          "библиотека игр, мессенджер, достижения и рейтинг.</p>" +
          '<div class="row wrap g8 mt16">' +
          '<span class="chip">HTML</span><span class="chip">CSS</span><span class="chip">JavaScript</span>' +
          '<span class="chip">localStorage</span><span class="chip">Без сборщиков</span></div>') +
        card("Горячие клавиши",
          '<div class="col g8 t-sm">' +
          kbd("Поиск", "/") + kbd("Новый пост", "n") + kbd("Смена темы", "t") +
          kbd("Лента", "g затем f") + kbd("Игры", "g затем g") + kbd("Сообщения", "g затем m") +
          kbd("Профиль", "g затем p") + kbd("Справка", "?") + "</div>") +
        card("Откуда берутся игры",
          '<p class="dim t-sm">Каталог наполняется вручную. Поиск идёт по двум открытым базам ' +
          "без ключей и регистрации:</p>" +
          '<ul class="col g8 mt12 t-sm dim" style="padding-left:18px;list-style:disc">' +
          "<li><b>FreeToGame</b> — free-to-play игры: обложка, жанр, платформа, описание и скриншоты.</li>" +
          "<li><b>CheapShark</b> — платные игры по названию вместе с обложкой магазина.</li>" +
          "</ul>" +
          '<p class="field__hint mt12">Если интернета нет, карточку игры можно завести вручную ' +
          "и загрузить свою обложку.</p>");

      function kbd(label, key) {
        return '<div class="row between"><span>' + label + "</span><kbd>" + key + "</kbd></div>";
      }
    }
  };

  function card(title, inner) {
    return (
      '<div class="card"><div class="card__head"><h4>' + title + "</h4></div>" +
      '<div class="card__body">' + inner + "</div></div>"
    );
  }
})();
