import { FLY_EVENT, FLY_SPECIES, HistoricalCulture, HistoricalDay } from '../types.mjs';
import { Culture } from './Culture.mjs';

export class Day {
    day: number;
    date: Date;
    fed: number = 0;
    event?: FLY_EVENT;

    populationEstimated: boolean;
    initialPopulation: number = 0;
    populationAdjustmentList: [number, string][] = []; //[Amount & Reason] End of Day after Feeding
    scalarAdjustmentList: [number, string][] = [];

    // Back-reference to the full timeline
    timeline?: Day[];
    culture?:Culture;

    protected _name?:string;

    constructor(day:number, date:Date, population:number = 0) {
        this.day = day;
        this.date = date;

        if(!isNaN(population) && population > 0) {
            this.initialPopulation = population;
            this.addPopulationAdjustment(population, 'Initial Population');
        }
        this.populationEstimated = true;
    }

    static constructHistoricalDay = (dayData:HistoricalDay, populationEstimated = false) => {
        const newDay = new Day(dayData.day, new Date(dayData.date));
        newDay.fed = dayData.fed ?? 0;
        newDay.event = dayData.event;

        if(dayData.population !== undefined) {
            newDay.initialPopulation = dayData.population + (dayData.fed ?? 0);
            newDay.addPopulationAdjustment(dayData.population, 'Initial Recorded');
        }

        if(isNaN(newDay.population)) 
            console.log(newDay.day, newDay.date, dayData.population, newDay.populationAdjustmentList, populationEstimated);
        
        else
            newDay.populationEstimated = (dayData.population !== undefined && dayData.fed != undefined) && populationEstimated;

        return newDay;
    }

    get name():string { return `Day ${this.day} | ${this.populationEstimated ? 'Estimated' : `Record`} for ${this.culture?.name ?? '(Unassigned Culture)'}`; }

    /* POPULATION */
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


    /* SCALAR | Positive Value (Percent to reduce) */
    getScalarTotal = ():number => {
        return Math.min(1.0, this.scalarAdjustmentList.reduce((sum, adj) => sum + adj[0], this.culture?.getScalarTotal() ?? 0));
    }

    addScalarAdjustment(percent:number, reason:string) {
        const value = Math.min(1.0 - this.getScalarTotal(), this.getScalarTotal() + percent);
        this.scalarAdjustmentList.push([percent, reason]);

        if(value != percent) 
            console.warn(`${this.name} scalar limited: ${percent} -> ${reason}`);

    }

    /* Timeline Reference Utilities */
    getIndex(): number {
        if(!this.timeline) return -1;
        return this.timeline.indexOf(this);
    }

    getNextDay(): Day | undefined {
        if(!this.culture) return undefined;
        return this.culture.getDay(this.day + 1);
    }

    previousEvent(eventType: FLY_EVENT): Day | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() - 1; i >= 0; i--) {
            if(this.timeline[i].event === eventType) return this.timeline[i];
        }
        return undefined;
    }

    previousEventAny(eventTypes:FLY_EVENT[], minDay?:number): Day|undefined {
        if(!this.timeline) return undefined;
        const endSearchIndex:number = minDay ? Math.max(0, minDay) : 0;
        for(let i = this.getIndex() - 1; i >= endSearchIndex; i--) {
            if(eventTypes.includes(this.timeline[i].event!)) return this.timeline[i];
        }
        return undefined;
    }

    nextEvent(eventType: FLY_EVENT): Day | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() + 1; i < this.timeline.length; i++) {
            if(this.timeline[i].event === eventType) return this.timeline[i];
        }
        return undefined;
    }

    nextEventAny(eventTypes: FLY_EVENT[], maxDay?:number): Day | undefined {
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
            if(this.timeline[i].population !== undefined) return this.timeline[i].population;
        }
        return undefined;
    }

    nextPopulation(): number | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() + 1; i < this.timeline.length; i++) {
            if(this.timeline[i].population !== undefined) return this.timeline[i].population;
        }
        return undefined;
    }

    previousHistoricalRecord(): Day | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() - 1; i >= 0; i--) {
            if(!this.timeline[i].populationEstimated) return this.timeline[i];
        }
        return undefined;
    }

    nextHistoricalRecord(): Day | undefined {
        if(!this.timeline) return undefined;
        for(let i = this.getIndex() + 1; i < this.timeline.length; i++) {
            if(!this.timeline[i].populationEstimated) return this.timeline[i];
        }
        return undefined;
    }

    
    /* Culture Evaluation Utilities */
    priorPopulationCeiling = (maxPopulation:number, days:number):boolean|undefined => {
        if(!this.timeline) return undefined;
        const startIndex = this.getIndex() - days;
        if(startIndex < 0) return undefined;

        for(let i = this.getIndex() - 1; i >= startIndex; i--) {
            if(this.timeline[i] === undefined) return undefined;
            if(this.timeline[i].population > maxPopulation) return false;
        }
        return true;
    }

    priorPopulationFloor = (minPopulation:number, days:number):boolean|undefined => {
        if(!this.timeline) return undefined;
        const startIndex = this.getIndex() - days;
        if(startIndex < 0) return undefined;

        for(let i = this.getIndex() - 1; i >= startIndex; i--) {
            if(this.timeline[i] === undefined) return undefined;
            if(this.timeline[i].population < minPopulation) return false;
        }
        return true;
    }

    proceedingPopulationCeiling = (maxPopulation:number, days:number):boolean|undefined => {
        if(!this.timeline) return undefined;
        const endIndex = this.getIndex() + days;
        if(endIndex >= this.timeline.length) return undefined;

        for(let i = this.getIndex() + 1; i <= endIndex; i++) {
            if(this.timeline[i] === undefined) return undefined;
            if(this.timeline[i].population > maxPopulation) return false;
        }
        return true;
    }

    proceedingPopulationFloor = (minPopulation:number, days:number):boolean|undefined => {
        if(!this.timeline) return undefined;
        const endIndex = this.getIndex() + days;
        if(endIndex >= this.timeline.length) return undefined;

        for(let i = this.getIndex() + 1; i <= endIndex; i++) {
            if(this.timeline[i] === undefined) return undefined;
            if(this.timeline[i].population < minPopulation) return false;
        }
        return true;
    }
}
