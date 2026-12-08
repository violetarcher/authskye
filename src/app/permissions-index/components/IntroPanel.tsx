'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const CAPTIONS = [
  'A is connected to C through B (indirect path)',
  'Flattening...',
  'A → C precomputed (direct access)',
  'Nonstop flight — no layovers needed',
];

export function IntroPanel() {
  const [phase, setPhase] = useState(0);

  const goNext = () => setPhase((p) => Math.min(p + 1, 3));
  const goPrev = () => setPhase((p) => Math.max(p - 1, 0));

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10 py-12">
      <div className="max-w-2xl text-center">
        <h2 className="mb-3 text-3xl font-bold">FGA Permissions Index</h2>
        <p className="text-muted-foreground text-lg">
          Precompute permissions for instant verification of what users can access.
        </p>
      </div>

      <div className="relative h-48 w-full max-w-xl">
        <svg width="100%" height="100%" viewBox="0 0 580 180" className="absolute inset-0">
          <line x1="80" y1="90" x2="255" y2="90" stroke={phase >= 2 ? '#E5E7EB' : '#D1D5DB'} strokeWidth="3" opacity={phase >= 2 ? 0.3 : 1} />
          <line x1="325" y1="90" x2="500" y2="90" stroke={phase >= 2 ? '#E5E7EB' : '#D1D5DB'} strokeWidth="3" opacity={phase >= 2 ? 0.3 : 1} />
          {phase >= 2 && (
            <path d="M 80 90 Q 290 -10 500 90" fill="none" stroke="#22C55E" strokeWidth="4" strokeLinecap="round" />
          )}
        </svg>
        <div className="absolute flex h-16 w-16 items-center justify-center rounded-full bg-indigo-500 text-xl font-bold text-white" style={{ left: 44, top: 54 }}>A</div>
        <div
          className="absolute flex h-16 w-16 items-center justify-center rounded-full text-xl font-bold transition-all"
          style={{
            left: 254,
            top: 54,
            background: phase >= 2 ? '#E5E7EB' : '#F97316',
            color: phase >= 2 ? '#9CA3AF' : 'white',
            opacity: phase >= 2 ? 0.4 : 1,
          }}
        >B</div>
        <div className="absolute flex h-16 w-16 items-center justify-center rounded-full bg-pink-500 text-xl font-bold text-white" style={{ left: 464, top: 54 }}>C</div>
      </div>

      <p className={`min-h-7 text-center text-lg font-semibold ${phase >= 2 ? 'text-green-600' : 'text-muted-foreground'}`}>
        {CAPTIONS[phase]}
      </p>

      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={goPrev} disabled={phase === 0}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`h-2.5 w-2.5 rounded-full ${i === phase ? 'bg-indigo-500' : 'bg-gray-200'}`} />
          ))}
        </div>
        <Button variant="outline" size="icon" onClick={goNext} disabled={phase === 3}>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
