import { ArrowRight, Check, ChevronLeft, Trophy, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AWARD_ROLES, ROLE_MAP } from '../data/nominees';
import { AwardRole, Nominee } from '../types/awards';
import { NomineePortrait } from './NomineePortrait';

interface QuickVoteGuideModalProps {
  isOpen: boolean;
  nominees: Nominee[];
  portraitMap: Map<string, string>;
  votedByRole: Partial<Record<AwardRole, string>>;
  votingNomineeId: string | null;
  onVote: (nominee: Nominee) => void;
  onSelectCategoryFilter: (role: AwardRole) => void;
  onClose: () => void;
}

export function QuickVoteGuideModal({
  isOpen,
  nominees,
  portraitMap,
  votedByRole,
  votingNomineeId,
  onVote,
  onSelectCategoryFilter,
  onClose,
}: QuickVoteGuideModalProps) {
  const [selectedRole, setSelectedRole] = useState<AwardRole | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedRole(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const roleCandidates = selectedRole
    ? nominees.filter((n) => n.role === selectedRole)
    : [];

  const votedCount = Object.keys(votedByRole).length;
  const nextOpenRole = AWARD_ROLES.find(
    (r) => r.id !== selectedRole && !votedByRole[r.id],
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070914]/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guided-vote-title"
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#0D1226] border border-white/[0.1] rounded-xl p-6 space-y-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            {selectedRole ? (
              <button
                type="button"
                onClick={() => setSelectedRole(null)}
                className="text-xs font-semibold text-[#E5B85C] hover:text-[#F3CE7A] inline-flex items-center gap-1 mb-2 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>All Categories</span>
              </button>
            ) : (
              <p className="text-xs font-medium text-[#E5B85C] mb-1">
                Guided Ballot · {votedCount} of {AWARD_ROLES.length} categories voted
              </p>
            )}
            <h2
              id="guided-vote-title"
              className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F8FAFC]"
            >
              {selectedRole
                ? ROLE_MAP[selectedRole].fullTitle
                : 'Which category would you like to vote in?'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              {selectedRole
                ? 'One vote in this category keeps results conflict-free. Click Vote on your chosen portrait.'
                : 'Pick a musician role below to jump straight to its contestants with zero category conflicts.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guided vote"
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!selectedRole ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {AWARD_ROLES.map((roleDef, index) => {
              const count = nominees.filter((n) => n.role === roleDef.id).length;
              const votedId = votedByRole[roleDef.id];
              const votedArtist = votedId
                ? nominees.find((n) => n.id === votedId)
                : null;

              return (
                <button
                  key={roleDef.id}
                  type="button"
                  onClick={() => {
                    setSelectedRole(roleDef.id);
                    onSelectCategoryFilter(roleDef.id);
                  }}
                  className="text-left p-5 rounded-xl bg-[#070914] border border-white/[0.08] hover:border-[#E5B85C]/60 transition-colors cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                      <span className="font-mono tabular-nums">
                        {String(index + 1).padStart(2, '0')} · {roleDef.discipline}
                      </span>
                      {votedArtist ? (
                        <span className="text-[#E5B85C] font-semibold inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Voted</span>
                        </span>
                      ) : (
                        <span>Open</span>
                      )}
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#F8FAFC] mt-2">
                      {roleDef.fullTitle}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.08] text-xs">
                    <span className="text-[#CBD5E1] truncate">
                      {votedArtist
                        ? `Your vote: ${votedArtist.name}`
                        : count > 0
                          ? `${count} ${count === 1 ? 'contestant' : 'contestants'} ready`
                          : 'Waiting for contestants'}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#E5B85C] shrink-0" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-5">
            {roleCandidates.length === 0 ? (
              <div className="bg-[#070914] border border-white/[0.08] rounded-xl p-8 text-center space-y-2">
                <p className="font-display text-lg font-semibold text-[#F8FAFC]">
                  No contestants in this category yet
                </p>
                <p className="text-xs text-[#94A3B8]">
                  Musicians can sign in via Contestant Login to join {ROLE_MAP[selectedRole].fullTitle}.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {roleCandidates.map((nominee, idx) => (
                  <NomineePortrait
                    key={nominee.id}
                    nominee={nominee}
                    portraitSrc={portraitMap.get(nominee.id)}
                    rank={idx + 1}
                    hasVoted={votedByRole[selectedRole] === nominee.id}
                    isVoting={votingNomineeId === nominee.id}
                    canVoteDirectly={true}
                    onVote={onVote}
                    onInspect={() => {}}
                  />
                ))}
              </div>
            )}

            <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <a
                href="#leaderboard"
                onClick={onClose}
                className="text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] inline-flex items-center gap-1.5"
              >
                <Trophy className="w-3.5 h-3.5 text-[#E5B85C]" aria-hidden="true" />
                <span>View Live Leaderboard</span>
              </a>

              {nextOpenRole ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole(nextOpenRole.id);
                    onSelectCategoryFilter(nextOpenRole.id);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#E5B85C] text-[#070914] hover:bg-[#F3CE7A] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Next: {nextOpenRole.shortLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#E5B85C] text-[#070914] hover:bg-[#F3CE7A] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Done Voting
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
