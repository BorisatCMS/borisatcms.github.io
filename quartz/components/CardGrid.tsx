import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"

interface CardSpec {
  title: string
  subhead?: string
  color?: string
  href?: string
  /** Image or short video clip (.mp4/.webm) that fades in on hover/press. */
  preview?: string
  /** Notification dot: shown automatically for BADGE_DAYS after the linked
   *  page last changed. `false` turns it off; a number/short text is shown
   *  inside the dot instead of a plain dot. */
  badge?: boolean | number | string
}

/** How long the "updated" dot stays after a page changes. */
const BADGE_DAYS = 19

const isVideo = (src: string) => /\.(mp4|webm|mov)(\?|$)/i.test(src)

/** showreels.mp4 -> showreels-poster.webp (first frame of the clip). */
const posterOf = (src: string) => src.replace(/\.(mp4|webm|mov)(\?.*)?$/i, "-poster.webp")

// Renders as a colorful card grid when the page's frontmatter has a `cards:` list, e.g.:
//   cards:
//     - title: Getting Started
//       subhead: A short description line
//       color: "#5b7fb5"
//       href: /notes/getting-started
//       preview: /static/previews/getting-started.webp   (optional)
//       badge: false                                     (optional)
const CardGrid: QuartzComponent = ({ fileData, allFiles }: QuartzComponentProps) => {
  const cards = (fileData.frontmatter as { cards?: CardSpec[] } | undefined)?.cards
  if (!cards || cards.length === 0) return null

  // Last-modified time of the page a card links to (git commit date, or a
  // `modified:` frontmatter date if the page has one).
  const modifiedOf = (href?: string): number | undefined => {
    if (!href) return undefined
    const slug = decodeURI(href).replace(/^\/+|\/+$/g, "").toLowerCase()
    const page = allFiles.find((f) => (f.slug ?? "").toLowerCase() === slug)
    const d = page?.dates?.modified
    return d ? new Date(d).getTime() : undefined
  }

  return (
    <div class="card-grid">
      {cards.map((card) => {
        const style = card.color ? `--card-color: ${card.color}` : undefined
        const badge = card.badge
        const modified = modifiedOf(card.href)
        const content = (
          <>
            {card.preview && (
              <div class="card-grid-preview" aria-hidden="true">
                {isVideo(card.preview) ? (
                  // preload="auto": the clip is downloaded with the page, so it
                  // plays the moment the mouse (or a finger) touches the card.
                  // The poster (the clip's first frame, saved next to it as
                  // <name>-poster.webp) shows while the clip is still loading,
                  // so the card never flashes empty.
                  <video
                    src={card.preview}
                    poster={posterOf(card.preview)}
                    muted
                    loop
                    playsinline
                    preload="auto"
                    draggable={false}
                    disablepictureinpicture
                    disableremoteplayback
                    controlslist="nodownload noremoteplayback noplaybackrate"
                  ></video>
                ) : (
                  <img src={card.preview} alt="" loading="lazy" draggable={false} />
                )}
              </div>
            )}
            {badge !== false && modified !== undefined && (
              <span
                class={`card-grid-badge${badge === undefined || badge === true ? " is-dot" : ""}`}
                data-modified={modified}
                aria-hidden="true"
              >
                {badge === undefined || badge === true ? "" : String(badge)}
              </span>
            )}
            <h2>{card.title}</h2>
            {card.subhead && <p class="card-grid-subhead">{card.subhead}</p>}
          </>
        )
        const cls = `card-grid-item${card.preview ? " has-preview" : ""}`
        return card.href ? (
          <a class={cls} href={card.href} style={style} draggable={false}>
            {content}
          </a>
        ) : (
          <div class={`${cls} card-grid-item-empty`} style={style} draggable={false}>
            {content}
          </div>
        )
      })}
    </div>
  )
}

// Touch press-and-hold: add .is-pressed while a finger is on a card, and
// drop it on release, cancel, or once the finger moves (i.e. scrolling).
// Also blocks the long-press context menu (Android) on the cards, and
// plays/pauses a card's preview video along with hover or press.
CardGrid.afterDOMLoaded = `
// Which card was opened, kept in sessionStorage too, so the way back still
// animates after the opened page was reloaded (memory is wiped by a reload,
// sessionStorage is not). Also the path of the previous page, for the same
// reason.
const CARD_RETURN_KEY = "card-return";
const CARD_LAST_PATH_KEY = "card-last-path";
function storeGet(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
function storeSet(key, value) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

// Click on a card: a copy of the card (its colour, or the preview picture /
// current video frame) grows from the card to fill the whole screen, the
// linked page loads underneath it, and then the copy fades away.
let cardExpanding = false;
async function expandCard(card, url, fromTouch) {
  if (cardExpanding) return;
  cardExpanding = true;
  const rect = card.getBoundingClientRect();
  const cs = getComputedStyle(card);

  const overlay = document.createElement("div");
  overlay.className = "card-expand-overlay";
  overlay.style.backgroundColor = cs.backgroundColor;
  overlay.style.left = rect.left + "px";
  overlay.style.top = rect.top + "px";
  overlay.style.width = rect.width + "px";
  overlay.style.height = rect.height + "px";

  // If the preview is showing, carry it along so the picture doesn't jump.
  // It blurs away while the card grows, leaving the card colour on screen.
  // On a phone a quick tap opens the page before the preview has faded in,
  // so there it's always carried along: the same look as with a mouse.
  const preview = card.querySelector(".card-grid-preview");
  let mediaSrc = null;
  if (preview && (fromTouch || parseFloat(getComputedStyle(preview).opacity) > 0.5)) {
    const media = document.createElement("div");
    media.className = "card-expand-media";
    const video = preview.querySelector("video");
    const img = preview.querySelector("img");
    if (video) mediaSrc = video.poster || null;
    else if (img) mediaSrc = img.currentSrc || img.src;
    if (video && video.readyState >= 2) {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d").drawImage(video, 0, 0);
      media.appendChild(canvas);
    } else if (mediaSrc) {
      media.style.backgroundImage = "url(" + mediaSrc + ")";
    }
    overlay.appendChild(media);
  }

  // Remembered for the way back (see shrinkCard).
  window.__cardExpanded = {
    path: url.pathname,
    scrollY: window.scrollY,
    media: overlay.querySelector(".card-expand-media"),
  };
  storeSet(CARD_RETURN_KEY, { path: url.pathname, scrollY: window.scrollY, mediaSrc });

  // On <html>, not <body>: the page swap replaces <body> and would remove it.
  window.__cardAnimating = true;
  raiseControls(true);
  const backdrop = makeBackdrop();
  document.documentElement.appendChild(overlay);
  // Only the moving copy should be seen, not the card it came from too.
  card.classList.add("is-expand-source");
  overlay.getBoundingClientRect(); // start from the card's size
  overlay.classList.add("is-open");
  backdrop.classList.add("is-open");
  pageZoom("out", card);

  const grown = new Promise((r) => {
    overlay.addEventListener("transitionend", r, { once: true });
    setTimeout(r, 700);
  });
  await grown;
  try {
    if (window.spaNavigate) await window.spaNavigate(url);
    else window.location.assign(url);
  } finally {
    pageZoom("reset"); // the new page shows at full size
    overlay.classList.add("is-leaving");
    backdrop.classList.remove("is-open");
    setTimeout(() => {
      overlay.remove();
      backdrop.remove();
      raiseControls(false);
      window.__cardAnimating = false;
      // If the page didn't change after all (e.g. another page change was
      // already running), the card would otherwise stay invisible.
      card.classList.remove("is-expand-source");
    }, 600);
    cardExpanding = false;
  }
}

// The search button, dark/light mode button (both in the left sidebar) and
// the language switcher are left completely out of the card animation:
// they don't shrink, don't blur and aren't covered.
const CARD_ANIM_KEEP = "#quartz-body > .left.sidebar, #quartz-body > .language-switcher";

// Lifts those controls above the blur layer and the moving card.
function raiseControls(on) {
  document.documentElement.classList.toggle("card-anim", on);
}

// Every part of the page except the controls above. (Scaling <body> as a
// whole would shrink them too, since they live inside it.)
function zoomTargets() {
  const keep = [...document.querySelectorAll(CARD_ANIM_KEEP)];
  const out = [];
  const walk = (el) => {
    for (const child of el.children) {
      if (child.tagName === "SCRIPT" || keep.includes(child)) continue;
      if (keep.some((k) => child.contains(k))) walk(child);
      else out.push(child);
    }
  };
  walk(document.body);
  return out;
}

// --- Anchor point of the page zooms: the middle of the card ---------------
// Each page part gets the same screen point as its transform-origin, so the
// parts zoom together as one page, towards / away from that card.

// Where an element would be without its current zoom (it may be partly
// zoomed when the mouse moves from one card to the next).
function unzoomedTopLeft(el) {
  const r = el.getBoundingClientRect();
  const t = getComputedStyle(el).transform;
  if (t === "none") return { left: r.left, top: r.top };
  const s = parseFloat(t.slice(7)); // matrix(s, 0, 0, s, 0, 0)
  const [ox, oy] = getComputedStyle(el).transformOrigin.split(" ").map(parseFloat);
  return { left: r.left - ox * (1 - s), top: r.top - oy * (1 - s) };
}

// Middle of the card on screen, as it would be without the page zoom.
function cardMiddle(card) {
  const c = card.getBoundingClientRect();
  let x = c.left + c.width / 2;
  let y = c.top + c.height / 2;
  const part = zoomTargets().find((el) => el.contains(card));
  const t = part && getComputedStyle(part).transform;
  if (t && t !== "none") {
    const s = parseFloat(t.slice(7));
    const u = unzoomedTopLeft(part);
    const [ox, oy] = getComputedStyle(part).transformOrigin.split(" ").map(parseFloat);
    x = u.left + ox + (x - u.left - ox) / s;
    y = u.top + oy + (y - u.top - oy) / s;
  }
  return { x, y };
}

function anchorPageAt(point, cls) {
  zoomTargets().forEach((el) => {
    const u = unzoomedTopLeft(el);
    el.style.transformOrigin = point.x - u.left + "px " + (point.y - u.top) + "px";
    el.classList.add(cls);
  });
}

// While a card is hovered (or held on a phone) the website around it zooms
// in slightly, towards the middle of that card; it zooms back out when you
// leave the card. The buttons stay untouched (see zoomTargets).
function hoverZoom(on, card) {
  // While a card grows to full screen or shrinks back, the anchor point stays
  // on that card, wherever the mouse goes.
  if (window.__cardAnimating) return;
  const root = document.documentElement;
  if (on) {
    anchorPageAt(cardMiddle(card), "card-hover-target");
    root.classList.add("card-hover");
  } else {
    root.classList.remove("card-hover");
  }
}

// The website behind the card shrinks back a little while the card grows
// (and grows back on the way home), around the middle of that card.
//   "out"   animate to small      "in"   jump to small, then animate to full
//   "reset" jump to full size
function pageZoom(mode, card) {
  const root = document.documentElement;
  const done = () => {
    root.classList.remove("card-zoom", "is-shrunk", "card-zoom-instant");
    document.querySelectorAll(".card-zoom-target").forEach((el) => {
      el.classList.remove("card-zoom-target");
      if (!el.classList.contains("card-hover-target")) el.style.transformOrigin = "";
    });
  };
  if (mode === "reset") return done();

  anchorPageAt(
    card ? cardMiddle(card) : { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    "card-zoom-target",
  );

  if (mode === "out") {
    root.classList.add("card-zoom");
    document.body.getBoundingClientRect();
    root.classList.add("is-shrunk");
    return;
  }
  // "in"
  root.classList.add("card-zoom-instant", "card-zoom", "is-shrunk");
  document.body.getBoundingClientRect();
  root.classList.remove("card-zoom-instant");
  document.body.getBoundingClientRect();
  root.classList.remove("is-shrunk");
  setTimeout(() => {
    if (!root.classList.contains("is-shrunk")) done();
  }, 800);
}

// Full-screen layer under the growing card that blurs the website behind it
// (.is-open = blurred). Fades the blur in/out with a CSS transition.
function makeBackdrop(open) {
  const backdrop = document.createElement("div");
  backdrop.className = "card-expand-backdrop" + (open ? " is-open" : "");
  backdrop.style.backdropFilter = "blur(12px)";
  backdrop.style.webkitBackdropFilter = "blur(12px)";
  document.documentElement.appendChild(backdrop);
  backdrop.getBoundingClientRect();
  return backdrop;
}

// Coming back to the homepage straight from a page opened by a card: the
// same animation in reverse. A full-screen layer in the site's background
// colour shrinks into that card, turning back into its colour and picture,
// then fades to reveal the real card.
function shrinkCard() {
  // Previous page and opened card: from memory when the visit stayed inside
  // the site, from sessionStorage when a page was reloaded in between.
  const prevPath = window.__cardLastPath ?? storeGet(CARD_LAST_PATH_KEY);
  window.__cardLastPath = window.location.pathname;
  storeSet(CARD_LAST_PATH_KEY, window.location.pathname);
  let info = window.__cardExpanded;
  if (!info) {
    const saved = storeGet(CARD_RETURN_KEY);
    if (saved) {
      info = { path: saved.path, scrollY: saved.scrollY, media: null };
      if (saved.mediaSrc) {
        info.media = document.createElement("div");
        info.media.className = "card-expand-media";
        info.media.style.backgroundImage = "url(" + saved.mediaSrc + ")";
      }
    }
  }
  if (!info || info.path !== prevPath) return;
  // Only a page that has this card may use it up. (Reloading the opened
  // page itself also looks like "coming from that page"; using it up there
  // left nothing to animate once you got back to the homepage.)
  const card = [...document.querySelectorAll(".card-grid-item[href]")].find(
    (c) => new URL(c.getAttribute("href"), window.location.href).pathname === info.path,
  );
  if (!card) return;
  window.__cardExpanded = null;
  storeSet(CARD_RETURN_KEY, null);

  // Put the homepage straight back where you left it. Otherwise the browser
  // restores the scroll position a moment later, and the page slides along
  // while the card is shrinking.
  if (typeof info.scrollY === "number") {
    window.scrollTo({ top: info.scrollY, behavior: "instant" });
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Size and position are animated frame by frame towards the card's
  // *current* spot, so it still lands exactly on the card when the page
  // scrolls back to where you were or the layout shifts while loading.
  // Colour, corners and the picture still use the CSS transitions.
  const overlay = document.createElement("div");
  overlay.className = "card-expand-overlay is-open is-shrinking";
  overlay.style.backgroundColor = getComputedStyle(card).backgroundColor;
  if (info.media) overlay.appendChild(info.media);
  const place = (l, t, w, h) => {
    overlay.style.left = l + "px";
    overlay.style.top = t + "px";
    overlay.style.width = w + "px";
    overlay.style.height = h + "px";
  };
  place(0, 0, window.innerWidth, window.innerHeight);
  // The page behind starts blurred and sharpens while the card shrinks.
  window.__cardAnimating = true;
  raiseControls(true);
  const backdrop = makeBackdrop(true);
  pageZoom("in", card);
  document.documentElement.appendChild(overlay);
  // Hidden until the copy lands on it, so the card isn't seen twice.
  card.classList.add("is-expand-source");
  // Safety net: the landing below runs on animation frames, which the
  // browser pauses in a background tab. Never leave the card invisible or
  // the copy on top of it.
  setTimeout(() => {
    if (!overlay.isConnected) return; // finished normally
    card.classList.remove("is-expand-source");
    overlay.remove();
    backdrop.remove();
    pageZoom("reset");
    raiseControls(false);
    window.__cardAnimating = false;
  }, 1500);
  overlay.getBoundingClientRect(); // start full screen
  overlay.classList.remove("is-open");
  backdrop.classList.remove("is-open");
  setTimeout(() => backdrop.remove(), 700);

  const DURATION = 700;
  // Bounce: shoots slightly past the card's size, then springs back onto it
  // ("ease-out-back").
  const ease = (x) => {
    const c1 = 1.4;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };
  const start = performance.now();
  let settling = false;
  const frame = (now) => {
    if (!overlay.isConnected) return;
    const p = Math.min(1, (now - start) / DURATION);
    const e = ease(p);
    const r = card.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    place(r.left * e, r.top * e, vw + (r.width - vw) * e, vh + (r.height - vh) * e);
    if (p === 1 && !settling) {
      settling = true;
      card.classList.remove("is-expand-source");
      overlay.classList.add("is-settling");
      setTimeout(() => {
        overlay.remove();
        raiseControls(false);
        window.__cardAnimating = false;
      }, 400);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
document.addEventListener("nav", shrinkCard);

function setupCardPress() {
  // A new page: no card is hovered any more (mouseleave never fires for a
  // card that was clicked away).
  document.documentElement.classList.remove("card-hover");
  // No card should ever be left hidden by an animation that got cut off.
  if (!window.__cardAnimating) {
    document.querySelectorAll(".is-expand-source").forEach((c) => c.classList.remove("is-expand-source"));
  }
  const maxAge = ${BADGE_DAYS} * 24 * 60 * 60 * 1000;
  // A change that touched every card's page (a site-wide edit) isn't news
  // for any one card, so then no card in that grid gets a dot.
  document.querySelectorAll(".card-grid").forEach((grid) => {
    const badges = [...grid.querySelectorAll(".card-grid-badge[data-modified]")];
    const isRecent = (b) => {
      const age = Date.now() - Number(b.dataset.modified);
      return age >= 0 && age < maxAge;
    };
    const recent = badges.filter(isRecent);
    const siteWide = badges.length > 1 && recent.length === badges.length;
    badges.forEach((b) => b.classList.toggle("is-visible", !siteWide && recent.includes(b)));
  });
  const cards = document.querySelectorAll(".card-grid-item");
  const cleanups = [];
  cards.forEach((card) => {
    let startX = 0;
    let startY = 0;
    const video = card.querySelector(".card-grid-preview video");
    const isLink = card.hasAttribute("href");
    const play = () => {
      if (isLink) hoverZoom(true, card);
      if (video) video.play().catch(() => {});
    };
    const pause = () => {
      if (isLink) hoverZoom(false);
      if (video) video.pause();
    };
    let lastTouch = 0;
    const press = (e) => {
      lastTouch = Date.now();
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      card.classList.add("is-pressed");
      play();
    };
    const release = () => {
      card.classList.remove("is-pressed");
      pause();
    };
    const move = (e) => {
      const t = e.touches[0];
      if (Math.abs(t.clientX - startX) > 10 || Math.abs(t.clientY - startY) > 10) release();
    };
    const noMenu = (e) => e.preventDefault();
    const open = (e) => {
      // Ctrl/Cmd/Shift-click, middle click etc.: let the browser do its thing.
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const href = card.getAttribute("href");
      if (!href) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      e.preventDefault();
      e.stopPropagation(); // keep Quartz's router from navigating before the animation
      const fromTouch = e.pointerType === "touch" || Date.now() - lastTouch < 1500;
      expandCard(card, new URL(href, window.location.href), fromTouch);
    };
    card.addEventListener("touchstart", press, { passive: true });
    card.addEventListener("touchend", release);
    card.addEventListener("touchcancel", release);
    card.addEventListener("touchmove", move, { passive: true });
    card.addEventListener("contextmenu", noMenu);
    // No copying a card: no dragging it (or its picture) out, no selecting
    // or copying its text, on every layout.
    card.addEventListener("dragstart", noMenu);
    card.addEventListener("selectstart", noMenu);
    card.addEventListener("copy", noMenu);
    card.addEventListener("cut", noMenu);
    card.addEventListener("click", open);
    card.addEventListener("mouseenter", play);
    card.addEventListener("mouseleave", pause);
    cleanups.push(() => {
      card.removeEventListener("mouseenter", play);
      card.removeEventListener("mouseleave", pause);
      card.removeEventListener("touchstart", press);
      card.removeEventListener("touchend", release);
      card.removeEventListener("touchcancel", release);
      card.removeEventListener("touchmove", move);
      card.removeEventListener("contextmenu", noMenu);
      card.removeEventListener("dragstart", noMenu);
      card.removeEventListener("selectstart", noMenu);
      card.removeEventListener("copy", noMenu);
      card.removeEventListener("cut", noMenu);
      card.removeEventListener("click", open);
    });
  });
  window.addCleanup(() => cleanups.forEach((fn) => fn()));
}

document.addEventListener("nav", setupCardPress);
`

CardGrid.css = `
/* Card shadow on hover / press (and while a clicked card grows), copied from
   an After Effects Drop Shadow: colour black, opacity 73%, direction 280°,
   distance 27, softness 431. AE's 280° (0° = up, clockwise) points almost
   straight left, slightly up: 27 px at 280° = 27 px left, 5 px up. */
:root {
  --card-hover-shadow: -27px -5px 431px rgba(0, 0, 0, 0.73);
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1.25rem;
  margin: 2rem 0;
}

@media (max-width: 800px) {
  .card-grid {
    grid-template-columns: repeat(1, 1fr);
  }
}

.card-grid-item {
  --card-color: var(--gray);
  display: flex;
  flex-direction: column;
  /* Text sits at the top, leaving the space below free for an
     illustration (e.g. an <img> added after the title/subhead here). */
  justify-content: flex-start;
  align-items: center;
  text-align: center;
  gap: 0.5rem;
  aspect-ratio: 1 / 1;
  padding: 1.25rem;
  border-radius: 0.5rem;
  background-color: var(--card-color);
  background-image: radial-gradient(circle at 1px 1px, rgba(255, 255, 255, 0.08) 1px, transparent 0);
  background-size: 3px 3px;
  color: #fff;
  text-decoration: none;
  position: relative;
  transition:
    transform 0.35s ease,
    box-shadow 0.35s ease;
  /* Long-press on a phone shows the animation, not the link menu. */
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-drag: none;
}

/* Copy protection for everything inside a card too (title, text, picture,
   clip), so nothing can be selected, dragged or long-pressed out. */
.card-grid-item *,
.card-expand-overlay,
.card-expand-overlay * {
  user-select: none;
  -webkit-user-drag: none;
  -webkit-touch-callout: none;
}

/* Mouse: hover. Only on devices that really hover, so a tap on a phone
   doesn't leave the card stuck in its hovered state. */
@media (hover: hover) {
  .card-grid-item:hover {
    transform: translateY(-10px) scale(1.2);
    box-shadow: var(--card-hover-shadow);
    /* At 120% the card overlaps its neighbours — keep it on top. */
    z-index: 2;
  }
}

/* Touch: holding a finger on the card (class set by the script below).
   Smaller grow — on mobile the cards are full width, so 120% would run
   off the screen. */
.card-grid-item.is-pressed {
  transform: translateY(-10px) scale(1.08);
  box-shadow: var(--card-hover-shadow);
  z-index: 2;
}

.card-grid-item-empty:hover,
.card-grid-item-empty.is-pressed {
  transform: none;
  box-shadow: none;
}

.card-grid-item-empty {
  opacity: 0.5;
  cursor: default;
}

.card-grid-item h2 {
  margin: 0;
  font-size: 1.7rem;
  line-height: 1.15;
}

.card-grid-subhead {
  margin: 0;
  font-size: 1rem;
  line-height: 1.3;
  opacity: 0.85;
}

/* Preview (still or clip) that fades in over the card colour on hover /
   press. */
.card-grid-preview {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  opacity: 0;
  transition: opacity 0.35s ease;
  pointer-events: none;
}

.card-grid-preview img,
.card-grid-preview video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  /* Undo the site-wide img style (margin + rounded corners), which pushed
     the picture down and left a strip of card colour at the top. */
  margin: 0;
  max-width: none;
  border-radius: 0;
  transform: scale(1.08);
  transition: transform 1.2s ease;
}

@media (hover: hover) {
  .card-grid-item.has-preview:hover .card-grid-preview {
    opacity: 1;
  }
  .card-grid-item.has-preview:hover .card-grid-preview img,
  .card-grid-item.has-preview:hover .card-grid-preview video {
    transform: scale(1);
  }
}

.card-grid-item.has-preview.is-pressed .card-grid-preview {
  opacity: 1;
}
.card-grid-item.has-preview.is-pressed .card-grid-preview img,
.card-grid-item.has-preview.is-pressed .card-grid-preview video {
  transform: scale(1);
}

.card-grid-item h2,
.card-grid-subhead {
  position: relative;
  z-index: 1;
  transition:
    filter 0.35s ease,
    opacity 0.35s ease;
}

/* While the preview fades in, the card text blurs out of the way (and
   blurs back in when the preview leaves). */
@media (hover: hover) {
  .card-grid-item.has-preview:hover h2,
  .card-grid-item.has-preview:hover .card-grid-subhead {
    filter: blur(8px);
    opacity: 0;
  }
}

.card-grid-item.has-preview.is-pressed h2,
.card-grid-item.has-preview.is-pressed .card-grid-subhead {
  filter: blur(8px);
  opacity: 0;
}

/* Red "updated" dot on the card's top-right corner. Only shown for
   BADGE_DAYS after the linked page changed (script adds .is-visible). Pops
   in shortly after every page load, with a soft pulse; fades away once the
   card is hovered or pressed. */
.card-grid-badge {
  display: none;
  position: absolute;
  top: -0.45rem;
  right: -0.45rem;
  z-index: 3;
  min-width: 1.35rem;
  height: 1.35rem;
  padding: 0 0.35rem;
  border-radius: 999px;
  background: #8b0019;
  color: #fff;
  font-family: var(--bodyFont);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.35rem;
  text-align: center;
  box-shadow: 0 0 0 2px var(--light);
  transform: scale(0);
  animation:
    card-badge-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.6s forwards,
    card-badge-pulse 2s ease-out 1.2s 3;
  transition: opacity 0.3s ease;
}

.card-grid-badge.is-visible {
  display: block;
}

/* Plain dot sits flush in the card's top-right corner: its diameter is
   twice the card's 0.5rem corner radius, so the dot's curve lines up
   exactly with the rounded corner. No outline ring, so nothing sticks out. */
.card-grid-badge.is-dot {
  min-width: 0;
  width: 1rem;
  height: 1rem;
  padding: 0;
  top: 0;
  right: 0;
  box-shadow: none;
  animation:
    card-badge-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 0.6s forwards,
    card-badge-pulse-dot 2s ease-out 1.2s 3;
}

@keyframes card-badge-pulse-dot {
  0% {
    box-shadow: 0 0 0 0 rgba(139, 0, 25, 0.6);
  }
  100% {
    box-shadow: 0 0 0 10px rgba(139, 0, 25, 0);
  }
}

.card-grid-item:hover .card-grid-badge,
.card-grid-item.is-pressed .card-grid-badge {
  opacity: 0;
}

@keyframes card-badge-pop {
  to {
    transform: scale(1);
  }
}

@keyframes card-badge-pulse {
  0% {
    box-shadow: 0 0 0 2px var(--light), 0 0 0 2px rgba(139, 0, 25, 0.6);
  }
  100% {
    box-shadow: 0 0 0 2px var(--light), 0 0 0 12px rgba(139, 0, 25, 0);
  }
}

/* Full-screen grow after clicking a card (see expandCard in the script). */
.card-expand-overlay {
  position: fixed;
  z-index: 9999;
  border-radius: 0.5rem;
  background-size: cover;
  background-position: center;
  overflow: hidden;
  pointer-events: none;
  /* Same shadow as the hovered card, kept while it grows. */
  box-shadow: var(--card-hover-shadow);
  transition:
    left 0.55s cubic-bezier(0.65, 0, 0.35, 1),
    top 0.55s cubic-bezier(0.65, 0, 0.35, 1),
    width 0.55s cubic-bezier(0.65, 0, 0.35, 1),
    height 0.55s cubic-bezier(0.65, 0, 0.35, 1),
    border-radius 0.55s ease,
    background-color 0.55s ease,
    opacity 0.45s ease,
    filter 0.45s ease;
}
/* The preview picture / video frame inside it: blurs out and fades while the
   card grows, so only the card colour fills the screen. */
.card-expand-media {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  transition:
    filter 0.55s ease,
    opacity 0.55s ease;
}
.card-expand-media canvas {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.card-expand-overlay.is-open .card-expand-media {
  filter: blur(24px);
  opacity: 0;
}
.card-expand-overlay.is-open {
  left: 0 !important;
  top: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  border-radius: 0;
  /* While growing it turns into the site's background colour, so the new
     page shows up underneath without a coloured flash. */
  background-color: var(--light) !important;
}
/* Leaves by blurring out while it fades, like the card text on hover. */
.card-expand-overlay.is-leaving {
  opacity: 0;
  filter: blur(20px);
}
/* The real card while its copy is flying (so it's seen only once). The
   space it takes stays, so nothing else in the grid moves. */
.card-grid-item.is-expand-source {
  visibility: hidden;
}

/* The website shrinking back behind the growing card (see pageZoom). */
/* Slight zoom-in of the website while a card is hovered / held (see
   hoverZoom). Comes before the click rules below so those win. */
.card-hover-target {
  /* transform-origin too: moving from one card to the next, the anchor point
     glides over to the new card instead of jumping there. */
  transition:
    transform 0.5s ease,
    transform-origin 0.5s ease;
}
html.card-hover .card-hover-target {
  transform: scale(1.02);
}

html.card-zoom .card-zoom-target {
  /* Bounce: overshoots a little, then settles. */
  transition: transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
}
html.card-zoom.is-shrunk .card-zoom-target {
  transform: scale(0.92);
}
html.card-zoom-instant .card-zoom-target {
  transition: none !important;
}

/* Search, dark/light mode and language buttons stay on top of the blur and
   the moving card, untouched (see CARD_ANIM_KEEP in the script). */
html.card-anim #quartz-body > .left.sidebar,
html.card-anim #quartz-body > .language-switcher {
  z-index: 10000 !important;
}

/* Blurs the website behind the growing / shrinking card. */
/* The blur itself (backdrop-filter) is set by the script: the CSS minifier
   here keeps only the Safari-prefixed form, which Chrome/Firefox ignore.
   Fading the layer's opacity fades the blur in and out. */
.card-expand-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
  pointer-events: none;
  opacity: 0;
  /* Quicker than the card itself, so the page is already soft when the
     card is still growing. */
  transition: opacity 0.25s ease-out;
}
.card-expand-backdrop.is-open {
  opacity: 1;
}

/* Way back: position/size come from the script each frame, so only colour,
   corners and opacity are transitioned here. */
.card-expand-overlay.is-shrinking {
  transition:
    border-radius 0.55s ease,
    background-color 0.55s ease,
    opacity 0.35s ease;
}
/* End of the way back: the copy sits exactly on the real card and simply
   fades, like a hover ending. */
.card-expand-overlay.is-settling {
  opacity: 0;
  transition: opacity 0.35s ease;
}

@media (prefers-reduced-motion: reduce) {
  .card-grid-badge {
    animation: none;
    transform: none;
  }
}
`

export default (() => CardGrid) satisfies QuartzComponentConstructor
