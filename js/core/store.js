/* ==========================================================================
   Stremt — слой данных: localStorage + операции над сущностями
   Вся «база» лежит в одном ключе localStorage и сохраняется после каждой
   мутации. Внешний сервер не используется — это полностью клиентское
   приложение на чистом JS.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var DB_KEY = "stremt.db.v2";
  var SESSION_KEY = "stremt.session.v1";
  var PREFS_KEY = "stremt.prefs.v1";
  var SCHEMA = 2;

  var store = (GH.store = {
    db: null,

    /* ------------------------------------------------------- Загрузка --- */
    init: function () {
      var raw = null;
      try {
        /* чистим базу прошлой версии, если осталась от старой сборки */
        localStorage.removeItem("stremt.db.v1");
        raw = localStorage.getItem(DB_KEY);
      } catch (e) {
        console.warn("[stremt] localStorage недоступен", e);
      }
      if (raw) {
        try {
          this.db = JSON.parse(raw);
        } catch (e) {
          console.warn("[stremt] повреждённые данные, пересоздаю", e);
          this.db = null;
        }
      }
      if (!this.db || this.db.schema !== SCHEMA) {
        this.db = GH.defaults.emptyDB();
        this.persist();
      }
      /* Достижения — правила приложения, а не данные: обновляем всегда */
      this.db.achievements = GH.defaults.achievements.slice();
      return this.db;
    },

    persist: function () {
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(this.db));
        return true;
      } catch (e) {
        var full = e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014);
        console.warn("[stremt] не удалось сохранить данные", e);
        if (full && GH.ui) {
          GH.ui.toast(
            "Хранилище браузера переполнено. Удалите старые публикации с фото " +
            "или выгрузите резервную копию в настройках.",
            "error", 7000
          );
        }
        return false;
      }
    },

    /** Сохранить и оповестить подписчиков */
    commit: function (evt, payload) {
      this.persist();
      GH.emit("db:change", { evt: evt, payload: payload });
      if (evt) GH.emit(evt, payload);
    },

    resetAll: function () {
      try {
        localStorage.removeItem(DB_KEY);
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(PREFS_KEY);
      } catch (e) { /* нет доступа к хранилищу */ }
      this.db = GH.defaults.emptyDB();
      this.persist();
    },

    exportJSON: function () {
      return JSON.stringify({ db: this.db, session: this.sessionId() }, null, 2);
    },

    importJSON: function (text) {
      var parsed = JSON.parse(text);
      var db = parsed.db || parsed;
      if (!db.users || !db.posts) throw new Error("Неподходящий файл: нет users/posts");
      this.db = db;
      this.persist();
      if (parsed.session) this.setSession(parsed.session);
      return true;
    },

    /* -------------------------------------------------------- Сессия ---- */
    sessionId: function () {
      try {
        return localStorage.getItem(SESSION_KEY);
      } catch (e) {
        return null;
      }
    },

    setSession: function (userId) {
      try {
        if (userId) localStorage.setItem(SESSION_KEY, userId);
        else localStorage.removeItem(SESSION_KEY);
      } catch (e) { /* нет доступа к хранилищу */ }
    },

    me: function () {
      return this.user(this.sessionId());
    },

    /* ------------------------------------------------------ Настройки --- */
    prefs: function () {
      var def = {
        theme: "light",
        accent: "teal",
        density: "cozy",
        fontsize: "m",
        motion: "on",
        notifyLikes: true,
        notifyComments: true,
        notifyFollows: true,
        notifyTournaments: true,
        privatePresence: false,
        privateLibrary: false
      };
      try {
        return Object.assign(def, JSON.parse(localStorage.getItem(PREFS_KEY) || "{}"));
      } catch (e) {
        return def;
      }
    },

    setPref: function (key, value) {
      var p = this.prefs();
      p[key] = value;
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(p));
      } catch (e) { /* нет доступа к хранилищу */ }
      GH.emit("prefs:change", p);
      return p;
    },

    /* ---------------------------------------------------- Селекторы ----- */
    user: function (id) {
      if (!id) return null;
      return this.db.users.find(function (u) { return u.id === id; }) || null;
    },

    userByName: function (username) {
      if (!username) return null;
      var low = String(username).toLowerCase();
      return this.db.users.find(function (u) { return u.username.toLowerCase() === low; }) || null;
    },

    userByLogin: function (login) {
      var low = String(login || "").toLowerCase().trim();
      return this.db.users.find(function (u) {
        return u.username.toLowerCase() === low || (u.email || "").toLowerCase() === low;
      }) || null;
    },

    game: function (id) {
      return this.db.games.find(function (g) { return g.id === id; }) || null;
    },

    post: function (id) {
      return this.db.posts.find(function (p) { return p.id === id; }) || null;
    },

    clan: function (id) {
      return this.db.clans.find(function (c) { return c.id === id; }) || null;
    },

    chat: function (id) {
      return this.db.chats.find(function (c) { return c.id === id; }) || null;
    },

    tournament: function (id) {
      return this.db.tournaments.find(function (t) { return t.id === id; }) || null;
    },

    /* -------------------------------------------------------- Лента ----- */
    /**
     * scope: 'all' | 'following' | 'hot' | 'clan:<id>' | 'user:<id>' | 'game:<id>' | 'saved'
     */
    feed: function (scope, viewerId) {
      var me = this.user(viewerId) || this.me();
      var posts = this.db.posts.slice();

      if (scope === "following" && me) {
        posts = posts.filter(function (p) {
          return me.following.indexOf(p.authorId) >= 0 || p.authorId === me.id;
        });
      } else if (scope === "saved" && me) {
        posts = posts.filter(function (p) { return me.saved.indexOf(p.id) >= 0; });
      } else if (scope && scope.indexOf("clan:") === 0) {
        var cid = scope.slice(5);
        posts = posts.filter(function (p) { return p.clanId === cid; });
      } else if (scope && scope.indexOf("user:") === 0) {
        var uid = scope.slice(5);
        posts = posts.filter(function (p) { return p.authorId === uid; });
      } else if (scope && scope.indexOf("game:") === 0) {
        var gid = scope.slice(5);
        posts = posts.filter(function (p) { return p.gameId === gid; });
      } else if (scope !== "hot") {
        posts = posts.filter(function (p) { return !p.clanId; });
      }

      if (scope === "hot") {
        posts = posts.filter(function (p) { return !p.clanId; });
        posts.sort(function (a, b) {
          return store.heat(b) - store.heat(a);
        });
      } else {
        posts.sort(function (a, b) { return b.createdAt - a.createdAt; });
      }
      return posts;
    },

    /** «Температура» поста: активность с поправкой на возраст */
    heat: function (p) {
      var ageH = (Date.now() - p.createdAt) / 3600000;
      var score = p.likes.length * 3 + p.comments.length * 5 + p.reposts.length * 4 + p.views / 50;
      return score / Math.pow(ageH + 2, 1.35);
    },

    /* ------------------------------------------------------- Мутации ---- */
    createPost: function (data) {
      var me = this.me();
      if (!me) return null;
      var post = {
        id: U.uid("p"),
        authorId: me.id,
        text: data.text || "",
        media: data.media || null,
        gameId: data.gameId || null,
        clanId: data.clanId || null,
        type: data.type || "text",
        poll: data.poll || null,
        likes: [],
        comments: [],
        reposts: [],
        repostOf: data.repostOf || null,
        views: U.rndInt(3, 40),
        createdAt: Date.now(),
        pinned: false
      };
      this.db.posts.unshift(post);
      this.awardXP(me.id, 25, "Новый пост");
      this.checkAchievements(me.id);
      this.commit("post:new", post);
      return post;
    },

    deletePost: function (id) {
      var i = this.db.posts.findIndex(function (p) { return p.id === id; });
      if (i < 0) return false;
      this.db.posts.splice(i, 1);
      this.db.users.forEach(function (u) {
        u.saved = u.saved.filter(function (s) { return s !== id; });
      });
      this.commit("post:delete", id);
      return true;
    },

    toggleLike: function (postId) {
      var me = this.me(), p = this.post(postId);
      if (!me || !p) return false;
      var i = p.likes.indexOf(me.id);
      if (i >= 0) {
        p.likes.splice(i, 1);
      } else {
        p.likes.push(me.id);
        if (p.authorId !== me.id) {
          this.notify(p.authorId, "like", me.id, p.id, "оценил(а) вашу публикацию");
          this.awardXP(p.authorId, 5, "Лайк на посте");
        }
      }
      this.checkAchievements(p.authorId);
      this.commit("post:like", p);
      return i < 0;
    },

    toggleSave: function (postId) {
      var me = this.me();
      if (!me) return false;
      var i = me.saved.indexOf(postId);
      if (i >= 0) me.saved.splice(i, 1);
      else me.saved.unshift(postId);
      this.commit("post:save", postId);
      return i < 0;
    },

    repost: function (postId, comment) {
      var me = this.me(), src = this.post(postId);
      if (!me || !src) return null;
      if (src.reposts.indexOf(me.id) < 0) src.reposts.push(me.id);
      var post = this.createPost({
        text: comment || "",
        repostOf: src.id,
        gameId: src.gameId,
        type: "repost"
      });
      if (src.authorId !== me.id) {
        this.notify(src.authorId, "repost", me.id, src.id, "поделился(ась) вашей публикацией");
      }
      this.commit("post:repost", post);
      return post;
    },

    addComment: function (postId, text) {
      var me = this.me(), p = this.post(postId);
      if (!me || !p || !text.trim()) return null;
      var c = {
        id: U.uid("c"),
        authorId: me.id,
        text: text.trim(),
        likes: [],
        createdAt: Date.now()
      };
      p.comments.push(c);
      if (p.authorId !== me.id) {
        this.notify(p.authorId, "comment", me.id, p.id, "прокомментировал(а): «" + text.slice(0, 40) + "»");
      }
      this.awardXP(me.id, 8, "Комментарий");
      this.commit("post:comment", { post: p, comment: c });
      return c;
    },

    deleteComment: function (postId, commentId) {
      var p = this.post(postId);
      if (!p) return false;
      p.comments = p.comments.filter(function (c) { return c.id !== commentId; });
      this.commit("post:comment:delete", { postId: postId, commentId: commentId });
      return true;
    },

    likeComment: function (postId, commentId) {
      var me = this.me(), p = this.post(postId);
      if (!me || !p) return;
      var c = p.comments.find(function (x) { return x.id === commentId; });
      if (!c) return;
      var i = c.likes.indexOf(me.id);
      if (i >= 0) c.likes.splice(i, 1);
      else c.likes.push(me.id);
      this.commit("post:comment:like", c);
    },

    votePoll: function (postId, optionIndex) {
      var me = this.me(), p = this.post(postId);
      if (!me || !p || !p.poll) return;
      p.poll.options.forEach(function (o) {
        o.votes = o.votes.filter(function (v) { return v !== me.id; });
      });
      p.poll.options[optionIndex].votes.push(me.id);
      this.commit("post:vote", p);
    },

    /* ------------------------------------------------------- Подписки --- */
    toggleFollow: function (targetId) {
      var me = this.me(), t = this.user(targetId);
      if (!me || !t || me.id === t.id) return false;
      var i = me.following.indexOf(t.id);
      if (i >= 0) {
        me.following.splice(i, 1);
        t.followers = t.followers.filter(function (x) { return x !== me.id; });
      } else {
        me.following.push(t.id);
        t.followers.push(me.id);
        this.notify(t.id, "follow", me.id, me.id, "подписался(ась) на вас");
        this.awardXP(me.id, 10, "Новая подписка");
      }
      this.checkAchievements(t.id);
      this.commit("user:follow", { me: me, target: t });
      return i < 0;
    },

    updateProfile: function (patch) {
      var me = this.me();
      if (!me) return null;
      Object.assign(me, patch);
      this.commit("user:update", me);
      return me;
    },

    /* ----------------------------------------------------- Библиотека --- */
    setLibrary: function (gameId, status, patch) {
      var me = this.me();
      if (!me) return;
      var entry = me.library.find(function (l) { return l.gameId === gameId; });
      if (!entry) {
        entry = { gameId: gameId, status: status || "playing", hours: 0, addedAt: Date.now() };
        me.library.unshift(entry);
        this.awardXP(me.id, 15, "Игра добавлена в библиотеку");
      } else if (status) {
        entry.status = status;
      }
      if (patch) Object.assign(entry, patch);
      this.checkAchievements(me.id);
      this.commit("library:change", entry);
      return entry;
    },

    removeLibrary: function (gameId) {
      var me = this.me();
      if (!me) return;
      me.library = me.library.filter(function (l) { return l.gameId !== gameId; });
      this.commit("library:change", null);
    },

    /* --------------------------------------------------------- Отзывы --- */
    addReview: function (gameId, rating, text) {
      var me = this.me();
      if (!me) return null;
      var existing = this.db.reviews.find(function (r) {
        return r.gameId === gameId && r.userId === me.id;
      });
      if (existing) {
        existing.rating = rating;
        existing.text = text;
        existing.createdAt = Date.now();
      } else {
        existing = {
          id: U.uid("r"),
          gameId: gameId,
          userId: me.id,
          rating: rating,
          text: text,
          likes: [],
          createdAt: Date.now()
        };
        this.db.reviews.unshift(existing);
        this.awardXP(me.id, 30, "Отзыв на игру");
      }
      this.recalcGameRating(gameId);
      this.checkAchievements(me.id);
      this.commit("review:new", existing);
      return existing;
    },

    reviewsFor: function (gameId) {
      return this.db.reviews.filter(function (r) { return r.gameId === gameId; });
    },

    recalcGameRating: function (gameId) {
      var g = this.game(gameId);
      if (!g) return;
      var rs = this.reviewsFor(gameId);
      if (!rs.length) {
        g.rating = 0;
        g.votes = 0;
        return;
      }
      var sum = rs.reduce(function (a, r) { return a + r.rating; }, 0);
      g.rating = Math.round((sum / rs.length) * 10) / 10;
      g.votes = rs.length;
    },

    /* ----------------------------------------------- Каталог игр -------- */
    /** Добавляет игру в общий каталог (из внешнего источника или вручную) */
    addGame: function (game) {
      var existing = this.game(game.id);
      if (existing) return existing;
      this.db.games.unshift(game);
      this.awardXP(this.sessionId(), 20, "Игра добавлена в каталог");
      this.commit("game:new", game);
      return game;
    },

    removeGame: function (gameId) {
      this.db.games = this.db.games.filter(function (g) { return g.id !== gameId; });
      this.db.reviews = this.db.reviews.filter(function (r) { return r.gameId !== gameId; });
      this.db.users.forEach(function (u) {
        u.library = u.library.filter(function (l) { return l.gameId !== gameId; });
      });
      this.commit("game:delete", gameId);
    },

    /** Сколько игроков держит игру в библиотеке */
    playersOf: function (gameId) {
      return this.db.users.filter(function (u) {
        return u.library.some(function (l) { return l.gameId === gameId; });
      }).length;
    },

    /* ---------------------------------------------------------- Кланы --- */
    createClan: function (data) {
      var me = this.me();
      if (!me) return null;
      var clan = {
        id: U.uid("cl"),
        name: data.name,
        tag: (data.tag || data.name.slice(0, 4)).toUpperCase(),
        emoji: data.emoji || "🛡️",
        description: data.description || "",
        gameId: data.gameId || null,
        ownerId: me.id,
        members: [me.id],
        open: data.open !== false,
        createdAt: Date.now()
      };
      this.db.clans.unshift(clan);
      me.clans.push(clan.id);
      this.awardXP(me.id, 50, "Создан клан");
      this.commit("clan:new", clan);
      return clan;
    },

    toggleClan: function (clanId) {
      var me = this.me(), c = this.clan(clanId);
      if (!me || !c) return false;
      var i = c.members.indexOf(me.id);
      if (i >= 0) {
        /* null — действие невозможно, чтобы интерфейс не врал «вы вышли» */
        if (c.ownerId === me.id) return null;
        c.members.splice(i, 1);
        me.clans = me.clans.filter(function (x) { return x !== clanId; });
      } else {
        c.members.push(me.id);
        me.clans.push(clanId);
        this.awardXP(me.id, 20, "Вступление в клан");
      }
      this.commit("clan:change", c);
      return i < 0;
    },

    /* -------------------------------------------------------- Турниры --- */
    createTournament: function (data) {
      var me = this.me();
      if (!me) return null;
      var t = {
        id: U.uid("t"),
        title: data.title,
        gameId: data.gameId || null,
        prize: data.prize || "Без призового фонда",
        format: data.format || "1×1, single elimination",
        slots: Math.max(2, Number(data.slots) || 8),
        description: data.description || "",
        ownerId: me.id,
        participants: [me.id],
        startsAt: data.startsAt || Date.now() + 7 * 86400000,
        createdAt: Date.now(),
        bracket: null
      };
      this.db.tournaments.unshift(t);
      this.awardXP(me.id, 60, "Создан турнир");
      this.checkAchievements(me.id);
      this.commit("tournament:new", t);
      return t;
    },

    deleteTournament: function (tid) {
      this.db.tournaments = this.db.tournaments.filter(function (t) { return t.id !== tid; });
      this.commit("tournament:delete", tid);
    },

    /** Сетка плей-офф по текущим участникам */
    buildBracket: function (tid) {
      var t = this.tournament(tid);
      if (!t) return null;
      var self = this;
      var names = t.participants.map(function (id) {
        var u = self.user(id);
        return u ? u.name : "—";
      });
      if (names.length < 2) return null;
      /* Дополняем до степени двойки метками «свободно» */
      var size = 2;
      while (size < names.length) size *= 2;
      while (names.length < size) names.push("свободно");

      var rounds = [];
      var current = names.slice();
      var titles = ["1/8 финала", "1/4 финала", "1/2 финала", "Финал"];
      while (current.length > 1) {
        var matches = [];
        for (var i = 0; i < current.length; i += 2) {
          matches.push({ a: current[i], b: current[i + 1], sa: 0, sb: 0 });
        }
        rounds.push({ title: titles[Math.max(0, titles.length - Math.log2(current.length))] || "Раунд", matches: matches });
        current = matches.map(function (m) { return m.a; });
      }
      t.bracket = rounds;
      this.commit("tournament:change", t);
      return rounds;
    },

    toggleTournament: function (tid) {
      var me = this.me(), t = this.tournament(tid);
      if (!me || !t) return false;
      var i = t.participants.indexOf(me.id);
      if (i >= 0) {
        t.participants.splice(i, 1);
      } else {
        if (t.participants.length >= t.slots) return false;
        t.participants.push(me.id);
        this.awardXP(me.id, 40, "Регистрация на турнир");
        this.notify(me.id, "tournament", me.id, t.id, "Вы зарегистрированы: " + t.title);
      }
      this.checkAchievements(me.id);
      this.commit("tournament:change", t);
      return i < 0;
    },

    /* --------------------------------------------------------- Чаты ----- */
    chatsFor: function (userId) {
      return this.db.chats
        .filter(function (c) { return c.members.indexOf(userId) >= 0; })
        .sort(function (a, b) {
          var la = a.messages.length ? a.messages[a.messages.length - 1].createdAt : a.createdAt;
          var lb = b.messages.length ? b.messages[b.messages.length - 1].createdAt : b.createdAt;
          return lb - la;
        });
    },

    findOrCreateChat: function (otherId) {
      var me = this.me();
      if (!me) return null;
      var found = this.db.chats.find(function (c) {
        return !c.group && c.members.length === 2 &&
          c.members.indexOf(me.id) >= 0 && c.members.indexOf(otherId) >= 0;
      });
      if (found) return found;
      var chat = {
        id: U.uid("ch"),
        members: [me.id, otherId],
        group: false,
        title: null,
        messages: [],
        createdAt: Date.now()
      };
      this.db.chats.unshift(chat);
      this.commit("chat:new", chat);
      return chat;
    },

    sendMessage: function (chatId, text, senderId) {
      var chat = this.chat(chatId);
      if (!chat || !text.trim()) return null;
      var sender = senderId || this.sessionId();
      var msg = {
        id: U.uid("m"),
        senderId: sender,
        text: text.trim(),
        createdAt: Date.now(),
        readBy: [sender]
      };
      chat.messages.push(msg);
      if (sender === this.sessionId()) this.awardXP(sender, 3, "Сообщение");
      this.commit("chat:message", { chat: chat, message: msg });
      return msg;
    },

    markChatRead: function (chatId) {
      var chat = this.chat(chatId), me = this.sessionId();
      if (!chat || !me) return;
      var changed = false;
      chat.messages.forEach(function (m) {
        if (m.readBy.indexOf(me) < 0) {
          m.readBy.push(me);
          changed = true;
        }
      });
      if (changed) this.commit("chat:read", chat);
    },

    unreadMessages: function () {
      var me = this.sessionId();
      if (!me) return 0;
      return this.chatsFor(me).reduce(function (sum, c) {
        return sum + c.messages.filter(function (m) {
          return m.senderId !== me && m.readBy.indexOf(me) < 0;
        }).length;
      }, 0);
    },

    /* --------------------------------------------------- Уведомления ---- */
    notify: function (userId, type, actorId, entityId, text) {
      var prefs = this.prefs();
      if (type === "like" && !prefs.notifyLikes && userId === this.sessionId()) return;
      if (type === "comment" && !prefs.notifyComments && userId === this.sessionId()) return;
      if (type === "follow" && !prefs.notifyFollows && userId === this.sessionId()) return;
      var n = {
        id: U.uid("n"),
        userId: userId,
        type: type,
        actorId: actorId,
        entityId: entityId,
        text: text,
        read: false,
        createdAt: Date.now()
      };
      this.db.notifications.unshift(n);
      if (this.db.notifications.length > 300) this.db.notifications.length = 300;
      GH.emit("notify:new", n);
      return n;
    },

    notificationsFor: function (userId) {
      return this.db.notifications.filter(function (n) { return n.userId === userId; });
    },

    unreadNotifications: function () {
      var me = this.sessionId();
      if (!me) return 0;
      return this.db.notifications.filter(function (n) {
        return n.userId === me && !n.read;
      }).length;
    },

    markNotificationsRead: function (ids) {
      var me = this.sessionId();
      this.db.notifications.forEach(function (n) {
        if (n.userId === me && (!ids || ids.indexOf(n.id) >= 0)) n.read = true;
      });
      this.commit("notify:read");
    },

    /* --------------------------------------------------- Опыт и уровни -- */
    levelOf: function (xp) {
      return Math.floor(Math.sqrt((xp || 0) / 120)) + 1;
    },

    xpForLevel: function (level) {
      return Math.pow(level - 1, 2) * 120;
    },

    levelProgress: function (user) {
      var lvl = this.levelOf(user.xp);
      var cur = this.xpForLevel(lvl);
      var next = this.xpForLevel(lvl + 1);
      return {
        level: lvl,
        current: user.xp - cur,
        needed: next - cur,
        percent: Math.round(((user.xp - cur) / (next - cur)) * 100)
      };
    },

    awardXP: function (userId, amount, reason) {
      var u = this.user(userId);
      if (!u) return;
      var before = this.levelOf(u.xp);
      u.xp += amount;
      u.coins += Math.round(amount / 5);
      var after = this.levelOf(u.xp);
      if (after > before) {
        this.notify(u.id, "achievement", u.id, null, "Новый уровень " + after + "!");
        GH.emit("level:up", { user: u, level: after });
      }
      GH.emit("xp:gain", { user: u, amount: amount, reason: reason });
    },

    /* ------------------------------------------------------ Достижения -- */
    achievements: function () {
      return this.db.achievements;
    },

    checkAchievements: function (userId) {
      var u = this.user(userId);
      if (!u) return;
      var self = this;
      var myPosts = this.db.posts.filter(function (p) { return p.authorId === u.id; });
      var likesGot = myPosts.reduce(function (a, p) { return a + p.likes.length; }, 0);
      var stats = {
        posts: myPosts.length,
        likes: likesGot,
        followers: u.followers.length,
        library: u.library.length,
        reviews: this.db.reviews.filter(function (r) { return r.userId === u.id; }).length,
        clans: u.clans.length,
        tournaments: this.db.tournaments.filter(function (t) {
          return t.participants.indexOf(u.id) >= 0;
        }).length,
        level: this.levelOf(u.xp)
      };
      this.db.achievements.forEach(function (a) {
        if (u.badges.indexOf(a.id) >= 0) return;
        if ((stats[a.metric] || 0) >= a.goal) {
          u.badges.push(a.id);
          self.awardXP(u.id, a.xp, "Достижение: " + a.title);
          self.notify(u.id, "achievement", u.id, a.id, "Получено достижение «" + a.title + "»");
          GH.emit("achievement:unlock", { user: u, achievement: a });
        }
      });
    },

    achievementProgress: function (userId, ach) {
      var u = this.user(userId);
      if (!u) return 0;
      var myPosts = this.db.posts.filter(function (p) { return p.authorId === u.id; });
      var map = {
        posts: myPosts.length,
        likes: myPosts.reduce(function (a, p) { return a + p.likes.length; }, 0),
        followers: u.followers.length,
        library: u.library.length,
        reviews: this.db.reviews.filter(function (r) { return r.userId === u.id; }).length,
        clans: u.clans.length,
        tournaments: this.db.tournaments.filter(function (t) {
          return t.participants.indexOf(u.id) >= 0;
        }).length,
        level: this.levelOf(u.xp)
      };
      return Math.min(100, Math.round(((map[ach.metric] || 0) / ach.goal) * 100));
    },

    /* ---------------------------------------------------------- Поиск --- */
    search: function (query) {
      var q = String(query || "").trim().toLowerCase().replace(/^#/, "");
      if (!q) return { users: [], games: [], posts: [], clans: [] };
      var has = function (s) { return String(s || "").toLowerCase().indexOf(q) >= 0; };
      return {
        users: this.db.users.filter(function (u) {
          return has(u.username) || has(u.name) || has(u.bio || "");
        }),
        games: this.db.games.filter(function (g) {
          return has(g.title) || has(g.genre.join(" ")) || has(g.developer);
        }),
        posts: this.db.posts.filter(function (p) { return has(p.text); }),
        clans: this.db.clans.filter(function (c) {
          return has(c.name) || has(c.tag) || has(c.description);
        })
      };
    },

    /* ------------------------------------------------------- Рейтинги --- */
    leaderboard: function (sortKey) {
      var self = this;
      var rows = this.db.users.map(function (u) {
        var posts = self.db.posts.filter(function (p) { return p.authorId === u.id; });
        return {
          user: u,
          xp: u.xp,
          level: self.levelOf(u.xp),
          followers: u.followers.length,
          posts: posts.length,
          likes: posts.reduce(function (a, p) { return a + p.likes.length; }, 0),
          hours: u.library.reduce(function (a, l) { return a + (l.hours || 0); }, 0),
          badges: u.badges.length
        };
      });
      rows.sort(function (a, b) { return b[sortKey || "xp"] - a[sortKey || "xp"]; });
      return rows;
    },

    /** Рекомендации: кого читать */
    suggestions: function (limit) {
      var me = this.me();
      if (!me) return [];
      return this.db.users
        .filter(function (u) {
          return u.id !== me.id && me.following.indexOf(u.id) < 0;
        })
        .sort(function (a, b) { return b.followers.length - a.followers.length; })
        .slice(0, limit || 4);
    },

    /** Игры в тренде — по числу упоминаний в свежих постах */
    trendingGames: function (limit) {
      var counts = {};
      var since = Date.now() - 86400000 * 7;
      this.db.posts.forEach(function (p) {
        if (p.gameId && p.createdAt > since) counts[p.gameId] = (counts[p.gameId] || 0) + 1;
      });
      var self = this;
      return Object.keys(counts)
        .map(function (id) { return { game: self.game(id), mentions: counts[id] }; })
        .filter(function (x) { return x.game; })
        .sort(function (a, b) { return b.mentions - a.mentions; })
        .slice(0, limit || 5);
    },

    /** Популярные теги из текстов постов */
    trendingTags: function (limit) {
      var counts = {};
      this.db.posts.forEach(function (p) {
        (p.text.match(/#[a-zA-Zа-яА-ЯёЁ0-9_]{2,24}/g) || []).forEach(function (t) {
          var k = t.toLowerCase();
          counts[k] = (counts[k] || 0) + 1;
        });
      });
      return Object.keys(counts)
        .map(function (t) { return { tag: t, count: counts[t] }; })
        .sort(function (a, b) { return b.count - a.count; })
        .slice(0, limit || 6);
    }
  });

  GH.store = store;
})();
