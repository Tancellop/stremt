/* ==========================================================================
   Stremt — закладки
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { q: "" };

  GH.pages.bookmarks = {
    init: function () {
      var self = this;
      document.getElementById("b-search").addEventListener("input", U.debounce(function () {
        state.q = this.value.trim().toLowerCase();
        self.render();
      }, 180));

      document.getElementById("b-clear").addEventListener("click", function () {
        GH.ui.confirm({
          title: "Очистить закладки?",
          text: "Сохранённые публикации будут убраны из списка. Сами посты останутся на месте.",
          okLabel: "Очистить", danger: true
        }).then(function (ok) {
          if (!ok) return;
          GH.store.me().saved = [];
          GH.store.commit("post:save");
          self.render();
          GH.ui.toast("Закладки очищены", "ok");
        });
      });

      this.render();
      GH.rail.mount(["trending", "suggestions", "tags"]);
    },

    render: function () {
      var me = GH.store.me();
      var host = document.getElementById("b-list");
      var posts = me.saved
        .map(function (id) { return GH.store.post(id); })
        .filter(function (p) {
          if (!p) return false;
          if (!state.q) return true;
          return p.text.toLowerCase().indexOf(state.q) >= 0;
        });

      var count = document.getElementById("b-count");
      if (count) count.textContent = U.numWord(posts.length, ["публикация", "публикации", "публикаций"]);

      if (!posts.length) {
        host.className = "";
        host.innerHTML = GH.ui.empty({
          icon: "bookmark",
          title: state.q ? "Ничего не найдено" : "Закладок пока нет",
          text: "Нажмите на иконку закладки под постом, чтобы сохранить его.",
          actionLabel: state.q ? null : "Перейти в ленту"
        });
        var b = host.querySelector("[data-empty-action]");
        if (b) b.addEventListener("click", function () { location.href = GH.pageUrl("feed.html"); });
        return;
      }

      host.className = "feed-col";
      host.innerHTML = posts.map(function (p) { return GH.render.post(p); }).join("");
      GH.render.bindPosts(host, function () { GH.pages.bookmarks.render(); });
    }
  };
})();
