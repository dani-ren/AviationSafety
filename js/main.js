// Reference: https://github.com/UBC-InfoVis/447-materials/blob/26Jan/d3-examples/d3-choropleth-map/js/topojson.v3.js
// Reference: https://github.com/alexabruck/worldmap-sensitive

/**
 * Main dashboard script
 *
 * Current functionalities:
 * Loads the plane crash dataset and world map TopoJSON
 * Aggregates crash fatalities by country and prepares data for continent-level mapping
 * Initializes the choropleth map with continents (see choroplethMap.js)
 *
 * Additional visualizations will be integrated!
 */

Promise.all([
    d3.csv('data/planecrashes_clean.csv'),
    d3.json('data/world.topo.json'),
    d3.json('data/countries.geojson')
]).then(([crashData, worldData, countryFeatures]) => {

    // Sum fatalities by country
    const fatalitiesByCountry = d3.rollup(
        crashData,
        rows => d3.sum(rows, d => +d['Total fatalities'] || 0),
        d => (d.Country || '').trim()
    );
    const continentByCountry = createCountryContinentLookup(countryFeatures);

    attachMapDataToCountries(worldData, fatalitiesByCountry, continentByCountry);

    const continents = buildContinentFeatures(worldData);

    new ChoroplethMap(
        { parentElement: "#map" },
        {
            world: worldData,
            continents: {
                type: "FeatureCollection",
                features: continents
            }
        }
    );

    // radial bar chart
    let cleanedRadialData = [];
    let uniquePhases = new Set();

    // filter missing times and create 2-hour bins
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
        // if we decide on 1hr bins
        // let binStart = hour;
        // let binEnd = hour + 1;
        // let binString = `${binStart.toString().padStart(2, '0')}:00-${binEnd.toString().padStart(2, '0')}:00`;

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
    // if we decide on 1hr bins
    // const allBins = [
    //     '00:00-01:00', '01:00-02:00', '02:00-03:00', '03:00-04:00',
    //     '04:00-05:00', '05:00-06:00', '06:00-07:00', '07:00-08:00',
    //     '08:00-09:00', '09:00-10:00', '10:00-11:00', '11:00-12:00',
    //     '12:00-13:00', '13:00-14:00', '14:00-15:00', '15:00-16:00',
    //     '16:00-17:00', '17:00-18:00', '18:00-19:00', '19:00-20:00',
    //     '20:00-21:00', '21:00-22:00', '22:00-23:00', '23:00-24:00'
    // ];

    allBins.forEach(bin => {
        let obj = { timeBin: bin };

        // initialize all phases to 0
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
        console.log('data', rollupData, obj, formattedRadialData)
    });

    new RadialBarChart({
        parentElement: '#radial',
        legendElement: '#radial-legend'
    }, formattedRadialData);

    // Parse dates to put them in date objects for easy access in timeline widget

    const parseDate = d3.timeParse("%Y-%m-%d");

    crashData.forEach( d=> {
        d.Date = parseDate(d.Date)
        d.fatalities = +d["Total fatalities"] || 0;
    });

    new TimelineWidget({
        parentElement: '#timeline-widget',
    }, crashData);

}).catch(error => {
    console.error('Error loading the choropleth map!', error);
});



