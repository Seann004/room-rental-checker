import { useRef, type RefObject } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

export { gsap, useGSAP };

export const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Plays once when the element scrolls into view. The final state shows until then.
export function useReveal(scope: RefObject<HTMLElement | SVGSVGElement | null>, play: () => void) {
  const { contextSafe } = useGSAP({ scope });
  const played = useRef(false);
  useGSAP(
    () => {
      if (isStill() || !scope.current) return;
      const start = contextSafe(play);
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          observer.disconnect();
          if (played.current) return;
          played.current = true;
          start();
        },
        { threshold: 0.3 },
      );
      observer.observe(scope.current);
      return () => observer.disconnect();
    },
    { scope },
  );
}
