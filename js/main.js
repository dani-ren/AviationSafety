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

// Global state so we know what is currently selected different views (without using dispatch)
window.dashboardState = {
    selectedContinent: null,
    selectedCountry: null,
    selectedCrashSite: null
};

// Ensure our vis are accessible globally for bi-directional interaction (currently just between map and circle packing)
window.mapVis = null;
window.circleVis = null;

// Each indicates which view amde a change, what state should change and what the other view should do in response
// No dispatch so we manually coordinate this
window.syncViews = {
    // Update the (global) continent to the selected continent
    // Tell circle packing to zoom into that continent
    fromMapUpdateContinent(continentName) {
        window.dashboardState.selectedContinent = continentName;
        window.dashboardState.selectedCountry = null;
        window.dashboardState.selectedCrashSite = null;

        if (window.circleVis) {
            window.circleVis.zoomToContinent(continentName);
        }
    },

    fromMapUpdateCountry(continentName, countryName) {
        window.dashboardState.selectedContinent = continentName;
        window.dashboardState.selectedCountry = countryName;
        window.dashboardState.selectedCrashSite = null;

        if (window.circleVis) {
            window.circleVis.zoomToCountry(continentName, countryName);
        }
    },

    fromCircleUpdateContinent(continentName) {
        window.dashboardState.selectedContinent = continentName;
        window.dashboardState.selectedCountry = null;
        window.dashboardState.selectedCrashSite = null;

        if (window.mapVis) {
            window.mapVis.zoomToContinentByName(continentName);
        }
    },

    fromCircleUpdateCountry(continentName, countryName) {
        window.dashboardState.selectedContinent = continentName;
        window.dashboardState.selectedCountry = countryName;
        window.dashboardState.selectedCrashSite = null;

        if (window.mapVis) {
            window.mapVis.zoomToCountryByName(continentName, countryName);
        }
    },

    fromCircleUpdateCrashSite(continentName, countryName, crashSite) {
        window.dashboardState.selectedContinent = continentName;
        window.dashboardState.selectedCountry = countryName;
        window.dashboardState.selectedCrashSite = crashSite;

        if (window.mapVis) {
            window.mapVis.applyCrashSiteFilter(crashSite);
            window.mapVis.zoomToCountryByName(continentName, countryName);
        }
    },
    // Clear all continent, country and selected crash site, reset all (currently 2) views
    resetAll() {
        window.dashboardState.selectedContinent = null;
        window.dashboardState.selectedCountry = null;
        window.dashboardState.selectedCrashSite = null;

        // if (window.mapVis) window.mapVis.resetView();
        if (window.mapVis) {
            window.mapVis.applyCrashSiteFilter(null);
            window.mapVis.resetView();
        }
        if (window.circleVis) window.circleVis.resetView();
    },
};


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
    window.dashboardCrashData = crashData;

    window.mapVis = new ChoroplethMap(
        { parentElement: '#map' },
        {
            world: worldData,
            continents: {
                type: 'FeatureCollection',
                features: continents
            },
            crashData: crashData // Pass this in because will need to be able to filter by this from the circle packing plot

        }
    );

    // Radial bar chart
    const formattedRadialData = prepareRadialData(crashData);

    new RadialBarChart({
        parentElement: '#radial',
        legendElement: '#radial-legend'
    }, formattedRadialData);

    // Parse dates to put them in date objects for easy access in timeline widget

    const parseDate = d3.timeParse('%Y-%m-%d');

    crashData.forEach(d => {
        d.Date = parseDate(d.Date)
        d.fatalities = +d['Total fatalities'] || 0;
    });

    new TimelineWidget({
        parentElement: '#timeline-widget',
    }, crashData);

    // Circle-packing plot

    window.circleVis = new CirclePackingPlot({
        parentElement: '#circle-packing'
    }, crashData);
}).catch(error => {
    console.error('Error loading the choropleth map!', error);
});



