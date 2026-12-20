/* global document, IntersectionObserver, MutationObserver */
import { gsap } from "gsap";
import { animate } from "motion/mini";

const interactive =
  ".landing-shell :is(.ls-hero-actions .ls-action, .ls-filter, .ls-flow-toggle button, .ls-tile, .ls-job .ls-action)";
const active = new WeakMap();

export function startLandingMotion() {
  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    const hero = document.querySelector(".ls-hero");
    const workspace = document.querySelector("#workspace");
    if (!hero || !workspace) return;
    let heroTimeline;
    const playHero = () => {
      if (hero.hidden || hero.dataset.motion === "played" || heroTimeline)
        return;
      const rect = hero.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top >= globalThis.innerHeight) return;
      const left = hero.querySelector(".ls-copy-plane");
      const copy = hero.querySelector(".ls-hero-copy");
      const photo = hero.querySelector(".ls-hero-visual");
      const bridge = hero.querySelector(".ls-facilities");
      hero.dataset.motion = "playing";
      heroTimeline = gsap.timeline({
        defaults: {
          duration: 0.72,
          ease: "power3.out",
          clearProps: "transform,opacity",
        },
        onComplete: () => {
          hero.dataset.motion = "played";
          heroTimeline = undefined;
        },
      });
      heroTimeline
        .fromTo(
          left,
          { x: -25, y: 13, opacity: 0.76 },
          { x: 0, y: 0, opacity: 1 },
          0,
        )
        .fromTo(copy, { y: 18 }, { y: 0 }, 0.06)
        .fromTo(
          photo,
          { x: globalThis.innerWidth <= 930 ? 12 : 31, y: -14, opacity: 0.76 },
          { x: 0, y: 0, opacity: 1 },
          0.12,
        )
        .fromTo(bridge, { y: 24, opacity: 0.76 }, { y: 0, opacity: 1 }, 0.22);
    };
    const seen = new WeakSet();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          observer.unobserve(target);
          if (target === hero) {
            playHero();
            continue;
          }
          if (!target.matches(":focus-within")) {
            gsap.fromTo(
              target,
              { y: 15 },
              {
                y: 0,
                duration: 0.47,
                ease: "power2.out",
                clearProps: "transform",
                overwrite: "auto",
              },
            );
          }
        }
      },
      { threshold: 0.28 },
    );
    const watch = () => {
      workspace
        .querySelectorAll(
          ".ls-stage-top,.ls-process .ls-flow,.ls-category-grid",
        )
        .forEach((el) => {
          if (seen.has(el)) return;
          seen.add(el);
          observer.observe(el);
        });
    };
    const changes = new MutationObserver(watch);
    observer.observe(hero);
    playHero();
    watch();
    changes.observe(workspace, { childList: true });
    const animateControl = (event) => {
      const current = event.target.closest?.(interactive);
      if (!current) return;
      if (
        event.type === "pointerover" &&
        (event.pointerType !== "mouse" || current.contains(event.relatedTarget))
      )
        return;
      if (
        event.type === "pointerout" &&
        (event.pointerType !== "mouse" || current.contains(event.relatedTarget))
      )
        return;
      active.get(current)?.cancel();
      if (event.type === "pointerout" || event.type === "focusout") return;
      active.set(
        current,
        animate(
          current,
          { scale: [1, 1.025, 1] },
          { duration: 0.25, ease: "easeOut" },
        ),
      );
    };
    const types = ["pointerover", "pointerout", "focusin", "focusout"];
    types.forEach((type) => document.addEventListener(type, animateControl));
    return () => {
      observer.disconnect();
      changes.disconnect();
      heroTimeline?.revert();
      if (hero.dataset.motion === "playing") delete hero.dataset.motion;
      types.forEach((type) =>
        document.removeEventListener(type, animateControl),
      );
      document
        .querySelectorAll(interactive)
        .forEach((node) => active.get(node)?.cancel());
    };
  });
}
