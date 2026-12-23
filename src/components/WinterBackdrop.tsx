import { useEffect, useState, type CSSProperties } from 'react';
import type { ThemeMode } from '../types/attendance';

interface WinterBackdropProps {
  theme: ThemeMode;
}

const LIGHT_BG = '/src/assets/images/winter_bg_light_1798010808188.jpg';
const DARK_BG = '/src/assets/images/winter_bg_dark_1798010810068.jpg';

interface FlakeSpec {
  left: number;
  size: number;
  opacity: number;
  dur: number;
  delay: number;
  drift: number;
  desktopOnly?: boolean;
}

// Fixed lightweight set: 16 flakes on mobile, 28 on desktop. Pure CSS transform3d (zero canvas/rAF).
const SNOWFLAKES: FlakeSpec[] = [
  { left: 4, size: 4, opacity: 0.72, dur: 15, delay: -2, drift: 18 },
  { left: 11, size: 3, opacity: 0.55, dur: 19, delay: -9, drift: -14 },
  { left: 18, size: 5, opacity: 0.78, dur: 13, delay: -4, drift: 22 },
  { left: 25, size: 3, opacity: 0.52, dur: 21, delay: -12, drift: -12 },
  { left: 32, size: 4, opacity: 0.68, dur: 16, delay: -1, drift: 16 },
  { left: 39, size: 6, opacity: 0.62, dur: 14, delay: -7, drift: -20 },
  { left: 46, size: 3, opacity: 0.50, dur: 22, delay: -15, drift: 14 },
  { left: 53, size: 4, opacity: 0.74, dur: 15, delay: -5, drift: -16 },
  { left: 60, size: 5, opacity: 0.66, dur: 17, delay: -11, drift: 20 },
  { left: 67, size: 3, opacity: 0.48, dur: 20, delay: -3, drift: -10 },
  { left: 74, size: 4, opacity: 0.76, dur: 14, delay: -8, drift: 18 },
  { left: 81, size: 5, opacity: 0.60, dur: 18, delay: -14, drift: -18 },
  { left: 88, size: 3, opacity: 0.56, dur: 21, delay: -6, drift: 12 },
  { left: 95, size: 4, opacity: 0.72, dur: 15, delay: -10, drift: -14 },
  { left: 15, size: 2.5, opacity: 0.45, dur: 23, delay: -17, drift: 12 },
  { left: 70, size: 2.5, opacity: 0.46, dur: 24, delay: -19, drift: -12 },
  // Extra subtle flakes shown only on larger screens (sm+)
  { left: 8, size: 3, opacity: 0.52, dur: 20, delay: -13, drift: -14, desktopOnly: true },
  { left: 22, size: 4, opacity: 0.60, dur: 17, delay: -6, drift: 16, desktopOnly: true },
  { left: 29, size: 2.5, opacity: 0.42, dur: 23, delay: -16, drift: -10, desktopOnly: true },
  { left: 36, size: 3.5, opacity: 0.58, dur: 18, delay: -9, drift: 14, desktopOnly: true },
  { left: 43, size: 4.5, opacity: 0.64, dur: 15, delay: -3, drift: -18, desktopOnly: true },
  { left: 50, size: 3, opacity: 0.50, dur: 21, delay: -11, drift: 16, desktopOnly: true },
  { left: 57, size: 2.5, opacity: 0.44, dur: 24, delay: -18, drift: -12, desktopOnly: true },
  { left: 64, size: 4, opacity: 0.62, dur: 16, delay: -4, drift: 18, desktopOnly: true },
  { left: 77, size: 3.5, opacity: 0.56, dur: 19, delay: -14, drift: -16, desktopOnly: true },
  { left: 84, size: 2.5, opacity: 0.46, dur: 22, delay: -7, drift: 12, desktopOnly: true },
  { left: 91, size: 4.5, opacity: 0.64, dur: 16, delay: -12, drift: -16, desktopOnly: true },
  { left: 97, size: 3, opacity: 0.50, dur: 20, delay: -5, drift: -10, desktopOnly: true },
];

export function WinterBackdrop({ theme }: WinterBackdropProps) {
  const [lightFailed, setLightFailed] = useState(false);
  const [darkFailed, setDarkFailed] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const handleVisibility = () => {
      setTabHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const isDark = theme === 'dark';
  const failed = isDark ? darkFailed : lightFailed;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-[#E6EEF6] dark:bg-[#0B1220]"
    >
      {!failed && (
        <img
          src={isDark ? DARK_BG : LIGHT_BG}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => (isDark ? setDarkFailed(true) : setLightFailed(true))}
          className="w-full h-full object-cover object-center scale-[1.01] transition-opacity duration-500"
        />
      )}

      {/* Measured contrast scrim so Apple frosted glass and typography stay razor sharp */}
      <div
        className={`absolute inset-0 transition-colors duration-300 ${
          isDark
            ? 'bg-gradient-to-b from-[#060C18]/58 via-[#070D19]/38 to-[#050912]/66'
            : 'bg-gradient-to-b from-white/52 via-[#F2F6FA]/28 to-[#EBF1F8]/56'
        }`}
      />

      {/* Lightweight CSS falling snow layer */}
      <div className={`absolute inset-0 overflow-hidden ${tabHidden ? 'snow-paused' : ''}`}>
        {SNOWFLAKES.map((f, idx) => {
          const style = {
            left: `${f.left}%`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            '--dur': `${f.dur}s`,
            '--delay': `${f.delay}s`,
            '--drift': `${f.drift}px`,
          } as CSSProperties;
          return (
            <span
              key={idx}
              style={style}
              className={`snowflake ${f.desktopOnly ? 'hidden sm:block' : 'block'}`}
            />
          );
        })}
      </div>
    </div>
  );
}
