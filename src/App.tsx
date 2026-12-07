import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowDownRight,
  Award,
  Compass,
  Disc3,
  Drum,
  Guitar,
  Mic2,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ContestantModal } from './components/ContestantModal';
import { LiveLeaderboard } from './components/LiveLeaderboard';
import { NomineeModal } from './components/NomineeModal';
import { NomineePortrait } from './components/NomineePortrait';
import { QuickVoteGuideModal } from './components/QuickVoteGuideModal';
import { ADMIN_EMAIL, AWARD_ROLES, ROLE_MAP } from './data/nominees';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { castPublicVote } from './services/ballotService';
import { AwardRole, Nominee, RoleFilter } from './types/awards';

const LOCAL_ROLE_VOTES_KEY = 'cadence_honours_votes_by_role_v1';

function readLocalRoleVotes(): Partial<Record<AwardRole, string>> {
  try {
    const raw = window.localStorage.getItem(LOCAL_ROLE_VOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const validRoles: AwardRole[] = [
      'male_musician',
      'female_musician',
      'drummer',
      'bass_guitarist',
    ];
    const clean: Partial<Record<AwardRole, string>> = {};
    for (const role of validRoles) {
      const val = (parsed as Record<string, unknown>)[role];
      if (typeof val === 'string' && val.length > 0) {
        clean[role] = val;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [nominees, setNominees] = useState<Nominee[]>([]);
  const [nomineesLoaded, setNomineesLoaded] = useState(false);
  const [portraitMap, setPortraitMap] = useState<Map<string, string>>(new Map());
  const [isLiveConnected, setIsLiveConnected] = useState(false);

  const [votedByRole, setVotedByRole] = useState<Partial<Record<AwardRole, string>>>(() =>
    readLocalRoleVotes(),
  );
  const [activeFilter, setActiveFilter] = useState<RoleFilter>('all');
  const [votingNomineeId, setVotingNomineeId] = useState<string | null>(null);
  const [selectedNomineeId, setSelectedNomineeId] = useState<string | null>(null);
  const [isContestantModalOpen, setIsContestantModalOpen] = useState(false);
  const [isQuickGuideOpen, setIsQuickGuideOpen] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [trophyImgFailed, setTrophyImgFailed] = useState(false);

  const isAdmin =
    Boolean(user?.emailVerified) && user?.email === ADMIN_EMAIL;

  useEffect(() => {
    if (!statusToast) return;
    const timer = window.setTimeout(() => setStatusToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [statusToast]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        LOCAL_ROLE_VOTES_KEY,
        JSON.stringify(votedByRole),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [votedByRole]);

  // Contestant-only auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return unsubscribe;
  }, []);

  // Real-time Contestants listener
  useEffect(() => {
    const path = 'nominees';
    const nomineesQuery = query(
      collection(db, path),
      where('isActive', '==', true),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      nomineesQuery,
      (snapshot) => {
        const items: Nominee[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: String(data.ownerId ?? ''),
            name: String(data.name ?? ''),
            role: data.role as AwardRole,
            instrument: String(data.instrument ?? ''),
            bio: String(data.bio ?? ''),
            imageKey: String(data.imageKey ?? ''),
            votes: typeof data.votes === 'number' ? data.votes : 0,
            isActive: Boolean(data.isActive),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        setNominees(items);
        setNomineesLoaded(true);
        setIsLiveConnected(true);
      },
      (error) => {
        setIsLiveConnected(false);
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, []);

  // Real-time Uploaded Portraits listener
  useEffect(() => {
    const path = 'nomineePortraits';
    const portraitsQuery = query(
      collection(db, path),
      where('isActive', '==', true),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      portraitsQuery,
      (snapshot) => {
        const nextMap = new Map<string, string>();
        for (const docSnap of snapshot.docs) {
          const data = docSnap.data();
          if (typeof data.imageData === 'string' && data.imageData.length > 0) {
            nextMap.set(docSnap.id, data.imageData);
          }
        }
        setPortraitMap(nextMap);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, []);

  const displayNominees: Nominee[] = useMemo(() => {
    return [...nominees].sort((a, b) => {
      if (b.votes !== a.votes) return b.votes - a.votes;
      return a.name.localeCompare(b.name);
    });
  }, [nominees]);

  const myContestantEntry = useMemo(() => {
    if (!user?.uid) return null;
    return displayNominees.find((n) => n.ownerId === user.uid) ?? null;
  }, [displayNominees, user?.uid]);

  const votedNomineeIds = useMemo(
    () => new Set(Object.values(votedByRole).filter((v): v is string => Boolean(v))),
    [votedByRole],
  );

  const overallRankMap = useMemo(() => {
    const map = new Map<string, number>();
    displayNominees.forEach((item, index) => {
      map.set(item.id, index + 1);
    });
    return map;
  }, [displayNominees]);

  const filteredNominees = useMemo(() => {
    if (activeFilter === 'all') return displayNominees;
    return displayNominees.filter((n) => n.role === activeFilter);
  }, [displayNominees, activeFilter]);

  const topOverallCandidate = displayNominees[0] ?? null;

  const totalCastVotes = useMemo(
    () => displayNominees.reduce((sum, n) => sum + n.votes, 0),
    [displayNominees],
  );

  const selectedNominee = useMemo(
    () => displayNominees.find((n) => n.id === selectedNomineeId) ?? null,
    [displayNominees, selectedNomineeId],
  );

  const resolvePortraitSrc = useCallback(
    (nominee: Nominee): string | undefined => {
      if (nominee.imageKey.startsWith('portrait:')) {
        return portraitMap.get(nominee.id);
      }
      if (nominee.imageKey.startsWith('https://')) {
        return nominee.imageKey;
      }
      return undefined;
    },
    [portraitMap],
  );

  // Login-free public voting handler
  const handlePublicVote = useCallback(
    async (nominee: Nominee) => {
      const existingVoteForRole = votedByRole[nominee.role];
      const roleLabel = ROLE_MAP[nominee.role].shortLabel;

      if (existingVoteForRole === nominee.id) {
        setStatusToast(`You already voted for ${nominee.name} in ${roleLabel}.`);
        return;
      }

      if (existingVoteForRole && existingVoteForRole !== nominee.id) {
        const prevNominee = displayNominees.find((n) => n.id === existingVoteForRole);
        setStatusToast(
          `Already voted for ${prevNominee?.name ?? 'another contestant'} in ${roleLabel}. Try another category.`,
        );
        return;
      }

      setVotingNomineeId(nominee.id);
      try {
        await castPublicVote(nominee);
        setVotedByRole((prev) => ({
          ...prev,
          [nominee.role]: nominee.id,
        }));
        setStatusToast(`Vote added for ${nominee.name} (${roleLabel}).`);
      } finally {
        setVotingNomineeId(null);
      }
    },
    [displayNominees, votedByRole],
  );

  // Contestant-only Google Sign-In
  const handleContestantAccountAction = useCallback(async () => {
    setAuthError(null);
    if (user) {
      setIsContestantModalOpen(true);
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
      setIsContestantModalOpen(true);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Sign-in could not complete.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(
          'Please allow the Google sign-in window to access your contestant account.',
        );
      }
    }
  }, [user]);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setIsContestantModalOpen(false);
    setStatusToast('Signed out of contestant account.');
  }, []);

  return (
    <div className="min-h-screen bg-[#070914] text-[#F8FAFC] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#070914]/90 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-semibold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            Worshipers Impact
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-[#CBD5E1]"
          >
            <a
              href="#categories"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Categories
            </a>
            <a
              href="#nominees"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Contestants
            </a>
            <a
              href="#leaderboard"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Leaderboard
            </a>
            <a
              href="#rules"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Protocol
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleContestantAccountAction}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg bg-[#0D1226] border border-[#E5B85C]/50 text-[#F8FAFC] hover:bg-[#E5B85C] hover:text-[#070914] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{user ? 'Contestant Account' : 'Contestant Login'}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Cinematic Full-Bleed Concert Stage Hero */}
        <section className="relative overflow-hidden border-b border-white/[0.08]">
          {!heroImgFailed && (
            <img
              src="/src/assets/images/hero_concert_stage_1796687213913.jpg"
              alt="Grand evening concert auditorium and awards stage illuminated with warm golden spotlights"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
            />
          )}

          {/* Measured Multi-Stop Contrast Scrim */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#070914] via-[#070914]/90 to-[#070914]/65"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#070914] via-transparent to-[#070914]/60"
          />

          <div className="relative max-w-[1280px] mx-auto px-6 pt-12 pb-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Left Editorial Broadcast Column */}
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#E5B85C]">
                  2026 Edition · Official Live Ballot
                </p>

                <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight text-[#F8FAFC] mt-4 leading-[1.05] [text-wrap:balance] max-w-2xl">
                  Worshipers Impact Concert and Award Night
                </h1>

                <p className="text-base text-[#CBD5E1] mt-5 leading-relaxed max-w-xl">
                  {displayNominees.length > 0
                    ? 'No voter account required. Tap Vote directly on any contestant’s 3:4 portrait to record your ballot and watch the live tally update across all active screens.'
                    : 'Musicians sign in with a contestant account to upload their portrait, stage name, award category, instrument, and bio. Fans cast login-free votes directly on each portrait.'}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  {displayNominees.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsQuickGuideOpen(true)}
                        className="min-h-[44px] px-6 py-3 rounded-lg bg-[#E5B85C] text-[#070914] hover:bg-[#F3CE7A] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <Compass className="w-4 h-4" aria-hidden="true" />
                        <span>Start Guided Vote</span>
                      </button>
                      <a
                        href="#nominees"
                        className="min-h-[44px] px-5 py-3 rounded-lg border border-white/20 bg-[#0D1226]/70 backdrop-blur-sm text-[#F8FAFC] hover:border-[#E5B85C] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                      >
                        <span>Browse Contestants</span>
                        <ArrowDownRight className="w-4 h-4 text-[#E5B85C]" aria-hidden="true" />
                      </a>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleContestantAccountAction}
                        className="min-h-[44px] px-6 py-3 rounded-lg bg-[#E5B85C] text-[#070914] hover:bg-[#F3CE7A] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {user ? 'Open Contestant Profile' : 'Contestant Sign In & Join'}
                        </span>
                      </button>
                      <a
                        href="#categories"
                        className="min-h-[44px] px-5 py-3 rounded-lg border border-white/20 bg-[#0D1226]/70 backdrop-blur-sm text-[#F8FAFC] hover:border-[#E5B85C] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                      >
                        <span>Explore Categories</span>
                        <ArrowDownRight className="w-4 h-4 text-[#E5B85C]" aria-hidden="true" />
                      </a>
                    </>
                  )}
                </div>
              </div>

              {/* Right Focal Stage: Live #1 Candidate OR Official Trophy Showcase */}
              <div className="lg:col-span-5">
                {topOverallCandidate ? (
                  <div className="bg-[#0D1226]/90 backdrop-blur-md border border-[#E5B85C]/35 rounded-xl p-5 shadow-2xl">
                    <div className="flex items-center justify-between gap-3 mb-3.5 pb-3 border-b border-white/[0.08]">
                      <span className="text-xs font-semibold text-[#E5B85C] tracking-wide uppercase">
                        Top Candidate Overall
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[#CBD5E1]">
                        #01 · {topOverallCandidate.votes.toLocaleString()} votes
                      </span>
                    </div>
                    <NomineePortrait
                      nominee={topOverallCandidate}
                      portraitSrc={resolvePortraitSrc(topOverallCandidate)}
                      rank={1}
                      hasVoted={votedNomineeIds.has(topOverallCandidate.id)}
                      isVoting={votingNomineeId === topOverallCandidate.id}
                      canVoteDirectly={true}
                      onVote={handlePublicVote}
                      onInspect={(n) => setSelectedNomineeId(n.id)}
                    />
                  </div>
                ) : (
                  <div className="bg-[#0D1226]/90 backdrop-blur-md border border-white/[0.1] rounded-xl overflow-hidden shadow-2xl">
                    <div className="relative aspect-[4/3] w-full bg-[#090C1A] overflow-hidden">
                      {!trophyImgFailed ? (
                        <img
                          src="/src/assets/images/stage_awards_trophy_1796687212952.jpg"
                          alt="Sculpted brushed-gold Worshipers Impact award trophy beside a stage condenser microphone"
                          referrerPolicy="no-referrer"
                          onError={() => setTrophyImgFailed(true)}
                          className="w-full h-full object-cover object-center"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#090C1A]">
                          <Award className="w-12 h-12 text-[#E5B85C]" aria-hidden="true" />
                        </div>
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#0D1226] via-[#0D1226]/30 to-transparent"
                      />
                      <div className="absolute bottom-4 inset-x-5 flex items-end justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-[#E5B85C]">
                            Registration Open · Live Tally Ready
                          </p>
                          <h2 className="font-display text-2xl font-semibold text-[#F8FAFC] mt-0.5">
                            Stage Open for Contestants
                          </h2>
                        </div>
                      </div>
                    </div>

                    <div className="p-5 space-y-4">
                      <p className="text-sm text-[#CBD5E1] leading-relaxed">
                        Sign in with your contestant account to publish your 3:4 studio portrait,
                        instrument role, and artist bio before voting opens for your category.
                      </p>
                      <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-3">
                        <span className="text-xs text-[#94A3B8]">
                          Auto-cropped 3:4 portraits
                        </span>
                        <button
                          type="button"
                          onClick={handleContestantAccountAction}
                          className="text-xs font-semibold text-[#E5B85C] hover:text-[#F3CE7A] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{user ? 'Manage Profile' : 'Enter Ballot'}</span>
                          <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 4-Column Architectural Metrics Ribbon */}
            <div className="mt-10 pt-8 border-t border-white/[0.08] grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <span className="block text-xs text-[#94A3B8]">Total Votes Cast</span>
                <span className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#E5B85C] mt-1 block">
                  {totalCastVotes.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#94A3B8]">Active Contestants</span>
                <span className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#F8FAFC] mt-1 block">
                  {displayNominees.length}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#94A3B8]">Voting Categories</span>
                <span className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#F8FAFC] mt-1 block">
                  04
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#94A3B8]">Broadcast Tally</span>
                <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#F8FAFC] mt-1 block">
                  {isLiveConnected ? 'Real-Time' : 'Connecting'}
                </span>
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-[1280px] w-full mx-auto px-6 py-14 space-y-16">
          {/* Voting Categories Section */}
          <section id="categories" aria-label="Voting Categories" className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium tracking-[0.1em] uppercase text-[#E5B85C]">
                  Conflict-Free Ballot
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F8FAFC] mt-1.5">
                  Voting Categories
                </h2>
                <div className="w-14 h-px bg-[#E5B85C] mt-3" aria-hidden="true" />
                <p className="text-sm text-[#CBD5E1] mt-3 max-w-2xl">
                  Which category would you like to vote in? Select a discipline below to filter straight to its contestants with zero cross-category conflict.
                </p>
              </div>
              {activeFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="text-xs font-semibold text-[#E5B85C] hover:text-[#F3CE7A] cursor-pointer"
                >
                  Show all categories
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {AWARD_ROLES.map((roleDef, idx) => {
                const roleCandidates = displayNominees.filter((n) => n.role === roleDef.id);
                const roleLeader = [...roleCandidates].sort((a, b) => b.votes - a.votes)[0];
                const isSelected = activeFilter === roleDef.id;
                const votedId = votedByRole[roleDef.id];
                const votedArtist = votedId
                  ? displayNominees.find((n) => n.id === votedId)
                  : null;

                const Icon =
                  roleDef.id === 'drummer'
                    ? Drum
                    : roleDef.id === 'bass_guitarist'
                      ? Guitar
                      : roleDef.id === 'female_musician'
                        ? Disc3
                        : Mic2;

                return (
                  <button
                    key={roleDef.id}
                    type="button"
                    onClick={() => {
                      setActiveFilter((prev) => (prev === roleDef.id ? 'all' : roleDef.id));
                      document
                        .getElementById('nominees')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`group text-left p-5 rounded-xl border transition-colors duration-150 cursor-pointer flex flex-col justify-between gap-5 ${
                      isSelected
                        ? 'bg-[#121936] border-[#E5B85C]'
                        : 'bg-[#0D1226] border-white/[0.08] hover:border-[#E5B85C]/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
                          {String(idx + 1).padStart(2, '0')} · {roleDef.discipline}
                        </span>
                        <Icon className="w-4 h-4 text-[#E5B85C] shrink-0" aria-hidden="true" />
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[#F8FAFC] mt-3 leading-snug">
                        {roleDef.fullTitle}
                      </h3>
                    </div>

                    <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#CBD5E1] truncate">
                        {votedArtist
                          ? `Voted: ${votedArtist.name}`
                          : roleLeader
                            ? `Lead: ${roleLeader.name}`
                            : 'Waiting for entries'}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#E5B85C] shrink-0">
                        {votedArtist
                          ? 'Done'
                          : `${roleCandidates.length} ${roleCandidates.length === 1 ? 'artist' : 'artists'}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {authError && (
            <div
              role="alert"
              className="bg-[#231020] border border-rose-500/40 rounded-xl px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-4"
            >
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-rose-300 hover:text-white font-semibold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Main Contestant Gallery + Sticky Real-Time Leaderboard */}
          <section
            id="nominees"
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            {/* Left Column: Filter Bar + 3:4 Portrait Grid */}
            <div className="lg:col-span-8 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F8FAFC]">
                    {activeFilter === 'all'
                      ? 'All Contestants'
                      : ROLE_MAP[activeFilter].fullTitle}
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-1.5">
                    Click Vote directly on any 3:4 portrait · No voter login required
                  </p>
                </div>
              </div>

              {/* Segmented Role Filter */}
              <div
                role="tablist"
                aria-label="Filter contestants by role"
                className="flex items-center gap-1 p-1 bg-[#0D1226] border border-white/[0.08] rounded-lg overflow-x-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFilter === 'all'}
                  onClick={() => setActiveFilter('all')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeFilter === 'all'
                      ? 'bg-[#E5B85C] text-[#070914]'
                      : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                  }`}
                >
                  All Roles
                </button>
                {AWARD_ROLES.map((roleDef) => (
                  <button
                    key={roleDef.id}
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === roleDef.id}
                    onClick={() => setActiveFilter(roleDef.id)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeFilter === roleDef.id
                        ? 'bg-[#E5B85C] text-[#070914]'
                        : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {roleDef.shortLabel}
                  </button>
                ))}
              </div>

              {/* Consistent 3:4 Portrait Grid or Clean Waiting Stage */}
              {!nomineesLoaded ? (
                <div className="bg-[#0D1226] border border-white/[0.08] rounded-xl p-12 text-center">
                  <p className="text-sm text-[#CBD5E1]">Loading live contestants…</p>
                </div>
              ) : filteredNominees.length === 0 ? (
                <div className="bg-[#0D1226] border border-white/[0.08] rounded-xl p-10 sm:p-12 text-center space-y-4">
                  <div className="w-14 h-14 rounded-full bg-[#070914] border border-[#E5B85C]/35 flex items-center justify-center mx-auto">
                    <UserPlus className="w-6 h-6 text-[#E5B85C]" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#F8FAFC]">
                    {activeFilter === 'all'
                      ? 'No contestants registered yet'
                      : `No contestants in ${ROLE_MAP[activeFilter].fullTitle} yet`}
                  </h3>
                  <p className="text-sm text-[#CBD5E1] max-w-md mx-auto leading-relaxed">
                    Musicians can sign in via Contestant Login to upload their portrait photo,
                    stage name, award role, instrument, and artist bio.
                  </p>
                  <button
                    type="button"
                    onClick={handleContestantAccountAction}
                    className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#E5B85C] text-[#070914] hover:bg-[#F3CE7A] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {user ? 'Open Contestant Form' : 'Contestant Sign In & Register'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredNominees.map((nominee) => (
                    <NomineePortrait
                      key={nominee.id}
                      nominee={nominee}
                      portraitSrc={resolvePortraitSrc(nominee)}
                      rank={overallRankMap.get(nominee.id)}
                      hasVoted={votedNomineeIds.has(nominee.id)}
                      isVoting={votingNomineeId === nominee.id}
                      canVoteDirectly={true}
                      onVote={handlePublicVote}
                      onInspect={(n) => setSelectedNomineeId(n.id)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Sticky Real-Time Leaderboard */}
            <div className="lg:col-span-4">
              <LiveLeaderboard
                nominees={displayNominees}
                activeFilter={activeFilter}
                isLiveConnected={isLiveConnected}
                votedNomineeIds={votedNomineeIds}
                onSelectNominee={(n) => setSelectedNomineeId(n.id)}
              />
            </div>
          </section>

          {/* Award Protocol Section */}
          <section
            id="rules"
            className="border-t border-white/[0.08] pt-12 grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#E5B85C]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Award Protocol</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F8FAFC]">
                How Voting Works
              </h2>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Public voting is open to every audience member without signing in. Only competing
                musicians create accounts to submit their profile.
              </p>
            </div>

            <div className="bg-[#0D1226] border border-white/[0.08] rounded-xl p-6 space-y-2">
              <span className="font-mono text-xs text-[#E5B85C]">01 · Zero-Login Ballots</span>
              <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                Instant Portrait Voting
              </h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Click the Vote button directly on any contestant’s 3:4 portrait. Their vote count
                increments immediately and syncs across all active sessions, limited to one ballot
                per award category.
              </p>
            </div>

            <div className="bg-[#0D1226] border border-white/[0.08] rounded-xl p-6 space-y-2">
              <span className="font-mono text-xs text-[#E5B85C]">02 · Artist Verification</span>
              <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                Contestant Accounts
              </h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Musicians competing in Male Musician, Female Musician, Drummer, or Bass Guitarist
                sign in via Contestant Login to upload their portrait, instrument details, and bio.
              </p>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-white/[0.08] py-7 bg-[#070914]">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <span>Worshipers Impact Concert and Award Night · Official Live Voting</span>
          <span>
            {user
              ? `Contestant signed in: ${user.email}`
              : 'Open public ballot · No login required for voters'}
          </span>
        </div>
      </footer>

      {/* Status Toast */}
      {statusToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-40 max-w-sm bg-[#0D1226] border border-[#E5B85C]/55 text-[#F8FAFC] px-4 py-3 rounded-xl shadow-2xl text-xs font-medium"
        >
          {statusToast}
        </div>
      )}

      {/* Nominee Detail Modal */}
      <NomineeModal
        nominee={selectedNominee}
        portraitSrc={selectedNominee ? resolvePortraitSrc(selectedNominee) : undefined}
        rank={selectedNominee ? overallRankMap.get(selectedNominee.id) : undefined}
        hasVoted={selectedNominee ? votedNomineeIds.has(selectedNominee.id) : false}
        isVoting={selectedNominee ? votingNomineeId === selectedNominee.id : false}
        onVote={handlePublicVote}
        onClose={() => setSelectedNomineeId(null)}
      />

      {/* Contestant Account Modal */}
      <ContestantModal
        isOpen={isContestantModalOpen}
        userId={user?.uid ?? null}
        userEmail={user?.email ?? null}
        isAdmin={isAdmin}
        myEntry={myContestantEntry}
        myPortraitSrc={
          myContestantEntry ? resolvePortraitSrc(myContestantEntry) : undefined
        }
        allNominees={displayNominees}
        onClose={() => setIsContestantModalOpen(false)}
        onSignOut={handleSignOut}
        onStatusMessage={(msg) => setStatusToast(msg)}
      />

      {/* Guided Category Question & Quick Vote Modal */}
      <QuickVoteGuideModal
        isOpen={isQuickGuideOpen}
        nominees={displayNominees}
        portraitMap={portraitMap}
        votedByRole={votedByRole}
        votingNomineeId={votingNomineeId}
        onVote={handlePublicVote}
        onSelectCategoryFilter={(role) => setActiveFilter(role)}
        onClose={() => setIsQuickGuideOpen(false)}
      />
    </div>
  );
}
