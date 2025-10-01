import { ADULT_LIFESPAN, FEED_REDUCE_DIRTY, FEED_REDUCE_DRY } from "../assumptions.mjs";
import { FLY_EVENT, FLY_SPECIES, HistoricalCulture, HistoricalDay } from "../types.mjs";
import { Culture } from "./Culture.mjs";
import { Day } from "./Day.mjs";
import { fillInCultureTimeline, identifyAndAddHatchEvent, reverseFeeding } from "./estimation-utilties.mjs";


const LIFE_CYCLE = [FLY_EVENT.SEEDED, FLY_EVENT.LARVAE, FLY_EVENT.COCOON, FLY_EVENT.HATCH];



export const cleanCulture = (culture:Culture): Culture => {

    identifyAndAddHatchEvent(culture);

    // alignFirstHatchEvent(culture);

    const days: Day[] = fillInCultureTimeline(culture);
    days.forEach(d => d.timeline = days);

    reverseFeeding(days);

    return culture;
};

