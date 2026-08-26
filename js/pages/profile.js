/* ==========================================================================
   Stremt — профиль игрока
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { user: null, tab: "posts" };

  var STATUS_LABEL = {
    playing: "Играю",
    completed: "Пройдено",
    wishlist: "Хочу поиграть",
    dropped: "Заброшено"
  };

  GH.pages.profile = {
    init: function () {
      var uname = U.qs("u");
      var me = GH.store.me();
      state.user = uname ? GH.store.userByName(uname) : me;
      state.tab = U.qs("tab", "posts");

      if (!state.user) {
        document.getElementById("content").innerHTML = GH.ui.empty({
          icon: "user",
          title: "Игрок не найден",
          text: "Возможно, профиль удалён или ник указан неверно."
        });
        return;
      }

      document.title = state.user.name + " · Stremt";
      this.renderHero();
      this.renderTabs();
      this.renderTab();

      GH.rail.mount([
        function () { return GH.pages.profile.railStats(); },
        "online",
        "suggestions"
      ]);
    },

    /* ------------------------------------------------------------ Шапка -- */
    renderHero: function () {
      var u = state.user;
      var me = GH.store.me();
      var isMe = me && me.id === u.id;
      var following = me && me.following.indexOf(u.id) >= 0;
      var prog = GH.store.levelProgress(u);
      var posts = GH.store.db.posts.filter(function (p) { return p.authorId === u.id; });
      var hours = u.library.reduce(function (a, l) { return a + (l.hours || 0); }, 0);

      var cover = u.cover
        ? '<img src="' + GH.asset(u.cover) + '" alt="">'
        : "";

      var actions = isMe
        ? '<button class="btn btn--outline" id="edit-profile">' + GH.icon("edit", 17) + "Редактировать</button>" +
          '<a class="btn btn--ghost" href="' + GH.pageUrl("settings.html") + '">' + GH.icon("cog", 17) + "Настройки</a>"
        : '<button class="btn btn--' + (following ? "outline" : "primary") + '" id="follow-btn">' +
          GH.icon(following ? "userCheck" : "userPlus", 17) + (following ? "Вы подписаны" : "Подписаться") + "</button>" +
          '<button class="btn btn--ghost" id="msg-user">' + GH.icon("message", 17) + "Написать</button>" +
          '<button class="icon-btn" id="more-user">' + GH.icon("more", 18) + "</button>";

      document.getElementById("hero-card").innerHTML =
        '<div class="hero-card__cover" style="--art-grad:' + U.gradient(u.username) + '">' + cover +
        (isMe ? '<button class="icon-btn hero-card__cover-edit" id="edit-cover">' + GH.icon("camera", 17) + "</button>" : "") +
        "</div>" +
        '<div class="hero-card__body">' +
        '<div class="row between wrap g16">' +
        '<div class="avatar-wrap hero-card__avatar">' + U.avatarLive(u, "xxl") + "</div>" +
        '<div class="row g8 wrap" style="padding-top:14px">' + actions + "</div></div>" +
        '<div class="hero-card__id mt12"><div>' +
        "<h2>" + U.esc(u.name) +
        (u.verified ? '<span class="verified">' + GH.icon("checkCircle", 20) + "</span>" : "") +
        '<span class="level-pill">' + GH.icon("zap", 12) + prog.level + " ур.</span></h2>" +
        '<div class="hero-card__handle">@' + U.esc(u.username) + "</div>" +
        "</div></div>" +
        '<p class="hero-card__bio">' + U.rich(u.bio || "") + "</p>" +
        '<div class="hero-card__meta">' +
        (u.country ? "<span>" + GH.icon("globe", 15) + " " + U.esc(u.country) + "</span>" : "") +
        "<span>" + GH.icon("calendar", 15) + " на Stremt с " + U.dateShort(u.createdAt) + "</span>" +
        "<span>" + GH.icon("coins", 15) + " " + U.formatNum(u.coins) + " монет</span>" +
        (u.links && u.links.discord ? "<span>" + GH.icon("headphones", 15) + " " + U.esc(u.links.discord) + "</span>" : "") +
        "</div>" +
        '<div class="xp-card">' +
        '<div class="grow"><div class="row between t-sm semi mb8"><span>Уровень ' + prog.level + "</span>" +
        '<span class="muted">' + prog.current + " / " + prog.needed + " XP</span></div>" +
        '<div class="progress progress--lg"><div class="progress__bar" style="--w:' + prog.percent + '%"></div></div></div>' +
        '<div class="stat-block" style="text-align:right"><span class="stat-block__value">' + U.formatNum(u.xp) + "</span>" +
        '<span class="stat-block__label">всего XP</span></div>' +
        "</div>" +
        '<div class="hero-card__stats">' +
        stat(posts.length, "публикаций", "posts") +
        stat(u.followers.length, "подписчиков", "followers") +
        stat(u.following.length, "подписок", "following") +
        stat(u.library.length, "игр", "library") +
        stat(hours, "часов", null) +
        stat(u.badges.length, "достижений", "achievements") +
        "</div></div>";

      this.bindHero();

      function stat(value, label, tab) {
        var inner =
          '<span class="stat-block__value">' + U.formatNum(value) + "</span>" +
          '<span class="stat-block__label">' + label + "</span>";
        return tab
          ? '<button class="stat-block" data-jump="' + tab + '">' + inner + "</button>"
          : '<div class="stat-block">' + inner + "</div>";
      }
    },

    bindHero: function () {
      var hero = document.getElementById("hero-card");
      var u = state.user;
      var self = this;

      hero.addEventListener("click", function (e) {
        var jump = e.target.closest("[data-jump]");
        if (jump) {
          state.tab = jump.dataset.jump;
          U.setQs({ tab: state.tab }, true);
          self.renderTabs();
          self.renderTab();
          document.getElementById("profile-tabs").scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }

        if (e.target.closest("#follow-btn")) {
          var on = GH.store.toggleFollow(u.id);
          GH.ui.toast(on ? "Вы подписались на " + u.name : "Вы отписались", "ok", 1800);
          self.renderHero();
          return;
        }

        if (e.target.closest("#msg-user")) {
          var chat = GH.store.findOrCreateChat(u.id);
          location.href = GH.pageUrl("messages.html") + "?chat=" + chat.id;
          return;
        }

        if (e.target.closest("#edit-profile")) {
          self.editModal();
          return;
        }

        if (e.target.closest("#edit-cover")) {
          self.coverModal();
          return;
        }

        var more = e.target.closest("#more-user");
        if (more) {
          GH.ui.menu(more, [
            {
              label: "Скопировать ссылку", icon: "link", onClick: function () {
                GH.ui.copyLink(location.href);
              }
            },
            {
              label: "Пожаловаться", icon: "flag", danger: true, onClick: function () {
                GH.ui.toast("Жалоба отправлена модераторам", "info");
              }
            }
          ]);
        }
      });
    },

    /* ------------------------------------------------------------ Табы --- */
    renderTabs: function () {
      var u = state.user;
      var posts = GH.store.db.posts.filter(function (p) { return p.authorId === u.id; }).length;
      var reviews = GH.store.db.reviews.filter(function (r) { return r.userId === u.id; }).length;
      var tabs = [
        { id: "posts", label: "Публикации", count: posts },
        { id: "library", label: "Библиотека", count: u.library.length },
        { id: "achievements", label: "Достижения", count: u.badges.length },
        { id: "reviews", label: "Отзывы", count: reviews },
        { id: "followers", label: "Подписчики", count: u.followers.length },
        { id: "following", label: "Подписки", count: u.following.length },
        { id: "clans", label: "Кланы", count: u.clans.length }
      ];
      var host = document.getElementById("profile-tabs");
      host.innerHTML = tabs.map(function (t) {
        return '<button class="tab' + (t.id === state.tab ? " is-active" : "") + '" data-tab="' + t.id + '">' +
          t.label + '<span class="tab__count">' + t.count + "</span></button>";
      }).join("");

      if (host.dataset.bound) return;
      host.dataset.bound = "1";
      host.addEventListener("click", function (e) {
        var b = e.target.closest("[data-tab]");
        if (!b) return;
        state.tab = b.dataset.tab;
        U.setQs({ tab: state.tab }, true);
        U.$$(".tab", host).forEach(function (t) { t.classList.toggle("is-active", t === b); });
        GH.pages.profile.renderTab();
      });
    },

    renderTab: function () {
      /* Клонируем контейнер, чтобы снять обработчики предыдущей вкладки */
      var old = document.getElementById("profile-body");
      var host = old.cloneNode(false);
      host.className = "";
      host.innerHTML = "";
      old.parentNode.replaceChild(host, old);
      var u = state.user;

      switch (state.tab) {
        case "posts": return this.tabPosts(host, u);
        case "library": return this.tabLibrary(host, u);
        case "achievements": return this.tabAchievements(host, u);
        case "reviews": return this.tabReviews(host, u);
        case "followers": return this.tabUsers(host, u.followers, "Пока нет подписчиков");
        case "following": return this.tabUsers(host, u.following, "Пока ни на кого не подписан");
        case "clans": return this.tabClans(host, u);
      }
    },

    tabPosts: function (host, u) {
      var posts = GH.store.feed("user:" + u.id);
      posts.sort(function (a, b) {
        return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt;
      });
      if (!posts.length) {
        host.innerHTML = GH.ui.empty({
          icon: "edit",
          title: "Публикаций пока нет",
          text: "Здесь появятся посты игрока."
        });
        return;
      }
      host.className = "feed-col";
      host.innerHTML = posts.map(function (p) { return GH.render.post(p); }).join("");
      GH.render.bindPosts(host);
    },

    tabLibrary: function (host, u) {
      var me = GH.store.me();
      if (!u.library.length) {
        host.innerHTML = GH.ui.empty({ icon: "gamepad", title: "Библиотека пуста", text: "Игры появятся здесь." });
        return;
      }
      var groups = ["playing", "completed", "wishlist", "dropped"];
      var html = "";
      groups.forEach(function (g) {
        var items = u.library.filter(function (l) { return l.status === g; });
        if (!items.length) return;
        html +=
          '<h4 class="display mt16 mb12"><span class="status-dot status-' + g + '"></span> ' +
          STATUS_LABEL[g] + ' <span class="muted t-sm">' + items.length + "</span></h4>" +
          '<div class="col g8">' +
          items.map(function (l) {
            var game = GH.store.game(l.gameId);
            if (!game) return "";
            return (
              '<a class="library-row" href="' + GH.pageUrl("game.html") + "?id=" + game.id + '">' +
              GH.render.gameThumb(game, 52) +
              '<span class="grow" style="min-width:0">' +
              '<span class="semi truncate" style="display:block">' + U.esc(game.title) + "</span>" +
              '<span class="muted t-sm">' + U.esc(game.genre.join(" · ")) + "</span></span>" +
              '<span class="col" style="text-align:right">' +
              '<span class="semi t-sm">' + l.hours + " ч</span>" +
              '<span class="rating t-xs">' + GH.icon("star", 12) + game.rating.toFixed(1) + "</span></span>" +
              (me && me.id === u.id
                ? '<button class="icon-btn icon-btn--sm" data-lib="' + game.id + '">' + GH.icon("more", 16) + "</button>"
                : "") +
              "</a>"
            );
          }).join("") +
          "</div>";
      });
      host.innerHTML = html;

      host.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-lib]");
        if (!btn) return;
        e.preventDefault();
        var gameId = btn.dataset.lib;
        GH.ui.menu(btn, Object.keys(STATUS_LABEL).map(function (s) {
          return {
            label: STATUS_LABEL[s], icon: "check", onClick: function () {
              GH.store.setLibrary(gameId, s);
              GH.pages.profile.renderTab();
            }
          };
        }).concat(["-", {
          label: "Убрать из библиотеки", icon: "trash", danger: true, onClick: function () {
            GH.store.removeLibrary(gameId);
            GH.pages.profile.renderHero();
            GH.pages.profile.renderTabs();
            GH.pages.profile.renderTab();
          }
        }]));
      });
    },

    tabAchievements: function (host, u) {
      var all = GH.store.achievements();
      host.innerHTML =
        '<div class="grid grid--2">' +
        all.map(function (a) {
          var owned = u.badges.indexOf(a.id) >= 0;
          var pct = GH.store.achievementProgress(u.id, a);
          return (
            '<div class="badge-item' + (owned ? "" : " is-locked") + '">' +
            '<span class="badge-icon">' + a.icon + "</span>" +
            '<span class="grow"><span class="semi">' + U.esc(a.title) + "</span><br>" +
            '<span class="muted t-xs">' + U.esc(a.desc) + "</span>" +
            (owned
              ? '<div class="chip chip--accent chip--sm mt4">+' + a.xp + " XP</div>"
              : '<div class="progress mt8"><div class="progress__bar" style="--w:' + pct + '%"></div></div>') +
            "</span></div>"
          );
        }).join("") +
        "</div>";
    },

    tabReviews: function (host, u) {
      var reviews = GH.store.db.reviews.filter(function (r) { return r.userId === u.id; });
      if (!reviews.length) {
        host.innerHTML = GH.ui.empty({ icon: "star", title: "Отзывов нет", text: "Игрок ещё не оценивал игры." });
        return;
      }
      host.innerHTML = '<div class="col g12">' + reviews.map(function (r) {
        var g = GH.store.game(r.gameId);
        if (!g) return "";
        return (
          '<a class="review row-top g12" href="' + GH.pageUrl("game.html") + "?id=" + g.id + '">' +
          GH.render.gameThumb(g, 52) +
          '<span class="grow"><span class="row between"><span class="semi">' + U.esc(g.title) + "</span>" +
          GH.render.stars(r.rating, 13) + "</span>" +
          '<p class="t-sm dim mt4">' + U.esc(r.text) + "</p>" +
          '<span class="muted t-xs">' + U.dateShort(r.createdAt) + "</span></span></a>"
        );
      }).join("") + "</div>";
    },

    tabUsers: function (host, ids, emptyText) {
      if (!ids.length) {
        host.innerHTML = GH.ui.empty({ icon: "users", title: emptyText, text: "" });
        return;
      }
      host.innerHTML =
        '<div class="card card--pad">' +
        ids.map(function (id) {
          var u = GH.store.user(id);
          return u ? GH.render.userRow(u) : "";
        }).join("") +
        "</div>";
      GH.render.bindFollow(host);
    },

    tabClans: function (host, u) {
      if (!u.clans.length) {
        host.innerHTML = GH.ui.empty({
          icon: "users", title: "Кланов нет",
          text: "Вступите в клан, чтобы играть в команде.",
          actionLabel: "Найти клан"
        });
        var btn = host.querySelector("[data-empty-action]");
        if (btn) btn.addEventListener("click", function () { location.href = GH.pageUrl("clans.html"); });
        return;
      }
      host.innerHTML = '<div class="grid grid--2">' + u.clans.map(function (id) {
        var c = GH.store.clan(id);
        return c ? GH.render.clanCard(c) : "";
      }).join("") + "</div>";
    },

    /* -------------------------------------------------- Правая колонка -- */
    railStats: function () {
      var u = state.user;
      var top = u.library.slice().sort(function (a, b) { return b.hours - a.hours; }).slice(0, 4);
      return (
        '<div class="rail-card">' +
        '<div class="rail-card__head"><h5>' + GH.icon("clock", 16) + " Больше всего часов</h5></div>" +
        (top.length
          ? top.map(function (l) {
            var g = GH.store.game(l.gameId);
            if (!g) return "";
            return (
              '<a class="search-item" href="' + GH.pageUrl("game.html") + "?id=" + g.id + '">' +
              GH.render.gameThumb(g, 34) +
              '<span class="grow semi t-sm truncate">' + U.esc(g.title) + "</span>" +
              '<span class="muted t-xs">' + l.hours + " ч</span></a>"
            );
          }).join("")
          : '<p class="muted t-sm">Библиотека пуста</p>') +
        "</div>"
      );
    },

    /* ------------------------------------------------- Редактирование --- */
    editModal: function () {
      var me = GH.store.me();
      var body = U.el("div.col.g16");
      body.innerHTML =
        '<div class="field"><label class="field__label">Имя</label>' +
        '<input class="input" id="e-name" maxlength="40" value="' + U.esc(me.name) + '"></div>' +
        '<div class="field"><label class="field__label">О себе</label>' +
        '<textarea class="textarea" id="e-bio" maxlength="220">' + U.esc(me.bio) + "</textarea>" +
        '<span class="field__hint">До 220 символов. Можно с #тегами и @упоминаниями.</span></div>' +
        '<div class="grid grid--2" style="gap:12px">' +
        '<div class="field"><label class="field__label">Страна</label>' +
        '<input class="input" id="e-country" maxlength="30" value="' + U.esc(me.country || "") + '"></div>' +
        '<div class="field"><label class="field__label">Discord</label>' +
        '<input class="input" id="e-discord" maxlength="40" value="' + U.esc((me.links && me.links.discord) || "") + '"></div>' +
        "</div>" +
        '<div class="field"><label class="field__label">Аватар</label>' +
        '<div class="row g16 wrap"><div id="e-avatar-preview"></div>' +
        '<div class="grow" style="min-width:170px">' +
        '<button type="button" class="btn btn--soft btn--sm btn--block" id="e-avatar-upload">' +
        GH.icon("upload", 15) + "Загрузить своё фото</button>" +
        '<div class="avatar-picker mt12" id="e-avatar">' +
        GH.defaults.avatarPresets.map(function (a) {
          return '<button type="button" data-avatar="' + a + '"' +
            (me.avatar === a ? ' class="is-active"' : "") +
            '><img src="' + GH.asset(a) + '" alt=""></button>';
        }).join("") +
        "</div></div></div></div>";

      var chosen = { avatar: me.avatar };

      function preview() {
        body.querySelector("#e-avatar-preview").innerHTML =
          U.avatar({ name: me.name, username: me.username, avatar: chosen.avatar }, "xl");
      }
      preview();

      body.addEventListener("click", function (e) {
        if (e.target.closest("#e-avatar-upload")) {
          GH.media.pickImage("avatar").then(function (img) {
            if (!img) return;
            chosen.avatar = img.src;
            U.$$("#e-avatar button", body).forEach(function (x) { x.classList.remove("is-active"); });
            preview();
          });
          return;
        }
        var b = e.target.closest("[data-avatar]");
        if (!b) return;
        chosen.avatar = b.dataset.avatar;
        U.$$("#e-avatar button", body).forEach(function (x) { x.classList.toggle("is-active", x === b); });
        preview();
      });

      GH.ui.modal({
        title: "Редактировать профиль",
        body: body,
        actions: [
          { label: "Отмена", variant: "ghost" },
          {
            label: "Сохранить", variant: "primary", onClick: function () {
              GH.store.updateProfile({
                name: body.querySelector("#e-name").value.trim() || me.name,
                bio: body.querySelector("#e-bio").value.trim(),
                country: body.querySelector("#e-country").value.trim(),
                avatar: chosen.avatar,
                links: Object.assign({}, me.links, { discord: body.querySelector("#e-discord").value.trim() })
              });
              state.user = GH.store.me();
              GH.pages.profile.renderHero();
              GH.layout.renderTopnav();
              GH.ui.toast("Профиль обновлён", "ok");
            }
          }
        ]
      });
    },

    coverModal: function () {
      var me = GH.store.me();
      var body = U.el("div.col.g12");
      body.innerHTML =
        '<button class="dropzone" id="cover-pick" type="button">' + GH.icon("upload", 24) +
        "<span class='semi'>Загрузить свою обложку</span>" +
        '<span class="t-xs">широкая картинка, уменьшим до 1280 px</span></button>' +
        '<div class="auth__or">или</div>' +
        '<div class="row g10 wrap">' +
        '<button class="btn btn--ghost btn--sm" data-cover="assets/cover-default.png">Стандартная</button>' +
        '<button class="btn btn--ghost btn--sm" data-cover="">Градиент по нику</button>' +
        "</div>" +
        (me.cover
          ? '<div class="upload-preview mt8"><img src="' + GH.asset(me.cover) + '" alt=""></div>'
          : "");

      var m = GH.ui.modal({ title: "Обложка профиля", body: body });

      body.addEventListener("click", function (e) {
        if (e.target.closest("#cover-pick")) {
          GH.media.pickImage("cover").then(function (img) {
            if (!img) return;
            GH.store.updateProfile({ cover: img.src });
            state.user = GH.store.me();
            GH.pages.profile.renderHero();
            m.close();
            GH.ui.toast("Обложка обновлена (" + GH.media.humanSize(img.size) + ")", "ok");
          });
          return;
        }
        var b = e.target.closest("[data-cover]");
        if (!b) return;
        GH.store.updateProfile({ cover: b.dataset.cover || null });
        state.user = GH.store.me();
        GH.pages.profile.renderHero();
        m.close();
        GH.ui.toast("Обложка обновлена", "ok");
      });
    }
  };
})();
