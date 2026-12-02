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
                  ></video>
                ) : (
                  <img src={card.preview} alt="" loading="lazy" />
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
          <a class={cls} href={card.href} style={style}>
            {content}
          </a>
        ) : (
          <div class={`${cls} card-grid-item-empty`} style={style}>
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
function setupCardPress() {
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
    const play = () => video && video.play().catch(() => {});
    const pause = () => video && video.pause();
    const press = (e) => {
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
    card.addEventListener("touchstart", press, { passive: true });
    card.addEventListener("touchend", release);
    card.addEventListener("touchcancel", release);
    card.addEventListener("touchmove", move, { passive: true });
    card.addEventListener("contextmenu", noMenu);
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
    });
  });
  window.addCleanup(() => cleanups.forEach((fn) => fn()));
}

document.addEventListener("nav", setupCardPress);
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
}

/* Mouse: hover. Only on devices that really hover, so a tap on a phone
   doesn't leave the card stuck in its hovered state. */
@media (hover: hover) {
  .card-grid-item:hover {
    transform: translateY(-10px) scale(1.2);
    box-shadow: 0 18px 36px rgba(0, 0, 0, 0.35);
    /* At 120% the card overlaps its neighbours — keep it on top. */
    z-index: 2;
  }
}

/* Touch: holding a finger on the card (class set by the script below).
   Smaller grow — on mobile the cards are full width, so 120% would run
   off the screen. */
.card-grid-item.is-pressed {
  transform: translateY(-10px) scale(1.08);
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.35);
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

@media (prefers-reduced-motion: reduce) {
  .card-grid-badge {
    animation: none;
    transform: none;
  }
}
`

export default (() => CardGrid) satisfies QuartzComponentConstructor
