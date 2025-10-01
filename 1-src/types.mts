

export enum FLY_SPECIES {
    MELANOGASTER = 'MELANOGASTER',
    HYDEI = 'HYDEI',
}


export enum FLY_EVENT {
    /* LIFE CYCLE */
    SEEDED = 'SEEDED',
    LARVAE = 'LARVAE',
    COCOON = 'COCOON',
    HATCH = 'HATCH',

    /* ACTIONS */
    // FEED = 'FEED',
    REHYDRATE = 'REHYDRATE',
    CLEAN = 'CLEAN',

    /* END OF CULTURE */
    END_DRY = 'END_DRY',     //Culture ended due to media drying out
    END_DIRTY = 'END_DIRTY', //Culture ended due to contamination
    END = 'END',
}


export enum CULTURE_TYPE {
    HISTORICAL = 'HISTORICAL',     //Historical Import & Gap Estimation
    TRAINED = 'TRAINED',           //Combined Estimation (Full Population)
    PREDICTIVE = 'PREDICTIVE'      //Start Historical & Applied Trained to predict future
}

//Historical Recording
export interface HistoricalCulture {
    title: string;
    species: FLY_SPECIES;
    startDate: string; // raw JSON string
    duration: number;
    eventList: HistoricalDay[];
}

export interface HistoricalDay {
    day:number,        //Day count since start of culture
    date:string,
    population?:number, //Initial Adult Flies Estimated (Before Feeding)
    fed?:number,        //Adults fed, reduces population
    event?:FLY_EVENT,
}

//Combine "Ideal" Model Expectation
export interface ModelDay extends HistoricalDay {

}

//Current Culture, mix of Historical & Predictive
export interface CurrentDay extends HistoricalDay {

}
