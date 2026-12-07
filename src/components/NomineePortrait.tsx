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
    <div className="relative w-full h-full bg-[#0D1226] flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="w-20 h-20 rounded-full bg-[#141B38] border border-[#E5B85C]/40 flex items-center justify-center">
        <span className="font-display text-2xl font-semibold text-[#F8FAFC]">
          {initials || 'WI'}
        </span>
      </div>
      <span className="mt-3 text-xs text-[#94A3B8]">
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
    <article className="group flex flex-col bg-[#0D1226] border border-white/[0.08] rounded-xl overflow-hidden transition-colors duration-200 hover:border-[#E5B85C]/45">
      {/* Gallery-Grade 3:4 Portrait Container with Vote Button Directly on Picture */}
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
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#090C1A] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E5B85C] focus-visible:outline-offset-[-2px]"
      >
        {resolvedSrc && !imgFailed ? (
          <img
            src={resolvedSrc}
            alt={`${nominee.name} — ${roleInfo.fullTitle}`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <PortraitFallback name={nominee.name} role={nominee.role} />
        )}

        {/* Measured Contrast Scrim for Overlaid Controls */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#070914] via-[#070914]/35 to-transparent pointer-events-none"
        />

        {/* Editorial Rank Marker */}
        {typeof rank === 'number' && (
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#070914]/80 backdrop-blur-sm border border-[#E5B85C]/30">
            <span className="font-mono text-xs font-medium tabular-nums text-[#E5B85C]">
              #{String(rank).padStart(2, '0')}
            </span>
          </div>
        )}

        {/* Vote Action & Score Directly on the Portrait */}
        <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-semibold tabular-nums text-white">
                {nominee.votes.toLocaleString()}
              </span>
              <span className="text-xs text-[#CBD5E1] whitespace-nowrap">
                {nominee.votes === 1 ? 'vote' : 'votes'}
              </span>
            </div>
            <p className="text-xs text-[#CBD5E1] truncate max-w-[155px]">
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
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5B85C] cursor-pointer disabled:opacity-60 ${
              hasVoted
                ? 'bg-[#F8FAFC] text-[#070914] hover:bg-white'
                : 'bg-[#E5B85C] text-[#070914] hover:bg-[#F3CE7A]'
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

      {/* Clean Editorial Metadata Footer */}
      {!compact && (
        <div className="p-4 flex flex-col gap-1 border-t border-white/[0.06]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-semibold tracking-tight text-[#F8FAFC] truncate">
              {nominee.name}
            </h3>
            <RoleIcon className="w-4 h-4 text-[#E5B85C] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-xs text-[#CBD5E1] truncate">{roleInfo.fullTitle}</p>
          <p className="text-xs text-[#94A3B8] truncate">{nominee.instrument}</p>
        </div>
      )}
    </article>
  );
}
