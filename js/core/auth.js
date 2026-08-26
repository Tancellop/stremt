/* ==========================================================================
   Stremt — регистрация, вход и защита страниц.
   Внимание: это демонстрационное клиентское приложение. Пароли хранятся
   в localStorage в виде простого хеша и не защищают реальные данные.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var auth = (GH.auth = {
    /** Простое необратимое преобразование пароля (только для демо) */
    hash: function (username, password) {
      return U.hash(String(username).toLowerCase() + "::" + password).toString(36);
    },

    current: function () {
      return GH.store.me();
    },

    isAuthed: function () {
      return !!GH.store.me();
    },

    validateUsername: function (username) {
      if (!username || username.length < 3) return "Минимум 3 символа";
      if (username.length > 20) return "Максимум 20 символов";
      if (!/^[a-zA-Z0-9_]+$/.test(username)) return "Только латиница, цифры и _";
      if (GH.store.userByName(username)) return "Такой ник уже занят";
      return null;
    },

    validateEmail: function (email) {
      if (!email) return "Укажите почту";
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return "Похоже, адрес неверный";
      var exists = GH.store.db.users.some(function (u) {
        return (u.email || "").toLowerCase() === email.toLowerCase();
      });
      if (exists) return "Эта почта уже зарегистрирована";
      return null;
    },

    passwordStrength: function (pw) {
      var score = 0;
      if (!pw) return 0;
      if (pw.length >= 6) score++;
      if (pw.length >= 10) score++;
      if (/[A-ZА-Я]/.test(pw) && /[a-zа-я]/.test(pw)) score++;
      if (/\d/.test(pw) && /[^\w\s]/.test(pw)) score++;
      return Math.min(4, score);
    },

    register: function (data) {
      var err = this.validateUsername(data.username) || this.validateEmail(data.email);
      if (err) throw new Error(err);
      if (!data.password || data.password.length < 6) throw new Error("Пароль от 6 символов");

      var user = {
        id: U.uid("u"),
        username: data.username,
        name: data.name || data.username,
        email: data.email,
        pass: this.hash(data.username, data.password),
        emoji: data.emoji || "🎮",
        avatar: data.avatar || null,
        cover: null,
        bio: data.bio || "",
        country: data.country || "",
        verified: false,
        xp: 0,
        coins: 100,
        badges: [],
        following: [],
        followers: [],
        library: [],
        clans: [],
        saved: [],
        presence: "online",
        links: {},
        createdAt: Date.now(),
        bot: false
      };

      GH.store.db.users.push(user);
      GH.store.setSession(user.id);

      GH.store.notify(user.id, "achievement", user.id, null,
        "Добро пожаловать в Stremt! Добавьте игры в библиотеку и напишите первый пост.");
      GH.store.commit("auth:register", user);
      return user;
    },

    login: function (login, password) {
      var user = GH.store.userByLogin(login);
      if (!user) throw new Error("Пользователь не найден");
      if (user.pass !== this.hash(user.username, password)) throw new Error("Неверный пароль");
      user.presence = "online";
      GH.store.setSession(user.id);
      GH.store.commit("auth:login", user);
      return user;
    },

    logout: function () {
      var me = GH.store.me();
      if (me) me.presence = "offline";
      GH.store.setSession(null);
      GH.store.commit("auth:logout");
    },

    changePassword: function (oldPw, newPw) {
      var me = GH.store.me();
      if (!me) throw new Error("Нет активной сессии");
      if (me.pass !== this.hash(me.username, oldPw)) throw new Error("Текущий пароль неверен");
      if (!newPw || newPw.length < 6) throw new Error("Новый пароль от 6 символов");
      me.pass = this.hash(me.username, newPw);
      GH.store.commit("auth:password");
    },

    deleteAccount: function () {
      var me = GH.store.me();
      if (!me) return;
      var db = GH.store.db;
      db.posts = db.posts.filter(function (p) { return p.authorId !== me.id; });
      db.reviews = db.reviews.filter(function (r) { return r.userId !== me.id; });
      db.notifications = db.notifications.filter(function (n) { return n.userId !== me.id; });
      db.chats = db.chats.filter(function (c) { return c.members.indexOf(me.id) < 0; });
      /* Клан без владельца передаём первому участнику, пустой — удаляем */
      db.clans.forEach(function (c) {
        c.members = c.members.filter(function (m) { return m !== me.id; });
        if (c.ownerId === me.id) c.ownerId = c.members[0] || null;
      });
      db.clans = db.clans.filter(function (c) { return c.ownerId && c.members.length; });

      /* Турниры этого организатора уходят вместе с ним */
      db.tournaments = db.tournaments.filter(function (t) { return t.ownerId !== me.id; });
      db.tournaments.forEach(function (t) {
        t.participants = t.participants.filter(function (p) { return p !== me.id; });
      });

      /* Комментарии удалённого автора убираем из чужих постов */
      db.posts.forEach(function (p) {
        p.comments = p.comments.filter(function (c) { return c.authorId !== me.id; });
        p.likes = p.likes.filter(function (l) { return l !== me.id; });
      });
      db.users.forEach(function (u) {
        u.following = u.following.filter(function (f) { return f !== me.id; });
        u.followers = u.followers.filter(function (f) { return f !== me.id; });
      });
      db.users = db.users.filter(function (u) { return u.id !== me.id; });
      GH.store.setSession(null);
      GH.store.commit("auth:delete");
    },

    /** Требует авторизации: иначе уводит на страницу входа */
    require: function () {
      if (this.isAuthed()) return true;
      location.replace(GH.pageUrl("auth.html") + "?next=" + encodeURIComponent(location.pathname.split("/").pop() + location.search));
      return false;
    }
  });
})();
