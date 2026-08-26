/* ==========================================================================
   Stremt — общий каркас: шапка, боковое меню, мобильная навигация,
   поиск, уведомления, тема оформления.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var NAV = [
    { page: "feed", href: "feed.html", icon: "home", label: "Лента" },
    { page: "explore", href: "explore.html", icon: "compass", label: "Исследовать" },
    { page: "games", href: "games.html", icon: "gamepad", label: "Игры" },
    { page: "messages", href: "messages.html", icon: "message", label: "Сообщения", badge: "messages" },
    { page: "clans", href: "clans.html", icon: "users", label: "Кланы" },
    { page: "tournaments", href: "tournaments.html", icon: "trophy", label: "Турниры" },
    { page: "leaderboard", href: "leaderboard.html", icon: "chart", label: "Рейтинг" },
    { page: "bookmarks", href: "bookmarks.html", icon: "bookmark", label: "Закладки" },
    { page: "settings", href: "settings.html", icon: "cog", label: "Настройки" }
  ];

  var MOBILE = [
    { page: "feed", href: "feed.html", icon: "home", label: "Лента" },
    { page: "games", href: "games.html", icon: "gamepad", label: "Игры" },
    { page: "__new", icon: "plus", label: "" },
    { page: "messages", href: "messages.html", icon: "message", label: "Чаты", badge: "messages" },
    { page: "profile", href: "profile.html", icon: "user", label: "Профиль" }
  ];

  var layout = (GH.layout = {
    page: "",

    /* --------------------------------------------------- Тема / префы -- */
    applyPrefs: function () {
      var p = GH.store.prefs();
      var root = document.documentElement;
      root.setAttribute("data-theme", p.theme);
      root.setAttribute("data-accent", p.accent);
      root.setAttribute("data-density", p.density);
      root.setAttribute("data-fontsize", p.fontsize);
      root.setAttribute("data-motion", p.motion);
    },

    toggleTheme: function () {
      var p = GH.store.prefs();
      GH.store.setPref("theme", p.theme === "dark" ? "light" : "dark");
      this.applyPrefs();
      this.syncThemeButton();
    },

    syncThemeButton: function () {
      var btn = document.getElementById("theme-toggle");
      if (!btn) return;
      var dark = GH.store.prefs().theme === "dark";
      btn.innerHTML = GH.icon(dark ? "sun" : "moon", 19);
      btn.setAttribute("data-tip", dark ? "Светлая тема" : "Тёмная тема");
    },

    /* ------------------------------------------------------------ Шапка -- */
    renderTopnav: function () {
      var host = document.getElementById("topnav");
      if (!host) return;
      var me = GH.store.me();

      host.className = "topnav";
      host.innerHTML =
        '<button class="icon-btn icon-btn--ghost topnav__menu-btn" id="drawer-open" style="display:none" aria-label="Меню">' +
        GH.icon("menu", 20) + "</button>" +
        '<a class="topnav__brand" href="' + GH.pageUrl("feed.html") + '">' +
        '<span class="logo-badge">' + GH.icon("logo", 22) + "</span>" +
        '<span class="logo-word">Stremt</span></a>' +
        '<div class="topnav__search relative">' +
        '<div class="search-box">' + GH.icon("search", 18, "muted") +
        '<input id="global-search" type="search" placeholder="Игроки, игры, кланы, посты…" autocomplete="off" aria-label="Поиск">' +
        "<kbd>/</kbd></div></div>" +
        '<div class="topnav__actions">' +
        '<button class="icon-btn tip" id="theme-toggle" data-tip="Тема"></button>' +
        '<div class="relative"><button class="icon-btn tip" id="notif-btn" data-tip="Уведомления">' +
        GH.icon("bell", 19) + "</button></div>" +
        '<a class="icon-btn tip" href="' + GH.pageUrl("messages.html") + '" data-tip="Сообщения" id="msg-btn">' +
        GH.icon("message", 19) + "</a>" +
        '<div class="relative">' +
        (me
          ? '<button class="profile-chip" id="profile-btn">' + U.avatar(me, "sm") +
            '<span class="semi t-sm">' + U.esc(me.name.split(" ")[0]) + "</span>" +
            GH.icon("chevronDown", 15) + "</button>"
          : '<a class="btn btn--primary btn--sm" href="' + GH.pageUrl("auth.html") + '">Войти</a>') +
        "</div></div>";

      this.syncThemeButton();
      this.bindTopnav();
      this.syncBadges();
    },

    bindTopnav: function () {
      var self = this;

      var themeBtn = document.getElementById("theme-toggle");
      if (themeBtn) themeBtn.addEventListener("click", function () { self.toggleTheme(); });

      var drawerBtn = document.getElementById("drawer-open");
      if (drawerBtn) drawerBtn.addEventListener("click", function () { self.openDrawer(); });

      var notifBtn = document.getElementById("notif-btn");
      if (notifBtn) {
        notifBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          self.toggleNotifPanel(notifBtn);
        });
      }

      var profileBtn = document.getElementById("profile-btn");
      if (profileBtn) {
        profileBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          self.profileMenu(profileBtn);
        });
      }

      this.bindSearch();
    },

    /* ------------------------------------------------------------ Поиск -- */
    bindSearch: function () {
      var input = document.getElementById("global-search");
      if (!input) return;
      var wrap = input.closest(".topnav__search");
      var drop = null;

      function close() {
        if (drop) { drop.remove(); drop = null; }
      }

      function open(q) {
        close();
        var res = GH.store.search(q);
        var total = res.users.length + res.games.length + res.clans.length + res.posts.length;
        drop = U.el("div.search-drop");
        if (!total) {
          drop.innerHTML = '<div class="empty" style="padding:26px"><p class="t-sm">Ничего не найдено по «' + U.esc(q) + '»</p></div>';
        } else {
          var html = "";
          if (res.users.length) {
            html += '<div class="search-drop__group">Игроки</div>';
            res.users.slice(0, 4).forEach(function (u) {
              html +=
                '<a class="search-item" href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' +
                U.avatar(u, "sm") + '<span class="grow"><span class="semi t-sm">' + U.esc(u.name) +
                '</span><br><span class="muted t-xs">@' + U.esc(u.username) + "</span></span></a>";
            });
          }
          if (res.games.length) {
            html += '<div class="search-drop__group">Игры</div>';
            res.games.slice(0, 4).forEach(function (g) {
              html +=
                '<a class="search-item" href="' + GH.pageUrl("game.html") + "?id=" + g.id + '">' +
                '<span class="tag-game__cover" style="width:34px;height:34px;font-size:17px;background:' +
                U.gradient(g.title) + '">' + g.emoji + "</span>" +
                '<span class="grow"><span class="semi t-sm">' + U.esc(g.title) + "</span><br>" +
                '<span class="muted t-xs">' + U.esc(g.genre.join(" · ")) + "</span></span></a>";
            });
          }
          if (res.clans.length) {
            html += '<div class="search-drop__group">Кланы</div>';
            res.clans.slice(0, 3).forEach(function (c) {
              html +=
                '<a class="search-item" href="' + GH.pageUrl("clan.html") + "?id=" + c.id + '">' +
                '<span class="badge-icon" style="width:34px;height:34px;font-size:17px">' + c.emoji + "</span>" +
                '<span class="grow semi t-sm">' + U.esc(c.name) + "</span></a>";
            });
          }
          if (res.posts.length) {
            html += '<div class="search-drop__group">Публикации</div>';
            res.posts.slice(0, 3).forEach(function (p) {
              html +=
                '<a class="search-item" href="' + GH.pageUrl("search.html") + "?q=" + encodeURIComponent(q) + '&tab=posts">' +
                GH.icon("hash", 16) + '<span class="grow t-sm truncate">' + U.esc(p.text.slice(0, 70)) + "</span></a>";
            });
          }
          html +=
            '<a class="search-item semi accent" href="' + GH.pageUrl("search.html") + "?q=" + encodeURIComponent(q) + '">' +
            GH.icon("search", 16) + "Показать все результаты (" + total + ")</a>";
          drop.innerHTML = html;
        }
        wrap.appendChild(drop);
      }

      input.addEventListener("input", U.debounce(function () {
        var q = input.value.trim();
        if (q.length < 2) { close(); return; }
        open(q);
      }, 180));

      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && input.value.trim()) {
          location.href = GH.pageUrl("search.html") + "?q=" + encodeURIComponent(input.value.trim());
        }
        if (e.key === "Escape") { close(); input.blur(); }
      });

      document.addEventListener("click", function (e) {
        if (!wrap.contains(e.target)) close();
      });
    },

    /* ------------------------------------------------------ Уведомления -- */
    toggleNotifPanel: function (anchor) {
      var existing = document.getElementById("notif-panel");
      if (existing) { existing.remove(); return; }
      var me = GH.store.me();
      if (!me) { location.href = GH.pageUrl("auth.html"); return; }

      var list = GH.store.notificationsFor(me.id).slice(0, 12);
      var panel = U.el("div.popover#notif-panel");
      var html =
        '<div class="popover__head"><span>Уведомления</span>' +
        '<button class="btn--link t-sm semi" id="mark-all">Прочитать все</button></div>';

      if (!list.length) {
        html += '<div class="empty" style="padding:26px"><p class="t-sm">Пока пусто</p></div>';
      } else {
        list.forEach(function (n) {
          var actor = GH.store.user(n.actorId);
          html +=
            '<a class="popover__item" href="' + GH.pageUrl("notifications.html") + '">' +
            (actor ? U.avatar(actor, "sm") : '<span class="notif__icon notif__icon--' + n.type + '">' + GH.icon("bell", 16) + "</span>") +
            '<span class="grow"><span class="t-sm">' +
            (actor && n.type !== "achievement" ? "<b>" + U.esc(actor.name) + "</b> " : "") +
            U.esc(n.text) + '</span><br><span class="muted t-xs">' + U.timeAgo(n.createdAt) + "</span></span>" +
            (n.read ? "" : '<span class="dot-badge dot-badge--dot" style="position:static;border:0"></span>') +
            "</a>";
        });
        html +=
          '<a class="search-item semi accent" href="' + GH.pageUrl("notifications.html") + '">' +
          "Все уведомления</a>";
      }
      panel.innerHTML = html;
      anchor.parentElement.appendChild(panel);

      var markAll = panel.querySelector("#mark-all");
      if (markAll) {
        markAll.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          GH.store.markNotificationsRead();
          panel.remove();
          GH.layout.syncBadges();
          GH.ui.toast("Все уведомления прочитаны", "ok", 1800);
        });
      }

      setTimeout(function () {
        document.addEventListener("click", function handler(e) {
          if (!panel.contains(e.target) && e.target !== anchor) {
            panel.remove();
            document.removeEventListener("click", handler);
          }
        });
      }, 0);
    },

    profileMenu: function (anchor) {
      var me = GH.store.me();
      GH.ui.menu(anchor, [
        {
          label: "Мой профиль", icon: "user", onClick: function () {
            location.href = GH.pageUrl("profile.html") + "?u=" + me.username;
          }
        },
        {
          label: "Закладки", icon: "bookmark", onClick: function () {
            location.href = GH.pageUrl("bookmarks.html");
          }
        },
        {
          label: "Достижения", icon: "award", onClick: function () {
            location.href = GH.pageUrl("profile.html") + "?u=" + me.username + "&tab=achievements";
          }
        },
        {
          label: "Настройки", icon: "cog", onClick: function () {
            location.href = GH.pageUrl("settings.html");
          }
        },
        "-",
        {
          label: "Выйти", icon: "logout", danger: true, onClick: function () {
            GH.ui.confirm({ title: "Выйти из аккаунта?", text: "Данные останутся в этом браузере.", okLabel: "Выйти" })
              .then(function (ok) {
                if (!ok) return;
                GH.auth.logout();
                location.href = GH.pageUrl("auth.html");
              });
          }
        }
      ]);
    },

    /* -------------------------------------------------------- Сайдбар --- */
    navItemsHTML: function () {
      var me = GH.store.me();
      var page = this.page;
      var unreadMsg = GH.store.unreadMessages();
      var html = "";
      NAV.forEach(function (n, i) {
        if (i === 4) html += '<div class="nav-group-title">Сообщество</div>';
        var href = n.page === "profile" && me
          ? GH.pageUrl("profile.html") + "?u=" + me.username
          : GH.pageUrl(n.href);
        var badge = n.badge === "messages" && unreadMsg
          ? '<span class="nav-item__badge">' + unreadMsg + "</span>"
          : "";
        html +=
          '<a class="nav-item' + (page === n.page ? " is-active" : "") + '" href="' + href + '">' +
          GH.icon(n.icon, 20) + "<span>" + n.label + "</span>" + badge + "</a>";
      });
      return html;
    },

    renderSidebar: function () {
      var host = document.getElementById("sidebar");
      if (!host) return;
      var me = GH.store.me();
      host.className = "sidebar";
      var cta = me
        ? '<div class="sidebar__cta"><h5>Уровень ' + GH.store.levelOf(me.xp) + "</h5>" +
          "<p>До следующего уровня " + (GH.store.levelProgress(me).needed - GH.store.levelProgress(me).current) + " XP</p>" +
          '<div class="progress" style="background:rgba(255,255,255,.25)"><div class="progress__bar" style="--w:' +
          GH.store.levelProgress(me).percent + "%;background:#fff\"></div></div></div>"
        : '<div class="sidebar__cta"><h5>Присоединяйтесь</h5><p>Создайте профиль игрока за минуту</p>' +
          '<a class="btn btn--ghost btn--sm btn--block" href="' + GH.pageUrl("auth.html") + '">Создать аккаунт</a></div>';

      host.innerHTML =
        '<a class="btn btn--primary btn--block mb12" href="' + GH.pageUrl("feed.html") + '?compose=1">' +
        GH.icon("plus", 18) + "Создать пост</a>" +
        this.navItemsHTML() + cta;
    },

    openDrawer: function () {
      var back = U.el("div.drawer-backdrop");
      var drawer = U.el("aside.drawer");
      var me = GH.store.me();
      drawer.innerHTML =
        '<div class="row between mb16"><a class="topnav__brand" href="' + GH.pageUrl("feed.html") + '">' +
        '<span class="logo-badge">' + GH.icon("logo", 20) + '</span><span class="logo-word">Stremt</span></a>' +
        '<button class="icon-btn icon-btn--ghost icon-btn--sm" data-close>' + GH.icon("x", 18) + "</button></div>" +
        (me
          ? '<a class="row g10 mb16" href="' + GH.pageUrl("profile.html") + "?u=" + me.username + '">' +
            U.avatarLive(me, "md") + '<span><b>' + U.esc(me.name) + '</b><br><span class="muted t-xs">@' +
            U.esc(me.username) + "</span></span></a>"
          : "") +
        this.navItemsHTML();
      back.appendChild(drawer);
      U.lockScroll();
      document.body.appendChild(back);
      var killed = false;
      function kill() {
        if (killed) return;
        killed = true;
        back.remove();
        U.unlockScroll();
        document.removeEventListener("keydown", onEsc);
      }
      function onEsc(e) { if (e.key === "Escape") kill(); }
      document.addEventListener("keydown", onEsc);
      back.addEventListener("click", function (e) {
        if (e.target === back || e.target.closest("[data-close]")) kill();
      });
      /* Переход по пункту меню тоже закрывает панель — иначе после возврата
         «назад» страница осталась бы заблокированной */
      back.addEventListener("click", function (e) {
        if (e.target.closest("a[href]")) kill();
      });
    },

    /* ------------------------------------------------ Мобильная навигация */
    renderMobileNav: function () {
      var host = document.getElementById("mobilenav");
      if (!host) return;
      var me = GH.store.me();
      var page = this.page;
      var unread = GH.store.unreadMessages();
      host.className = "mobilenav";
      host.innerHTML = MOBILE.map(function (n) {
        if (n.page === "__new") {
          return '<a class="mobilenav__fab" href="' + GH.pageUrl("feed.html") + '?compose=1" aria-label="Создать пост">' +
            GH.icon("plus", 22) + "</a>";
        }
        var href = n.page === "profile"
          ? (me ? GH.pageUrl("profile.html") + "?u=" + me.username : GH.pageUrl("auth.html"))
          : GH.pageUrl(n.href);
        var badge = n.badge === "messages" && unread ? '<span class="dot-badge">' + unread + "</span>" : "";
        return '<a class="mobilenav__item' + (page === n.page ? " is-active" : "") + '" href="' + href + '">' +
          GH.icon(n.icon, 21) + badge + "<span>" + n.label + "</span></a>";
      }).join("");
    },

    /* --------------------------------------------------------- Счётчики -- */
    syncBadges: function () {
      var unreadN = GH.store.unreadNotifications();
      var unreadM = GH.store.unreadMessages();
      var bell = document.getElementById("notif-btn");
      if (bell) {
        var old = bell.querySelector(".dot-badge");
        if (old) old.remove();
        if (unreadN) {
          bell.insertAdjacentHTML("beforeend", '<span class="dot-badge">' + (unreadN > 99 ? "99+" : unreadN) + "</span>");
        }
      }
      var msg = document.getElementById("msg-btn");
      if (msg) {
        var oldM = msg.querySelector(".dot-badge");
        if (oldM) oldM.remove();
        if (unreadM) {
          msg.insertAdjacentHTML("beforeend", '<span class="dot-badge">' + (unreadM > 99 ? "99+" : unreadM) + "</span>");
        }
      }
      this.renderMobileNav();
      var side = document.getElementById("sidebar");
      if (side && side.children.length) this.renderSidebar();
    },

    /* ------------------------------------------------ Горячие клавиши --- */
    bindShortcuts: function () {
      document.addEventListener("keydown", function (e) {
        var tag = (e.target.tagName || "").toLowerCase();
        var typing = tag === "input" || tag === "textarea" || e.target.isContentEditable;
        if (typing) return;

        if (e.key === "/") {
          e.preventDefault();
          var s = document.getElementById("global-search");
          if (s) s.focus();
        }
        if (e.key === "?") {
          GH.ui.modal({
            title: "Горячие клавиши",
            slim: true,
            body:
              '<div class="col g8 t-sm">' +
              '<div class="row between"><span>Поиск</span><kbd>/</kbd></div>' +
              '<div class="row between"><span>Лента</span><kbd>g</kbd> <kbd>f</kbd></div>' +
              '<div class="row between"><span>Игры</span><kbd>g</kbd> <kbd>g</kbd></div>' +
              '<div class="row between"><span>Сообщения</span><kbd>g</kbd> <kbd>m</kbd></div>' +
              '<div class="row between"><span>Профиль</span><kbd>g</kbd> <kbd>p</kbd></div>' +
              '<div class="row between"><span>Новый пост</span><kbd>n</kbd></div>' +
              '<div class="row between"><span>Тема</span><kbd>t</kbd></div>' +
              "</div>"
          });
        }
        if (e.key === "t") GH.layout.toggleTheme();
        if (e.key === "n") location.href = GH.pageUrl("feed.html") + "?compose=1";

        if (e.key === "g") {
          var handler = function (ev) {
            document.removeEventListener("keydown", handler);
            var me = GH.store.me();
            var map = {
              f: "feed.html",
              g: "games.html",
              m: "messages.html",
              e: "explore.html",
              c: "clans.html",
              t: "tournaments.html",
              l: "leaderboard.html",
              s: "settings.html",
              b: "bookmarks.html"
            };
            if (ev.key === "p" && me) {
              location.href = GH.pageUrl("profile.html") + "?u=" + me.username;
            } else if (map[ev.key]) {
              location.href = GH.pageUrl(map[ev.key]);
            }
          };
          document.addEventListener("keydown", handler);
          setTimeout(function () { document.removeEventListener("keydown", handler); }, 1200);
        }
      });
    },

    /* ------------------------------------------------------------ Старт -- */
    mount: function (page) {
      this.page = page || document.body.dataset.page || "";
      this.applyPrefs();
      this.renderTopnav();
      this.renderSidebar();
      this.renderMobileNav();
      this.bindShortcuts();

      var self = this;
      GH.on("db:change", U.debounce(function () { self.syncBadges(); }, 200));
      GH.on("prefs:change", function () { self.applyPrefs(); });
      GH.on("notify:new", function () { self.syncBadges(); });
    }
  });
})();
