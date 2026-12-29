import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const websiteRoot = join(here, "..");

const title = "kata カタ — the issue tracker that's part of the agent loop";
const description =
  "kata is a local-first issue tracker for coding agents and the humans steering them. A daemon on your own machine answers queries in 4ms, so the tracker can sit inside the agent's working loop.";
const ogTitle = "The issue tracker that's part of the agent loop.";
const ogDescription =
  "A local-first issue tracker for coding agents and the humans steering them. Queries in 4ms, on your own machine.";
const ogImageAlt =
  "kata カタ — The issue tracker that runs inside the loop. Local-first, katatracker.com.";

const stages = [
  {
    label: "Bind",
    command: "kata init --project web-app",
    result: "OK  project=web-app",
    note: "Connect this workspace to the web-app ledger. Later commands use that project to find and update its issues.",
    state: "PROJECT BOUND",
  },
  {
    label: "Survey",
    command: "kata list",
    result: "abc4  open  Add password reset validation",
    note: "See the project ledger before choosing work. Open issues give a new session a starting point.",
    state: "PROJECT BOUND",
  },
  {
    label: "Find work",
    command: "kata next --unowned --agent",
    result:
      "OK  issue=abc4  priority=1\n    Add password reset validation",
    note: "Ask for the next ready, unowned issue. The result gives the agent an issue ID and a concrete task to pick up.",
    state: "READY / UNOWNED",
  },
  {
    label: "Claim",
    command: "kata claim abc4 --if-unowned --ttl 30m --agent",
    result: "OK  claim abc4  ttl=30m",
    note: "Claim abc4 only if nobody else owns it. The 30-minute lease prevents stale ownership; renew it before expiry if the work takes longer.",
    state: "IN PROGRESS",
  },
  {
    label: "Leave context",
    command:
      "kata comment abc4 --body-stdin --agent <<'EOF'\nReset tokens are already checked for expiry in the API.\nNext: reject an empty password and cover it with a test.\nEOF",
    result: "OK  comment abc4",
    note: "Save what was discovered and what remains. Another person or agent can resume without repeating the investigation.",
    state: "CONTEXT SAVED",
  },
  {
    label: "Build & test",
    command:
      "# Implement validation, then run the focused tests\npython3 -m pytest tests/test_password_reset.py",
    result: "3 passed",
    note: "Make the change in the repository and run the focused tests before recording the result.",
    state: "IN PROGRESS",
  },
  {
    label: "Commit",
    command:
      'git add src/auth.py tests/test_password_reset.py\ngit commit -m "Validate reset passwords"',
    result: "[main 4f2a91c] Validate reset passwords",
    note: "Commit the tested change so the issue can point to a reproducible artifact.",
    state: "IN PROGRESS",
  },
  {
    label: "Close with proof",
    command:
      'kata close abc4 --done \\\n  --message "Reject empty reset passwords." \\\n  --test "python3 -m pytest tests/test_password_reset.py" \\\n  --commit "$(git rev-parse HEAD)" --agent',
    result: "OK  close abc4",
    note: "Record the outcome, test command, and commit on the issue. The test was run in the previous step; this command records its evidence.",
    state: "CLOSED / EVIDENCE RECORDED",
  },
];

const installs = [
  {
    label: "macOS",
    command: "brew install kata",
    prompt: "$",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.05 12.54c-.02-2.3 1.88-3.42 1.96-3.47-1.08-1.58-2.75-1.8-3.34-1.82-1.41-.15-2.78.84-3.5.84-.73 0-1.84-.83-3.04-.8-1.55.02-3 .92-3.8 2.31-1.64 2.83-.42 7 1.15 9.29.78 1.12 1.7 2.37 2.9 2.32 1.18-.05 1.62-.75 3.04-.75 1.41 0 1.82.75 3.05.72 1.26-.02 2.06-1.12 2.81-2.25.9-1.27 1.26-2.53 1.28-2.6-.03-.01-2.49-.95-2.51-3.79ZM14.75 5.76c.63-.79 1.06-1.86.94-2.96-.91.04-2.05.63-2.7 1.4-.58.68-1.1 1.79-.97 2.84 1.02.08 2.08-.52 2.73-1.28Z"/></svg>',
  },
  {
    label: "Linux",
    command: "curl -fsSL https://katatracker.com/install.sh | bash",
    prompt: "$",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 2.5c-2.6 0-3.8 2-3.8 4.8 0 1.5.1 2.5-.8 4.1-.8 1.4-1.9 3.1-2.2 4.7-.2.8.1 1.3.7 1.5-.8.5-1.6 1.1-1.5 1.9.1 1 1.3 1.2 2.4 1.1.9-.1 1.7-.4 2.3-.8.8.5 1.8.8 2.9.8s2.1-.3 2.9-.8c.6.4 1.4.7 2.3.8 1.1.1 2.3-.1 2.4-1.1.1-.8-.7-1.4-1.5-1.9.6-.2.9-.7.7-1.5-.3-1.6-1.4-3.3-2.2-4.7-.9-1.6-.8-2.6-.8-4.1C15.8 4.5 14.6 2.5 12 2.5Zm-1.6 3.1c.4 0 .7.4.7.9s-.3.9-.7.9-.7-.4-.7-.9.3-.9.7-.9Zm3.2 0c.4 0 .7.4.7.9s-.3.9-.7.9-.7-.4-.7-.9.3-.9.7-.9ZM12 8l2.1 1.2L12 10.4 9.9 9.2 12 8Zm0 3.2c1.6 0 3.2 2.5 3.2 4.5 0 1.7-1.3 2.8-3.2 2.8s-3.2-1.1-3.2-2.8c0-2 1.6-4.5 3.2-4.5Z"/></svg>',
  },
  {
    label: "Windows",
    command: "irm https://katatracker.com/install.ps1 | iex",
    prompt: ">",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.2 10.6 4v7.2H3V5.2Zm8.7-1.4L21 2.5v8.7h-9.3V3.8ZM3 12.4h7.6v7.2L3 18.5v-6.1Zm8.7 0H21v8.9l-9.3-1.4v-7.5Z"/></svg>',
  },
  {
    label: "PyPI (uv)",
    command: "uv tool install kenn-kata",
    prompt: "$",
    icon: '<svg viewBox="-5 -5 50 50" aria-hidden="true"><path d="M-5.28619e-06 0.168629L0.0843098 20.1685L0.151762 36.1683C0.161075 38.3774 1.95947 40.1607 4.16859 40.1514L20.1684 40.084L30.1684 40.0418L31.1852 40.0375C33.3877 40.0282 35.1683 38.2026 35.1683 36V36L37.0003 36L37.0003 39.9992L40.1683 39.9996L39.9996 -9.94653e-07L21.5998 0.0775689L21.6774 16.0185L21.6774 25.9998L20.0774 25.9998L18.3998 25.9998L18.4774 16.032L18.3998 0.0910593L-5.28619e-06 0.168629Z"/></svg>',
  },
];

const paletteFamilies = [
  { name: "Rose", hue: 10 },
  { name: "Orange", hue: 45 },
  { name: "Citron", hue: 100 },
  { name: "Lime", hue: 140 },
  { name: "Aqua", hue: 195 },
  { name: "Violet", hue: 300 },
];

const palettes = [
  { name: "Analogous", lightness: 0.88, chroma: 0.12 },
  { name: "Fluorescent", lightness: 0.91, chroma: 0.22 },
  { name: "Neon", lightness: 0.76, chroma: 0.24 },
];

const paletteOptions = [
  '<option value="#62d7ee">Original / Cyan</option>',
  ...palettes.map(
    (palette) =>
      `<optgroup label="${palette.name}">${paletteFamilies
        .map(
          (family) =>
            `<option value="oklch(${palette.lightness} ${palette.chroma} ${family.hue})">${family.name}</option>`,
        )
        .join("")}</optgroup>`,
  ),
].join("");

const metrics = [
  { label: "GitHub Issues API", value: "250", unit: "ms" },
  { label: "Kata CLI / end to end", value: "19–33", unit: "ms" },
  { label: "Daemon query", value: "4.1", unit: "ms" },
  { label: "Minimal round trip", value: "0.07", unit: "ms" },
];

const dotFieldConfig = {
  study: "sparse",
  seed: 3,
  spacing: 35,
  size: 2,
  brightness: 230,
  variation: 100,
  radius: 190,
  strength: 45,
  speed: 30,
  appearance: 93,
  diffusion: true,
  diffusionDelay: 1200,
  diffusionTime: 1350,
  hoverMode: "twinkle",
  dotColor: "#d6d6d6",
  backgroundColor: "#0a0a0a",
  fade: 1100,
  displacement: 32,
  waveSpacing: 84,
};

const dotFieldClickMount = {
  clickBursts: "preview",
  fixedClickEffect: "supernova",
  clickBurstDurationMs: 3000,
  hoverTuning: {
    hoverMode: "twinkle",
    radius: 215,
    strength: 190,
    speed: 60,
    diffusion: true,
    diffusionDelay: 1200,
    diffusionTime: 1350,
    fade: 1100,
  },
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const stageButtons = stages
  .map(
    (stage, index) =>
      `<button type="button" class="stage-switch" data-stage="${index}" aria-pressed="${
        index === 0 ? "true" : "false"
      }"><span class="stage-key">${escapeHtml(stage.label)}</span><i class="stage-light" aria-hidden="true"></i></button>`,
  )
  .join("\n                  ");

const osButtons = installs
  .map(
    (item, index) =>
      `<button type="button" class="os-switch" data-os="${index}" data-install-command="${escapeHtml(
        item.command,
      )}" data-os-label="${escapeHtml(item.label)}" data-os-prompt="${escapeHtml(
        item.prompt,
      )}" aria-label="${escapeHtml(item.label)}" title="${escapeHtml(item.label)}" aria-pressed="${
        index === 0 ? "true" : "false"
      }"><span class="stage-key">${item.icon}</span></button>`,
  )
  .join("");

const tiles = Array.from({ length: 61 }, () => '<span class="tile"></span>').join("");

const metricCells = metrics
  .map(
    (metric) =>
      `<div><span>${escapeHtml(metric.label)}</span><strong>${escapeHtml(metric.value)}<small> ${escapeHtml(
        metric.unit,
      )}</small></strong></div>`,
  )
  .join("");

const ecosystemProjects = [
  {
    mark: "カ",
    name: "Kata",
    description: "Give agents a shared, persistent place to track the work.",
    href: "https://katatracker.com/",
    image: "/assets/screenshots/web-ui/workspace.png",
    alt: "Kata product preview",
  },
  {
    mark: "A",
    name: "AgentsView",
    description: "Explore your coding agent sessions, activity, and costs in one searchable archive.",
    href: "https://agentsview.io/",
    image: "/assets/kenn-menu-shots/agentsview.png",
    alt: "AgentsView product preview",
  },
  {
    mark: "R",
    name: "roborev",
    description: "Review commits in the background using the coding agents you already run.",
    href: "https://roborev.io/",
    image: "/assets/kenn-menu-shots/roborev.png",
    alt: "roborev product preview",
  },
  {
    mark: "F",
    name: "Kenn Forge",
    description: "A local console for pull request triage, review, and agent workspaces.",
    href: "https://forge.kenn.io/",
    image: "/assets/kenn-menu-shots/forge.png",
    alt: "Kenn Forge product preview",
  },
  {
    mark: "D",
    name: "docbank",
    description: "Keep documents, photos, email, and recordings searchable on your machine.",
    href: "https://docbank.ai/",
    image: "/assets/kenn-menu-shots/docbank.png",
    alt: "docbank product preview",
  },
  {
    mark: "M",
    name: "msgvault",
    description: "Bring your messages and communications into an agent-accessible record.",
    href: "https://msgvault.io/",
    image: "/assets/kenn-menu-shots/msgvault.png",
    alt: "msgvault product preview",
  },
];

const ecosystemArrow =
  '<svg class="ecosystem-arrow" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9 9 3M4.5 3H9v4.5"/></svg>';

const ecosystemTabs = ecosystemProjects
  .map(
    (project, index) =>
      `<button type="button" data-ecosystem-project="${index}" aria-pressed="${
        index === 0 ? "true" : "false"
      }" aria-controls="ecosystem-detail-${index}"><span class="ecosystem-icon" aria-hidden="true">${escapeHtml(
        project.mark,
      )}</span><span>${escapeHtml(project.name)}</span>${ecosystemArrow}</button>`,
  )
  .join("");

const ecosystemDetails = ecosystemProjects
  .map(
    (project, index) =>
      `<div class="ecosystem-detail" id="ecosystem-detail-${index}" data-ecosystem-detail="${index}"${
        index === 0 ? "" : " hidden"
      }><div class="ecosystem-copy"><span class="ecosystem-detail-mark" aria-hidden="true">${escapeHtml(
        project.mark,
      )}</span><h2>${escapeHtml(project.name)}</h2><p>${escapeHtml(project.description)}</p><a href="${escapeHtml(
        project.href,
      )}">Explore ${escapeHtml(project.name)} ${ecosystemArrow}</a></div><img src="${escapeHtml(
        project.image,
      )}" width="640" height="320" alt="${escapeHtml(
        project.alt,
      )}" loading="lazy" decoding="async" /></div>`,
  )
  .join("");

const ecosystemMenu = `      <div class="ecosystem-menu" id="ecosystem-menu" hidden>
        <div class="ecosystem-panel">
          <div class="ecosystem-top">
            <span>THE KENN ECOSYSTEM</span>
            <a href="https://kenn.io/">KENN.IO ${ecosystemArrow}</a>
          </div>
          <div class="ecosystem-explorer">
            <div class="ecosystem-projects" role="group" aria-label="Choose a project">
              ${ecosystemTabs}
            </div>
            <div class="ecosystem-details" aria-live="polite">
              ${ecosystemDetails}
            </div>
          </div>
        </div>
      </div>`;

const first = stages[0];
const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="https://katatracker.com/">
    <link rel="icon" href="/favicon.ico" sizes="32x32">
    <link rel="icon" href="/icon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="alternate" type="text/markdown" href="https://katatracker.com/index.md">
    <link rel="stylesheet" href="/styles/site.css">
    <meta property="og:type" content="website">
    <meta property="og:title" content="${escapeHtml(ogTitle)}">
    <meta property="og:description" content="${escapeHtml(ogDescription)}">
    <meta property="og:url" content="https://katatracker.com/">
    <meta property="og:site_name" content="kata">
    <meta property="og:image" content="https://katatracker.com/assets/og.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(ogTitle)}">
    <meta name="twitter:description" content="${escapeHtml(ogDescription)}">
    <meta name="twitter:image" content="https://katatracker.com/assets/og.png">
    <meta name="twitter:image:alt" content="${escapeHtml(ogImageAlt)}">
  </head>
  <body class="landing-page">
    <a class="skip-link" href="#main">Skip to content</a>
    <div
      class="kata-dot-field-storm"
      data-kata-dot-field-storm
      data-config="${escapeHtml(JSON.stringify(dotFieldConfig))}"
      data-click-mount="${escapeHtml(JSON.stringify(dotFieldClickMount))}"
      aria-hidden="true"
    ></div>

    <header class="site-header">
      <button class="wordmark ecosystem-trigger" type="button" aria-expanded="false" aria-controls="ecosystem-menu"><img class="mark" src="/favicon.svg" alt="" width="24" height="24">kata <span class="kana" role="img" aria-label="カタ"></span><span class="sr-only">Toggle Kenn projects</span></button>
      <nav aria-label="Primary navigation">
        <a href="/guide/">Guide</a>
        <a href="/docs/">Docs</a>
        <a class="repo" href="https://github.com/kenn-io/kata">
          <span class="sr-only">kata on GitHub:</span>
          <svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true" fill="currentColor">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38
              0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13
              -.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07
              -.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2
              -.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27
              c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0
              3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0
              .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/>
          </svg>
          <span class="repo-meta">
            <span class="repo-name">kenn-io/kata</span>
            <span class="facts" data-facts hidden>
              <span class="fact" data-fact="version" hidden>
                <span class="sr-only">latest release</span>
                <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0
                    .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426
                    2.426 0 0 0 0-3.42z"/>
                  <circle cx="7.5" cy="7.5" r=".5" fill="currentColor"></circle>
                </svg>
                <span data-fact-text></span>
              </span>
              <span class="fact" data-fact="stars" hidden>
                <span class="sr-only">stars</span>
                <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" fill="currentColor">
                  <path d="M8 .25a.75.75 0 0 1 .67.42l1.88 3.8 4.2.62a.75.75 0 0 1 .42
                    1.28l-3.04 2.97.72 4.18a.75.75 0 0 1-1.09.8L8 12.35l-3.76
                    1.97a.75.75 0 0 1-1.09-.79l.72-4.19L.83 6.37a.75.75 0 0 1
                    .42-1.28l4.2-.61L7.33.67A.75.75 0 0 1 8 .25Z"/>
                </svg>
                <span data-fact-text></span>
              </span>
              <span class="fact" data-fact="forks" hidden>
                <span class="sr-only">forks</span>
                <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="18" r="3"></circle>
                  <circle cx="6" cy="6" r="3"></circle>
                  <circle cx="18" cy="6" r="3"></circle>
                  <path d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9m6 3v3"></path>
                </svg>
                <span data-fact-text></span>
              </span>
            </span>
          </span>
        </a>
      </nav>
${ecosystemMenu}
    </header>

    <main id="main">
      <section class="kata-loop-placards" aria-labelledby="hero-title">
        <div class="loop-study loop-study--focus-refined" data-demo data-stages="${escapeHtml(
          JSON.stringify(stages),
        )}">
          <div class="hero-body">
            <div class="hero-top">
              <span>KATA TRACKER <i>/</i> LOCAL FIRST</span>
              <span class="hero-kana" role="img" aria-label="カタ"></span>
            </div>
            <div class="hero-copy">
              <h1 id="hero-title">The issue tracker that's<br>part of the agent loop<span>.</span></h1>
              <p>Local-first issue tracking for coding agents and the humans steering them.</p>
            </div>
            <div class="demo-layout">
              <div class="demo-stack">
                <div class="stage-rail" role="group" aria-label="Choose a stage of the operating loop">
                  ${stageButtons}
                </div>
                <div class="terminal-rim">
                  <div class="terminal-wrap">
                    <div class="terminal-top"><span><b>●</b> THE OPERATING LOOP</span><span>LOCAL DAEMON / NO NETWORK</span></div>
                    <div class="terminal-body">
                      <div class="terminal-label">WEB-APP <span>~/PROJECT</span></div>
                      <div class="command-line"><span class="prompt">$</span><code data-command>${escapeHtml(
                        first.command,
                      )}</code></div>
                      <pre data-result>${escapeHtml(first.result)}</pre>
                    </div>
                    <div class="terminal-foot">
                      <div class="terminal-note" data-note>${escapeHtml(first.note)}</div>
                      <button class="terminal-replay" type="button" data-replay>↻ REPLAY</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="action-links hero-primary-links">
              <a class="key key--medium key--graphite" href="/guide/">Walk the kata</a>
              <a class="key key--medium key--ivory ivory-key ivory-key--soft" href="/docs/">Read the docs</a>
            </div>
            <footer class="hero-footer">
              <span>FOR AGENTS</span>
              <div class="hero-footer-links">
                <a href="/index.md">This page as Markdown</a>
                <button type="button" data-copy-markdown="/index.md">Copy Markdown</button>
                <a href="/llms.txt">llms.txt</a>
              </div>
            </footer>
          </div>
          <div class="hero-actions">
            <div class="install-intro">
              <h4>Ready when you are<span>.</span></h4>
              <p>Install Kata and bring your work into the loop. One Go binary. No runtime dependencies.</p>
            </div>
            <div class="install">
              <div class="os-rail" role="group" aria-label="Choose an operating system or package manager">
                ${osButtons}
              </div>
              <div class="install-command install--grouped">
                <code><span class="install-prompt" data-install-prompt>$</span> <span data-install-code>${escapeHtml(
                  installs[0].command,
                )}</span></code>
                <button type="button" data-copy>Copy</button>
              </div>
              <a class="install-options" href="/docs/get-started/install/">All install options ↗</a>
            </div>
          </div>
          <section class="query-instrument" aria-labelledby="query-instrument-title">
            <div class="instrument-top">
              <span>THE LOCAL ADVANTAGE / 01</span>
              <button type="button" class="info" data-query-info aria-label="Open benchmark details" aria-haspopup="dialog" aria-controls="benchmark-dialog">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"></circle>
                  <path d="M12 16v-4"></path>
                  <path d="M12 8h.01"></path>
                </svg>
              </button>
            </div>
            <div class="instrument-body">
              <div class="instrument-copy">
                <h2 id="query-instrument-title">More happens<br>locally<span>.</span></h2>
                <p>In the time it takes one GitHub Issues API request to return, Kata can complete approximately 61 daemon queries.</p>
                <div class="legend"><i></i> ONE TILE = ONE KATA DAEMON QUERY</div>
              </div>
              <div class="instrument-display">
                <div class="tiles" role="img" aria-label="61 tiles represent approximately 61 local daemon queries">${tiles}</div>
                <div class="display-foot">
                  <span>PER QUERY <strong>≈ 4.1 MS</strong></span>
                  <span>IN ≈ 250 MS <strong>61 QUERIES</strong></span>
                </div>
              </div>
            </div>
            <div class="metrics">${metricCells}</div>
          </section>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <p>Copyright 2026 Kenn Software LLC. Open source under MIT.</p>
      <nav class="footer-links" aria-label="Footer navigation">
        <a href="/index.md">Markdown</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="https://github.com/kenn-io/kata/blob/main/LICENSE">License</a>
      </nav>
    </footer>

    <dialog class="benchmark-popup" id="benchmark-dialog" data-query-dialog aria-labelledby="benchmark-title">
      <div class="popup-head">
        <h2 id="benchmark-title">Behind the numbers.</h2>
        <form method="dialog">
          <button aria-label="Close benchmark details">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 6 6 18"></path>
              <path d="m6 6 12 12"></path>
            </svg>
          </button>
        </form>
      </div>
      <p>Measured <time datetime="2026-09-01">September 1, 2026</time> on an Apple M5 Max MacBook Pro with kata v0.15.1 and a 330-issue project. Results are p50 of 200 Unix-socket round trips and 30 CLI invocations per command. GitHub’s REST issues list (per_page=50) was measured on the same machine over a warm connection.</p>
      <p>The 61-query comparison is an approximation based on the measured latencies; results will vary.</p>
    </dialog>

    <aside class="palette-controls" aria-label="Demo controls">
      <div class="palette-controls-heading"><span>DEMO CONTROLS</span></div>
      <label class="palette-controls-label" for="palette">Color pairing</label>
      <select id="palette" data-palette>
        ${paletteOptions}
      </select>
    </aside>

    <script type="module" src="/scripts/site.js"></script>
  </body>
</html>
`;

writeFileSync(join(websiteRoot, "index.html"), html);
