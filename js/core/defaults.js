/* ==========================================================================
   Stremt — начальное состояние базы.
   Сеть стартует полностью пустой: ни игроков, ни постов, ни игр.
   Всё наполняют сами пользователи. Здесь лежит только каталог достижений
   и структура пустой базы.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});

  /* Каталог достижений — это правила, а не пользовательские данные */
  var ACHIEVEMENTS = [
    { id: "a_first_post", icon: "✍️", title: "Первое слово", desc: "Опубликуйте первый пост", metric: "posts", goal: 1, xp: 40 },
    { id: "a_10_posts", icon: "📣", title: "Голос комьюнити", desc: "10 публикаций", metric: "posts", goal: 10, xp: 120 },
    { id: "a_50_likes", icon: "❤️", title: "Народный любимец", desc: "50 лайков на ваших постах", metric: "likes", goal: 50, xp: 200 },
    { id: "a_10_followers", icon: "👥", title: "Первый круг", desc: "10 подписчиков", metric: "followers", goal: 10, xp: 150 },
    { id: "a_library_5", icon: "🎮", title: "Коллекционер", desc: "5 игр в библиотеке", metric: "library", goal: 5, xp: 100 },
    { id: "a_library_15", icon: "🏛️", title: "Архивариус", desc: "15 игр в библиотеке", metric: "library", goal: 15, xp: 260 },
    { id: "a_review_3", icon: "⭐", title: "Критик", desc: "3 отзыва на игры", metric: "reviews", goal: 3, xp: 180 },
    { id: "a_clan", icon: "🛡️", title: "Не один", desc: "Вступите в клан или создайте свой", metric: "clans", goal: 1, xp: 90 },
    { id: "a_tournament", icon: "🏆", title: "Претендент", desc: "Участие в турнире", metric: "tournaments", goal: 1, xp: 130 },
    { id: "a_level_5", icon: "🚀", title: "Разгон", desc: "Достигните 5 уровня", metric: "level", goal: 5, xp: 220 },
    { id: "a_level_10", icon: "👑", title: "Ветеран", desc: "Достигните 10 уровня", metric: "level", goal: 10, xp: 500 }
  ];

  /** Аватары-заготовки: их можно выбрать, если не хочется грузить своё фото */
  var AVATAR_PRESETS = [];
  for (var i = 1; i <= 12; i++) {
    AVATAR_PRESETS.push("assets/avatars/u" + ("0" + i).slice(-2) + ".jpg");
  }

  var CLAN_ICONS = ["🛡️", "⚔️", "🏎️", "🚀", "🐉", "🔥", "🌿", "🤖", "👾", "🃏", "🌠", "🧊", "🐺", "🦅", "🎯", "💀"];

  var GAME_EMOJI = ["🎮", "🕹️", "⚔️", "🚀", "🏎️", "🧩", "🐉", "🏹", "🛸", "🧟", "⛏️", "🃏", "🏰", "🌌", "🥊", "🎲"];

  GH.defaults = {
    achievements: ACHIEVEMENTS,
    avatarPresets: AVATAR_PRESETS,
    clanIcons: CLAN_ICONS,
    gameEmoji: GAME_EMOJI,

    emptyDB: function () {
      return {
        schema: 2,
        createdAt: Date.now(),
        users: [],
        posts: [],
        games: [],
        reviews: [],
        clans: [],
        chats: [],
        tournaments: [],
        notifications: [],
        achievements: ACHIEVEMENTS.slice()
      };
    }
  };
})();
