/* ==========================================================================
   Stremt — мессенджер
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { chatId: null, filter: "", typing: false };

  var EMOJI = ["👍", "🔥", "😂", "🎮", "🏆", "❤️", "😎", "💀", "🤝", "⚡", "🙌", "🎯"];

  GH.pages.messages = {
    init: function () {
      var me = GH.store.me();
      var chats = GH.store.chatsFor(me.id);
      /* На узком экране список и переписка занимают один и тот же столбец.
         Автовыбор первого чата спрятал бы список за перепиской, поэтому
         на телефоне открываем именно список, а чат — только по явной ссылке ?chat= */
      var narrow = window.matchMedia("(max-width: 860px)").matches;
      state.chatId = U.qs("chat") || (!narrow && chats[0] ? chats[0].id : null);

      this.renderList();
      this.renderChat();
      this.bind();

    },

    /* ---------------------------------------------------- Список чатов -- */
    chatMeta: function (chat) {
      var me = GH.store.me();
      if (chat.group) {
        return {
          title: chat.title || "Групповой чат",
          avatar: '<span class="avatar avatar--md" style="--av-grad:' + U.gradient(chat.title || "g") + '">' +
            (chat.emoji || "👥") + "</span>",
          sub: chat.members.length + " участников",
          user: null
        };
      }
      var otherId = chat.members.find(function (m) { return m !== me.id; });
      var other = GH.store.user(otherId);
      return {
        title: other ? other.name : "Удалённый профиль",
        avatar: other ? U.avatarLive(other, "md") : U.avatar({ name: "?" }, "md"),
        sub: other ? (other.presence === "online" ? "в сети" : other.presence === "ingame" ? "в игре" : "не в сети") : "",
        user: other
      };
    },

    renderList: function () {
      var me = GH.store.me();
      var host = document.getElementById("chat-list");
      var chats = GH.store.chatsFor(me.id).filter(function (c) {
        if (!state.filter) return true;
        var meta = GH.pages.messages.chatMeta(c);
        return meta.title.toLowerCase().indexOf(state.filter.toLowerCase()) >= 0;
      });

      host.innerHTML = chats.length
        ? chats.map(function (c) {
          var meta = GH.pages.messages.chatMeta(c);
          var last = c.messages[c.messages.length - 1];
          var unread = c.messages.filter(function (m) {
            return m.senderId !== me.id && m.readBy.indexOf(me.id) < 0;
          }).length;
          return (
            '<button class="chat-item' + (c.id === state.chatId ? " is-active" : "") +
            (unread ? " has-unread" : "") + '" data-chat="' + c.id + '">' +
            meta.avatar +
            '<span class="grow" style="min-width:0">' +
            '<span class="row between g8"><span class="semi t-sm truncate">' + U.esc(meta.title) + "</span>" +
            '<span class="chat-item__time">' + (last ? U.timeAgo(last.createdAt) : "") + "</span></span>" +
            '<span class="row between g8"><span class="chat-item__preview truncate">' +
            (last ? (last.senderId === me.id ? "Вы: " : "") + U.esc(last.text) : "Нет сообщений") + "</span>" +
            (unread ? '<span class="chat-unread">' + unread + "</span>" : "") +
            "</span></span></button>"
          );
        }).join("")
        : GH.ui.empty({
          icon: "message",
          title: "Чатов нет",
          text: GH.store.db.users.length > 1
            ? "Начните диалог: нажмите + вверху списка."
            : "Пока вы единственный аккаунт в этом браузере — писать некому."
        });
    },

    /* ---------------------------------------------------------- Диалог -- */
    renderChat: function (keepScroll) {
      var host = document.getElementById("chat-view");
      var me = GH.store.me();
      var chat = state.chatId ? GH.store.chat(state.chatId) : null;

      if (!chat) {
        host.innerHTML =
          '<div class="center grow">' +
          GH.ui.empty({
            icon: "message",
            title: "Выберите чат",
            text: "Или начните новый диалог с игроком.",
            actionLabel: "Новый чат"
          }) + "</div>";
        var b = host.querySelector("[data-empty-action]");
        if (b) b.addEventListener("click", function () { GH.pages.messages.newChatModal(); });
        return;
      }

      GH.store.markChatRead(chat.id);
      var meta = this.chatMeta(chat);

      var body = "";
      var lastDay = "";
      chat.messages.forEach(function (m) {
        var day = U.dayLabel(m.createdAt);
        if (day !== lastDay) {
          body += '<div class="msg-day">' + day + "</div>";
          lastDay = day;
        }
        var out = m.senderId === me.id;
        var sender = GH.store.user(m.senderId);
        body +=
          '<div class="msg' + (out ? " msg--out" : "") + '">' +
          (out ? "" : U.avatar(sender, "sm")) +
          "<div>" +
          (chat.group && !out ? '<div class="muted t-xs semi mb4">' + U.esc(sender ? sender.name : "?") + "</div>" : "") +
          '<div class="msg__bubble">' + U.rich(m.text) + "</div>" +
          '<div class="msg__time">' + U.clockTime(m.createdAt) + (out ? " · " + GH.icon("check", 12) : "") + "</div>" +
          "</div></div>";
      });

      host.innerHTML =
        '<div class="chat-view__head">' +
        '<button class="icon-btn icon-btn--ghost icon-btn--sm chat-back" style="display:none" data-back>' +
        GH.icon("arrowLeft", 18) + "</button>" +
        (meta.user
          ? '<a href="' + GH.pageUrl("profile.html") + "?u=" + meta.user.username + '">' + meta.avatar + "</a>"
          : meta.avatar) +
        '<div class="grow"><div class="semi">' + U.esc(meta.title) + "</div>" +
        '<div class="muted t-xs" id="chat-sub">' + U.esc(meta.sub) + "</div></div>" +
        '<button class="icon-btn icon-btn--sm" data-chat-menu>' + GH.icon("more", 18) + "</button></div>" +
        '<div class="chat-view__body" id="chat-body">' + body + "</div>" +
        '<div class="chat-compose">' +
        '<button class="icon-btn icon-btn--sm" data-emoji-toggle>' + GH.icon("smile", 18) + "</button>" +
        '<input id="msg-input" placeholder="Написать сообщение…" maxlength="600" autocomplete="off">' +
        '<button class="btn btn--primary btn--square" data-send>' + GH.icon("send", 17) + "</button></div>";

      var bodyEl = document.getElementById("chat-body");
      bodyEl.scrollTop = bodyEl.scrollHeight;
      if (!keepScroll) {
        var input = document.getElementById("msg-input");
        if (input && window.innerWidth > 860) input.focus();
      }
      document.querySelector(".messenger").classList.add("show-chat");
      GH.layout.syncBadges();
    },

    /* -------------------------------------------------------- Действия -- */
    bind: function () {
      var self = this;
      var wrap = document.querySelector(".messenger");

      document.getElementById("chat-search").addEventListener("input", U.debounce(function () {
        state.filter = this.value.trim();
        self.renderList();
      }, 160));

      document.getElementById("new-chat").addEventListener("click", function () {
        self.newChatModal();
      });

      document.getElementById("chat-list").addEventListener("click", function (e) {
        var b = e.target.closest("[data-chat]");
        if (!b) return;
        state.chatId = b.dataset.chat;
        U.setQs({ chat: state.chatId }, true);
        self.renderList();
        self.renderChat();
      });

      var view = document.getElementById("chat-view");

      view.addEventListener("click", function (e) {
        if (e.target.closest("[data-back]")) {
          wrap.classList.remove("show-chat");
          /* Убираем ?chat= — иначе перезагрузка снова открыла бы переписку
             поверх списка, из которого пользователь только что вышел */
          state.chatId = null;
          U.setQs({ chat: null }, true);
          self.renderList();
          return;
        }
        if (e.target.closest("[data-send]")) {
          self.send();
          return;
        }
        if (e.target.closest("[data-emoji-toggle]")) {
          var existing = document.getElementById("emoji-pop");
          if (existing) { existing.remove(); return; }
          var bar = U.el("div.emoji-bar#emoji-pop", {
            style: { position: "absolute", bottom: "70px", left: "18px", zIndex: 40, boxShadow: "var(--shadow-lg)" },
            html: EMOJI.map(function (x) { return "<button>" + x + "</button>"; }).join("")
          });
          view.style.position = "relative";
          view.appendChild(bar);
          bar.addEventListener("click", function (ev) {
            if (ev.target.tagName !== "BUTTON") return;
            var input = document.getElementById("msg-input");
            input.value += ev.target.textContent;
            input.focus();
          });
          return;
        }
        var menuBtn = e.target.closest("[data-chat-menu]");
        if (menuBtn) {
          var chat = GH.store.chat(state.chatId);
          var meta = self.chatMeta(chat);
          GH.ui.menu(menuBtn, [
            meta.user ? {
              label: "Открыть профиль", icon: "user", onClick: function () {
                location.href = GH.pageUrl("profile.html") + "?u=" + meta.user.username;
              }
            } : { label: "Участники", icon: "users", onClick: function () { self.membersModal(chat); } },
            {
              label: "Очистить историю", icon: "trash", danger: true, onClick: function () {
                GH.ui.confirm({
                  title: "Очистить переписку?",
                  text: "Все сообщения этого чата будут удалены безвозвратно.",
                  okLabel: "Очистить", danger: true
                }).then(function (ok) {
                  if (!ok) return;
                  chat.messages = [];
                  GH.store.commit("chat:clear", chat);
                  self.renderList();
                  self.renderChat();
                  GH.ui.toast("История очищена", "ok");
                });
              }
            }
          ]);
        }
      });

      view.addEventListener("keydown", function (e) {
        if (e.target.id === "msg-input" && e.key === "Enter") {
          e.preventDefault();
          self.send();
        }
      });
    },

    send: function () {
      var input = document.getElementById("msg-input");
      if (!input) return;
      var text = input.value.trim();
      if (!text) return;
      var chat = GH.store.chat(state.chatId);
      GH.store.sendMessage(chat.id, text);
      input.value = "";
      this.renderChat(true);
      this.renderList();
    },

    newChatModal: function () {
      var me = GH.store.me();
      var users = GH.store.db.users.filter(function (u) { return u.id !== me.id; });
      if (!users.length) {
        GH.ui.modal({
          title: "Не с кем начать чат",
          slim: true,
          body: '<p class="dim">В этом браузере пока только ваш аккаунт. ' +
            "Мессенджер оживёт, когда здесь зарегистрируется кто-то ещё.</p>",
          actions: [{ label: "Понятно", variant: "primary" }]
        });
        return;
      }
      var body = U.el("div.col.g12");
      body.innerHTML =
        '<input class="input" id="nc-filter" placeholder="Найти игрока…">' +
        '<div class="col" id="nc-list" style="max-height:340px;overflow:auto">' +
        users.map(function (u) {
          return (
            '<button class="search-item" data-user="' + u.id + '">' + U.avatarLive(u, "sm") +
            '<span class="grow"><span class="semi t-sm">' + U.esc(u.name) + "</span><br>" +
            '<span class="muted t-xs">@' + U.esc(u.username) + "</span></span></button>"
          );
        }).join("") +
        "</div>";

      var m = GH.ui.modal({ title: "Новый диалог", body: body });
      body.querySelector("#nc-filter").addEventListener("input", function () {
        var q = this.value.toLowerCase();
        U.$$("#nc-list [data-user]", body).forEach(function (b) {
          b.style.display = b.textContent.toLowerCase().indexOf(q) >= 0 ? "" : "none";
        });
      });
      body.addEventListener("click", function (e) {
        var b = e.target.closest("[data-user]");
        if (!b) return;
        var chat = GH.store.findOrCreateChat(b.dataset.user);
        state.chatId = chat.id;
        U.setQs({ chat: chat.id }, true);
        m.close();
        GH.pages.messages.renderList();
        GH.pages.messages.renderChat();
      });
    },

    membersModal: function (chat) {
      GH.ui.modal({
        title: chat.title || "Участники",
        body: '<div class="col">' + chat.members.map(function (id) {
          var u = GH.store.user(id);
          return u ? GH.render.userRow(u, { follow: false }) : "";
        }).join("") + "</div>"
      });
    }
  };
})();
