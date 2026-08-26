/* ==========================================================================
   Stremt — рейтинг игроков
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { sort: "xp", scope: "all", q: "" };

  var COLUMNS = [
    { key: "xp", label: "XP" },
    { key: "level", label: "Уровень" },
    { key: "followers", label: "Подписчики" },
    { key: "posts", label: "Посты" },
    { key: "likes", label: "Лайки" },
    { key: "hours", label: "Часы" },
    { key: "badges", label: "Награды" }
  ];

  GH.pages.leaderboard = {
    init: function () {
      this.renderControls();
      this.render();
      GH.rail.mount(["trending", "tournaments", "suggestions"]);
    },

    rows: function () {
      var me = GH.store.me();
      var rows = GH.store.leaderboard(state.sort);
      if (state.scope === "following") {
        rows = rows.filter(function (r) {
          return me.following.indexOf(r.user.id) >= 0 || r.user.id === me.id;
        });
      } else if (state.scope === "clan") {
        var ids = {};
        me.clans.forEach(function (cid) {
          var c = GH.store.clan(cid);
          if (c) c.members.forEach(function (m) { ids[m] = 1; });
        });
        rows = rows.filter(function (r) { return ids[r.user.id]; });
      }
      if (state.q) {
        var q = state.q.toLowerCase();
        rows = rows.filter(function (r) {
          return r.user.name.toLowerCase().indexOf(q) >= 0 || r.user.username.toLowerCase().indexOf(q) >= 0;
        });
      }
      return rows;
    },

    renderControls: function () {
      var host = document.getElementById("lb-controls");
      host.innerHTML =
        '<div class="btn-group">' +
        '<button data-scope="all" class="is-active">Все</button>' +
        '<button data-scope="following">Подписки</button>' +
        '<button data-scope="clan">Мой клан</button>' +
        "</div>" +
        '<div class="input-icon grow" style="min-width:200px;max-width:280px">' + GH.icon("search", 18) +
        '<input class="input" id="lb-search" placeholder="Найти игрока"></div>' +
        '<select class="select" id="lb-sort" style="max-width:190px">' +
        COLUMNS.map(function (c) {
          return '<option value="' + c.key + '">Сортировка: ' + c.label + "</option>";
        }).join("") +
        "</select>";

      var self = this;
      host.addEventListener("click", function (e) {
        var b = e.target.closest("[data-scope]");
        if (!b) return;
        state.scope = b.dataset.scope;
        U.$$("[data-scope]", host).forEach(function (x) { x.classList.toggle("is-active", x === b); });
        self.render();
      });
      host.querySelector("#lb-search").addEventListener("input", U.debounce(function () {
        state.q = this.value.trim();
        self.render();
      }, 180));
      var sortSel = host.querySelector("#lb-sort");
      /* На телефоне колонки таблицы скрыты, и этот список — единственный
         способ сменить показатель, поэтому он обязан показывать текущий */
      sortSel.value = state.sort;
      sortSel.addEventListener("change", function () {
        state.sort = this.value;
        self.render();
      });
    },

    render: function () {
      var rows = this.rows();
      var me = GH.store.me();

      /* Пьедестал */
      var podium = document.getElementById("lb-podium");
      var top3 = rows.slice(0, 3);
      podium.style.display = top3.length === 3 ? "" : "none";
      podium.innerHTML = top3.length === 3
        ? top3.map(function (r, i) {
          var u = r.user;
          return (
            '<div class="podium__slot podium__slot--' + (i + 1) + '">' +
            '<div class="podium__rank">' + (i + 1) + "</div>" +
            '<a href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' +
            U.avatarLive(u, i === 0 ? "xl" : "lg", { ring: i === 0 }) + "</a>" +
            '<div><div class="semi">' + U.esc(u.name) + "</div>" +
            '<div class="muted t-xs">@' + U.esc(u.username) + "</div></div>" +
            '<div class="level-pill">' + GH.icon("zap", 11) + r.level + " ур.</div>" +
            '<div class="bold">' + U.formatNum(r[state.sort]) + " " +
            COLUMNS.filter(function (c) { return c.key === state.sort; })[0].label + "</div>" +
            (i === 0 ? '<div class="gold">' + GH.icon("crown", 20) + "</div>" : "") +
            "</div>"
          );
        }).join("")
        : "";

      /* Таблица */
      var host = document.getElementById("lb-table");
      if (!rows.length) {
        host.innerHTML = GH.ui.empty({
          icon: "chart",
          title: GH.store.db.users.length > 1 ? "Никого не нашлось" : "В рейтинге только вы",
          text: GH.store.db.users.length > 1
            ? "Измените фильтр или поисковый запрос."
            : "Опыт начисляется за посты, отзывы, турниры и общение — начните с первого поста."
        });
        return;
      }

      host.innerHTML =
        '<table class="lb-table"><thead><tr><th>#</th><th>Игрок</th>' +
        COLUMNS.map(function (c) {
          return '<th data-sort="' + c.key + '"' +
            (state.sort === c.key ? ' class="is-sorted"' : "") + ">" + c.label +
            (state.sort === c.key ? " " + GH.icon("chevronDown", 12) : "") + "</th>";
        }).join("") +
        "</tr></thead><tbody>" +
        rows.map(function (r, i) {
          var u = r.user;
          return (
            "<tr" + (me && u.id === me.id ? ' class="is-me"' : "") + ">" +
            '<td class="rank-cell' + (i < 3 ? " top-" + (i + 1) : "") + '">' + (i + 1) + "</td>" +
            '<td><a class="row g10" href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' +
            U.avatarLive(u, "sm") +
            '<span><span class="semi">' + U.esc(u.name) + "</span>" +
            (u.verified ? '<span class="verified">' + GH.icon("checkCircle", 12) + "</span>" : "") +
            '<br><span class="muted t-xs">@' + U.esc(u.username) + "</span></span></a></td>" +
            COLUMNS.map(function (c) {
              return '<td class="mono' + (state.sort === c.key ? " bold accent is-sorted" : "") + '">' +
                U.formatNum(r[c.key]) + "</td>";
            }).join("") +
            "</tr>"
          );
        }).join("") +
        "</tbody></table>";

      if (host.dataset.bound) return;
      host.dataset.bound = "1";
      host.addEventListener("click", function (e) {
        var th = e.target.closest("[data-sort]");
        if (!th) return;
        state.sort = th.dataset.sort;
        document.getElementById("lb-sort").value = state.sort;
        GH.pages.leaderboard.render();
      });
    }
  };
})();
