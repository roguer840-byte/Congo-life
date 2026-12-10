import { useRef, useState } from 'react';

interface TouchJoystickProps {
  moveRef: React.MutableRefObject<{ x: number; y: number }>;
}

export default function TouchJoystick({ moveRef }: TouchJoystickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeId = useRef<number | null>(null);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    moveRef.current = { x: dx / maxR, y: dy / maxR };
  };

  const reset = () => {
    activeId.current = null;
    setKnob({ x: 0, y: 0 });
    moveRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      ref={padRef}
      className="fixed bottom-24 left-5 z-20 w-28 h-28 rounded-full bg-slate-950/75 border border-white/20 flex items-center justify-center touch-none select-none"
      onPointerDown={(e) => {
        activeId.current = e.pointerId;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activeId.current === e.pointerId) {
          updateStick(e.clientX, e.clientY);
        }
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
    >
      <div
        className="w-11 h-11 rounded-full bg-amber-400 border-2 border-slate-900 shadow-lg pointer-events-none"
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );
}
