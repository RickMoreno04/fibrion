import { z } from 'zod'

import { SIZE } from '@/lib/config'
export const Answer = z.strictObject({
  name: z.string().trim().min(1),
  aliases: z.array(z.string().min(1)).min(1),
  seedTier: z.literal([1, 2, 3, 4, 5, 6]),
})
export const Prompt = z.strictObject({
  id: z.string(),
  text: z.string().min(1).max(90),
  category: z.string().min(1),
  answers: z.array(Answer).min(8),
})
export const Day = z
  .strictObject({ date: z.iso.date(), prompts: z.array(Prompt).length(SIZE) })
  .refine((d) => d.prompts.every((p, i) => p.id === d.date + '-' + (i + 1)), 'Incorrect prompt IDs')
export type Prompt = z.infer<typeof Prompt>
export type Day = z.infer<typeof Day>

export type DayT = Day
