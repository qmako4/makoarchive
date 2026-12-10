import type { QualityTier } from '../types';
import { CameraIcon, CheckIcon } from './Icons';

const TIER_STYLE: Record<QualityTier, string> = {
  '1:1': 'bg-ink text-paper dark:bg-paper dark:text-ink',
  TOP: 'border border-ink/80 text-ink dark:border-paper/80 dark:text-paper',
  STANDARD: 'border border-black/15 text-black/70 dark:border-white/20 dark:text-white/70',
  BUDGET: 'bg-black/[0.05] text-black/55 dark:bg-white/[0.08] dark:text-white/60',
};

export function TierBadge({ tier, size = 'sm' }: { tier: QualityTier; size?: 'sm' | 'md' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold uppercase tracking-label ${
        size === 'md' ? 'px-3 py-1 text-[11px]' : 'px-2 py-[3px] text-[9.5px]'
      } ${TIER_STYLE[tier]}`}
    >
      {tier}
    </span>
  );
}

export function QcCornerBadge({ count }: { count: number }) {
  return (
    <span
      className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-qc px-2 py-1 text-[10px] font-semibold tracking-wide text-white shadow-sm"
      title={`${count} verified QC photos`}
    >
      <CameraIcon width={12} height={12} strokeWidth={2} />
      QC
    </span>
  );
}

export function QcVerifiedPill() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-qc/10 px-3 py-1 text-[11px] font-semibold text-qc dark:bg-emerald-400/10 dark:text-emerald-300">
      <CheckIcon width={12} height={12} strokeWidth={2.4} />
      QC Verified
    </span>
  );
}
