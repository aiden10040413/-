import { useEffect, useRef } from 'react';
import { MAPS } from '../game/maps';
import { HudFighterInfo, MapId } from '../game/types';

interface TacticalMinimapProps {
  mapId: MapId;
  fighters: HudFighterInfo[];
  cameraYaw: number;
  zoneLabel: string;
  targetSlot: number | null;
}

export function TacticalMinimap({
  mapId,
  fighters,
  cameraYaw,
  zoneLabel,
  targetSlot,
}: TacticalMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const spec = MAPS[mapId];
    const size = canvas.width;
    const hs = spec.halfSize;
    const toPx = (wx: number) => ((wx + hs) / (hs * 2)) * size;
    const toPy = (wz: number) => ((wz + hs) / (hs * 2)) * size;
    const scale = size / (hs * 2);

    ctx.clearRect(0, 0, size, size);

    // Map background
    ctx.fillStyle = 'rgba(20, 14, 24, 0.9)';
    ctx.fillRect(0, 0, size, size);

    // Subtle tactical grid
    ctx.strokeStyle = 'rgba(255, 232, 214, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const p = (size / 4) * i;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    }

    // Platforms / site areas
    spec.obstacles.forEach((ob) => {
      if (ob.kind === 'platform') {
        ctx.fillStyle = 'rgba(232, 180, 108, 0.14)';
        ctx.fillRect(toPx(ob.x - ob.w / 2), toPy(ob.z - ob.d / 2), ob.w * scale, ob.d * scale);
        if (ob.label) {
          ctx.fillStyle = 'rgba(255, 224, 150, 0.78)';
          ctx.font = 'bold 11px "Gowun Batang", serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ob.label, toPx(ob.x), toPy(ob.z));
        }
      } else if (ob.kind === 'crate') {
        ctx.fillStyle = 'rgba(182, 142, 118, 0.52)';
        ctx.fillRect(toPx(ob.x - ob.w / 2), toPy(ob.z - ob.d / 2), ob.w * scale, ob.d * scale);
      } else if (ob.kind === 'wall' || ob.kind === 'pillar' || ob.kind === 'statue') {
        ctx.fillStyle = 'rgba(222, 206, 210, 0.78)';
        ctx.fillRect(toPx(ob.x - ob.w / 2), toPy(ob.z - ob.d / 2), ob.w * scale, ob.d * scale);
      } else if (ob.kind === 'roof') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 150, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(toPx(ob.x - ob.w / 2), toPy(ob.z - ob.d / 2), ob.w * scale, ob.d * scale);
        ctx.restore();
      }
    });

    // Player vision cone (matches Valorant tactical radar feel!)
    const player = fighters.find((f) => f.isPlayer);
    if (player && player.alive) {
      const px = toPx(player.x);
      const py = toPy(player.z);
      const dirAngle = -cameraYaw; // world forward is (cos yaw, -sin yaw) => canvas atan2(-sin, cos) = -yaw
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = 'rgba(126, 232, 212, 0.18)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, Math.min(92, 76 * scale), dirAngle - 0.72, dirAngle + 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Fighters on radar (allies always visible in teal, enemies shown when spotted!)
    const playerTeam = player?.team ?? 0;
    fighters.forEach((f) => {
      if (!f.alive) return;
      if (!f.isPlayer && f.team !== playerTeam && !f.spotted) return;
      const x = toPx(f.x);
      const y = toPy(f.z);
      if (f.isPlayer) {
        ctx.fillStyle = '#5eead4';
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (f.team === playerTeam) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(x, y, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        const isLocked = f.slot === targetSlot;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = isLocked ? '#ffe066' : '#ff4d6d';
        ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = isLocked ? 1.5 : 0.8;
        ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
        ctx.restore();
      }
    });

    // Crisp outer border
    ctx.strokeStyle = 'rgba(242, 184, 75, 0.52)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
  }, [mapId, fighters, cameraYaw, targetSlot]);

  return (
    <div className="pointer-events-none flex flex-col gap-1">
      <div className="flex items-center justify-between border border-[#e5b856]/40 bg-[#18101c]/90 px-2.5 py-1 text-[11px] font-medium text-[#f9ebd8]">
        <span>{MAPS[mapId].name}</span>
        <span className="text-[#f2c464]">{zoneLabel}</span>
      </div>
      <canvas ref={canvasRef} width={156} height={156} className="block shadow-lg" />
    </div>
  );
}
