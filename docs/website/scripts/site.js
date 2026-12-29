const repoApi = "https://api.github.com/repos/kenn-io/kata";
const cacheMaxAgeMs = 60 * 60 * 1000;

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

function readCache(key, now) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (now - entry.at > cacheMaxAgeMs) return null;
    return entry.value;
  } catch {
    return null;
  }
}

function writeCache(key, value, now) {
  try {
    localStorage.setItem(key, JSON.stringify({ at: now, value }));
  } catch {
    // Storage can be unavailable (private browsing); facts refetch next visit.
  }
}

async function cachedJson(key, url) {
  const now = Date.now();
  const cached = readCache(key, now);
  if (cached !== null) return cached;
  const response = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  if (!response.ok) return null;
  const value = await response.json();
  writeCache(key, value, now);
  return value;
}

function setFact(name, text) {
  const fact = document.querySelector(`[data-fact="${name}"]`);
  if (!(fact instanceof HTMLElement)) return;
  const label = fact.querySelector("[data-fact-text]");
  if (!label) return;
  label.textContent = text;
  fact.hidden = false;
  const row = document.querySelector("[data-facts]");
  if (row instanceof HTMLElement) row.hidden = false;
}

function formatCount(count) {
  if (count < 1000) return String(count);
  const thousands = count / 1000;
  const rounded = thousands >= 10 ? Math.round(thousands) : Math.round(thousands * 10) / 10;
  return `${rounded}k`;
}

async function installRepoFacts() {
  if (!document.querySelector("[data-facts]")) return;
  const [repo, release] = await Promise.all([
    cachedJson("kata:repo", repoApi),
    cachedJson("kata:release", `${repoApi}/releases/latest`),
  ]);
  if (repo) {
    setFact("stars", formatCount(repo.stargazers_count));
    setFact("forks", formatCount(repo.forks_count));
  }
  if (release) setFact("version", release.tag_name);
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

/* ------------------------------------------------------- hero loop demo */

function installHeroLoop() {
  const demo = document.querySelector("[data-demo]");
  if (!(demo instanceof HTMLElement)) return;

  let stages;
  try {
    stages = JSON.parse(demo.dataset.stages || "[]");
  } catch {
    return;
  }
  if (!Array.isArray(stages) || stages.length === 0) return;

  const command = demo.querySelector("[data-command]");
  const result = demo.querySelector("[data-result]");
  const note = demo.querySelector("[data-note]");
  const replay = demo.querySelector("[data-replay]");
  if (!(command instanceof HTMLElement) || !(result instanceof HTMLElement) || !(note instanceof HTMLElement)) {
    return;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let playbackId = 0;
  let selected = 0;
  let timer = 0;
  let active = null;

  const clearTimer = () => {
    if (timer) clearTimeout(timer);
    timer = 0;
  };

  const stopTyping = () => {
    clearTimer();
    active = null;
    command.classList.remove("is-typing");
  };

  const typeNext = () => {
    timer = 0;
    if (!active || active.id !== playbackId) return;
    if (document.hidden) return;
    const next = Math.min(active.text.length, active.index + 3);
    command.textContent = active.text.slice(0, next);
    active.index = next;
    if (next >= active.text.length) {
      const finished = active;
      active = null;
      command.classList.remove("is-typing");
      result.textContent = finished.result;
      return;
    }
    timer = setTimeout(typeNext, 9);
  };

  const replayStage = (index) => {
    const stage = stages[index];
    if (!stage) return;
    const id = ++playbackId;
    stopTyping();
    selected = index;
    for (const button of demo.querySelectorAll("[data-stage]")) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.stage) === index));
    }
    note.textContent = stage.note;
    command.textContent = "";
    result.textContent = "";
    if (reducedMotion.matches) {
      command.textContent = stage.command;
      result.textContent = stage.result;
      return;
    }
    active = { id, text: stage.command, index: 0, result: stage.result };
    command.classList.add("is-typing");
    if (!document.hidden) timer = setTimeout(typeNext, 9);
  };

  for (const button of demo.querySelectorAll("[data-stage]")) {
    button.addEventListener("click", () => replayStage(Number(button.dataset.stage)));
  }
  replay?.addEventListener("click", () => replayStage(selected));

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimer();
      return;
    }
    if (active && active.id === playbackId && !timer) {
      timer = setTimeout(typeNext, 9);
    }
  });

  reducedMotion.addEventListener?.("change", () => {
    if (reducedMotion.matches && active) {
      const finished = active;
      stopTyping();
      command.textContent = finished.text;
      result.textContent = finished.result;
    }
  });

  let installCommand = "brew install kata";
  const osButtons = [...demo.querySelectorAll("[data-os]")];
  const installCode = demo.querySelector("[data-install-code]");
  const installPrompt = demo.querySelector("[data-install-prompt]");

  const selectOs = (button) => {
    installCommand = button.dataset.installCommand || installCommand;
    for (const option of osButtons) {
      option.setAttribute("aria-pressed", String(option === button));
    }
    if (installPrompt instanceof HTMLElement) {
      installPrompt.textContent =
        button.dataset.osPrompt || (button.dataset.osLabel === "Windows" ? ">" : "$");
    }
    if (installCode instanceof HTMLElement) installCode.textContent = installCommand;
  };

  for (const button of osButtons) {
    button.addEventListener("click", () => selectOs(button));
  }
  const initiallyPressed = osButtons.find((button) => button.getAttribute("aria-pressed") === "true");
  if (initiallyPressed) selectOs(initiallyPressed);

  const copyInstall = demo.querySelector("[data-copy]");
  copyInstall?.addEventListener("click", async () => {
    const button = copyInstall;
    const original = button.textContent;
    try {
      await navigator.clipboard.writeText(installCommand);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Copy failed";
    }
    window.setTimeout(() => {
      button.textContent = original || "Copy";
    }, 1800);
  });
}

/* --------------------------------------------------- benchmark dialog */

function installBenchmarkDialog() {
  const trigger = document.querySelector("[data-query-info]");
  const dialog = document.querySelector("[data-query-dialog]");
  if (!(trigger instanceof HTMLButtonElement) || !(dialog instanceof HTMLDialogElement)) return;

  trigger.addEventListener("click", () => {
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => trigger.focus());
}

/* ------------------------------------------------ ecosystem menu */

function installEcosystemMenu() {
  const header = document.querySelector(".site-header");
  const trigger = header?.querySelector(".ecosystem-trigger");
  const menu = header?.querySelector("#ecosystem-menu");
  if (
    !(header instanceof HTMLElement) ||
    !(trigger instanceof HTMLButtonElement) ||
    !(menu instanceof HTMLElement)
  ) {
    return;
  }

  let hoverPreview = false;
  const isOpen = () => trigger.getAttribute("aria-expanded") === "true";
  const setOpen = (open, preview = false) => {
    hoverPreview = open && preview;
    trigger.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
    header.classList.toggle("ecosystem-open", open);
    document.body.classList.toggle("ecosystem-open", open);
  };

  const hoverCapable = window.matchMedia("(hover: hover) and (pointer: fine)");

  trigger.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse" && hoverCapable.matches && !isOpen()) {
      setOpen(true, true);
    }
  });

  trigger.addEventListener("click", () => {
    if (!isOpen()) {
      setOpen(true);
    } else if (hoverPreview) {
      hoverPreview = false;
    } else {
      setOpen(false);
    }
  });

  header.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") setOpen(false);
  });

  header.addEventListener("focusout", (event) => {
    const next = event.relatedTarget;
    if (next instanceof Node && header.contains(next)) return;
    queueMicrotask(() => {
      if (!header.contains(document.activeElement)) setOpen(false);
    });
  });

  menu.addEventListener("mousedown", (event) => {
    if (!(event.target instanceof Element)) return;
    if (
      event.target.closest(
        "a, button, input, select, textarea, [tabindex]:not([tabindex='-1'])",
      )
    ) {
      return;
    }
    event.preventDefault();
  });

  document.addEventListener("pointerdown", (event) => {
    if (event.target instanceof Node && !header.contains(event.target)) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) {
      setOpen(false);
      trigger.focus();
    }
  });

  const projectButtons = [...menu.querySelectorAll("[data-ecosystem-project]")];
  const details = [...menu.querySelectorAll("[data-ecosystem-detail]")];
  for (const button of projectButtons) {
    if (!(button instanceof HTMLButtonElement)) continue;
    button.addEventListener("click", () => {
      const selected = button.dataset.ecosystemProject;
      for (const item of projectButtons) {
        item.setAttribute("aria-pressed", String(item === button));
      }
      for (const detail of details) {
        if (!(detail instanceof HTMLElement)) continue;
        detail.hidden = detail.dataset.ecosystemDetail !== selected;
      }
    });
  }
}

/* ------------------------------------------------- palette demo control */

function installPaletteControls() {
  const select = document.querySelector("[data-palette]");
  const landing = document.querySelector(".landing-page");
  if (!(select instanceof HTMLSelectElement) || !(landing instanceof HTMLElement)) return;

  const applyPalette = () => {
    landing.style.setProperty("--kata-accent", select.value);
  };

  select.addEventListener("change", applyPalette);
  applyPalette();
}

/* -------------------------------------------------- dot-field storm bg */

const DOT_FIELD_CLICK_BURST_MS = 5000;
const DOT_FIELD_CLICK_BURST_FADE_MS = 450;
const DOT_FIELD_STUDY_PIXELS_PER_UNIT = 680 / 1000;
const CLICK_BURST_RADIUS_SCALE = 1.72;
const CLICK_BURST_STRENGTH_SCALE = 2.55;
const CLICK_TO_HOVER = {
  supernova: "twinkle",
  shockwave: "ripple",
  repel: "repel",
  whirlpool: "orbit",
  current: "cascade",
  beacon: "lantern",
  drum: "heartbeat",
  checker: "alternate",
};

function clickBurstStrength(startedAt, now, durationMs, fadeMs = DOT_FIELD_CLICK_BURST_FADE_MS) {
  const elapsed = now - startedAt;
  if (elapsed < 0 || elapsed >= durationMs) return 0;
  const remaining = durationMs - elapsed;
  if (remaining >= fadeMs) return 1;
  return remaining / fadeMs;
}

function waveEmissionStrength(emittedAt, durationMs, fadeMs, curve) {
  const strength = clickBurstStrength(0, emittedAt, durationMs, Math.min(fadeMs, durationMs));
  if (curve === "ease-out") return 1 - (1 - strength) ** 2;
  if (curve === "smooth") return strength * strength * (3 - 2 * strength);
  return strength;
}

function isDotFieldBackgroundClick(target) {
  if (!(target instanceof Element)) return false;
  if (target.closest("[data-no-dot-burst]")) return false;
  return !target.closest(
    "a, button, input, select, textarea, [role='button'], [role='link'], .kata-background-controls, dialog",
  );
}

function applyDotFieldMode(mode, params) {
  const {
    dot,
    dx,
    dy,
    distance,
    falloff,
    influence,
    strength,
    diffusion,
    time,
    elapsed,
    pointerScale,
    config,
    hoveringForTrail,
    fromClickBurst,
    clickEffect,
  } = params;

  let brightness = 0;
  let offsetX = 0;
  let offsetY = 0;
  let trail = dot.trail;

  if (mode === "lantern") {
    brightness = influence * (clickEffect === "beacon" ? 0.62 : 0.5);
  } else if (mode === "ripple") {
    const wave = (Math.cos((distance * 2 * Math.PI) / config.waveSpacing - time * 0.006) + 1) / 2;
    brightness = falloff * strength * diffusion * (config.strength / 100) * wave ** 5 * 0.6;
  } else if (mode === "repel" && distance > 0) {
    const displacement = (influence * config.displacement) / pointerScale;
    const directionScale = Math.hypot(distance, 24);
    offsetX = (dx / directionScale) * displacement;
    offsetY = (dy / directionScale) * displacement;
    brightness = influence * 0.15;
  } else if (mode === "orbit" && distance > 0) {
    const angle = influence * 0.6 * Math.sin(time * 0.002);
    offsetX = (dx * Math.cos(angle) - dy * Math.sin(angle) - dx) / pointerScale;
    offsetY = (dx * Math.sin(angle) + dy * Math.cos(angle) - dy) / pointerScale;
    brightness = influence * 0.2;
  } else if (mode === "trail") {
    trail = Math.max(
      trail * Math.exp(-elapsed / config.fade),
      hoveringForTrail ? falloff ** 2 : 0,
    );
    brightness = trail * 0.48 * strength * diffusion * (config.strength / 100);
  } else if (mode === "pulse") {
    const pulse = (Math.sin(time * 0.004 + dot.phase) + 1) / 2;
    brightness = influence * (0.08 + pulse * 0.42);
  } else if (mode === "breathe") {
    const breath = (Math.sin(time * 0.0018) + 1) / 2;
    brightness = influence * (0.06 + breath * 0.44);
  } else if (mode === "twinkle") {
    const speed = clickEffect === "supernova" ? dot.speed * 3.2 : dot.speed;
    const flash = Math.max(0, Math.sin(time * speed + dot.phase)) ** 8;
    brightness = influence * (0.04 + flash * (clickEffect === "supernova" ? 0.72 : 0.55));
  } else if (mode === "alternate") {
    const blink = (Math.sin(time * 0.003 + dot.parity * Math.PI) + 1) / 2;
    brightness = influence * (0.04 + blink * 0.48);
  } else if (mode === "heartbeat") {
    const beat = (time % 2400) / 2400;
    const first = Math.exp(-(((beat - 0.13) / 0.045) ** 2));
    const second = Math.exp(-(((beat - 0.27) / 0.06) ** 2));
    brightness = influence * (0.04 + 0.5 * Math.max(first, second * 0.7));
  } else if (mode === "cascade") {
    const wave = fromClickBurst
      ? (Math.sin(time * 0.0042 - distance * 0.03) + 1) / 2
      : (Math.sin(time * 0.0035 - (dot.x + dot.y) * 0.025) + 1) / 2;
    brightness = influence * (0.04 + wave ** 3 * 0.5);
  }

  return { brightness, offsetX, offsetY, trail };
}

function baseIntensity(study, x, y, seed) {
  const raw = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  const n = raw - Math.floor(raw);
  const wave = (Math.sin(x * 0.42 + y * 0.19) + Math.cos(y * 0.38 - x * 0.16) + 2) / 4;
  if (study === "levels") {
    return [0.035, 0.055, 0.085, 0.13, 0.19][Math.min(4, Math.floor(n * n * 5))];
  }
  if (study === "cloud") return 0.025 + wave * 0.1 + n * 0.065;
  if (study === "sparse") return 0.018 + (n > 0.84 ? 0.15 : n * 0.055);
  return 0.022 + n * n * 0.19;
}

function mountDotFieldStorm(host, initialConfig, mountOptions = {}) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mountOptionsState = { ...mountOptions };
  const clickBurstMode = mountOptionsState.clickBursts ?? false;
  let config = { ...initialConfig };
  let hoverTuning = {
    hoverMode: config.hoverMode,
    radius: config.radius,
    strength: config.strength,
    speed: config.speed,
    diffusion: config.diffusion,
    diffusionDelay: config.diffusionDelay,
    diffusionTime: config.diffusionTime,
    fade: config.fade,
  };
  if (mountOptionsState.hoverTuning) {
    hoverTuning = { ...hoverTuning, ...mountOptionsState.hoverTuning };
  }

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.style.inset = "0";
  svg.style.width = "100%";
  svg.style.height = "100%";
  svg.setAttribute("preserveAspectRatio", "xMinYMin meet");
  host.appendChild(svg);

  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  const gradient = document.createElementNS("http://www.w3.org/2000/svg", "radialGradient");
  const gradientId = `kata-dot-glow-${Math.random().toString(36).slice(2, 9)}`;
  gradient.setAttribute("id", gradientId);
  for (const attrs of [
    { offset: "0", color: "#d6d6d6", opacity: "1" },
    { offset: "0.36", color: "#aaa", opacity: "0.72" },
    { offset: "1", color: "#999", opacity: "0" },
  ]) {
    const stop = document.createElementNS("http://www.w3.org/2000/svg", "stop");
    stop.setAttribute("offset", attrs.offset);
    stop.setAttribute("stop-color", attrs.color);
    stop.setAttribute("stop-opacity", attrs.opacity);
    gradient.appendChild(stop);
  }
  defs.appendChild(gradient);
  svg.appendChild(defs);

  let dots = [];
  let burstDots = [];
  let bursts = [];

  let fieldWidth = 0;
  let fieldHeight = 0;
  const viewportField = host.classList.contains("kata-dot-field-storm") && clickBurstMode !== "study";
  const bandStep = 400;
  let bandTop = -1;
  let bandWidth = 0;
  let bandViewportHeight = 0;
  let scrollFrame = 0;

  const burstOverlayHost =
    clickBurstMode === false
      ? null
      : (() => {
          const overlay = document.createElement("div");
          overlay.className = "kata-dot-field-burst-overlay";
          overlay.setAttribute("aria-hidden", "true");
          document.body.appendChild(overlay);
          return overlay;
        })();

  const burstSvg =
    burstOverlayHost === null
      ? null
      : (() => {
          const overlaySvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          overlaySvg.setAttribute("aria-hidden", "true");
          overlaySvg.style.position = "absolute";
          overlaySvg.style.inset = "0";
          overlaySvg.style.width = "100%";
          overlaySvg.style.height = "100%";
          overlaySvg.setAttribute("preserveAspectRatio", "xMinYMin meet");
          burstOverlayHost.appendChild(overlaySvg);
          return overlaySvg;
        })();

  const burstGradientId =
    burstSvg === null ? null : `kata-dot-burst-glow-${Math.random().toString(36).slice(2, 9)}`;

  function syncBurstGradient() {
    if (!burstSvg || !burstGradientId) return;
    let burstDefs = burstSvg.querySelector("defs");
    if (!burstDefs) {
      burstDefs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
      burstSvg.prepend(burstDefs);
    }
    burstDefs.replaceChildren();
    const burstGradient = document.createElementNS("http://www.w3.org/2000/svg", "radialGradient");
    burstGradient.setAttribute("id", burstGradientId);
    gradient.querySelectorAll("stop").forEach((stop) => {
      const copy = stop.cloneNode(true);
      burstGradient.appendChild(copy);
    });
    burstDefs.appendChild(burstGradient);
  }

  function applyGradient() {
    const solidity = config.appearance / 100;
    const color = config.dotColor;
    gradient.querySelectorAll("stop").forEach((stop, index) => {
      const base = color === "#d6d6d6" ? [214, 170, 153][index] : null;
      const channels = [1, 3, 5].map((offset) => {
        const target = parseInt(color.slice(offset, offset + 2), 16);
        return Math.round((base ?? target) * (1 - solidity) + target * solidity)
          .toString(16)
          .padStart(2, "0");
      });
      stop.setAttribute("stop-color", `#${channels.join("")}`);
      const initialOpacity = [1, 0.72, 0][index];
      stop.setAttribute("stop-opacity", String(initialOpacity + (1 - initialOpacity) * solidity));
    });
    host.style.backgroundColor = config.backgroundColor;
    syncBurstGradient();
  }

  function contributionForBurst(dot, burst, now, time, elapsed) {
    const burstConfig = burst.config;
    const dx = (dot.x - burst.x) * burst.scale;
    const dy = (dot.y - burst.y) * burst.scale;
    const distance = Math.hypot(dx, dy);
    const waveSpeed =
      burst.effect === "shockwave"
        ? (0.006 * burstConfig.waveSpacing) / (2 * Math.PI)
        : burst.effect === "current"
          ? 0.0042 / 0.03
          : 0;
    const elapsedSinceClick = now - burst.startedAt;
    const speedScale = Math.max(0.01, burstConfig.speed / 100);
    let burstStrengthValue = waveSpeed
      ? waveEmissionStrength(
          elapsedSinceClick - distance / (waveSpeed * speedScale),
          burst.durationMs,
          burst.diffusionFadeMs,
          burst.diffusionCurve,
        )
      : clickBurstStrength(burst.startedAt, now, burst.durationMs);
    if (burst.effect === "repel") {
      const ramp = Math.min(
        1,
        Math.max(0, (now - burst.startedAt) / Math.min(450, burst.durationMs / 2)),
      );
      burstStrengthValue =
        ramp * ramp * (3 - 2 * ramp) * burstStrengthValue ** 2 * (3 - 2 * burstStrengthValue);
    }
    if (burstStrengthValue < 0.004) return { brightness: 0, offsetX: 0, offsetY: 0 };
    const radius = burstConfig.radius * CLICK_BURST_RADIUS_SCALE;
    const falloff = Math.max(0, 1 - distance / radius);
    const influence =
      falloff ** 2 *
      burstStrengthValue *
      (burstConfig.strength / 100) *
      CLICK_BURST_STRENGTH_SCALE;
    const burstMode = CLICK_TO_HOVER[burst.effect] || "twinkle";
    const { brightness, offsetX, offsetY } = applyDotFieldMode(burstMode, {
      dot,
      dx,
      dy,
      distance,
      falloff,
      influence,
      strength: burstStrengthValue,
      diffusion: 1,
      time: waveSpeed
        ? elapsedSinceClick * speedScale
        : burst.effect === "drum" || burst.effect === "whirlpool"
          ? ((now - burst.startedAt) * burstConfig.speed) / 100 +
            (burst.effect === "drum" ? 312 : Math.PI / 0.004)
          : time,
      elapsed,
      pointerScale: burst.scale,
      config: burstConfig,
      hoveringForTrail: false,
      fromClickBurst: true,
      clickEffect: burst.effect,
    });
    return { brightness, offsetX, offsetY };
  }

  function rebuild(force = true) {
    const root = host;
    const screenWidth = Math.max(1, root.clientWidth || window.innerWidth);
    const viewportHeight = window.innerHeight;
    const rootRect = root.getBoundingClientRect();
    const nextTop = viewportField
      ? Math.floor(Math.max(0, -rootRect.top - bandStep) / bandStep) * bandStep
      : 0;
    if (viewportField && burstSvg) {
      burstSvg.style.top = `${rootRect.top + nextTop}px`;
    }
    if (
      viewportField &&
      !force &&
      nextTop === bandTop &&
      screenWidth === bandWidth &&
      viewportHeight === bandViewportHeight
    ) {
      return;
    }
    bandTop = nextTop;
    bandWidth = screenWidth;
    bandViewportHeight = viewportHeight;
    svg.querySelectorAll("circle").forEach((circle) => circle.remove());
    burstSvg?.querySelectorAll("circle").forEach((circle) => circle.remove());
    const screenHeight = viewportField
      ? viewportHeight + bandStep * 3
      : Math.max(1, root.clientHeight || window.innerHeight);
    if (viewportField) {
      svg.style.top = `${bandTop}px`;
      svg.style.height = `${screenHeight}px`;
      if (burstSvg) burstSvg.style.height = `${screenHeight}px`;
    }
    fieldWidth = screenWidth / DOT_FIELD_STUDY_PIXELS_PER_UNIT;
    fieldHeight = screenHeight / DOT_FIELD_STUDY_PIXELS_PER_UNIT;
    const fieldTop = bandTop / DOT_FIELD_STUDY_PIXELS_PER_UNIT;
    svg.setAttribute("viewBox", `0 ${fieldTop} ${fieldWidth} ${fieldHeight}`);
    burstSvg?.setAttribute("viewBox", `0 ${fieldTop} ${fieldWidth} ${fieldHeight}`);

    applyGradient();

    const spacing = config.spacing;
    const columns = Math.ceil(fieldWidth / spacing);
    const firstRow = Math.floor(fieldTop / spacing);
    const lastRow = Math.ceil((fieldTop + fieldHeight) / spacing);
    dots = [];
    burstDots = [];
    const fragment = document.createDocumentFragment();
    const burstFragment =
      burstSvg && burstGradientId ? document.createDocumentFragment() : null;
    for (let y = firstRow; y < lastRow; y++) {
      for (let x = 0; x < columns; x++) {
        const intensity = baseIntensity(config.study, x, y, config.seed);
        const opacity = Math.max(
          0,
          Math.min(
            1,
            ((0.08 + ((intensity - 0.08) * config.variation) / 100) * config.brightness) / 100,
          ),
        );
        const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        const px = spacing / 2 + x * spacing;
        const py = spacing / 2 + y * spacing;
        const index = y * columns + x;
        circle.setAttribute("cx", String(px));
        circle.setAttribute("cy", String(py));
        circle.setAttribute("r", String(config.size));
        circle.setAttribute("fill", `url(#${gradientId})`);
        circle.setAttribute("opacity", String(opacity));
        fragment.appendChild(circle);
        const dot = {
          circle,
          x: px,
          y: py,
          opacity,
          phase: index * 2.399,
          speed: 0.0025 + ((((Math.sin(index * 78.233) * 43758.5453) % 1) + 1) % 1) * 0.004,
          parity: (x + y) % 2,
          trail: 0,
        };
        dots.push(dot);

        if (burstFragment && burstGradientId) {
          const burstCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          burstCircle.setAttribute("cx", String(px));
          burstCircle.setAttribute("cy", String(py));
          burstCircle.setAttribute("r", String(config.size));
          burstCircle.setAttribute("fill", `url(#${burstGradientId})`);
          burstCircle.setAttribute("opacity", "0");
          burstFragment.appendChild(burstCircle);
          burstDots.push({ ...dot, circle: burstCircle, trail: 0 });
        }
      }
    }
    svg.appendChild(fragment);
    if (burstFragment && burstSvg) burstSvg.appendChild(burstFragment);
  }

  let pointer = null;
  let hovering = false;
  let rafId = 0;
  let strength = 0;
  let previousTime = 0;
  let animationTime = 0;
  let lastMovement = 0;
  let touchTimer;

  function ensureAnimation() {
    if (rafId) return;
    rafId = requestAnimationFrame(animate);
  }

  function stopAnimation() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function resetDots() {
    for (const dot of dots) {
      dot.circle.style.removeProperty("opacity");
      dot.circle.setAttribute("cx", String(dot.x));
      dot.circle.setAttribute("cy", String(dot.y));
      dot.trail = 0;
    }
    for (const dot of burstDots) {
      dot.circle.style.opacity = "0";
      dot.circle.setAttribute("cx", String(dot.x));
      dot.circle.setAttribute("cy", String(dot.y));
    }
  }

  function animate(time) {
    rafId = 0;
    if (document.hidden) {
      previousTime = 0;
      return;
    }
    const now = time;
    const elapsed = previousTime ? Math.min(time - previousTime, 50) : 16;
    previousTime = time;
    animationTime += (elapsed * config.speed) / 100;
    time = animationTime;
    const hover = hoverTuning;
    const idle = Math.max(0, now - lastMovement - hover.diffusionDelay);
    const diffusion = hover.diffusion
      ? idle === 0
        ? 1
        : Math.max(0, 1 - idle / Math.max(1, hover.diffusionTime))
      : 1;
    const mode = hover.hoverMode;
    const target = hovering && !reducedMotion.matches && mode !== "off" ? 1 : 0;
    const fadeTime = !hovering && mode === "trail" ? hover.fade : 180;
    strength += (target - strength) * Math.min(elapsed / fadeTime, 1);

    bursts = bursts.filter((burst) => {
      const burstConfig = burst.config;
      const waveSpeed =
        burst.effect === "shockwave"
          ? (0.006 * burstConfig.waveSpacing) / (2 * Math.PI)
          : burst.effect === "current"
            ? 0.0042 / 0.03
            : 0;
      const travelTime = waveSpeed
        ? (burstConfig.radius * CLICK_BURST_RADIUS_SCALE) /
          (waveSpeed * Math.max(0.01, burstConfig.speed / 100))
        : 0;
      return now - burst.startedAt < burst.durationMs + travelTime;
    });
    const hasActiveBursts = bursts.length > 0;

    if (strength < 0.005 && target === 0 && !hasActiveBursts) {
      resetDots();
      stopAnimation();
      previousTime = 0;
      return;
    }

    for (let dotIndex = 0; dotIndex < dots.length; dotIndex++) {
      const dot = dots[dotIndex];
      let brightness = 0;
      let offsetX = 0;
      let offsetY = 0;
      let trail = dot.trail;

      if (pointer && strength > 0.004 && mode !== "off") {
        const dx = (dot.x - pointer.x) * pointer.scale;
        const dy = (dot.y - pointer.y) * pointer.scale;
        const distance = Math.hypot(dx, dy);
        const falloff = Math.max(0, 1 - distance / hover.radius);
        const influence = falloff ** 2 * strength * diffusion * (hover.strength / 100);
        const hoverTime = time * (hover.speed / Math.max(1, config.speed));
        const hoverConfig = { ...config, strength: hover.strength, fade: hover.fade };
        const hoverResult = applyDotFieldMode(mode, {
          dot,
          dx,
          dy,
          distance,
          falloff,
          influence,
          strength,
          diffusion,
          time: hoverTime,
          elapsed,
          pointerScale: pointer.scale,
          config: hoverConfig,
          hoveringForTrail: hovering,
          fromClickBurst: false,
        });
        brightness += hoverResult.brightness;
        offsetX += hoverResult.offsetX;
        offsetY += hoverResult.offsetY;
        trail = hoverResult.trail;
      }

      let burstBrightness = 0;
      let burstOffsetX = 0;
      let burstOffsetY = 0;
      for (const burst of bursts) {
        const burstResult = contributionForBurst(dot, burst, now, time, elapsed);
        brightness += burstResult.brightness;
        offsetX += burstResult.offsetX;
        offsetY += burstResult.offsetY;
        burstBrightness += burstResult.brightness;
        burstOffsetX += burstResult.offsetX;
        burstOffsetY += burstResult.offsetY;
      }

      if (mode !== "trail") trail = 0;
      dot.trail = trail;
      dot.circle.style.opacity = String(Math.min(1, dot.opacity + brightness));
      dot.circle.setAttribute("cx", String(dot.x + offsetX));
      dot.circle.setAttribute("cy", String(dot.y + offsetY));

      const burstDot = burstDots[dotIndex];
      if (burstDot) {
        if (burstBrightness > 0.004) {
          burstDot.circle.style.opacity = String(Math.min(1, burstBrightness));
          burstDot.circle.setAttribute("cx", String(dot.x + burstOffsetX));
          burstDot.circle.setAttribute("cy", String(dot.y + burstOffsetY));
        } else {
          burstDot.circle.style.opacity = "0";
          burstDot.circle.setAttribute("cx", String(dot.x));
          burstDot.circle.setAttribute("cy", String(dot.y));
        }
      }
    }
    ensureAnimation();
  }

  function pointerFromClient(clientX, clientY) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    if (!pointer || point.x !== pointer.x || point.y !== pointer.y) {
      lastMovement = performance.now();
    }
    pointer = { x: point.x, y: point.y, scale: Math.hypot(matrix.a, matrix.b) };
    hovering = true;
    ensureAnimation();
  }

  function onPointerMove(event) {
    if (event.pointerType === "touch" || reducedMotion.matches) return;
    pointerFromClient(event.clientX, event.clientY);
  }

  function onPointerLeave(event) {
    if (event.pointerType !== "touch") hovering = false;
  }

  function spawnClickBurst(clientX, clientY, effect) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    bursts.push({
      x: point.x,
      y: point.y,
      scale: Math.hypot(matrix.a, matrix.b),
      effect,
      startedAt: performance.now(),
      durationMs: mountOptionsState.clickBurstDurationMs ?? DOT_FIELD_CLICK_BURST_MS,
      config: { ...config },
      diffusionFadeMs: mountOptionsState.diffusionFadeMs ?? 450,
      diffusionCurve: mountOptionsState.diffusionCurve ?? "smooth",
    });
    if (bursts.length > 12) bursts.shift();
    ensureAnimation();
  }

  function onEasterEggPointerDown(event) {
    if (
      (clickBurstMode !== "easter-egg" && clickBurstMode !== "preview") ||
      reducedMotion.matches
    ) {
      return;
    }
    if (event.button !== 0) return;
    if (!(event.target instanceof Element) || !isDotFieldBackgroundClick(event.target)) return;
    const effect = mountOptionsState.fixedClickEffect || "supernova";
    spawnClickBurst(event.clientX, event.clientY, effect);
  }

  function onTouchPointerDown(event) {
    if (event.pointerType !== "touch" || reducedMotion.matches) return;
    if (clickBurstMode === "study") return;
    pointerFromClient(event.clientX, event.clientY);
    clearTimeout(touchTimer);
    touchTimer = setTimeout(() => {
      hovering = false;
    }, 1500);
  }

  const syncViewport = () => {
    scrollFrame = 0;
    rebuild(false);
  };
  const onScroll = () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(syncViewport);
  };
  const onResize = () => rebuild(false);
  const resizeObserver =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => rebuild(!viewportField))
      : null;

  rebuild();
  resizeObserver?.observe(host);
  const pointerTarget = window;
  const leaveTarget = document.documentElement;
  pointerTarget.addEventListener("pointermove", onPointerMove);
  leaveTarget.addEventListener("pointerleave", onPointerLeave);
  if (clickBurstMode === "easter-egg" || clickBurstMode === "preview") {
    document.addEventListener("pointerdown", onEasterEggPointerDown, { capture: true });
  }
  if (clickBurstMode !== "study") {
    window.addEventListener("pointerdown", onTouchPointerDown);
  }
  window.addEventListener("resize", onResize);
  if (viewportField) window.addEventListener("scroll", onScroll, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopAnimation();
      previousTime = 0;
    } else if (hovering || bursts.length > 0 || strength > 0.005) {
      ensureAnimation();
    }
  });

  reducedMotion.addEventListener?.("change", () => {
    if (!reducedMotion.matches) return;
    bursts = [];
    hovering = false;
    strength = 0;
    stopAnimation();
    previousTime = 0;
    resetDots();
  });
}

function installDotFieldStorm() {
  const host = document.querySelector("[data-kata-dot-field-storm]");
  if (!(host instanceof HTMLElement) || !host.dataset.config) return;
  let config;
  let clickMount = {};
  try {
    config = JSON.parse(host.dataset.config);
    if (host.dataset.clickMount) clickMount = JSON.parse(host.dataset.clickMount);
  } catch {
    return;
  }
  mountDotFieldStorm(host, config, clickMount);
}

installLightboxes();
installCopyButtons();
installMarkdownCopyButtons();
installHeroLoop();
installBenchmarkDialog();
installEcosystemMenu();
installPaletteControls();
installDotFieldStorm();
installRepoFacts().catch((error) => {
  console.warn("github api unavailable, keeping the static header", error);
});
