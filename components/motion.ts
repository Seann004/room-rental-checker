import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

export { gsap, useGSAP };

export const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
