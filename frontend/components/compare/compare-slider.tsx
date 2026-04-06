"use client";

import { useState } from "react";

interface CompareSliderProps {
  before: string;
  after: string;
  beforeLabel: string;
  afterLabel: string;
}

export function CompareSlider({
  before,
  after,
  beforeLabel,
  afterLabel,
}: CompareSliderProps) {
  const [split, setSplit] = useState(56);

  return (
    <div className="space-y-4">
      <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-surface-low shadow-paper">
        <img
          alt={beforeLabel}
          className="h-full w-full object-cover"
          src={before}
        />

        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <img
            alt={afterLabel}
            className="h-full w-full object-cover"
            src={after}
          />
        </div>

        <div
          className="absolute inset-y-0 z-20"
          style={{ left: `${split}%` }}
        >
          <div className="relative h-full w-px bg-white/90 shadow-[0_0_16px_rgba(0,0,0,0.28)]">
            <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-primary shadow-paper">
              ⇆
            </div>
          </div>
        </div>

        <div className="absolute bottom-4 right-4 rounded-full bg-black/45 px-3 py-1 text-xs text-white backdrop-blur">
          {beforeLabel}
        </div>
        <div className="absolute bottom-4 left-4 rounded-full bg-primary/85 px-3 py-1 text-xs text-white backdrop-blur">
          {afterLabel}
        </div>
      </div>

      <input
        aria-label="השוואת תמונות"
        className="h-1 w-full cursor-ew-resize appearance-none rounded-full bg-outline-soft accent-primary"
        max={85}
        min={15}
        onChange={(event) => setSplit(Number(event.target.value))}
        type="range"
        value={split}
      />
    </div>
  );
}
