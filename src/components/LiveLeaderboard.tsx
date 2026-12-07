import { Trophy } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import React, { useMemo, useState } from 'react';
import { AWARD_ROLES, ROLE_MAP } from '../data/nominees';
import { Nominee, RoleFilter } from '../types/awards';

interface LiveLeaderboardProps {
  nominees: Nominee[];
  activeFilter: RoleFilter;
  isLiveConnected: boolean;
  votedNomineeIds: Set<string>;
  onSelectNominee: (nominee: Nominee) => void;
}

export function LiveLeaderboard({
  nominees,
  activeFilter,
  isLiveConnected,
  votedNomineeIds,
  onSelectNominee,
}: LiveLeaderboardProps) {
  const [boardView, setBoardView] = useState<'standings' | 'leaders'>('standings');
  const shouldReduceMotion = useReducedMotion();

  const sortedStandings = useMemo(() => {
    const pool =
      activeFilter === 'all'
        ? nominees
        : nominees.filter((item) => item.role === activeFilter);
    return [...pool].sort((a, b) => {
      if (b.votes !== a.votes) return b.votes - a.votes;
      return a.name.localeCompare(b.name);
    });
  }, [nominees, activeFilter]);

  const roleLeaders = useMemo(() => {
    return AWARD_ROLES.map((roleDef) => {
      const candidates = nominees
        .filter((n) => n.role === roleDef.id)
        .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
      return {
        role: roleDef,
        leader: candidates[0] ?? null,
        totalRoleVotes: candidates.reduce((sum, item) => sum + item.votes, 0),
      };
    });
  }, [nominees]);

  const totalVotesInView = useMemo(
    () => sortedStandings.reduce((sum, item) => sum + item.votes, 0),
    [sortedStandings],
  );

  const topCandidate = sortedStandings[0] ?? null;
  const maxVotes = Math.max(1, ...sortedStandings.map((item) => item.votes));

  return (
    <aside
      id="leaderboard"
      className="bg-[#0D1226] border border-white/[0.08] rounded-xl p-6 lg:sticky lg:top-6 flex flex-col gap-5"
    >
      {/* Broadcast Header & Real-Time Sync Indicator */}
      <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Live Leaderboard
          </h2>
          <p className="text-xs text-[#94A3B8] mt-1">
            {activeFilter === 'all'
              ? 'All roles · Real-time tally'
              : `${ROLE_MAP[activeFilter].fullTitle} · Real-time tally`}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#CBD5E1] whitespace-nowrap shrink-0 pt-1">
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full ${
              isLiveConnected ? 'bg-[#E5B85C]' : 'bg-[#475569]'
            }`}
          />
          <span>{isLiveConnected ? 'Live sync' : 'Connecting'}</span>
        </div>
      </div>

      {/* Segmented View Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#070914] border border-white/[0.08] rounded-lg">
        <button
          type="button"
          onClick={() => setBoardView('standings')}
          className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            boardView === 'standings'
              ? 'bg-[#E5B85C] text-[#070914]'
              : 'text-[#CBD5E1] hover:text-white'
          }`}
        >
          Rankings
        </button>
        <button
          type="button"
          onClick={() => setBoardView('leaders')}
          className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            boardView === 'leaders'
              ? 'bg-[#E5B85C] text-[#070914]'
              : 'text-[#CBD5E1] hover:text-white'
          }`}
        >
          Role Leaders
        </button>
      </div>

      {boardView === 'standings' ? (
        sortedStandings.length === 0 ? (
          <div className="bg-[#070914] border border-white/[0.08] rounded-lg p-5 text-center space-y-1.5">
            <p className="text-sm font-medium text-[#F8FAFC]">
              Leaderboard awaiting contestants
            </p>
            <p className="text-xs text-[#94A3B8]">
              Standings and the top candidate spotlight will go live as contestants enter.
            </p>
          </div>
        ) : (
          <>
            {/* Top Candidate Spotlight */}
            {topCandidate && (
              <div className="bg-[#070914] border border-[#E5B85C]/35 rounded-lg p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#E5B85C] font-medium">
                  <span className="flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Top Candidate</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#94A3B8]">
                    {totalVotesInView > 0
                      ? `${Math.round((topCandidate.votes / totalVotesInView) * 100)}% share`
                      : 'Awaiting votes'}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectNominee(topCandidate)}
                    className="font-display text-xl font-semibold text-[#F8FAFC] hover:text-[#E5B85C] transition-colors text-left truncate cursor-pointer"
                  >
                    {topCandidate.name}
                  </button>
                  <span className="font-mono text-lg font-semibold tabular-nums text-[#E5B85C] shrink-0">
                    {topCandidate.votes.toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8] mt-0.5 truncate">
                  {ROLE_MAP[topCandidate.role].fullTitle}
                </p>
              </div>
            )}

            {/* Ranked Real-Time List */}
            <ol className="flex flex-col divide-y divide-white/[0.06]">
              {sortedStandings.map((nominee, idx) => {
                const barPercent =
                  nominee.votes > 0
                    ? Math.max(6, Math.round((nominee.votes / maxVotes) * 100))
                    : 0;
                const isUserVote = votedNomineeIds.has(nominee.id);

                return (
                  <motion.li
                    key={nominee.id}
                    layout={!shouldReduceMotion}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="py-3 first:pt-1 last:pb-1"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectNominee(nominee)}
                      className="w-full text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E5B85C] rounded"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`font-mono text-xs font-semibold tabular-nums w-6 shrink-0 ${
                              idx === 0 ? 'text-[#E5B85C]' : 'text-[#64748B]'
                            }`}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-[#F8FAFC] group-hover:text-[#E5B85C] transition-colors truncate">
                                {nominee.name}
                              </span>
                              {isUserVote && (
                                <span className="text-[11px] font-medium text-[#E5B85C] shrink-0">
                                  · Your vote
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#94A3B8] truncate">
                              {ROLE_MAP[nominee.role].shortLabel}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#F8FAFC] shrink-0">
                          {nominee.votes.toLocaleString()}
                        </span>
                      </div>

                      {/* Proportional Score Bar */}
                      <div className="mt-2 ml-9 h-1 bg-[#070914] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            idx === 0 ? 'bg-[#E5B85C]' : 'bg-[#475569]'
                          }`}
                          style={{ width: `${barPercent}%` }}
                        />
                      </div>
                    </button>
                  </motion.li>
                );
              })}
            </ol>
          </>
        )
      ) : (
        <div className="flex flex-col divide-y divide-white/[0.06]">
          {roleLeaders.map(({ role, leader, totalRoleVotes }) => (
            <div key={role.id} className="py-3.5 first:pt-1 last:pb-1">
              <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                <span className="truncate">{role.fullTitle}</span>
                <span className="font-mono tabular-nums shrink-0">
                  {totalRoleVotes.toLocaleString()} total
                </span>
              </div>
              {leader ? (
                <button
                  type="button"
                  onClick={() => onSelectNominee(leader)}
                  className="mt-1.5 w-full flex items-baseline justify-between gap-3 text-left group cursor-pointer"
                >
                  <span className="font-display text-lg font-semibold text-[#F8FAFC] group-hover:text-[#E5B85C] transition-colors truncate">
                    {leader.name}
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#E5B85C] shrink-0">
                    {leader.votes.toLocaleString()} votes
                  </span>
                </button>
              ) : (
                <p className="mt-1 text-xs text-[#64748B]">No contestants yet</p>
              )}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
