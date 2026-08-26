/* ==========================================================================
   Stremt — каталог игр.
   Каталог пополняют сами игроки: поиск идёт по открытым базам FreeToGame и
   CheapShark, найденная игра копируется в локальный каталог вместе с
   обложкой и описанием. Есть и ручное добавление.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = {
    q: "",
    genre: "all",
    platform: "all",
    sort: "added",
    onlyLibrary: false,
    view: "grid"
  };

  GH.pages.games = {
    init: function () {
      state.q = U.qs("q", "") || "";
      state.genre = U.qs("genre", "all");

      this.renderFilters();
      this.renderList();

      document.getElementById("add-game").addEventListener("click", function () {
        GH.pages.games.addModal();
      });

      if (U.qs("add")) this.addModal();

      GH.rail.mount(["onboarding", "trending", "myClans"]);
    },

    /* ------------------------------------------------------- Фильтры ---- */
    genres: function () {
      var set = {};
      GH.store.db.games.forEach(function (g) {
        g.genre.forEach(function (x) { set[x] = (set[x] || 0) + 1; });
      });
      return Object.keys(set).sort();
    },

    platforms: function () {
      var set = {};
      GH.store.db.games.forEach(function (g) {
        g.platforms.forEach(function (x) { set[x] = 1; });
      });
      return Object.keys(set);
    },

    renderFilters: function () {
      var host = document.getElementById("toolbar");
      var hasGames = GH.store.db.games.length > 0;
      if (!hasGames) {
        host.style.display = "none";
        document.getElementById("genre-chips").style.display = "none";
        return;
      }
      host.style.display = "";
      document.getElementById("genre-chips").style.display = "";

      host.innerHTML =
        '<div class="input-icon grow" style="min-width:220px">' + GH.icon("search", 18) +
        '<input class="input" id="g-search" placeholder="Название, жанр, студия…" value="' + U.esc(state.q) + '"></div>' +
        '<select class="select" id="g-sort" style="max-width:200px">' +
        '<option value="added">Недавно добавленные</option>' +
        '<option value="rating">По оценке игроков</option>' +
        '<option value="players">По числу игроков</option>' +
        '<option value="year">Сначала новые</option>' +
        '<option value="title">По алфавиту</option>' +
        "</select>" +
        '<select class="select" id="g-platform" style="max-width:160px">' +
        '<option value="all">Все платформы</option>' +
        this.platforms().map(function (p) { return '<option value="' + U.esc(p) + '">' + U.esc(p) + "</option>"; }).join("") +
        "</select>" +
        '<button class="chip" id="g-lib">' + GH.icon("bookmark", 14) + "Моя библиотека</button>" +
        '<div class="btn-group" id="g-view">' +
        '<button data-view="grid" class="is-active">' + GH.icon("grid", 15) + "</button>" +
        '<button data-view="list">' + GH.icon("list", 15) + "</button>" +
        "</div>";

      var chips = document.getElementById("genre-chips");
      chips.innerHTML =
        '<button class="chip' + (state.genre === "all" ? " is-active" : "") + '" data-genre="all">Все жанры</button>' +
        this.genres().map(function (g) {
          return '<button class="chip' + (state.genre === g ? " is-active" : "") + '" data-genre="' +
            U.esc(g) + '">' + U.esc(g) + "</button>";
        }).join("");

      var self = this;
      host.querySelector("#g-search").addEventListener("input", U.debounce(function () {
        state.q = this.value.trim();
        U.setQs({ q: state.q }, true);
        self.renderList();
      }, 200));
      host.querySelector("#g-sort").value = state.sort;
      host.querySelector("#g-sort").addEventListener("change", function () {
        state.sort = this.value;
        self.renderList();
      });
      host.querySelector("#g-platform").addEventListener("change", function () {
        state.platform = this.value;
        self.renderList();
      });
      host.querySelector("#g-lib").addEventListener("click", function () {
        state.onlyLibrary = !state.onlyLibrary;
        this.classList.toggle("is-active", state.onlyLibrary);
        self.renderList();
      });
      host.querySelector("#g-view").addEventListener("click", function (e) {
        var b = e.target.closest("[data-view]");
        if (!b) return;
        state.view = b.dataset.view;
        U.$$("#g-view button", host).forEach(function (x) { x.classList.toggle("is-active", x === b); });
        self.renderList();
      });
      chips.addEventListener("click", function (e) {
        var b = e.target.closest("[data-genre]");
        if (!b) return;
        state.genre = b.dataset.genre;
        U.setQs({ genre: state.genre === "all" ? null : state.genre }, true);
        U.$$(".chip", chips).forEach(function (c) { c.classList.toggle("is-active", c === b); });
        self.renderList();
      });
    },

    filtered: function () {
      var me = GH.store.me();
      var q = state.q.toLowerCase();
      var list = GH.store.db.games.filter(function (g) {
        if (state.genre !== "all" && g.genre.indexOf(state.genre) < 0) return false;
        if (state.platform !== "all" && g.platforms.indexOf(state.platform) < 0) return false;
        if (state.onlyLibrary && me && !me.library.some(function (l) { return l.gameId === g.id; })) return false;
        if (!q) return true;
        return (
          g.title.toLowerCase().indexOf(q) >= 0 ||
          (g.developer || "").toLowerCase().indexOf(q) >= 0 ||
          g.genre.join(" ").toLowerCase().indexOf(q) >= 0
        );
      });

      var sorters = {
        added: function (a, b) { return b.addedAt - a.addedAt; },
        rating: function (a, b) { return b.rating - a.rating; },
        players: function (a, b) { return GH.store.playersOf(b.id) - GH.store.playersOf(a.id); },
        year: function (a, b) { return (b.year || 0) - (a.year || 0); },
        title: function (a, b) { return a.title.localeCompare(b.title); }
      };
      return list.sort(sorters[state.sort] || sorters.added);
    },

    /* -------------------------------------------------------- Список ---- */
    renderList: function () {
      var host = document.getElementById("games-list");
      var count = document.getElementById("games-count");
      var total = GH.store.db.games.length;

      if (!total) {
        if (count) count.textContent = "каталог пока пуст";
        host.className = "";
        host.innerHTML =
          '<div class="catalog-empty">' +
          '<div class="empty__icon" style="margin-bottom:12px">' + GH.icon("gamepad", 26) + "</div>" +
          '<h4 class="display">Здесь пока нет игр</h4>' +
          '<p class="muted t-sm" style="max-width:480px;margin:8px auto 18px">' +
          "Найдите игру в открытых каталогах — обложка, жанр, описание и скриншоты " +
          "подтянутся сами. Можно и завести карточку вручную." +
          "</p>" +
          '<button class="btn btn--primary" data-empty-action>' + GH.icon("plus", 16) + "Добавить игру</button>" +
          "</div>";
        host.querySelector("[data-empty-action]")
          .addEventListener("click", function () { GH.pages.games.addModal(); });
        return;
      }

      var list = this.filtered();
      if (count) count.textContent = U.numWord(list.length, ["игра", "игры", "игр"]);

      if (!list.length) {
        host.className = "";
        host.innerHTML = GH.ui.empty({
          icon: "gamepad",
          title: "Ничего не нашлось",
          text: "Измените фильтры или добавьте новую игру в каталог."
        });
        return;
      }

      if (state.view === "grid") {
        host.className = "grid grid--auto";
        host.innerHTML = list.map(function (g) { return GH.render.gameCard(g); }).join("");
      } else {
        host.className = "col g8";
        var me = GH.store.me();
        host.innerHTML = list.map(function (g) {
          var lib = me && me.library.find(function (l) { return l.gameId === g.id; });
          return (
            '<a class="library-row" href="' + GH.pageUrl("game.html") + "?id=" + g.id + '">' +
            GH.render.gameThumb(g, 52) +
            '<span class="grow" style="min-width:0">' +
            '<span class="semi">' + U.esc(g.title) +
            (g.year ? ' <span class="muted t-sm">' + g.year + "</span>" : "") + "</span>" +
            '<span class="muted t-sm truncate" style="display:block">' + U.esc(g.description || "Без описания") + "</span>" +
            '<span class="row g6 wrap mt4">' +
            g.genre.map(function (x) { return '<span class="chip chip--sm">' + U.esc(x) + "</span>"; }).join("") +
            "</span></span>" +
            '<span class="col" style="text-align:right;flex-shrink:0">' +
            (g.votes
              ? '<span class="rating">' + GH.icon("star", 14) + g.rating.toFixed(1) + "</span>"
              : '<span class="muted t-xs">без оценок</span>') +
            '<span class="muted t-xs">' + U.numWord(GH.store.playersOf(g.id), ["игрок", "игрока", "игроков"]) + "</span>" +
            (lib ? '<span class="chip chip--accent chip--sm mt4">В библиотеке</span>' : "") +
            "</span></a>"
          );
        }).join("");
      }
    },

    /* --------------------------------------------- Добавление игры ------ */
    addModal: function () {
      var self = this;
      var body = U.el("div.col.g16");
      body.innerHTML =
        '<div class="btn-group" id="add-tabs" style="align-self:flex-start">' +
        '<button data-tab="search" class="is-active">Поиск в каталогах</button>' +
        '<button data-tab="manual">Вручную</button>' +
        "</div>" +
        '<div id="add-body"></div>';

      var modal = GH.ui.modal({ title: "Добавить игру", wide: true, body: body });

      body.querySelector("#add-tabs").addEventListener("click", function (e) {
        var b = e.target.closest("[data-tab]");
        if (!b) return;
        U.$$("#add-tabs button", body).forEach(function (x) { x.classList.toggle("is-active", x === b); });
        if (b.dataset.tab === "search") self.renderSearchTab(body, modal);
        else self.renderManualTab(body, modal);
      });

      this.renderSearchTab(body, modal);
    },

    renderSearchTab: function (body, modal) {
      var self = this;
      var host = body.querySelector("#add-body");
      host.innerHTML =
        '<div class="input-icon mb12">' + GH.icon("search", 18) +
        '<input class="input" id="api-q" placeholder="Например: Warframe, Destiny, Apex…" autocomplete="off"></div>' +
        '<div class="api-results" id="api-results"></div>';

      var input = host.querySelector("#api-q");
      var results = host.querySelector("#api-results");

      function run(query) {
        results.innerHTML = '<div class="row g10 muted t-sm" style="padding:14px">' +
          '<span class="spinner"></span> Ищем в открытых каталогах…</div>';
        GH.gamesApi.search(query).then(function (items) {
          if (!items.length) {
            results.innerHTML = GH.ui.empty({
              icon: "search",
              title: GH.gamesApi.available ? "Ничего не нашлось" : "Каталог недоступен",
              text: GH.gamesApi.available
                ? "Попробуйте другое написание или добавьте игру вручную."
                : "Нет соединения с внешним каталогом. Игру можно завести вручную."
            });
            return;
          }
          results.innerHTML = items.map(function (it, i) {
            var known = GH.store.game("g_" + it.source + "_" + it.sourceId);
            return (
              '<div class="api-game" data-i="' + i + '">' +
              (it.thumb
                ? '<img class="api-game__thumb" src="' + it.thumb + '" alt="" loading="lazy" onerror="this.remove()">'
                : '<span class="api-game__thumb center" style="font-size:22px">🎮</span>') +
              '<span class="grow" style="min-width:0">' +
              '<span class="semi truncate" style="display:block">' + U.esc(it.title) + "</span>" +
              '<span class="muted t-xs truncate" style="display:block">' +
              U.esc([it.genre.join(", "), it.developer, it.year].filter(Boolean).join(" · ") || "—") + "</span>" +
              '<span class="api-source' + (it.free ? " api-source--free" : "") + ' mt4">' +
              (it.free ? "free-to-play" : "магазины") + "</span></span>" +
              (known
                ? '<span class="chip chip--accent chip--sm">Уже в каталоге</span>'
                : '<button class="btn btn--soft btn--sm" data-add="' + i + '">' +
                  GH.icon("plus", 14) + "Добавить</button>") +
              "</div>"
            );
          }).join("");

          results.onclick = function (e) {
            var btn = e.target.closest("[data-add]");
            if (!btn) return;
            var item = items[Number(btn.dataset.add)];
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner"></span>';
            GH.gamesApi.details(item).then(function (full) {
              var game = GH.store.addGame(GH.gamesApi.toGame(full));
              GH.ui.toast("«" + game.title + "» добавлена в каталог", "ok");
              modal.close();
              self.renderFilters();
              self.renderList();
              GH.rail.mount(["onboarding", "trending", "myClans"]);
              GH.ui.confirm({
                title: "Добавить в свою библиотеку?",
                text: "Игра появится в вашем профиле со статусом «Играю».",
                okLabel: "Добавить"
              }).then(function (ok) {
                if (!ok) return;
                GH.store.setLibrary(game.id, "playing");
                GH.ui.toast("Добавлено в библиотеку", "ok", 1800);
                self.renderList();
              });
            });
          };
        });
      }

      input.addEventListener("input", U.debounce(function () {
        run(this.value.trim());
      }, 350));
      input.focus();
      run("");
    },

    renderManualTab: function (body, modal) {
      var self = this;
      var host = body.querySelector("#add-body");
      var picked = { cover: null };

      host.innerHTML =
        '<div class="grid grid--2" style="gap:12px">' +
        '<div class="field"><label class="field__label">Название *</label>' +
        '<input class="input" id="m-title" maxlength="60" placeholder="Название игры"></div>' +
        '<div class="field"><label class="field__label">Студия</label>' +
        '<input class="input" id="m-dev" maxlength="40" placeholder="Разработчик"></div>' +
        '<div class="field"><label class="field__label">Жанры (через запятую)</label>' +
        '<input class="input" id="m-genre" maxlength="60" placeholder="Шутер, Кооп"></div>' +
        '<div class="field"><label class="field__label">Платформы</label>' +
        '<input class="input" id="m-platform" maxlength="60" placeholder="PC, PS5"></div>' +
        '<div class="field"><label class="field__label">Год</label>' +
        '<input class="input" id="m-year" type="number" min="1970" max="2100" placeholder="2025"></div>' +
        '<div class="field"><label class="field__label">Эмодзи-обложка</label>' +
        '<input class="input" id="m-emoji" maxlength="4" placeholder="🎮"></div>' +
        "</div>" +
        '<div class="field mt12"><label class="field__label">Описание</label>' +
        '<textarea class="textarea" id="m-desc" maxlength="400" placeholder="Пара слов об игре"></textarea></div>' +
        '<div class="field mt12"><label class="field__label">Обложка</label>' +
        '<div id="m-cover"></div></div>' +
        '<button class="btn btn--primary btn--block mt12" id="m-save">Добавить в каталог</button>';

      function renderCover() {
        var box = host.querySelector("#m-cover");
        box.innerHTML = picked.cover
          ? '<div class="upload-preview"><img src="' + picked.cover + '" alt="">' +
            '<span class="upload-preview__meta">своя обложка</span>' +
            '<button class="icon-btn icon-btn--sm" id="m-cover-clear" style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,.5);color:#fff">' +
            GH.icon("x", 14) + "</button></div>"
          : '<button class="dropzone" id="m-cover-pick" type="button">' + GH.icon("image", 22) +
            "<span>Загрузить картинку с устройства</span>" +
            '<span class="t-xs">или оставьте пустым — используем эмодзи</span></button>';
      }
      renderCover();

      host.addEventListener("click", function (e) {
        if (e.target.closest("#m-cover-pick")) {
          GH.media.pickImage("game").then(function (img) {
            if (!img) return;
            picked.cover = img.src;
            renderCover();
          });
          return;
        }
        if (e.target.closest("#m-cover-clear")) {
          picked.cover = null;
          renderCover();
          return;
        }
        if (e.target.closest("#m-save")) {
          var title = host.querySelector("#m-title").value.trim();
          if (title.length < 2) {
            GH.ui.toast("Укажите название игры", "warn");
            return;
          }
          var game = GH.store.addGame(GH.gamesApi.manualGame({
            title: title,
            developer: host.querySelector("#m-dev").value.trim(),
            genre: host.querySelector("#m-genre").value.trim(),
            platforms: host.querySelector("#m-platform").value.trim(),
            year: host.querySelector("#m-year").value.trim(),
            emoji: host.querySelector("#m-emoji").value.trim() || "🎮",
            description: host.querySelector("#m-desc").value.trim(),
            cover: picked.cover
          }));
          GH.ui.toast("«" + game.title + "» добавлена", "ok");
          modal.close();
          self.renderFilters();
          self.renderList();
        }
      });
    }
  };
})();
