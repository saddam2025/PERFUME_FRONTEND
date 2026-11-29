import { memo, useEffect, useRef } from "react";

const LEAFLETS = 38; // عدد الورقات على كل جانب من الجريدة

function PerfumeBackground({
  color = "70,52,34", // بني دافي (لون الظل)
  opacity = 0.12, // غمقان الظل (0.08 خفيف، 0.2 واضح)
  speed = 0.0008, // سرعة حركة الهوا
  scrollFactor = 0.0006, // قوة "هبّة الهوا" مع الاسكرول
  mouseStrength = 0.05, // قوة تأثير الماوس على الميلان
  blur = 1.2, // نعومة حواف الظل بالـ px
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
    let fronds = [];
    let raf = 0;
    let t = 0;
    let scrollVel = 0;
    let mx = 0; // تأثير الماوس بعد التنعيم
    const mouse = { x: -9999 };
    const lastScroll = new WeakMap();

    const build = () => {
      // dpr = 1 كفاية لأن الظل متغبّش أصلاً، وكده أخف
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;

      const big = Math.max(w, h);
      const k = w < 768 ? 0.8 : 1;
      fronds = [
        { ox: w * 1.03, oy: -h * 0.06, a: Math.PI * 0.8, bend: -0.55, len: big * 0.62 * k, phase: 0 },
        { ox: -w * 0.03, oy: -h * 0.1, a: Math.PI * 0.22, bend: 0.5, len: big * 0.5 * k, phase: 2 },
        { ox: w * 1.03, oy: h * 1.04, a: Math.PI * 1.12, bend: 0.45, len: big * 0.45 * k, phase: 4 },
      ];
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
    };
    const onLeave = () => {
      mouse.x = -9999;
    };

    const onScroll = (e) => {
      const el = e.target;
      const y = el === document ? window.scrollY : el.scrollTop ?? 0;
      const prev = lastScroll.get(el) ?? y;
      lastScroll.set(el, y);
      scrollVel += (y - prev) * scrollFactor;
    };

    // ورقة واحدة على شكل عدسة رفيعة (مدبّبة)
    const leaflet = (bx, by, ang, len, wid) => {
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const nx = -dy;
      const ny = dx;
      const mx2 = bx + dx * len * 0.45;
      const my2 = by + dy * len * 0.45;
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(mx2 + nx * wid, my2 + ny * wid, bx + dx * len, by + dy * len);
      ctx.quadraticCurveTo(mx2 - nx * wid, my2 - ny * wid, bx, by);
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);

      scrollVel *= 0.94;
      const gust = Math.max(-0.2, Math.min(0.2, scrollVel));
      const mTarget =
        mouse.x < -9000 ? 0 : (mouse.x / w - 0.5) * mouseStrength;
      mx += (mTarget - mx) * 0.04;

      ctx.fillStyle = `rgb(${color})`;
      // لمعة خفيفة بتغيّر غمقان الظل ببطء (زي سحابة معدّية)
      ctx.globalAlpha = opacity * (0.88 + 0.12 * Math.sin(t * 0.5));
      ctx.beginPath(); // كل الجرايد في path واحد = ظل موحّد من غير تغميق عند التقاطع

      for (const f of fronds) {
        const wind =
          Math.sin(t * 0.8 + f.phase) * 0.04 +
          Math.sin(t * 1.7 + f.phase * 2) * 0.015 +
          gust +
          mx;

        const ds = f.len / LEAFLETS;
        const leafMax = f.len * 0.16;
        let x = f.ox;
        let y = f.oy;
        const pts = [];

        for (let i = 0; i <= LEAFLETS; i++) {
          const s = i / LEAFLETS;
          const ra = f.a + f.bend * Math.pow(s, 1.3) + wind * (0.3 + s);
          pts.push({ x, y, a: ra, s });

          // الورقات (من الجانبين) بتبدأ بعد القاعدة العريانة
          if (i >= 4 && i < LEAFLETS) {
            const ll = leafMax * (0.35 + 0.65 * Math.sin(Math.PI * s)) * (1 - 0.45 * s);
            const lw = 1.2 + ll * 0.035;
            const spread = 0.95 - 0.5 * s;
            const flutter =
              Math.sin(t * 2.2 + i * 0.6 + f.phase) * (0.05 + Math.abs(gust) * 0.6);
            leaflet(x, y, ra + spread + flutter, ll, lw);
            leaflet(x, y, ra - spread - flutter, ll, lw);
          }

          x += Math.cos(ra) * ds;
          y += Math.sin(ra) * ds;
        }

        // العرق الأساسي للجريدة (مدبّب عند الطرف)
        const half = (p) => 2.2 * (1 - p.s) + 0.4;
        ctx.moveTo(pts[0].x, pts[0].y);
        for (const p of pts) {
          ctx.lineTo(p.x - Math.sin(p.a) * half(p), p.y + Math.cos(p.a) * half(p));
        }
        for (let i = pts.length - 1; i >= 0; i--) {
          const p = pts[i];
          ctx.lineTo(p.x + Math.sin(p.a) * half(p), p.y - Math.cos(p.a) * half(p));
        }
        ctx.closePath();
      }

      ctx.fill();
      ctx.globalAlpha = 1;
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
  }, [color, opacity, speed, scrollFactor, mouseStrength, blur]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-perfume-palm
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        zIndex: -1,
        pointerEvents: "none",
        filter: `blur(${blur}px)`,
      }}
    />
  );
}

export default memo(PerfumeBackground);