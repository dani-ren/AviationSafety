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
let data, yearData;
let mapVis, circleVis, radialVis;
let globalMaxFatalities = 0;

// global state so we know what is currently selected across different views
let selectedContinent = null;
let selectedCountry = null;
let selectedCrashSite = null;
let selectedTimeBin = null;
let selectedYear = new Date('2000-02-02');

Promise.all([
    d3.csv('data/planecrashes_clean.csv'),
    d3.json('data/world.topo.json'),
    d3.json('data/countries.geojson')
]).then(([crashData, worldData, countryFeatures]) => {
    data = crashData;

    // parse dates to put them in date objects for easy access in timeline widget
    const parseDate = d3.timeParse('%Y-%m-%d');

    data.forEach(d => {
        d.Date = parseDate(d.Date);
        d.fatalities = +d['Total fatalities'] || 0;
        if (d.Region === "World") {
            d.Region = "Marine Waters"
        }
        if (d.Country === "World") {
            d.Country = "Marine Waters"
        }
    });

    yearData = data.filter(d => d.Date.getFullYear() === selectedYear.getFullYear());

    // sum fatalities by country
    const fatalitiesByCountry = d3.rollup(
        yearData,
        rows => d3.sum(rows, d => d['Total fatalities']),
        d => normalizeCountryName((d.Country || '').trim())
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
            crashData: yearData // pass this in to filter by this from the circle packing plot
        }
    );

    // radial bar chart
    const formattedRadialData = prepareRadialData(yearData);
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
    }, yearData);

    timeline = new TimelineWidget({
        parentElement: '#timeline-widget',
    }, data);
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

    let filteredData = yearData;

    // apply time bin filter using our shared helper function
    if (timeBin) {
        filteredData = yearData.filter(d => getTimeBin(d.Time) === timeBin);
    }

    // push the new data to other charts, and always reset the spatial zooms
    // to show the new global context, whether filtering or un-filtering
    if (mapVis) {
        mapVis.updateData(filteredData);
        mapVis.applyCrashSiteFilter(null);
        mapVis.resetView();
    }
    if (circleVis) {
        if (!Number.isNaN(circleVis.hierarchicalData.r)) {
            circleVis.resetView();
        }
        circleVis.updateData(filteredData);
    }

    updateFilterStatusDisplay();
}

// coordinate zooming across the map and circle packing
function updateSpatialSelection(continent, country, site) {
    selectedContinent = continent;
    selectedCountry = country;
    selectedCrashSite = site;

    if (!mapVis || !circleVis) return;

    if (continent === "Marine Waters") {
        return;
    }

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
        mapVis.applyCrashSiteFilter(null);
        mapVis.zoomToCountryByName(continent, country);
        circleVis.zoomToCountry(continent, country);
    } else {
        // zoom out to global view but highlight the specific country, applying site filter
        mapVis.applyCrashSiteFilter(site);
        mapVis.zoomOutAndHighlightCountry(country);
    }

    updateFilterStatusDisplay();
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

    updateFilterStatusDisplay();
}

function hideTooltip() {
    d3.select('#tooltip').style('display', 'none');
}

function showMapTooltip(event, d) {
    const tooltip = d3.select('#tooltip')
        .style('display', 'block')
        .html(`
            <strong>${d.properties.name}</strong><br>
            ${(d.properties.totalFatalities || 0).toLocaleString()} Total Fatalities
        `);

    // calculate if tooltip goes off bottom of screen
    const tooltipHeight = tooltip.node().getBoundingClientRect().height;
    let topPos = event.pageY - 30;
    if (event.clientY + tooltipHeight > window.innerHeight) {
        topPos = event.pageY - tooltipHeight;
    }

    tooltip
        .style('left', (event.pageX + 15) + 'px')
        .style('top', topPos + 'px');
}

function showCircleTooltip(event, d, padding) {
    const formatDate = d3.timeFormat("%b %d, %Y");
    const formattedDate = formatDate(new Date(d.data['Date']));

    const timeRaw = d.data['Time'] || "";
    const timeMatch = timeRaw.match(/\d+/g);
    const formattedTime = timeMatch ? `${timeMatch[0]}:${timeMatch[1].padStart(2, '0')}` : timeRaw;

    const tooltip = d3.select('#tooltip')
        .style('display', 'block')
        .html(`
            <div>${d.data['Schedule']}</div>
            <div style="margin-bottom: 2px;">
                <span style="font-weight: 600; font-size: 14px;">${formattedDate}</span> 
                <span style="font-weight: 400; color: #94a3b8;">at</span> 
                <span style="font-weight: 600; font-size: 14px;">${formattedTime}</span>
            </div>
            <hr>
            <div><strong>Crash location: </strong></div>
            <div>${d.data['Crash location']}</div>
            <div>[${d.data['Crash site']}]</div>
            <div>${d.data['Country']}, ${d.data['Region']}</div>
            <br>
            <div><strong>Total fatalities: </strong>${d.data['Total fatalities']}</div>
            <div><strong>Crash cause: </strong>${d.data['Crash cause']}</div>
        `);

    // calculate if tooltip goes off bottom of screen
    const tooltipHeight = tooltip.node().getBoundingClientRect().height;
    let topPos = event.pageY + padding;
    if (event.clientY + tooltipHeight > window.innerHeight) {
        topPos = event.pageY - tooltipHeight;
    }

    tooltip
        .style('left', (event.pageX + padding) + 'px')
        .style('top', topPos + 'px');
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

    const tooltip = d3.select('#tooltip')
        .style('display', 'block')
        .html(tooltipHtml);

    // calculate if tooltip goes off bottom of screen
    const tooltipHeight = tooltip.node().getBoundingClientRect().height;
    let topPos = event.pageY - padding;
    if (event.clientY + tooltipHeight > window.innerHeight) {
        topPos = event.pageY - tooltipHeight;
    }

    tooltip
        .style('left', (event.pageX + padding) + 'px')
        .style('top', topPos + 'px');
}

// coordinate the global filtering of times
function filterByYear(year) {
    selectedYear = year;
    const yearValue = year.getFullYear();

    // reset spatial selection states so the dashboard knows we are no longer zoomed in
    selectedContinent = null;
    selectedCountry = null;
    selectedCrashSite = null;

    // Immediately fitler by default year
    let filteredData = data.filter(d => d.Date.getFullYear() === yearValue);
    yearData = filteredData;

    // Filter by time bin if selected
    if (selectedTimeBin) {
        filteredData = filteredData.filter(d => getTimeBin(d.Time) === selectedTimeBin);
    }

    // push the new data to other charts, and always reset the spatial zooms
    // to show the new global context, whether filtering or un-filtering
    if (mapVis) {
        mapVis.updateData(filteredData);
        mapVis.applyCrashSiteFilter(null);
        mapVis.resetView();
    }
    if (circleVis) {
        circleVis.resetView();
        circleVis.updateData(filteredData);
    }
    if (radialVis) {
        radialVis.data = prepareRadialData(yearData);
        radialVis.updateVis();
    }

    updateFilterStatusDisplay();
}

function updateFilterStatusDisplay() {
    // update time bin
    d3.select('#status-time').text(selectedTimeBin || 'All Day');

    // update region and country
    let regionText = 'Global';
    if (selectedContinent) {
        regionText = selectedCountry ? `${selectedCountry}, ${selectedContinent}` : selectedContinent;
    }
    d3.select('#status-region').text(regionText);

    // update crash site
    d3.select('#status-site').text(selectedCrashSite || 'All Sites');
}