/* ==========================================================================
   Stremt — UI-примитивы: тосты, модалки, подтверждения, лайтбокс, меню
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var ui = (GH.ui = {});

  /* --------------------------------------------------------------- Тост -- */
  function toastHost() {
    var host = document.getElementById("toasts");
    if (!host) {
      host = U.el("div.toasts#toasts", { "aria-live": "polite" });
      document.body.appendChild(host);
    }
    return host;
  }

  var TOAST_ICON = { ok: "checkCircle", error: "alert", warn: "alert", info: "info" };

  ui.toast = function (message, type, ms) {
    type = type || "ok";
    var node = U.el("div.toast", { class: "toast toast--" + type });
    node.innerHTML =
      '<span class="toast__icon">' + GH.icon(TOAST_ICON[type] || "info", 16) + "</span>" +
      '<span class="grow">' + U.esc(message) + "</span>";
    var close = U.el("button.icon-btn.icon-btn--ghost.icon-btn--sm", { html: GH.icon("x", 14), "aria-label": "Закрыть" });
    node.appendChild(close);
    toastHost().appendChild(node);

    var timer = setTimeout(remove, ms || 3600);
    close.addEventListener("click", remove);

    function remove() {
      clearTimeout(timer);
      node.classList.add("is-out");
      setTimeout(function () { node.remove(); }, 200);
    }
    return node;
  };

  /* ------------------------------------------------------------ Модалка -- */
  /**
   * ui.modal({title, body(HTML|Node), actions:[{label,variant,onClick,close}],
   *           wide, onOpen(modal)}) -> {close, root, body}
   */
  ui.modal = function (opts) {
    opts = opts || {};
    var backdrop = U.el("div.modal-backdrop");
    var modal = U.el("div.modal" + (opts.wide ? ".modal--wide" : "") + (opts.slim ? ".modal--slim" : ""), {
      role: "dialog",
      "aria-modal": "true"
    });

    var head = U.el("div.modal__head", {
      html: "<h4>" + U.esc(opts.title || "") + "</h4>"
    });
    var closeBtn = U.el("button.icon-btn.icon-btn--ghost.icon-btn--sm", {
      html: GH.icon("x", 16), "aria-label": "Закрыть"
    });
    head.appendChild(closeBtn);

    var body = U.el("div.modal__body");
    if (typeof opts.body === "string") body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);

    modal.appendChild(head);
    modal.appendChild(body);

    var closed = false;
    var api = {
      root: modal,
      body: body,
      close: function () {
        if (closed) return;
        closed = true;
        document.removeEventListener("keydown", onKey);
        U.unlockScroll();
        backdrop.style.animation = "fade-in 140ms reverse both";
        setTimeout(function () { backdrop.remove(); }, 130);
      }
    };

    if (opts.actions && opts.actions.length) {
      var foot = U.el("div.modal__foot");
      opts.actions.forEach(function (a) {
        var b = U.el("button.btn", {
          class: "btn btn--" + (a.variant || "ghost"),
          html: (a.icon ? GH.icon(a.icon, 16) : "") + "<span>" + U.esc(a.label) + "</span>"
        });
        b.addEventListener("click", function () {
          var keep = a.onClick ? a.onClick(api) : undefined;
          if (a.close !== false && keep !== false) api.close();
        });
        foot.appendChild(b);
      });
      modal.appendChild(foot);
    }

    backdrop.appendChild(modal);
    backdrop.addEventListener("mousedown", function (e) {
      if (e.target === backdrop && opts.dismissible !== false) api.close();
    });
    /* Через обёртку, а не ссылкой: confirm и prompt подменяют api.close позже,
       чтобы разрешить своё обещание — по ссылке подмена бы не сработала */
    closeBtn.addEventListener("click", function () { api.close(); });

    function onKey(e) {
      if (e.key === "Escape") api.close();
    }
    document.addEventListener("keydown", onKey);

    U.lockScroll();
    document.body.appendChild(backdrop);
    var focusable = modal.querySelector("input, textarea, button.btn--primary");
    if (focusable) setTimeout(function () { focusable.focus(); }, 60);
    if (opts.onOpen) opts.onOpen(api);
    return api;
  };

  /** Подтверждение действия: возвращает Promise<boolean> */
  ui.confirm = function (opts) {
    if (typeof opts === "string") opts = { text: opts };
    return new Promise(function (resolve) {
      var done = false;
      var m = ui.modal({
        title: opts.title || "Подтвердите действие",
        slim: true,
        body: '<p class="dim">' + U.esc(opts.text || "") + "</p>",
        actions: [
          { label: opts.cancelLabel || "Отмена", variant: "ghost", onClick: function () { done = true; resolve(false); } },
          {
            label: opts.okLabel || "Подтвердить",
            variant: opts.danger ? "danger" : "primary",
            onClick: function () { done = true; resolve(true); }
          }
        ]
      });
      var origClose = m.close;
      m.close = function () {
        origClose();
        if (!done) resolve(false);
      };
    });
  };

  /** Однострочный ввод: Promise<string|null> */
  ui.prompt = function (opts) {
    return new Promise(function (resolve) {
      var input = U.el("input.input", {
        placeholder: opts.placeholder || "",
        value: opts.value || "",
        maxlength: opts.maxlength || 200
      });
      var wrap = U.el("div.field", {}, [
        U.el("label.field__label", { text: opts.label || "" }),
        input
      ]);
      var answered = false;
      var m = ui.modal({
        title: opts.title || "Ввод",
        slim: true,
        body: wrap,
        actions: [
          { label: "Отмена", variant: "ghost", onClick: function () { answered = true; resolve(null); } },
          {
            label: opts.okLabel || "Готово",
            variant: "primary",
            onClick: function () { answered = true; resolve(input.value.trim()); }
          }
        ]
      });
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          answered = true;
          resolve(input.value.trim());
          m.close();
        }
      });
      var origClose = m.close;
      m.close = function () {
        origClose();
        if (!answered) resolve(null);
      };
    });
  };

  /* ---------------------------------------------------------- Лайтбокс -- */
  ui.lightbox = function (innerHTML) {
    var box = U.el("div.lightbox", { html: innerHTML });
    var close = U.el("button.icon-btn.lightbox__close", { html: GH.icon("x", 20), "aria-label": "Закрыть" });
    box.appendChild(close);
    var killed = false;
    function kill() {
      if (killed) return;
      killed = true;
      box.remove();
      document.removeEventListener("keydown", onKey);
      U.unlockScroll();
    }
    function onKey(e) { if (e.key === "Escape") kill(); }
    box.addEventListener("click", function (e) {
      if (e.target === box) kill();
    });
    close.addEventListener("click", kill);
    document.addEventListener("keydown", onKey);
    U.lockScroll();
    document.body.appendChild(box);
    return kill;
  };

  /* ------------------------------------------------------------- Меню ---- */
  /** Контекстное меню рядом с кнопкой: items = [{label,icon,danger,onClick}|'-'] */
  ui.menu = function (anchor, items) {
    closeAllMenus();
    var menu = U.el("div.menu");
    items.forEach(function (it) {
      if (it === "-") {
        menu.appendChild(U.el("div.menu__sep"));
        return;
      }
      var b = U.el("button.menu__item" + (it.danger ? ".menu__item--danger" : ""), {
        html: (it.icon ? GH.icon(it.icon, 16) : "") + "<span>" + U.esc(it.label) + "</span>"
      });
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        kill();
        if (it.onClick) it.onClick();
      });
      menu.appendChild(b);
    });

    var host = anchor.closest(".relative") || anchor.parentElement;
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.appendChild(menu);

    function kill() {
      menu.remove();
      document.removeEventListener("click", outside, true);
      document.removeEventListener("keydown", onEsc);
    }
    function outside(e) {
      if (!menu.contains(e.target) && e.target !== anchor) kill();
    }
    function onEsc(e) { if (e.key === "Escape") kill(); }
    setTimeout(function () {
      document.addEventListener("click", outside, true);
      document.addEventListener("keydown", onEsc);
    }, 0);
    menu.dataset.ghMenu = "1";
    return kill;
  };

  function closeAllMenus() {
    U.$$("[data-gh-menu]").forEach(function (m) { m.remove(); });
  }

  ui.closeMenus = closeAllMenus;

  /* --------------------------------------------------------- Заглушки --- */
  ui.empty = function (opts) {
    return (
      '<div class="empty">' +
      '<div class="empty__icon">' + (opts.emoji || GH.icon(opts.icon || "info", 26)) + "</div>" +
      "<h4>" + U.esc(opts.title || "Пусто") + "</h4>" +
      '<p class="t-sm">' + U.esc(opts.text || "") + "</p>" +
      (opts.actionLabel
        ? '<button class="btn btn--soft btn--sm mt8" data-empty-action>' + U.esc(opts.actionLabel) + "</button>"
        : "") +
      "</div>"
    );
  };

  ui.skeletonPost = function (n) {
    var one =
      '<div class="post">' +
      '<div class="row g12 mb12"><div class="skeleton skeleton--avatar"></div>' +
      '<div class="grow"><div class="skeleton skeleton--title mb8"></div>' +
      '<div class="skeleton skeleton--text" style="width:30%"></div></div></div>' +
      '<div class="skeleton skeleton--text" style="width:96%"></div>' +
      '<div class="skeleton skeleton--text" style="width:80%"></div>' +
      '<div class="skeleton skeleton--media mt12"></div>' +
      "</div>";
    return new Array(n || 3).fill(one).join("");
  };

  ui.skeletonRows = function (n) {
    var one =
      '<div class="row g12" style="padding:9px 0">' +
      '<div class="skeleton skeleton--avatar"></div>' +
      '<div class="grow"><div class="skeleton skeleton--text" style="width:50%"></div>' +
      '<div class="skeleton skeleton--text" style="width:30%;height:9px"></div></div></div>';
    return new Array(n || 4).fill(one).join("");
  };

  /* ------------------------------------------------- Прочие помощники --- */
  ui.copyLink = function (url) {
    U.copy(url).then(function () {
      ui.toast("Ссылка скопирована", "ok");
    });
  };

  /** Показывает всплывающее «+XP» у курсора */
  ui.floatXP = function (amount, anchor) {
    if (!anchor) return;
    var r = anchor.getBoundingClientRect();
    var n = U.el("div", {
      text: "+" + amount + " XP",
      style: {
        position: "fixed",
        left: r.left + r.width / 2 + "px",
        top: r.top - 6 + "px",
        transform: "translate(-50%,0)",
        color: "var(--accent)",
        fontWeight: "800",
        fontSize: "13px",
        pointerEvents: "none",
        zIndex: 130,
        transition: "transform 900ms cubic-bezier(.16,1,.3,1), opacity 900ms"
      }
    });
    document.body.appendChild(n);
    requestAnimationFrame(function () {
      n.style.transform = "translate(-50%,-38px)";
      n.style.opacity = "0";
    });
    setTimeout(function () { n.remove(); }, 950);
  };
})();
