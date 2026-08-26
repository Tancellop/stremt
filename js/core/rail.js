/* ==========================================================================
   Stremt — блоки правой колонки. Все блоки рассчитаны на пустую сеть:
   пока данных нет, показывают подсказку и кнопку действия.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  function card(title, icon, inner, link) {
    return (
      '<div class="rail-card">' +
      '<div class="rail-card__head"><h5>' + GH.icon(icon, 16) + " " + title + "</h5>" +
      (link ? '<a class="rail-card__link" href="' + link.href + '">' + link.label + "</a>" : "") +
      "</div>" + inner + "</div>"
    );
  }

  function hint(text, action) {
    return (
      '<p class="muted t-sm">' + U.esc(text) + "</p>" +
      (action ? '<a class="btn btn--soft btn--sm btn--block mt12" href="' + action.href + '">' +
        GH.icon(action.icon || "plus", 15) + U.esc(action.label) + "</a>" : "")
    );
  }

  var rail = (GH.rail = {
    /** Игры сообщества: по числу упоминаний, иначе — свежие в каталоге */
    trending: function () {
      var items = GH.store.trendingGames(5);
      if (!items.length) {
        items = GH.store.db.games.slice(0, 5).map(function (g) {
          return { game: g, mentions: 0 };
        });
      }
      if (!items.length) {
        return card("Игры", "gamepad", hint(
          "Каталог пуст. Найдите игру во внешнем каталоге и добавьте её первой.",
          { href: GH.pageUrl("games.html") + "?add=1", label: "Добавить игру", icon: "plus" }
        ));
      }
      return card("Игры сообщества", "flame",
        items.map(function (it, i) {
          var g = it.game;
          return (
            '<a class="search-item" href="' + GH.pageUrl("game.html") + "?id=" + g.id + '">' +
            '<span class="muted bold" style="width:16px">' + (i + 1) + "</span>" +
            GH.render.gameThumb(g, 34) +
            '<span class="grow" style="min-width:0"><span class="semi t-sm truncate" style="display:block">' +
            U.esc(g.title) + "</span>" +
            '<span class="muted t-xs">' +
            (it.mentions
              ? it.mentions + " " + U.plural(it.mentions, ["упоминание", "упоминания", "упоминаний"]) + " за неделю"
              : U.numWord(GH.store.playersOf(g.id), ["игрок", "игрока", "игроков"])) +
            "</span></span></a>"
          );
        }).join(""),
        { href: GH.pageUrl("games.html"), label: "Каталог" });
    },

    /** Кого читать */
    suggestions: function () {
      var users = GH.store.suggestions(4);
      if (!users.length) {
        return card("Игроки", "userPlus", hint(
          GH.store.db.users.length > 1
            ? "Вы уже подписаны на всех, кто здесь есть."
            : "Пока вы единственный игрок сети. Позовите друзей — они создадут свои профили."
        ));
      }
      return card("Кого читать", "userPlus",
        users.map(function (u) { return GH.render.userRow(u); }).join(""),
        { href: GH.pageUrl("explore.html") + "?tab=people", label: "Все" });
    },

    /** Друзья в сети */
    online: function () {
      var me = GH.store.me();
      if (!me) return "";
      var friends = me.following
        .map(function (id) { return GH.store.user(id); })
        .filter(function (u) { return u && u.presence !== "offline"; })
        .slice(0, 6);
      if (!friends.length) return "";
      return card("Сейчас в сети", "wifi",
        friends.map(function (u) {
          var lib = u.library.filter(function (l) { return l.status === "playing"; })[0];
          var game = lib ? GH.store.game(lib.gameId) : null;
          return (
            '<a class="search-item" href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' +
            U.avatarLive(u, "sm") +
            '<span class="grow" style="min-width:0"><span class="semi t-sm truncate" style="display:block">' +
            U.esc(u.name) + "</span>" +
            '<span class="muted t-xs truncate" style="display:block">' +
            (u.presence === "ingame" && game ? "в игре · " + U.esc(game.title)
              : u.presence === "away" ? "отошёл" : "в сети") +
            "</span></span></a>"
          );
        }).join(""));
    },

    /** Ближайшие турниры */
    tournaments: function () {
      var list = GH.store.db.tournaments
        .slice()
        .sort(function (a, b) { return a.startsAt - b.startsAt; })
        .slice(0, 3);
      if (!list.length) {
        return card("Турниры", "trophy", hint(
          "Турниров ещё нет. Соберите первый — укажите игру, формат и приз.",
          { href: GH.pageUrl("tournaments.html") + "?create=1", label: "Создать турнир", icon: "plus" }
        ));
      }
      return card("Скоро турниры", "trophy",
        list.map(function (t) {
          var g = t.gameId ? GH.store.game(t.gameId) : null;
          var days = Math.max(0, Math.ceil((t.startsAt - Date.now()) / 86400000));
          return (
            '<a class="search-item" href="' + GH.pageUrl("tournaments.html") + "?id=" + t.id + '">' +
            '<span class="tag-game__cover" style="width:34px;height:34px;font-size:17px;background:' +
            U.gradient(t.title) + '">' + (g ? g.emoji : "🏆") + "</span>" +
            '<span class="grow" style="min-width:0"><span class="semi t-sm truncate" style="display:block">' +
            U.esc(t.title) + "</span>" +
            '<span class="muted t-xs">через ' + days + " " + U.plural(days, ["день", "дня", "дней"]) + "</span></span></a>"
          );
        }).join(""),
        { href: GH.pageUrl("tournaments.html"), label: "Все" });
    },

    /** Популярные теги */
    tags: function () {
      var tags = GH.store.trendingTags(8);
      if (!tags.length) return "";
      return card("Обсуждают", "hash",
        '<div class="row wrap g6">' +
        tags.map(function (t) {
          return '<a class="chip" href="' + GH.pageUrl("search.html") + "?q=" + encodeURIComponent(t.tag) + '">' +
            U.esc(t.tag) + '<span class="muted">' + t.count + "</span></a>";
        }).join("") + "</div>");
    },

    /** Мои кланы */
    myClans: function () {
      var me = GH.store.me();
      if (!me) return "";
      if (!me.clans.length) {
        return card("Кланы", "users", hint(
          "Вы пока не в клане. Создайте свой отряд или присоединитесь к чужому.",
          { href: GH.pageUrl("clans.html") + "?create=1", label: "Создать клан", icon: "plus" }
        ));
      }
      return card("Мои кланы", "users",
        me.clans.slice(0, 4).map(function (id) {
          var c = GH.store.clan(id);
          if (!c) return "";
          return (
            '<a class="search-item" href="' + GH.pageUrl("clan.html") + "?id=" + c.id + '">' +
            '<span class="badge-icon" style="width:34px;height:34px;font-size:17px">' + c.emoji + "</span>" +
            '<span class="grow"><span class="semi t-sm">' + U.esc(c.name) + "</span><br>" +
            '<span class="muted t-xs">' + U.numWord(c.members.length, ["участник", "участника", "участников"]) +
            "</span></span></a>"
          );
        }).join(""),
        { href: GH.pageUrl("clans.html"), label: "Все" });
    },

    /** Подсказка новичку: что сделать в первую очередь */
    onboarding: function () {
      var me = GH.store.me();
      if (!me) return "";
      var steps = [
        { done: !!me.avatar, label: "Загрузить аватар", href: GH.pageUrl("profile.html") + "?u=" + me.username },
        { done: !!me.bio, label: "Написать о себе", href: GH.pageUrl("profile.html") + "?u=" + me.username },
        { done: me.library.length > 0, label: "Добавить игру в библиотеку", href: GH.pageUrl("games.html") },
        { done: GH.store.db.posts.some(function (p) { return p.authorId === me.id; }), label: "Опубликовать первый пост", href: GH.pageUrl("feed.html") + "?compose=1" },
        { done: me.clans.length > 0, label: "Вступить в клан", href: GH.pageUrl("clans.html") }
      ];
      var left = steps.filter(function (s) { return !s.done; });
      if (!left.length) return "";
      var pct = Math.round(((steps.length - left.length) / steps.length) * 100);
      return card("С чего начать", "rocket",
        '<div class="progress mb12"><div class="progress__bar" style="--w:' + pct + '%"></div></div>' +
        steps.map(function (s) {
          return (
            '<a class="search-item" href="' + s.href + '">' +
            '<span class="' + (s.done ? "accent" : "muted") + '">' +
            GH.icon(s.done ? "checkCircle" : "plus", 16) + "</span>" +
            '<span class="grow t-sm' + (s.done ? " muted" : " semi") + '">' + s.label + "</span></a>"
          );
        }).join(""));
    },

    footer: function () {
      return (
        '<div class="muted t-xs" style="padding:0 6px 20px;line-height:1.8">' +
        '<a href="' + GH.pageUrl("explore.html") + '">Исследовать</a> · ' +
        '<a href="' + GH.pageUrl("leaderboard.html") + '">Рейтинг</a> · ' +
        '<a href="' + GH.pageUrl("settings.html") + '">Настройки</a><br>' +
        "© 2026 Stremt. Данные хранятся только в этом браузере." +
        "</div>"
      );
    },

    /** Отрисовать набор блоков в правую колонку */
    mount: function (blocks) {
      var host = document.getElementById("rail");
      if (!host) return;
      host.className = "rail";
      host.innerHTML = blocks
        .map(function (name) {
          return typeof name === "function" ? name() : (rail[name] ? rail[name]() : "");
        })
        .join("") + rail.footer();
      GH.render.bindFollow(host);
    }
  });
})();
