// Mappings for countries that should belong to a real continent 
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
    "United Kingdom of Great Britain and Northern Ireland": "Europe",

    "Bahamas": "Central America"
};

/**
 * Creates a lookup table mapping each country name to its continent.
 * Extracts continent information from the country features and removes invalid continent categories
 */
function createCountryContinentLookup(countryFeatures) {
    // Map country -> continent
    const continentByCountry = new Map();

    countryFeatures.features.forEach(feature => {
        const name = feature.properties.ADMIN;
        let continent = feature.properties.CONTINENT;

        if (continent === "North America" && name !== "United States of America" && name !== "Canada") {
            continent = "Central America"
        }

        if (continent == "Other" || continent == "Seven seas (open ocean)") {
            continent = "N/A";
        }

        continentByCountry.set(name, continent);
    });

    return continentByCountry;
}

/**
 * Adds fatality totals and continent labels to each country geometry in the topojson dataset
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
    // Compute continent totals
    const fatalitiesByContinent = d3.rollup(
        geometries,
        rows => d3.sum(rows, d => d.properties.totalFatalities || 0),
        d => d.properties.continent
    );

    // One polygon per continent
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

const COUNTRY_NAME_NORMALIZATION = {
    "Russia": "Russian Federation",
    "Russian Federation": "Russian Federation",

    "South Korea": "Republic of Korea",
    "North Korea": "Democratic People's Republic of Korea",

    "Iran": "Iran (Islamic Republic of)",
    "Vietnam": "Viet Nam",
    "Laos": "Lao People's Democratic Republic",
    "Syria": "Syrian Arab Republic",

    "Bolivia": "Bolivia (Plurinational State of)",
    "Venezuela": "Venezuela (Bolivarian Republic of)",

    "Ivory Coast": "Côte d'Ivoire",
    "UK": "United Kingdom of Great Britain and Northern Ireland",
    "United Kingdom": "United Kingdom of Great Britain and Northern Ireland",

    "Czechia": "Czech Republic",
    "Moldova": "Republic of Moldova",
    "North Macedonia": "The former Yugoslav Republic of Macedonia"
};

function normalizeCountryName(name) {
    if (!name) return name;
    const trimmed = name.trim();
    return COUNTRY_NAME_NORMALIZATION[trimmed] || trimmed;
}