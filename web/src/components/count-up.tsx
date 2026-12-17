"use client";

import { useEffect, useRef } from "react";

const DURATION = 1600;
const format = new Intl.NumberFormat("tr-TR").format;

/*
  Sayı ekrana ilk girdiğinde sıfırdan değerine sayar, bir kez.
  Sunucudan gerçek değerle gelir: JavaScript yoksa ya da hareket azaltma açıksa sayı olduğu gibi durur.
*/
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.textContent = "0";
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(Math.max((now - start) / DURATION, 0), 1);
          el.textContent = format(Math.round(value * (1 - (1 - t) ** 3)));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      // Ekranın alt kenarında değil, rahat görünür hâle gelince başlar; yoksa artış kaçırılır.
      { threshold: 0.6, rootMargin: "0px 0px -20% 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = format(value);
    };
  }, [value]);
  return (
    <>
      <span ref={ref} aria-hidden>
        {format(value)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
