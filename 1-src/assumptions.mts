import { FLY_SPECIES } from "./types.mjs";

export const ADULT_LIFESPAN = {
    [FLY_SPECIES.MELANOGASTER]: 20,
    [FLY_SPECIES.HYEDIA]: 15,
}

// Reverse Feeding is suppressed for these days as linear percent coming up
export const FEED_REDUCE_DRY = 5;
export const FEED_REDUCE_DIRTY = 7;
