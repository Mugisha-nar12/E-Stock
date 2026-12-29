import { z } from 'zod';
import { categoryInputSchema } from './category.js';
import { requiredText } from './fields.js';
import { locationInputSchema } from './location.js';

export const businessTypeSchema = z.enum([
  'GROCERY',
  'BEVERAGES',
  'PHARMACY',
  'RESTAURANT',
  'CLOTHING',
  'COSMETICS',
  'ELECTRONICS',
  'HARDWARE',
  'AGRICULTURE',
  'STATIONERY',
  'AUTO_PARTS',
  'FURNITURE',
  'OTHER',
]);
export type BusinessType = z.infer<typeof businessTypeSchema>;

export const MAX_SUGGESTED_CATEGORIES = 20;
export const MAX_SUGGESTED_LOCATIONS = 3;

const newLocationSchema = locationInputSchema.pick({ name: true, code: true, type: true });

/** What a company could start with. The Owner chooses what to keep. */
export const startingPointSchema = z.object({
  businessType: businessTypeSchema,
  categories: z.array(categoryInputSchema).max(MAX_SUGGESTED_CATEGORIES),
  locations: z.array(newLocationSchema).max(MAX_SUGGESTED_LOCATIONS),
});
export type StartingPoint = z.infer<typeof startingPointSchema>;

export const setupOptionsSchema = z.object({
  /** Guessed from the company's name, or `null` when the name does not say. */
  likelyBusinessType: businessTypeSchema.nullable(),
  /** Whether descriptions are sent to an outside AI service. */
  usesAi: z.boolean(),
  startingPoints: z.array(startingPointSchema),
});
export type SetupOptions = z.infer<typeof setupOptionsSchema>;

export const businessDescriptionSchema = z.object({ description: requiredText(500) });
export type BusinessDescription = z.output<typeof businessDescriptionSchema>;

export const setupSuggestionSchema = startingPointSchema.extend({
  source: z.enum(['AI', 'BUILT_IN']),
});
export type SetupSuggestion = z.infer<typeof setupSuggestionSchema>;

/** The categories and locations that the Owner chose to keep. */
export const setupChoicesSchema = startingPointSchema.pick({ categories: true, locations: true });
export type SetupChoices = z.output<typeof setupChoicesSchema>;

/** Counts only what is new. Names and codes that the company already had are left alone. */
export const setupResultSchema = z.object({
  categoriesAdded: z.number().int(),
  locationsAdded: z.number().int(),
});
export type SetupResult = z.infer<typeof setupResultSchema>;
