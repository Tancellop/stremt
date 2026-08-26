/* ==========================================================================
   Stremt — список кланов и создание нового
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { q: "", filter: "all" };

  var ICONS = GH.defaults ? GH.defaults.clanIcons : ["🛡️"];

  GH.pages.clans = {
    init: function () {
      this.renderControls();
      this.renderList();

      var heroBtn = document.getElementById("create-clan-hero");
      if (heroBtn) heroBtn.addEventListener("click", function () { GH.pages.clans.createModal(); });

      if (U.qs("create")) this.createModal();

      GH.rail.mount(["myClans", "onboarding", "tournaments"]);
    },

    renderControls: function () {
      var host = document.getElementById("clans-controls");
      host.innerHTML =
        '<div class="input-icon grow" style="min-width:220px">' + GH.icon("search", 18) +
        '<input class="input" id="c-search" placeholder="Название или тег клана"></div>' +
        '<div class="btn-group">' +
        '<button data-filter="all" class="is-active">Все</button>' +
        '<button data-filter="my">Мои</button>' +
        '<button data-filter="open">Открытые</button>' +
        "</div>" +
        '<button class="btn btn--primary" id="create-clan">' + GH.icon("plus", 17) + "Создать клан</button>";

      var self = this;
      host.querySelector("#c-search").addEventListener("input", U.debounce(function () {
        state.q = this.value.trim().toLowerCase();
        self.renderList();
      }, 180));

      host.addEventListener("click", function (e) {
        var f = e.target.closest("[data-filter]");
        if (f) {
          state.filter = f.dataset.filter;
          U.$$("[data-filter]", host).forEach(function (b) { b.classList.toggle("is-active", b === f); });
          self.renderList();
          return;
        }
        if (e.target.closest("#create-clan")) self.createModal();
      });
    },

    renderList: function () {
      var me = GH.store.me();
      var host = document.getElementById("clans-list");
      var list = GH.store.db.clans.filter(function (c) {
        if (state.filter === "my" && c.members.indexOf(me.id) < 0) return false;
        if (state.filter === "open" && !c.open) return false;
        if (!state.q) return true;
        return (
          c.name.toLowerCase().indexOf(state.q) >= 0 ||
          c.tag.toLowerCase().indexOf(state.q) >= 0 ||
          c.description.toLowerCase().indexOf(state.q) >= 0
        );
      });

      if (!list.length) {
        host.className = "";
        host.innerHTML = GH.ui.empty({
          icon: "users",
          title: GH.store.db.clans.length ? "Кланов не найдено" : "Кланов ещё нет",
          text: GH.store.db.clans.length
            ? "Измените фильтр или создайте свой отряд."
            : "Создайте первый отряд: название, тег, иконка — и можно звать игроков.",
          actionLabel: "Создать клан"
        });
        var b = host.querySelector("[data-empty-action]");
        if (b) b.addEventListener("click", function () { GH.pages.clans.createModal(); });
        return;
      }

      host.className = "grid grid--3";
      host.innerHTML = list.map(function (c) { return GH.render.clanCard(c); }).join("");
    },

    createModal: function () {
      var body = U.el("div.col.g16");
      var games = GH.store.db.games;
      body.innerHTML =
        '<div class="grid grid--2" style="gap:12px">' +
        '<div class="field"><label class="field__label">Название</label>' +
        '<input class="input" id="cl-name" maxlength="32" placeholder="Ночные Дрифтеры"></div>' +
        '<div class="field"><label class="field__label">Тег</label>' +
        '<input class="input" id="cl-tag" maxlength="5" placeholder="NDR"></div></div>' +
        '<div class="field"><label class="field__label">Описание</label>' +
        '<textarea class="textarea" id="cl-desc" maxlength="200" placeholder="Кого ищете и чем занимаетесь"></textarea></div>' +
        '<div class="field"><label class="field__label">Основная игра</label>' +
        '<select class="select" id="cl-game"><option value="">Не выбрана</option>' +
        games.map(function (g) { return '<option value="' + g.id + '">' + U.esc(g.title) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="field__label">Иконка</label>' +
        '<div class="row wrap g6" id="cl-icons">' +
        ICONS.map(function (i, idx) {
          return '<button type="button" class="chip' + (idx === 0 ? " is-active" : "") +
            '" data-icon="' + i + '" style="font-size:17px">' + i + "</button>";
        }).join("") +
        "</div></div>" +
        '<label class="row g8 t-sm dim"><input type="checkbox" id="cl-open" checked> Открытый набор</label>';

      var chosen = { icon: ICONS[0] };
      body.addEventListener("click", function (e) {
        var b = e.target.closest("[data-icon]");
        if (!b) return;
        chosen.icon = b.dataset.icon;
        U.$$("#cl-icons .chip", body).forEach(function (x) { x.classList.toggle("is-active", x === b); });
      });

      GH.ui.modal({
        title: "Создать клан",
        body: body,
        actions: [
          { label: "Отмена", variant: "ghost" },
          {
            label: "Создать", variant: "primary", onClick: function () {
              var name = body.querySelector("#cl-name").value.trim();
              if (name.length < 3) {
                GH.ui.toast("Название от 3 символов", "warn");
                return false;
              }
              var clan = GH.store.createClan({
                name: name,
                tag: body.querySelector("#cl-tag").value.trim(),
                description: body.querySelector("#cl-desc").value.trim(),
                gameId: body.querySelector("#cl-game").value || null,
                emoji: chosen.icon,
                open: body.querySelector("#cl-open").checked
              });
              GH.ui.toast("Клан создан!", "ok");
              location.href = GH.pageUrl("clan.html") + "?id=" + clan.id;
            }
          }
        ]
      });
    }
  };
})();
