/* ==========================================================================
   Stremt — страница клана
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { clan: null, tab: "feed" };

  GH.pages.clan = {
    init: function () {
      state.clan = GH.store.clan(U.qs("id"));
      if (!state.clan) {
        document.getElementById("content").innerHTML = GH.ui.empty({
          icon: "users", title: "Клан не найден", text: "Возможно, он был расформирован."
        });
        return;
      }
      document.title = state.clan.name + " · Stremt";
      this.renderHero();
      this.renderTabs();
      this.renderTab();
      GH.rail.mount([
        function () { return GH.pages.clan.railTop(); },
        "trending", "tournaments"
      ]);
    },

    renderHero: function () {
      var c = state.clan;
      var me = GH.store.me();
      var joined = c.members.indexOf(me.id) >= 0;
      var owner = GH.store.user(c.ownerId);
      var ownerLink = owner
        ? '<a class="accent" href="' + GH.pageUrl("profile.html") + "?u=" + owner.username + '">@' +
          U.esc(owner.username) + "</a>"
        : '<span class="muted">лидер покинул сеть</span>';
      var game = c.gameId ? GH.store.game(c.gameId) : null;

      document.getElementById("clan-hero").innerHTML =
        '<div class="hero-card__cover" style="--art-grad:' + U.gradient(c.name) + ';height:150px"></div>' +
        '<div class="hero-card__body">' +
        '<div class="row between wrap g16">' +
        '<div class="clan-card__icon" style="width:88px;height:88px;font-size:40px;margin:-46px 0 0 0">' + c.emoji + "</div>" +
        '<div class="row g8" style="padding-top:14px">' +
        (c.ownerId === me.id
          ? '<button class="btn btn--outline" id="clan-edit">' + GH.icon("edit", 16) + "Настроить</button>"
          : '<button class="btn btn--' + (joined ? "outline" : "primary") + '" id="clan-join">' +
            GH.icon(joined ? "check" : "userPlus", 16) + (joined ? "Вы в клане" : "Вступить") + "</button>") +
        '<button class="btn btn--ghost" id="clan-share">' + GH.icon("share", 16) + "</button>" +
        "</div></div>" +
        '<div class="hero-card__id mt12"><div><h2>' + U.esc(c.name) +
        '<span class="chip">' + U.esc(c.tag) + "</span></h2>" +
        '<div class="hero-card__handle">Создан ' + U.dateShort(c.createdAt) + " · лидер " +
        ownerLink + "</div>" +
        "</div></div>" +
        '<p class="hero-card__bio">' + U.esc(c.description) + "</p>" +
        '<div class="hero-card__meta">' +
        "<span>" + GH.icon("users", 15) + " " + U.numWord(c.members.length, ["участник", "участника", "участников"]) + "</span>" +
        (game ? '<a class="chip" href="' + GH.pageUrl("game.html") + "?id=" + game.id + '">' + game.emoji + " " + U.esc(game.title) + "</a>" : "") +
        '<span class="chip chip--sm">' + (c.open ? "Открытый набор" : "По приглашениям") + "</span>" +
        "</div></div>";

      var hero = document.getElementById("clan-hero");
      if (hero.dataset.bound) return;
      hero.dataset.bound = "1";
      hero.addEventListener("click", function (e) {
        if (e.target.closest("#clan-join")) {
          var res = GH.store.toggleClan(c.id);
          if (res === null) {
            GH.ui.toast("Владелец не может покинуть свой клан", "warn");
            return;
          }
          GH.ui.toast(res ? "Добро пожаловать в клан!" : "Вы покинули клан", "ok");
          GH.pages.clan.renderHero();
          GH.pages.clan.renderTab();
          return;
        }
        if (e.target.closest("#clan-share")) {
          GH.ui.copyLink(location.href);
          return;
        }
        if (e.target.closest("#clan-edit")) GH.pages.clan.editModal();
      });
    },

    renderTabs: function () {
      var c = state.clan;
      var posts = GH.store.feed("clan:" + c.id).length;
      var tabs = [
        { id: "feed", label: "Лента клана", count: posts },
        { id: "members", label: "Участники", count: c.members.length },
        { id: "about", label: "Об отряде" }
      ];
      var host = document.getElementById("clan-tabs");
      host.innerHTML = tabs.map(function (t) {
        return '<button class="tab' + (t.id === state.tab ? " is-active" : "") + '" data-tab="' + t.id + '">' +
          t.label + (t.count != null ? '<span class="tab__count">' + t.count + "</span>" : "") + "</button>";
      }).join("");
      if (host.dataset.bound) return;
      host.dataset.bound = "1";
      host.addEventListener("click", function (e) {
        var b = e.target.closest("[data-tab]");
        if (!b) return;
        state.tab = b.dataset.tab;
        U.$$(".tab", host).forEach(function (t) { t.classList.toggle("is-active", t === b); });
        GH.pages.clan.renderTab();
      });
    },

    renderTab: function () {
      var old = document.getElementById("clan-body");
      var host = old.cloneNode(false);
      old.parentNode.replaceChild(host, old);
      var c = state.clan;
      var me = GH.store.me();
      var joined = c.members.indexOf(me.id) >= 0;

      if (state.tab === "feed") {
        var posts = GH.store.feed("clan:" + c.id);
        host.className = "feed-col";
        host.innerHTML =
          (joined
            ? '<div class="composer mb16"><div class="row-top g12">' + U.avatar(me, "md") +
              '<textarea class="composer__input" id="clan-post" placeholder="Сообщение для клана…"></textarea></div>' +
              '<div class="composer__tools"><span class="grow"></span>' +
              '<button class="btn btn--primary btn--sm" id="clan-post-send">' + GH.icon("send", 15) + "Отправить</button></div></div>"
            : '<div class="banner mb16">' + GH.icon("info", 16) + "Вступите в клан, чтобы писать в его ленте</div>") +
          '<div id="clan-posts">' +
          (posts.length
            ? posts.map(function (p) { return GH.render.post(p); }).join("")
            : GH.ui.empty({ icon: "message", title: "Лента пуста", text: "Напишите первое сообщение." })) +
          "</div>";

        GH.render.bindPosts(host.querySelector("#clan-posts"));

        host.addEventListener("click", function (e) {
          if (!e.target.closest("#clan-post-send")) return;
          var ta = host.querySelector("#clan-post");
          var text = ta.value.trim();
          if (!text) return;
          var post = GH.store.createPost({ text: text, clanId: c.id, gameId: c.gameId });
          ta.value = "";
          var list = host.querySelector("#clan-posts");
          if (list.querySelector(".empty")) list.innerHTML = "";
          list.insertAdjacentHTML("afterbegin", GH.render.post(post));
          GH.ui.toast("Опубликовано в клане", "ok", 1800);
        });
        return;
      }

      if (state.tab === "members") {
        host.className = "card card--pad";
        host.innerHTML = c.members.map(function (id) {
          var u = GH.store.user(id);
          if (!u) return "";
          var isOwner = id === c.ownerId;
          return (
            '<div class="user-row">' +
            '<a href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' + U.avatarLive(u, "sm") + "</a>" +
            '<div class="grow"><a class="user-row__name" href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' +
            U.esc(u.name) + (isOwner ? '<span class="chip chip--accent chip--sm">Лидер</span>' : "") + "</a>" +
            '<div class="user-row__sub">@' + U.esc(u.username) + " · " + GH.store.levelOf(u.xp) + " ур.</div></div>" +
            (u.id !== me.id
              ? '<button class="btn btn--ghost btn--xs" data-msg="' + u.id + '">' + GH.icon("message", 14) + "</button>"
              : "") +
            "</div>"
          );
        }).join("");

        host.addEventListener("click", function (e) {
          var b = e.target.closest("[data-msg]");
          if (!b) return;
          var chat = GH.store.findOrCreateChat(b.dataset.msg);
          location.href = GH.pageUrl("messages.html") + "?chat=" + chat.id;
        });
        return;
      }

      var game = c.gameId ? GH.store.game(c.gameId) : null;
      var totalXP = c.members.reduce(function (a, id) {
        var u = GH.store.user(id);
        return a + (u ? u.xp : 0);
      }, 0);
      host.className = "card card--pad";
      host.innerHTML =
        '<h4 class="display mb12">Об отряде</h4>' +
        '<p class="dim">' + U.esc(c.description) + "</p>" +
        '<div class="stat-grid mt24">' +
        '<div class="stat-tile"><div class="stat-block__value">' + c.members.length + "</div>" +
        '<div class="stat-block__label">участников</div></div>' +
        '<div class="stat-tile"><div class="stat-block__value">' + U.formatNum(totalXP) + "</div>" +
        '<div class="stat-block__label">суммарный XP</div></div>' +
        '<div class="stat-tile"><div class="stat-block__value">' +
        GH.store.feed("clan:" + c.id).length + "</div>" +
        '<div class="stat-block__label">публикаций</div></div>' +
        '<div class="stat-tile"><div class="stat-block__value">' + (game ? game.emoji : "—") + "</div>" +
        '<div class="stat-block__label">' + (game ? U.esc(game.title) : "игра не выбрана") + "</div></div>" +
        "</div>";
    },

    railTop: function () {
      var c = state.clan;
      var top = c.members
        .map(function (id) { return GH.store.user(id); })
        .filter(Boolean)
        .sort(function (a, b) { return b.xp - a.xp; })
        .slice(0, 5);
      return (
        '<div class="rail-card">' +
        '<div class="rail-card__head"><h5>' + GH.icon("crown", 16) + " Топ клана</h5></div>" +
        top.map(function (u, i) {
          return (
            '<a class="search-item" href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' +
            '<span class="bold muted" style="width:14px">' + (i + 1) + "</span>" +
            U.avatar(u, "sm") + '<span class="grow semi t-sm truncate">' + U.esc(u.name) + "</span>" +
            '<span class="chip chip--sm">' + U.formatNum(u.xp) + "</span></a>"
          );
        }).join("") +
        "</div>"
      );
    },

    editModal: function () {
      var c = state.clan;
      var body = U.el("div.col.g16");
      body.innerHTML =
        '<div class="field"><label class="field__label">Название</label>' +
        '<input class="input" id="ce-name" maxlength="32" value="' + U.esc(c.name) + '"></div>' +
        '<div class="field"><label class="field__label">Описание</label>' +
        '<textarea class="textarea" id="ce-desc" maxlength="200">' + U.esc(c.description) + "</textarea></div>" +
        '<label class="row g8 t-sm dim"><input type="checkbox" id="ce-open"' + (c.open ? " checked" : "") +
        "> Открытый набор</label>";

      GH.ui.modal({
        title: "Настройки клана",
        body: body,
        actions: [
          { label: "Отмена", variant: "ghost" },
          {
            label: "Сохранить", variant: "primary", onClick: function () {
              c.name = body.querySelector("#ce-name").value.trim() || c.name;
              c.description = body.querySelector("#ce-desc").value.trim();
              c.open = body.querySelector("#ce-open").checked;
              GH.store.commit("clan:change", c);
              GH.pages.clan.renderHero();
              GH.ui.toast("Клан обновлён", "ok");
            }
          }
        ]
      });
    }
  };
})();
