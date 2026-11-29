import { memo, useEffect, useRef } from "react";

const LINES = 5;

function PerfumeBackground({
  color = "176,141,87", // شمبانيا/رملي (يبان على الفاتح)
  speed = 0.0006,
  amplitude = 38,
  scrollFactor = 0.0012,
  mouseRadius = 220,
  opacity = 0.35,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let w = 0;
    let h = 0;
    let raf = 0;
    let t = 0;
    let scrollTarget = 0;
    let scrollCurrent = 0;
    const mouse = { x: -9999, y: -9999 };
    const lastScroll = new WeakMap();

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    let lastW = window.innerWidth;
    let lastH = window.innerHeight;
    const onResize = () => {
      if (
        window.innerWidth !== lastW ||
        Math.abs(window.innerHeight - lastH) > 150
      ) {
        lastW = window.innerWidth;
        lastH = window.innerHeight;
        build();
      }
    };

    const onMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onLeave = () => {
      mouse.x = mouse.y = -9999;
    };

    const onScroll = (e) => {
      const el = e.target;
      const y = el === document ? window.scrollY : el.scrollTop ?? 0;
      const prev = lastScroll.get(el) ?? y;
      lastScroll.set(el, y);
      scrollTarget += y - prev;
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      scrollCurrent += (scrollTarget - scrollCurrent) * 0.06;

      const phaseShift = scrollCurrent * scrollFactor * 6;

      for (let i = 0; i < LINES; i++) {
        const k = i / (LINES - 1);
        const baseY = h * (0.15 + k * 0.7);
        const phase = i * 1.3 + t + phaseShift;
        const amp = amplitude * (0.6 + k * 0.8);

        ctx.beginPath();
        const step = 14;
        for (let x = -20; x <= w + 20; x += step) {
          let y =
            baseY +
            Math.sin(x * 0.0035 + phase) * amp +
            Math.sin(x * 0.0085 - phase * 1.3) * amp * 0.35;

          // الماوس بيزحزح الحرير بنعومة
          const dx = x - mouse.x;
          const dy = y - mouse.y;
          const d = Math.hypot(dx, dy);
          if (d < mouseRadius) {
            const f = 1 - d / mouseRadius;
            y += (dy / (d || 1)) * f * f * 28;
          }

          if (x === -20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        // خط بيبهت عند الأطراف (gradient أفقي)
        const g = ctx.createLinearGradient(0, 0, w, 0);
        const a = opacity * (0.5 + k * 0.5);
        g.addColorStop(0, `rgba(${color},0)`);
        g.addColorStop(0.2, `rgba(${color},${a})`);
        g.addColorStop(0.8, `rgba(${color},${a})`);
        g.addColorStop(1, `rgba(${color},0)`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    const loop = () => {
      t += speed * 16;
      draw();
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!raf && !reduceMotion) raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    build();
    if (reduceMotion) draw();
    else start();

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [color, speed, amplitude, scrollFactor, mouseRadius, opacity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-perfume-silk
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        zIndex: -1,
        pointerEvents: "none",
      }}
    />
  );
}

export default memo(PerfumeBackground);