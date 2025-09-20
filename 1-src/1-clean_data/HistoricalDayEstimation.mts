import { FLY_EVENT, FLY_SPECIES, HistoricalDay } from '../types.mjs';

export class HistoricalDayEstimation {
    day: number;
    date: Date;
    species:FLY_SPECIES;
    fed: number = 0;
    event?: FLY_EVENT;

    populationEstimated: boolean;
    initialPopulation: number = 0;
    populationAdjustmentList: [number, string][] = []; //[Amount & Reason] End of Day after Feeding

    // Back-reference to the full timeline
    timeline?: HistoricalDayEstimation[];

    protected _population?: number;

    constructor(dayData:HistoricalDay, species:FLY_SPECIES, populationEstimated = true) {
        this.day = dayData.day;
        this.date = new Date(dayData.date);
        this.fed = dayData.fed ?? 0;
        this.event = dayData.event;

        if(dayData.population !== undefined) {
            this.initialPopulation = dayData.population + (dayData.fed ?? 0);
            this.addPopulationAdjustment(dayData.population, 'Initial Recorded');
        }

        if(isNaN(this.population)) 
            console.log(this.day, this.date, dayData.population, this.populationAdjustmentList, populationEstimated);
        

        this.species = species;
        this.populationEstimated = populationEstimated;
    }

    get population(): number {
        return this.populationAdjustmentList.reduce((sum, adj) => sum + adj[0], 0);
    }

    set population(value: number) {
        this.populationAdjustmentList = [];
        this.addPopulationAdjustment(value, 'Resetting Recorded');
    }

    addPopulationAdjustment(amount:number, reason:string) {
        this.populationAdjustmentList.push([amount, reason]);
    }

    /* Timeline Reference Utilities */
    getIndex(): number {
        if(!this.timeline) return -1;
        return this.timeline.indexOf(this);
    }

    previousEvent(eventType: FLY_EVENT): HistoricalDayEstimation | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() - 1; i >= 0; i--) {
            if(this.timeline[i].event === eventType) return this.timeline[i];
        }
        return undefined;
    }

    previousEventAny(eventTypes:FLY_EVENT[], minDay?:number): HistoricalDayEstimation|undefined {
        if(!this.timeline) return undefined;
        const endSearchIndex:number = minDay ? Math.max(0, minDay) : 0;
        for(let i = this.getIndex() - 1; i >= endSearchIndex; i--) {
            if(eventTypes.includes(this.timeline[i].event!)) return this.timeline[i];
        }
        return undefined;
    }

    nextEvent(eventType: FLY_EVENT): HistoricalDayEstimation | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() + 1; i < this.timeline.length; i++) {
            if(this.timeline[i].event === eventType) return this.timeline[i];
        }
        return undefined;
    }

    nextEventAny(eventTypes: FLY_EVENT[], maxDay?:number): HistoricalDayEstimation | undefined {
        if(!this.timeline) return undefined;
        const endSearchIndex:number = maxDay ? Math.min(maxDay, this.timeline.length) : this.timeline.length;
        for(let i = this.getIndex() + 1; i < endSearchIndex; i++) {
            if(eventTypes.includes(this.timeline[i].event!)) return this.timeline[i];
        }
        return undefined;
    }

    previousPopulation(): number | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() - 1; i >= 0; i--) {
            if(this.timeline[i]._population !== undefined) return this.timeline[i].population;
        }
        return undefined;
    }

    nextPopulation(): number | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() + 1; i < this.timeline.length; i++) {
            if(this.timeline[i]._population !== undefined) return this.timeline[i].population;
        }
        return undefined;
    }

    previousHistoricalRecord(): HistoricalDayEstimation | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() - 1; i >= 0; i--) {
            if(!this.timeline[i].populationEstimated) return this.timeline[i];
        }
        return undefined;
    }

    nextHistoricalRecord(): HistoricalDayEstimation | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() + 1; i < this.timeline.length; i++) {
            if(!this.timeline[i].populationEstimated) return this.timeline[i];
        }
        return undefined;
    }
}
