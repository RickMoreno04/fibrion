import type { ServiceKey } from '../catalog'

export type Category =
  | 'compute'
  | 'storage'
  | 'databases'
  | 'analytics'
  | 'ml'
  | 'networking'
  | 'security'
  | 'iot'
  | 'media'
  | 'migration'
  | 'devtools'
  | 'management'
  | 'euc'
  | 'integration'
  | 'cost'
  | 'frontend'
  | 'specialty'
  | 'wordplay'

export type SeedTier = 1 | 2 | 3 | 4 | 5 | 6

/** One prompt as authored: service keys from the catalog, each with its curated rarity tier. */
export type PromptSource = {
  text: string
  category: Category
  answers: Partial<Record<ServiceKey, SeedTier>>
}

/** Five prompts per day, in order. Day n of the list is LAUNCH_DAY + n. */
export type DaySource = [PromptSource, PromptSource, PromptSource, PromptSource, PromptSource]
