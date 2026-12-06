import { useEffect, useState, type CSSProperties } from "react";
import { useSettings } from "@/contexts/SettingsContext";

const flakes = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37 + 7) % 100}%`,
  size: `${3 + (i % 4) * 1.5}px`,
  duration: `${8 + ((i * 13) % 8)}s`,
  delay: `${-((i * 17) % 15)}s`,
  drift: `${-24 + ((i * 19) % 49)}px`,
  opacity: 0.45 + (i % 5) * 0.1,
}));

/** Neve decorativa leve: apenas CSS, sem interferir com os controlos do site. */
const SnowOverlay = () => {
  const { mode, snow } = useSettings();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  if (mode !== "dinamico" || !snow || reducedMotion) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100] overflow-hidden">
      {flakes.map((flake, i) => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            opacity: flake.opacity,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            "--snow-drift": flake.drift,
          } as CSSProperties}
        />
      ))}
    </div>
  );
};

export default SnowOverlay;
