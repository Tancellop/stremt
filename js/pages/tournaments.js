/* ==========================================================================
   Stremt — турниры. Их создают сами игроки: формат, слоты, приз и дата.
   Сетка строится автоматически по составу участников.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { filter: "upcoming", timer: null };

  var FORMATS = [
    "1×1, single elimination",
    "1×1, double elimination",
    "2×2, single elimination",
    "5×5, best of 3",
    "Швейцарская система",
    "Круговой турнир"
  ];

  GH.pages.tournaments = {
    init: function () {
      this.renderControls();
      this.renderList();

      document.getElementById("create-tournament")
        .addEventListener("click", function () { GH.pages.tournaments.createModal(); });

      if (U.qs("create")) this.createModal();

      var id = U.qs("id");
      if (id) {
        var t = GH.store.tournament(id);
        if (t) this.detail(t);
      }

      GH.rail.mount(["onboarding", "trending", "myClans"]);

      state.timer = setInterval(function () {
        U.$$("[data-countdown]").forEach(function (el) {
          GH.pages.tournaments.tickCountdown(el);
        });
      }, 1000);
    },

    renderControls: function () {
      var host = document.getElementById("t-controls");
      host.innerHTML =
        '<div class="btn-group">' +
        '<button data-filter="upcoming" class="is-active">Ближайшие</button>' +
        '<button data-filter="my">Мои</button>' +
        '<button data-filter="all">Все</button>' +
        "</div>";
      var self = this;
      host.addEventListener("click", function (e) {
        var b = e.target.closest("[data-filter]");
        if (!b) return;
        state.filter = b.dataset.filter;
        U.$$("[data-filter]", host).forEach(function (x) { x.classList.toggle("is-active", x === b); });
        self.renderList();
      });
    },

    /* -------------------------------------------------------- Список ---- */
    renderList: function () {
      var me = GH.store.me();
      var host = document.getElementById("t-list");
      var all = GH.store.db.tournaments.slice().sort(function (a, b) { return a.startsAt - b.startsAt; });

      if (!all.length) {
        host.className = "";
        host.innerHTML = GH.ui.empty({
          icon: "trophy",
          title: "Турниров пока нет",
          text: "Соберите первый: выберите игру, формат и число слотов — регистрация откроется сразу.",
          actionLabel: "Создать турнир"
        });
        host.querySelector("[data-empty-action]")
          .addEventListener("click", function () { GH.pages.tournaments.createModal(); });
        return;
      }

      var list = all;
      if (state.filter === "my") {
        list = all.filter(function (t) {
          return t.participants.indexOf(me.id) >= 0 || t.ownerId === me.id;
        });
      } else if (state.filter === "upcoming") {
        list = all.filter(function (t) { return t.startsAt > Date.now(); });
      }

      if (!list.length) {
        host.className = "";
        host.innerHTML = GH.ui.empty({
          icon: "trophy",
          title: state.filter === "my" ? "Вы пока никуда не записались" : "Ближайших турниров нет",
          text: "Загляните во вкладку «Все» или создайте свой турнир."
        });
        return;
      }

      host.className = "grid grid--2";
      host.innerHTML = list.map(function (t) {
        var g = t.gameId ? GH.store.game(t.gameId) : null;
        var joined = t.participants.indexOf(me.id) >= 0;
        var full = t.participants.length >= t.slots;
        var owner = GH.store.user(t.ownerId);
        return (
          '<div class="tournament-card" data-t="' + t.id + '">' +
          '<div class="tournament-card__art" style="--art-grad:' + U.gradient(t.title) + '">' +
          (g ? g.emoji : "🏆") +
          '<span class="tournament-card__prize">' + U.esc(t.prize) + "</span></div>" +
          '<div class="card__body">' +
          '<h4 class="display">' + U.esc(t.title) + "</h4>" +
          '<div class="muted t-sm mb12">' +
          U.esc([g ? g.title : null, t.format].filter(Boolean).join(" · ")) +
          (owner ? " · организатор " + U.esc(owner.name) : "") + "</div>" +
          '<div class="countdown mb12" data-countdown="' + t.startsAt + '"></div>' +
          '<div class="row between mb12">' +
          '<span class="t-sm muted">' + t.participants.length + " / " + t.slots + " участников</span>" +
          '<span class="t-sm muted">' + U.dateFull(t.startsAt) + "</span></div>" +
          '<div class="progress mb12"><div class="progress__bar" style="--w:' +
          Math.round((t.participants.length / t.slots) * 100) + '%"></div></div>' +
          '<div class="row g8">' +
          '<button class="btn btn--' + (joined ? "outline" : "primary") + ' btn--sm grow" data-join="' + t.id + '"' +
          (!joined && full ? " disabled" : "") + ">" +
          GH.icon(joined ? "check" : "userPlus", 15) +
          (joined ? "Вы в списке" : full ? "Мест нет" : "Участвовать") + "</button>" +
          '<button class="btn btn--ghost btn--sm" data-detail="' + t.id + '">Подробнее</button>' +
          "</div></div></div>"
        );
      }).join("");

      U.$$("[data-countdown]", host).forEach(function (el) {
        GH.pages.tournaments.tickCountdown(el);
      });

      if (host.dataset.bound) return;
      host.dataset.bound = "1";
      host.addEventListener("click", function (e) {
        var join = e.target.closest("[data-join]");
        if (join) {
          var res = GH.store.toggleTournament(join.dataset.join);
          GH.ui.toast(res ? "Вы зарегистрированы!" : "Регистрация отменена", res ? "ok" : "info");
          GH.pages.tournaments.renderList();
          return;
        }
        var det = e.target.closest("[data-detail]");
        if (det) GH.pages.tournaments.detail(GH.store.tournament(det.dataset.detail));
      });
    },

    tickCountdown: function (el) {
      var target = Number(el.dataset.countdown);
      var diff = Math.max(0, target - Date.now());
      if (diff === 0) {
        el.innerHTML = '<span class="chip chip--danger">Турнир начался</span>';
        return;
      }
      var d = Math.floor(diff / 86400000);
      var h = Math.floor((diff % 86400000) / 3600000);
      var m = Math.floor((diff % 3600000) / 60000);
      var s = Math.floor((diff % 60000) / 1000);
      el.innerHTML = unit(d, "дн") + unit(h, "ч") + unit(m, "мин") + unit(s, "сек");
      function unit(v, label) {
        return '<div class="countdown__unit"><div class="countdown__num">' + v +
          '</div><div class="countdown__lbl">' + label + "</div></div>";
      }
    },

    /* ------------------------------------------------------ Подробности -- */
    detail: function (t) {
      if (!t) return;
      var me = GH.store.me();
      var g = t.gameId ? GH.store.game(t.gameId) : null;
      var joined = t.participants.indexOf(me.id) >= 0;
      var isOwner = t.ownerId === me.id;

      var body = U.el("div.col.g16");

      function bracketHTML() {
        if (!t.bracket || !t.bracket.length) {
          return (
            '<div class="banner">' + GH.icon("info", 16) +
            "Сетка появится, когда организатор сформирует её из списка участников." +
            "</div>" +
            (isOwner
              ? '<button class="btn btn--soft btn--sm mt12" id="make-bracket">' +
                GH.icon("layers", 15) + "Сформировать сетку</button>"
              : "")
          );
        }
        return (
          '<div class="bracket">' +
          t.bracket.map(function (round) {
            return (
              '<div class="bracket__round">' +
              '<div class="muted t-xs upper mb8">' + U.esc(round.title) + "</div>" +
              round.matches.map(function (m) {
                return (
                  '<div class="bracket__match">' +
                  '<div class="bracket__team' + (m.sa > m.sb ? " is-win" : "") + '"><span>' + U.esc(m.a) +
                  "</span><b>" + m.sa + "</b></div>" +
                  '<div class="bracket__team' + (m.sb > m.sa ? " is-win" : "") + '"><span>' + U.esc(m.b) +
                  "</span><b>" + m.sb + "</b></div></div>"
                );
              }).join("") + "</div>"
            );
          }).join("") + "</div>"
        );
      }

      function render() {
        body.innerHTML =
          '<div class="row g12 wrap">' +
          '<span class="chip">' + (g ? g.emoji + " " + U.esc(g.title) : "🏆 Без игры") + "</span>" +
          '<span class="chip">' + GH.icon("coins", 13) + U.esc(t.prize) + "</span>" +
          '<span class="chip">' + GH.icon("target", 13) + U.esc(t.format) + "</span>" +
          '<span class="chip">' + GH.icon("calendar", 13) + U.dateFull(t.startsAt) + "</span>" +
          "</div>" +
          (t.description ? '<p class="dim">' + U.esc(t.description) + "</p>" : "") +
          '<div><h5 class="display mb8">Участники (' + t.participants.length + " / " + t.slots + ")</h5>" +
          '<div class="row wrap g6">' +
          (t.participants.length
            ? t.participants.map(function (id) {
              var u = GH.store.user(id);
              return u
                ? '<a class="chip" href="' + GH.pageUrl("profile.html") + "?u=" + u.username + '">' +
                  U.esc(u.name) + "</a>"
                : "";
            }).join("")
            : '<span class="muted t-sm">Пока никто не зарегистрировался</span>') +
          "</div></div>" +
          '<div><h5 class="display mb8">Турнирная сетка</h5>' + bracketHTML() + "</div>" +
          (isOwner
            ? '<button class="btn btn--danger btn--sm" id="del-t">' + GH.icon("trash", 15) + "Удалить турнир</button>"
            : "");
      }
      render();

      var modal = GH.ui.modal({
        title: t.title,
        wide: true,
        body: body,
        actions: [
          { label: "Закрыть", variant: "ghost" },
          {
            label: joined ? "Отменить участие" : "Участвовать",
            variant: joined ? "danger" : "primary",
            onClick: function () {
              var res = GH.store.toggleTournament(t.id);
              GH.ui.toast(res ? "Вы зарегистрированы!" : "Регистрация отменена", res ? "ok" : "info");
              GH.pages.tournaments.renderList();
            }
          }
        ]
      });

      body.addEventListener("click", function (e) {
        if (e.target.closest("#make-bracket")) {
          var rounds = GH.store.buildBracket(t.id);
          if (!rounds) {
            GH.ui.toast("Нужно минимум два участника", "warn");
            return;
          }
          GH.ui.toast("Сетка сформирована", "ok");
          render();
          return;
        }
        if (e.target.closest("#del-t")) {
          GH.ui.confirm({
            title: "Удалить турнир?",
            text: "Регистрации участников будут потеряны.",
            okLabel: "Удалить", danger: true
          }).then(function (ok) {
            if (!ok) return;
            GH.store.deleteTournament(t.id);
            modal.close();
            GH.pages.tournaments.renderList();
            GH.ui.toast("Турнир удалён", "ok");
          });
        }
      });
    },

    /* --------------------------------------------------------- Создание -- */
    createModal: function () {
      var games = GH.store.db.games;
      var body = U.el("div.col.g12");
      var tomorrow = new Date(Date.now() + 7 * 86400000);
      var isoDate = tomorrow.toISOString().slice(0, 10);

      body.innerHTML =
        '<div class="field"><label class="field__label">Название *</label>' +
        '<input class="input" id="t-title" maxlength="60" placeholder="Например: Кубок выходного дня"></div>' +
        '<div class="grid grid--2" style="gap:12px">' +
        '<div class="field"><label class="field__label">Игра</label>' +
        '<select class="select" id="t-game"><option value="">Без привязки</option>' +
        games.map(function (g) {
          return '<option value="' + g.id + '">' + U.esc(g.title) + "</option>";
        }).join("") + "</select>" +
        (games.length ? "" : '<span class="field__hint">Каталог пуст — сначала добавьте игру.</span>') +
        "</div>" +
        '<div class="field"><label class="field__label">Формат</label>' +
        '<select class="select" id="t-format">' +
        FORMATS.map(function (f) { return '<option>' + f + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="field__label">Слотов</label>' +
        '<input class="input" id="t-slots" type="number" min="2" max="128" value="8"></div>' +
        '<div class="field"><label class="field__label">Призовой фонд</label>' +
        '<input class="input" id="t-prize" maxlength="40" placeholder="Например: 5000 ₽ или мерч"></div>' +
        '<div class="field"><label class="field__label">Дата старта</label>' +
        '<input class="input" id="t-date" type="date" value="' + isoDate + '"></div>' +
        '<div class="field"><label class="field__label">Время</label>' +
        '<input class="input" id="t-time" type="time" value="19:00"></div>' +
        "</div>" +
        '<div class="field"><label class="field__label">Описание и правила</label>' +
        '<textarea class="textarea" id="t-desc" maxlength="400" placeholder="Как связаться, какие правила, что нужно для участия"></textarea></div>';

      GH.ui.modal({
        title: "Новый турнир",
        body: body,
        actions: [
          { label: "Отмена", variant: "ghost" },
          {
            label: "Создать", variant: "primary", onClick: function () {
              var title = body.querySelector("#t-title").value.trim();
              if (title.length < 3) {
                GH.ui.toast("Название от 3 символов", "warn");
                return false;
              }
              var date = body.querySelector("#t-date").value;
              var time = body.querySelector("#t-time").value || "19:00";
              var startsAt = date ? new Date(date + "T" + time).getTime() : Date.now() + 7 * 86400000;

              GH.store.createTournament({
                title: title,
                gameId: body.querySelector("#t-game").value || null,
                format: body.querySelector("#t-format").value,
                slots: body.querySelector("#t-slots").value,
                prize: body.querySelector("#t-prize").value.trim() || "Без призового фонда",
                description: body.querySelector("#t-desc").value.trim(),
                startsAt: startsAt
              });
              GH.ui.toast("Турнир создан, вы записаны первым", "ok");
              GH.pages.tournaments.renderList();
            }
          }
        ]
      });
    }
  };
})();
