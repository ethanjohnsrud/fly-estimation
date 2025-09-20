import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { cleanCulture } from './1-clean_data/clean.mjs';
import { HistoricalDayEstimation } from './1-clean_data/HistoricalDayEstimation.mjs';
import { HistoricalDay, FLY_EVENT, HistoricalCulture } from './types.mjs';

// Global path variables
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HISTORICAL_DIR = path.join(__dirname, '../12-historical_cultures/melanogaster');
const RESULTS_DIR = path.join(__dirname, '../10-results');


const importCultureFromFile = (fileName: string):HistoricalCulture => {
    const raw = fs.readFileSync(path.join(HISTORICAL_DIR, fileName), 'utf-8');
    const rawData: any = JSON.parse(raw);
    const culture: HistoricalCulture = rawData as HistoricalCulture;
    return culture;
};

export const exportCultureComparisonCSV = (
    fileName: string,
    culture: HistoricalCulture,
    estimatedCulture: HistoricalDayEstimation[]
) => {
    const histMap = new Map<number, HistoricalDay>();
    (culture.eventList || []).forEach(d => histMap.set(d.day, d));

    let cumulativePopulation = 0; //Need for Excel Graphing

    const csvLines = ['Day, H_Linear, H_Cumulative, Estimated'];
    for(let day = 0; day < estimatedCulture.length; day++) {
        const histDay:HistoricalDay|undefined = histMap.get(day);
        const cleanedDay:HistoricalDayEstimation = estimatedCulture[day];

        cumulativePopulation += histDay?.fed ?? 0;
        cumulativePopulation = Math.max(histDay?.population ?? 0, cumulativePopulation);

        let linearHistoricalPop = 0;
        const lastRecordDay:HistoricalDayEstimation|undefined = cleanedDay.populationEstimated ? cleanedDay.previousHistoricalRecord() : cleanedDay;
        const nextRecordDay:HistoricalDayEstimation|undefined = cleanedDay.nextHistoricalRecord();
        if(lastRecordDay && nextRecordDay) {
            const lastTotalPop = lastRecordDay.initialPopulation + lastRecordDay.fed;
            const nextTotalPop = nextRecordDay.initialPopulation + nextRecordDay.fed;
            const percent = (day - lastRecordDay.day) / (nextRecordDay.day - lastRecordDay.day);

            linearHistoricalPop = Math.round(lastTotalPop + (nextTotalPop - lastTotalPop) * percent);
        }



        const cleanedPop = cleanedDay?.population ?? '';

        if(isNaN(cleanedPop))
            console.log('IS-NAN_Identified in Export', culture.title, cleanedDay.day, cleanedDay.populationAdjustmentList);

        csvLines.push(`${day},${linearHistoricalPop},${cumulativePopulation},${cleanedPop}, ,${cleanedDay.populationAdjustmentList.map(adj => `${adj[0]} -> (${adj[1]})`).join(',')  }`);
    }

    if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });

    const outFile = path.join(RESULTS_DIR, `${path.parse(fileName).name}_comparison.csv`);
    fs.writeFileSync(outFile, csvLines.join('\n'), 'utf-8');

    console.log(`Exported comparison CSV: ${outFile}`);
};



export const test = () => {
    // 1️⃣ Read all JSON files from the historical cultures directory
    const files = fs.readdirSync(HISTORICAL_DIR).filter(f => f.endsWith('.json'));

    for (const file of files) {
        // 2️⃣ Import and cast culture
        const culture: HistoricalCulture = importCultureFromFile(file);

        // 4️⃣ Clean culture: fill timeline, reverse feeding, adjustments
        const cleanedDays: HistoricalDayEstimation[] = cleanCulture(culture);

        // 5️⃣ Export comparison CSV
        exportCultureComparisonCSV(file, culture, cleanedDays);

        break; //Only do one for now
    }
};

test();
