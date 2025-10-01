import { CARRY_CAPACITY_WINDOW_DAYS } from "../assumptions.mjs";
import { FLY_SPECIES, FLY_EVENT, HistoricalCulture, HistoricalDay, CULTURE_TYPE } from "../types.mjs";
import { Day } from "./Day.mjs";
import { detectEndFirstGeneration } from "./estimation-utilties.mjs";


export class Culture {
    type:CULTURE_TYPE;
    title:string;
    species:FLY_SPECIES;

    timeline:Day[] = [];
    scalarAdjustmentList: [number, string][] = []; //[Amount & Reason], propgates to each Day in timeline

    //Calculated Properties
    get name():string { return `${this.duration} Days ${this.species} Culuture`; }

    get duration():number { return this.timeline.length; }

    get startDate():Date { return this.timeline.length > 0 ? this.timeline[0].date : new Date(); }

    get endDate():Date|undefined { return this.timeline.length > 0 ? this.timeline[this.timeline.length - 1].date : undefined; }

    get maxPopulation():number { return this.timeline.reduce((max:number, day:Day) => Math.max(max, day.population), 0); }

    get averagePopulation():number { return (this.timeline.length === 0) ? 0
        : Math.floor(this.timeline.reduce((sum:number, day:Day) => sum += day.population, 0) / this.timeline.length); }

    get maxPopulationDay():Day { return this.timeline.reduce((maxDay:Day, day:Day) => (maxDay.population < day.population) ? day : maxDay, this.getDay(0)); }

    get firstHatchDay():Day|undefined { return this.timeline.find(d => d.event === FLY_EVENT.HATCH); }

    get endFirstGeneration():Day|undefined { return detectEndFirstGeneration(this); }

    get carryingCapacity():number {
        const maxDay:Day = this.maxPopulationDay;
        const endIndex = maxDay.getIndex() + CARRY_CAPACITY_WINDOW_DAYS;
        if(endIndex >= this.timeline.length) return 0;

        let windowPopulation:number = 0;
        for(let i = maxDay.getIndex(); i < endIndex; i++) {
            windowPopulation += this.timeline[i].population;
        }
        return Math.round(this.maxPopulation / CARRY_CAPACITY_WINDOW_DAYS)
    }




    /* INITILIZATION CONSTRUCTORS */
    constructor(type:CULTURE_TYPE, species:FLY_SPECIES, title:string) {
        this.type = CULTURE_TYPE.HISTORICAL;
        this.title = title;
        this.species = FLY_SPECIES[species];

        if(this.species === undefined)
            throw new Error(`Culuture: ${this.title} -> Invalid Species: ${species}`);
    }


    static constructHistoricalCulture = (cultureData:HistoricalCulture):Culture => {
        const culture = new Culture(CULTURE_TYPE.HISTORICAL, cultureData.species, cultureData.title);

        //Process Events
        const sortedEvents = [...cultureData.eventList].sort((a, b) => a.day - b.day);
        culture.timeline = sortedEvents.map((dayData:HistoricalDay) => {
            try {
                const newDay = Day.constructHistoricalDay(dayData, false); //Importing Historical Records
                newDay.culture = culture;
                return newDay;

            } catch(error) {
                console.error(`Failed to parse ${dayData.day} for culture: ${cultureData.title}`, error);
                return undefined;
            }
        }).filter((day) => day !== undefined);

        return culture;
     }


    /* Management Utilities */
    getDay = (day:number):Day => {
        let existingDay = this.timeline.find(x => x.day === day);

        if(!existingDay) {
            const newDate = new Date(this.startDate.getTime() + (day - 1) * 86400000);
            existingDay = new Day(day, newDate, 0);
            existingDay.populationEstimated = true;
            existingDay.culture = this;

            // find insertion index
            let index = this.timeline.findIndex(x => x.day > day);
            if (index === -1)
                this.timeline.push(existingDay);
            else
                this.timeline.splice(index, 0, existingDay);            
        }
        return existingDay;
    }


    /* SCALAR | Positive Value (Percent to reduce) */
    getScalarTotal = ():number => {
        return Math.min(1.0, this.scalarAdjustmentList.reduce((sum, adj) => sum + adj[0], 0));
    }

    addScalarAdjustment(percent:number, reason:string) {
        const value = Math.min(1.0 - this.getScalarTotal(), this.getScalarTotal() + percent);
        this.scalarAdjustmentList.push([percent, reason]);

        if(value != percent) 
            console.warn(`${this.name} scalar limited: ${percent} -> ${reason}`);

    }


     /* UTILITY ALGORITHMS */






}
