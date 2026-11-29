(function () {
  "use strict";

  var STORAGE_KEY = "fahd-theme";
  var THEMES = ["light", "dark", "rust"];
  var LABELS = { light: "Light", dark: "Dark", rust: "Rust" };
  var META_COLORS = { light: "#ffffff", dark: "#0b0b0c", rust: "#e1e1db" };
  var GISCUS_THEMES = { light: "light", dark: "dark", rust: "light" };

  var root = document.documentElement;
  var switcher = document.querySelector("[data-theme-switcher]");
  var toggle = document.getElementById("theme-toggle");
  var menu = document.getElementById("theme-menu");
  var status = document.querySelector("[data-theme-status]");
  var systemQuery = window.matchMedia("(prefers-color-scheme: dark)");
  var coarsePointer = window.matchMedia("(pointer: coarse)");
  var menuOpen = false;
  var giscusRetries = 0;
  var giscusTimer = null;

  function isTheme(value) {
    return THEMES.indexOf(value) !== -1;
  }

  function readSaved() {
    try {
      var value = localStorage.getItem(STORAGE_KEY);
      return isTheme(value) ? value : null;
    } catch (e) {
      return null;
    }
  }

  function save(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) { }
  }

  function systemTheme() {
    return systemQuery.matches ? "dark" : "light";
  }

  function currentTheme() {
    var value = root.getAttribute("data-theme");
    return isTheme(value) ? value : systemTheme();
  }

  function postGiscus(theme) {
    var iframe = document.querySelector("iframe.giscus-frame");
    if (!iframe || !iframe.contentWindow) {
      return false;
    }

    iframe.contentWindow.postMessage(
      { giscus: { setConfig: { theme: GISCUS_THEMES[theme] || "light" } } },
      "https://giscus.app"
    );
    return true;
  }

  function syncGiscus() {
    if (postGiscus(currentTheme())) {
      giscusRetries = 0;
      if (giscusTimer !== null) {
        window.clearTimeout(giscusTimer);
        giscusTimer = null;
      }
      return;
    }

    if (giscusRetries >= 24) {
      return;
    }

    if (!document.querySelector('script[src*="giscus.app"]') && !document.querySelector("iframe.giscus-frame")) {
      return;
    }

    if (giscusTimer === null) {
      giscusRetries += 1;
      giscusTimer = window.setTimeout(function () {
        giscusTimer = null;
        syncGiscus();
      }, 250);
    }
  }

  function render(theme) {
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme === "dark" ? "dark" : "light";

    var meta = document.getElementById("theme-color");
    if (meta) {
      meta.setAttribute("content", META_COLORS[theme]);
    }

    if (toggle) {
      toggle.setAttribute(
        "aria-label",
        "Theme: " + LABELS[theme] + ". " +
          (coarsePointer.matches ? "Tap to open theme options." : "Click to cycle; right-click for options.")
      );
      toggle.setAttribute(
        "title",
        "Theme: " + LABELS[theme] + " · " +
          (coarsePointer.matches ? "Tap for options" : "Click to cycle · Right-click for options")
      );
    }

    var options = menu ? menu.querySelectorAll("[data-theme-choice]") : [];
    for (var i = 0; i < options.length; i += 1) {
      var selected = options[i].getAttribute("data-theme-choice") === theme;
      options[i].setAttribute("aria-checked", selected ? "true" : "false");
      options[i].classList.toggle("is-active", selected);
    }

    syncGiscus();
  }

  function setTheme(theme, announce) {
    if (!isTheme(theme)) {
      theme = systemTheme();
    }

    render(theme);
    save(theme);

    if (announce && status) {
      status.textContent = LABELS[theme] + " theme selected.";
    }
  }

  function cycle() {
    var index = THEMES.indexOf(currentTheme());
    setTheme(THEMES[(index + 1) % THEMES.length], true);
  }

  function focusableOptions() {
    return menu ? Array.prototype.slice.call(menu.querySelectorAll("[data-theme-choice]")) : [];
  }

  function openMenu(shouldFocus) {
    if (!menu || !toggle || menuOpen) {
      if (shouldFocus && menu && !menu.hidden) {
        var active = menu.querySelector('[aria-checked="true"]') || menu.querySelector("[data-theme-choice]");
        if (active) active.focus();
      }
      return;
    }

    menu.hidden = false;
    menuOpen = true;
    toggle.setAttribute("aria-expanded", "true");

    if (shouldFocus) {
      var selected = menu.querySelector('[aria-checked="true"]') || menu.querySelector("[data-theme-choice]");
      if (selected) selected.focus();
    }
  }

  function closeMenu(shouldFocusToggle) {
    if (!menu || !toggle) {
      return;
    }

    menu.hidden = true;
    menuOpen = false;
    toggle.setAttribute("aria-expanded", "false");

    if (shouldFocusToggle) {
      toggle.focus();
    }
  }

  function selectOption(option) {
    if (!option) {
      return;
    }

    setTheme(option.getAttribute("data-theme-choice"), true);
    closeMenu(true);
  }

  if (toggle) {
    toggle.addEventListener("click", function (event) {
      if (menuOpen) {
        closeMenu(false);
        return;
      }

      // Keyboard activation (Enter/Space) reports detail 0.
      if (event.detail === 0 || coarsePointer.matches) {
        openMenu(true);
      } else {
        cycle();
      }
    });

    toggle.addEventListener("contextmenu", function (event) {
      event.preventDefault();
      openMenu(true);
    });

    toggle.addEventListener("keydown", function (event) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ContextMenu" ||
        (event.shiftKey && event.key === "F10")
      ) {
        event.preventDefault();
        openMenu(true);
      } else if (event.key === "Escape" && menuOpen) {
        event.preventDefault();
        closeMenu(true);
      }
    });
  }

  if (menu) {
    menu.addEventListener("click", function (event) {
      var target = event.target;
      while (target && target !== menu) {
        if (target.getAttribute && target.getAttribute("data-theme-choice")) {
          selectOption(target);
          return;
        }
        target = target.parentNode;
      }
    });

    menu.addEventListener("keydown", function (event) {
      var options = focusableOptions();
      var index = options.indexOf(document.activeElement);

      if (event.key === "ArrowDown") {
        event.preventDefault();
        options[(index + 1) % options.length].focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        options[(index - 1 + options.length) % options.length].focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        options[0].focus();
      } else if (event.key === "End") {
        event.preventDefault();
        options[options.length - 1].focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      } else if (event.key === "Tab") {
        closeMenu(false);
      }
    });
  }

  document.addEventListener("click", function (event) {
    if (menuOpen && switcher && !switcher.contains(event.target)) {
      closeMenu(false);
    }
  });

  document.addEventListener("focusin", function (event) {
    if (menuOpen && switcher && !switcher.contains(event.target)) {
      closeMenu(false);
    }
  });

  function handleSystemChange() {
    if (readSaved()) {
      return;
    }

    render(systemTheme());
  }

  if (typeof systemQuery.addEventListener === "function") {
    systemQuery.addEventListener("change", handleSystemChange);
  } else if (typeof systemQuery.addListener === "function") {
    systemQuery.addListener(handleSystemChange);
  }

  window.addEventListener("storage", function (event) {
    if (event.key !== STORAGE_KEY) {
      return;
    }

    var next = isTheme(event.newValue) ? event.newValue : systemTheme();
    render(next);
  });

  if (!isTheme(root.getAttribute("data-theme"))) {
    root.setAttribute("data-theme", readSaved() || systemTheme());
  }

  render(currentTheme());

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncGiscus);
  } else {
    syncGiscus();
  }
})();
