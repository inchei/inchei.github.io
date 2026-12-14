(() => {
  const figurify = (image) => {
    if (image.classList.contains("cover")) {
      return;
    }

    const media = image.closest("picture") || image;
    const parent = media.parentElement;
    if (!parent || !parent.parentElement || parent.tagName === "FIGURE") {
      return;
    }

    const figure = document.createElement("figure");
    const text = image.alt;
    if (text) {
      const caption = document.createElement("figcaption");
      caption.textContent = text;
      figure.append(caption);
    }

    if (parent.tagName === "P" && parent.textContent.trim() !== "") {
      parent.before(figure);
    } else if (parent.tagName === "P") {
      parent.replaceWith(figure);
    } else {
      media.replaceWith(figure);
    }
    figure.prepend(media);

    if (parent.tagName === "P" && parent.parentElement && parent.textContent.trim() === "") {
      parent.remove();
    }
  };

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
    figurify(image);
    image.addEventListener("click", () => open(image));
  }
})();
