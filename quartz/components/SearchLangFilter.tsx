import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"

// Hides search results whose page language differs from the current page's
// language. Pages without `lang` count as "nl".
const script = `
function normalizePath(p) {
  if (!p) return "/";
  let out = p.split("#")[0].split("?")[0];
  if (out.length > 1 && out.endsWith("/")) out = out.slice(0, -1);
  return out || "/";
}

function applyLangFilter() {
  const holder = document.getElementById("search-lang-filter");
  if (!holder) return;

  const currentLang = holder.dataset.lang || "nl";
  let langMap = {};
  try {
    langMap = JSON.parse(holder.dataset.langMap || "{}");
  } catch {}

  document.querySelectorAll(".result-card").forEach((card) => {
    const href = card.getAttribute("href");
    if (!href) return;
    const path = normalizePath(new URL(href, window.location.href).pathname);
    const cardLang = langMap[path] || "nl";
    card.style.display = cardLang === currentLang ? "" : "none";
  });
}

if (!window.__searchLangFilterInstalled) {
  window.__searchLangFilterInstalled = true;
  const observer = new MutationObserver(applyLangFilter);
  observer.observe(document.body, { childList: true, subtree: true });
}

document.addEventListener("nav", applyLangFilter);
document.addEventListener("render", applyLangFilter);
`

const SearchLangFilter: QuartzComponent = ({ fileData, allFiles }: QuartzComponentProps) => {
  const lang = (fileData.frontmatter?.lang as string | undefined) ?? "nl"

  // path -> lang for every page on the site
  const langMap: Record<string, string> = {}
  for (const f of allFiles) {
    if (!f.slug) continue
    const path = f.slug === "index" ? "/" : `/${f.slug.replace(/\/index$/, "")}`
    langMap[path] = (f.frontmatter?.lang as string | undefined) ?? "nl"
  }

  return (
    <div
      id="search-lang-filter"
      style="display: none;"
      data-lang={lang}
      data-lang-map={JSON.stringify(langMap)}
    ></div>
  )
}

SearchLangFilter.afterDOMLoaded = script

export default (() => SearchLangFilter) satisfies QuartzComponentConstructor