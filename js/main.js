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

// global variables for data and charts
let data;
let mapVis, circleVis, radialVis;
let globalMaxFatalities = 0;

// global state so we know what is currently selected across different views
let selectedContinent = null;
let selectedCountry = null;
let selectedCrashSite = null;
let selectedTimeBin = null;
let selectedYear = null;

Promise.all([
    d3.csv('data/planecrashes_clean.csv'),
    d3.json('data/world.topo.json'),
    d3.json('data/countries.geojson')
]).then(([crashData, worldData, countryFeatures]) => {
    data = crashData;

    // sum fatalities by country
    const fatalitiesByCountry = d3.rollup(
        data,
        rows => d3.sum(rows, d => +d['Total fatalities'] || 0),
        d => (d.Country || '').trim()
    );
    const continentByCountry = createCountryContinentLookup(countryFeatures);

    attachMapDataToCountries(worldData, fatalitiesByCountry, continentByCountry);

    const continents = buildContinentFeatures(worldData);

    mapVis = new ChoroplethMap(
        { parentElement: '#map' },
        {
            world: worldData,
            continents: {
                type: 'FeatureCollection',
                features: continents
            },
            crashData: data // pass this in to filter by this from the circle packing plot
        }
    );

    // parse dates to put them in date objects for easy access in timeline widget
    const parseDate = d3.timeParse('%Y-%m-%d');

    data.forEach(d => {
        d.Date = parseDate(d.Date)
        d.fatalities = +d['Total fatalities'] || 0;
    });

    // radial bar chart
    const formattedRadialData = prepareRadialData(data);
    const years = d3.groups(data, d => d.Date.getFullYear());
    globalMaxFatalities = d3.max(years, ([year, yearData]) => {
        const yearRadialData = prepareRadialData(yearData);
        return d3.max(yearRadialData, d => {
            const keys = Object.keys(d).filter(k => k !== 'timeBin');
            return d3.sum(keys, k => d[k]);
        });
    });

    radialVis = new RadialBarChart({
        parentElement: '#radial',
        legendElement: '#radial-legend'
    }, formattedRadialData);

    // circle-packing plot
    circleVis = new CirclePackingPlot({
        parentElement: '#circle-packing'
    }, data);

    timeline = new TimelineWidget({
        parentElement: '#timeline-widget',
    }, data);

    filterByYear(new Date(2000, 0, 1));
  
}).catch(error => {
    console.error('Error loading the choropleth map!', error);
});

// filter data by time bin and update views
function updateTimeFilter(timeBin) {
    selectedTimeBin = timeBin;

    // reset spatial selection states so the dashboard knows we are no longer zoomed in
    selectedContinent = null;
    selectedCountry = null;
    selectedCrashSite = null;

    let filteredData = data;

    // ensure we respect the current year filter if one is active
    if (selectedYear) {
        filteredData = data.filter(d => d.Date.getFullYear() === selectedYear.getFullYear());
    }

    // apply time bin filter using our shared helper function
    if (timeBin) {
        filteredData = filteredData.filter(d => getTimeBin(d.Time) === timeBin);
    }

    // push the new data to other charts, and always reset the spatial zooms
    // to show the new global context, whether filtering or un-filtering
    if (mapVis) {
        mapVis.updateData(filteredData);
        mapVis.applyCrashSiteFilter(null);
        mapVis.resetView();
    }
    if (circleVis) {
        circleVis.updateData(filteredData);
        circleVis.resetView();
    }
}

// coordinate zooming across the map and circle packing
function updateSpatialSelection(continent, country, site) {
    selectedContinent = continent;
    selectedCountry = country;
    selectedCrashSite = site;

    if (!mapVis || !circleVis) return;

    if (!continent) {
        // reset to global view
        mapVis.applyCrashSiteFilter(null);
        mapVis.resetView();
        circleVis.resetView();
    } else if (!country) {
        // zoom to continent
        mapVis.applyCrashSiteFilter(null);
        mapVis.zoomToContinentByName(continent);
        circleVis.zoomToContinent(continent);
    } else if (!site) {
        // zoom to country
        mapVis.applyCrashSiteFilter(null);
        mapVis.zoomToCountryByName(continent, country);
        circleVis.zoomToCountry(continent, country);
    } else {
        // zoom to specific crash site (keeps map zoomed to country, but applies site filter)
        mapVis.applyCrashSiteFilter(site);
        mapVis.zoomToCountryByName(continent, country);
    }
}

// clear all continent, country, and selected crash site, reset spatial views (choropleth + circle packing)
function resetAllViews() {
    selectedContinent = null;
    selectedCountry = null;
    selectedCrashSite = null;

    // do not reset selectedTimeBin here so the time filter remains active
    if (mapVis) {
        mapVis.applyCrashSiteFilter(null);
        mapVis.resetView();
    }
    if (circleVis) {
        circleVis.resetView();
    }
}

function hideTooltip() {
    d3.select('#tooltip').style('display', 'none');
}

function showMapTooltip(event, d) {
    d3.select('#tooltip')
        .style('display', 'block')
        .style('left', (event.pageX + 15) + 'px')
        .style('top', (event.pageY - 30) + 'px')
        .html(`
            <strong>${d.properties.name}</strong><br>
            ${(d.properties.totalFatalities || 0).toLocaleString()} Total Fatalities
        `);
}

function showCircleTooltip(event, d, padding) {
    d3.select('#tooltip')
        .style('display', 'block')
        .style('left', (event.pageX + padding) + 'px')
        .style('top', (event.pageY + padding) + 'px')
        .html(`
            <div>${d.data['Schedule']}</div>
            <div>${d.data['Date']}</div>
            <div>${d.data['Time']}</div>
            <hr>
            <div><strong>Crash location: </strong></div>
            <div>${d.data['Crash location']}</div>
            <div>[${d.data['Crash site']}]</div>
            <div>${d.data['Country']}, ${d.data['Region']}</div>
            <br>
            <div><strong>Total fatalities: </strong>${d.data['Total fatalities']}</div>
            <div><strong>Crash cause: </strong>${d.data['Crash cause']}</div>
        `);
}

function showRadialTooltip(event, d, keys, colourScale, padding) {
    const timeStr = d.timeBin;
    let tooltipHtml = `<div style="margin-bottom: 5px;"><strong>Time:</strong> ${timeStr}</div>`;

    let totalFatalities = 0;
    keys.forEach(k => {
        const value = d[k] || 0;
        if (value > 0) {
            const color = colourScale(k);
            tooltipHtml += `<div><span style="color:${color}; font-size: 14px;">&#9608;</span> <strong>${k}:</strong> ${value}</div>`;
            totalFatalities += value;
        }
    });
    tooltipHtml +=
        `<hr style="margin: 6px 0; border: 0; border-top: 1px solid #ccc;"><div><strong>Total Fatalities:</strong> ${totalFatalities}</div>`;

    d3.select('#tooltip')
        .style('display', 'block')
        .html(tooltipHtml)
        .style('left', (event.pageX + padding) + 'px')
        .style('top', (event.pageY - padding) + 'px');
}

// coordinate the global filtering of times
function filterByYear(year) {
    selectedYear = year;
    const yearValue = year.getFullYear();

    // reset spatial selection states so the dashboard knows we are no longer zoomed in
    selectedContinent = null;
    selectedCountry = null;
    selectedCrashSite = null;

    let filteredYearOnly = data.filter(d => d.Date.getFullYear() === yearValue);
    // if a time bin is already selected, apply that filter too
    const filteredSpatial = selectedTimeBin
        ? filteredYearOnly.filter(d => getTimeBin(d.Time) === selectedTimeBin)
        : filteredYearOnly;

    // push the new data to other charts, and always reset the spatial zooms
    // to show the new global context, whether filtering or un-filtering
    if (mapVis) {
        mapVis.updateData(filteredSpatial);
        mapVis.applyCrashSiteFilter(null);
        mapVis.resetView();
    }
    if (circleVis) {
        circleVis.updateData(filteredSpatial);
        circleVis.resetView();
    }
    if (radialVis) {
        radialVis.data = prepareRadialData(filteredYearOnly);
        radialVis.updateVis();
    }
}