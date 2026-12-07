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
      className="bg-[#13194D] border border-[#252D6B] rounded-2xl p-5 lg:sticky lg:top-6 flex flex-col gap-5 shadow-xl shadow-black/25"
    >
      {/* Header & Honest Live Connection Telemetry */}
      <div className="flex items-start justify-between gap-4 border-b border-[#252D6B] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Live Leaderboard
          </h2>
          <p className="text-xs text-[#CBD5E1] mt-1">
            {activeFilter === 'all'
              ? 'All roles · Instant sync'
              : `${ROLE_MAP[activeFilter].fullTitle} · Instant sync`}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#CBD5E1] whitespace-nowrap shrink-0 pt-1">
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full ${
              isLiveConnected ? 'bg-[#FBBF24]' : 'bg-[#64748B]'
            }`}
          />
          <span>{isLiveConnected ? 'Live sync' : 'Connecting'}</span>
        </div>
      </div>

      {/* View Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#0A0E2E] border border-[#252D6B] rounded-xl">
        <button
          type="button"
          onClick={() => setBoardView('standings')}
          className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            boardView === 'standings'
              ? 'bg-[#2563EB] text-white'
              : 'text-[#CBD5E1] hover:text-white'
          }`}
        >
          Rankings
        </button>
        <button
          type="button"
          onClick={() => setBoardView('leaders')}
          className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            boardView === 'leaders'
              ? 'bg-[#2563EB] text-white'
              : 'text-[#CBD5E1] hover:text-white'
          }`}
        >
          Role Leaders
        </button>
      </div>

      {boardView === 'standings' ? (
        sortedStandings.length === 0 ? (
          <div className="bg-[#0A0E2E] border border-[#252D6B] rounded-xl p-5 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#F8FAFC]">
              Leaderboard awaiting contestants
            </p>
            <p className="text-xs text-[#CBD5E1]">
              Top candidates and live rankings will appear here as soon as contestants join.
            </p>
          </div>
        ) : (
          <>
            {/* Top Candidate Highlight */}
            {topCandidate && (
              <div className="bg-gradient-to-br from-[#1B2466] to-[#0E133A] border border-[#FBBF24]/40 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#FBBF24] font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Top Candidate</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#CBD5E1]">
                    {totalVotesInView > 0
                      ? `${Math.round((topCandidate.votes / totalVotesInView) * 100)}% share`
                      : 'Awaiting votes'}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectNominee(topCandidate)}
                    className="font-display text-xl font-bold text-[#F8FAFC] hover:text-[#FBBF24] transition-colors text-left truncate cursor-pointer"
                  >
                    {topCandidate.name}
                  </button>
                  <span className="font-mono text-lg font-bold tabular-nums text-[#FBBF24] shrink-0">
                    {topCandidate.votes.toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-[#CBD5E1] mt-0.5 truncate">
                  {ROLE_MAP[topCandidate.role].fullTitle}
                </p>
              </div>
            )}

            {/* Ranked Real-Time List */}
            <ol className="flex flex-col divide-y divide-[#252D6B]">
              {sortedStandings.map((nominee, idx) => {
                const barPercent =
                  nominee.votes > 0
                    ? Math.max(8, Math.round((nominee.votes / maxVotes) * 100))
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
                      className="w-full text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24] rounded"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`font-mono text-xs font-bold tabular-nums w-6 shrink-0 ${
                              idx === 0 ? 'text-[#FBBF24]' : 'text-[#94A3B8]'
                            }`}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-[#F8FAFC] group-hover:text-[#FBBF24] transition-colors truncate">
                                {nominee.name}
                              </span>
                              {isUserVote && (
                                <span className="text-[11px] font-medium text-[#FBBF24] shrink-0">
                                  · Your vote
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#94A3B8] truncate">
                              {ROLE_MAP[nominee.role].shortLabel}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-bold tabular-nums text-[#F8FAFC] shrink-0">
                          {nominee.votes.toLocaleString()}
                        </span>
                      </div>

                      {/* Proportional Score Bar */}
                      <div className="mt-2 ml-9 h-1.5 bg-[#0A0E2E] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            idx === 0
                              ? 'bg-gradient-to-r from-[#F59E0B] to-[#FBBF24]'
                              : 'bg-gradient-to-r from-[#2563EB] to-[#60A5FA]'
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
        <div className="flex flex-col divide-y divide-[#252D6B]">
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
                  <span className="font-display text-lg font-bold text-[#F8FAFC] group-hover:text-[#FBBF24] transition-colors truncate">
                    {leader.name}
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#FBBF24] shrink-0">
                    {leader.votes.toLocaleString()} votes
                  </span>
                </button>
              ) : (
                <p className="mt-1 text-xs text-[#94A3B8]">No contestants yet</p>
              )}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
