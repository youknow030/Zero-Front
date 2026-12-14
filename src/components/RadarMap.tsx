import React, { useEffect, useRef } from 'react';
import { Enemy } from '../types/game';

interface RadarMapProps {
  playerPos: { x: number; z: number; angle: number };
  enemies: Enemy[];
  objectivePos?: { x: number; z: number };
}

export const RadarMap: React.FC<RadarMapProps> = ({ playerPos, enemies, objectivePos }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const radarSweepAngleRef = useRef(0);
  const dataRef = useRef({ playerPos, enemies, objectivePos });

  useEffect(() => {
    dataRef.current = { playerPos, enemies, objectivePos };
  }, [playerPos, enemies, objectivePos]);

  useEffect(() => {
    let animId: number;
    let lastDrawTime = 0;

    // Pre-render static radar rings/grid once onto an offscreen canvas
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 130;
    bgCanvas.height = 130;
    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      const size = 130;
      const center = size / 2;
      const radius = size * 0.45;
      bgCtx.beginPath();
      bgCtx.arc(center, center, radius, 0, Math.PI * 2);
      bgCtx.fillStyle = 'rgba(6, 14, 25, 0.88)';
      bgCtx.fill();
      bgCtx.strokeStyle = 'rgba(0, 210, 255, 0.45)';
      bgCtx.lineWidth = 1.5;
      bgCtx.stroke();

      [0.35, 0.7, 1.0].forEach((ratio) => {
        bgCtx.beginPath();
        bgCtx.arc(center, center, radius * ratio, 0, Math.PI * 2);
        bgCtx.strokeStyle = 'rgba(0, 210, 255, 0.15)';
        bgCtx.stroke();
      });

      bgCtx.beginPath();
      bgCtx.moveTo(center - radius, center);
      bgCtx.lineTo(center + radius, center);
      bgCtx.moveTo(center, center - radius);
      bgCtx.lineTo(center, center + radius);
      bgCtx.strokeStyle = 'rgba(0, 210, 255, 0.18)';
      bgCtx.stroke();

      bgCtx.fillStyle = '#00f0ff';
      bgCtx.font = 'bold 10px Orbitron, sans-serif';
      bgCtx.textAlign = 'center';
      bgCtx.fillText('N', center, center - radius + 14);
    }

    let cachedGradient: CanvasGradient | null = null;

    const render = (now: number) => {
      animId = requestAnimationFrame(render);
      if (now - lastDrawTime < 50) return; // 20 FPS radar refresh is crisp and lightweight
      lastDrawTime = now;

      radarSweepAngleRef.current += 0.12;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { playerPos: pPos, enemies: ens, objectivePos: objPos } = dataRef.current;
      const size = canvas.width;
      const center = size / 2;
      const radius = size * 0.45;
      const radarScale = 2.2;

      if (!cachedGradient) {
        cachedGradient = ctx.createRadialGradient(center, center, 0, center, center, radius);
        cachedGradient.addColorStop(0, 'rgba(0, 240, 255, 0.18)');
        cachedGradient.addColorStop(1, 'rgba(0, 210, 255, 0.02)');
      }

      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(bgCanvas, 0, 0);

      // Radar sweep cone
      const sweep = radarSweepAngleRef.current;
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, sweep - 0.4, sweep);
      ctx.closePath();
      ctx.fillStyle = cachedGradient;
      ctx.fill();

      const cos = Math.cos(-pPos.angle);
      const sin = Math.sin(-pPos.angle);

      // Render Enemies
      for (let i = 0; i < ens.length; i++) {
        const enemy = ens[i];
        if (enemy.hp <= 0) continue;
        const dx = (enemy.x - pPos.x) * radarScale;
        const dz = (enemy.z - pPos.z) * radarScale;
        const rx = dx * cos - dz * sin;
        const rz = dx * sin + dz * cos;
        const distSq = rx * rx + rz * rz;
        const maxR = radius - 4;
        if (distSq <= maxR * maxR) {
          ctx.beginPath();
          ctx.arc(center + rx, center + rz, enemy.type === 'titan_boss' ? 5 : 3.5, 0, Math.PI * 2);
          ctx.fillStyle =
            enemy.type === 'titan_boss'
              ? '#ff0055'
              : enemy.type === 'kamikaze'
              ? '#f97316'
              : enemy.type === 'support_medic'
              ? '#10b981'
              : enemy.type === 'stealth'
              ? '#a855f7'
              : '#ef4444';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Objective Marker (Gold Diamond)
      if (objPos) {
        const dx = (objPos.x - pPos.x) * radarScale;
        const dz = (objPos.z - pPos.z) * radarScale;
        const rx = dx * cos - dz * sin;
        const rz = dx * sin + dz * cos;
        const dist = Math.sqrt(rx * rx + rz * rz);

        const clampedDist = Math.min(dist, radius - 8);
        const factor = dist > 0 ? clampedDist / dist : 0;
        const ox = center + rx * factor;
        const oz = center + rz * factor;

        ctx.save();
        ctx.translate(ox, oz);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(-3.5, -3.5, 7, 7);
        ctx.restore();
      }

      // Player Arrow at center
      ctx.beginPath();
      ctx.moveTo(center, center - 7);
      ctx.lineTo(center - 5, center + 6);
      ctx.lineTo(center, center + 3);
      ctx.lineTo(center + 5, center + 6);
      ctx.closePath();
      ctx.fillStyle = '#00f0ff';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="relative p-1 rounded-xl sci-box border border-cyan-500/40">
      <canvas ref={canvasRef} width={130} height={130} className="rounded-full" />
      <div className="absolute top-1 left-2 text-[9px] font-orbitron tracking-widest text-cyan-400/80">
        RADAR 40M
      </div>
    </div>
  );
};
