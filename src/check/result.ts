import { rule } from '../rules/helpers';
import type { RuleId, Status } from '../rules/types';

export type Outcome = 'pass' | 'fail' | 'not checked' | 'info';

/** One plot edge's measured clearance for a setback check (Edge numbers match the UI: 1-based, ring order). */
export interface EdgeMeasurement {
  /** 1-based plot edge number, as in the "Plot edge" selector */
  edge: number;
  /** road-side, side, rear (facing away from a road edge) or water edge */
  side: 'road' | 'side' | 'rear' | 'water';
  measured: number;
  required: number;
  pass: boolean;
}

export interface RuleBasis {
  ruleId: RuleId;
  status: Status;
  decision?: string;
}

export interface CheckItem {
  id: string;
  /** primary rule (the one the check is named after) */
  ruleId: RuleId;
  /** every rule the result depends on, primary first */
  ruleIds: RuleId[];
  basis: RuleBasis[];
  label: string;
  result: Outcome;
  value: number | string;
  limit: number | string;
  unit: string;
  /** the weakest status of all rules in ruleIds (V > I > A): never stronger than any rule used */
  status: Status;
  citation: string;
  reason?: string;
  decision?: string;
  edges?: EdgeMeasurement[];
}

const STRENGTH: Record<Status, number> = { V: 2, I: 1, A: 0 };

/** The weakest of the given statuses (A is weaker than I, which is weaker than V). */
export function weakestStatus(statuses: Status[]): Status {
  return statuses.reduce<Status>((weakest, s) => (STRENGTH[s] < STRENGTH[weakest] ? s : weakest), 'V');
}

export function statusStrength(status: Status): number {
  return STRENGTH[status];
}

export function item(
  id: string,
  rules: RuleId | RuleId[],
  label: string,
  result: Outcome | boolean,
  value: CheckItem['value'],
  limit: CheckItem['limit'],
  unit = '',
  reason?: string,
): CheckItem {
  const ruleIds = [...new Set(Array.isArray(rules) ? rules : [rules])];
  const data = ruleIds.map((ruleId) => rule(ruleId));
  const basis = data.map(({ id: ruleId, status, decision }) => ({
    ruleId,
    status,
    ...(decision ? { decision } : {}),
  }));
  const decisions = [...new Set(data.flatMap(({ decision }) => (decision ? [decision] : [])))];
  return {
    id,
    ruleId: ruleIds[0],
    ruleIds,
    basis,
    label,
    result: typeof result === 'boolean' ? (result ? 'pass' : 'fail') : result,
    value,
    limit,
    unit,
    status: weakestStatus(data.map(({ status }) => status)),
    citation: [
      ...new Set(
        data.flatMap(({ citations }) => citations.map(({ source, clause }) => `${source} ${clause}`)),
      ),
    ].join(' · '),
    ...(decisions.length ? { decision: decisions.join(', ') } : {}),
    ...(reason ? { reason } : {}),
  };
}
