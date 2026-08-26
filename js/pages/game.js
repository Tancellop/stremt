/* ==========================================================================
   Stremt — страница игры: описание, оценки, отзывы, обсуждение
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { game: null, tab: "about", rating: 0 };

  var STATUS = {
    playing: "Играю",
    completed: "Пройдено",
    wishlist: "Хочу поиграть",
    dropped: "Заброшено"
  };

  GH.pages.game = {
    init: function () {
      var id = U.qs("id");
      state.game = GH.store.game(id);
      if (!state.game) {
        document.getElementById("content").innerHTML = GH.ui.empty({
          icon: "gamepad", title: "Игра не найдена", text: "Проверьте ссылку или вернитесь в каталог."
        });
        return;
      }
      document.title = state.game.title + " · Stremt";

      this.renderHero();
      this.renderTabs();
      this.renderTab();

      GH.rail.mount([
        function () { return GH.pages.game.railScore(); },
        function () { return GH.pages.game.railSimilar(); },
        "tournaments"
      ]);
    },

    /* ------------------------------------------------------------ Шапка -- */
    renderHero: function () {
      var g = state.game;
      var me = GH.store.me();
      var lib = me && me.library.find(function (l) { return l.gameId === g.id; });
      var cover = g.cover
        ? '<img src="' + GH.asset(g.cover) + '" alt="" onerror="this.remove()">'
        : "";

      document.getElementById("game-hero").innerHTML =
        '<div class="game-hero__art" style="--art-grad:' + U.gradient(g.title) + '">' + cover +
        '<span class="game-hero__emoji">' + g.emoji + "</span></div>" +
        '<div class="game-hero__body">' +
        '<div class="game-hero__poster relative" style="--art-grad:' + U.gradient(g.title + "x") + '">' +
        (g.cover
          ? '<img src="' + GH.asset(g.cover) + '" alt="" onerror="this.remove()" ' +
            'style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit">'
          : "") + g.emoji + "</div>" +
        '<div class="grow" style="min-width:240px">' +
        '<div class="row between wrap g12">' +
        "<div><h2 class='display'>" + U.esc(g.title) + "</h2>" +
        '<div class="muted t-sm">' +
        U.esc([g.developer, g.year, g.platforms.join(", ")].filter(Boolean).join(" · ")) + "</div></div>" +
        '<div class="row g8 wrap">' +
        '<button class="btn btn--' + (lib ? "outline" : "primary") + '" id="lib-btn">' +
        GH.icon(lib ? "check" : "plus", 17) + (lib ? STATUS[lib.status] : "В библиотеку") + "</button>" +
        '<button class="btn btn--ghost" id="review-btn">' + GH.icon("star", 17) + "Оценить</button>" +
        '<button class="btn btn--ghost" id="discuss-btn">' + GH.icon("message", 17) + "Обсудить</button>" +
        '<button class="icon-btn" id="game-menu">' + GH.icon("more", 18) + "</button>" +
        "</div></div>" +
        '<div class="row g16 wrap mt16">' +
        (g.votes
          ? '<span class="rating t-lg">' + GH.icon("star", 18) + g.rating.toFixed(1) + "</span>" +
            GH.render.stars(g.rating, 16) +
            '<span class="muted t-sm">' + U.numWord(g.votes, ["оценка", "оценки", "оценок"]) + "</span>"
          : '<span class="muted t-sm">Игру ещё никто не оценил</span>') +
        '<span class="chip">' + GH.icon("users", 14) +
        U.numWord(GH.store.playersOf(g.id), ["игрок", "игрока", "игроков"]) + "</span>" +
        (lib ? '<span class="chip chip--accent">' + lib.hours + " ч в игре</span>" : "") +
        "</div>" +
        '<div class="row g6 wrap mt12">' +
        g.genre.concat(g.tags).map(function (t) {
          return '<a class="chip" href="' + GH.pageUrl("games.html") + "?q=" + encodeURIComponent(t) + '">' +
            U.esc(t) + "</a>";
        }).join("") +
        "</div></div></div>";

      var self = this;
      var hero = document.getElementById("game-hero");
      if (!hero.dataset.bound) {
        hero.dataset.bound = "1";
        hero.addEventListener("click", function (e) {
          if (e.target.closest("#lib-btn")) return self.libraryMenu(e.target.closest("#lib-btn"));
          if (e.target.closest("#review-btn")) return self.reviewModal();
          var menuBtn = e.target.closest("#game-menu");
          if (menuBtn) {
            var items = [];
            if (g.url) {
              items.push({
                label: "Открыть сайт игры", icon: "link", onClick: function () {
                  window.open(g.url, "_blank", "noopener");
                }
              });
            }
            items.push({
              label: "Скопировать ссылку", icon: "copy", onClick: function () {
                GH.ui.copyLink(location.href);
              }
            });
            items.push("-");
            items.push({
              label: "Убрать из каталога", icon: "trash", danger: true, onClick: function () {
                GH.ui.confirm({
                  title: "Убрать «" + g.title + "» из каталога?",
                  text: "Игра пропадёт из библиотек всех игроков вместе с отзывами. Публикации останутся.",
                  okLabel: "Убрать", danger: true
                }).then(function (ok) {
                  if (!ok) return;
                  GH.store.removeGame(g.id);
                  location.href = GH.pageUrl("games.html");
                });
              }
            });
            GH.ui.menu(menuBtn, items);
            return;
          }
          if (e.target.closest("#discuss-btn")) {
            state.tab = "discussion";
            self.renderTabs();
            self.renderTab();
            document.getElementById("game-tabs").scrollIntoView({ behavior: "smooth" });
          }
        });
      }
    },

    libraryMenu: function (btn) {
      var g = state.game;
      var me = GH.store.me();
      var lib = me && me.library.find(function (l) { return l.gameId === g.id; });
      var self = this;

      if (!lib) {
        GH.store.setLibrary(g.id, "playing");
        GH.ui.toast("Игра добавлена в библиотеку", "ok");
        self.renderHero();
        return;
      }

      var items = Object.keys(STATUS).map(function (s) {
        return {
          label: STATUS[s], icon: s === lib.status ? "check" : "gamepad", onClick: function () {
            GH.store.setLibrary(g.id, s);
            self.renderHero();
          }
        };
      });
      items.push("-");
      items.push({
        label: "Изменить часы", icon: "clock", onClick: function () {
          GH.ui.prompt({
            title: "Наигранные часы", label: "Сколько часов вы провели в игре?",
            value: String(lib.hours)
          }).then(function (v) {
            if (v === null) return;
            GH.store.setLibrary(g.id, null, { hours: Math.max(0, parseInt(v, 10) || 0) });
            self.renderHero();
          });
        }
      });
      items.push({
        label: "Убрать из библиотеки", icon: "trash", danger: true, onClick: function () {
          GH.store.removeLibrary(g.id);
          self.renderHero();
          GH.ui.toast("Удалено из библиотеки", "ok");
        }
      });
      GH.ui.menu(btn, items);
    },

    /* ------------------------------------------------------------ Табы --- */
    renderTabs: function () {
      var g = state.game;
      var reviews = GH.store.reviewsFor(g.id).length;
      var posts = GH.store.feed("game:" + g.id).length;
      var tabs = [
        { id: "about", label: "Об игре" },
        { id: "reviews", label: "Отзывы", count: reviews },
        { id: "discussion", label: "Обсуждение", count: posts },
        { id: "players", label: "Игроки" }
      ];
      var host = document.getElementById("game-tabs");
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
        GH.pages.game.renderTab();
      });
    },

    renderTab: function () {
      var old = document.getElementById("game-body");
      var host = old.cloneNode(false);
      old.parentNode.replaceChild(host, old);
      var g = state.game;

      if (state.tab === "about") {
        host.innerHTML =
          '<div class="card card--pad">' +
          '<h4 class="display mb12">Описание</h4>' +
          '<p class="dim">' + U.esc(g.description || "Описание пока не заполнено.") + "</p>" +
          '<div class="grid grid--3 mt24" style="gap:12px">' +
          info("Студия", g.developer || "не указана") + info("Год выхода", g.year || "не указан") +
          info("Платформы", g.platforms.join(", ")) +
          info("Жанры", g.genre.join(", ")) +
          info("Игроков здесь", GH.store.playersOf(g.id)) +
          info("Оценка", g.votes ? g.rating.toFixed(1) + " / 5" : "нет оценок") +
          "</div></div>" +
          (g.screenshots && g.screenshots.length
            ? '<h4 class="display mt24 mb12">Скриншоты</h4>' +
              '<div class="screenshot-grid">' +
              g.screenshots.map(function (s, i) {
                return '<div class="screenshot" data-shot="' + i + '" style="--art-grad:' +
                  U.gradient(g.title + i) + '">' +
                  (s.src
                    ? '<img src="' + s.src + '" alt="" loading="lazy" onerror="this.remove()" ' +
                      'style="width:100%;height:100%;object-fit:cover">'
                    : s.emoji || "🖼️") + "</div>";
              }).join("") + "</div>"
            : "");

        host.addEventListener("click", function (e) {
          var shot = e.target.closest("[data-shot]");
          if (!shot) return;
          var s = g.screenshots[Number(shot.dataset.shot)];
          GH.ui.lightbox(
            s.src
              ? '<img src="' + s.src + '" alt="">'
              : '<div class="media-art" style="--art-grad:' + U.gradient(g.title + shot.dataset.shot) +
                ';width:min(860px,92vw)"><div><div class="media-art__emoji">' + (s.emoji || "🖼️") +
                '</div><div class="media-art__label">' + U.esc(s.label || g.title) + "</div></div></div>"
          );
        });
        return;
      }

      if (state.tab === "reviews") {
        var reviews = GH.store.reviewsFor(g.id).sort(function (a, b) { return b.createdAt - a.createdAt; });
        host.innerHTML =
          '<div class="row between mb16"><h4 class="display">Отзывы игроков</h4>' +
          '<button class="btn btn--soft btn--sm" id="write-review">' + GH.icon("edit", 15) + "Написать отзыв</button></div>" +
          (reviews.length
            ? '<div class="col g12">' + reviews.map(function (r) {
              var u = GH.store.user(r.userId);
              if (!u) return "";
              return (
                '<div class="review">' +
                '<div class="row between mb8"><a class="row g8" href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' +
                U.avatar(u, "sm") + '<span><span class="semi t-sm">' + U.esc(u.name) + "</span><br>" +
                '<span class="muted t-xs">' + U.dateShort(r.createdAt) + "</span></span></a>" +
                GH.render.stars(r.rating, 14) + "</div>" +
                '<p class="t-sm">' + U.esc(r.text) + "</p></div>"
              );
            }).join("") + "</div>"
            : GH.ui.empty({ icon: "star", title: "Отзывов пока нет", text: "Оставьте первый отзыв об этой игре." }));

        host.addEventListener("click", function (e) {
          if (e.target.closest("#write-review") || e.target.closest("[data-empty-action]")) {
            GH.pages.game.reviewModal();
          }
        });
        return;
      }

      if (state.tab === "discussion") {
        var posts = GH.store.feed("game:" + g.id);
        host.className = "feed-col";
        host.innerHTML =
          '<div class="composer mb16"><div class="row-top g12">' + U.avatar(GH.store.me(), "md") +
          '<textarea class="composer__input" id="g-post" placeholder="Написать об игре ' + U.esc(g.title) + '…"></textarea></div>' +
          '<div class="composer__tools"><span class="grow"></span>' +
          '<button class="btn btn--primary btn--sm" id="g-post-send">' + GH.icon("send", 15) + "Опубликовать</button></div></div>" +
          '<div id="g-posts">' +
          (posts.length
            ? posts.map(function (p) { return GH.render.post(p); }).join("")
            : GH.ui.empty({ icon: "message", title: "Обсуждений нет", text: "Начните разговор об этой игре." })) +
          "</div>";

        GH.render.bindPosts(host.querySelector("#g-posts"));

        host.addEventListener("click", function (e) {
          if (!e.target.closest("#g-post-send")) return;
          var ta = host.querySelector("#g-post");
          var text = ta.value.trim();
          if (!text) return;
          var post = GH.store.createPost({ text: text, gameId: g.id });
          ta.value = "";
          var list = host.querySelector("#g-posts");
          if (list.querySelector(".empty")) list.innerHTML = "";
          list.insertAdjacentHTML("afterbegin", GH.render.post(post));
          GH.ui.toast("Опубликовано", "ok", 1800);
        });
        return;
      }

      if (state.tab === "players") {
        var players = GH.store.db.users.filter(function (u) {
          return u.library.some(function (l) { return l.gameId === g.id; });
        }).sort(function (a, b) {
          var ha = a.library.find(function (l) { return l.gameId === g.id; }).hours;
          var hb = b.library.find(function (l) { return l.gameId === g.id; }).hours;
          return hb - ha;
        });
        host.innerHTML = players.length
          ? '<div class="card card--pad">' + players.map(function (u) {
            var h = u.library.find(function (l) { return l.gameId === g.id; });
            return (
              '<div class="user-row">' +
              '<a href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' + U.avatarLive(u, "sm") + "</a>" +
              '<div class="grow"><a class="user-row__name" href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' +
              U.esc(u.name) + "</a>" +
              '<div class="user-row__sub">' + STATUS[h.status] + " · " + h.hours + " ч</div></div>" +
              '<span class="chip chip--sm">' + GH.store.levelOf(u.xp) + " ур.</span></div>"
            );
          }).join("") + "</div>"
          : GH.ui.empty({ icon: "users", title: "Пока никто не отметил игру", text: "" });
      }

      function info(label, value) {
        return (
          '<div class="stat-tile" style="text-align:left">' +
          '<div class="muted t-xs">' + label + "</div>" +
          '<div class="semi">' + U.esc(String(value)) + "</div></div>"
        );
      }
    },

    /* ----------------------------------------------------------- Отзыв --- */
    reviewModal: function () {
      var g = state.game;
      var me = GH.store.me();
      var mine = GH.store.db.reviews.find(function (r) {
        return r.gameId === g.id && r.userId === me.id;
      });
      state.rating = mine ? mine.rating : 0;

      var body = U.el("div.col.g16");
      body.innerHTML =
        '<div class="field"><label class="field__label">Ваша оценка</label>' +
        '<div class="star-pick" id="star-pick">' +
        [1, 2, 3, 4, 5].map(function (i) {
          return '<button data-star="' + i + '" class="' + (i <= state.rating ? "is-on" : "") + '">' +
            GH.icon("star", 26) + "</button>";
        }).join("") +
        "</div></div>" +
        '<div class="field"><label class="field__label">Текст отзыва</label>' +
        '<textarea class="textarea" id="review-text" maxlength="600" placeholder="Что понравилось, что нет?">' +
        U.esc(mine ? mine.text : "") + "</textarea></div>";

      body.addEventListener("click", function (e) {
        var b = e.target.closest("[data-star]");
        if (!b) return;
        state.rating = Number(b.dataset.star);
        U.$$("#star-pick button", body).forEach(function (x) {
          x.classList.toggle("is-on", Number(x.dataset.star) <= state.rating);
        });
      });

      GH.ui.modal({
        title: mine ? "Изменить отзыв" : "Отзыв об игре «" + g.title + "»",
        body: body,
        actions: [
          { label: "Отмена", variant: "ghost" },
          {
            label: "Опубликовать", variant: "primary", onClick: function () {
              if (!state.rating) {
                GH.ui.toast("Поставьте оценку от 1 до 5", "warn");
                return false;
              }
              GH.store.addReview(g.id, state.rating, body.querySelector("#review-text").value.trim());
              GH.ui.toast("Спасибо за отзыв!", "ok");
              state.tab = "reviews";
              GH.pages.game.renderHero();
              GH.pages.game.renderTabs();
              GH.pages.game.renderTab();
            }
          }
        ]
      });
    },

    /* -------------------------------------------------- Правая колонка -- */
    railScore: function () {
      var g = state.game;
      var reviews = GH.store.reviewsFor(g.id);
      var buckets = [0, 0, 0, 0, 0];
      reviews.forEach(function (r) { buckets[r.rating - 1]++; });
      var max = Math.max.apply(null, buckets.concat([1]));
      return (
        '<div class="rail-card">' +
        '<div class="rail-card__head"><h5>' + GH.icon("chart", 16) + " Распределение оценок</h5></div>" +
        '<div class="score-bars">' +
        [5, 4, 3, 2, 1].map(function (star) {
          var v = buckets[star - 1];
          return (
            '<div class="score-bars__row"><span>' + star + "★</span>" +
            '<span class="score-bars__track"><span class="score-bars__fill" style="width:' +
            Math.round((v / max) * 100) + '%"></span></span><span>' + v + "</span></div>"
          );
        }).join("") +
        "</div>" +
        '<div class="row between mt12 t-sm"><span class="muted">Средняя</span>' +
        '<span class="rating">' + GH.icon("star", 13) + g.rating.toFixed(1) + "</span></div></div>"
      );
    },

    railSimilar: function () {
      var g = state.game;
      var similar = GH.store.db.games.filter(function (x) {
        return x.id !== g.id && x.genre.some(function (gg) { return g.genre.indexOf(gg) >= 0; });
      }).slice(0, 4);
      if (!similar.length) return "";
      return (
        '<div class="rail-card">' +
        '<div class="rail-card__head"><h5>' + GH.icon("layers", 16) + " Похожие игры</h5></div>" +
        similar.map(function (x) {
          return (
            '<a class="search-item" href="' + GH.pageUrl("game.html") + "?id=" + x.id + '">' +
            '<span class="tag-game__cover" style="width:34px;height:34px;font-size:17px;background:' +
            U.gradient(x.title) + '">' + x.emoji + "</span>" +
            '<span class="grow semi t-sm truncate">' + U.esc(x.title) + "</span>" +
            '<span class="rating t-xs">' + GH.icon("star", 12) + x.rating.toFixed(1) + "</span></a>"
          );
        }).join("") +
        "</div>"
      );
    }
  };
})();
