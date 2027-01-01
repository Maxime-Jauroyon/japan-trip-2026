/* Défilement horizontal à la souris (PC) : molette et glisser sur les bandes du Carnet, flèches et clavier sur les carrousels de photos.
   Au tactile, le balayage natif suffit : rien n’est ajouté (les flèches sont masquées par le CSS hors souris). */

/** Bandes qui défilent seulement en horizontal (Carnet, jours, onglets, phrases, journal) : molette et glisser à la souris. */
const BANDES = ".cn-stories, .cn-days, .cn-route, .day-strip, .seg-tabs, .phrase-jump, .jr-strip";

/** Molette verticale → défilement horizontal, seulement si la bande déborde (sinon la page défile normalement). */
function onWheel(e){
  const el = e.target.closest && e.target.closest(BANDES);
  if (!el || el.scrollWidth <= el.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  const max = el.scrollWidth - el.clientWidth;
  const next = Math.min(max, Math.max(0, el.scrollLeft + e.deltaY));
  if (next === el.scrollLeft) return;   // au bout : laisser la page reprendre la main
  e.preventDefault();
  el.scrollLeft = next;
}

/** Glisser à la souris ; un clic simple reste un clic (seuil de 5 px). */
function bindDrag(){
  let down = null, moved = false;
  document.addEventListener("pointerdown", e => {
    const el = e.pointerType === "mouse" && e.button === 0 && e.target.closest && e.target.closest(BANDES);
    if (!el || el.scrollWidth <= el.clientWidth) return;
    down = { el, x: e.clientX, left: el.scrollLeft }; moved = false;
  });
  document.addEventListener("pointermove", e => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (!moved && Math.abs(dx) < 5) return;
    moved = true;
    down.el.classList.add("dragging");
    down.el.scrollLeft = down.left - dx;
  });
  const end = () => { if (down) down.el.classList.remove("dragging"); down = null; };
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
  document.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

let started = false;
/** À appeler une fois depuis main.js : branche la souris sur toutes les bandes (présentes ou créées plus tard). */
export function initHScroll(){
  if (started) return;
  started = true;
  document.addEventListener("wheel", onWheel, { passive: false });
  bindDrag();
}

/** Flèches précédent / suivant et touches ← → sur un carrousel de photos ; la position restante suit le défilement. */
function bindCarousel(car){
  const media = car.closest(".vy-media");
  if (!media) return;
  const n = car.querySelectorAll(".vy-slide").length;
  if (n < 2) return;
  const mk = (dir, label, glyph) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = `vy-nav vy-nav-${dir < 0 ? "prev" : "next"}`;
    b.setAttribute("aria-label", label); b.textContent = glyph;
    b.addEventListener("click", e => { e.stopPropagation(); go(dir); });
    media.appendChild(b);
    return b;
  };
  const go = dir => car.scrollBy({ left: dir * car.clientWidth, behavior: "smooth" });
  const prev = mk(-1, "Photo précédente", "‹");
  const next = mk(1, "Photo suivante", "›");
  const sync = () => {
    const i = Math.round(car.scrollLeft / Math.max(1, car.clientWidth));
    prev.hidden = i <= 0; next.hidden = i >= n - 1;
  };
  car.addEventListener("scroll", sync, { passive: true });
  car.tabIndex = 0;
  car.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
  });
  sync();
}

/** Flèches des carrousels de photos ; à rappeler après chaque redessin du Carnet (le DOM est recréé). */
export function bindCarousels(root){
  root.querySelectorAll(".vy-car").forEach(car => {
    if (car.dataset.hscroll) return;
    car.dataset.hscroll = "1";
    bindCarousel(car);
  });
}
