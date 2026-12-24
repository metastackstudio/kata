const repoApi = "https://api.github.com/repos/kenn-io/kata";
const cacheMaxAgeMs = 60 * 60 * 1000;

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

export async function installRepoFacts() {
  if (!document.querySelector("[data-facts]")) return;
  const [repo, release] = await Promise.all([
    cachedJson("kata:repo", repoApi),
    cachedJson("kata:release", `${repoApi}/releases/latest`),
  ]);
  if (repo && typeof repo === "object") {
    if (typeof repo.stargazers_count === "number") setFact("stars", formatCount(repo.stargazers_count));
    if (typeof repo.forks_count === "number") setFact("forks", formatCount(repo.forks_count));
  }
  if (release && typeof release.tag_name === "string") setFact("version", release.tag_name);
}

