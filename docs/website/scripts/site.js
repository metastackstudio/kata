import { installRepoFacts } from "./repo-facts.js";

function installLightboxes() {
  const dialog = document.querySelector("[data-lightbox-dialog]");
  if (!(dialog instanceof HTMLDialogElement)) return;

  const image = dialog.querySelector("img");
  const title = dialog.querySelector("[data-lightbox-title]");
  const close = dialog.querySelector("[data-lightbox-close]");
  let trigger = null;

  for (const link of document.querySelectorAll("a[data-lightbox]")) {
    link.addEventListener("click", (event) => {
      if (!(image instanceof HTMLImageElement)) return;
      event.preventDefault();
      trigger = link;
      const source = link.getAttribute("href");
      const preview = link.querySelector("img");
      if (!source || !(preview instanceof HTMLImageElement)) return;
      image.src = source;
      image.alt = preview.alt;
      if (title) title.textContent = preview.alt;
      dialog.showModal();
      if (close instanceof HTMLElement) close.focus();
    });
  }

  close?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (image instanceof HTMLImageElement) image.removeAttribute("src");
    if (trigger instanceof HTMLElement) trigger.focus();
  });
}

function installCopyButtons() {
  const status = document.querySelector("[data-install-status]");
  if (!(status instanceof HTMLElement)) return;

  let resetTimer;
  for (const root of document.querySelectorAll("[data-install-command]")) {
    const button = root.querySelector("[data-install-copy]");
    const command = root instanceof HTMLElement ? root.dataset.command : undefined;
    if (!(button instanceof HTMLButtonElement) || !command) continue;

    button.addEventListener("click", async () => {
      clearTimeout(resetTimer);
      try {
        await navigator.clipboard.writeText(command);
        status.textContent = "Copied";
        resetTimer = setTimeout(() => {
          status.textContent = "";
        }, 2000);
      } catch {
        status.textContent = "Copy failed — select the command text instead";
      }
    });
  }
}

async function fetchMarkdown(source) {
  const response = await fetch(source, {
    headers: { Accept: "text/markdown, text/plain;q=0.9" },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

function writeMarkdownToClipboard(markdownPromise) {
  const clipboard = navigator.clipboard;
  if (!clipboard) {
    return Promise.reject(new Error("Clipboard API unavailable"));
  }
  if (
    typeof clipboard.write === "function" &&
    typeof globalThis.ClipboardItem === "function"
  ) {
    const blobPromise = markdownPromise.then(
      (text) => new Blob([text], { type: "text/plain" }),
    );
    blobPromise.catch(() => {});
    try {
      return clipboard.write([
        new globalThis.ClipboardItem({ "text/plain": blobPromise }),
      ]);
    } catch {
      // Fall back to writeText when ClipboardItem rejects Promise-valued items.
    }
  }
  if (typeof clipboard.writeText === "function") {
    return markdownPromise.then((text) => clipboard.writeText(text));
  }
  return Promise.reject(new Error("Clipboard write unavailable"));
}

function installMarkdownCopyButtons() {
  for (const button of document.querySelectorAll("[data-copy-markdown]")) {
    if (!(button instanceof HTMLButtonElement)) continue;
    const defaultLabel = button.textContent?.trim() || "Copy Markdown";
    let resetTimer;
    button.addEventListener("click", async () => {
      const source = button.dataset.copyMarkdown;
      if (!source) return;
      const markdownPromise = fetchMarkdown(source);
      markdownPromise.catch(() => {});
      clearTimeout(resetTimer);
      try {
        const writePromise = writeMarkdownToClipboard(markdownPromise);
        button.disabled = true;
        await Promise.all([markdownPromise, writePromise]);
        button.textContent = "Copied";
      } catch {
        button.textContent = "Copy failed";
      } finally {
        button.disabled = false;
        resetTimer = setTimeout(() => {
          button.textContent = defaultLabel;
        }, 2000);
      }
    });
  }
}

installLightboxes();
installCopyButtons();
installMarkdownCopyButtons();
installRepoFacts().catch((error) => {
  console.warn("github api unavailable, keeping the static header", error);
});
