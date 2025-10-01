import { ADULT_LIFESPAN, FEED_REDUCE_DRY, FEED_REDUCE_DIRTY, HATCH_POPULATION_INCREASE_AMOUNT, HATCH_POPULATION_INCREASE_DAYS, ESTIMATE_TIMELINE_MAX_GAP_DAYS, END__GENERATION_DECLINE_PERCENTAGE, END__GENERATION_DECLINE_DAYS as END_GENERATION_DECLINE_DAYS, CARRY_CAPACITY_WINDOW_DAYS } from "../assumptions.mjs";
import { FLY_EVENT, FLY_SPECIES, HistoricalDay } from "../types.mjs";
import { Culture } from "./Culture.mjs";
import { Day } from "./Day.mjs";


/* Abstract Utilities used to build Historical Culture */

export const fillInCultureTimeline = (culture:Culture, skipLargeGap:true):Day[] => {
    if(culture.duration < 2) return [];

    const historicalPopulations = culture.timeline.filter(day => day.initialPopulation > 0);
    if(historicalPopulations.length === 0) return culture.timeline;

    for(let i = 0; i < historicalPopulations.length - 1; i++) {
        const current = historicalPopulations[i];
        const next = historicalPopulations[i + 1];
        const gap = next.day - current.day;

        // Skip interpolation if gap too wide
        if(skipLargeGap && gap > ESTIMATE_TIMELINE_MAX_GAP_DAYS) 
            continue;

        for(let j = 0; j <= gap; j++) {
            const d = culture.getDay(current.day + j);
            if(j > 0 && j < gap) {
                // d.addPopulationAdjustment(
                //     estimatePopulationExponentially(current, d.day, next),
                //     `Expotential Estimated between days ${current.day} and ${next.day}`
                // );
                d.addPopulationAdjustment(
                    estimatePopulationWithDDLG(current, d.day, next),
                    `DDLG Estimated between days ${current.day} and ${next.day}`
                );
            }
        }
    }

    return culture.timeline.sort((a, b) => a.day - b.day);
};



//Expotential Population Estimation
export const estimatePopulationExponentially = (previousDay: Day, day: number, nextRecorded: Day):number => {
    let startPop = previousDay.population;
    let endPop = nextRecorded.population;

    if(startPop === undefined || endPop === undefined) {
        throw new Error("Both previousDayRecord and nextRecordedDay must have population defined");
    }

    const dayDiff = nextRecorded.day - previousDay.day;
    const daysSinceStart = day - previousDay.day;

    if(dayDiff <= 0) {
        throw new Error("nextRecordedDay must be after previousDayRecord");
    }

    // Edge case: avoid division by zero
    if(startPop === 0) startPop = 1; // "pretend" at least 1 adult
    if(endPop === 0) endPop = 1;     // likewise for decay

    const growthFactor = Math.pow(endPop / startPop, 1 / dayDiff);
    const estimated:number = startPop * Math.pow(growthFactor, daysSinceStart);
    return Math.round(estimated);
};


/**
 * Dynamic Density Limit Growth (DDLG)
 * - Interpolates population assuming density-limited growth curve
 * - Uses logistic-like smoothing rather than pure exponential
 */
export const estimatePopulationWithDDLG = (previousDay:Day, day:number, nextRecorded:Day): number => {
    let startPop = previousDay.population;
    let endPop = nextRecorded.population;

    if(startPop === undefined || endPop === undefined) {
        throw new Error("Both previousDay and nextRecorded must have population defined");
    }

    const dayDiff = nextRecorded.day - previousDay.day;
    const daysSinceStart = day - previousDay.day;

    if(dayDiff <= 0) {
        throw new Error("nextRecorded.day must be after previousDay.day");
    }

    // Edge cases
    if(startPop <= 0) startPop = 1;
    if(endPop <= 0) endPop = 1;

    // Carrying capacity approximation = max(start, end) * 1.5 (tunable)
    const K = Math.max(startPop, endPop) * 1.5;

    // Logistic growth factor
    const r = Math.log((endPop * (K - startPop)) / (startPop * (K - endPop))) / dayDiff;

    // Logistic growth equation: P(t) = K / (1 + ((K - P0)/P0) * exp(-r*t))
    const P0 = startPop;
    const t = daysSinceStart;

    const numerator = K;
    const denominator = 1 + ((K - P0) / P0) * Math.exp(-r * t);

    const estimated = numerator / denominator;
    return Math.round(estimated);
};


export const reverseFeeding = (days: Day[]): Day[] => {
    for(const day of days) {
        if(!day.fed || day.fed <= 0) 
            continue;

        const fedAmount = day.fed;

        /* Add directly to current day population */
        day.addPopulationAdjustment(fedAmount, `Fed on this day ${day.day}`);


        /* Add to sequential day populations within generation lifespan */
        /* ************************************************************ */
        //TODO; this should run before Insert_Events; but maybe still detect FLY_EVENT.HATCH
        const lifespan = ADULT_LIFESPAN[day.culture?.species ?? FLY_SPECIES.MELANOGASTER];

        const generationStart:Day|undefined = day.previousEventAny([FLY_EVENT.HATCH, FLY_EVENT.SEEDED], lifespan - 5); //Buffer to expect adults would at least life 5 more days 
        const generationStartDay:number = generationStart?.day ?? day.day; //TODO maybe limit to 50% lifespan if unknown start???
        const lastImpactedDay:number = Math.min(generationStartDay + lifespan, days[days.length - 1].day);

        for(let d = day.day + 1; d <= lastImpactedDay; d++) {
            const targetDay = days[d];
            let addAmount = fedAmount;

            const upcomingDryEvent:Day|undefined = targetDay.nextEventAny([FLY_EVENT.REHYDRATE, FLY_EVENT.END_DRY], lastImpactedDay);
            const upcomingDirtyEventDay:Day|undefined = targetDay.nextEventAny([FLY_EVENT.CLEAN, FLY_EVENT.END_DIRTY], lastImpactedDay);


            //Adjust for REHYDRATE / END_DRY within FEED_REDUCE_DRY days
            if(upcomingDryEvent) {
                const daysFromEvent = targetDay.day - upcomingDryEvent.day;
                if(daysFromEvent >= 0 && daysFromEvent < FEED_REDUCE_DRY) {
                    const reduceFactor = ((FEED_REDUCE_DRY - daysFromEvent) / FEED_REDUCE_DRY);
                    addAmount *= 1 - reduceFactor / FEED_REDUCE_DRY; //Linear reduction
                }
            }

            //Adjust for CLEAN / END_DIRTY within FEED_REDUCE_DIRTY days
            else if(upcomingDirtyEventDay) {
                const daysFromEvent = targetDay.day - upcomingDirtyEventDay.day;
                if(daysFromEvent >= 0 && daysFromEvent < FEED_REDUCE_DIRTY) {
                    const reduceFactor = (daysFromEvent + 1) / FEED_REDUCE_DIRTY;
                    addAmount *= 1 - reduceFactor / FEED_REDUCE_DIRTY;
                }
            }

            targetDay.addPopulationAdjustment(addAmount, `Reverse feeding ${fedAmount} from day ${day.day}`);

            //Stop at Key Events
            if(targetDay.event !== undefined && [FLY_EVENT.CLEAN, FLY_EVENT.END, FLY_EVENT.END_DRY, FLY_EVENT.END_DIRTY].includes(targetDay.event)) 
                break;
        }
    }

    return days;
};


export const identifyAndAddHatchEvent = (culture:Culture, addAllHatchEvents:boolean = true):Day|undefined => {
    let currentDay:Day|undefined = culture.getDay(0);
    while(currentDay !== undefined) {
         let sustainedPopulation:boolean|undefined = currentDay.proceedingPopulationFloor(currentDay.population + HATCH_POPULATION_INCREASE_AMOUNT, HATCH_POPULATION_INCREASE_DAYS);

        if(sustainedPopulation) {
            currentDay.event = FLY_EVENT.HATCH;

            if(!addAllHatchEvents)
                return currentDay;
            else
                currentDay = culture.getDay(currentDay.day + HATCH_POPULATION_INCREASE_AMOUNT);
        }

        currentDay = currentDay.getNextDay();
    }

    return culture.firstHatchDay;
};



export const detectEndFirstGeneration = (culture:Culture):Day|undefined => {
    if(!culture.timeline || culture.timeline.length === 0) return undefined;

    // Step 1. Find first HATCH event
    const hatchDay:Day|undefined = culture.firstHatchDay;
    if(!hatchDay) return undefined;

    // Step 2. Traverse forward to find peak (stop at first decline)
    let peakPop = hatchDay.population ?? 0;
    let peakIndex = hatchDay.getIndex();

    for(let i = (hatchDay.getIndex() + 1); i < culture.timeline.length; i++) {
        const d = culture.timeline[i];
        if(!d || d.population === undefined) 
            continue;

        if(d.population >= peakPop) {
            peakPop = d.population;
            peakIndex = i;

        } else {
            break; //First Decline
        }
    }

    if(peakPop < HATCH_POPULATION_INCREASE_AMOUNT) return undefined;

    // Step 3. Continue iterating until a 5-day window is consistently below threshold
    const declineMaxPopulation = peakPop * (1.0 - END__GENERATION_DECLINE_PERCENTAGE);
    let declineStartDay:Day|undefined = hatchDay.getNextDay();
    
    while(declineStartDay !== undefined) {
        if(declineStartDay.proceedingPopulationCeiling(declineMaxPopulation, END_GENERATION_DECLINE_DAYS) === true)
            return culture.getDay(declineStartDay.day + END_GENERATION_DECLINE_DAYS);

        declineStartDay = declineStartDay.getNextDay()
    }

    return undefined;
};


