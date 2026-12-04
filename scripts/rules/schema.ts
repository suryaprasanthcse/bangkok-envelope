// zod schema for rules/*.yaml (BLUEPRINT §10, stage S2).
import { z } from 'zod';

export const Status = z.enum(['V', 'I', 'A']);
export const Model = z.enum(['envelope', 'limit', 'check', 'info', 'warning', 'note']);
export const BuildingType = z.enum(['condo', 'office', 'hotel']);

export const Citation = z.object({
  source: z.string().regex(/^S\d+[a-z]?$/),
  clause: z.string().min(1),
  page: z.number().int().positive().optional(),
  quoteTh: z.string().min(8).optional(),
  glossEn: z.string().min(1),
});

export const Rule = z
  .object({
    id: z.string().regex(/^(Z|B|SA|EIA|P)\d+$/),
    title: z.string().min(1),
    status: Status,
    decision: z
      .string()
      .regex(/^D-\d{3}$/)
      .optional(),
    model: Model,
    appliesTo: z.array(BuildingType).min(1),
    appliesWhen: z.string().min(1),
    params: z.record(z.string(), z.unknown()),
    citations: z.array(Citation).min(1),
  })
  .strict()
  .superRefine((r, ctx) => {
    if (r.status !== 'V' && !r.decision) {
      ctx.addIssue({ code: 'custom', message: `${r.id}: status ${r.status} needs a decision ID (CLAUDE.md rule 6)` });
    }
  });

export const QuotedCitation = Citation.extend({ quoteTh: z.string().min(8) });

export const Pack = z
  .object({
    pack: z
      .object({
        id: z.string(),
        title: z.string(),
        version: z.string(),
        zone: z.string(),
        demoSubArea: z.string(),
        buildingTypes: z.array(BuildingType),
        legalBasis: z.array(QuotedCitation).min(1),
        notApplicable: z.array(QuotedCitation.extend({ id: z.string().regex(/^NA\d+$/), title: z.string() })),
      })
      .strict(),
    rules: z.array(Rule).min(1),
  })
  .strict();

export type PackInput = z.infer<typeof Pack>;
export type RuleInput = z.infer<typeof Rule>;
export type CitationInput = z.infer<typeof Citation>;
