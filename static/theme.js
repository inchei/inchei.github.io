(() => {
  const root = document.documentElement;
  const toggle = document.getElementById("theme-toggle");
  const label = document.getElementById("theme-label");

  const media = window.matchMedia("(prefers-color-scheme: dark)");

  const system = () => (media.matches ? "dark" : "light");
  const current = () => root.getAttribute("data-theme") ?? system();
  const opposite = (theme) => (theme === "dark" ? "light" : "dark");

  let stored = null;
  try {
    stored = localStorage.getItem("theme");
  } catch {}
  if (stored === "dark" || stored === "light") {
    root.setAttribute("data-theme", stored);
  }

  if (!toggle) {
    return;
  }

  // Store an explicit choice only when it differs from the system preference;
  // otherwise follow the system and forget the override.
  const setTheme = (theme) => {
    if (theme === system()) {
      root.removeAttribute("data-theme");
      try {
        localStorage.removeItem("theme");
      } catch {}
    } else {
      root.setAttribute("data-theme", theme);
      try {
        localStorage.setItem("theme", theme);
      } catch {}
    }
  };

  const sync = () => {
    const dark = current() === "dark";
    toggle.checked = dark;
    toggle.title = `主題：${dark ? "深色" : "淺色"}`;
    if (label) {
      label.textContent = dark ? "淺色" : "深色";
    }
  };

  sync();

  toggle.addEventListener("change", () => {
    setTheme(opposite(current()));
    sync();
  });

  media.addEventListener("change", () => {
    if (!root.getAttribute("data-theme")) {
      sync();
    }
  });
})();
