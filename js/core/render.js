/* ==========================================================================
   Stremt — общие рендереры (посты, комментарии, карточки игр и людей)
   и делегированная обработка действий над постами.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;
  var R = (GH.render = {});

  function profileHref(user) {
    return GH.pageUrl("profile.html") + "?u=" + encodeURIComponent(user.username);
  }

  function gameHref(game) {
    return GH.pageUrl("game.html") + "?id=" + game.id;
  }

  /* ------------------------------------------------------------- Медиа -- */
  R.media = function (media) {
    if (!media) return "";
    if (media.kind === "image") {
      return (
        '<div class="post__media" data-act="media">' +
        '<img src="' + GH.asset(media.src) + '" alt="Вложение" loading="lazy">' +
        "</div>"
      );
    }
    return (
      '<div class="post__media" data-act="media">' +
      '<div class="media-art" style="--art-grad:' + U.gradient(media.label || media.emoji || "art") + '">' +
      "<div>" +
      '<div class="media-art__emoji">' + (media.emoji || "🎮") + "</div>" +
      (media.label ? '<div class="media-art__label">' + U.esc(media.label) + "</div>" : "") +
      (media.sub ? '<div class="media-art__sub">' + U.esc(media.sub) + "</div>" : "") +
      "</div></div></div>"
    );
  };

  /* -------------------------------------------------------------- Опрос -- */
  R.poll = function (post, meId) {
    var poll = post.poll;
    if (!poll) return "";
    var total = poll.options.reduce(function (a, o) { return a + o.votes.length; }, 0);
    var voted = poll.options.some(function (o) { return o.votes.indexOf(meId) >= 0; });
    var html = '<div class="poll">';
    if (poll.question) html += '<div class="semi mb8">' + U.esc(poll.question) + "</div>";
    poll.options.forEach(function (o, i) {
      var pct = total ? Math.round((o.votes.length / total) * 100) : 0;
      var mine = o.votes.indexOf(meId) >= 0;
      html +=
        '<button class="poll__opt' + (mine ? " is-voted" : "") + '" data-act="vote" data-i="' + i + '">' +
        (voted ? '<span class="poll__fill" style="--w:' + pct + '%"></span>' : "") +
        "<span>" + U.esc(o.text) + (mine ? " " + GH.icon("check", 14) : "") + "</span>" +
        (voted ? '<span class="muted t-sm mono">' + pct + "%</span>" : "") +
        "</button>";
    });
    html +=
      '<div class="muted t-xs mt4">' + U.numWord(total, ["голос", "голоса", "голосов"]) +
      (voted ? "" : " · нажмите, чтобы проголосовать") + "</div></div>";
    return html;
  };

  /* -------------------------------------------------------------- Пост --- */
  R.post = function (post, opts) {
    opts = opts || {};
    var store = GH.store;
    var me = store.me();
    var meId = me ? me.id : null;
    var author = store.user(post.authorId);
    if (!author) return "";

    var game = post.gameId ? store.game(post.gameId) : null;
    var clan = post.clanId ? store.clan(post.clanId) : null;
    var liked = meId && post.likes.indexOf(meId) >= 0;
    var saved = me && me.saved.indexOf(post.id) >= 0;
    var reposted = meId && post.reposts.indexOf(meId) >= 0;
    var lvl = store.levelOf(author.xp);

    var head =
      '<div class="post__head">' +
      '<a href="' + profileHref(author) + '">' + U.avatarLive(author, "md") + "</a>" +
      '<div class="grow">' +
      '<a class="post__author" href="' + profileHref(author) + '">' + U.esc(author.name) +
      (author.verified ? '<span class="verified">' + GH.icon("checkCircle", 15) + "</span>" : "") +
      '<span class="level-pill">' + GH.icon("zap", 11) + lvl + "</span>" +
      "</a>" +
      '<div class="post__meta">' +
      "<span>@" + U.esc(author.username) + "</span><span>·</span>" +
      '<span title="' + U.dateFull(post.createdAt) + '">' + U.timeAgo(post.createdAt) + "</span>" +
      (clan ? '<span>·</span><a href="' + GH.pageUrl("clan.html") + "?id=" + clan.id + '">' + clan.emoji + " " + U.esc(clan.name) + "</a>" : "") +
      "</div></div>" +
      '<button class="icon-btn icon-btn--ghost icon-btn--sm" data-act="menu" aria-label="Меню публикации">' +
      GH.icon("more", 18) + "</button></div>";

    var quoted = "";
    if (post.repostOf) {
      var src = store.post(post.repostOf);
      var srcAuthor = src ? store.user(src.authorId) : null;
      if (src && srcAuthor) {
        quoted =
          '<div class="card card--pad-sm mt12">' +
          '<div class="row g8 mb8">' + U.avatar(srcAuthor, "xs") +
          '<a class="semi t-sm" href="' + profileHref(srcAuthor) + '">' + U.esc(srcAuthor.name) + "</a>" +
          '<span class="muted t-xs">· ' + U.timeAgo(src.createdAt) + "</span></div>" +
          '<div class="t-sm dim">' + U.rich(src.text) + "</div>" +
          R.media(src.media) +
          "</div>";
      } else {
        quoted = '<div class="card card--pad-sm mt12 muted t-sm">Исходная публикация недоступна</div>';
      }
    }

    var gameTag = game
      ? '<a class="tag-game" href="' + gameHref(game) + '">' +
        '<span class="tag-game__cover" style="background:' + U.gradient(game.title) + '">' + game.emoji + "</span>" +
        U.esc(game.title) + "</a>"
      : "";

    var stats =
      '<div class="post__stats">' +
      "<span>" + GH.icon("eye", 13) + " " + U.formatNum(post.views) + "</span>" +
      "<span>" + U.numWord(post.likes.length, ["лайк", "лайка", "лайков"]) + "</span>" +
      "<span>" + U.numWord(post.comments.length, ["комментарий", "комментария", "комментариев"]) + "</span>" +
      (post.reposts.length ? "<span>" + U.numWord(post.reposts.length, ["репост", "репоста", "репостов"]) + "</span>" : "") +
      "</div>";

    var actions =
      '<div class="post__actions">' +
      '<button class="act act--like' + (liked ? " is-on" : "") + '" data-act="like">' +
      GH.icon("heart", 18) + "<span>" + (post.likes.length || "") + "</span></button>" +
      '<button class="act act--comment" data-act="comment">' + GH.icon("message", 18) +
      "<span>" + (post.comments.length || "") + "</span></button>" +
      '<button class="act act--share' + (reposted ? " is-on" : "") + '" data-act="repost">' +
      GH.icon("repeat", 18) + "<span>" + (post.reposts.length || "") + "</span></button>" +
      '<button class="act act--save' + (saved ? " is-on" : "") + '" data-act="save">' +
      GH.icon("bookmark", 18) + "</button>" +
      '<button class="act act--share" data-act="share" style="margin-left:auto">' +
      GH.icon("share", 18) + "</button></div>";

    return (
      '<article class="post relative" data-post="' + post.id + '">' +
      (post.pinned ? '<div class="post__repost">' + GH.icon("pin", 14) + " Закреплено</div>" : "") +
      (post.type === "repost" ? '<div class="post__repost">' + GH.icon("repeat", 14) + " Репост</div>" : "") +
      head +
      (post.text ? '<div class="post__text">' + U.rich(post.text) + "</div>" : "") +
      (gameTag ? '<div class="mt12">' + gameTag + "</div>" : "") +
      R.media(post.media) +
      R.poll(post, meId) +
      quoted +
      stats +
      actions +
      '<div class="comments hidden" data-comments></div>' +
      "</article>"
    );
  };

  /* ------------------------------------------------------ Комментарии --- */
  R.comments = function (post) {
    var store = GH.store;
    var me = store.me();
    var html = "";

    if (me) {
      html +=
        '<form class="comment-form" data-comment-form>' +
        U.avatar(me, "sm") +
        '<input class="input" name="text" placeholder="Написать комментарий…" maxlength="400" autocomplete="off">' +
        '<button class="btn btn--primary btn--sm" type="submit">' + GH.icon("send", 15) + "</button>" +
        "</form>";
    }

    if (!post.comments.length) {
      html += '<div class="muted t-sm">Пока никто не комментировал. Будьте первым.</div>';
      return html;
    }

    post.comments
      .slice()
      .sort(function (a, b) { return a.createdAt - b.createdAt; })
      .forEach(function (c) {
        var a = store.user(c.authorId);
        if (!a) return;
        var mine = me && (c.authorId === me.id || post.authorId === me.id);
        var liked = me && c.likes.indexOf(me.id) >= 0;
        html +=
          '<div class="comment" data-comment="' + c.id + '">' +
          '<a href="' + profileHref(a) + '">' + U.avatar(a, "sm") + "</a>" +
          '<div class="grow">' +
          '<div class="comment__bubble">' +
          '<a class="comment__author" href="' + profileHref(a) + '">' + U.esc(a.name) + "</a>" +
          '<div class="comment__text">' + U.rich(c.text) + "</div></div>" +
          '<div class="comment__actions">' +
          '<button data-act="comment-like"' + (liked ? ' class="accent"' : "") + ">" +
          (liked ? "Нравится" : "Нравится") + (c.likes.length ? " · " + c.likes.length : "") + "</button>" +
          "<span>" + U.timeAgo(c.createdAt) + "</span>" +
          (mine ? '<button data-act="comment-delete">Удалить</button>' : "") +
          "</div></div></div>";
      });
    return html;
  };

  /* ---------------------------------------------------------- Карточки -- */
  /**
   * Обложка игры: внешняя картинка, а если её нет или она не загрузилась —
   * градиент с эмодзи.
   */
  R.gameCover = function (game) {
    /* Эмодзи лежит под картинкой: если обложка не загрузится, img удалит себя */
    return (
      '<span class="game-cover__emoji">' + (game.emoji || "🎮") + "</span>" +
      (game.cover
        ? '<img class="game-cover__img" src="' + GH.asset(game.cover) + '" alt="' +
          U.esc(game.title) + '" loading="lazy" onerror="this.remove()">'
        : "")
    );
  };

  /** Мини-обложка для списков */
  R.gameThumb = function (game, size) {
    var s = size || 34;
    var style = "width:" + s + "px;height:" + s + "px;font-size:" + Math.round(s / 2) +
      "px;background:" + U.gradient(game.title) + ";overflow:hidden;flex-shrink:0";
    return (
      '<span class="tag-game__cover" style="' + style + '">' +
      (game.cover
        ? '<img src="' + GH.asset(game.cover) + '" alt="" loading="lazy" ' +
          'style="width:100%;height:100%;object-fit:cover" onerror="this.remove()">'
        : game.emoji || "🎮") +
      "</span>"
    );
  };

  R.gameCard = function (game, opts) {
    opts = opts || {};
    var me = GH.store.me();
    var inLib = me && me.library.some(function (l) { return l.gameId === game.id; });
    var players = GH.store.playersOf(game.id);
    return (
      '<a class="game-card" href="' + gameHref(game) + '" data-game="' + game.id + '">' +
      '<div class="game-cover" style="--art-grad:' + U.gradient(game.title) + '">' + R.gameCover(game) +
      (game.year ? '<span class="game-cover__badge">' + game.year + "</span>" : "") +
      (inLib ? '<span class="game-cover__badge" style="left:auto;right:10px">' + GH.icon("check", 12) + "</span>" : "") +
      "</div>" +
      '<div class="game-card__body">' +
      '<div class="game-card__title truncate">' + U.esc(game.title) + "</div>" +
      '<div class="game-card__meta truncate">' + U.esc(game.genre.join(" · ")) + "</div>" +
      '<div class="row between mt4">' +
      (game.votes
        ? '<span class="rating">' + GH.icon("star", 13) + game.rating.toFixed(1) + "</span>"
        : '<span class="muted t-xs">без оценок</span>') +
      '<span class="muted t-xs">' + (players ? U.numWord(players, ["игрок", "игрока", "игроков"]) : "") + "</span>" +
      "</div></div></a>"
    );
  };

  R.userRow = function (user, opts) {
    opts = opts || {};
    var me = GH.store.me();
    var following = me && me.following.indexOf(user.id) >= 0;
    var isMe = me && me.id === user.id;
    var btn = "";
    if (!isMe && opts.follow !== false) {
      btn =
        '<button class="btn btn--' + (following ? "ghost" : "soft") + ' btn--xs" data-follow="' + user.id + '">' +
        (following ? "Вы подписаны" : "Подписаться") + "</button>";
    }
    return (
      '<div class="user-row" data-user="' + user.id + '">' +
      '<a href="' + profileHref(user) + '">' + U.avatarLive(user, "sm") + "</a>" +
      '<div class="grow" style="min-width:0">' +
      '<a class="user-row__name truncate" href="' + profileHref(user) + '">' + U.esc(user.name) +
      (user.verified ? '<span class="verified">' + GH.icon("checkCircle", 13) + "</span>" : "") + "</a>" +
      '<div class="user-row__sub truncate">@' + U.esc(user.username) +
      " · " + GH.store.levelOf(user.xp) + " ур." + "</div></div>" + btn + "</div>"
    );
  };

  R.clanCard = function (clan) {
    var game = clan.gameId ? GH.store.game(clan.gameId) : null;
    var me = GH.store.me();
    var joined = me && clan.members.indexOf(me.id) >= 0;
    return (
      '<a class="clan-card" href="' + GH.pageUrl("clan.html") + "?id=" + clan.id + '">' +
      '<div class="clan-card__banner" style="--art-grad:' + U.gradient(clan.name) + '"></div>' +
      '<div class="clan-card__icon">' + clan.emoji + "</div>" +
      '<div class="card__body" style="padding:12px 16px 16px">' +
      '<div class="row g8"><h4 class="truncate">' + U.esc(clan.name) + "</h4>" +
      '<span class="chip chip--sm">' + U.esc(clan.tag) + "</span></div>" +
      '<p class="t-sm dim clamp-2 mt4">' + U.esc(clan.description) + "</p>" +
      '<div class="row between mt12">' +
      '<span class="muted t-xs">' + U.numWord(clan.members.length, ["участник", "участника", "участников"]) + "</span>" +
      (game ? '<span class="chip chip--sm">' + game.emoji + " " + U.esc(game.title) + "</span>" : "") +
      "</div>" +
      (joined ? '<div class="chip chip--accent chip--sm mt8">Вы участник</div>' : "") +
      "</div></a>"
    );
  };

  R.stars = function (rating, size) {
    var html = '<span class="stars">';
    for (var i = 1; i <= 5; i++) {
      html += GH.icon("star", size || 14, i <= Math.round(rating) ? "" : "is-empty");
    }
    return html + "</span>";
  };

  /* ------------------------------------------- Делегирование действий --- */
  /**
   * Подключает обработчики действий постов к контейнеру.
   * Работает для любых .post внутри, включая добавленные позже.
   */
  R.bindPosts = function (container, onChange) {
    if (!container || container.dataset.bound) return;
    container.dataset.bound = "1";
    var store = GH.store;

    function refresh(id) {
      var post = store.post(id);
      var node = container.querySelector('[data-post="' + id + '"]');
      if (!node) return;
      if (!post) {
        node.remove();
        if (onChange) onChange();
        return;
      }
      var wasOpen = !node.querySelector("[data-comments]").classList.contains("hidden");
      node.outerHTML = R.post(post);
      var fresh = container.querySelector('[data-post="' + id + '"]');
      if (wasOpen && fresh) {
        var box = fresh.querySelector("[data-comments]");
        box.classList.remove("hidden");
        box.innerHTML = R.comments(post);
      }
      if (onChange) onChange();
    }

    container.addEventListener("click", function (e) {
      var actionBtn = e.target.closest("[data-act]");
      var article = e.target.closest("[data-post]");
      if (!actionBtn || !article || !container.contains(article)) return;
      var id = article.dataset.post;
      var post = store.post(id);
      if (!post) return;
      var act = actionBtn.dataset.act;

      if (!store.me() && ["like", "repost", "save", "vote", "comment-like"].indexOf(act) >= 0) {
        GH.ui.toast("Войдите, чтобы взаимодействовать", "warn");
        return;
      }

      switch (act) {
        case "like": {
          var on = store.toggleLike(id);
          var btn = actionBtn;
          btn.classList.toggle("is-on", on);
          var counter = btn.querySelector("span");
          counter.textContent = post.likes.length || "";
          if (on) {
            btn.classList.add("just-liked");
            setTimeout(function () { btn.classList.remove("just-liked"); }, 450);
          }
          var statSpans = article.querySelectorAll(".post__stats span");
          if (statSpans[1]) statSpans[1].textContent = U.numWord(post.likes.length, ["лайк", "лайка", "лайков"]);
          break;
        }
        case "comment": {
          var box = article.querySelector("[data-comments]");
          if (box.classList.contains("hidden")) {
            box.innerHTML = R.comments(post);
            box.classList.remove("hidden");
            var input = box.querySelector("input");
            if (input) input.focus();
          } else {
            box.classList.add("hidden");
          }
          break;
        }
        case "save": {
          var savedNow = store.toggleSave(id);
          actionBtn.classList.toggle("is-on", savedNow);
          GH.ui.toast(savedNow ? "Сохранено в закладки" : "Убрано из закладок", "ok", 1800);
          break;
        }
        case "share": {
          var url = location.origin + location.pathname.replace(/[^/]*$/, "") + "feed.html?post=" + id;
          GH.ui.copyLink(url);
          break;
        }
        case "repost": {
          GH.ui.prompt({
            title: "Поделиться публикацией",
            label: "Добавьте комментарий (необязательно)",
            placeholder: "Что думаете?",
            okLabel: "Опубликовать"
          }).then(function (text) {
            if (text === null) return;
            store.repost(id, text);
            GH.ui.toast("Опубликовано в вашей ленте", "ok");
            refresh(id);
            if (onChange) onChange(true);
          });
          break;
        }
        case "vote": {
          store.votePoll(id, Number(actionBtn.dataset.i));
          refresh(id);
          break;
        }
        case "media": {
          var m = post.media;
          if (!m) break;
          GH.ui.lightbox(
            m.kind === "image"
              ? '<img src="' + GH.asset(m.src) + '" alt="">'
              : '<div class="media-art" style="--art-grad:' + U.gradient(m.label || "art") +
                ';width:min(760px,92vw)"><div><div class="media-art__emoji">' + (m.emoji || "🎮") +
                '</div><div class="media-art__label">' + U.esc(m.label || "") + "</div></div></div>"
          );
          break;
        }
        case "comment-like": {
          var cWrap = e.target.closest("[data-comment]");
          store.likeComment(id, cWrap.dataset.comment);
          var cbox = article.querySelector("[data-comments]");
          cbox.innerHTML = R.comments(store.post(id));
          break;
        }
        case "comment-delete": {
          var cw = e.target.closest("[data-comment]");
          store.deleteComment(id, cw.dataset.comment);
          refresh(id);
          break;
        }
        case "menu": {
          var me = store.me();
          var items = [];
          items.push({
            label: "Скопировать ссылку", icon: "link", onClick: function () {
              GH.ui.copyLink(location.origin + location.pathname.replace(/[^/]*$/, "") + "feed.html?post=" + id);
            }
          });
          if (post.gameId) {
            items.push({
              label: "Открыть игру", icon: "gamepad", onClick: function () {
                location.href = gameHref(store.game(post.gameId));
              }
            });
          }
          if (me && post.authorId === me.id) {
            items.push("-");
            items.push({
              label: post.pinned ? "Открепить" : "Закрепить", icon: "pin", onClick: function () {
                post.pinned = !post.pinned;
                store.commit("post:pin", post);
                refresh(id);
              }
            });
            items.push({
              label: "Удалить", icon: "trash", danger: true, onClick: function () {
                GH.ui.confirm({
                  title: "Удалить публикацию?",
                  text: "Действие необратимо — пост и комментарии к нему пропадут.",
                  okLabel: "Удалить",
                  danger: true
                }).then(function (ok) {
                  if (!ok) return;
                  store.deletePost(id);
                  refresh(id);
                  GH.ui.toast("Публикация удалена", "ok");
                });
              }
            });
          } else {
            items.push("-");
            items.push({
              label: "Пожаловаться", icon: "flag", danger: true, onClick: function () {
                GH.ui.toast("Жалоба отправлена модераторам", "info");
              }
            });
          }
          GH.ui.menu(actionBtn, items);
          break;
        }
      }
    });

    container.addEventListener("submit", function (e) {
      var form = e.target.closest("[data-comment-form]");
      if (!form) return;
      e.preventDefault();
      var article = form.closest("[data-post]");
      var input = form.querySelector("input");
      var text = input.value.trim();
      if (!text) return;
      if (!store.me()) {
        GH.ui.toast("Войдите, чтобы комментировать", "warn");
        return;
      }
      store.addComment(article.dataset.post, text);
      input.value = "";
      var post = store.post(article.dataset.post);
      var box = article.querySelector("[data-comments]");
      box.innerHTML = R.comments(post);
      var counter = article.querySelector('[data-act="comment"] span');
      if (counter) counter.textContent = post.comments.length || "";
      box.querySelector("input").focus();
    });
  };

  /** Кнопки «Подписаться» в любых списках */
  R.bindFollow = function (container) {
    if (!container || container.dataset.followBound) return;
    container.dataset.followBound = "1";
    container.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-follow]");
      if (!btn) return;
      if (!GH.store.me()) {
        GH.ui.toast("Войдите, чтобы подписываться", "warn");
        return;
      }
      var on = GH.store.toggleFollow(btn.dataset.follow);
      btn.textContent = on ? "Вы подписаны" : "Подписаться";
      btn.classList.toggle("btn--ghost", on);
      btn.classList.toggle("btn--soft", !on);
    });
  };
})();
