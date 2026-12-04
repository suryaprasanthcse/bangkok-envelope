import { useEffect, useRef } from 'react';
import type { Step } from '../engine/types';
import { type Vec2 } from '../geo/projection';
import { localPolygons, type SiteData } from './site-data';

/** A local 2D plan when the browser cannot create a WebGL context. */
export function PlanView({ data, ring, step }: { data: SiteData; ring: Vec2[]; step?: Step }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext('2d');
    if (!element || !ctx) return;
    const draw = () => {
      const { width, height } = element.getBoundingClientRect();
      const ratio = Math.min(1.5, devicePixelRatio);
      element.width = width * ratio;
      element.height = height * ratio;
      ctx.scale(ratio, ratio);
      ctx.fillStyle = '#efede4';
      ctx.fillRect(0, 0, width, height);
      const center: Vec2 = ring.reduce<Vec2>(
        ([x, y], [px, py]) => [x + px / ring.length, y + py / ring.length],
        [0, 0],
      );
      const scale = Math.min(width, height) / 420;
      const path = (points: Vec2[], move: CanvasRenderingContext2D) => {
        points.forEach(([x, y], i) => {
          const px = width / 2 + (x - center[0]) * scale;
          const py = height / 2 - (y - center[1]) * scale;
          if (i === 0) move.moveTo(px, py);
          else move.lineTo(px, py);
        });
        move.closePath();
      };
      for (const feature of data.water.features) {
        if (!feature.geometry) continue;
        ctx.fillStyle = '#bacfd4';
        for (const polygon of localPolygons(feature.geometry)) {
          ctx.beginPath();
          polygon.forEach((contour) => path(contour, ctx));
          ctx.fill('evenodd');
        }
      }
      ctx.strokeStyle = '#fcfbf5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const { segments } of data.localRoads) {
        for (const { a, b } of segments) {
          if (Math.hypot(a[0] - center[0], a[1] - center[1]) < 450) path([a, b], ctx);
        }
      }
      ctx.stroke();
      ctx.beginPath();
      path(ring, ctx);
      ctx.fillStyle = '#b7d8d1';
      ctx.strokeStyle = '#13646a';
      ctx.fill();
      ctx.stroke();
      if (step) {
        ctx.beginPath();
        step.footprint.forEach((contour) => path(contour, ctx));
        ctx.fillStyle = '#18727a';
        ctx.fill('evenodd');
      }
    };
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    draw();
    return () => observer.disconnect();
  }, [data, ring, step]);

  return (
    <canvas
      ref={canvas}
      className="map plan-map"
      role="img"
      aria-label="2D site plan and envelope footprint"
    />
  );
}
