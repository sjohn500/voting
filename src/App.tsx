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
  Compass,
  Disc3,
  Drum,
  Guitar,
  Mic2,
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

function CurvedGoldUnderline() {
  return (
    <svg
      viewBox="0 0 180 12"
      className="w-36 h-3 mt-1 text-[#F59E0B]"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 9C48 2 118 2 178 8"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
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
    <div className="min-h-screen bg-[#0A0E2E] bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(245,158,11,0.10),transparent_50%)] text-[#F8FAFC] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-[#252D6B] bg-[#0A0E2E]/90 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-extrabold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            Worshipers Impact
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#CBD5E1]"
          >
            <a
              href="#nominees"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Contestants
            </a>
            <a
              href="#leaderboard"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Leaderboard
            </a>
            <a
              href="#categories"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Categories
            </a>
            <a
              href="#rules"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleContestantAccountAction}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] text-white hover:bg-[#3B82F6] shadow-md shadow-[#2563EB]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{user ? 'Contestant Account' : 'Contestant Login'}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-10 space-y-14">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between bg-[#13194D]/85 border border-[#252D6B] rounded-2xl p-8 shadow-xl shadow-black/20">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#FBBF24]">
                Live Concert & Award Night · Instant Fan Voting
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white mt-4 leading-[1.06] [text-wrap:balance] max-w-2xl">
                Worshipers Impact Concert and Award Night
              </h1>
              <p className="text-base text-[#CBD5E1] mt-5 leading-relaxed max-w-xl">
                {displayNominees.length > 0
                  ? 'No voter login needed. Tap the Vote button right on any contestant’s portrait to boost their score and watch the leaderboard shift across every active screen.'
                  : 'Musicians sign in with a contestant account to upload their portrait, stage name, category, instrument, and bio. Fans vote straight on each picture with zero login.'}
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-[#252D6B] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-6">
                <div>
                  <span className="block text-xs text-[#94A3B8]">Total Votes Cast</span>
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#FBBF24]">
                    {totalCastVotes.toLocaleString()}
                  </span>
                </div>
                <div className="h-8 w-px bg-[#252D6B]" aria-hidden="true" />
                <div>
                  <span className="block text-xs text-[#94A3B8]">Contestants</span>
                  <span className="font-mono text-2xl font-bold tabular-nums text-white">
                    {displayNominees.length}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {displayNominees.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsQuickGuideOpen(true)}
                      className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#2563EB] text-white hover:bg-[#3B82F6] shadow-lg shadow-[#2563EB]/30 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Compass className="w-4 h-4" aria-hidden="true" />
                      <span>Start Guided Vote</span>
                    </button>
                    <a
                      href="#nominees"
                      className="min-h-[42px] px-4 py-2.5 rounded-lg border border-[#343F8C] text-[#F8FAFC] hover:border-[#FBBF24] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <span>Browse All</span>
                      <ArrowDownRight className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                    </a>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleContestantAccountAction}
                    className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#2563EB] text-white hover:bg-[#3B82F6] shadow-lg shadow-[#2563EB]/30 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {user ? 'Add Your Contestant Profile' : 'Contestant Sign In & Join'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Hero Focal Stage: Tilted Geometric Spotlight Card */}
          <div className="lg:col-span-5 flex flex-col">
            {topOverallCandidate ? (
              <div className="h-full flex flex-col justify-between bg-[#13194D]/90 border border-[#252D6B] rounded-2xl p-5 shadow-xl shadow-black/25">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <span className="text-xs font-semibold text-[#FBBF24]">
                    Top Candidate Overall
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#CBD5E1]">
                    #1 · {topOverallCandidate.votes.toLocaleString()} votes
                  </span>
                </div>
                <div className="flex-1">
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
              </div>
            ) : (
              <div className="relative h-full flex flex-col justify-between bg-[#13194D]/90 border border-[#252D6B] rounded-2xl p-7 overflow-hidden shadow-xl shadow-black/25">
                {/* Subtle tilted stage grid accent */}
                <div
                  aria-hidden="true"
                  className="absolute -right-8 -top-8 w-56 h-56 rounded-2xl border border-[#FBBF24]/15 rotate-12 pointer-events-none"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(251,191,36,0.14),transparent_60%)] pointer-events-none"
                />

                <div className="relative flex flex-col items-center text-center my-auto py-4">
                  <div className="w-28 h-32 p-[3px] hex-frame bg-gradient-to-b from-[#FDE68A] via-[#F59E0B] to-[#B45309] shadow-lg">
                    <div className="w-full h-full hex-frame bg-[#0D123B] flex items-center justify-center">
                      <Mic2 className="w-9 h-9 text-[#FBBF24]" aria-hidden="true" />
                    </div>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white mt-5">
                    Stage Open for Contestants
                  </h2>
                  <p className="text-sm text-[#CBD5E1] mt-2 leading-relaxed max-w-xs">
                    Sign in as a contestant to claim your golden hexagon spotlight and start
                    collecting live votes.
                  </p>
                </div>

                <div className="relative mt-4 pt-4 border-t border-[#252D6B] flex items-center justify-between gap-3 text-xs text-[#CBD5E1]">
                  <span>Auto-cropped 3:4 portraits</span>
                  <span className="font-mono font-semibold text-[#FBBF24]">Instant leaderboard</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Full-Width 4-Role Category Question Strip */}
        <section id="categories" aria-label="Choose a voting category" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Voting Categories
              </h2>
              <CurvedGoldUnderline />
              <p className="text-xs text-[#CBD5E1] mt-2">
                Which category would you like to vote in? Pick a role below to jump straight to its contestants with zero conflicts.
              </p>
            </div>
            {activeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className="text-xs font-semibold text-[#FBBF24] hover:text-[#FDE68A] cursor-pointer"
              >
                Show all categories
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {AWARD_ROLES.map((roleDef) => {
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
                  className={`group text-left p-5 rounded-2xl border transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#1B2466] border-[#FBBF24] shadow-lg shadow-[#FBBF24]/10'
                      : 'bg-[#13194D] border-[#252D6B] hover:border-[#3B82F6] hover:-translate-y-0.5'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#94A3B8] truncate">
                        {roleDef.discipline}
                      </span>
                      <div className="w-8 h-8 rounded-lg bg-[#0A0E2E] border border-[#252D6B] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                      </div>
                    </div>
                    <h3 className="font-display text-lg font-bold text-white mt-3 leading-snug">
                      {roleDef.fullTitle}
                    </h3>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#252D6B] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#CBD5E1] truncate">
                      {votedArtist
                        ? `Voted: ${votedArtist.name}`
                        : roleLeader
                          ? `Lead: ${roleLeader.name}`
                          : 'Waiting for entries'}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#FBBF24] shrink-0">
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
            className="bg-[#2D1535] border border-rose-500/40 rounded-xl px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-4"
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

        {/* Main Gallery + Real-Time Leaderboard Split */}
        <section
          id="nominees"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          {/* Left Column: Filter Toolbar + Consistent Portrait Cards */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {activeFilter === 'all'
                    ? 'All Contestants'
                    : ROLE_MAP[activeFilter].fullTitle}
                </h2>
                <CurvedGoldUnderline />
                <p className="text-xs text-[#CBD5E1] mt-2">
                  Click Vote directly on any portrait · No voter login required
                </p>
              </div>
            </div>

            {/* Interactive Segmented Role Filter */}
            <div
              role="tablist"
              aria-label="Filter contestants by role"
              className="flex items-center gap-1.5 p-1.5 bg-[#13194D] border border-[#252D6B] rounded-xl overflow-x-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeFilter === 'all'}
                onClick={() => setActiveFilter('all')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFilter === 'all'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#CBD5E1] hover:text-white'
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
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeFilter === roleDef.id
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {roleDef.shortLabel}
                </button>
              ))}
            </div>

            {/* Consistent Golden Hexagon Portrait Grid or Empty Waiting State */}
            {!nomineesLoaded ? (
              <div className="bg-[#13194D] border border-[#252D6B] rounded-2xl p-10 text-center">
                <p className="text-sm text-[#CBD5E1]">Loading live contestants…</p>
              </div>
            ) : filteredNominees.length === 0 ? (
              <div className="bg-[#13194D] border border-[#252D6B] rounded-2xl p-10 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[#0A0E2E] border border-[#252D6B] flex items-center justify-center mx-auto">
                  <UserPlus className="w-7 h-7 text-[#FBBF24]" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl font-bold text-white">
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
                  className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#2563EB] text-white hover:bg-[#3B82F6] shadow-lg shadow-[#2563EB]/25 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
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

        {/* How It Works Section */}
        <section
          id="rules"
          className="border-t border-[#252D6B] pt-10 grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              How Voting Works
            </h2>
            <p className="text-sm text-[#CBD5E1] mt-2 leading-relaxed">
              Public voting is open to everyone without signing in. Only contestants create
              accounts to upload their picture, bio, role, and instrument.
            </p>
          </div>
          <div className="bg-[#13194D]/70 border border-[#252D6B] rounded-xl p-5 space-y-1.5">
            <h3 className="text-sm font-bold text-[#FBBF24]">
              01. Instant Public Voting
            </h3>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Click the Vote button directly on any contestant’s picture. Their score
              increments immediately and updates across all active sessions.
            </p>
          </div>
          <div className="bg-[#13194D]/70 border border-[#252D6B] rounded-xl p-5 space-y-1.5">
            <h3 className="text-sm font-bold text-[#FBBF24]">
              02. Contestant Accounts
            </h3>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Musicians competing in Male Musician, Female Musician, Drummer, or Bass
              Guitarist sign in via Contestant Login to publish and edit their profile.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#252D6B] py-6">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <span>Worshipers Impact Concert & Award Night · Live Voting</span>
          <span>
            {user
              ? `Contestant signed in: ${user.email}`
              : 'Open voting · No login required for voters'}
          </span>
        </div>
      </footer>

      {/* Status Toast */}
      {statusToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-40 max-w-sm bg-[#1B2466] border border-[#FBBF24]/50 text-white px-4 py-3 rounded-xl shadow-xl text-xs font-semibold"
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
