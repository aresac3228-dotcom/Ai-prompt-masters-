import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { MeaningStatus } from '../types';

interface MeaningMeterProps {
  score: number;
  status: MeaningStatus;
  label: string;
}

export function MeaningMeter({ score, status, label }: MeaningMeterProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  const tone =
    status === 'strong'
      ? {
          bar: 'bg-[#047857]',
          text: 'text-[#065F46]',
          surface: 'bg-[#ECFDF5] border-[#A7F3D0]',
          Icon: CheckCircle2,
          zoneNote: '80%–100%: Clear and well-structured',
        }
      : status === 'acceptable'
        ? {
            bar: 'bg-[#B45309]',
            text: 'text-[#92400E]',
            surface: 'bg-[#FFFBEB] border-[#FDE68A]',
            Icon: Info,
            zoneNote: '60%–79%: Meaning is good enough to work — correction recommended',
          }
        : {
            bar: 'bg-[#B91C1C]',
            text: 'text-[#991B1B]',
            surface: 'bg-[#FEF2F2] border-[#FECACA]',
            Icon: AlertCircle,
            zoneNote: 'Below 60%: Let us add a few missing details together',
          };

  const { Icon } = tone;

  return (
    <div className={`rounded-xl border p-5 ${tone.surface}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon className={`h-5 w-5 shrink-0 ${tone.text}`} aria-hidden="true" />
          <span className={`text-base font-semibold ${tone.text}`}>{label}</span>
        </div>
        <span className={`font-mono text-2xl font-medium tabular-nums ${tone.text}`}>
          {clamped}%
          <span className="ml-1.5 font-sans text-xs font-normal text-[#475569]">meaning match</span>
        </span>
      </div>

      {/* Horizontal ruler clearly marking the 60% acceptable threshold and 80% strong zone */}
      <div className="relative mt-4">
        <div className="relative h-3 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-[#CBD5E1]/70">
          {/* Subtle guide shading for 60-79% acceptable zone */}
          <div
            className="absolute inset-y-0 bg-[#FDE68A]/35"
            style={{ left: '60%', width: '20%' }}
            aria-hidden="true"
          />
          <div
            className={`absolute inset-y-0 left-0 w-full origin-left rounded-full transition-transform duration-300 ${tone.bar}`}
            style={{
              transform: `scaleX(${clamped / 100})`,
            }}
          />
          {/* Threshold ticks */}
          <div
            className="absolute inset-y-0 w-px bg-[#64748B]/70"
            style={{ left: '60%' }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-y-0 w-px bg-[#64748B]/70"
            style={{ left: '80%' }}
            aria-hidden="true"
          />
        </div>

        <div className="relative mt-2 h-4 font-mono text-[11px] text-[#475569] tabular-nums">
          <span className="absolute left-0">0%</span>
          <span className="absolute -translate-x-1/2" style={{ left: '60%' }}>
            60% Okay
          </span>
          <span className="absolute -translate-x-1/2" style={{ left: '80%' }}>
            80% Strong
          </span>
          <span className="absolute right-0">100%</span>
        </div>
      </div>

      <p className="mt-3 text-xs text-[#475569]">{tone.zoneNote}</p>
    </div>
  );
}
