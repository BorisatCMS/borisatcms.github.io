import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"

// Search shows each page only once, not once per language.
//
// Search only lists pages that actually contain the search term, so a Dutch
// word finds the Dutch page and an English word the English one on its own.
// The duplicates come from words found in BOTH language versions of a page
// (pages share a `translationKey`): then only the version in the language
// currently being browsed is kept. Pages without `lang` count as "nl".
//
// Works on the search plugin's rendered result list (the plugin itself lives
// in .quartz/plugins and is replaced on plugin updates, so it isn't edited).
// Pages listed in EXCLUDED_KEYS (by translationKey, both languages) never
// show up in search at all — currently the "Boris at CMS" homepages.
//
// Duplicate cards are removed — not just hidden — so keyboard navigation and
// the preview pane skip them too.
const script = `
const EXCLUDED_KEYS = ["home"];

function normalizePath(p) {
  if (!p) return "/";
  let out = p.split("#")[0].split("?")[0];
  if (out.length > 1 && out.endsWith("/")) out = out.slice(0, -1);
  out = out.replace(/\\/index$/, "");
  return out || "/";
}

function dedupeSearchResults() {
  const holder = document.getElementById("search-lang-filter");
  if (!holder) return;

  const currentLang = holder.dataset.lang || "nl";
  let pageMap = {};
  try {
    pageMap = JSON.parse(holder.dataset.pageMap || "{}");
  } catch {}

  const cards = document.querySelectorAll(".result-card:not(.no-match)");
  if (cards.length === 0) return;
  const list = cards[0].parentElement;

  // translationKey -> result cards with that key, in result order
  const groups = {};
  cards.forEach((card) => {
    const href = card.getAttribute("href");
    if (!href) return;
    const info = pageMap[normalizePath(new URL(href, window.location.href).pathname)];
    if (!info || !info.key) return;
    if (EXCLUDED_KEYS.includes(info.key)) {
      card.remove();
      return;
    }
    (groups[info.key] = groups[info.key] || []).push({ card, lang: info.lang });
  });

  Object.values(groups).forEach((entries) => {
    if (entries.length < 2) return;
    const keep = entries.find((e) => e.lang === currentLang) || entries[0];
    entries.forEach((e) => {
      if (e !== keep) e.card.remove();
    });
  });

  // Everything that matched was removed (e.g. a word only on the homepage):
  // show the search plugin's usual "No results" card instead of an empty list.
  if (list && !list.querySelector(".result-card")) {
    const noMatch = document.createElement("a");
    noMatch.className = "result-card no-match";
    const title = document.createElement("h3");
    title.textContent = "No results.";
    const hint = document.createElement("p");
    hint.textContent = "Try another search term?";
    noMatch.append(title, hint);
    list.appendChild(noMatch);
  }
}

if (!window.__searchLangFilterInstalled) {
  window.__searchLangFilterInstalled = true;
  const observer = new MutationObserver(dedupeSearchResults);
  observer.observe(document.body, { childList: true, subtree: true });
}
`

const SearchLangFilter: QuartzComponent = ({ fileData, allFiles }: QuartzComponentProps) => {
  const lang = (fileData.frontmatter?.lang as string | undefined) ?? "nl"

  // path -> { lang, translationKey } for every page on the site
  const pageMap: Record<string, { lang: string; key?: string }> = {}
  for (const f of allFiles) {
    if (!f.slug) continue
    const path = f.slug === "index" ? "/" : `/${f.slug.replace(/\/index$/, "")}`
    pageMap[path] = {
      lang: (f.frontmatter?.lang as string | undefined) ?? "nl",
      key: f.frontmatter?.translationKey as string | undefined,
    }
  }

  return (
    <div
      id="search-lang-filter"
      style="display: none;"
      data-lang={lang}
      data-page-map={JSON.stringify(pageMap)}
    ></div>
  )
}

SearchLangFilter.afterDOMLoaded = script

export default (() => SearchLangFilter) satisfies QuartzComponentConstructor
