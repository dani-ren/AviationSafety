function prepareRadialData(crashData) {
    let cleanedRadialData = [];
    let uniquePhases = new Set();

    // filter missing times and create 2hr bins
    crashData.forEach(d => {
        if (!d.Time || d.Time.trim() === '' || d.Time.toLowerCase() === 'unknown') {
            return
        }

        let hourMatch = d.Time.match(/(\d+)H/);
        // if there is a number before H, use it, otherwise default to 0
        let hour = hourMatch ? parseInt(hourMatch[1]) : 0;

        let binStart = Math.floor(hour / 2) * 2;
        let binEnd = binStart + 2;
        let binString = `${binStart.toString().padStart(2, '0')}:00-${binEnd.toString().padStart(2, '0')}:00`;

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

    let phaseArray = Array.from(uniquePhases);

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