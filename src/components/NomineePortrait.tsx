import { Check, Disc3, Drum, Guitar, Mic2, ThumbsUp } from 'lucide-react';
import React, { useState } from 'react';
import { ROLE_MAP } from '../data/nominees';
import { Nominee } from '../types/awards';

interface NomineePortraitProps {
  nominee: Nominee;
  portraitSrc?: string;
  rank?: number;
  hasVoted: boolean;
  isVoting: boolean;
  canVoteDirectly: boolean;
  onVote: (nominee: Nominee) => void;
  onInspect: (nominee: Nominee) => void;
  compact?: boolean;
}

function PortraitFallback({ name, role }: { name: string; role: Nominee['role'] }) {
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative w-full h-full bg-[#0F1440] flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="w-20 h-20 rounded-full bg-[#1A215C] border-2 border-[#FBBF24]/50 flex items-center justify-center">
        <span className="font-display text-2xl font-bold text-[#F8FAFC]">
          {initials || 'CH'}
        </span>
      </div>
      <span className="mt-2 text-xs text-[#CBD5E1]">
        {ROLE_MAP[role].shortLabel}
      </span>
    </div>
  );
}

export function NomineePortrait({
  nominee,
  portraitSrc,
  rank,
  hasVoted,
  isVoting,
  onVote,
  onInspect,
  compact = false,
}: NomineePortraitProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const roleInfo = ROLE_MAP[nominee.role];

  const resolvedSrc =
    portraitSrc ??
    (nominee.imageKey.startsWith('https://') || nominee.imageKey.startsWith('/')
      ? nominee.imageKey
      : '');

  const RoleIcon =
    nominee.role === 'drummer'
      ? Drum
      : nominee.role === 'bass_guitarist'
        ? Guitar
        : nominee.role === 'female_musician'
          ? Disc3
          : Mic2;

  return (
    <article className="group flex flex-col bg-[#13194D] border border-[#252D6B] rounded-2xl p-4 transition-all duration-200 hover:border-[#FBBF24]/60 hover:-translate-y-0.5">
      {/* Fun Golden Hexagon Framed Portrait Stage with Vote Button Directly on the Picture */}
      <div
        onClick={() => onInspect(nominee)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onInspect(nominee);
          }
        }}
        aria-label={`View profile for ${nominee.name}`}
        className="relative aspect-[3/4] w-full flex items-center justify-center rounded-xl bg-gradient-to-b from-[#1A2264] to-[#0D1136] overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
      >
        {/* Subtle radial spotlight behind the hexagon frame */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(251,191,36,0.22),transparent_68%)] pointer-events-none"
        />

        {/* Golden Hexagon Outer Rim */}
        <div className="relative w-[84%] aspect-[3/4] p-[3px] hex-frame bg-gradient-to-b from-[#FDE68A] via-[#F59E0B] to-[#B45309] shadow-lg transition-transform duration-300 ease-out group-hover:scale-[1.03]">
          <div className="w-full h-full hex-frame overflow-hidden bg-[#0F1440]">
            {resolvedSrc && !imgFailed ? (
              <img
                src={resolvedSrc}
                alt={`${nominee.name} — ${roleInfo.fullTitle}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <PortraitFallback name={nominee.name} role={nominee.role} />
            )}
          </div>
        </div>

        {/* Measured Scrim Over Bottom Edge for High-Contrast Vote Overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#090C28] via-[#090C28]/80 to-transparent pointer-events-none"
        />

        {/* Rank Marker Top-Left */}
        {typeof rank === 'number' && (
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-[#090C28]/85 border border-[#FBBF24]/30">
            <span className="font-mono text-xs font-semibold tabular-nums text-[#FBBF24]">
              #{rank}
            </span>
          </div>
        )}

        {/* Vote Button + Live Score Directly on the Picture */}
        <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-bold tabular-nums text-white">
                {nominee.votes.toLocaleString()}
              </span>
              <span className="text-xs text-[#CBD5E1] whitespace-nowrap">
                {nominee.votes === 1 ? 'vote' : 'votes'}
              </span>
            </div>
            <p className="text-[11px] text-[#94A3B8] truncate max-w-[140px]">
              {roleInfo.shortLabel}
            </p>
          </div>

          <button
            type="button"
            disabled={isVoting}
            onClick={(e) => {
              e.stopPropagation();
              onVote(nominee);
            }}
            aria-label={
              hasVoted
                ? `Already voted for ${nominee.name}`
                : `Vote for ${nominee.name}`
            }
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] cursor-pointer disabled:opacity-60 ${
              hasVoted
                ? 'bg-[#FBBF24] text-[#0A0E2E] hover:bg-[#FCD34D]'
                : 'bg-[#2563EB] text-white hover:bg-[#3B82F6] shadow-md shadow-[#2563EB]/30'
            }`}
          >
            {hasVoted ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Voted</span>
              </>
            ) : (
              <>
                <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isVoting ? 'Saving…' : 'Vote'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Clean Zero-Pill Metadata Footer */}
      {!compact && (
        <div className="pt-4 px-1 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-bold tracking-tight text-[#F8FAFC] truncate">
              {nominee.name}
            </h3>
            <RoleIcon className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
          </div>
          <div className="flex items-center gap-2 text-xs text-[#CBD5E1] truncate">
            <span className="truncate">{roleInfo.fullTitle}</span>
          </div>
          <p className="text-xs text-[#94A3B8] truncate">{nominee.instrument}</p>
        </div>
      )}
    </article>
  );
}
