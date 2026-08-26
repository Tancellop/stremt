/* ==========================================================================
   Stremt — поиск игр во внешних открытых каталогах.

   Источники (оба без ключа и с разрешённым CORS):
     • FreeToGame  https://www.freetogame.com/api/games  — free-to-play игры,
       есть жанр, платформа, издатель, описание и скриншоты;
     • CheapShark  https://www.cheapshark.com/api/1.0/games — витрина магазинов,
       ищет платные игры по названию и отдаёт обложку Steam.

   Ответ FreeToGame кэшируется в localStorage на сутки, чтобы не дёргать сеть
   при каждом поиске. Если интернета нет — поиск отдаёт пустой список, и в
   интерфейсе остаётся ручное добавление игры.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var FTG_LIST = "https://www.freetogame.com/api/games";
  var FTG_ONE = "https://www.freetogame.com/api/game?id=";
  var CS_SEARCH = "https://www.cheapshark.com/api/1.0/games?limit=20&title=";

  var CACHE_KEY = "stremt.cache.games.v1";
  var CACHE_TTL = 24 * 3600 * 1000;
  var TIMEOUT = 9000;

  var memory = null;

  function fetchJSON(url) {
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT);
    return fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
      .then(function (r) {
        clearTimeout(timer);
        if (!r.ok) throw new Error("Источник ответил " + r.status);
        return r.json();
      })
      .catch(function (err) {
        clearTimeout(timer);
        throw err;
      });
  }

  function readCache() {
    if (memory) return memory;
    try {
      var raw = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (raw && Date.now() - raw.at < CACHE_TTL && raw.items && raw.items.length) {
        memory = raw.items;
        return memory;
      }
    } catch (e) { /* кэш повреждён — просто перезапросим */ }
    return null;
  }

  function writeCache(items) {
    memory = items;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), items: items }));
    } catch (e) { /* нет места — обойдёмся памятью процесса */ }
  }

  /** Приводим ответ FreeToGame к внутреннему виду */
  function normFTG(g) {
    return {
      source: "freetogame",
      sourceId: String(g.id),
      title: g.title,
      thumb: g.thumbnail,
      genre: g.genre ? [g.genre] : [],
      platforms: (g.platform || "")
        .split(",")
        .map(function (p) { return p.trim().replace("PC (Windows)", "PC").replace("Web Browser", "Браузер"); })
        .filter(Boolean),
      developer: g.developer || g.publisher || "",
      year: g.release_date ? Number(String(g.release_date).slice(0, 4)) || null : null,
      description: g.short_description || "",
      free: true,
      url: g.game_url || ""
    };
  }

  function normCheapShark(g) {
    return {
      source: "cheapshark",
      sourceId: String(g.gameID),
      title: g.external,
      thumb: g.thumb,
      genre: [],
      platforms: g.steamAppID ? ["PC"] : [],
      developer: "",
      year: null,
      description: g.cheapest ? "Лучшая цена в магазинах: $" + g.cheapest : "",
      free: false,
      url: g.steamAppID ? "https://store.steampowered.com/app/" + g.steamAppID : ""
    };
  }

  var api = (GH.gamesApi = {
    available: true,

    /** Полный каталог FreeToGame (с кэшем) */
    catalog: function () {
      var cached = readCache();
      if (cached) return Promise.resolve(cached);
      return fetchJSON(FTG_LIST)
        .then(function (list) {
          var items = (list || []).map(normFTG);
          writeCache(items);
          return items;
        })
        .catch(function (err) {
          api.available = false;
          console.warn("[stremt] каталог игр недоступен:", err.message);
          return [];
        });
    },

    /**
     * Поиск по обоим источникам.
     * @param {string} query
     * @returns {Promise<Array>}
     */
    search: function (query) {
      var q = String(query || "").trim().toLowerCase();

      var free = api.catalog().then(function (items) {
        if (!q) return items.slice(0, 24);
        return items.filter(function (g) {
          return (
            g.title.toLowerCase().indexOf(q) >= 0 ||
            g.genre.join(" ").toLowerCase().indexOf(q) >= 0 ||
            g.developer.toLowerCase().indexOf(q) >= 0
          );
        }).slice(0, 24);
      });

      var paid = q.length < 2
        ? Promise.resolve([])
        : fetchJSON(CS_SEARCH + encodeURIComponent(q))
          .then(function (list) { return (list || []).map(normCheapShark); })
          .catch(function () { return []; });

      return Promise.all([free, paid]).then(function (res) {
        var seen = {};
        return res[0].concat(res[1]).filter(function (g) {
          var key = g.title.toLowerCase();
          if (seen[key]) return false;
          seen[key] = 1;
          return true;
        }).slice(0, 40);
      });
    },

    /** Подробности игры (описание, скриншоты) — только FreeToGame */
    details: function (item) {
      if (!item || item.source !== "freetogame") return Promise.resolve(item);
      return fetchJSON(FTG_ONE + item.sourceId)
        .then(function (g) {
          return Object.assign({}, item, {
            description: g.description || item.description,
            developer: g.developer || item.developer,
            publisher: g.publisher || "",
            requirements: g.minimum_system_requirements || null,
            screenshots: (g.screenshots || []).map(function (s) { return { src: s.image }; })
          });
        })
        .catch(function () { return item; });
    },

    /** Преобразует найденную игру в запись каталога Stremt */
    toGame: function (item) {
      var emoji = GH.defaults.gameEmoji[U.hash(item.title) % GH.defaults.gameEmoji.length];
      return {
        id: "g_" + item.source + "_" + item.sourceId,
        source: item.source,
        sourceId: item.sourceId,
        title: item.title,
        emoji: emoji,
        genre: item.genre.length ? item.genre : ["Без жанра"],
        platforms: item.platforms.length ? item.platforms : ["PC"],
        year: item.year,
        developer: item.developer || item.publisher || "Неизвестно",
        description: item.description || "",
        tags: item.free ? ["free-to-play"] : [],
        cover: item.thumb || null,
        url: item.url || "",
        screenshots: item.screenshots || [],
        rating: 0,
        votes: 0,
        baseRating: 0,
        baseVotes: 0,
        players: 0,
        addedAt: Date.now(),
        addedBy: GH.store.sessionId()
      };
    },

    /** Ручная карточка игры, если сети нет или игры не нашлось */
    manualGame: function (data) {
      return {
        id: U.uid("g"),
        source: "manual",
        sourceId: null,
        title: data.title,
        emoji: data.emoji || "🎮",
        genre: data.genre ? data.genre.split(",").map(function (s) { return s.trim(); }).filter(Boolean) : ["Без жанра"],
        platforms: data.platforms ? data.platforms.split(",").map(function (s) { return s.trim(); }).filter(Boolean) : ["PC"],
        year: data.year ? Number(data.year) : null,
        developer: data.developer || "",
        description: data.description || "",
        tags: [],
        cover: data.cover || null,
        url: "",
        screenshots: [],
        rating: 0,
        votes: 0,
        baseRating: 0,
        baseVotes: 0,
        players: 0,
        addedAt: Date.now(),
        addedBy: GH.store.sessionId()
      };
    }
  });
})();
