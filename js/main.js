// Reference: https://github.com/UBC-InfoVis/447-materials/blob/26Jan/d3-examples/d3-choropleth-map/js/topojson.v3.js
// Reference: https://github.com/alexabruck/worldmap-sensitive

/**
 * Main dashboard script
 * 
 * Current functionalities: 
 * Loads the plane crash dataset and world map TopoJSON
 * Aggregates crash fatalities by country and then joins with geographic map data
 * Initializes the choropleth map (see choroplethMap.js)
 * 
 * Additional visualizations will be integrated!
 */

console.log("main.js is working"); // TODO: delete logs
Promise.all([
    d3.csv('data/planecrashes.csv'),
    d3.json('data/world.topo.json')
]).then(([crashData, worldData]) => {
    console.log(crashData.length);
    console.log(worldData.objects);

    // Group the crash dataset by country and sum the fatalities
    const fatalitiesByCountry = d3.rollup(
        crashData,
        rows => d3.sum(rows, d => +d["Total fatalities"] || 0),
        d => (d.Country || "").trim()

    );
    console.log("fatalitiesByCountry:", fatalitiesByCountry);

    // Combine datasets, extract country name and map to total crashes
    worldData.objects["world.geo"].geometries.forEach(d => {
        const countryName = (d.properties.name);
        d.properties.totalFatalities = fatalitiesByCountry.get(countryName) || 0;
    });

    new ChoroplethMap(
        {
            parentElement: "#map"
        },
        worldData
    );
}).catch(error => {
    console.error("Error loading the choropleth map!", error);
});



