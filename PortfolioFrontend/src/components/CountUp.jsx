import { useEffect, useRef, useState } from "react";

// Animates the number at the start of a value like "4+", "10%" or "6".
// Values that do not start with a number (e.g. "Tech Lead") are shown as they are.
export default function CountUp({ value = "", duration = 1200 }) {
  const match = String(value).match(/^(\d+)(.*)$/);
  const target = match ? Number(match[1]) : null;
  const suffix = match ? match[2] : "";
  const ref = useRef(null);
  const [current, setCurrent] = useState(target === null ? null : 0);

  useEffect(() => {
    if (target === null || !ref.current) return undefined;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setCurrent(target);
      return undefined;
    }

    let frame;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        setCurrent(Math.round(eased * target));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [target, duration]);

  return (
    <span ref={ref}>
      {target === null ? value : `${current}${suffix}`}
    </span>
  );
}
