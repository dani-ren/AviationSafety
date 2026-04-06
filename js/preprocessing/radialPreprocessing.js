// Helper function to extract and format 2hr bins
function getTimeBin(timeStr) {
    // extracts the hour from a raw time string and groups it into a 2-hour bin.
    if (!timeStr || timeStr.trim() === '' || timeStr.toLowerCase() === 'unknown') {
        return null;
    }

    let hourMatch = timeStr.match(/(\d+)H/);
    let hour = hourMatch ? parseInt(hourMatch[1]) : 0;
    // round down to the nearest even number for the 2-hour bin
    let binStart = Math.floor(hour / 2) * 2;
    let binEnd = binStart + 2;

    return `${binStart.toString().padStart(2, '0')}:00-${binEnd.toString().padStart(2, '0')}:00`;
}

let globalFlightPhases = null;

function prepareRadialData(crashData) {
    let cleanedRadialData = [];
    let uniquePhases = new Set();

    // filter missing times and assign to bins
    crashData.forEach(d => {
        let binString = getTimeBin(d.Time);

        if (!binString) {
            return
        }

        let phase = d['Flight phase'];

        // handle blank phases
        if (!phase || phase.trim() === '') {
            phase = 'Other';
        }

        uniquePhases.add(phase);

        cleanedRadialData.push({
            timeBin: binString,
            phase: phase,
            fatalities: +d['Total fatalities'] || 0
        });
    });

    if (!globalFlightPhases) {
        globalFlightPhases = Array.from(uniquePhases);
    }

    let phaseArray = globalFlightPhases;

    // aggregate fatalities by time bin and phase
    let rollupData = d3.rollup(cleanedRadialData,
        v => d3.sum(v, leaf => leaf.fatalities),
        d => d.timeBin,
        d => d.phase
    );

    // convert to wide format for d3.stack
    let formattedRadialData = [];
    const allBins = [
        '00:00-02:00', '02:00-04:00', '04:00-06:00', '06:00-08:00',
        '08:00-10:00', '10:00-12:00', '12:00-14:00', '14:00-16:00',
        '16:00-18:00', '18:00-20:00', '20:00-22:00', '22:00-24:00'
    ];

    allBins.forEach(bin => {
        let obj = { timeBin: bin };

        // initialize all flight phases fatalities to 0
        phaseArray.forEach(p => {
            obj[p] = 0;
        });

        // populate actual numbers
        if (rollupData.has(bin)) {
            let phaseMap = rollupData.get(bin);
            phaseArray.forEach(p => {
                if (phaseMap.has(p)) {
                    obj[p] = phaseMap.get(p);
                }
            });
        }
        formattedRadialData.push(obj);
    });

    return formattedRadialData;
}