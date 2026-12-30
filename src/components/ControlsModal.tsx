import { X } from 'lucide-react';
import { FIGHTERS } from '../game/fighters';
import { FighterId } from '../game/types';

interface ControlsModalProps {
  selectedFighterId: FighterId;
  onClose: () => void;
}

export function ControlsModal({ selectedFighterId, onClose }: ControlsModalProps) {
  const f = FIGHTERS[selectedFighterId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#120b15]/85 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl border border-[#e5b856]/40 bg-[#1c1322] p-6 text-[#f8ede3] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#e5b856]/25 pb-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#f7e7d3]">조작법 & 무공 비급</h2>
            <p className="text-xs text-[#cbb8c6]">
              1인칭 광시야 고정 · 1vs1~4vs4 전술 팀전 · 왼손 집중 키 배치 + 마우스 시점/공격
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#e5b856]/30 p-1.5 text-[#e8d5c4] transition hover:border-[#e5b856] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          {[
            ['W A S D', '전후좌우 3D 자유 이동'],
            ['마우스 이동 (클릭)', '360° 시점 회전 (조준)'],
            ['← / → 방향키', '보조 시점 회전'],
            ['Shift', '무적 회피 대시'],
            ['Space', '도약 / 엄폐물 올라타기'],
            ['Z (유지)', '방어 / 타이밍 패링'],
            ['좌클릭', '킥 3단 콤보'],
            ['우클릭', '펀치 3단 콤보'],
            ['Q / F / C', '돌진기 / 원거리기 / 광역기'],
            ['R', '초필살기 (체력 40%↓ or 기 100)'],
            ['E', '3초 시간 되감기'],
            ['Tab', '가까운 적 표적 고정'],
          ].map(([k, desc]) => (
            <div key={k} className="border border-[#e5b856]/20 bg-[#261a2e] px-2.5 py-2">
              <div className="font-mono text-[11px] font-bold text-[#f2c464]">{k}</div>
              <div className="mt-0.5 text-[11px] text-[#e8d9de]">{desc}</div>
            </div>
          ))}
        </div>

        <div className="border border-[#e5b856]/25 bg-[#24182b] p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-serif text-base font-bold text-[#ffd6e4]">
              {f.name} ({f.hanja}) · {f.title}
            </span>
            <span className="text-[11px] text-[#f2c464]">{f.role} · {f.archetype}</span>
          </div>
          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <div className="border border-white/10 bg-[#18101d] p-2">
              <div className="font-mono text-[11px] text-[#f2c464]">Q · {f.moves.skillQ.name}</div>
              <div className="mt-0.5 text-[11px] text-[#d9c9d4]">{f.moves.skillQ.desc}</div>
            </div>
            <div className="border border-white/10 bg-[#18101d] p-2">
              <div className="font-mono text-[11px] text-[#5ce0cb]">F · {f.moves.skillF.name}</div>
              <div className="mt-0.5 text-[11px] text-[#d9c9d4]">{f.moves.skillF.desc}</div>
            </div>
            <div className="border border-white/10 bg-[#18101d] p-2">
              <div className="font-mono text-[11px] text-[#ff8fb1]">C · {f.moves.skillC.name}</div>
              <div className="mt-0.5 text-[11px] text-[#d9c9d4]">{f.moves.skillC.desc}</div>
            </div>
            <div className="border border-[#ff6b8b]/40 bg-[#2d1424] p-2">
              <div className="font-mono text-[11px] text-[#ffad70]">R · {f.moves.superName}</div>
              <div className="mt-0.5 text-[11px] text-[#f2d6df]">{f.moves.superDesc}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
