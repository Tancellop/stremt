/* ==========================================================================
   Stremt — работа с картинками пользователя.
   Файл читается локально, уменьшается через <canvas> и хранится как data URL
   в localStorage. Ничего никуда не отправляется.
   ========================================================================== */
(function () {
  "use strict";

  var GH = (window.GH = window.GH || {});
  var U = GH.utils;

  var LIMITS = {
    avatar: { max: 320, quality: 0.82, label: "аватар" },
    cover: { max: 1280, quality: 0.72, label: "обложка" },
    post: { max: 1400, quality: 0.75, label: "изображение" },
    game: { max: 640, quality: 0.8, label: "обложка игры" }
  };

  var MAX_FILE = 12 * 1024 * 1024; // 12 МБ до сжатия

  var media = (GH.media = {
    limits: LIMITS,

    /**
     * Открывает системный выбор файла.
     * @returns {Promise<File|null>}
     */
    pickFile: function (accept) {
      return new Promise(function (resolve) {
        var input = document.createElement("input");
        input.type = "file";
        input.accept = accept || "image/*";
        input.style.display = "none";
        document.body.appendChild(input);
        input.addEventListener("change", function () {
          var file = input.files && input.files[0];
          input.remove();
          resolve(file || null);
        });
        /* Если окно закрыли крестиком, change не придёт — чистим позже */
        window.addEventListener("focus", function once() {
          window.removeEventListener("focus", once);
          setTimeout(function () {
            if (input.parentNode && !input.files.length) {
              input.remove();
              resolve(null);
            }
          }, 800);
        });
        input.click();
      });
    },

    /**
     * Читает файл и возвращает уменьшенный data URL.
     * @param {File} file
     * @param {string} kind avatar|cover|post|game
     * @returns {Promise<{src:string,width:number,height:number,size:number}>}
     */
    fileToDataURL: function (file, kind) {
      var cfg = LIMITS[kind] || LIMITS.post;
      return new Promise(function (resolve, reject) {
        if (!file) return reject(new Error("Файл не выбран"));
        if (!/^image\//.test(file.type)) return reject(new Error("Нужен файл изображения"));
        if (file.size > MAX_FILE) return reject(new Error("Файл больше 12 МБ — выберите поменьше"));

        var reader = new FileReader();
        reader.onerror = function () { reject(new Error("Не удалось прочитать файл")); };
        reader.onload = function () {
          var img = new Image();
          img.onerror = function () { reject(new Error("Формат изображения не поддерживается")); };
          img.onload = function () {
            try {
              resolve(media.resize(img, cfg.max, cfg.quality, file.type));
            } catch (e) {
              reject(e);
            }
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    },

    /** Ужимает изображение до max по длинной стороне */
    resize: function (img, max, quality, mime) {
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      var scale = Math.min(1, max / Math.max(w, h));
      var cw = Math.round(w * scale);
      var ch = Math.round(h * scale);

      var canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";

      /* Маленькие PNG (иконки, логотипы) оставляем как есть — остальное в JPEG,
         иначе аватар весом в сотню килобайт быстро съест localStorage */
      var keepPng = mime === "image/png" && cw * ch <= 128 * 128;
      if (!keepPng) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, cw, ch);
      }
      ctx.drawImage(img, 0, 0, cw, ch);

      var out = keepPng
        ? canvas.toDataURL("image/png")
        : canvas.toDataURL("image/jpeg", quality);

      return { src: out, width: cw, height: ch, size: Math.round((out.length * 3) / 4) };
    },

    /** Выбор файла + сжатие одной строкой. Ошибки показывает тостом. */
    pickImage: function (kind) {
      return media.pickFile("image/*").then(function (file) {
        if (!file) return null;
        return media.fileToDataURL(file, kind).catch(function (err) {
          GH.ui.toast(err.message, "error", 4200);
          return null;
        });
      });
    },

    /** Человекочитаемый размер */
    humanSize: function (bytes) {
      if (bytes > 1048576) return (bytes / 1048576).toFixed(1) + " МБ";
      if (bytes > 1024) return Math.round(bytes / 1024) + " КБ";
      return bytes + " Б";
    },

    /** Сколько занято в localStorage (приблизительно) */
    storageUsed: function () {
      var total = 0;
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          total += (localStorage.getItem(k) || "").length + k.length;
        }
      } catch (e) { /* хранилище недоступно */ }
      return total * 2; // UTF-16
    }
  });
})();
