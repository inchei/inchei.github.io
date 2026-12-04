(() => {
  const root = document.documentElement;
  const toggle = document.getElementById("theme-toggle");
  const label = document.getElementById("theme-label");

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

  const system = () =>
    window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

  const current = () => root.getAttribute("data-theme") ?? system();

  const sync = () => {
    const dark = current() === "dark";
    toggle.checked = dark;
    if (label) {
      label.textContent = dark ? "淺色" : "深色";
    }
  };

  sync();

  toggle.addEventListener("change", () => {
    const next = toggle.checked ? "dark" : "light";
    root.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {}
    sync();
  });

  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", () => {
      if (!root.getAttribute("data-theme")) {
        sync();
      }
    });
})();
