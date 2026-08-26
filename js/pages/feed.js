/* ==========================================================================
   Stremt — лента. Всё содержимое создают сами игроки: текст, свои фотографии,
   клипы и опросы.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;
  var MAX = 500;
  var PAGE_SIZE = 8;

  var state = {
    scope: "all",
    shown: 0,
    list: [],
    draft: { media: null, gameId: null, poll: null }
  };

  var EMOJI = ["🔥", "😂", "😎", "🎮", "🏆", "💀", "👀", "❤️", "⚡", "🚀", "🎯", "🤝", "😭", "🥶", "🧠", "🍕"];

  GH.pages.feed = {
    init: function () {
      this.renderHello();
      this.renderComposer();
      this.renderTabs();

      var list = document.getElementById("feed-list");
      GH.render.bindPosts(list, function () {
        GH.layout.syncBadges();
        GH.pages.feed.renderHello();
      });

      this.load(true);
      GH.rail.mount(["onboarding", "trending", "suggestions", "online", "tournaments"]);

      U.onScrollEnd(document.getElementById("feed-sentinel"), function () {
        GH.pages.feed.more();
      });

      if (U.qs("compose")) {
        var ta = document.getElementById("composer-text");
        if (ta) {
          ta.focus();
          ta.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }

      var pid = U.qs("post");
      if (pid) {
        setTimeout(function () {
          var node = document.querySelector('[data-post="' + pid + '"]');
          if (node) {
            node.scrollIntoView({ behavior: "smooth", block: "center" });
            node.style.borderColor = "var(--accent)";
          }
        }, 250);
      }
    },

    /* ------------------------------------------------- Приветствие ------ */
    renderHello: function () {
      var host = document.getElementById("feed-hello");
      if (!host) return;
      var me = GH.store.me();
      var mine = GH.store.db.posts.some(function (p) { return p.authorId === me.id; });
      if (mine) {
        host.innerHTML = "";
        return;
      }
      host.innerHTML =
        '<div class="feed-hello">' +
        '<span class="feed-hello__icon">' + GH.icon("rocket", 22) + "</span>" +
        "<div class='grow'><h4>Лента начинается с вас</h4>" +
        "<p>Напишите, во что играете, приложите свой скриншот или запустите опрос. " +
        "Пока в сети никого нет — это нормально: контент появится, когда вы его добавите.</p></div>" +
        "</div>";
    },

    /* --------------------------------------------------------- Композер -- */
    renderComposer: function () {
      var host = document.getElementById("composer-host");
      var me = GH.store.me();
      if (!host || !me) return;

      host.innerHTML =
        '<div class="composer">' +
        '<div class="row-top g12">' + U.avatar(me, "md") +
        '<textarea class="composer__input" id="composer-text" maxlength="' + MAX +
        '" placeholder="Что происходит в игре, ' + U.esc(me.name.split(" ")[0]) + '?"></textarea>' +
        "</div>" +
        '<div id="composer-extra"></div>' +
        '<div class="composer__tools">' +
        '<button class="composer__tool" data-tool="media">' + GH.icon("image", 17) + "Фото</button>" +
        '<button class="composer__tool" data-tool="clip">' + GH.icon("video", 17) + "Клип</button>" +
        '<button class="composer__tool" data-tool="poll">' + GH.icon("poll", 17) + "Опрос</button>" +
        '<button class="composer__tool" data-tool="game">' + GH.icon("gamepad", 17) + "Игра</button>" +
        '<button class="composer__tool" data-tool="emoji">' + GH.icon("smile", 17) + "Эмодзи</button>" +
        '<span class="grow"></span>' +
        '<span class="composer__counter" id="composer-counter">' + MAX + "</span>" +
        '<button class="btn btn--primary btn--sm" id="composer-send" disabled>' +
        GH.icon("send", 16) + "Опубликовать</button>" +
        "</div></div>";

      var ta = document.getElementById("composer-text");
      var counter = document.getElementById("composer-counter");
      var send = document.getElementById("composer-send");

      function sync() {
        var left = MAX - ta.value.length;
        counter.textContent = left;
        counter.className = "composer__counter" + (left < 40 ? " is-warn" : "") + (left <= 0 ? " is-over" : "");
        send.disabled = !ta.value.trim() && !state.draft.media && !state.draft.poll;
        ta.style.height = "auto";
        ta.style.height = Math.min(280, ta.scrollHeight) + "px";
      }

      ta.addEventListener("input", sync);
      ta.addEventListener("keydown", function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") publish();
      });

      /* Картинку можно просто перетащить на композер или вставить из буфера */
      var composer = host.querySelector(".composer");
      ["dragover", "dragenter"].forEach(function (ev) {
        composer.addEventListener(ev, function (e) {
          e.preventDefault();
          composer.classList.add("is-over");
        });
      });
      composer.addEventListener("dragleave", function () { composer.classList.remove("is-over"); });
      composer.addEventListener("drop", function (e) {
        e.preventDefault();
        composer.classList.remove("is-over");
        var file = e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) GH.pages.feed.attachFile(file, sync);
      });
      ta.addEventListener("paste", function (e) {
        var item = Array.prototype.slice.call(e.clipboardData.items || [])
          .filter(function (i) { return i.type.indexOf("image") === 0; })[0];
        if (item) GH.pages.feed.attachFile(item.getAsFile(), sync);
      });

      send.addEventListener("click", publish);

      host.addEventListener("click", function (e) {
        var tool = e.target.closest("[data-tool]");
        if (!tool) return;
        GH.pages.feed.tool(tool.dataset.tool, tool, sync);
      });

      function publish() {
        var text = ta.value.trim();
        if (!text && !state.draft.media && !state.draft.poll) return;
        if (state.draft.poll) {
          var filled = state.draft.poll.options.filter(function (o) { return o.text.trim(); });
          if (filled.length < 2) {
            GH.ui.toast("В опросе нужно минимум 2 варианта", "warn");
            return;
          }
          state.draft.poll.options = filled;
        }
        var post = GH.store.createPost({
          text: text,
          media: state.draft.media,
          gameId: state.draft.gameId,
          poll: state.draft.poll,
          type: state.draft.poll ? "poll"
            : state.draft.media ? (state.draft.media.clip ? "clip" : "media") : "text"
        });
        ta.value = "";
        state.draft = { media: null, gameId: null, poll: null };
        document.getElementById("composer-extra").innerHTML = "";
        U.$$(".composer__tool").forEach(function (b) { b.classList.remove("is-on"); });
        sync();
        GH.ui.toast("Опубликовано", "ok", 2000);

        var list = document.getElementById("feed-list");
        if (list.querySelector(".empty")) list.innerHTML = "";
        list.insertAdjacentHTML("afterbegin", GH.render.post(post));
        state.list.unshift(post);
        state.shown++;
        GH.pages.feed.renderHello();
      }

      sync();
    },

    /** Прикрепить файл (drag&drop, вставка или выбор) */
    attachFile: function (file, sync) {
      GH.media.fileToDataURL(file, "post").then(function (img) {
        state.draft.media = { kind: "image", src: img.src, w: img.width, h: img.height, bytes: img.size };
        GH.pages.feed.renderExtra(sync);
        U.$$('.composer__tool[data-tool="media"]').forEach(function (b) { b.classList.add("is-on"); });
        if (sync) sync();
        GH.ui.toast("Фото прикреплено (" + GH.media.humanSize(img.size) + ")", "ok", 2200);
      }).catch(function (err) {
        GH.ui.toast(err.message, "error", 4000);
      });
    },

    /* ---------------------------------------------------- Инструменты --- */
    tool: function (name, btn, sync) {
      var extra = document.getElementById("composer-extra");
      var self = this;

      if (name === "media" || name === "clip") {
        var isClip = name === "clip";
        var body = U.el("div.col.g12");
        body.innerHTML =
          '<button class="dropzone" id="pick-file" type="button">' + GH.icon("upload", 24) +
          "<span class='semi'>Выбрать файл на устройстве</span>" +
          '<span class="t-xs">JPG, PNG или GIF — уменьшим до 1400 px</span></button>' +
          '<div class="auth__or">или</div>' +
          '<div class="field"><label class="field__label">Ссылка на картинку</label>' +
          '<input class="input" id="media-url" placeholder="https://…"></div>' +
          '<div class="field"><label class="field__label">' +
          (isClip ? "Название клипа" : "Обложка-эмодзи с подписью") + "</label>" +
          '<input class="input" id="media-label" placeholder="' +
          (isClip ? "Клатч на последних секундах" : "Подпись") + '"></div>';

        var m = GH.ui.modal({
          title: isClip ? "Добавить клип" : "Добавить фото",
          body: body,
          actions: [
            { label: "Отмена", variant: "ghost" },
            {
              label: "Прикрепить", variant: "primary", onClick: function () {
                var url = body.querySelector("#media-url").value.trim();
                var label = body.querySelector("#media-label").value.trim();
                if (url) {
                  state.draft.media = { kind: "image", src: url, external: true };
                } else if (label) {
                  state.draft.media = {
                    kind: "art",
                    emoji: isClip ? "🎬" : "🖼️",
                    label: label,
                    sub: isClip ? "клип" : "",
                    clip: isClip
                  };
                } else {
                  GH.ui.toast("Выберите файл, ссылку или впишите подпись", "warn");
                  return false;
                }
                btn.classList.add("is-on");
                self.renderExtra(sync);
                sync();
              }
            }
          ]
        });

        body.querySelector("#pick-file").addEventListener("click", function () {
          GH.media.pickImage("post").then(function (img) {
            if (!img) return;
            state.draft.media = {
              kind: "image", src: img.src, w: img.width, h: img.height, bytes: img.size, clip: isClip
            };
            btn.classList.add("is-on");
            m.close();
            self.renderExtra(sync);
            sync();
            GH.ui.toast("Файл прикреплён (" + GH.media.humanSize(img.size) + ")", "ok", 2200);
          });
        });
        return;
      }

      if (name === "poll") {
        if (state.draft.poll) {
          state.draft.poll = null;
          btn.classList.remove("is-on");
        } else {
          state.draft.poll = { question: "", options: [{ text: "", votes: [] }, { text: "", votes: [] }] };
          btn.classList.add("is-on");
        }
        self.renderExtra(sync);
        sync();
        return;
      }

      if (name === "game") {
        var games = GH.store.db.games.slice().sort(function (a, b) { return a.title.localeCompare(b.title); });
        if (!games.length) {
          GH.ui.confirm({
            title: "В каталоге нет игр",
            text: "Сначала добавьте игру в каталог — потом её можно будет отмечать в постах.",
            okLabel: "Перейти к играм"
          }).then(function (ok) {
            if (ok) location.href = GH.pageUrl("games.html") + "?add=1";
          });
          return;
        }
        var wrap = U.el("div.col.g12");
        wrap.innerHTML =
          '<input class="input" id="game-filter" placeholder="Найти игру…">' +
          '<div class="col g4" id="game-list" style="max-height:320px;overflow:auto">' +
          games.map(function (g) {
            return (
              '<button class="search-item" data-game="' + g.id + '">' +
              GH.render.gameThumb(g, 32) +
              '<span class="grow semi t-sm">' + U.esc(g.title) + "</span>" +
              (g.year ? '<span class="muted t-xs">' + g.year + "</span>" : "") + "</button>"
            );
          }).join("") + "</div>";
        var modal = GH.ui.modal({ title: "Отметить игру", body: wrap });
        wrap.querySelector("#game-filter").addEventListener("input", function () {
          var q = this.value.toLowerCase();
          U.$$("#game-list [data-game]", wrap).forEach(function (b) {
            b.style.display = b.textContent.toLowerCase().indexOf(q) >= 0 ? "" : "none";
          });
        });
        wrap.addEventListener("click", function (e) {
          var b = e.target.closest("[data-game]");
          if (!b) return;
          state.draft.gameId = b.dataset.game;
          btn.classList.add("is-on");
          self.renderExtra(sync);
          sync();
          modal.close();
        });
        return;
      }

      if (name === "emoji") {
        var existing = document.getElementById("emoji-bar");
        if (existing) {
          existing.remove();
          btn.classList.remove("is-on");
          return;
        }
        var bar = U.el("div.emoji-bar.mt12#emoji-bar", {
          html: EMOJI.map(function (x) { return "<button type='button'>" + x + "</button>"; }).join("")
        });
        extra.appendChild(bar);
        btn.classList.add("is-on");
        bar.addEventListener("click", function (e) {
          if (e.target.tagName !== "BUTTON") return;
          var ta = document.getElementById("composer-text");
          ta.value += e.target.textContent;
          ta.focus();
          sync();
        });
      }
    },

    /* ------------------------------------------ Черновик под текстом ---- */
    renderExtra: function (sync) {
      var extra = document.getElementById("composer-extra");
      var html = "";

      if (state.draft.gameId) {
        var g = GH.store.game(state.draft.gameId);
        if (g) {
          html +=
            '<div class="row g8 mt12"><span class="tag-game">' + GH.render.gameThumb(g, 20) +
            U.esc(g.title) + "</span>" +
            '<button class="icon-btn icon-btn--ghost icon-btn--sm" data-clear="gameId">' +
            GH.icon("x", 14) + "</button></div>";
        }
      }

      if (state.draft.media) {
        var m = state.draft.media;
        html +=
          '<div class="relative mt12">' +
          (m.kind === "image"
            ? '<div class="upload-preview"><img src="' + m.src + '" alt="">' +
              (m.bytes ? '<span class="upload-preview__meta">' + m.w + "×" + m.h + " · " +
                GH.media.humanSize(m.bytes) + "</span>" : "") + "</div>"
            : GH.render.media(m)) +
          '<button class="icon-btn icon-btn--sm" data-clear="media" ' +
          'style="position:absolute;top:10px;right:10px;background:rgba(0,0,0,.55);color:#fff">' +
          GH.icon("x", 14) + "</button></div>";
      }

      if (state.draft.poll) {
        html +=
          '<div class="col g8 mt12" data-poll-editor>' +
          '<input class="input" data-poll-q placeholder="Вопрос опроса" value="' + U.esc(state.draft.poll.question) + '">' +
          state.draft.poll.options.map(function (o, i) {
            return (
              '<div class="row g8"><input class="input" data-poll-opt="' + i + '" placeholder="Вариант ' + (i + 1) +
              '" value="' + U.esc(o.text) + '">' +
              (state.draft.poll.options.length > 2
                ? '<button class="icon-btn icon-btn--sm" data-poll-del="' + i + '">' + GH.icon("x", 14) + "</button>"
                : "") + "</div>"
            );
          }).join("") +
          (state.draft.poll.options.length < 5
            ? '<button class="btn btn--ghost btn--xs" data-poll-add>' + GH.icon("plus", 14) + "Добавить вариант</button>"
            : "") +
          "</div>";
      }

      extra.innerHTML = html;

      if (extra.dataset.bound) return;
      extra.dataset.bound = "1";

      extra.addEventListener("click", function (e) {
        var clear = e.target.closest("[data-clear]");
        if (clear) {
          var key = clear.dataset.clear;
          state.draft[key] = null;
          var toolName = key === "gameId" ? "game" : "media";
          U.$$('.composer__tool[data-tool="' + toolName + '"]')
            .forEach(function (b) { b.classList.remove("is-on"); });
          GH.pages.feed.renderExtra(sync);
          sync();
          return;
        }
        if (e.target.closest("[data-poll-add]")) {
          state.draft.poll.options.push({ text: "", votes: [] });
          GH.pages.feed.renderExtra(sync);
          return;
        }
        var del = e.target.closest("[data-poll-del]");
        if (del) {
          state.draft.poll.options.splice(Number(del.dataset.pollDel), 1);
          GH.pages.feed.renderExtra(sync);
        }
      });

      extra.addEventListener("input", function (e) {
        if (e.target.matches("[data-poll-q]")) state.draft.poll.question = e.target.value;
        var opt = e.target.closest("[data-poll-opt]");
        if (opt) state.draft.poll.options[Number(opt.dataset.pollOpt)].text = opt.value;
        if (sync) sync();
      });
    },

    /* ------------------------------------------------------------ Табы --- */
    renderTabs: function () {
      var host = document.getElementById("feed-tabs");
      if (!host) return;
      var tabs = [
        { id: "all", label: "Всё" },
        { id: "following", label: "Подписки" },
        { id: "hot", label: "Популярное" }
      ];
      host.innerHTML = tabs.map(function (t) {
        return '<button class="tab' + (t.id === state.scope ? " is-active" : "") + '" data-scope="' + t.id + '">' +
          t.label + "</button>";
      }).join("");
      if (host.dataset.bound) return;
      host.dataset.bound = "1";
      host.addEventListener("click", function (e) {
        var b = e.target.closest("[data-scope]");
        if (!b) return;
        state.scope = b.dataset.scope;
        U.$$(".tab", host).forEach(function (t) { t.classList.toggle("is-active", t === b); });
        GH.pages.feed.load(true);
      });
    },

    /* ------------------------------------------------------------ Лента -- */
    load: function (reset) {
      var list = document.getElementById("feed-list");
      state.list = GH.store.feed(state.scope);
      if (reset) {
        list.innerHTML = "";
        state.shown = 0;
      }
      this.more();
    },

    more: function () {
      var list = document.getElementById("feed-list");
      var sentinel = document.getElementById("feed-sentinel");
      if (!list) return;

      if (state.shown >= state.list.length) {
        if (!sentinel) return;
        if (!state.list.length) {
          sentinel.innerHTML = GH.ui.empty({
            icon: state.scope === "following" ? "users" : "edit",
            title: state.scope === "following" ? "Тут появятся посты тех, на кого вы подписаны" : "Публикаций пока нет",
            text: state.scope === "following"
              ? "Найдите игроков в разделе «Исследовать» и подпишитесь."
              : "Напишите первый пост — он появится здесь и в вашем профиле."
          });
        } else {
          sentinel.innerHTML = '<div class="load-more">Это всё, что есть ✨</div>';
        }
        return;
      }

      var slice = state.list.slice(state.shown, state.shown + PAGE_SIZE);
      list.insertAdjacentHTML("beforeend", slice.map(function (p) {
        return GH.render.post(p);
      }).join(""));
      state.shown += slice.length;
      if (sentinel) sentinel.innerHTML = "";
    }
  };
})();
