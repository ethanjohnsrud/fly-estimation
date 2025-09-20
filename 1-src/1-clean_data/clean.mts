import { ADULT_LIFESPAN, FEED_REDUCE_DIRTY, FEED_REDUCE_DRY } from "../assumptions.mjs";
import { FLY_EVENT, FLY_SPECIES, HistoricalCulture, HistoricalDay } from "../types.mjs";
import { fillInCultureTimeline } from "./clean-utilties.mjs";
import { HistoricalDayEstimation } from "./HistoricalDayEstimation.mjs";


const LIFE_CYCLE = [FLY_EVENT.SEEDED, FLY_EVENT.LARVAE, FLY_EVENT.COCOON, FLY_EVENT.HATCH];

export const cleanHistoricalData = ():void => {

//clean each historical culture
}




export const cleanCulture = (culture:HistoricalCulture): HistoricalDayEstimation[] => {

    const days: HistoricalDayEstimation[] = fillInCultureTimeline(culture);
    days.forEach(d => d.timeline = days);

    reverseFeeding(days);

    return days;
};


const reverseFeeding = (days: HistoricalDayEstimation[]): HistoricalDayEstimation[] => {
    for(const day of days) {
        if (!day.fed || day.fed <= 0) 
            continue;

        const fedAmount = day.fed;

        /* Add directly to current day population */
        day.addPopulationAdjustment(fedAmount, `Fed on this day ${day.day}`);


        /* Add to sequential day populations within generation lifespan */
        /* ************************************************************ */
        //TODO; this should run before Insert_Events; but maybe still detect FLY_EVENT.HATCH
        const generationStart:HistoricalDayEstimation|undefined = day.previousEventAny([FLY_EVENT.HATCH, FLY_EVENT.SEEDED], ADULT_LIFESPAN[day.species] - 5); //Buffer to expect adults would at least life 5 more days 
        const generationStartDay:number = generationStart?.day ?? day.day; //TODO maybe limit to 50% lifespan if unknown start???
        const lastImpactedDay:number = Math.min(generationStartDay + ADULT_LIFESPAN[day.species], days[days.length - 1].day);

        for(let d = day.day + 1; d <= lastImpactedDay; d++) {
            const targetDay = days[d];
            let addAmount = fedAmount;

            const upcomingDryEvent:HistoricalDayEstimation|undefined = targetDay.nextEventAny([FLY_EVENT.REHYDRATE, FLY_EVENT.END_DRY], lastImpactedDay);
            const upcomingDirtyEventDay:HistoricalDayEstimation|undefined = targetDay.nextEventAny([FLY_EVENT.CLEAN, FLY_EVENT.END_DIRTY], lastImpactedDay);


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
