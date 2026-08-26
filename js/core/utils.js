/* ==========================================================================
   Stremt — утилиты общего назначения
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  GH.pages = GH.pages || {};
  var U = (GH.utils = {});

  /* --------------------------------------------------------------- DOM --- */
  U.$ = function (sel, root) {
    return (root || document).querySelector(sel);
  };

  U.$$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  /** Создаёт элемент: el('div.card', {html:'...'}, [child]) */
  U.el = function (tag, attrs, children) {
    var parts = tag.split(/([.#])/);
    var node = document.createElement(parts[0] || "div");
    for (var i = 1; i < parts.length; i += 2) {
      if (parts[i] === ".") node.classList.add(parts[i + 1]);
      else node.id = parts[i + 1];
    }
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      if (k === "html") node.innerHTML = attrs[k];
      else if (k === "text") node.textContent = attrs[k];
      else if (k === "on") {
        Object.keys(attrs.on).forEach(function (ev) {
          node.addEventListener(ev, attrs.on[ev]);
        });
      } else if (k === "style" && typeof attrs[k] === "object") {
        Object.assign(node.style, attrs[k]);
      } else if (attrs[k] != null && attrs[k] !== false) {
        node.setAttribute(k, attrs[k]);
      }
    });
    (children || []).forEach(function (c) {
      if (c) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  };

  U.on = function (root, evt, sel, handler) {
    root.addEventListener(evt, function (e) {
      var t = e.target.closest(sel);
      if (t && root.contains(t)) handler.call(t, e, t);
    });
  };

  U.frag = function (html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content;
  };

  /* ------------------------------------------------------------ Строки --- */
  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

  U.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ESC[c];
    });
  };

  /** Превращает ссылки, @упоминания и #теги в кликабельные элементы */
  U.rich = function (text) {
    var out = U.esc(text);
    out = out.replace(/(https?:\/\/[^\s<]+)/g, function (m) {
      return '<a href="' + m + '" target="_blank" rel="noopener noreferrer">' + m + "</a>";
    });
    out = out.replace(/(^|\s)@([a-zA-Z0-9_]{2,20})/g, function (m, pre, name) {
      return pre + '<a href="' + GH.pageUrl("profile.html") + "?u=" + name + '">@' + name + "</a>";
    });
    out = out.replace(/(^|\s)#([a-zA-Zа-яА-ЯёЁ0-9_]{2,24})/g, function (m, pre, tag) {
      return pre + '<a href="' + GH.pageUrl("search.html") + "?q=%23" + encodeURIComponent(tag) + '">#' + tag + "</a>";
    });
    return out;
  };

  U.initials = function (name) {
    var parts = String(name || "?").trim().split(/\s+/);
    var s = (parts[0] || "?")[0] + (parts[1] ? parts[1][0] : "");
    return s.toUpperCase();
  };

  U.slug = function (s) {
    return String(s)
      .toLowerCase()
      .replace(/[^a-z0-9а-яё]+/gi, "-")
      .replace(/^-|-$/g, "");
  };

  /* -------------------------------------------------------------- Числа -- */
  U.uid = function (prefix) {
    return (
      (prefix || "id") + "_" +
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 7)
    );
  };

  /** Стабильный хеш строки (для цветов, аватарок) */
  U.hash = function (s) {
    var h = 5381;
    s = String(s);
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h;
  };

  U.clamp = function (v, min, max) {
    return Math.min(max, Math.max(min, v));
  };

  U.formatNum = function (n) {
    n = Number(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1).replace(".", ",") + "M";
    if (n >= 1000) return (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1).replace(".", ",") + "K";
    return String(n);
  };

  /** Русское склонение: plural(5, ['лайк','лайка','лайков']) */
  U.plural = function (n, forms) {
    n = Math.abs(Number(n)) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
  };

  U.numWord = function (n, forms) {
    return U.formatNum(n) + " " + U.plural(n, forms);
  };

  /* --------------------------------------------------------------- Даты -- */
  var MONTHS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

  U.timeAgo = function (ts) {
    var diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 5) return "только что";
    if (diff < 60) return diff + " с";
    if (diff < 3600) return Math.floor(diff / 60) + " мин";
    if (diff < 86400) return Math.floor(diff / 3600) + " ч";
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + " дн";
    return U.dateShort(ts);
  };

  U.dateShort = function (ts) {
    var d = new Date(ts);
    var s = d.getDate() + " " + MONTHS[d.getMonth()];
    if (d.getFullYear() !== new Date().getFullYear()) s += " " + d.getFullYear();
    return s;
  };

  U.dateFull = function (ts) {
    var d = new Date(ts);
    return (
      d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear() + ", " + U.clockTime(ts)
    );
  };

  U.clockTime = function (ts) {
    var d = new Date(ts);
    return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  };

  U.dayLabel = function (ts) {
    var d = new Date(ts);
    var today = new Date();
    var yest = new Date(Date.now() - 86400000);
    if (d.toDateString() === today.toDateString()) return "Сегодня";
    if (d.toDateString() === yest.toDateString()) return "Вчера";
    return U.dateShort(ts);
  };

  /* -------------------------------------------------------- Тайминг ----- */
  U.debounce = function (fn, ms) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () {
        fn.apply(self, args);
      }, ms || 200);
    };
  };

  U.throttle = function (fn, ms) {
    var last = 0, timer;
    return function () {
      var args = arguments, self = this, now = Date.now();
      if (now - last >= (ms || 200)) {
        last = now;
        fn.apply(self, args);
      } else {
        clearTimeout(timer);
        timer = setTimeout(function () {
          last = Date.now();
          fn.apply(self, args);
        }, ms - (now - last));
      }
    };
  };

  U.sleep = function (ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  };

  /* --------------------------------------------------------- Случайное --- */
  U.pick = function (arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  };

  U.pickMany = function (arr, n) {
    var copy = arr.slice(), out = [];
    while (copy.length && out.length < n) {
      out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
    }
    return out;
  };

  U.rndInt = function (min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  };

  U.chance = function (p) {
    return Math.random() < p;
  };

  /* -------------------------------------------------------------- Цвета -- */
  /** Пара цветов градиента, стабильно выведенная из строки */
  U.gradient = function (seed) {
    var h = U.hash(seed || "stremt");
    var hue = h % 360;
    var hue2 = (hue + 38 + (h % 40)) % 360;
    return (
      "linear-gradient(135deg, hsl(" + hue + ",68%,52%), hsl(" + hue2 + ",64%,38%))"
    );
  };

  U.gradStyle = function (seed) {
    return 'style="--art-grad:' + U.gradient(seed) + '"';
  };

  /* -------------------------------------------------------------- Пути --- */
  /**
   * Путь до статики с учётом того, лежит ли страница в /html.
   * data:-URL пользовательских картинок и внешние ссылки отдаём как есть.
   */
  GH.asset = function (p) {
    if (!p) return "";
    if (/^(data:|blob:|https?:|\/\/)/.test(p)) return p;
    var base = document.documentElement.getAttribute("data-base") || "../";
    return base + p;
  };

  /** Ссылка на внутреннюю страницу */
  GH.pageUrl = function (p) {
    var base = document.documentElement.getAttribute("data-base") || "../";
    return (base === "./" ? "html/" : "") + p;
  };

  /* ------------------------------------------------------------ Аватары -- */
  /**
   * Разметка аватара. user — объект пользователя (или {name}).
   * size: xs|sm|md|lg|xl|xxl
   */
  U.avatar = function (user, size, opts) {
    opts = opts || {};
    var cls = "avatar avatar--" + (size || "md") + (opts.ring ? " avatar--ring" : "");
    var inner;
    if (user && user.avatar) {
      inner = '<img src="' + GH.asset(user.avatar) + '" alt="" loading="lazy">';
    } else if (user && user.emoji) {
      inner = '<span>' + user.emoji + "</span>";
    } else {
      inner = "<span>" + U.esc(U.initials(user ? user.name || user.username : "?")) + "</span>";
    }
    var style = user && user.avatar ? "" : ' style="--av-grad:' + U.gradient(user ? user.username || user.name : "x") + '"';
    return '<span class="' + cls + '"' + style + ">" + inner + "</span>";
  };

  /** Аватар с индикатором присутствия */
  U.avatarLive = function (user, size, opts) {
    var presence = user && user.presence ? user.presence : "offline";
    return (
      '<span class="avatar-wrap">' + U.avatar(user, size, opts) +
      '<i class="presence presence--' + presence + (size === "xl" || size === "xxl" ? " presence--lg" : "") + '"></i></span>'
    );
  };

  /* --------------------------------------------------------- Разное ------ */
  U.copy = function (text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (e) {
      /* игнорируем: буфер может быть недоступен в file:// */
    }
    document.body.removeChild(ta);
    return Promise.resolve();
  };

  U.qs = function (name, fallback) {
    var v = new URLSearchParams(location.search).get(name);
    return v == null ? (fallback == null ? null : fallback) : v;
  };

  U.setQs = function (obj, replace) {
    var p = new URLSearchParams(location.search);
    Object.keys(obj).forEach(function (k) {
      if (obj[k] == null || obj[k] === "") p.delete(k);
      else p.set(k, obj[k]);
    });
    var url = location.pathname + (p.toString() ? "?" + p.toString() : "");
    history[replace ? "replaceState" : "pushState"]({}, "", url);
  };

  U.download = function (filename, text) {
    var blob = new Blob([text], { type: "application/json;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 300);
  };

  U.readFile = function (file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        resolve(fr.result);
      };
      fr.onerror = reject;
      fr.readAsText(file);
    });
  };

  /** Бесконечная прокрутка: вызывает cb, когда sentinel виден */
  U.onScrollEnd = function (sentinel, cb) {
    if (!("IntersectionObserver" in window)) {
      window.addEventListener("scroll", U.throttle(function () {
        var r = sentinel.getBoundingClientRect();
        if (r.top < window.innerHeight + 300) cb();
      }, 250));
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) cb();
      });
    }, { rootMargin: "320px" });
    io.observe(sentinel);
  };

  /* ------------------------------------------------ Блокировка прокрутки -- */
  /**
   * Пока открыт оверлей (модалка, лайтбокс, боковое меню), страница под ним
   * не должна прокручиваться. На телефонах overflow:hidden у body ненадёжен,
   * поэтому фиксируем body и запоминаем позицию.
   * Счётчик нужен, чтобы вложенные оверлеи не разблокировали страницу раньше времени.
   */
  var lockCount = 0;
  var lockTop = 0;

  U.lockScroll = function () {
    lockCount++;
    if (lockCount > 1) return;
    lockTop = window.scrollY || document.documentElement.scrollTop || 0;
    document.body.style.position = "fixed";
    document.body.style.top = -lockTop + "px";
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    document.body.classList.add("is-locked");
  };

  U.unlockScroll = function () {
    if (!lockCount) return;
    lockCount--;
    if (lockCount) return;
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    document.body.classList.remove("is-locked");
    /* Мгновенно: у html выставлен scroll-behavior: smooth, и плавный возврат
       на прежнее место выглядел бы как самопроизвольная прокрутка страницы */
    try {
      window.scrollTo({ top: lockTop, left: 0, behavior: "instant" });
    } catch (e) {
      window.scrollTo(0, lockTop);
    }
  };

  /* Простая шина событий */
  var bus = {};

  GH.on = function (evt, fn) {
    (bus[evt] = bus[evt] || []).push(fn);
    return function () {
      GH.off(evt, fn);
    };
  };

  GH.off = function (evt, fn) {
    bus[evt] = (bus[evt] || []).filter(function (f) {
      return f !== fn;
    });
  };

  GH.emit = function (evt, data) {
    (bus[evt] || []).forEach(function (f) {
      try {
        f(data);
      } catch (e) {
        console.error("[stremt] обработчик события " + evt, e);
      }
    });
  };
})();
