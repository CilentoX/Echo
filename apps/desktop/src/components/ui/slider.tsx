import { useCallback, useRef, useState } from "react";

interface SliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  className?: string;
  label?: string;
  showValue?: boolean;
}

/**
 * Slider compacto para painéis de acesso rápido.
 * Track h-1.5, thumb w-3 h-3, valor numérico inline opcional.
 */
export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  className = "",
  label,
  showValue = true,
}: SliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  const updateFromEvent = useCallback(
    (clientX: number) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const raw = min + ratio * (max - min);
      const stepped = Math.round(raw / step) * step;
      onChange(Math.max(min, Math.min(max, stepped)));
    },
    [min, max, step, onChange],
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    updateFromEvent(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    updateFromEvent(e.clientX);
  };

  const handlePointerUp = () => setIsDragging(false);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {label && (
        <span className="text-[10px] text-mut font-medium w-16 shrink-0 truncate">{label}</span>
      )}
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative flex-1 h-4 flex items-center cursor-pointer touch-none select-none"
        role="slider"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-label={label ?? "Slider"}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            onChange(Math.min(max, value + step));
          } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            onChange(Math.max(min, value - step));
          }
        }}
      >
        {/* Track */}
        <div className="absolute inset-x-0 h-1.5 rounded-full bg-white/[0.08]" />
        {/* Fill */}
        <div
          className="absolute left-0 h-1.5 rounded-full bg-acc transition-all duration-75"
          style={{ width: `${pct}%` }}
        />
        {/* Thumb */}
        <div
          className={`absolute h-3 w-3 rounded-full bg-acc shadow-sm border border-bg transition-transform duration-75 ${
            isDragging ? "scale-125" : ""
          }`}
          style={{ left: `calc(${pct}% - 6px)` }}
        />
      </div>
      {showValue && (
        <span className="text-[10px] font-mono tabular-nums text-mut w-7 text-right shrink-0">
          {value}
        </span>
      )}
    </div>
  );
}
