/* global document, IntersectionObserver */
import { gsap } from "gsap";
import { animate } from "motion/mini";

const interactive =
  ".ls-hero-actions .ls-action, .ls-filter, .ls-flow-toggle button";
const active = new WeakMap();

export function startLandingMotion() {
  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    const title = document.querySelector(".ls-hero:not([hidden]) h1");
    const cover = document.querySelector(".ls-hero");
    if (!title || !cover || cover.getBoundingClientRect().bottom < 0) return;

    gsap.fromTo(
      title,
      { y: 7 },
      { y: 0, duration: 0.43, ease: "power2.out", clearProps: "transform" },
    );
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting }) => {
          if (!isIntersecting) return;
          observer.unobserve(target);
          if (!target.matches(":focus-within")) {
            gsap.fromTo(
              target,
              { y: 8 },
              {
                y: 0,
                duration: 0.43,
                ease: "power2.out",
                clearProps: "transform",
              },
            );
          }
        });
      },
      { threshold: 0.55 },
    );
    document
      .querySelectorAll(".ls-facilities h2, .ls-section h2")
      .forEach((heading) => observer.observe(heading));

    const animateControl = (event) => {
      const current = event.target.closest?.(interactive);
      if (!current || cover.hidden) return;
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
      // This separate CSS property never competes with the heading transitions.
      active.get(current)?.cancel();
      if (event.type === "pointerout" || event.type === "focusout") {
        current.style.removeProperty("scale");
        return;
      }
      active.set(
        current,
        animate(
          current,
          { scale: [1, 1.035, 1] },
          { duration: 0.26, ease: "easeOut" },
        ),
      );
    };
    const types = ["pointerover", "pointerout", "focusin", "focusout"];
    types.forEach((type) => document.addEventListener(type, animateControl));
    return () => {
      observer.disconnect();
      types.forEach((type) =>
        document.removeEventListener(type, animateControl),
      );
      document.querySelectorAll(interactive).forEach((node) => {
        active.get(node)?.cancel();
        node.style.removeProperty("scale");
      });
    };
  });
}
