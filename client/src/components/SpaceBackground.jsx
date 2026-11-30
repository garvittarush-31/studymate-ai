import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/*
  Animated starfield, shown ONLY on the public pages (landing, login, register).
  Inside the app the "Wine night sky" is a still CSS background (index.css) with a few
  softly twinkling stars, so nothing busy distracts from studying.
  - A <canvas> starfield with 3 depth layers that drifts, twinkles,
    follows the mouse a little (parallax) and shows the odd shooting star.
  Respects "reduce motion": the stars are drawn once and stay still.
*/

const STAR_COLORS = ["255,255,255", "228,228,231", "245,200,206", "255,236,214"]; // white, grey, faint wine, warm

function makeStars(w, h) {
  const count = Math.min(650, Math.floor((w * h) / 2600));
  return Array.from({ length: count }, () => {
    const z = Math.random(); // 0 = far away, 1 = close
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      z,
      r: 0.35 + z * 1.35,
      speed: 0.02 + z * 0.12,
      phase: Math.random() * Math.PI * 2,
      twinkle: 0.6 + Math.random() * 1.8,
      color: STAR_COLORS[Math.random() < 0.75 ? 0 : 1 + Math.floor(Math.random() * 3)],
    };
  });
}

function Starfield() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0, h = 0, dpr = 1, stars = [];
    let mouse = { x: 0, y: 0 }, parallax = { x: 0, y: 0 };
    let shooting = null, nextShot = performance.now() + 3000;
    let raf = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = makeStars(w, h);
      if (reduceMotion) draw(0);
    };

    const onMouse = (e) => {
      mouse = { x: e.clientX / w - 0.5, y: e.clientY / h - 0.5 };
    };

    function spawnShootingStar() {
      const fromLeft = Math.random() < 0.5;
      shooting = {
        x: fromLeft ? Math.random() * w * 0.5 : w * 0.5 + Math.random() * w * 0.5,
        y: Math.random() * h * 0.4,
        vx: (fromLeft ? 1 : -1) * (9 + Math.random() * 5),
        vy: 4 + Math.random() * 3,
        life: 0,
        max: 55 + Math.random() * 25,
      };
    }

    function draw(time) {
      ctx.clearRect(0, 0, w, h);

      // ease the parallax toward the mouse position
      parallax.x += (mouse.x - parallax.x) * 0.04;
      parallax.y += (mouse.y - parallax.y) * 0.04;

      for (const s of stars) {
        if (!reduceMotion) {
          s.x -= s.speed;
          if (s.x < -5) { s.x = w + 5; s.y = Math.random() * h; }
        }
        const px = s.x - parallax.x * 40 * s.z;
        const py = s.y - parallax.y * 40 * s.z;
        const alpha = reduceMotion ? 0.8 : 0.45 + 0.55 * Math.abs(Math.sin(time * 0.001 * s.twinkle + s.phase));

        ctx.beginPath();
        ctx.fillStyle = `rgba(${s.color},${alpha * (0.4 + s.z * 0.6)})`;
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();

        // the closest, brightest stars get a soft glow
        if (s.z > 0.92) {
          const g = ctx.createRadialGradient(px, py, 0, px, py, s.r * 6);
          g.addColorStop(0, `rgba(${s.color},${0.35 * alpha})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.fillRect(px - s.r * 6, py - s.r * 6, s.r * 12, s.r * 12);
        }
      }

      if (reduceMotion) return;

      // shooting star
      if (!shooting && time > nextShot) spawnShootingStar();
      if (shooting) {
        const s = shooting;
        s.x += s.vx;
        s.y += s.vy;
        s.life++;
        const fade = 1 - s.life / s.max;
        const tailX = s.x - s.vx * 9, tailY = s.y - s.vy * 9;
        const g = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
        g.addColorStop(0, `rgba(255,255,255,${0.95 * fade})`);
        g.addColorStop(0.3, `rgba(232,129,141,${0.45 * fade})`);
        g.addColorStop(1, "rgba(232,129,141,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
        if (s.life >= s.max) {
          shooting = null;
          nextShot = time + 4000 + Math.random() * 6000;
        }
      }

      raf = requestAnimationFrame(draw);
    }

    // pause the animation when the tab is hidden (saves battery)
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduceMotion) raf = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMouse);
    document.addEventListener("visibilitychange", onVisibility);
    if (!reduceMotion) raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouse);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <div className="space-bg" aria-hidden="true">
      <canvas ref={canvasRef} className="starfield" />
    </div>
  );
}

const PUBLIC_PAGES = ["/", "/login", "/register"];

export default function SpaceBackground() {
  const { pathname } = useLocation();
  // Public pages: moving starfield. Inside the app: the static CSS sky + a few twinkling stars.
  return PUBLIC_PAGES.includes(pathname) ? <Starfield /> : <div className="sky-twinkle" aria-hidden="true" />;
}
