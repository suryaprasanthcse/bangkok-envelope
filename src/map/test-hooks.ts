import type { PlotInput, SiteContext } from '../engine/types';
import type { Vec2 } from '../geo/projection';
import type { FullResult } from '../worker/protocol';

export interface FixtureControls {
  load: (fixture: 'R1' | 'L1', width?: number) => void;
  loadPlot: (input: PlotInput, site?: SiteContext | 'committed') => void;
  result: () => FullResult | undefined;
  projectVertex: (index: number, dx?: number, dy?: number) => { x: number; y: number } | undefined;
  projectPoint: (point: Vec2) => { x: number; y: number } | undefined;
  setVertex: (index: number, point: Vec2) => void;
  ring: () => Vec2[];
}

declare global {
  interface Window {
    __envelopeFixture?: FixtureControls;
  }
}
