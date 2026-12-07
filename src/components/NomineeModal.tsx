import { X } from 'lucide-react';
import React, { useEffect } from 'react';
import { ROLE_MAP } from '../data/nominees';
import { Nominee } from '../types/awards';
import { NomineePortrait } from './NomineePortrait';

interface NomineeModalProps {
  nominee: Nominee | null;
  portraitSrc?: string;
  rank?: number;
  hasVoted: boolean;
  isVoting: boolean;
  onVote: (nominee: Nominee) => void;
  onClose: () => void;
}

export function NomineeModal({
  nominee,
  portraitSrc,
  rank,
  hasVoted,
  isVoting,
  onVote,
  onClose,
}: NomineeModalProps) {
  useEffect(() => {
    if (!nominee) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nominee, onClose]);

  if (!nominee) return null;

  const roleInfo = ROLE_MAP[nominee.role];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070914]/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="nominee-modal-title"
    >
      <div
        className="w-full max-w-2xl bg-[#0D1226] border border-white/[0.1] rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#070914] p-4 flex items-center justify-center border-b sm:border-b-0 sm:border-r border-white/[0.08]">
          <div className="w-full">
            <NomineePortrait
              nominee={nominee}
              portraitSrc={portraitSrc}
              rank={rank}
              hasVoted={hasVoted}
              isVoting={isVoting}
              canVoteDirectly={true}
              onVote={onVote}
              onInspect={() => {}}
              compact
            />
          </div>
        </div>

        <div className="p-6 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <p className="text-xs font-semibold text-[#E5B85C]">
                {roleInfo.fullTitle}
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h2
              id="nominee-modal-title"
              className="font-display text-3xl font-semibold tracking-tight text-[#F8FAFC] mt-2"
            >
              {nominee.name}
            </h2>
            <p className="text-sm text-[#CBD5E1] mt-1">{nominee.instrument}</p>

            <div className="my-5 border-t border-white/[0.08]" />

            <p className="text-sm text-[#CBD5E1] leading-relaxed">{nominee.bio}</p>
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-4">
            <div>
              <span className="block text-xs text-[#94A3B8]">Current Score</span>
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#F8FAFC]">
                {nominee.votes.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              disabled={isVoting}
              onClick={() => onVote(nominee)}
              className={`min-h-[42px] px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
                hasVoted
                  ? 'bg-[#F8FAFC] text-[#070914] hover:bg-white'
                  : 'bg-[#E5B85C] text-[#070914] hover:bg-[#F3CE7A]'
              }`}
            >
              {hasVoted ? 'Voted' : isVoting ? 'Voting…' : 'Vote'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
