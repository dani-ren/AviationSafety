// mappings for countries that should belong to a real continent 
// TODO: Russia is lowkey part of Asia rn, we may need more complex geometric processing if we 
// want to be geographically correct
const CONTINENT_OVERRIDES = {
    "Republic of Korea": "Asia",
    "Democratic People's Republic of Korea": "Asia",
    "Iran (Islamic Republic of)": "Asia",
    "Viet Nam": "Asia",
    "Lao People's Democratic Republic": "Asia",
    "Syrian Arab Republic": "Asia",
    "Timor-Leste": "Asia",
    "Russian Federation": "Asia",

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

/**
 * Creates a lookup table mapping each country name to its continent.
 * Extracts continent information from the country features and removes invalid continent categories
 */
function createCountryContinentLookup(countryFeatures) {
    // map country -> continent
    const continentByCountry = new Map(); // data structure map lol not geographic map

    countryFeatures.features.forEach(feature => {
        const name = feature.properties.ADMIN;
        let continent = feature.properties.CONTINENT;

        // fix continent categories
        if (continent == "Other" || continent == "Seven seas (open ocean)") {
            continent = null;
        }

        continentByCountry.set(name, continent);
    });

    return continentByCountry;
}

/**
 * Adds fatality totals and continent labels to each country geometry in the topojson dataset.
 */
function attachMapDataToCountries(worldData, fatalitiesByCountry, continentByCountry) {
    worldData.objects["world.geo"].geometries.forEach(geometry => {
        const name = geometry.properties.name;

        geometry.properties.totalFatalities = fatalitiesByCountry.get(name) || 0;

        let continent = continentByCountry.get(name) || null;

        if (CONTINENT_OVERRIDES[name]) {
            continent = CONTINENT_OVERRIDES[name];
        }

        geometry.properties.continent = continent;
    });
}

/**
 * Creates continent-level geojson features from country geometries by aggregating crash fatalities by continent
 * and merging country polygons into a single polygon per continent
 */
function buildContinentFeatures(worldData) {
    const geometries = worldData.objects["world.geo"].geometries;
    // compute continent totals
    const fatalitiesByContinent = d3.rollup(
        geometries,
        rows => d3.sum(rows, d => d.properties.totalFatalities || 0),
        d => d.properties.continent
    );

    // one polygon per continent
    return d3.groups(geometries, d => d.properties.continent)
        .map(([name, continentGeometries]) => ({
            type: "Feature",
            properties: {
                name,
                totalFatalities: fatalitiesByContinent.get(name) || 0
            },
            geometry: topojson.merge(worldData, continentGeometries)
        }));
}