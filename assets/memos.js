(() => {
  const reveal = () => {
    document.documentElement.classList.remove("memos-pending");
  };
  const mount = document.getElementById("memos");
  const pool = document.getElementById("memos-pool");
  if (!mount || !pool) {
    reveal();
    return;
  }

  const items = pool.content.children;
  if (!items.length) {
    reveal();
    return;
  }

  const node = items[Math.floor(Math.random() * items.length)].cloneNode(true);
  const image = node.querySelector("img");

  node.style.visibility = "hidden";
  if (image) {
    image.addEventListener("load", () => {
      node.style.visibility = "";
    });
    image.addEventListener("error", () => {
      node.remove();
    });
  } else {
    node.style.visibility = "";
  }

  mount.append(node);

  if (image?.complete) {
    node.style.visibility = "";
  }

  reveal();
})();
