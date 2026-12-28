(() => {
  const root = document.documentElement;
  const libraries = ["gsap", "ScrollTrigger", "SplitText", "ScrollToPlugin"];

  if (libraries.some((name) => typeof window[name] === "undefined")) {
    root.classList.remove("js");
    return;
  }

  gsap.registerPlugin(ScrollTrigger, SplitText, ScrollToPlugin);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => gsap.utils.toArray(selector);
  const scene = window.heroScene || { intro: 1, scroll: 0 };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const whileVisible = (trigger) => ({ trigger, toggleActions: "play pause resume pause" });

  const follow = (element, duration) => {
    const xTo = gsap.quickTo(element, "x", { duration, ease: "power3" });
    const yTo = gsap.quickTo(element, "y", { duration, ease: "power3" });
    return (x, y, fromX, fromY) => {
      xTo(x, fromX);
      yTo(y, fromY);
    };
  };

  const reveal = (targets, trigger, vars) => gsap.from(targets, {
    y: 60,
    opacity: 0,
    duration: 0.9,
    stagger: 0.1,
    ease: "power3.out",
    scrollTrigger: { trigger, start: "top 80%", once: true },
    ...vars
  });

  const alignGradient = (element) => {
    const area = element.getBoundingClientRect();
    element.querySelectorAll(".char").forEach((char) => {
      const box = char.getBoundingClientRect();
      char.style.backgroundSize = `${area.width}px 100%`;
      char.style.backgroundPosition = `${area.left - box.left}px 0`;
    });
  };

  const setupCursor = () => {
    if (!hasMouse) return;

    const cursor = $('[data-anim="cursor"]');
    const move = follow(cursor, 0.2);
    let active = false;
    let expanded = false;

    window.addEventListener("pointermove", ({ pointerType, clientX: x, clientY: y }) => {
      if (pointerType !== "mouse") return;
      if (active) return move(x, y);
      active = true;
      root.classList.add("has-cursor");
      move(x, y, x, y);
      gsap.to(cursor, { opacity: 1, duration: 0.2 });
    }, { passive: true });

    document.addEventListener("pointerover", (event) => {
      const interactive = Boolean(event.target.closest("a, button"));
      if (interactive === expanded) return;
      expanded = interactive;
      gsap.to(cursor, { scale: expanded ? 2.6 : 1, duration: 0.3, ease: "power3.out", overwrite: "auto" });
    });

    root.addEventListener("pointerleave", () => {
      active = false;
      gsap.to(cursor, { opacity: 0, duration: 0.2 });
    });
  };

  const playIntro = () => {
    const count = $('[data-anim="preloader-count"]');
    const hidden = { y: 24, opacity: 0, clearProps: "transform,opacity" };
    const title = SplitText.create(".hero__title", { type: "words, chars", charsClass: "char" });
    alignGradient($(".hero__title em"));
    scene.intro = 0;

    gsap.timeline({ defaults: { duration: 0.9, ease: "power3.out" } })
      .to(count, { textContent: 100, snap: { textContent: 1 }, duration: 1.1, ease: "power2.inOut" })
      .to(".preloader", { yPercent: -100, duration: 0.8, ease: "power4.inOut" })
      .set(".preloader", { display: "none" })
      .addLabel("reveal", "-=0.35")
      .to(scene, { intro: 1, duration: 2.4, ease: "power2.out" }, "reveal-=0.2")
      .from(title.chars, {
        yPercent: 115,
        duration: 1,
        stagger: 0.014,
        ease: "power4.out",
        onComplete: () => title.revert()
      }, "reveal")
      .from('[data-anim="header"]', { ...hidden, y: -40 }, "reveal+=0.15")
      .from('[data-anim="hero-eyebrow"]', { ...hidden, y: 20 }, "reveal+=0.2")
      .from('[data-anim="hero-text"]', hidden, "reveal+=0.45")
      .from('[data-anim="hero-actions"] > *', { ...hidden, stagger: 0.08 }, "reveal+=0.55");
  };

  const setupScroll = (desktop) => {
    gsap.timeline({
      defaults: { ease: "none", duration: 1 },
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
    })
      .to(".hero__content", { yPercent: 18, opacity: 0 }, 0)
      .to(".hero__scroll", { opacity: 0, duration: 0.3 }, 0)
      .fromTo(scene, { scroll: 0 }, { scroll: 1 }, 0);

    gsap.fromTo(".hero__scroll-line",
      { scaleY: 0, transformOrigin: "top" },
      { scaleY: 1, duration: 1.2, ease: "power2.inOut", repeat: -1, yoyo: true, scrollTrigger: whileVisible(".hero") });

    gsap.to('[data-anim="marquee"]', {
      xPercent: -50,
      duration: 40,
      ease: "none",
      repeat: -1,
      scrollTrigger: whileVisible(".marquee")
    });

    const about = SplitText.create(".about__text", { type: "words" });
    gsap.from(about.words, {
      opacity: 0.15,
      duration: 1,
      stagger: 0.25,
      ease: "none",
      scrollTrigger: desktop
        ? { trigger: ".about", start: "center center", end: "+=1200", scrub: 0.6, pin: true, anticipatePin: 1 }
        : { trigger: ".about__text", start: "top 80%", end: "bottom 55%", scrub: 0.6 }
    });

    if (desktop) {
      const section = $('[data-section="projects"]');
      const track = $('[data-anim="h-track"]');
      const distance = () => Math.max(0, track.scrollWidth - root.clientWidth);

      section.classList.add("is-pinned");
      track.scrollLeft = 0;

      gsap.to(track, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true
        }
      });
    }

    $$('[data-anim="title"]').forEach((title) => reveal(title, title.parentElement));
    reveal('[data-anim="card"]', '[data-anim="cards"]', { clearProps: "transform,opacity" });

    $$('[data-anim="counter"]').forEach((element) => {
      gsap.fromTo(element, { textContent: 0 }, {
        textContent: element.dataset.value,
        snap: { textContent: 1 },
        duration: 1.6,
        ease: "power2.out",
        scrollTrigger: { trigger: element, start: "top 88%", once: true }
      });
    });

    gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: ".process__steps", start: "top 65%", end: "bottom 65%", scrub: 0.6 }
    })
      .fromTo('[data-anim="process-progress"]', { scaleY: 0 }, { scaleY: 1, duration: 1 }, 0)
      .fromTo('[data-anim="step"]', { opacity: 0.2, x: 24 }, { opacity: 1, x: 0, duration: 0.25, stagger: 0.25 }, 0);

    gsap.from('[data-anim="cta-title"]', {
      scale: 0.8,
      opacity: 0.2,
      ease: "none",
      scrollTrigger: { trigger: ".cta", start: "top bottom", end: "center center", scrub: 0.6 }
    });

    reveal(".footer__grid > *", ".footer", {
      y: 40,
      scrollTrigger: { trigger: ".footer", start: "top 92%", once: true }
    });

    return () => {
      $('[data-section="projects"]').classList.remove("is-pinned");
      $$('[data-anim="counter"]').forEach((element) => { element.textContent = element.dataset.value; });
    };
  };

  const scrollToTarget = (target, animate) => {
    const pinned = ScrollTrigger.getAll().find((trigger) => trigger.pin === target);
    const top = pinned ? pinned.start : target.getBoundingClientRect().top + window.scrollY;
    gsap.to(window, {
      scrollTo: { y: top, autoKill: true },
      duration: animate && !reduceMotion.matches ? 1.1 : 0,
      ease: "power3.inOut",
      overwrite: "auto"
    });
  };

  const setupAnchors = () => {
    document.addEventListener("click", (event) => {
      const link = event.target.closest('a[href^="#"]');
      const target = link && link.hash && $(link.hash);
      if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      history.pushState(null, "", link.hash);
      scrollToTarget(target, true);
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    });
  };

  const init = () => {
    if (reduceMotion.matches) {
      root.classList.remove("js");
    } else {
      playIntro();
      setupCursor();
    }

    gsap.matchMedia().add({
      desktop: "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
      mobile: "(max-width: 900px) and (prefers-reduced-motion: no-preference)"
    }, ({ conditions }) => setupScroll(conditions.desktop));

    setupAnchors();
    ScrollTrigger.refresh();

    const target = /^#[\w-]+$/.test(location.hash) && $(location.hash);
    if (target) scrollToTarget(target, false);
  };

  const timeout = new Promise((resolve) => setTimeout(resolve, 2000));
  Promise.race([document.fonts.ready, timeout]).then(init);
})();
