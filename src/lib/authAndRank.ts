import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DOJO_MASTERS, FIGHTER_IDS, getTierForRating } from '../game/fighters';
import {
  FighterId,
  LeaderboardEntry,
  MatchRecord,
  PlayerProfile,
} from '../game/types';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';

const LOCAL_PROFILE_KEY = 'hwayeong_guest_profile_v1';
const LOCAL_HISTORY_KEY = 'hwayeong_guest_history_v1';

const VALID_FIGHTERS: FighterId[] = FIGHTER_IDS;

export function sanitizeNickname(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '무명협객';
  return trimmed.slice(0, 20);
}

export function sanitizeFighterId(id: string | undefined): FighterId {
  return VALID_FIGHTERS.includes(id as FighterId) ? (id as FighterId) : 'seolhwa';
}

export function loadLocalProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      return {
        ownerId: 'guest',
        nickname: sanitizeNickname(parsed.nickname ?? '방랑협객'),
        rating: typeof parsed.rating === 'number' ? Math.max(0, Math.min(5000, Math.round(parsed.rating))) : 1000,
        wins: typeof parsed.wins === 'number' ? Math.max(0, Math.round(parsed.wins)) : 0,
        losses: typeof parsed.losses === 'number' ? Math.max(0, Math.round(parsed.losses)) : 0,
        streak: typeof parsed.streak === 'number' ? Math.max(0, Math.round(parsed.streak)) : 0,
        bestStreak: typeof parsed.bestStreak === 'number' ? Math.max(0, Math.round(parsed.bestStreak)) : 0,
        maxCombo: typeof parsed.maxCombo === 'number' ? Math.max(0, Math.round(parsed.maxCombo)) : 0,
        rewindSaves: typeof parsed.rewindSaves === 'number' ? Math.max(0, Math.round(parsed.rewindSaves)) : 0,
        mainFighterId: sanitizeFighterId(parsed.mainFighterId),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    ownerId: 'guest',
    nickname: '방랑협객',
    rating: 1000,
    wins: 0,
    losses: 0,
    streak: 0,
    bestStreak: 0,
    maxCombo: 0,
    rewindSaves: 0,
    mainFighterId: 'seolhwa',
  };
}

export function saveLocalProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MatchRecord[];
      if (Array.isArray(parsed)) return parsed.slice(0, 20);
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveLocalHistory(records: MatchRecord[]): void {
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(records.slice(0, 20)));
  } catch {
    // ignore
  }
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function syncCloudProfile(
  user: User,
  guestHint?: PlayerProfile,
): Promise<PlayerProfile> {
  const uid = user.uid;
  const profilePath = `playerProfiles/${uid}`;
  const boardPath = `leaderboard/${uid}`;

  try {
    const snap = await getDoc(doc(db, 'playerProfiles', uid));
    if (snap.exists()) {
      const d = snap.data();
      const loaded: PlayerProfile = {
        ownerId: uid,
        nickname: sanitizeNickname(String(d.nickname ?? user.displayName ?? '협객')),
        rating: Number(d.rating ?? 1000),
        wins: Number(d.wins ?? 0),
        losses: Number(d.losses ?? 0),
        streak: Number(d.streak ?? 0),
        bestStreak: Number(d.bestStreak ?? 0),
        maxCombo: Number(d.maxCombo ?? 0),
        rewindSaves: Number(d.rewindSaves ?? 0),
        mainFighterId: sanitizeFighterId(String(d.mainFighterId ?? 'seolhwa')),
      };
      return loaded;
    }

    const baseRating = Math.max(800, Math.min(1200, Math.round(guestHint?.rating ?? 1000)));
    const initialWins = Math.max(0, Math.min(100, Math.round(guestHint?.wins ?? 0)));
    const initialLosses = Math.max(0, Math.min(100, Math.round(guestHint?.losses ?? 0)));
    const initialCombo = Math.max(0, Math.min(999, Math.round(guestHint?.maxCombo ?? 0)));
    const initialRewinds = Math.max(0, Math.min(100000, Math.round(guestHint?.rewindSaves ?? 0)));
    const initialStreak = Math.max(0, Math.min(100, Math.round(guestHint?.streak ?? 0)));
    const initialBestStreak = Math.max(initialStreak, Math.min(100, Math.round(guestHint?.bestStreak ?? 0)));
    const nickname = sanitizeNickname(user.displayName ?? guestHint?.nickname ?? '무림협객');
    const mainFighterId = sanitizeFighterId(guestHint?.mainFighterId);

    const batch = writeBatch(db);
    batch.set(doc(db, 'playerProfiles', uid), {
      ownerId: uid,
      nickname,
      rating: baseRating,
      wins: initialWins,
      losses: initialLosses,
      streak: initialStreak,
      bestStreak: initialBestStreak,
      maxCombo: initialCombo,
      rewindSaves: initialRewinds,
      mainFighterId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leaderboard', uid), {
      ownerId: uid,
      nickname,
      rating: baseRating,
      tier: getTierForRating(baseRating),
      wins: initialWins,
      losses: initialLosses,
      streak: initialStreak,
      maxCombo: initialCombo,
      mainFighterId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ownerId: uid,
      nickname,
      rating: baseRating,
      wins: initialWins,
      losses: initialLosses,
      streak: initialStreak,
      bestStreak: initialBestStreak,
      maxCombo: initialCombo,
      rewindSaves: initialRewinds,
      mainFighterId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${profilePath}|${boardPath}`);
  }
}

export async function updateCloudNicknameAndMain(
  user: User,
  nickname: string,
  mainFighterId: FighterId,
): Promise<void> {
  const uid = user.uid;
  const safeName = sanitizeNickname(nickname);
  const safeFighter = sanitizeFighterId(mainFighterId);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'playerProfiles', uid), {
      nickname: safeName,
      mainFighterId: safeFighter,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', uid), {
      nickname: safeName,
      mainFighterId: safeFighter,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `playerProfiles/${uid}`);
  }
}

export function recordLocalMatchResult(params: {
  currentProfile: PlayerProfile;
  mode: 'RANKED' | 'QUICK';
  won: boolean;
  playerFighterId: FighterId;
  opponentName: string;
  opponentFighterId: FighterId;
  opponentRating: number;
  ratingDelta: number;
  maxCombo: number;
  rewindsUsed: number;
  roundsWon: number;
  roundsLost: number;
}): { nextProfile: PlayerProfile; matchRecord: MatchRecord } {
  const clampedDelta = Math.max(-60, Math.min(60, Math.round(params.ratingDelta)));
  const appliedDelta = params.mode === 'RANKED' ? clampedDelta : 0;
  const nextRating = Math.max(0, Math.min(5000, Math.round(params.currentProfile.rating + appliedDelta)));
  const nextWins = Math.max(0, Math.round(params.currentProfile.wins + (params.won ? 1 : 0)));
  const nextLosses = Math.max(0, Math.round(params.currentProfile.losses + (params.won ? 0 : 1)));
  const nextStreak = params.won ? Math.max(0, Math.round(params.currentProfile.streak + 1)) : 0;
  const nextBestStreak = Math.max(params.currentProfile.bestStreak, nextStreak);
  const nextMaxCombo = Math.max(params.currentProfile.maxCombo, Math.min(999, Math.round(params.maxCombo)));
  const nextRewindSaves = params.currentProfile.rewindSaves + Math.max(0, Math.round(params.rewindsUsed));
  const safeOpponentName = params.opponentName.trim().slice(0, 24) || '무림객';
  const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const nextProfile: PlayerProfile = {
    ...params.currentProfile,
    rating: nextRating,
    wins: nextWins,
    losses: nextLosses,
    streak: nextStreak,
    bestStreak: nextBestStreak,
    maxCombo: nextMaxCombo,
    rewindSaves: nextRewindSaves,
    mainFighterId: sanitizeFighterId(params.playerFighterId),
  };

  const matchRecord: MatchRecord = {
    id: matchId,
    mode: params.mode,
    result: params.won ? 'WIN' : 'LOSS',
    playerFighterId: sanitizeFighterId(params.playerFighterId),
    opponentName: safeOpponentName,
    opponentFighterId: sanitizeFighterId(params.opponentFighterId),
    opponentRating: Math.max(0, Math.min(5000, Math.round(params.opponentRating))),
    ratingDelta: appliedDelta,
    maxCombo: Math.max(0, Math.min(999, Math.round(params.maxCombo))),
    rewindsUsed: Math.max(0, Math.min(10, Math.round(params.rewindsUsed))),
    roundsWon: Math.max(0, Math.min(5, Math.round(params.roundsWon))),
    roundsLost: Math.max(0, Math.min(5, Math.round(params.roundsLost))),
    createdAtMs: Date.now(),
  };

  saveLocalProfile(nextProfile);
  saveLocalHistory([matchRecord, ...loadLocalHistory()]);
  return { nextProfile, matchRecord };
}

export async function recordCloudMatchResult(params: {
  user: User;
  currentProfile: PlayerProfile;
  mode: 'RANKED' | 'QUICK';
  won: boolean;
  playerFighterId: FighterId;
  opponentName: string;
  opponentFighterId: FighterId;
  opponentRating: number;
  ratingDelta: number;
  maxCombo: number;
  rewindsUsed: number;
  roundsWon: number;
  roundsLost: number;
}): Promise<{ nextProfile: PlayerProfile; matchRecord: MatchRecord }> {
  const uid = params.user.uid;
  const profileRef = doc(db, 'playerProfiles', uid);
  const boardRef = doc(db, 'leaderboard', uid);

  // Read live server documents first so stale client state never violates firestore.rules monotonicity checks
  const [profileSnap, boardSnap] = await Promise.all([getDoc(profileRef), getDoc(boardRef)]);

  const baseProfile: PlayerProfile = profileSnap.exists()
    ? {
        ownerId: uid,
        nickname: sanitizeNickname(String(profileSnap.data().nickname ?? params.currentProfile.nickname)),
        rating: Number(profileSnap.data().rating ?? 1000),
        wins: Number(profileSnap.data().wins ?? 0),
        losses: Number(profileSnap.data().losses ?? 0),
        streak: Number(profileSnap.data().streak ?? 0),
        bestStreak: Number(profileSnap.data().bestStreak ?? 0),
        maxCombo: Number(profileSnap.data().maxCombo ?? 0),
        rewindSaves: Number(profileSnap.data().rewindSaves ?? 0),
        mainFighterId: sanitizeFighterId(String(profileSnap.data().mainFighterId ?? params.playerFighterId)),
      }
    : {
        ...params.currentProfile,
        ownerId: uid,
        rating: Math.max(800, Math.min(1200, Math.round(params.currentProfile.rating))),
      };

  const clampedDelta = Math.max(-60, Math.min(60, Math.round(params.ratingDelta)));
  const appliedDelta = params.mode === 'RANKED' ? clampedDelta : 0;
  const nextRating = Math.max(0, Math.min(5000, Math.round(baseProfile.rating + appliedDelta)));
  const nextWins = Math.max(0, Math.round(baseProfile.wins + (params.won ? 1 : 0)));
  const nextLosses = Math.max(0, Math.round(baseProfile.losses + (params.won ? 0 : 1)));
  const nextStreak = params.won ? Math.max(0, Math.round(baseProfile.streak + 1)) : 0;
  const nextBestStreak = Math.max(baseProfile.bestStreak, nextStreak);
  const nextMaxCombo = Math.max(baseProfile.maxCombo, Math.min(999, Math.round(params.maxCombo)));
  const nextRewindSaves = Math.min(100000, baseProfile.rewindSaves + Math.max(0, Math.round(params.rewindsUsed)));
  const safeFighter = sanitizeFighterId(params.playerFighterId);
  const safeOpponentFighter = sanitizeFighterId(params.opponentFighterId);
  const safeOpponentName = params.opponentName.trim().slice(0, 24) || '무림객';
  const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    const batch = writeBatch(db);
    if (profileSnap.exists()) {
      batch.update(profileRef, {
        rating: nextRating,
        wins: nextWins,
        losses: nextLosses,
        streak: nextStreak,
        bestStreak: nextBestStreak,
        maxCombo: nextMaxCombo,
        rewindSaves: nextRewindSaves,
        mainFighterId: safeFighter,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(profileRef, {
        ownerId: uid,
        nickname: sanitizeNickname(baseProfile.nickname),
        rating: Math.max(800, Math.min(1200, nextRating)),
        wins: Math.min(100, nextWins),
        losses: Math.min(100, nextLosses),
        streak: nextStreak,
        bestStreak: nextBestStreak,
        maxCombo: nextMaxCombo,
        rewindSaves: nextRewindSaves,
        mainFighterId: safeFighter,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (boardSnap.exists()) {
      const boardExistingMaxCombo = Number(boardSnap.data().maxCombo ?? 0);
      const boardRating = Math.max(0, Math.min(5000, Math.round(Number(boardSnap.data().rating ?? baseProfile.rating) + appliedDelta)));
      const boardWins = Math.max(0, Math.round(Number(boardSnap.data().wins ?? baseProfile.wins) + (params.won ? 1 : 0)));
      const boardLosses = Math.max(0, Math.round(Number(boardSnap.data().losses ?? baseProfile.losses) + (params.won ? 0 : 1)));
      batch.update(boardRef, {
        rating: boardRating,
        tier: getTierForRating(boardRating),
        wins: boardWins,
        losses: boardLosses,
        streak: nextStreak,
        maxCombo: Math.max(boardExistingMaxCombo, nextMaxCombo),
        mainFighterId: safeFighter,
        updatedAt: serverTimestamp(),
      });
    } else {
      const safeCreateRating = Math.max(800, Math.min(1200, nextRating));
      batch.set(boardRef, {
        ownerId: uid,
        nickname: sanitizeNickname(baseProfile.nickname),
        rating: safeCreateRating,
        tier: getTierForRating(safeCreateRating),
        wins: nextWins,
        losses: nextLosses,
        streak: nextStreak,
        maxCombo: nextMaxCombo,
        mainFighterId: safeFighter,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'matches', matchId), {
      ownerId: uid,
      mode: params.mode,
      result: params.won ? 'WIN' : 'LOSS',
      playerFighterId: safeFighter,
      opponentName: safeOpponentName,
      opponentFighterId: safeOpponentFighter,
      opponentRating: Math.max(0, Math.min(5000, Math.round(params.opponentRating))),
      ratingDelta: appliedDelta,
      maxCombo: Math.max(0, Math.min(999, Math.round(params.maxCombo))),
      rewindsUsed: Math.max(0, Math.min(10, Math.round(params.rewindsUsed))),
      roundsWon: Math.max(0, Math.min(5, Math.round(params.roundsWon))),
      roundsLost: Math.max(0, Math.min(5, Math.round(params.roundsLost))),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    // Retry profile + leaderboard update without match log only if leaderboard doc was out of sync
    if (!boardSnap.exists()) {
      try {
        await updateDoc(profileRef, {
          rating: nextRating,
          wins: nextWins,
          losses: nextLosses,
          streak: nextStreak,
          bestStreak: nextBestStreak,
          maxCombo: nextMaxCombo,
          rewindSaves: nextRewindSaves,
          mainFighterId: safeFighter,
          updatedAt: serverTimestamp(),
        });
      } catch (innerErr) {
        handleFirestoreError(innerErr, OperationType.WRITE, `playerProfiles/${uid}`);
      }
    } else {
      handleFirestoreError(error, OperationType.WRITE, `matches/${matchId}`);
    }
  }

  return {
    nextProfile: {
      ...baseProfile,
      rating: nextRating,
      wins: nextWins,
      losses: nextLosses,
      streak: nextStreak,
      bestStreak: nextBestStreak,
      maxCombo: nextMaxCombo,
      rewindSaves: nextRewindSaves,
      mainFighterId: safeFighter,
    },
    matchRecord: {
      id: matchId,
      mode: params.mode,
      result: params.won ? 'WIN' : 'LOSS',
      playerFighterId: safeFighter,
      opponentName: safeOpponentName,
      opponentFighterId: safeOpponentFighter,
      opponentRating: params.opponentRating,
      ratingDelta: appliedDelta,
      maxCombo: params.maxCombo,
      rewindsUsed: params.rewindsUsed,
      roundsWon: params.roundsWon,
      roundsLost: params.roundsLost,
      createdAtMs: Date.now(),
    },
  };
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('rating', '>=', 0),
      where('rating', '<=', 5000),
      orderBy('rating', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    const realEntries: LeaderboardEntry[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const rating = Number(d.rating ?? 1000);
      return {
        ownerId: String(d.ownerId ?? docSnap.id),
        nickname: sanitizeNickname(String(d.nickname ?? '협객')),
        rating,
        tier: getTierForRating(rating),
        wins: Number(d.wins ?? 0),
        losses: Number(d.losses ?? 0),
        streak: Number(d.streak ?? 0),
        maxCombo: Number(d.maxCombo ?? 0),
        mainFighterId: sanitizeFighterId(String(d.mainFighterId ?? 'seolhwa')),
        isMaster: false,
      };
    });

    const combined = [...realEntries, ...DOJO_MASTERS];
    combined.sort((a, b) => b.rating - a.rating);
    return combined.slice(0, 20);
  } catch (error) {
    console.warn('Leaderboard fetch fallback:', error);
    return [...DOJO_MASTERS].sort((a, b) => b.rating - a.rating);
  }
}

export async function fetchMatchHistory(uid: string): Promise<MatchRecord[]> {
  const path = 'matches';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(15),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const ts = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
      return {
        id: docSnap.id,
        mode: d.mode === 'QUICK' ? 'QUICK' : 'RANKED',
        result: d.result === 'WIN' ? 'WIN' : 'LOSS',
        playerFighterId: sanitizeFighterId(String(d.playerFighterId ?? 'seolhwa')),
        opponentName: String(d.opponentName ?? '무림객'),
        opponentFighterId: sanitizeFighterId(String(d.opponentFighterId ?? 'heugun')),
        opponentRating: Number(d.opponentRating ?? 1000),
        ratingDelta: Number(d.ratingDelta ?? 0),
        maxCombo: Number(d.maxCombo ?? 0),
        rewindsUsed: Number(d.rewindsUsed ?? 0),
        roundsWon: Number(d.roundsWon ?? 0),
        roundsLost: Number(d.roundsLost ?? 0),
        createdAtMs: ts,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
