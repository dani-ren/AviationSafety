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

    const choroplethMap = new ChoroplethMap(
        { parentElement: '#map' },
        {
            world: worldData,
            continents: {
                type: 'FeatureCollection',
                features: continents
            }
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

    let circlePackingPlot = new CirclePackingPlot({
        parentElement: '#circle-packing',
        choroplethMap: choroplethMap
    }, crashData);

    // let circlePackingPlot = new CirclePackingPlot({
    //     parentElement: '#circle-packing'
    // }, crashData);
}).catch(error => {
    console.error('Error loading the choropleth map!', error);
});

function zoomFilterMap(dataFocus) {
    
}

