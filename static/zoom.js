(() => {
  let overlay = null;

  const close = () => {
    overlay?.remove();
    overlay = null;
  };

  const open = (image) => {
    close();

    overlay = document.createElement("div");
    overlay.className = "zoom-overlay";
    overlay.setAttribute("role", "dialog");

    const full = document.createElement("img");
    full.src = image.currentSrc || image.src;
    full.alt = image.alt;

    overlay.append(full);
    overlay.addEventListener("click", close);
    document.body.append(overlay);
  };

  document.addEventListener("keydown", ({ key }) => {
    if (key === "Escape") {
      close();
    }
  });

  for (const image of document.querySelectorAll("article img")) {
    image.addEventListener("click", () => open(image));
  }
})();
