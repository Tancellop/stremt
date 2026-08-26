/* ==========================================================================
   Stremt — «Исследовать»: витрина медиа, клипов, людей и кланов
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { tab: "top" };

  GH.pages.explore = {
    init: function () {
      state.tab = U.qs("tab", "top");
      this.renderTabs();
      this.renderTab();
      GH.rail.mount(["trending", "suggestions", "tags", "tournaments"]);
    },

    renderTabs: function () {
      var tabs = [
        { id: "top", label: "Популярное" },
        { id: "clips", label: "Клипы" },
        { id: "media", label: "Скриншоты" },
        { id: "people", label: "Игроки" },
        { id: "clans", label: "Кланы" },
        { id: "games", label: "Игры" }
      ];
      var host = document.getElementById("explore-tabs");
      host.innerHTML = tabs.map(function (t) {
        return '<button class="tab' + (t.id === state.tab ? " is-active" : "") + '" data-tab="' + t.id + '">' +
          t.label + "</button>";
      }).join("");
      if (host.dataset.bound) return;
      host.dataset.bound = "1";
      host.addEventListener("click", function (e) {
        var b = e.target.closest("[data-tab]");
        if (!b) return;
        state.tab = b.dataset.tab;
        U.setQs({ tab: state.tab }, true);
        U.$$(".tab", host).forEach(function (t) { t.classList.toggle("is-active", t === b); });
        GH.pages.explore.renderTab();
      });
    },

    renderTab: function () {
      var old = document.getElementById("explore-body");
      var host = old.cloneNode(false);
      old.parentNode.replaceChild(host, old);

      if (state.tab === "top") {
        var posts = GH.store.feed("hot").slice(0, 20);
        host.className = "feed-col";
        if (!posts.length) {
          host.innerHTML = GH.ui.empty({
            icon: "flame",
            title: "Публикаций пока нет",
            text: "Как только кто-то напишет пост, он появится здесь."
          });
          return;
        }
        host.innerHTML = posts.map(function (p) { return GH.render.post(p); }).join("");
        GH.render.bindPosts(host);
        return;
      }

      if (state.tab === "clips" || state.tab === "media") {
        var kind = state.tab;
        var list = GH.store.db.posts.filter(function (p) {
          if (!p.media) return false;
          return kind === "clips" ? p.type === "clip" : p.type !== "clip";
        });
        if (!list.length) {
          host.innerHTML = GH.ui.empty({
            icon: "image", title: "Пока пусто",
            text: kind === "clips" ? "Клипы появятся здесь." : "Скриншоты появятся здесь."
          });
          return;
        }
        host.className = "explore-masonry";
        host.innerHTML = list.map(function (p, i) {
          var author = GH.store.user(p.authorId);
          if (!author) return "";
          var tall = i % 5 === 0;
          var inner = p.media.kind === "image"
            ? '<img src="' + GH.asset(p.media.src) + '" alt="" loading="lazy">'
            : '<div class="center" style="height:100%;font-size:44px">' + (p.media.emoji || "🎮") + "</div>";
          return (
            '<div class="explore-tile' + (tall ? " explore-tile--tall" : "") + '" data-post-open="' + p.id +
            '" style="--art-grad:' + U.gradient(p.media.label || p.id) + '">' + inner +
            '<div class="explore-tile__overlay">' +
            '<div class="row g6">' + U.avatar(author, "xs") + '<span class="truncate">' + U.esc(author.name) + "</span></div>" +
            '<div class="row g10 mt4 t-xs">' +
            "<span>" + GH.icon("heart", 12) + " " + p.likes.length + "</span>" +
            "<span>" + GH.icon("message", 12) + " " + p.comments.length + "</span></div></div></div>"
          );
        }).join("");

        host.addEventListener("click", function (e) {
          var tile = e.target.closest("[data-post-open]");
          if (!tile) return;
          var post = GH.store.post(tile.dataset.postOpen);
          var box = U.el("div", { html: GH.render.post(post) });
          GH.render.bindPosts(box);
          GH.ui.modal({ title: "Публикация", wide: true, body: box });
        });
        return;
      }

      if (state.tab === "people") {
        var users = GH.store.db.users.slice().sort(function (a, b) {
          return b.followers.length - a.followers.length;
        });
        if (!users.length) {
          host.className = "";
          host.innerHTML = GH.ui.empty({
            icon: "users", title: "Игроков ещё нет",
            text: "Профили появятся, когда кто-то зарегистрируется в этом браузере."
          });
          return;
        }
        host.className = "grid grid--3";
        var me = GH.store.me();
        host.innerHTML = users.map(function (u) {
          var prog = GH.store.levelProgress(u);
          var following = me && me.following.indexOf(u.id) >= 0;
          var followBtn = me && me.id === u.id
            ? '<a class="btn btn--ghost btn--sm btn--block" href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">Это вы</a>'
            : '<button class="btn btn--' + (following ? "ghost" : "soft") + ' btn--sm btn--block" data-follow="' +
              u.id + '">' + (following ? "Вы подписаны" : "Подписаться") + "</button>";
          return (
            '<div class="card card--pad" style="text-align:center">' +
            '<a href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '" class="center col g8">' +
            U.avatarLive(u, "xl") +
            '<span class="semi">' + U.esc(u.name) + "</span></a>" +
            '<div class="muted t-xs">@' + U.esc(u.username) + "</div>" +
            '<p class="t-sm dim clamp-2 mt8">' + U.esc(u.bio || "Профиль без описания") + "</p>" +
            '<div class="row center g12 mt12 t-xs muted">' +
            "<span><b>" + U.formatNum(u.followers.length) + "</b> подписчиков</span>" +
            "<span><b>" + prog.level + "</b> уровень</span></div>" +
            '<div class="mt12">' + followBtn + "</div>" +
            "</div>"
          );
        }).join("");
        GH.render.bindFollow(host);
        return;
      }

      if (state.tab === "clans") {
        var clans = GH.store.db.clans;
        if (!clans.length) {
          host.className = "";
          host.innerHTML = GH.ui.empty({
            icon: "users", title: "Кланов ещё нет",
            text: "Создайте первый отряд на странице «Кланы»."
          });
          return;
        }
        host.className = "grid grid--3";
        host.innerHTML = clans.map(function (c) { return GH.render.clanCard(c); }).join("");
        return;
      }

      var games = GH.store.db.games.slice().sort(function (a, b) { return b.rating - a.rating; });
      if (!games.length) {
        host.className = "";
        host.innerHTML = GH.ui.empty({
          icon: "gamepad", title: "Каталог пуст",
          text: "Добавьте игру из открытых каталогов на странице «Игры»."
        });
        return;
      }
      host.className = "grid grid--auto";
      host.innerHTML = games.map(function (g) { return GH.render.gameCard(g); }).join("");
    }
  };
})();
