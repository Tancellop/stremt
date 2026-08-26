/* ==========================================================================
   Stremt — вход и регистрация. Аватар можно загрузить со своего устройства
   или выбрать из готовых.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var state = { mode: "login", avatar: null, avatarKind: null };

  GH.pages.auth = {
    init: function () {
      if (GH.auth.isAuthed()) {
        location.replace(GH.pageUrl("feed.html"));
        return;
      }
      GH.layout.applyPrefs();
      state.mode = U.qs("mode") === "register" ? "register" : "login";
      if (!GH.store.db.users.length) state.mode = "register";
      this.render();
    },

    render: function () {
      var host = document.getElementById("auth-form");
      if (!host) return;
      var isLogin = state.mode === "login";
      var first = !GH.store.db.users.length;

      host.innerHTML =
        '<div class="auth__tabs">' +
        '<button class="' + (isLogin ? "is-active" : "") + '" data-mode="login">Вход</button>' +
        '<button class="' + (!isLogin ? "is-active" : "") + '" data-mode="register">Регистрация</button>' +
        "</div>" +
        "<h2 class='display mb8'>" +
        (isLogin ? "С возвращением" : first ? "Вы первый здесь" : "Создайте профиль игрока") + "</h2>" +
        '<p class="dim mb24">' +
        (isLogin
          ? "Войдите, чтобы вернуться к своей ленте и библиотеке."
          : first
            ? "Сеть пока пустая — ваш аккаунт станет первым, а лента наполнится тем, что вы добавите."
            : "Ник, пароль и аватар — этого достаточно, чтобы начать.") +
        "</p>" +
        (isLogin ? this.loginForm() : this.registerForm());

      this.bind();
      if (!isLogin) this.renderAvatar();
    },

    loginForm: function () {
      return (
        '<form id="form" novalidate>' +
        '<div class="field mb16"><label class="field__label" for="login">Ник или почта</label>' +
        '<div class="input-icon">' + GH.icon("user", 18) +
        '<input class="input" id="login" name="login" placeholder="ваш ник" autocomplete="username"></div></div>' +
        '<div class="field mb8"><div class="row between">' +
        '<label class="field__label" for="password">Пароль</label>' +
        '<button type="button" class="btn--link t-sm semi" id="hint-pass">Забыли?</button></div>' +
        '<div class="input-icon">' + GH.icon("lock", 18) +
        '<input class="input" id="password" name="password" type="password" placeholder="••••••••" autocomplete="current-password">' +
        '<button class="input-icon__btn" type="button" data-eye>' + GH.icon("eye", 17) + "</button></div></div>" +
        '<div id="form-error" class="field__error mb12 hidden"></div>' +
        '<button class="btn btn--primary btn--block btn--lg mt8" type="submit">Войти</button>' +
        '<p class="muted t-sm mt16" style="text-align:center">Нет аккаунта? ' +
        '<button type="button" class="btn--link semi" data-mode="register">Зарегистрироваться</button></p>' +
        "</form>"
      );
    },

    registerForm: function () {
      return (
        '<form id="form" novalidate>' +
        '<div class="field mb16"><label class="field__label">Аватар</label>' +
        '<div class="row g16 wrap">' +
        '<div id="avatar-preview"></div>' +
        '<div class="grow" style="min-width:180px">' +
        '<button type="button" class="btn btn--soft btn--sm btn--block" id="avatar-upload">' +
        GH.icon("upload", 15) + "Загрузить фото</button>" +
        '<button type="button" class="btn btn--ghost btn--sm btn--block mt8" id="avatar-presets">' +
        GH.icon("grid", 15) + "Выбрать готовый</button>" +
        '<p class="field__hint mt8">JPG или PNG, до 12 МБ. Уменьшим до 320 px и сохраним в браузере.</p>' +
        "</div></div></div>" +
        '<div class="grid grid--2 mb16" style="gap:12px">' +
        '<div class="field"><label class="field__label" for="username">Ник</label>' +
        '<input class="input" id="username" name="username" placeholder="shadow_ru" autocomplete="username"></div>' +
        '<div class="field"><label class="field__label" for="name">Имя</label>' +
        '<input class="input" id="name" name="name" placeholder="Как вас звать" autocomplete="nickname"></div>' +
        "</div>" +
        '<div class="field mb16"><label class="field__label" for="email">Почта</label>' +
        '<div class="input-icon">' + GH.icon("mail", 18) +
        '<input class="input" id="email" name="email" type="email" placeholder="you@mail.ru" autocomplete="email"></div>' +
        '<span class="field__hint">Нужна только как логин — письма никуда не уходят.</span></div>' +
        '<div class="field mb16"><label class="field__label" for="password">Пароль</label>' +
        '<div class="input-icon">' + GH.icon("lock", 18) +
        '<input class="input" id="password" name="password" type="password" placeholder="минимум 6 символов" autocomplete="new-password">' +
        '<button class="input-icon__btn" type="button" data-eye>' + GH.icon("eye", 17) + "</button></div>" +
        '<div class="pw-meter" id="pw-meter"><span></span><span></span><span></span><span></span></div></div>' +
        '<div id="form-error" class="field__error mb12 hidden"></div>' +
        '<label class="row g8 t-sm dim mb16"><input type="checkbox" id="agree" checked> ' +
        "Согласен с правилами сообщества</label>" +
        '<button class="btn btn--primary btn--block btn--lg" type="submit">Создать аккаунт</button>' +
        '<p class="muted t-sm mt16" style="text-align:center">Уже с нами? ' +
        '<button type="button" class="btn--link semi" data-mode="login">Войти</button></p>' +
        "</form>"
      );
    },

    /* --------------------------------------------------------- Аватар --- */
    renderAvatar: function () {
      var host = document.getElementById("avatar-preview");
      if (!host) return;
      var user = { name: "?", avatar: state.avatar, username: "new" };
      host.innerHTML =
        '<div class="relative">' + U.avatar(user, "xxl") +
        (state.avatar
          ? '<button type="button" class="icon-btn icon-btn--sm" id="avatar-clear" ' +
            'style="position:absolute;right:-4px;bottom:-4px;background:var(--surface);box-shadow:var(--shadow-sm)">' +
            GH.icon("x", 14) + "</button>"
          : "") +
        "</div>";
    },

    presetsModal: function () {
      var list = GH.defaults.avatarPresets;
      var body = U.el("div", {
        html: '<p class="dim t-sm mb12">Готовые аватары — если не хочется грузить своё фото.</p>' +
          '<div class="avatar-picker">' +
          list.map(function (a) {
            return '<button type="button" data-avatar="' + a + '"' +
              (state.avatar === a ? ' class="is-active"' : "") +
              '><img src="' + GH.asset(a) + '" alt=""></button>';
          }).join("") + "</div>"
      });
      var m = GH.ui.modal({ title: "Выбор аватара", body: body, slim: true });
      body.addEventListener("click", function (e) {
        var b = e.target.closest("[data-avatar]");
        if (!b) return;
        state.avatar = b.dataset.avatar;
        state.avatarKind = "preset";
        GH.pages.auth.renderAvatar();
        m.close();
      });
    },

    /* ---------------------------------------------------------- Связки -- */
    bind: function () {
      var host = document.getElementById("auth-form");
      var self = this;

      host.addEventListener("click", function (e) {
        var tab = e.target.closest("[data-mode]");
        if (tab) {
          state.mode = tab.dataset.mode;
          U.setQs({ mode: state.mode }, true);
          self.render();
          return;
        }

        var eye = e.target.closest("[data-eye]");
        if (eye) {
          var input = eye.parentElement.querySelector("input");
          var show = input.type === "password";
          input.type = show ? "text" : "password";
          eye.innerHTML = GH.icon(show ? "eyeOff" : "eye", 17);
          return;
        }

        if (e.target.closest("#avatar-upload")) {
          GH.media.pickImage("avatar").then(function (img) {
            if (!img) return;
            state.avatar = img.src;
            state.avatarKind = "upload";
            self.renderAvatar();
            GH.ui.toast("Аватар загружен (" + GH.media.humanSize(img.size) + ")", "ok", 2200);
          });
          return;
        }

        if (e.target.closest("#avatar-presets")) {
          self.presetsModal();
          return;
        }

        if (e.target.closest("#avatar-clear")) {
          state.avatar = null;
          state.avatarKind = null;
          self.renderAvatar();
          return;
        }

        if (e.target.closest("#hint-pass")) {
          GH.ui.modal({
            title: "Восстановление пароля",
            slim: true,
            body:
              '<p class="dim">Stremt работает полностью в браузере: почтового сервера нет, ' +
              "письмо отправить некуда.</p>" +
              '<p class="dim mt12">Если пароль забыт, создайте новый аккаунт — или загрузите ' +
              "резервную копию данных в настройках, если делали её раньше.</p>",
            actions: [{ label: "Понятно", variant: "primary" }]
          });
        }
      });

      var pw = host.querySelector("#password");
      var meter = host.querySelector("#pw-meter");
      if (pw && meter) {
        pw.addEventListener("input", function () {
          meter.className = "pw-meter s" + GH.auth.passwordStrength(pw.value);
        });
      }

      host.querySelector("#form").addEventListener("submit", function (e) {
        e.preventDefault();
        self.submit(this);
      });
    },

    nextUrl: function () {
      var next = U.qs("next");
      if (next && /^[\w.\-]+\.html/.test(next)) return next;
      return GH.pageUrl("feed.html");
    },

    error: function (msg) {
      var box = document.getElementById("form-error");
      if (!box) return;
      box.classList.remove("hidden");
      box.innerHTML = GH.icon("alert", 15) + U.esc(msg);
    },

    submit: function (form) {
      var self = this;
      var box = document.getElementById("form-error");
      if (box) box.classList.add("hidden");

      try {
        if (state.mode === "login") {
          GH.auth.login(form.login.value.trim(), form.password.value);
          GH.ui.toast("Вход выполнен", "ok", 1500);
        } else {
          if (!form.agree.checked) throw new Error("Нужно согласиться с правилами");
          GH.auth.register({
            username: form.username.value.trim(),
            name: form.name.value.trim() || form.username.value.trim(),
            email: form.email.value.trim(),
            password: form.password.value,
            avatar: state.avatar
          });
          GH.ui.toast("Аккаунт создан. Добро пожаловать!", "ok", 2000);
        }
        setTimeout(function () { location.href = self.nextUrl(); }, 400);
      } catch (err) {
        this.error(err.message);
      }
    }
  };
})();
