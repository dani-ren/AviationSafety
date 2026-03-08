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

console.log("main.js is working"); // TODO: delete logs
Promise.all([
    d3.csv('data/planecrashes_clean.csv'),
    d3.json('data/world.topo.json'),
    d3.json('data/countries.geojson')
]).then(([crashData, worldData, countryFeatures]) => {

    // sum fatalities by country
    const fatalitiesByCountry = d3.rollup(
        crashData,
        rows => d3.sum(rows, d => +d["Total fatalities"] || 0),
        d => (d.Country || "").trim()
    );

    // map country -> continent
    const continentByCountry = new Map();

    countryFeatures.features.forEach(f => {
        const name = f.properties.ADMIN;
        const continent = f.properties.CONTINENT;
        continentByCountry.set(name, continent);
    });

    // attach fatalities and continent to topojson countries
    worldData.objects["world.geo"].geometries.forEach(d => {
        const name = d.properties.name;
        d.properties.totalFatalities = fatalitiesByCountry.get(name) || 0;

        let continent = continentByCountry.get(name);

        // fix continent categories
        if (continent === "Other") continent = null;
        if (continent === "Seven seas (open ocean)") continent = null;

        // mappings for countries that should belong to a real continent 
        // TODO: fix Russia
        const overrides = {
            "Republic of Korea": "Asia",
            "Democratic People's Republic of Korea": "Asia",
            "Iran (Islamic Republic of)": "Asia",
            "Viet Nam": "Asia",
            "Lao People's Democratic Republic": "Asia",
            "Syrian Arab Republic": "Asia",
            "Timor-Leste": "Asia",

            "Bolivia (Plurinational State of)": "South America",
            "Venezuela (Bolivarian Republic of)": "South America",
            "French Guiana": "South America",

            "Côte d'Ivoire": "Africa",
            "Congo": "Africa",
            "Swaziland": "Africa",
            "Sao Tome and Principe": "Africa",

            "Czech Republic": "Europe",
            "Republic of Moldova": "Europe",
            "The former Yugoslav Republic of Macedonia": "Europe",
            "United Kingdom of Great Britain and Northern Ireland": "Europe"
        };

        if (overrides[name]) {
            continent = overrides[name];
        }

        d.properties.continent = continent;
    });

    // compute continent totals
    const fatalitiesByContinent = d3.rollup(
        worldData.objects["world.geo"].geometries,
        rows => d3.sum(rows, d => d.properties.totalFatalities || 0),
        d => d.properties.continent
    );

    // one polygon per continent by merging all countries from topojson file
    const continents = d3.groups(
        worldData.objects["world.geo"].geometries,
        d => d.properties.continent
    ).map(([name, geometries]) => ({
        type: "Feature",
        properties: {
            name,
            totalFatalities: fatalitiesByContinent.get(name) || 0
        },
        geometry: topojson.merge(worldData, geometries)
    }));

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
        if (!d.Time || d.Time.trim() === "" || d.Time.toLowerCase() === "unknown") {
            return
        }

        let hourMatch = d.Time.match(/(\d+)H/);
        // if there is a number before H, use it, otherwise default to 0
        let hour = hourMatch ? parseInt(hourMatch[1]) : 0;

        let binStart = Math.floor(hour / 2) * 2;
        let binEnd = binStart + 2;
        let binString = `${binStart.toString().padStart(2, '0')}:00-${binEnd.toString().padStart(2, '0')}:00`;

        let phase = d["Flight phase"];

        // handle blank phases
        if (!phase || phase.trim() === "") {
            phase = "Other";
        }

        uniquePhases.add(phase);

        cleanedRadialData.push({
            timeBin: binString,
            phase: phase,
            fatalities: +d["Total fatalities"] || 0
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
        "00:00-02:00", "02:00-04:00", "04:00-06:00", "06:00-08:00",
        "08:00-10:00", "10:00-12:00", "12:00-14:00", "14:00-16:00",
        "16:00-18:00", "18:00-20:00", "20:00-22:00", "22:00-24:00"
    ];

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
    });

    new RadialBarChart({
        parentElement: '#radial',
        legendElement: '#radial-legend'
    }, formattedRadialData);
}).catch(error => {
    console.error("Error loading the choropleth map!", error);
});



