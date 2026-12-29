import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildInitialDissolvePath } from "./landing/lib/dissolve-edge";

const here = dirname(fileURLToPath(import.meta.url));
const websiteRoot = join(here, "..");

const description =
  "kata is a local-first issue tracker for coding agents and the humans steering them. A daemon on your own machine answers queries in 4ms, so the tracker can sit inside the agent's working loop.";

const stages = [
  {
    label: "Bind",
    command: "kata init --project web-app",
    result: "OK  project=web-app",
    note: "Connect this workspace to its local ledger.",
  },
  {
    label: "Survey",
    command: "kata list",
    result: "abc4  open  Add password reset validation",
    note: "See the project ledger before choosing work.",
  },
  {
    label: "Find work",
    command: "kata next --unowned --agent",
    result: 'OK  issue=abc4  priority=1  title="Add password reset validation"',
    note: "Find the next ready issue without an owner.",
  },
  {
    label: "Claim",
    command: "kata claim abc4 --if-unowned --ttl 30m --agent",
    result: "OK  claim abc4  ttl=30m",
    note: "Claim the issue so another agent can take different work.",
  },
  {
    label: "Leave context",
    command:
      'kata comment abc4 --body "Token expiry is already covered; validate the new password." --agent',
    result: "OK  comment abc4",
    note: "Save what you found for the next person or session.",
  },
  {
    label: "Build & test",
    command:
      "# Implement validation, then run the focused tests\npython3 -m pytest tests/test_password_reset.py",
    result: "3 passed",
    note: "Make the change and run the focused tests before recording the result.",
  },
  {
    label: "Commit",
    command:
      'git add src/auth.py tests/test_password_reset.py\ngit commit -m "Validate reset passwords"',
    result: "[main 4f2a91c] Validate reset passwords",
    note: "Commit the tested change so the issue can point to a reproducible artifact.",
  },
  {
    label: "Close with proof",
    command:
      'kata close abc4 --done --message "Validate reset passwords." --test "python3 -m pytest tests/test_password_reset.py" --commit 4f2a91c --agent',
    result: "OK  close abc4",
    note: "Record the outcome, test command, and commit on the issue.",
  },
];

const installs = [
  { label: "macOS", command: "brew install kata" },
  { label: "Linux", command: "curl -fsSL https://katatracker.com/install.sh | bash" },
  { label: "Windows", command: "irm https://katatracker.com/install.ps1 | iex" },
];

const menuShots = "/assets/kenn-menu-shots";
const projects = [
  {
    name: "Kata",
    letter: "カ",
    description: "Give agents a shared, persistent place to track the work.",
    href: "https://katatracker.com/",
    shot: "/assets/screenshots/web-ui/workspace.png",
  },
  {
    name: "AgentsView",
    letter: "A",
    description:
      "Explore your coding agent sessions, activity, and costs in one searchable archive.",
    href: "https://agentsview.io/",
    shot: `${menuShots}/agentsview.png`,
  },
  {
    name: "roborev",
    letter: "R",
    description: "Review commits in the background using the coding agents you already run.",
    href: "https://roborev.io/",
    shot: `${menuShots}/roborev.png`,
  },
  {
    name: "Kenn Forge",
    letter: "F",
    description: "A local console for pull request triage, review, and agent workspaces.",
    href: "https://forge.kenn.io/",
    shot: `${menuShots}/forge.png`,
  },
  {
    name: "docbank",
    letter: "D",
    description: "Keep documents, photos, email, and recordings searchable on your machine.",
    href: "https://docbank.ai/",
    shot: `${menuShots}/docbank.png`,
  },
  {
    name: "msgvault",
    letter: "M",
    description: "Bring your messages and communications into an agent-accessible record.",
    href: "https://msgvault.io/",
    shot: `${menuShots}/msgvault.png`,
  },
];

const families = [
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

const chorusCanvases = ["left", "right"]
  .flatMap((side) =>
    [0, 1, 2].map(
      (slot) =>
        `<canvas class="chorus-backdrop" data-chorus-backdrop="${side}" data-chorus-slot="${slot}" width="32" height="24" aria-hidden="true"></canvas>`,
    ),
  )
  .join("\n          ");

const stageButtons = stages
  .map(
    (stage, i) =>
      `<button type="button" data-stage="${i}" aria-pressed="${i === 0}">${stage.label}</button>`,
  )
  .join("");

const osButtons = installs
  .map(
    (item, i) =>
      `<button type="button" data-os="${i}" data-install-command="${item.command}" data-os-label="${item.label}" aria-pressed="${i === 0}">${item.label}</button>`,
  )
  .join("");

const ecosystemProjectButtons = projects
  .map(
    (project, index) =>
      `<button type="button" data-ecosystem-project="${index}" aria-pressed="${index === 0}"><span class="ecosystem-icon">${project.letter}</span><span>${project.name}</span><span class="ecosystem-arrow">↗</span></button>`,
  )
  .join("");

const ecosystemDetails = projects
  .map(
    (project, index) =>
      `<div class="ecosystem-detail" data-ecosystem-detail="${index}"${index === 0 ? "" : " hidden"}><div class="ecosystem-copy"><span class="ecosystem-detail-mark">${project.letter}</span><h2>${project.name}</h2><p>${project.description}</p><a href="${project.href}">Explore ${project.name} <span>↗</span></a></div><img src="${project.shot}" width="640" height="400" alt="${project.name} product preview" loading="lazy" decoding="async" /></div>`,
  )
  .join("");

const paletteOptions = [
  '<option value="#ffe965">Original / Yellow</option>',
  ...palettes.map(
    (palette) =>
      `<optgroup label="${palette.name}">${families
        .map(
          (family) =>
            `<option value="oklch(${palette.lightness} ${palette.chroma} ${family.hue})">${family.name}</option>`,
        )
        .join("")}</optgroup>`,
  ),
].join("");

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>kata カタ — the issue tracker that's part of the agent loop</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="https://katatracker.com/">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="alternate" type="text/markdown" href="https://katatracker.com/index.md">
    <link rel="stylesheet" href="/styles/landing.css">
    <meta property="og:type" content="website">
    <meta property="og:title" content="The issue tracker that's part of the agent loop.">
    <meta property="og:description" content="Local-first issue tracking for coding agents and the humans steering them. Keep the work moving, right where the work happens.">
    <meta property="og:url" content="https://katatracker.com/">
    <meta property="og:site_name" content="kata">
    <meta property="og:image" content="https://katatracker.com/assets/og.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:alt" content="kata カタ — The issue tracker that runs inside the loop. Local-first, katatracker.com.">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="The issue tracker that's part of the agent loop.">
    <meta name="twitter:description" content="Local-first issue tracking for coding agents and the humans steering them. Keep the work moving, right where the work happens.">
    <meta name="twitter:image" content="https://katatracker.com/assets/og.png">
    <meta name="twitter:image:alt" content="kata カタ — The issue tracker that runs inside the loop. Local-first, katatracker.com.">
  </head>
  <body>
    <main data-demo data-stages='${JSON.stringify(stages).replace(/'/g, "&#39;")}'>
      <section class="hero" id="top">
        <div class="hero-field" aria-hidden="true">
          ${chorusCanvases}
          <svg class="dissolve-edge" data-dissolve-edge viewBox="0 0 1200 130" preserveAspectRatio="xMinYMax meet" aria-hidden="true" shape-rendering="crispEdges"><path d="${buildInitialDissolvePath()}"></path></svg>
        </div>
        <div class="hero-inner">
          <header class="nav">
            <button class="brand ecosystem-trigger" type="button" aria-expanded="false" aria-controls="ecosystem-menu"><span class="brand-mark">カ</span><span>kata</span><span class="sr-only">Toggle Kenn projects</span></button>
            <nav aria-label="Primary navigation"><a href="/guide/">Guide</a><a href="/docs/">Docs</a><a class="repo" href="https://github.com/kenn-io/kata" aria-label="kata on GitHub: kenn-io/kata">
              <svg viewBox="0 0 16 16" width="28" height="28" aria-hidden="true" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"></path></svg>
              <span class="repo-meta"><span>kenn-io/kata</span><span class="facts" data-facts hidden>
                <span class="fact" data-fact="version" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"></path><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"></circle></svg><span class="sr-only">Latest release </span><span data-fact-text></span></span>
                <span class="fact" data-fact="stars" hidden><svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><path d="M8 .25a.75.75 0 0 1 .67.42l1.88 3.8 4.2.62a.75.75 0 0 1 .42 1.28l-3.04 2.97.72 4.18a.75.75 0 0 1-1.09.8L8 12.35l-3.76 1.97a.75.75 0 0 1-1.09-.79l.72-4.19L.83 6.37a.75.75 0 0 1 .42-1.28l4.2-.61L7.33.67A.75.75 0 0 1 8 .25Z"></path></svg><span class="sr-only">Stars </span><span data-fact-text></span></span>
                <span class="fact" data-fact="forks" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="18" r="3"></circle><circle cx="6" cy="6" r="3"></circle><circle cx="18" cy="6" r="3"></circle><path d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9m6 3v3"></path></svg><span class="sr-only">Forks </span><span data-fact-text></span></span>
              </span></span></a></nav>
            <div class="ecosystem-menu" id="ecosystem-menu" hidden>
              <div class="ecosystem-top"><span>THE KENN ECOSYSTEM</span><a href="https://kenn.io/">KENN.IO <span class="ecosystem-arrow" aria-hidden="true">↗</span></a></div>
              <div class="ecosystem-explorer">
                <div class="ecosystem-projects" role="group" aria-label="Choose a project">${ecosystemProjectButtons}</div>
                <div class="ecosystem-details" aria-live="polite">${ecosystemDetails}</div>
              </div>
            </div>
          </header>
          <div class="hero-content">
            <div class="hero-copy">
              <p class="eyebrow">LOCAL FIRST / BUILT FOR THE LOOP</p>
              <h1>The issue tracker that's part of the <span>agent loop</span>.</h1>
              <p class="lede">Local-first issue tracking for coding agents and the humans steering them. Keep the work moving, right where the work happens.</p>
            </div>
            <div class="terminal-shadow"><div class="terminal" id="loop">
              <div class="terminal-top"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span>THE OPERATING LOOP / LIVE PREVIEW</span><span>LOCAL DAEMON ●</span></div>
              <div class="stage-rail" role="group" aria-label="Choose a stage of the operating loop">${stageButtons}</div>
              <div class="terminal-body"><div class="terminal-command"><span>$</span> <code data-command>${stages[0]!.command}</code><pre data-result>${stages[0]!.result}</pre></div><div class="terminal-foot"><span data-note>${stages[0]!.note}</span><button type="button" data-replay>↻ Replay</button></div></div>
            </div></div>
            <div class="actions"><a class="button button-dark" href="/guide/"><span class="button-face">Walk the kata <span aria-hidden="true">↗</span></span></a><a class="button button-outline" href="/docs/"><span class="button-face"><span>Read the docs</span><span aria-hidden="true">↗</span></span></a></div>
          </div>
          <section class="install" id="install"><div><h2>Ready when <span>you are.</span></h2><p>One Go binary. No runtime dependencies. Bring your work into the loop.</p></div><div class="install-shadow"><div class="install-panel"><div class="os-rail" role="group" aria-label="Choose an operating system">${osButtons}</div><div class="install-command"><code><span data-install-prompt>$</span> <span data-install-code>brew install kata</span></code><button type="button" data-copy>Copy</button></div><a href="/docs/get-started/install/">All install options ↗</a></div></div></section>
        </div>
      </section>
      <section class="details" id="advantage"><div class="detail-heading"><p class="eyebrow">THE LOCAL ADVANTAGE / 01</p><h2>More happens <span>locally.</span></h2><p>In the time it takes one GitHub Issues API request to return, Kata can complete approximately 61 daemon queries.</p></div><div class="metrics"><div><span>GITHUB ISSUES API</span><strong>250 <small>ms</small></strong></div><div><span>KATA DAEMON QUERY</span><strong>4.1 <small>ms</small></strong></div><div><span>MINIMAL ROUND TRIP</span><strong>0.07 <small>ms</small></strong></div></div><p class="benchmark">Measured 2026-09-01 on an Apple M5 Max MacBook Pro: p50 of 200 Unix-socket round trips and 30 CLI invocations per command against a 330-issue project on kata v0.15.1, and GitHub&apos;s REST issues list (<code>per_page=50</code>) from the same machine over a warm connection.</p></section>
      <footer><a class="footer-brand" href="#top">kata <span>カタ</span></a><p>Local-first issue tracking for the working loop.</p><div><a href="/index.md">Markdown ↗</a><a href="/llms.txt">llms.txt ↗</a><a href="https://github.com/kenn-io/kata">GitHub ↗</a><a href="/docs/">Docs ↗</a></div><small>Copyright 2026 Kenn Software LLC. Open source under MIT.</small></footer>
      <div class="puffer-field" aria-hidden="true"><canvas data-puffer-train></canvas></div>
    </main>
    <aside class="pixel-controls" aria-label="Demo controls">
      <div class="pixel-controls-heading"><span>DEMO CONTROLS</span></div>
      <label class="pixel-style-label" for="palette">Color pairing</label>
      <select id="palette" data-palette>
        ${paletteOptions}
      </select>
      <label class="pixel-match-label"><input type="checkbox" data-match-star-pixels> Match divider pixels to stars</label>
    </aside>
    <script type="module" src="/scripts/landing.js"></script>
  </body>
</html>
`;

writeFileSync(join(websiteRoot, "index.html"), html);
console.log("wrote docs/website/index.html");