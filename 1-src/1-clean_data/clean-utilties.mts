import { FLY_SPECIES, HistoricalCulture, HistoricalDay } from "../types.mjs";
import { HistoricalDayEstimation } from "./HistoricalDayEstimation.mjs";


export const fillInCultureTimeline = (culture:HistoricalCulture):HistoricalDayEstimation[] => {
    const events:HistoricalDay[] = culture.eventList;
    if(!events.length) return [];

    // 1️⃣ Sort events by day ascending
    const sortedEvents = [...events].sort((a, b) => a.day - b.day);
    const populationRecordedEvents = sortedEvents.filter(ev => ev.population !== undefined);
    const fullDays: HistoricalDayEstimation[] = [];

    // 3️⃣ Interpolate between population anchors
    for (let i = 0; i < populationRecordedEvents.length - 1; i++) {
        const currentRecordDay = populationRecordedEvents[i];
        const nextRecordDay = populationRecordedEvents[i + 1];

        // Push current recorded population day
        fullDays.push(new HistoricalDayEstimation(currentRecordDay, culture.species, false));

        const gap = nextRecordDay.day - currentRecordDay.day;
        for(let j = 1; j < gap; j++) {
            const newDay:HistoricalDayEstimation = new HistoricalDayEstimation(
                    {
                        day: currentRecordDay.day + j,
                        date: new Date(new Date(currentRecordDay.date).getTime() + j * 24 * 60 * 60 * 1000).toISOString(),
                    },
                     culture.species, true);

            // console.log('Estimating day', new Date(new Date(currentRecordDay.date).getTime() + j * 24 * 60 * 60 * 1000).toISOString(), currentRecordDay.population, nextRecordDay.population);

            newDay.addPopulationAdjustment(estimatePopulationExponentially(currentRecordDay, currentRecordDay.day + j, nextRecordDay), `Estimated between days ${currentRecordDay.day} and ${nextRecordDay.day}`);
            fullDays.push(newDay);
                
        }
    }

    // Push the last recorded population day
    fullDays.push(new HistoricalDayEstimation(populationRecordedEvents[populationRecordedEvents.length - 1],  culture.species, false));


    // 4️⃣ Enrich interpolated timeline with events/fed values
    for (const ev of sortedEvents) {
        const match = fullDays.find(d => d.day === ev.day);

        if (!match) { //Shouldn't happen
            fullDays.push(new HistoricalDayEstimation(ev,  culture.species, false));
        } else {
            if(ev.event) match.event = ev.event;
            if(ev.fed !== undefined) match.fed = ev.fed;

            if(ev.date && match.date && new Date(ev.date).getTime() !== match.date.getTime()) {
                console.warn(
                    `Date mismatch on day ${ev.day}:`,
                    ev.date,
                    match.date.toISOString()
                );
            }
        }
    }

    return fullDays.sort((a, b) => a.day - b.day);
};



export const estimatePopulationExponentially = (previousDay: HistoricalDay, day: number, nextRecorded: HistoricalDay):number => {
    let startPop = previousDay.population;
    let endPop = nextRecorded.population;

    if (startPop === undefined || endPop === undefined) {
        throw new Error("Both previousDayRecord and nextRecordedDay must have population defined");
    }

    const dayDiff = nextRecorded.day - previousDay.day;
    const daysSinceStart = day - previousDay.day;

    if (dayDiff <= 0) {
        throw new Error("nextRecordedDay must be after previousDayRecord");
    }

    // Edge case: avoid division by zero
    if (startPop === 0) startPop = 1; // "pretend" at least 1 adult
    if (endPop === 0) endPop = 1;     // likewise for decay

    const growthFactor = Math.pow(endPop / startPop, 1 / dayDiff);
    const estimated:number = startPop * Math.pow(growthFactor, daysSinceStart);
    return Math.round(estimated);
};

