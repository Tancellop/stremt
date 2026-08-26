/* ==========================================================================
   Stremt — страница уведомлений
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { filter: "all" };

  var ICON = {
    like: "heart",
    comment: "message",
    follow: "userPlus",
    message: "mail",
    achievement: "award",
    tournament: "trophy",
    repost: "repeat"
  };

  GH.pages.notifications = {
    init: function () {
      this.renderControls();
      this.render();
      GH.rail.mount(["suggestions", "tournaments", "online"]);

      GH.on("notify:new", function () { GH.pages.notifications.render(); });
    },

    renderControls: function () {
      var host = document.getElementById("n-controls");
      host.innerHTML =
        '<div class="btn-group">' +
        '<button data-filter="all" class="is-active">Все</button>' +
        '<button data-filter="unread">Непрочитанные</button>' +
        '<button data-filter="like">Лайки</button>' +
        '<button data-filter="comment">Ответы</button>' +
        '<button data-filter="follow">Подписки</button>' +
        "</div>" +
        '<button class="btn btn--ghost btn--sm" id="mark-read">' + GH.icon("check", 15) + "Прочитать все</button>";

      var self = this;
      host.addEventListener("click", function (e) {
        var b = e.target.closest("[data-filter]");
        if (b) {
          state.filter = b.dataset.filter;
          U.$$("[data-filter]", host).forEach(function (x) { x.classList.toggle("is-active", x === b); });
          self.render();
          return;
        }
        if (e.target.closest("#mark-read")) {
          GH.store.markNotificationsRead();
          GH.ui.toast("Все уведомления прочитаны", "ok", 1800);
          self.render();
          GH.layout.syncBadges();
        }
      });
    },

    render: function () {
      var me = GH.store.me();
      var host = document.getElementById("n-list");
      var list = GH.store.notificationsFor(me.id);

      if (state.filter === "unread") list = list.filter(function (n) { return !n.read; });
      else if (state.filter !== "all") list = list.filter(function (n) { return n.type === state.filter; });

      if (!list.length) {
        host.innerHTML = GH.ui.empty({
          icon: "bell", title: "Уведомлений нет",
          text: "Здесь появятся лайки, ответы, подписки и новости турниров."
        });
        return;
      }

      var groups = { "Сегодня": [], "На этой неделе": [], "Раньше": [] };
      var now = Date.now();
      list.forEach(function (n) {
        var age = now - n.createdAt;
        if (age < 86400000) groups["Сегодня"].push(n);
        else if (age < 86400000 * 7) groups["На этой неделе"].push(n);
        else groups["Раньше"].push(n);
      });

      host.innerHTML = Object.keys(groups).map(function (label) {
        var items = groups[label];
        if (!items.length) return "";
        return (
          '<div class="nav-group-title" style="padding-left:2px">' + label + "</div>" +
          '<div class="col g8 mb16">' +
          items.map(function (n) {
            var actor = GH.store.user(n.actorId);
            var href = GH.pages.notifications.linkFor(n);
            return (
              '<a class="notif' + (n.read ? "" : " is-unread") + '" href="' + href + '" data-n="' + n.id + '">' +
              (actor && n.type !== "achievement" && n.type !== "tournament"
                ? '<span class="avatar-wrap">' + U.avatar(actor, "md") +
                  '<i class="presence" style="background:var(--accent);display:grid;place-items:center;width:18px;height:18px">' +
                  GH.icon(ICON[n.type] || "bell", 10) + "</i></span>"
                : '<span class="notif__icon notif__icon--' + n.type + '">' + GH.icon(ICON[n.type] || "bell", 18) + "</span>") +
              '<span class="grow">' +
              "<span>" + (actor && n.type !== "achievement" && n.type !== "tournament"
                ? "<b>" + U.esc(actor.name) + "</b> " : "") + U.esc(n.text) + "</span>" +
              '<div class="muted t-xs mt4">' + U.timeAgo(n.createdAt) + "</div></span>" +
              '<span class="notif__time">' + U.clockTime(n.createdAt) + "</span></a>"
            );
          }).join("") +
          "</div>"
        );
      }).join("");

      if (host.dataset.bound) return;
      host.dataset.bound = "1";
      host.addEventListener("click", function (e) {
        var a = e.target.closest("[data-n]");
        if (!a) return;
        GH.store.markNotificationsRead([a.dataset.n]);
        GH.layout.syncBadges();
      });
    },

    linkFor: function (n) {
      switch (n.type) {
        case "like":
        case "comment":
        case "repost":
          return GH.pageUrl("feed.html") + "?post=" + n.entityId;
        case "follow": {
          var u = GH.store.user(n.actorId);
          return u ? GH.pageUrl("profile.html") + "?u=" + u.username : "#";
        }
        case "message":
          return GH.pageUrl("messages.html") + (n.entityId ? "?chat=" + n.entityId : "");
        case "tournament":
          return GH.pageUrl("tournaments.html");
        default: {
          var me = GH.store.me();
          return GH.pageUrl("profile.html") + "?u=" + me.username + "&tab=achievements";
        }
      }
    }
  };
})();
