/* ==========================================================================
   Stremt — главная (лендинг). Показывает реальное состояние сети:
   пока в ней никого нет, честно об этом говорит.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  GH.pages.landing = {
    init: function () {
      GH.store.init();
      GH.layout.applyPrefs();

      this.renderNav();
      this.renderStats();
      this.renderTopPlayers();
      this.renderShowcase();
      this.bind();
      this.animateCounters();
    },

    renderNav: function () {
      var me = GH.store.me();
      var host = document.getElementById("landing-actions");
      host.innerHTML =
        '<button class="icon-btn" id="theme-toggle" title="Тема"></button>' +
        (me
          ? '<a class="btn btn--ghost btn--sm" href="html/feed.html">Открыть ленту</a>' +
            '<a class="btn btn--primary btn--sm" href="html/profile.html?u=' + encodeURIComponent(me.username) + '">' +
            U.esc(me.name.split(" ")[0]) + "</a>"
          : '<a class="btn btn--ghost btn--sm" href="html/auth.html">Войти</a>' +
            '<a class="btn btn--primary btn--sm" href="html/auth.html?mode=register">Создать аккаунт</a>');
      GH.layout.syncThemeButton();
      document.getElementById("theme-toggle")
        .addEventListener("click", function () { GH.layout.toggleTheme(); });
    },

    renderStats: function () {
      var db = GH.store.db;
      var data = [
        { value: db.users.length, label: U.plural(db.users.length, ["игрок", "игрока", "игроков"]) },
        { value: db.games.length, label: U.plural(db.games.length, ["игра в каталоге", "игры в каталоге", "игр в каталоге"]) },
        { value: db.posts.length, label: U.plural(db.posts.length, ["публикация", "публикации", "публикаций"]) },
        { value: db.clans.length, label: U.plural(db.clans.length, ["клан", "клана", "кланов"]) }
      ];
      document.getElementById("metrics").innerHTML = data.map(function (d) {
        return (
          '<div class="stat-block" style="align-items:center;text-align:center">' +
          '<span class="stat-block__value" data-count="' + d.value + '">0</span>' +
          '<span class="stat-block__label">' + d.label + "</span></div>"
        );
      }).join("");
    },

    renderTopPlayers: function () {
      var host = document.getElementById("top-players");
      var top = GH.store.leaderboard("xp").slice(0, 5);
      if (!top.length) {
        host.innerHTML =
          '<p class="muted t-sm">В сети пока нет ни одного игрока. Станьте первым — ' +
          'аккаунт создаётся без почты и подтверждений.</p>' +
          '<a class="btn btn--soft btn--sm mt12" href="html/auth.html?mode=register">Создать профиль</a>';
        return;
      }
      host.innerHTML = top.map(function (r, i) {
        var u = r.user;
        return (
          '<a class="search-item" href="html/profile.html?u=' + encodeURIComponent(u.username) + '">' +
          '<span class="rank-cell' + (i < 3 ? " top-" + (i + 1) : "") + '" style="width:26px">' + (i + 1) + "</span>" +
          U.avatar(u, "sm") +
          '<span class="grow"><span class="semi t-sm">' + U.esc(u.name) + "</span><br>" +
          '<span class="muted t-xs">' + r.level + " уровень · " + U.formatNum(r.xp) + " XP</span></span>" +
          '<span class="chip chip--sm">' + U.formatNum(r.followers) + "</span></a>"
        );
      }).join("");
    },

    renderShowcase: function () {
      var host = document.getElementById("showcase");
      var games = GH.store.db.games.slice(0, 6);
      if (!games.length) {
        host.className = "";
        host.innerHTML =
          '<div class="catalog-empty" style="border:2px dashed var(--line-strong);border-radius:var(--r-lg);padding:40px 20px;text-align:center">' +
          '<div class="empty__icon" style="margin:0 auto 12px">' + GH.icon("gamepad", 26) + "</div>" +
          '<h4 class="display">Каталог пока пуст</h4>' +
          '<p class="muted t-sm" style="max-width:460px;margin:6px auto 16px">' +
          "Игры добавляют сами участники: поиск идёт по открытым каталогам FreeToGame и CheapShark, " +
          "обложка и описание подтягиваются автоматически.</p>" +
          '<a class="btn btn--soft btn--sm" href="html/games.html">Добавить первую игру</a></div>';
        return;
      }
      host.className = "grid grid--auto";
      host.innerHTML = games.map(function (g) { return GH.render.gameCard(g); }).join("");
    },

    bind: function () {
      U.$$('a[href^="#"]').forEach(function (a) {
        a.addEventListener("click", function (e) {
          var target = document.querySelector(a.getAttribute("href"));
          if (!target) return;
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth" });
        });
      });
    },

    animateCounters: function () {
      var els = U.$$("[data-count]");
      var run = function (el) {
        var target = Number(el.dataset.count);
        if (!target) { el.textContent = "0"; return; }
        var start = performance.now();
        var dur = 1200;
        function frame(now) {
          var t = Math.min(1, (now - start) / dur);
          el.textContent = U.formatNum(Math.round(target * (1 - Math.pow(1 - t, 3))));
          if (t < 1) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      };

      if (!("IntersectionObserver" in window)) {
        els.forEach(run);
        return;
      }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            run(e.target);
            io.unobserve(e.target);
          }
        });
      }, { threshold: 0.4 });
      els.forEach(function (el) { io.observe(el); });
    }
  };
})();
