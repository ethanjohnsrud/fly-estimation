import { FLY_SPECIES } from "./types.mjs";

export const ADULT_LIFESPAN = {
    [FLY_SPECIES.MELANOGASTER]: 20,
    [FLY_SPECIES.HYDEI]: 15,
}

// Reverse Feeding is suppressed for these days as linear percent coming up
export const FEED_REDUCE_DRY = 5;
export const FEED_REDUCE_DIRTY = 7;

//Deteting Hatch Event
export const HATCH_POPULATION_INCREASE_AMOUNT = 50;
export const HATCH_POPULATION_INCREASE_DAYS = 5;

//Estimate gaps in population data
export const ESTIMATE_TIMELINE_MAX_GAP_DAYS = 5;

//Detect End of First Genration
export const END__GENERATION_DECLINE_PERCENTAGE = 0.2;
export const END__GENERATION_DECLINE_DAYS = 5;

//Idetify Carrying Capacity
export const CARRY_CAPACITY_WINDOW_DAYS = 4;
