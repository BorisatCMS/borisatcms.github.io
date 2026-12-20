import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"

interface CardSpec {
  title: string
  subhead?: string
  color?: string
  href?: string
  /** Image or short video clip (.mp4/.webm) that fades in on hover/press. */
  preview?: string
  /** Which part of the (square) preview shows in the card's wide bottom
   *  strip, as a vertical position: "0%" = top of the picture, "50%" =
   *  middle, "100%" = bottom. Set it so the face / key content is in view. */
  previewFocus?: string
  /** "contain": shrink the picture so all of it fits in the strip, instead
   *  of cropping it. The space around it is filled with previewBackground
   *  (e.g. the picture's own background colour). */
  previewFit?: "cover" | "contain"
  previewBackground?: string
  /** Optional different picture for the dark theme (the one above is then
   *  used in the light theme only), with its own focus/fit/background. */
  previewDark?: string
  previewDarkFocus?: string
  previewDarkFit?: "cover" | "contain"
  previewDarkBackground?: string
  /** Notification dot: shown automatically for BADGE_DAYS after the linked
   *  page last changed. `false` turns it off; a number/short text is shown
   *  inside the dot instead of a plain dot. */
  badge?: boolean | number | string
}

/** Show the preview picture/clip on top of the card on hover/press (the old
 *  animation). Off: each card shows its picture still, fading out towards
 *  the bottom, with no animation. Set to true to bring the hover back. */
const HOVER_PREVIEW = false

/** How long the "updated" dot stays after a page changes. */
const BADGE_DAYS = 19

const isVideo = (src: string) => /\.(mp4|webm|mov)(\?|$)/i.test(src)

/** Inline style for a card's still picture (focus point, fit, background). */
const stillStyle = (focus?: string, fit?: string, background?: string) =>
  [
    focus && `object-position: 50% ${focus}`,
    fit && `object-fit: ${fit}`,
    background && `background-color: ${background}`,
  ]
    .filter(Boolean)
    .join("; ") || undefined

/** The picture in the bottom half of a card: an image, or for a clip a
 *  <video> that shows its first frame (poster) and plays while the card is
 *  hovered or held (see the script below). */
const stillMedia = (src: string, cls: string, style?: string) =>
  isVideo(src) ? (
    <video
      class={cls}
      src={src}
      poster={posterOf(src)}
      style={style}
      muted
      loop
      playsinline
      preload="auto"
      draggable={false}
      aria-hidden="true"
      disablepictureinpicture
      disableremoteplayback
      controlslist="nodownload noremoteplayback noplaybackrate"
    ></video>
  ) : (
    <img class={cls} src={src} alt="" draggable={false} aria-hidden="true" style={style} />
  )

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
    // Pictures stay hidden until all of them have downloaded (see the script).
    <div class={`card-grid${!HOVER_PREVIEW && cards.some((c) => c.preview) ? " stills-waiting" : ""}`}>
      {cards.map((card, index) => {
        const style =
          [card.color && `--card-color: ${card.color}`, `--card-i: ${index}`]
            .filter(Boolean)
            .join("; ") || undefined
        const badge = card.badge
        const modified = modifiedOf(card.href)
        const content = (
          <>
            {!HOVER_PREVIEW && card.preview && (
              // Liquid bridge: two plain shapes in the card colour (one
              // under the text box, one under the picture), run through the
              // "goo" filter below, so they melt together across the gap.
              <span class="card-grid-goo" aria-hidden="true">
                <span class="card-grid-goo-top"></span>
                <span class="card-grid-goo-bottom"></span>
              </span>
            )}
            {!HOVER_PREVIEW && card.preview && (
              // Loading animation in the picture box while the pictures
              // download (see .stills-waiting).
              <span class="card-grid-loading" aria-hidden="true"></span>
            )}
            {!HOVER_PREVIEW &&
              card.preview &&
              stillMedia(
                card.preview,
                `card-grid-still${card.previewDark ? " theme-light-only" : ""}`,
                stillStyle(card.previewFocus, card.previewFit, card.previewBackground),
              )}
            {!HOVER_PREVIEW &&
              card.previewDark &&
              stillMedia(
                card.previewDark,
                "card-grid-still theme-dark-only",
                stillStyle(card.previewDarkFocus, card.previewDarkFit, card.previewDarkBackground),
              )}
            {HOVER_PREVIEW && card.preview && (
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
        const cls = `card-grid-item${card.preview ? (HOVER_PREVIEW ? " has-preview" : " has-still") : ""}`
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
      {/* Gooey filter (last, so the cards' nth-child stays as it was): blur, then a hard alpha threshold, so shapes that are
          close together flow into each other like liquid. */}
      <svg class="card-grid-goo-defs" width="0" height="0" aria-hidden="true">
        <filter id="card-goo" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10"
          />
        </filter>
      </svg>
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
  overlay.style.backgroundColor = cardColor(card);
  overlay.style.left = rect.left + "px";
  overlay.style.top = rect.top + "px";
  overlay.style.width = rect.width + "px";
  overlay.style.height = rect.height + "px";

  // If the preview is showing, carry it along so the picture doesn't jump.
  // It blurs away while the card grows, leaving the card colour on screen.
  // On a phone a quick tap opens the page before the preview has faded in,
  // so there it's always carried along: the same look as with a mouse.
  // Plain cards with a still picture: carry the visible one (it fills the
  // card while hovered or held, so the copy starts as that picture).
  const still = [...card.querySelectorAll(".card-grid-still")].find(
    (el) => getComputedStyle(el).display !== "none",
  );
  const preview =
    card.querySelector(".card-grid-preview") || (still ? { still, isStill: true } : null);
  let mediaSrc = null;
  if (preview && preview.isStill) {
    const media = document.createElement("div");
    media.className = "card-expand-media";
    const el = preview.still;
    const bg = getComputedStyle(el).backgroundColor;
    if (bg && bg !== "rgba(0, 0, 0, 0)") media.style.backgroundColor = bg;
    if (el.tagName === "VIDEO") {
      mediaSrc = el.poster || null;
      if (el.readyState >= 2) {
        const canvas = document.createElement("canvas");
        canvas.width = el.videoWidth;
        canvas.height = el.videoHeight;
        canvas.getContext("2d").drawImage(el, 0, 0);
        media.appendChild(canvas);
      } else if (mediaSrc) media.style.backgroundImage = "url(" + mediaSrc + ")";
    } else {
      mediaSrc = el.currentSrc || el.src;
      media.style.backgroundImage = "url(" + mediaSrc + ")";
      if (getComputedStyle(el).objectFit === "contain") media.style.backgroundSize = "contain";
      media.style.backgroundRepeat = "no-repeat";
    }
    overlay.appendChild(media);
  } else if (preview && (fromTouch || parseFloat(getComputedStyle(preview).opacity) > 0.5)) {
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
  // The way back shows the card's picture, never the frame a clip happened
  // to be on: for a clip, a fresh copy with its poster (first frame).
  let backMedia = overlay.querySelector(".card-expand-media");
  if (backMedia && backMedia.querySelector("canvas") && mediaSrc) {
    const bg = backMedia.style.backgroundColor;
    backMedia = document.createElement("div");
    backMedia.className = "card-expand-media";
    backMedia.style.backgroundImage = "url(" + mediaSrc + ")";
    if (bg) backMedia.style.backgroundColor = bg;
  }
  window.__cardExpanded = {
    path: url.pathname,
    scrollY: window.scrollY,
    media: backMedia,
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

  const grown = new Promise((r) => {
    overlay.addEventListener("transitionend", r, { once: true });
    setTimeout(r, 700);
  });
  await grown;
  try {
    if (window.spaNavigate) await window.spaNavigate(url);
    else window.location.assign(url);
  } finally {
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

// The card's colour (a card with a picture is see-through itself; its
// colour is on the text panel).
function cardColor(card) {
  const cs = getComputedStyle(card);
  const bg = cs.backgroundColor;
  if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return bg;
  return cs.getPropertyValue("--card-color").trim() || bg;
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
  // The card lands showing its picture full size (as when hovered); a
  // moment after landing the picture slides back down to the bottom half.
  if (card.classList.contains("has-still")) card.classList.add("is-returning");
  window.__cardExpanded = null;
  storeSet(CARD_RETURN_KEY, null);

  // Put the homepage straight back where you left it. Otherwise the browser
  // restores the scroll position a moment later, and the page slides along
  // while the card is shrinking.
  if (typeof info.scrollY === "number") {
    window.scrollTo({ top: info.scrollY, behavior: "instant" });
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    card.classList.remove("is-returning");
    return;
  }

  // Size and position are animated frame by frame towards the card's
  // *current* spot, so it still lands exactly on the card when the page
  // scrolls back to where you were or the layout shifts while loading.
  // Colour, corners and the picture still use the CSS transitions.
  const overlay = document.createElement("div");
  overlay.className = "card-expand-overlay is-open is-shrinking";
  overlay.style.backgroundColor = cardColor(card);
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
  document.documentElement.appendChild(overlay);
  // Hidden until the copy lands on it, so the card isn't seen twice.
  card.classList.add("is-expand-source");
  // Safety net: the landing below runs on animation frames, which the
  // browser pauses in a background tab. Never leave the card invisible or
  // the copy on top of it.
  setTimeout(() => {
    if (!overlay.isConnected) return; // finished normally
    card.classList.remove("is-expand-source", "is-returning");
    overlay.remove();
    backdrop.remove();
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
      setTimeout(() => card.classList.remove("is-returning"), 100);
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
    const video = card.querySelector(".card-grid-preview video, video.card-grid-still");
    const isLink = card.hasAttribute("href");
    const play = () => {
      if (video) video.play().catch(() => {});
    };
    const pause = () => {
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

// Card pictures appear only once every picture of the grid has downloaded,
// all together with a soft rise-and-fade. Already in the browser's cache
// (e.g. coming back to the homepage) they're simply there, no animation.
function revealCardStills() {
  document.querySelectorAll(".card-grid.stills-waiting").forEach((grid) => {
    const urls = [...grid.querySelectorAll(".card-grid-still")]
      .filter((el) => getComputedStyle(el).display !== "none")
      .map((el) => (el.tagName === "VIDEO" ? el.poster : el.currentSrc || el.src))
      .filter(Boolean);
    let cached = true;
    const loads = urls.map((url) => {
      const img = new Image();
      img.src = url;
      if (img.complete) return Promise.resolve();
      cached = false;
      return new Promise((done) => {
        img.onload = img.onerror = () => done();
      });
    });
    const show = (animate) => {
      if (!grid.classList.contains("stills-waiting")) return;
      if (animate) grid.classList.add("stills-in");
      grid.classList.remove("stills-waiting");
      if (animate) setTimeout(() => grid.classList.remove("stills-in"), 1600);
    };
    if (cached) return show(false);
    Promise.all(loads).then(() => show(true));
    setTimeout(() => show(true), 8000); // never wait forever on a slow file
  });
}
document.addEventListener("nav", revealCardStills);

// Titles stay on one line: a title too long for its card (e.g. "Working
// Method") gets a smaller font, just small enough to fit.
function fitCardTitles() {
  fitCardTitlesOnly();
  // The coloured panel ends one card padding below the subtext; the
  // picture fills the rest of the card. Layout sizes, not scaled ones.
  document.querySelectorAll(".card-grid-item.has-still").forEach((card) => {
    const sub = card.querySelector(".card-grid-subhead") || card.querySelector("h2");
    if (!sub) return;
    const pad = parseFloat(getComputedStyle(card).paddingTop);
    // Applied without transition: the cards must open already in place,
    // not slide from half height to their size when the site loads.
    card.classList.add("card-panel-instant");
    card.style.setProperty("--panel-h", sub.offsetTop + sub.offsetHeight + pad + "px");
    card.getBoundingClientRect();
    requestAnimationFrame(() => card.classList.remove("card-panel-instant"));
  });
}
function fitCardTitlesOnly() {
  document.querySelectorAll(".card-grid-item h2").forEach((h) => {
    h.style.fontSize = "";
    // Layout sizes (not changed by a hovered card's scale).
    if (h.scrollWidth > h.clientWidth) {
      const size = parseFloat(getComputedStyle(h).fontSize);
      h.style.fontSize = Math.floor(size * (h.clientWidth / h.scrollWidth) * 10) / 10 + "px";
    }
  });
}
document.addEventListener("nav", () => {
  fitCardTitles();
  if (document.fonts) document.fonts.ready.then(fitCardTitles);
});
window.addEventListener("resize", fitCardTitles);
`

CardGrid.css = `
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
  box-shadow: none;
  /* Noise texture rebuilt from the After Effects Turbulent Noise settings:
       Fractal Type Basic + Noise Type Soft Linear -> smooth value noise layers
       Scale 100 (AE default) -> base feature size ~100px (frequency 0.01)
       Complexity 12 + Sub Settings at AE defaults (Sub Influence 70%,
         Sub Scaling 56%) -> layers each 1.78x finer and 70% as strong,
         stacked here by hand (9 layers; finer ones are below a pixel)
       Contrast 348    -> values stretched x3.48 around mid-grey
       Brightness 36   -> +0.36, so the result leans light; past 0/1 clips.
     It's greyscale, mixed into the card colour with soft-light at 18%
     strength (the feFuncA intercept), so every card keeps its own colour. */
  --card-noise: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='512' height='512'%3E%3Cfilter id='n' x='0' y='0' width='100%25' height='100%25' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.0100' numOctaves='1' seed='1' stitchTiles='stitch' result='t0'/%3E%3CfeColorMatrix in='t0' type='matrix' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='o0'/%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.0179' numOctaves='1' seed='2' stitchTiles='stitch' result='t1'/%3E%3CfeColorMatrix in='t1' type='matrix' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='o1'/%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.0319' numOctaves='1' seed='3' stitchTiles='stitch' result='t2'/%3E%3CfeColorMatrix in='t2' type='matrix' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='o2'/%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.0569' numOctaves='1' seed='4' stitchTiles='stitch' result='t3'/%3E%3CfeColorMatrix in='t3' type='matrix' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='o3'/%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.1017' numOctaves='1' seed='5' stitchTiles='stitch' result='t4'/%3E%3CfeColorMatrix in='t4' type='matrix' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='o4'/%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.1816' numOctaves='1' seed='6' stitchTiles='stitch' result='t5'/%3E%3CfeColorMatrix in='t5' type='matrix' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='o5'/%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.3242' numOctaves='1' seed='7' stitchTiles='stitch' result='t6'/%3E%3CfeColorMatrix in='t6' type='matrix' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='o6'/%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.5790' numOctaves='1' seed='8' stitchTiles='stitch' result='t7'/%3E%3CfeColorMatrix in='t7' type='matrix' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='o7'/%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.0339' numOctaves='1' seed='9' stitchTiles='stitch' result='t8'/%3E%3CfeColorMatrix in='t8' type='matrix' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='o8'/%3E%3CfeMerge result='a0'%3E%3CfeMergeNode in='o0'/%3E%3C/feMerge%3E%3CfeComposite in='a0' in2='o1' operator='arithmetic' k2='0.5882' k3='0.4118' result='a1'/%3E%3CfeComposite in='a1' in2='o2' operator='arithmetic' k2='0.7763' k3='0.2237' result='a2'/%3E%3CfeComposite in='a2' in2='o3' operator='arithmetic' k2='0.8646' k3='0.1354' result='a3'/%3E%3CfeComposite in='a3' in2='o4' operator='arithmetic' k2='0.9134' k3='0.0866' result='a4'/%3E%3CfeComposite in='a4' in2='o5' operator='arithmetic' k2='0.9429' k3='0.0571' result='a5'/%3E%3CfeComposite in='a5' in2='o6' operator='arithmetic' k2='0.9615' k3='0.0385' result='a6'/%3E%3CfeComposite in='a6' in2='o7' operator='arithmetic' k2='0.9738' k3='0.0262' result='a7'/%3E%3CfeComposite in='a7' in2='o8' operator='arithmetic' k2='0.9820' k3='0.0180' result='a8'/%3E%3CfeComponentTransfer%3E%3CfeFuncR type='linear' slope='7.956' intercept='-3.118'/%3E%3CfeFuncG type='linear' slope='7.956' intercept='-3.118'/%3E%3CfeFuncB type='linear' slope='7.956' intercept='-3.118'/%3E%3CfeFuncA type='linear' slope='0' intercept='0.18'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-image: var(--card-noise);
  background-size: 512px 512px;
  background-blend-mode: soft-light;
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

/* Every card shows a different part of the 512px noise tile, so no two
   cards share the same pattern of clouds and grain. */
.card-grid-item:nth-child(8n + 1) {
  background-position: 0px 0px;
}
.card-grid-item:nth-child(8n + 2) {
  background-position: -187px -301px;
}
.card-grid-item:nth-child(8n + 3) {
  background-position: -341px -73px;
}
.card-grid-item:nth-child(8n + 4) {
  background-position: -97px -419px;
}
.card-grid-item:nth-child(8n + 5) {
  background-position: -263px -157px;
}
.card-grid-item:nth-child(8n + 6) {
  background-position: -433px -347px;
}
.card-grid-item:nth-child(8n + 7) {
  background-position: -53px -229px;
}
.card-grid-item:nth-child(8n + 8) {
  background-position: -379px -461px;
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
    /* 116%: just enough that the grown card barely touches its neighbours. */
    transform: translateY(-10px) scale(1.16);
    /* Keep the grown card on top of its neighbours. */
    z-index: 2;
  }
}

/* Touch: holding a finger on the card (class set by the script below).
   Smaller grow — on mobile the cards are full width, so 120% would run
   off the screen. */
.card-grid-item.is-pressed {
  transform: translateY(-10px) scale(1.08);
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
  /* Always one line; the script shrinks a title that doesn't fit. */
  white-space: nowrap;
}

.card-grid-item.card-panel-instant::before,
.card-grid-item.card-panel-instant .card-grid-still {
  transition: none !important;
}

/* A long one-line title must not widen its grid column. */
.card-grid-item {
  min-width: 0;
}

/* Still picture in the bottom half of the card. It reaches 0.5rem up under
   the coloured top panel (below), so that panel's rounded bottom corners
   show the picture around them. Bottom corners follow the card's own. */
.card-grid-still {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 0;
  width: 100%;
  height: calc(100% - var(--panel-h, 50%) - var(--box-gap, 0px));
  max-width: none;
  margin: 0;
  /* The previews are square and this strip is about twice as wide as it is
     tall, so it shows half of each picture: which half is set per card with
     previewFocus in the page's frontmatter (default: the middle). */
  object-fit: cover;
  object-position: 50% 50%;
  /* Rounded on all four corners, at rest and while it rises. */
  border-radius: 0.5rem;
  pointer-events: none;
}

/* Coloured top panel (card colour + noise, copied from the card) with all
   four corners rounded, laid over the top edge of the picture. */
/* A card with a separate dark-theme picture shows only the one that
   matches the current theme. */
:root[saved-theme="dark"] .card-grid-still.theme-light-only,
:root:not([saved-theme="dark"]) .card-grid-still.theme-dark-only {
  display: none;
}

.card-grid-item.has-still {
  background-color: transparent;
  background-image: none;
  /* Space between the text box and the picture box. */
  --box-gap: 0.5rem;
}

/* Waiting for every picture to download: pictures hidden; the picture
   boxes show a soft light sweeping across them instead, which stops once
   all pictures have arrived. */
.card-grid.stills-waiting .card-grid-still {
  opacity: 0;
}
.card-grid-loading {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: calc(100% - var(--panel-h, 50%) - var(--box-gap, 0px));
  z-index: 0;
  border-radius: 0.5rem;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.4s ease;
  background-color: color-mix(in srgb, var(--card-color), black 25%);
  background-image: linear-gradient(
    100deg,
    transparent 30%,
    color-mix(in srgb, var(--card-color), white 35%) 50%,
    transparent 70%
  );
  background-size: 250% 100%;
  background-repeat: no-repeat;
  animation: card-loading-sweep 1.4s ease-in-out infinite;
}
.card-grid.stills-waiting .card-grid-loading {
  opacity: 1;
}
@keyframes card-loading-sweep {
  from {
    background-position: 150% 0;
  }
  to {
    background-position: -50% 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .card-grid-loading {
    animation: none;
  }
}
/* All downloaded: they rise into place and fade in, one card after the
   other. */
.card-grid.stills-in .card-grid-still,
.card-grid.stills-in .card-grid-goo-bottom {
  animation: card-still-in 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) both;
  animation-delay: calc(var(--card-i, 0) * 70ms);
}
@keyframes card-still-in {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .card-grid.stills-in .card-grid-still,
  .card-grid.stills-in .card-grid-goo-bottom {
    animation: none;
  }
}

.card-grid-goo-defs {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
}
.card-grid-goo {
  position: absolute;
  inset: 0;
  z-index: 0;
  filter: url(#card-goo);
  pointer-events: none;
}
.card-grid-goo > span {
  position: absolute;
  left: 0;
  right: 0;
  background-color: var(--card-color);
  border-radius: 0.5rem;
}
.card-grid-goo-top {
  top: 0;
  height: var(--panel-h, 50%);
  transition: height 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
.card-grid-goo-bottom {
  bottom: 0;
  height: calc(100% - var(--panel-h, 50%) - var(--box-gap, 0px));
  transition: height 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
.card-grid-item.card-panel-instant .card-grid-goo > span {
  transition: none !important;
}
@media (hover: hover) {
  .card-grid-item.has-still:hover .card-grid-goo-top {
    height: 0;
  }
  .card-grid-item.has-still:hover .card-grid-goo-bottom {
    height: 100%;
  }
}
.card-grid-item.has-still.is-pressed .card-grid-goo-top,
.card-grid-item.has-still.is-returning .card-grid-goo-top {
  height: 0;
}
.card-grid-item.has-still.is-pressed .card-grid-goo-bottom,
.card-grid-item.has-still.is-returning .card-grid-goo-bottom {
  height: 100%;
}

.card-grid-item.has-still::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  /* Ends one card padding (1.25rem) below the subtext — the same space as
     above the title and at the sides (set by the script). */
  height: var(--panel-h, 50%);
  z-index: 1;
  /* The card's colour and noise live on this panel; the card itself is
     see-through, so text and picture read as two separate boxes. */
  background-color: var(--card-color);
  background-image: var(--card-noise);
  background-size: inherit;
  background-position: inherit;
  background-blend-mode: inherit;
  border-radius: 0.5rem;
  pointer-events: none;
}

/* Hover (mouse) / press (finger): the picture rises from the bottom half
   until it fills the card. It stays under the coloured panel, which
   shrinks upwards with it, so the panel's rounded bottom corners keep
   sitting on the picture's top edge the whole way. The title and subtitle
   fade out as the panel shrinks. */
.card-grid-item.has-still .card-grid-still {
  transition: height 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
.card-grid-item.has-still::before {
  transition: height 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
.card-grid-item.has-still h2,
.card-grid-item.has-still .card-grid-subhead {
  transition:
    opacity 0.3s ease,
    transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .card-grid-item.has-still:hover .card-grid-still {
    height: 100%;
  }
  .card-grid-item.has-still:hover::before {
    height: 0;
  }
  .card-grid-item.has-still:hover h2,
  .card-grid-item.has-still:hover .card-grid-subhead {
    opacity: 0;
    transform: translateY(-1.5rem);
  }
}
.card-grid-item.has-still.is-pressed .card-grid-still,
.card-grid-item.has-still.is-returning .card-grid-still {
  height: 100%;
}
.card-grid-item.has-still.is-pressed::before,
.card-grid-item.has-still.is-returning::before {
  height: 0;
}
.card-grid-item.has-still.is-pressed h2,
.card-grid-item.has-still.is-pressed .card-grid-subhead,
.card-grid-item.has-still.is-returning h2,
.card-grid-item.has-still.is-returning .card-grid-subhead {
  opacity: 0;
  transform: translateY(-1.5rem);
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
  /* Keeps the title readable on top of the still picture. */
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.45);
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
