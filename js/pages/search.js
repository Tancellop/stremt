/* ==========================================================================
   Stremt — страница результатов поиска
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { q: "", tab: "all" };

  GH.pages.search = {
    init: function () {
      state.q = U.qs("q", "") || "";
      state.tab = U.qs("tab", "all");

      var input = document.getElementById("s-input");
      input.value = state.q;
      input.addEventListener("input", U.debounce(function () {
        state.q = this.value.trim();
        U.setQs({ q: state.q }, true);
        GH.pages.search.render();
      }, 220));
      input.focus();

      this.render();
      GH.rail.mount(["trending", "tags", "suggestions"]);
    },

    results: function () {
      return GH.store.search(state.q);
    },

    render: function () {
      var res = this.results();
      var total = res.users.length + res.games.length + res.clans.length + res.posts.length;

      document.getElementById("s-summary").innerHTML = state.q
        ? U.numWord(total, ["результат", "результата", "результатов"]) + " по запросу «" + U.esc(state.q) + "»"
        : "Введите запрос: ник, игра, клан или слово из поста";

      var tabs = [
        { id: "all", label: "Всё", count: total },
        { id: "users", label: "Игроки", count: res.users.length },
        { id: "games", label: "Игры", count: res.games.length },
        { id: "clans", label: "Кланы", count: res.clans.length },
        { id: "posts", label: "Публикации", count: res.posts.length }
      ];
      var tabHost = document.getElementById("s-tabs");
      tabHost.innerHTML = tabs.map(function (t) {
        return '<button class="tab' + (t.id === state.tab ? " is-active" : "") + '" data-tab="' + t.id + '">' +
          t.label + '<span class="tab__count">' + t.count + "</span></button>";
      }).join("");

      if (!tabHost.dataset.bound) {
        tabHost.dataset.bound = "1";
        tabHost.addEventListener("click", function (e) {
          var b = e.target.closest("[data-tab]");
          if (!b) return;
          state.tab = b.dataset.tab;
          U.setQs({ tab: state.tab }, true);
          GH.pages.search.render();
        });
      }

      var old = document.getElementById("s-body");
      var host = old.cloneNode(false);
      old.parentNode.replaceChild(host, old);

      if (!state.q) {
        host.innerHTML = GH.ui.empty({ icon: "search", title: "Начните вводить запрос", text: "" });
        return;
      }
      if (!total) {
        host.innerHTML = GH.ui.empty({
          icon: "search", title: "Ничего не найдено",
          text: "Проверьте раскладку или попробуйте другое слово."
        });
        return;
      }

      var html = "";
      var t = state.tab;

      if ((t === "all" || t === "users") && res.users.length) {
        html += section("Игроки", '<div class="card card--pad">' +
          res.users.slice(0, t === "all" ? 4 : 100).map(function (u) {
            return GH.render.userRow(u);
          }).join("") + "</div>");
      }

      if ((t === "all" || t === "games") && res.games.length) {
        html += section("Игры", '<div class="grid grid--auto">' +
          res.games.slice(0, t === "all" ? 4 : 100).map(function (g) {
            return GH.render.gameCard(g);
          }).join("") + "</div>");
      }

      if ((t === "all" || t === "clans") && res.clans.length) {
        html += section("Кланы", '<div class="grid grid--2">' +
          res.clans.slice(0, t === "all" ? 2 : 100).map(function (c) {
            return GH.render.clanCard(c);
          }).join("") + "</div>");
      }

      if ((t === "all" || t === "posts") && res.posts.length) {
        html += section("Публикации", '<div class="feed-col" id="s-posts">' +
          res.posts.slice(0, t === "all" ? 3 : 60).map(function (p) {
            return GH.render.post(p);
          }).join("") + "</div>");
      }

      host.innerHTML = html;
      GH.render.bindFollow(host);
      var posts = host.querySelector("#s-posts");
      if (posts) GH.render.bindPosts(posts);

      function section(title, inner) {
        return '<h4 class="display mt24 mb12">' + title + "</h4>" + inner;
      }
    }
  };
})();
