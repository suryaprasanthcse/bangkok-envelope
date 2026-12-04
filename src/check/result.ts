import { rule } from '../rules/helpers';
import type { RuleId } from '../rules/types';

export type Outcome = 'pass' | 'fail' | 'not checked' | 'info';

export interface CheckItem {
  id: string;
  ruleId: RuleId;
  label: string;
  result: Outcome;
  value: number | string;
  limit: number | string;
  unit: string;
  status: 'V' | 'I' | 'A';
  citation: string;
  reason?: string;
  decision?: string;
}

export function item(
  id: string,
  ruleId: RuleId,
  label: string,
  result: Outcome | boolean,
  value: CheckItem['value'],
  limit: CheckItem['limit'],
  unit = '',
  reason?: string,
): CheckItem {
  const data = rule(ruleId);
  return {
    id,
    ruleId,
    label,
    result: typeof result === 'boolean' ? (result ? 'pass' : 'fail') : result,
    value,
    limit,
    unit,
    status: data.status,
    citation: [...new Set(data.citations.map(({ source, clause }) => `${source} ${clause}`))].join(' · '),
    ...(data.decision ? { decision: data.decision } : {}),
    ...(reason ? { reason } : {}),
  };
}
