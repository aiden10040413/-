import React, { useState } from 'react';
import { Trophy, History, User as UserIcon, X, LogOut, Check } from 'lucide-react';
import { FIGHTERS, getTierColor, getTierForRating } from '../game/fighters';
import { getFighterPortraitUrl } from '../game/pixelSprites';
import { LeaderboardEntry, MatchRecord, PlayerProfile } from '../game/types';

interface LeaderboardModalProps {
  open: boolean;
  initialTab: 'rank' | 'profile';
  onClose: () => void;
  entries: LeaderboardEntry[];
  loading: boolean;
  profile: PlayerProfile;
  isSignedIn: boolean;
  userEmail: string | null;
  history: MatchRecord[];
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateNickname: (nickname: string) => Promise<void>;
  onChallengeRival: (entry: LeaderboardEntry) => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  initialTab,
  onClose,
  entries,
  loading,
  profile,
  isSignedIn,
  userEmail,
  history,
  onSignIn,
  onSignOut,
  onUpdateNickname,
  onChallengeRival,
}) => {
  const [tab, setTab] = useState<'rank' | 'profile'>(initialTab);
  const [editingName, setEditingName] = useState(profile.nickname);
  const [savingName, setSavingName] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  if (!open) return null;

  const tier = getTierForRating(profile.rating);
  const totalMatches = profile.wins + profile.losses;
  const winRate = totalMatches > 0 ? Math.round((profile.wins / totalMatches) * 100) : 0;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = editingName.trim().slice(0, 20);
    if (!cleaned) return;
    setSavingName(true);
    try {
      await onUpdateNickname(cleaned);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 10, 19, 0.78)' }}
      onClick={onClose}
    >
      <div
        className="wuxia-panel relative w-full max-w-2xl rounded-lg overflow-hidden text-[#fdf8f4]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e2b253]/25">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-xl font-bold tracking-wide text-[#fdf8f4]">
              무림 랭크전 및 계정
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[#140f18] rounded-md">
              <button
                type="button"
                onClick={() => setTab('rank')}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                  tab === 'rank'
                    ? 'bg-[#a52d27] text-[#fdf8f4]'
                    : 'text-[#d9c7c0] hover:text-[#fdf8f4]'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                랭킹
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingName(profile.nickname);
                  setTab('profile');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                  tab === 'profile'
                    ? 'bg-[#a52d27] text-[#fdf8f4]'
                    : 'text-[#d9c7c0] hover:text-[#fdf8f4]'
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" />
                내 전적
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-2 text-[#d9c7c0] hover:text-[#fdf8f4] rounded-md hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {tab === 'rank' ? (
          <div className="p-5 max-h-[65vh] overflow-y-auto wuxia-scroll">
            <div className="flex items-center justify-between text-xs text-[#c7b4ae] pb-3 border-b border-white/10">
              <span>실제 연동 플레이어와 무림 사범 기록이 함께 표시됩니다</span>
              <span className="tabular-nums">상위 {entries.length}명</span>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[#c7b4ae]">
                랭킹 정보를 불러오는 중입니다...
              </div>
            ) : (
              <div className="divide-y divide-white/8">
                {entries.map((entry, idx) => {
                  const total = entry.wins + entry.losses;
                  const wr = total > 0 ? Math.round((entry.wins / total) * 100) : 0;
                  const isMe = entry.ownerId === profile.ownerId && isSignedIn;
                  return (
                    <div
                      key={`${entry.ownerId}_${idx}`}
                      className={`flex items-center justify-between gap-3 py-3 px-2 rounded ${
                        isMe ? 'bg-[#e2b253]/12' : 'hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 text-center font-mono text-sm font-bold tabular-nums shrink-0 ${
                            idx === 0
                              ? 'text-[#f2b84b]'
                              : idx === 1
                                ? 'text-[#e0d8d5]'
                                : idx === 2
                                  ? 'text-[#d9956a]'
                                  : 'text-[#9e8d8b]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <img
                          src={getFighterPortraitUrl(entry.mainFighterId)}
                          alt={FIGHTERS[entry.mainFighterId].name}
                          className="w-10 h-10 rounded-md pixelated border border-white/15 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold truncate">
                              {entry.nickname}
                            </span>
                            {isMe && (
                              <span className="text-[11px] text-[#e2b253] shrink-0">
                                나
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-[#bfa9a4]">
                            <span style={{ color: getTierColor(entry.tier) }}>
                              {entry.tier}
                            </span>
                            <span>·</span>
                            <span>{FIGHTERS[entry.mainFighterId].name}</span>
                            <span>·</span>
                            <span className="tabular-nums">
                              {entry.wins}승 {entry.losses}패 ({wr}%)
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-sm font-bold tabular-nums text-[#f2b84b]">
                          {entry.rating} LP
                        </span>
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => onChallengeRival(entry)}
                            className="px-3 py-1.5 text-xs font-medium bg-[#3b2938] hover:bg-[#a52d27] text-[#fdf8f4] border border-[#e2b253]/30 rounded transition-colors whitespace-nowrap"
                          >
                            도전
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 max-h-[65vh] overflow-y-auto wuxia-scroll space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
              <div className="flex items-center gap-3.5">
                <img
                  src={getFighterPortraitUrl(profile.mainFighterId)}
                  alt={FIGHTERS[profile.mainFighterId].name}
                  className="w-14 h-14 rounded-lg pixelated border border-[#e2b253]/40"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-bold">
                      {profile.nickname}
                    </span>
                    <span
                      className="text-xs font-semibold"
                      style={{ color: getTierColor(tier) }}
                    >
                      {tier}
                    </span>
                  </div>
                  <div className="text-xs text-[#bfa9a4] mt-0.5 tabular-nums">
                    {isSignedIn
                      ? `Google 계정 연동됨 · ${userEmail ?? '클라우드 저장'}`
                      : '로컬 임시 기록 · 계정 연동 시 다른 사이트에서도 유지됩니다'}
                  </div>
                </div>
              </div>

              {isSignedIn ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-3.5 py-2 text-xs font-medium text-[#e0c9c4] hover:text-white border border-white/15 rounded-md hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  로그아웃
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-4 py-2 text-xs font-semibold bg-[#c83e37] hover:bg-[#a52d27] text-white rounded-md transition-colors whitespace-nowrap"
                >
                  Google 계정 연동
                </button>
              )}
            </div>

            {isSignedIn && (
              <form onSubmit={handleSaveName} className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs text-[#c7b4ae] mb-1.5">
                    무림 호칭 (랭킹 표시 이름)
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    placeholder="닉네임 입력 (최대 20자)"
                    className="w-full px-3 py-2 text-sm bg-[#16101a] border border-white/15 rounded-md text-white focus:outline-none focus:border-[#e2b253]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingName}
                  className="px-4 py-2 text-xs font-semibold bg-[#e2b253] hover:bg-[#c79333] text-[#1b1520] rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5"
                >
                  {savedNotice ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      저장됨
                    </>
                  ) : savingName ? (
                    '저장 중...'
                  ) : (
                    '호칭 저장'
                  )}
                </button>
              </form>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 bg-[#150f19] rounded-md border border-white/10">
                <div className="text-xs text-[#bfa9a4]">랭크 점수</div>
                <div className="font-mono text-lg font-bold tabular-nums text-[#f2b84b] mt-1">
                  {profile.rating}
                </div>
              </div>
              <div className="p-3 bg-[#150f19] rounded-md border border-white/10">
                <div className="text-xs text-[#bfa9a4]">승률</div>
                <div className="font-mono text-lg font-bold tabular-nums mt-1">
                  {winRate}%
                </div>
              </div>
              <div className="p-3 bg-[#150f19] rounded-md border border-white/10">
                <div className="text-xs text-[#bfa9a4]">최고 콤보</div>
                <div className="font-mono text-lg font-bold tabular-nums text-[#f7a8be] mt-1">
                  {profile.maxCombo}
                </div>
              </div>
              <div className="p-3 bg-[#150f19] rounded-md border border-white/10">
                <div className="text-xs text-[#bfa9a4]">시간 역행</div>
                <div className="font-mono text-lg font-bold tabular-nums text-[#5ec5d8] mt-1">
                  {profile.rewindSaves}회
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e2b253] mb-3">
                <History className="w-3.5 h-3.5" />
                최근 대련 기록
              </div>
              {history.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#9e8d8b] bg-[#150f19] rounded-md">
                  아직 기록된 대련이 없습니다.
                </div>
              ) : (
                <div className="divide-y divide-white/8">
                  {history.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-semibold shrink-0 ${
                            m.result === 'WIN' ? 'text-[#6bd4a8]' : 'text-[#ef7373]'
                          }`}
                        >
                          {m.result === 'WIN' ? '승리' : '패배'}
                        </span>
                        <span className="text-[#c7b4ae] truncate">
                          {FIGHTERS[m.playerFighterId].name} vs {m.opponentName} ({FIGHTERS[m.opponentFighterId].name})
                        </span>
                        <span className="text-[#9e8d8b] shrink-0">
                          · {m.mode === 'RANKED' ? '랭크전' : '자유전'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                        <span className="text-[#bfa9a4]">
                          {m.roundsWon}:{m.roundsLost}
                        </span>
                        {m.mode === 'RANKED' && (
                          <span
                            className={
                              m.ratingDelta >= 0 ? 'text-[#6bd4a8]' : 'text-[#ef7373]'
                            }
                          >
                            {m.ratingDelta >= 0 ? `+${m.ratingDelta}` : m.ratingDelta} LP
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
