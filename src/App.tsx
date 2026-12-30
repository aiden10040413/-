import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  HelpCircle,
  LogIn,
  LogOut,
  Map as MapIcon,
  RotateCcw,
  Shield,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ControlsModal } from './components/ControlsModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { TacticalMinimap } from './components/TacticalMinimap';
import { HwaYeongGameEngine } from './game/engine';
import {
  calculateEloDelta,
  DOJO_MASTERS,
  FIGHTER_IDS,
  FIGHTER_LIST,
  FIGHTERS,
  getTierColor,
  getTierForRating,
} from './game/fighters';
import { MAP_LIST, MAPS } from './game/maps';
import { getFighterPortraitUrl } from './game/pixelSprites';
import { martialAudio } from './game/sound';
import {
  AppScreen,
  FighterId,
  FighterRole,
  GameMode,
  HudSnapshot,
  LeaderboardEntry,
  MapId,
  MatchRecord,
  PlayerProfile,
  TeamSize,
} from './game/types';
import {
  fetchLeaderboard,
  fetchMatchHistory,
  loadLocalHistory,
  loadLocalProfile,
  recordCloudMatchResult,
  recordLocalMatchResult,
  signInWithGoogle,
  signOutAccount,
  syncCloudProfile,
  updateCloudNicknameAndMain,
} from './lib/authAndRank';
import { auth } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';

const ROLE_TABS: Array<'전체' | FighterRole> = ['전체', '돌격', '선봉', '책사', '수호'];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HwaYeongGameEngine | null>(null);

  const [screen, setScreen] = useState<AppScreen>('TITLE');
  const [selectedFighter, setSelectedFighter] = useState<FighterId>('seolhwa');
  const [selectedMap, setSelectedMap] = useState<MapId>('hwaryeon');
  const [selectedMode, setSelectedMode] = useState<GameMode>('RANKED');
  const [teamSize, setTeamSize] = useState<TeamSize>(1);
  const [roleFilter, setRoleFilter] = useState<'전체' | FighterRole>('전체');

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [muted, setMuted] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [guestProfile, setGuestProfile] = useState<PlayerProfile>(() => loadLocalProfile());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(DOJO_MASTERS);
  const [history, setHistory] = useState<MatchRecord[]>(() => loadLocalHistory());
  const [lastRatingDelta, setLastRatingDelta] = useState<number | null>(null);
  const [lastRatingRange, setLastRatingRange] = useState<{ before: number; after: number } | null>(null);
  const [autoLobbySec, setAutoLobbySec] = useState<number | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const currentOpponentRef = useRef<{ name: string; fighterId: FighterId; rating: number }>({
    name: '흑운',
    fighterId: 'heugun',
    rating: 1000,
  });

  const portraits = useMemo(() => {
    const out = {} as Record<FighterId, string>;
    FIGHTER_IDS.forEach((id) => {
      out[id] = getFighterPortraitUrl(id);
    });
    return out;
  }, []);

  const filteredFighters = useMemo(() => {
    if (roleFilter === '전체') return FIGHTER_LIST;
    return FIGHTER_LIST.filter((f) => f.role === roleFilter);
  }, [roleFilter]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setAuthUser(u);
      if (u && u.emailVerified) {
        try {
          const p = await syncCloudProfile(u, loadLocalProfile());
          setProfile(p);
          const [lb, hist] = await Promise.all([
            fetchLeaderboard().catch(() => DOJO_MASTERS),
            fetchMatchHistory(u.uid).catch(() => []),
          ]);
          setLeaderboard(lb);
          setHistory(hist);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
        setGuestProfile(loadLocalProfile());
        setHistory(loadLocalHistory());
      }
    });
    fetchLeaderboard()
      .then((lb) => setLeaderboard(lb))
      .catch(() => {});
    return () => unsub();
  }, []);

  const handleMatchFinished = useCallback(
    async (res: NonNullable<HudSnapshot['matchResult']>) => {
      setScreen('RESULT');
      setAutoLobbySec(3);
      setSyncNotice(null);

      const opp = currentOpponentRef.current;
      const mode = res.mode;
      const isSignedIn = Boolean(authUser && authUser.emailVerified);
      const baseProfile = isSignedIn ? (profile ?? loadLocalProfile()) : guestProfile;
      const delta =
        mode === 'RANKED'
          ? calculateEloDelta(baseProfile.rating, opp.rating, res.playerWon)
          : 0;

      if (mode === 'RANKED') {
        setLastRatingDelta(delta);
        setLastRatingRange({
          before: baseProfile.rating,
          after: Math.max(0, Math.min(5000, baseProfile.rating + delta)),
        });
      } else {
        setLastRatingDelta(null);
        setLastRatingRange(null);
      }

      if (mode === 'PRACTICE') return;

      const mappedMode: 'RANKED' | 'QUICK' = mode === 'RANKED' ? 'RANKED' : 'QUICK';
      const opponentLabel =
        mode === 'BRAWL'
          ? '4인 군웅난투'
          : mode === 'BRAWL_1V3'
            ? '1vs3 협공단'
            : res.teamSize > 1
              ? `${res.teamSize}vs${res.teamSize} 적군`
              : opp.name;

      // Immediate optimistic update so LP is always reflected without delay
      if (isSignedIn && authUser) {
        const optimisticRating = Math.max(0, Math.min(5000, baseProfile.rating + delta));
        setProfile({
          ...baseProfile,
          ownerId: authUser.uid,
          rating: optimisticRating,
          wins: baseProfile.wins + (res.playerWon ? 1 : 0),
          losses: baseProfile.losses + (res.playerWon ? 0 : 1),
          streak: res.playerWon ? baseProfile.streak + 1 : 0,
          bestStreak: Math.max(baseProfile.bestStreak, res.playerWon ? baseProfile.streak + 1 : 0),
          maxCombo: Math.max(baseProfile.maxCombo, res.maxCombo),
          rewindSaves: baseProfile.rewindSaves + res.rewindsUsed,
          mainFighterId: selectedFighter,
        });
        try {
          const { nextProfile, matchRecord } = await recordCloudMatchResult({
            user: authUser,
            currentProfile: baseProfile,
            mode: mappedMode,
            won: res.playerWon,
            playerFighterId: selectedFighter,
            opponentName: opponentLabel,
            opponentFighterId: opp.fighterId,
            opponentRating: opp.rating,
            ratingDelta: delta,
            maxCombo: res.maxCombo,
            rewindsUsed: res.rewindsUsed,
            roundsWon: res.roundsWon,
            roundsLost: res.roundsLost,
          });
          setProfile(nextProfile);
          if (mode === 'RANKED') {
            setLastRatingRange({
              before: Math.max(0, Math.min(5000, nextProfile.rating - delta)),
              after: nextProfile.rating,
            });
          }
          setHistory((prev) => [matchRecord, ...prev].slice(0, 15));
          const [lb, hist] = await Promise.all([
            fetchLeaderboard().catch(() => leaderboard),
            fetchMatchHistory(authUser.uid).catch(() => [matchRecord, ...history].slice(0, 15)),
          ]);
          setLeaderboard(lb);
          setHistory(hist);
        } catch (err) {
          console.error('Failed to sync ranked result to Firestore:', err);
          setSyncNotice('클라우드 저장에 잠시 실패해 기기 기록으로 반영했습니다.');
          const { nextProfile, matchRecord } = recordLocalMatchResult({
            currentProfile: baseProfile,
            mode: mappedMode,
            won: res.playerWon,
            playerFighterId: selectedFighter,
            opponentName: opponentLabel,
            opponentFighterId: opp.fighterId,
            opponentRating: opp.rating,
            ratingDelta: delta,
            maxCombo: res.maxCombo,
            rewindsUsed: res.rewindsUsed,
            roundsWon: res.roundsWon,
            roundsLost: res.roundsLost,
          });
          setGuestProfile(nextProfile);
          setHistory((prev) => [matchRecord, ...prev].slice(0, 20));
        }
      } else {
        const { nextProfile, matchRecord } = recordLocalMatchResult({
          currentProfile: baseProfile,
          mode: mappedMode,
          won: res.playerWon,
          playerFighterId: selectedFighter,
          opponentName: opponentLabel,
          opponentFighterId: opp.fighterId,
          opponentRating: opp.rating,
          ratingDelta: delta,
          maxCombo: res.maxCombo,
          rewindsUsed: res.rewindsUsed,
          roundsWon: res.roundsWon,
          roundsLost: res.roundsLost,
        });
        setGuestProfile(nextProfile);
        setHistory((prev) => [matchRecord, ...prev].slice(0, 20));
        if (mode === 'RANKED') {
          setLastRatingRange({
            before: baseProfile.rating,
            after: nextProfile.rating,
          });
        }
      }
    },
    [authUser, profile, guestProfile, selectedFighter, leaderboard, history],
  );

  const handleMatchFinishedRef = useRef(handleMatchFinished);
  handleMatchFinishedRef.current = handleMatchFinished;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new HwaYeongGameEngine(
      el,
      (snap) => setHud(snap),
      (res) => handleMatchFinishedRef.current(res),
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectFighter = (id: FighterId) => {
    setSelectedFighter(id);
    engineRef.current?.setTitlePreview(id, selectedMap);
  };

  const handleSelectMap = (id: MapId) => {
    setSelectedMap(id);
    engineRef.current?.setMap(id);
  };

  const handleStartMatch = () => {
    const others = FIGHTER_IDS.filter((id) => id !== selectedFighter);
    const rivalId = others[Math.floor(Math.random() * others.length)];
    const playerRating = (profile ?? guestProfile).rating;
    const master =
      DOJO_MASTERS.reduce((best, m) =>
        Math.abs(m.rating - playerRating) < Math.abs(best.rating - playerRating) ? m : best,
      ) ?? DOJO_MASTERS[0];
    const oppName = selectedMode === 'RANKED' ? master.nickname : FIGHTERS[rivalId].name;
    const oppRating = selectedMode === 'RANKED' ? master.rating : playerRating;

    currentOpponentRef.current = { name: oppName, fighterId: rivalId, rating: oppRating };
    setLastRatingDelta(null);
    setLastRatingRange(null);
    setAutoLobbySec(null);
    setSyncNotice(null);
    setScreen('PLAYING');
    engineRef.current?.startMatch({
      mode: selectedMode,
      teamSize: selectedMode === 'RANKED' || selectedMode === 'QUICK' ? teamSize : 1,
      mapId: selectedMap,
      playerFighterId: selectedFighter,
      opponentFighterId: rivalId,
      opponentName: oppName,
      playerName: (profile ?? guestProfile).nickname,
    });
  };

  const handleReturnTitle = useCallback(() => {
    setAutoLobbySec(null);
    setScreen('TITLE');
    engineRef.current?.returnToTitle(selectedFighter);
  }, [selectedFighter]);

  useEffect(() => {
    if (screen !== 'RESULT' || autoLobbySec === null) return;
    if (autoLobbySec <= 0) {
      handleReturnTitle();
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoLobbySec((s) => (s === null ? null : s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [screen, autoLobbySec, handleReturnTitle]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    martialAudio.setMuted(next);
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setProfile(null);
  };

  const activeProfile = authUser && authUser.emailVerified && profile ? profile : guestProfile;
  const playerHud = hud?.fighters[0];
  const selectedSpec = FIGHTERS[selectedFighter];
  const tier = getTierForRating(activeProfile.rating);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#160f1a] font-sans text-[#f8ede3] select-none">
      {/* Isolated Full-Viewport 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Rewind Cold Screen Edge Tint */}
      {hud?.phase === 'REWINDING' && (
        <div className="pointer-events-none fixed inset-0 z-10 border-[10px] border-[#5ec5d8]/70 bg-[#1a4859]/25" />
      )}

      {/* Super Art Cut-In */}
      {hud?.cutin && screen === 'PLAYING' && (
        <div className="pointer-events-none fixed inset-x-0 top-1/3 z-30 flex items-center justify-center bg-[#1c0c19]/92 py-5 border-y-2 border-[#f2b84b]">
          <img
            src={portraits[hud.cutin.fighterId]}
            alt={hud.cutin.title}
            className="mr-5 h-24 w-24 border-2 border-[#f2b84b] object-cover"
            style={{ imageRendering: 'pixelated' }}
          />
          <div>
            <div className="font-mono text-xs tracking-widest text-[#f2b84b]">{hud.cutin.hanja}</div>
            <div className="font-serif text-4xl font-bold text-white">{hud.cutin.title}</div>
          </div>
        </div>
      )}

      {/* ===== TITLE & SELECTION SCREEN ===== */}
      {screen === 'TITLE' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-3">
            <div className="border border-[#e5b856]/40 bg-[#19111f]/90 px-4 py-2.5">
              <div className="flex items-baseline gap-2.5">
                <h1 className="font-serif text-2xl font-bold tracking-wide text-[#f9ebd8] sm:text-3xl">
                  화영검무
                </h1>
                <span className="font-mono text-[11px] text-[#f2b84b]">花影劍舞 · 3D</span>
              </div>
              <p className="text-[11px] text-[#cbb8c6]">
                1인칭 광시야 · 15인 영웅 · 3대 전술 맵 · 랭크 1vs1~4vs4
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <div className="flex items-center gap-2 border border-[#e5b856]/40 bg-[#19111f]/90 px-3 py-1.5 text-xs">
                <span style={{ color: getTierColor(tier) }} className="font-bold">
                  {tier}
                </span>
                <span className="font-mono font-bold text-[#f2c464]">
                  {activeProfile.rating} LP
                </span>
                <span className="text-[#d9c7cf]">{activeProfile.nickname}</span>
                {profile && (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="ml-1 text-[#b89fb0] hover:text-white"
                    title="로그아웃"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {!profile && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={authBusy}
                  className="flex items-center gap-1.5 border border-[#e5b856]/45 bg-[#1f1526]/92 px-3 py-2 text-xs font-medium text-[#f9ebd8] hover:border-[#f2c464]"
                >
                  <LogIn className="h-3.5 w-3.5 text-[#f2c464]" />
                  <span>Google 연동</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowLeaderboard(true)}
                className="flex items-center gap-1.5 border border-[#e5b856]/35 bg-[#1f1526]/92 px-3 py-2 text-xs hover:border-[#f2c464]"
              >
                <Trophy className="h-3.5 w-3.5 text-[#f2c464]" />
                <span>랭킹</span>
              </button>
              <button
                type="button"
                onClick={() => setShowControls(true)}
                className="flex items-center gap-1.5 border border-[#e5b856]/35 bg-[#1f1526]/92 px-3 py-2 text-xs hover:border-[#f2c464]"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#5ce0cb]" />
                <span>조작법</span>
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="border border-[#e5b856]/35 bg-[#1f1526]/92 p-2 hover:border-[#f2c464]"
                aria-label="음소거 전환"
              >
                {muted ? <VolumeX className="h-4 w-4 text-[#d17a8c]" /> : <Volume2 className="h-4 w-4 text-[#f2c464]" />}
              </button>
            </div>
          </div>

          {/* Bottom Unified Dock (Keeps Center 3D Map Showcase Open!) */}
          <div className="mx-auto w-full max-w-6xl border border-[#e5b856]/45 bg-[#160f1c]/92 p-3.5 shadow-2xl">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              {/* LEFT: 3 High-Quality 3D Maps Selector */}
              <div className="flex flex-col gap-1.5 lg:col-span-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#f2c464]">
                  <MapIcon className="h-3.5 w-3.5" />
                  <span>전장 선택 (3개 맵)</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-1">
                  {MAP_LIST.map((m) => {
                    const active = m.id === selectedMap;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectMap(m.id)}
                        className={`flex flex-col items-start border px-2.5 py-2 text-left transition ${
                          active
                            ? 'border-[#f2c464] bg-[#2e1e36] text-white'
                            : 'border-white/15 bg-[#1f1626] text-[#cbb8c6] hover:border-[#e5b856]/60'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="font-serif text-sm font-bold">{m.name}</span>
                          <span className="font-mono text-[10px]" style={{ color: m.theme.accentColor }}>
                            {m.hanja}
                          </span>
                        </div>
                        <span className="mt-0.5 line-clamp-1 text-[10px] text-[#b9a5b5]">{m.subtitle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CENTER: 15-Hero Portrait Roster with Role Tabs */}
              <div className="flex flex-col gap-1.5 lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#ffadc7]">
                    <Users className="h-3.5 w-3.5" />
                    <span>영웅 선택 ({FIGHTER_LIST.length}명)</span>
                  </div>
                  <div className="flex gap-1">
                    {ROLE_TABS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRoleFilter(r)}
                        className={`border px-2 py-0.5 text-[10px] font-medium transition ${
                          roleFilter === r
                            ? 'border-[#f2c464] bg-[#f2c464] text-[#1a101d]'
                            : 'border-white/15 bg-[#24192b] text-[#d6c5d1] hover:border-[#e5b856]/50'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid max-h-[146px] grid-cols-5 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-5">
                  {filteredFighters.map((f) => {
                    const active = f.id === selectedFighter;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleSelectFighter(f.id)}
                        className={`group flex flex-col items-center border p-1 transition ${
                          active
                            ? 'border-[#f2c464] bg-[#302038]'
                            : 'border-white/12 bg-[#1e1526] hover:border-[#e5b856]/50'
                        }`}
                      >
                        <img
                          src={portraits[f.id]}
                          alt={f.name}
                          className="h-11 w-11 border border-black/30 object-cover"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <span className="mt-0.5 truncate text-[10px] font-bold text-[#f7e9df]">
                          {f.name}
                        </span>
                        <span className="text-[9px] text-[#b8a5b5]">{f.role}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT: Selected Hero Summary + Mode & Start CTA */}
              <div className="flex flex-col justify-between gap-2 lg:col-span-3">
                <div className="border border-white/15 bg-[#201628] p-2.5">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={portraits[selectedFighter]}
                      alt={selectedSpec.name}
                      className="h-12 w-12 border border-[#e5b856]/60 object-cover"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-serif text-base font-bold text-white">{selectedSpec.name}</span>
                        <span className="text-[10px] text-[#f2c464]">{selectedSpec.role}</span>
                      </div>
                      <div className="truncate text-[11px] text-[#d9c5d3]">
                        {selectedSpec.title} · HP {selectedSpec.stats.maxHp}
                      </div>
                      <div className="mt-0.5 flex gap-1 text-[9px] font-mono text-[#7be0d0]">
                        <span>Q:{selectedSpec.moves.skillQ.name}</span>
                        <span>F:{selectedSpec.moves.skillF.name}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1 sm:grid-cols-5 lg:grid-cols-3">
                  {(
                    [
                      ['RANKED', '랭크전'],
                      ['QUICK', '자유전'],
                      ['BRAWL', '4인 난투'],
                      ['BRAWL_1V3', '1vs3 포위'],
                      ['PRACTICE', '연습장'],
                    ] as Array<[GameMode, string]>
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMode(m)}
                      className={`border px-1.5 py-1.5 text-[10px] font-bold transition ${
                        selectedMode === m
                          ? 'border-[#f2c464] bg-[#402335] text-[#ffe18c]'
                          : 'border-white/15 bg-[#1d1424] text-[#c9b7c4] hover:border-[#e5b856]/50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {(selectedMode === 'RANKED' || selectedMode === 'QUICK') && (
                  <div className="grid grid-cols-5 gap-1">
                    {([1, 2, 3, 4, 5] as TeamSize[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setTeamSize(sz)}
                        className={`border py-1 font-mono text-[10px] font-bold transition ${
                          teamSize === sz
                            ? 'border-[#5ce0cb] bg-[#163638] text-[#aef7ec]'
                            : 'border-white/15 bg-[#1b1421] text-[#bfa9ba] hover:border-[#5ce0cb]/50'
                        }`}
                      >
                        {sz}vs{sz}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleStartMatch}
                  className="flex w-full items-center justify-center gap-2 border border-[#f2c464] bg-[#9e2938] py-2.5 font-serif text-base font-bold tracking-wider text-white transition hover:bg-[#b83244]"
                >
                  <Swords className="h-4 w-4" />
                  <span>
                    {MAPS[selectedMap].name}{' '}
                    {selectedMode === 'RANKED' || selectedMode === 'QUICK' ? `${teamSize}vs${teamSize} ` : ''}
                    출격
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== ACTIVE VALORANT-STYLE 3D PLAYING HUD ===== */}
      {screen === 'PLAYING' && hud && playerHud && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
          {/* Top Row: Tactical Minimap (Left), Round/Roster (Center), Actions (Right) */}
          <div className="flex items-start justify-between gap-3">
            <TacticalMinimap
              mapId={hud.mapId}
              fighters={hud.fighters}
              cameraYaw={hud.cameraYaw}
              zoneLabel={hud.currentZoneLabel}
              targetSlot={hud.targetSlot}
            />

            <div className="flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-3 border border-[#e5b856]/40 bg-[#18101c]/90 px-4 py-1.5">
                {hud.mode !== 'BRAWL' && (
                  <span className="font-mono text-sm font-bold text-[#5ce0cb]">
                    {hud.fighters.filter((f) => f.team === 0 && f.alive).length}
                  </span>
                )}
                <span className="font-mono text-xs text-[#f2c464]">R{hud.roundNumber}</span>
                <span className="font-mono text-xl font-bold text-white">
                  {hud.mode === 'PRACTICE' ? '∞' : hud.roundTimer}
                </span>
                <span className="text-xs text-[#d6c2cf]">
                  {hud.mode === 'BRAWL'
                    ? '4인 난투'
                    : hud.mode === 'BRAWL_1V3'
                      ? '1vs3 포위'
                      : hud.mode === 'RANKED'
                        ? `랭크 ${hud.teamSize}vs${hud.teamSize}`
                        : hud.mode === 'PRACTICE'
                          ? '연습장'
                          : `자유 ${hud.teamSize}vs${hud.teamSize}`}
                </span>
                {hud.mode !== 'BRAWL' && (
                  <span className="font-mono text-sm font-bold text-[#ff5268]">
                    {hud.fighters.filter((f) => f.team !== 0 && f.alive).length}
                  </span>
                )}
              </div>
              {/* Compact Multi-Fighter Roster Status (Ally vs Enemy split for 1vs1~5vs5) */}
              <div className="flex max-w-[66vw] flex-wrap items-center justify-center gap-1">
                {hud.fighters
                  .filter((f) => hud.mode === 'BRAWL' || f.team === 0)
                  .map((f) => (
                    <div
                      key={f.slot}
                      className={`flex items-center gap-1 border px-1 py-0.5 text-[9px] ${
                        !f.alive
                          ? 'border-white/10 bg-[#160f19]/60 opacity-35'
                          : f.isPlayer
                            ? 'border-[#5ce0cb] bg-[#142c2e]/92'
                            : 'border-[#38bdf8]/60 bg-[#132533]/90'
                      }`}
                    >
                      <img
                        src={portraits[f.fighterId]}
                        alt={f.displayName}
                        className="h-4 w-4 object-cover"
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <div className="w-8">
                        <div className="truncate font-bold leading-none text-white">{f.displayName}</div>
                        <div className="mt-0.5 h-1 w-full bg-black/60">
                          <div
                            className="h-full"
                            style={{
                              width: `${Math.max(0, (f.hp / f.maxHp) * 100)}%`,
                              backgroundColor: f.isPlayer ? '#5ce0cb' : '#38bdf8',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                {hud.mode !== 'BRAWL' && (
                  <span className="px-0.5 font-mono text-[10px] font-bold text-[#f2c464]">:</span>
                )}
                {hud.mode !== 'BRAWL' &&
                  hud.fighters
                    .filter((f) => f.team !== 0)
                    .map((f) => (
                      <div
                        key={f.slot}
                        className={`flex items-center gap-1 border px-1 py-0.5 text-[9px] ${
                          !f.alive
                            ? 'border-white/10 bg-[#160f19]/60 opacity-35'
                            : 'border-[#ff6b85]/55 bg-[#29141d]/90'
                        }`}
                      >
                        <img
                          src={portraits[f.fighterId]}
                          alt={f.displayName}
                          className="h-4 w-4 object-cover"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <div className="w-8">
                          <div className="truncate font-bold leading-none text-white">{f.displayName}</div>
                          <div className="mt-0.5 h-1 w-full bg-black/60">
                            <div
                              className="h-full"
                              style={{
                                width: `${Math.max(0, (f.hp / f.maxHp) * 100)}%`,
                                backgroundColor: '#ff5268',
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowControls(true)}
                className="border border-[#e5b856]/35 bg-[#18101c]/90 p-2 hover:border-[#f2c464]"
                aria-label="조작법"
              >
                <HelpCircle className="h-4 w-4 text-[#5ce0cb]" />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="border border-[#e5b856]/35 bg-[#18101c]/90 p-2 hover:border-[#f2c464]"
                aria-label="음소거"
              >
                {muted ? <VolumeX className="h-4 w-4 text-[#d17a8c]" /> : <Volume2 className="h-4 w-4 text-[#f2c464]" />}
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="border border-[#e5b856]/35 bg-[#18101c]/90 px-2.5 py-2 text-[11px] hover:border-[#f2c464]"
              >
                나가기
              </button>
            </div>
          </div>

          {/* Center Precision Valorant-style Crosshair + Hit Marker */}
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <Crosshair
                className={`h-6 w-6 transition-colors ${
                  hud.hitMarkerTimer > 0 ? 'text-[#ff5268]' : 'text-[#7be3d2]/85'
                }`}
              />
              {hud.targetDistance !== null && (
                <div className="absolute top-7 whitespace-nowrap border border-[#f2c464]/50 bg-[#18101c]/85 px-1.5 py-0.5 font-mono text-[10px] text-[#ffe18c]">
                  {hud.targetDistance}m {hud.targetVisible ? '포착' : '탐색'}
                </div>
              )}
            </div>
          </div>

          {/* Round Banner */}
          {hud.bannerText && (
            <div className="pointer-events-none fixed inset-x-0 top-1/4 flex flex-col items-center">
              <div className="border-y border-[#e5b856]/60 bg-[#180f1d]/88 px-10 py-2.5 text-center">
                <div className="font-serif text-3xl font-bold tracking-wide text-[#ffe8ba]">
                  {hud.bannerText}
                </div>
                {hud.bannerSub && <div className="text-xs text-[#e0cbd8]">{hud.bannerSub}</div>}
              </div>
            </div>
          )}

          {/* Pointer Lock Helper Hint (when cursor isn't locked) */}
          {!hud.pointerLocked && hud.phase === 'FIGHT' && (
            <div className="pointer-events-none mx-auto mb-1 border border-[#7be3d2]/45 bg-[#121e21]/90 px-3 py-1 text-[11px] text-[#baf7eb]">
              화면을 클릭하거나 V를 누르면 마우스 시점 조준 활성화 (방향키 ←/→ 회전도 가능)
            </div>
          )}

          {/* Bottom Center Tactical Skill & Vital Bar */}
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-1.5">
            {playerHud.comboCount >= 2 && (
              <div className="self-center font-serif text-xl font-bold text-[#ffe082]">
                {playerHud.comboCount} 연격
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border border-[#e5b856]/45 bg-[#18101c]/92 px-3.5 py-2">
              {/* HP & Qi Bars */}
              <div className="flex min-w-[200px] flex-1 flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-white">{playerHud.displayName}</span>
                  <span className="font-mono font-bold text-[#5ce0cb]">
                    HP {playerHud.hp} / {playerHud.maxHp}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-black/70">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.max(0, (playerHud.hp / playerHud.maxHp) * 100)}%`,
                      backgroundColor: playerHud.crisisActive ? '#ff4a6e' : '#4ad6bd',
                    }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 bg-black/70">
                    <div
                      className="h-full bg-[#f2c464]"
                      style={{ width: `${(playerHud.gauge / playerHud.maxGauge) * 100}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-[#f2c464]">기 {playerHud.gauge}</span>
                </div>
              </div>

              {/* Left-Hand Skill Key Cluster */}
              <div className="flex items-center gap-1.5">
                {[
                  { key: 'Q', name: FIGHTERS[playerHud.fighterId].moves.skillQ.name, cd: playerHud.skillQCd, color: '#f2c464' },
                  { key: 'F', name: FIGHTERS[playerHud.fighterId].moves.skillF.name, cd: playerHud.skillFCd, color: '#5ce0cb' },
                  { key: 'C', name: FIGHTERS[playerHud.fighterId].moves.skillC.name, cd: playerHud.skillCCd, color: '#ff8fb1' },
                  { key: '⇧', name: '회피', cd: playerHud.dashCd, color: '#c4b5e0' },
                ].map((s) => (
                  <div
                    key={s.key}
                    className={`flex h-12 w-14 flex-col items-center justify-center border text-center ${
                      s.cd > 0
                        ? 'border-white/10 bg-[#120d16] opacity-55'
                        : 'border-[#e5b856]/40 bg-[#261a2e]'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-bold" style={{ color: s.color }}>
                      {s.key}
                    </span>
                    <span className="truncate px-1 text-[9px] text-[#e8d9e2]">
                      {s.cd > 0 ? `${s.cd.toFixed(1)}s` : s.name}
                    </span>
                  </div>
                ))}

                <div
                  className={`flex h-12 w-14 flex-col items-center justify-center border text-center ${
                    playerHud.superReady
                      ? 'border-[#ff6b8b] bg-[#45172a] text-[#ffe082]'
                      : 'border-white/10 bg-[#120d16] opacity-45'
                  }`}
                >
                  <span className="font-mono text-[10px] font-bold">R</span>
                  <span className="text-[9px]">초필살</span>
                </div>

                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerRewindFromUI()}
                  disabled={playerHud.rewindsLeft <= 0}
                  className={`pointer-events-auto flex h-12 w-14 flex-col items-center justify-center border text-center ${
                    playerHud.rewindsLeft > 0
                      ? 'border-[#5ec5d8] bg-[#162d38] text-[#aef0fc]'
                      : 'border-white/10 bg-[#120d16] opacity-45'
                  }`}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span className="font-mono text-[9px]">E {playerHud.rewindsLeft}</span>
                </button>

                <div className="flex h-12 w-11 flex-col items-center justify-center border border-white/15 bg-[#1e1526]">
                  <Shield className={`h-3.5 w-3.5 ${playerHud.blocking ? 'text-[#ffe082]' : 'text-[#8e7a8c]'}`} />
                  <span className="font-mono text-[9px] text-[#d6c2cf]">Z</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== MATCH RESULT OVERLAY ===== */}
      {screen === 'RESULT' && hud?.matchResult && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#120b16]/85 p-4">
          <div className="w-full max-w-md border border-[#e5b856]/55 bg-[#1d1424] p-6 text-center shadow-2xl">
            <div className="font-mono text-xs text-[#f2c464]">
              {MAPS[selectedMap].name}{' '}
              {hud.matchResult.mode === 'RANKED'
                ? `랭크 ${hud.matchResult.teamSize}vs${hud.matchResult.teamSize}`
                : hud.matchResult.mode === 'QUICK'
                  ? `자유 ${hud.matchResult.teamSize}vs${hud.matchResult.teamSize}`
                  : hud.matchResult.mode === 'BRAWL'
                    ? '4인 난투'
                    : '1vs3 포위'}{' '}
              종료
            </div>
            <h2
              className={`mt-1 font-serif text-4xl font-bold ${
                hud.matchResult.playerWon ? 'text-[#ffe082]' : 'text-[#ff7891]'
              }`}
            >
              {hud.matchResult.playerWon ? '승리!' : '패배'}
            </h2>
            {lastRatingDelta !== null && (
              <div className="mt-2 font-mono text-sm">
                <span className="text-[#d9c7cf]">
                  {lastRatingRange ? `${lastRatingRange.before} → ${lastRatingRange.after} LP ` : ''}
                </span>
                <span
                  className={`font-bold ${
                    lastRatingDelta >= 0 ? 'text-[#6bd4a8]' : 'text-[#ff7891]'
                  }`}
                >
                  ({lastRatingDelta >= 0 ? `+${lastRatingDelta}` : lastRatingDelta} LP)
                </span>
              </div>
            )}
            {syncNotice && (
              <div className="mt-1.5 text-[11px] text-[#f2c464]">{syncNotice}</div>
            )}
            <div className="my-5 grid grid-cols-3 gap-2 text-xs">
              <div className="border border-white/10 bg-[#271b30] p-2.5">
                <div className="text-[#baa5b6]">처치 수</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-white">{hud.matchResult.kos}</div>
              </div>
              <div className="border border-white/10 bg-[#271b30] p-2.5">
                <div className="text-[#baa5b6]">최대 연격</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#f2c464]">{hud.matchResult.maxCombo}</div>
              </div>
              <div className="border border-white/10 bg-[#271b30] p-2.5">
                <div className="text-[#baa5b6]">시간 역행</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#5ec5d8]">{hud.matchResult.rewindsUsed}</div>
              </div>
            </div>
            {autoLobbySec !== null && (
              <div className="mb-3">
                <div className="mb-1 text-[11px] text-[#cbb8c6]">
                  {autoLobbySec}초 후 자동으로 로비로 이동합니다
                </div>
                <div className="h-1 w-full bg-black/50">
                  <div
                    className="h-full bg-[#f2c464] transition-all duration-1000 ease-linear"
                    style={{ width: `${(autoLobbySec / 3) * 100}%` }}
                  />
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleReturnTitle}
                className="flex-1 border border-[#f2c464] bg-[#9e2938] py-2.5 font-serif text-sm font-bold text-white hover:bg-[#b83244]"
              >
                지금 로비로
              </button>
              <button
                type="button"
                onClick={handleStartMatch}
                className="flex-1 border border-[#e5b856]/40 bg-[#271b30] py-2.5 font-serif text-sm font-bold text-[#f9ebd8] hover:border-[#f2c464]"
              >
                다시 출격
              </button>
            </div>
          </div>
        </div>
      )}

      {showControls && (
        <ControlsModal selectedFighterId={selectedFighter} onClose={() => setShowControls(false)} />
      )}
      {showLeaderboard && (
        <LeaderboardModal
          open={showLeaderboard}
          initialTab="rank"
          loading={false}
          entries={leaderboard}
          profile={activeProfile}
          history={history}
          isSignedIn={Boolean(authUser?.emailVerified)}
          userEmail={authUser?.email ?? null}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onUpdateNickname={async (nick: string) => {
            if (!authUser || !profile) return;
            await updateCloudNicknameAndMain(authUser, nick, selectedFighter);
            setProfile({ ...profile, nickname: nick, mainFighterId: selectedFighter });
            fetchLeaderboard().then((lb) => setLeaderboard(lb)).catch(() => {});
          }}
          onChallengeRival={(entry) => {
            setShowLeaderboard(false);
            currentOpponentRef.current = {
              name: entry.nickname,
              fighterId: entry.mainFighterId,
              rating: entry.rating,
            };
            setSelectedMode('RANKED');
            setLastRatingDelta(null);
            setLastRatingRange(null);
            setAutoLobbySec(null);
            setSyncNotice(null);
            setScreen('PLAYING');
            engineRef.current?.startMatch({
              mode: 'RANKED',
              teamSize: 1,
              mapId: selectedMap,
              playerFighterId: selectedFighter,
              opponentFighterId: entry.mainFighterId,
              opponentName: entry.nickname,
              playerName: activeProfile.nickname,
            });
          }}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
    </div>
  );
}
