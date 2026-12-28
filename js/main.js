document.getElementById("year").textContent = new Date().getFullYear();

const header = document.querySelector(".header");
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");

const setMenu = (open) => {
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  nav.classList.toggle("is-open", open);
};

toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));

nav.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("is-open")) {
    setMenu(false);
    toggle.focus();
  }
});

const slides = document.querySelectorAll('[data-anim="slide"]');
const current = document.querySelector('[data-slider="current"]');
let index = 0;
let slideTl;

function goTo(target) {
  if (slideTl) slideTl.progress(1);

  const direction = target > index ? 1 : -1;
  const prev = slides[index];
  index = (target + slides.length) % slides.length;
  const next = slides[index];

  prev.classList.remove("is-active");
  next.classList.add("is-active");
  current.textContent = String(index + 1).padStart(2, "0");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (typeof gsap === "undefined" || reduceMotion) return;

  gsap.set(next, { autoAlpha: 0 });
  slideTl = gsap.timeline({
    onComplete: () => gsap.set([prev, next], { clearProps: "transform,opacity,visibility" })
  })
    .fromTo(prev,
      { autoAlpha: 1, x: 0 },
      { autoAlpha: 0, x: -40 * direction, duration: 0.3, ease: "power2.in" })
    .fromTo(next,
      { autoAlpha: 0, x: 40 * direction },
      { autoAlpha: 1, x: 0, duration: 0.5, ease: "power3.out" });
}

document.querySelector('[data-slider="prev"]').addEventListener("click", () => goTo(index - 1));
document.querySelector('[data-slider="next"]').addEventListener("click", () => goTo(index + 1));
