import { useCallback, useEffect, useRef, useState } from 'react';

export const SENSITIVITY = { gevoelig: 0.9, normaal: 1.2, stevig: 1.65 } as const;
export type Sensitivity = keyof typeof SENSITIVITY;
const read = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* negeren */ } };

export function useStepCounter(onStep: () => void) {
  const [active, setActive] = useState(() => read('vyra-steps-active') === '1');
  const [sensitivity, setSens] = useState<Sensitivity>(() => (read('vyra-steps-sens') as Sensitivity) || 'normaal');
  const [warning, setWarning] = useState('');
  const stepRef = useRef(onStep);
  stepRef.current = onStep;
  const sensRef = useRef(sensitivity);
  sensRef.current = sensitivity;

  const setSensitivity = (s: Sensitivity) => { setSens(s); write('vyra-steps-sens', s); };

  const start = useCallback(async () => {
    setWarning('');
    if (!('DeviceMotionEvent' in window)) return setWarning('Dit apparaat of deze browser heeft geen bewegingssensor. Vul je stappen met de hand in.');
    const DM = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
    if (DM.requestPermission) {
      try {
        if ((await DM.requestPermission()) !== 'granted') return setWarning('Geen toestemming voor de bewegingssensor. Je kunt dit aanpassen in de instellingen van Safari.');
      } catch { return setWarning('Toestemming vragen lukte niet. Tik nogmaals op Start.'); }
    }
    write('vyra-steps-active', '1');
    setActive(true);
  }, []);
  const stop = useCallback(() => { write('vyra-steps-active', '0'); setActive(false); setWarning(''); }, []);

  useEffect(() => {
    if (!active) return;
    const gravity = { x: 0, y: 0, z: 0 };
    let primed = false, smooth = 0, above = false, lastStep = 0, lastEvent = Date.now();
    let pending: number[] = [], walking = false, lock: { release: () => Promise<void> } | null = null, stopped = false;

    const onMotion = (e: DeviceMotionEvent) => {
      lastEvent = Date.now();
      let a = e.acceleration;
      if (a?.x == null) {
        const g = e.accelerationIncludingGravity;
        if (g?.x == null) return;
        const alpha = 0.82;
        if (!primed) { gravity.x = g.x!; gravity.y = g.y!; gravity.z = g.z!; primed = true; }
        gravity.x = alpha * gravity.x + (1 - alpha) * g.x!;
        gravity.y = alpha * gravity.y + (1 - alpha) * g.y!;
        gravity.z = alpha * gravity.z + (1 - alpha) * g.z!;
        a = { x: g.x! - gravity.x, y: g.y! - gravity.y, z: g.z! - gravity.z };
      }
      const mag = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
      smooth = smooth * 0.6 + mag * 0.4;
      const now = performance.now();
      // Schudbeveiliging: zulke uitschieters horen niet bij lopen.
      if (mag > 14) { pending = []; walking = false; lastStep = now; return; }
      const threshold = SENSITIVITY[sensRef.current];
      if (!above && smooth > threshold) {
        above = true;
        const gap = now - lastStep;
        if (gap < 280) return;
        lastStep = now;
        if (gap > 2000) { walking = false; pending = []; }
        // Pas tellen na 4 ritmische stappen, zodat losse bewegingen niet meetellen.
        if (walking) stepRef.current();
        else {
          pending.push(now);
          if (pending.length >= 4) { walking = true; pending.forEach(() => stepRef.current()); pending = []; }
        }
      } else if (above && smooth < threshold * 0.55) above = false;
    };

    const wake = async () => {
      try { lock = await (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen') ?? null; if (stopped) await lock?.release(); }
      catch { /* wake lock niet toegestaan */ }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') { lastEvent = Date.now(); void wake(); }
    };
    const watchdog = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setWarning(Date.now() - lastEvent > 4000 ? 'Er komen geen bewegingssignalen binnen. Houd VYRA open met het scherm aan; op de achtergrond pauzeert de teller.' : '');
    }, 2000);

    window.addEventListener('devicemotion', onMotion);
    document.addEventListener('visibilitychange', onVisible);
    void wake();
    return () => {
      stopped = true;
      window.removeEventListener('devicemotion', onMotion);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(watchdog);
      void lock?.release().catch(() => {});
    };
  }, [active]);

  return { active, start, stop, sensitivity, setSensitivity, warning };
}
export type StepCounter = ReturnType<typeof useStepCounter>;
