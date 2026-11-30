import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";

/*
  "Warp jump" page transition.
  Clicking a <WarpLink> grows the button into a full-screen portal with a
  hyperspace star-streak effect (~1.5s), switches the page while the screen
  is covered, then fades out to reveal the new page.
*/

const WarpContext = createContext(() => {});
export const useWarp = () => useContext(WarpContext);

const GROW_MS = 750;   // button grows to fill the screen
const HOLD_MS = 450;   // hyperspace keeps streaking
const FADE_MS = 450;   // portal fades out over the new page

function Hyperspace() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const cx = w / 2, cy = h / 2;
    const streaks = Array.from({ length: 260 }, () => ({
      a: Math.random() * Math.PI * 2,
      d: Math.random() * 40,
      v: 2 + Math.random() * 6,
      hue: Math.random() < 0.7 ? "255,255,255" : "232,129,141",
    }));
    let raf = 0;
    const tick = () => {
      ctx.fillStyle = "rgba(8, 8, 9, 0.28)"; // leaves motion trails
      ctx.fillRect(0, 0, w, h);
      for (const s of streaks) {
        const d0 = s.d;
        s.v *= 1.045; // accelerate
        s.d += s.v;
        if (s.d > Math.hypot(cx, cy)) { s.d = Math.random() * 20; s.v = 2 + Math.random() * 4; }
        ctx.strokeStyle = `rgba(${s.hue},${Math.min(1, s.d / 300)})`;
        ctx.lineWidth = Math.min(2.5, 0.4 + s.d / 250);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(s.a) * d0, cy + Math.sin(s.a) * d0);
        ctx.lineTo(cx + Math.cos(s.a) * s.d, cy + Math.sin(s.a) * s.d);
        ctx.stroke();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}

function WarpOverlay({ rect, label, onCovered, onDone }) {
  const boxRef = useRef(null);
  const textRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current;
    const easing = "cubic-bezier(0.75, 0, 0.2, 1)";
    const grow = box.animate(
      [
        { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, borderRadius: "10px" },
        { left: "0px", top: "0px", width: `${window.innerWidth}px`, height: `${window.innerHeight}px`, borderRadius: "0px" },
      ],
      { duration: GROW_MS, easing, fill: "forwards" }
    );
    textRef.current.animate(
      [
        { transform: "scale(0.6)", opacity: 0.9, letterSpacing: "0em" },
        { transform: "scale(1.6)", opacity: 1, letterSpacing: "0.06em", offset: 0.7 },
        { transform: "scale(2.4)", opacity: 0, letterSpacing: "0.2em" },
      ],
      { duration: GROW_MS + HOLD_MS, easing: "ease-in", fill: "forwards" }
    );

    let holdTimer;
    grow.onfinish = () => {
      onCovered();
      holdTimer = setTimeout(() => {
        const fade = box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: "ease-out", fill: "forwards" });
        fade.onfinish = onDone;
      }, HOLD_MS);
    };
    return () => {
      grow.cancel();
      clearTimeout(holdTimer);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="fixed inset-0 z-[100]" aria-hidden="true">
      <div ref={boxRef} className="warp-portal fixed overflow-hidden">
        <Hyperspace />
        <div className="absolute inset-0 flex items-center justify-center">
          <span ref={textRef} className="inline-flex items-center gap-3 font-display text-2xl font-extrabold text-white drop-shadow-[0_0_14px_rgba(142,27,46,0.9)]">
            <Plus className="h-7 w-7" /> {label}
          </span>
        </div>
      </div>
    </div>
  );
}

export function WarpProvider({ children }) {
  const navigate = useNavigate();
  const [warp, setWarp] = useState(null);

  const start = useCallback(
    (element, to, label = "Add notes") => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduceMotion || warp) return navigate(to);
      setWarp({ rect: element.getBoundingClientRect(), to, label, id: Date.now() });
    },
    [navigate, warp]
  );

  return (
    <WarpContext.Provider value={start}>
      {children}
      {warp && (
        <WarpOverlay
          key={warp.id}
          rect={warp.rect}
          label={warp.label}
          onCovered={() => navigate(warp.to)}
          onDone={() => setWarp(null)}
        />
      )}
    </WarpContext.Provider>
  );
}

/* Drop-in replacement for <Link> that plays the warp animation */
export function WarpLink({ to, label, className, children, onClick }) {
  const warp = useWarp();
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // let "open in new tab" work
        e.preventDefault();
        onClick?.();
        warp(e.currentTarget, to, label);
      }}
    >
      {children}
    </a>
  );
}
