/**
 * Choropleth Map:
 * 
 * Renders map showing the distribution of plane crash fatalities 
 * Continents and countries are coloured based on aggregated fatalities from dataset
 * 
 * Reference: https://github.com/UBC-InfoVis/447-materials/blob/26Jan/d3-examples/d3-choropleth-map/js/topojson.v3.js
 * Reference: https://github.com/alexabruck/worldmap-sensitive
 */
class ChoroplethMap {
    constructor(_config, _data) {
        this.config = {
            parentElement: _config.parentElement,
            containerWidth: _config.containerWidth || 400,
            containerHeight: _config.containerHeight || 300,
            margin: _config.margin || { top: 20, right: 0, bottom: 0, left: 0 }
        };

        this.world = _data.world;
        this.continentsGeo = _data.continents;
        this.crashData = _data.crashData || [];
        this.initVis();
    }

    initVis() {
        const vis = this;

        // Calculate the inner chart size
        vis.width =
            vis.config.containerWidth - vis.config.margin.left - vis.config.margin.right;
        vis.height =
            vis.config.containerHeight - vis.config.margin.top - vis.config.margin.bottom;

        // Define size of drawing area
        vis.svg = d3
            .select(vis.config.parentElement)
            .append("svg")
            .attr("width", vis.config.containerWidth)
            .attr("height", vis.config.containerHeight);

        const legendContainer = d3.select(vis.config.parentElement)
            .append("div")
            .attr("class", "legend-column")
            .style("display", "flex")
            .style("flex-direction", "column")
            .style("align-items", "center");

        vis.legendSvg = legendContainer.append("svg")
            .attr("width", 120)
            .attr("height", 200);

        vis.legend = vis.legendSvg.append("g")
            .attr("class", "legend")
            .attr("transform", `translate(40, 40)`);

        // Append group element for the actual map chart, then position
        vis.chart = vis.svg
            .append("g")
            .attr(
                "transform",
                `translate(${vis.config.margin.left},${vis.config.margin.top})`
            );

        // Initialize projection (to convert the longitude/latitude coordinates to x/y pixels)
        vis.projection = d3.geoMercator();
        // Path generator to convert shapes into SVG path strings to draw
        vis.path = d3.geoPath().projection(vis.projection);
        vis.continentLayer = vis.chart.append("g").attr("class", "continents");
        vis.countryLayer = vis.chart.append("g").attr("class", "countries").style("display", "none");

        // recenter map button
        const recenterG = vis.svg.append('g')
            .attr('class', 'recenter-icon-btn')
            .attr('transform', `translate(${vis.config.containerWidth - 40}, 20)`) // top-right corner
            .style('cursor', 'pointer')
            .on('click', () => {
                const transform = d3.zoomIdentity
                    .scale(1)
                    .translate(vis.config.margin.left, vis.config.margin.top);

                vis.svg.transition()
                    .duration(750)
                    .call(vis.zoom.transform, transform);
            });

        recenterG.append('circle')
            .attr('r', 15)
            .attr('fill', 'rgba(255, 255, 255, 0.7)')
            .attr('stroke', 'rgba(0, 0, 0, 0.1)');

        recenterG.append('path')
            .attr('d', 'M-10 0 L10 0 M0 -10 L0 10 M0 0 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0')
            .attr('fill', 'none')
            .attr('stroke', '#475569')
            .attr('stroke-width', 1.5);

        recenterG
            .on('mouseover', (event) => {
                const tooltip = d3.select('#tooltip');
                tooltip
                    .style('display', 'block')
                    .html(`<strong>Recenter Map</strong>`)
                    .style('left', (event.pageX + 15) + 'px');

                const tooltipHeight = tooltip.node().getBoundingClientRect().height;
                let topPos = event.pageY - 10;
                if (event.clientY + tooltipHeight > window.innerHeight) {
                    topPos = event.pageY - tooltipHeight;
                }
                tooltip.style('top', topPos + 'px');
            })
            .on('mouseout', () => {
                d3.select('#tooltip').style('display', 'none'); // or call hideTooltip()
            });

        // Initialize zoom behaviour
        vis.zoom = d3.zoom()
            .scaleExtent([1, 8])
            .on("zoom", (event) => {
                vis.chart.attr("transform", event.transform);
            });

        // Set the initial zoom state so it respects the margins and doesn't jump on first scroll
        const initialTransform = d3.zoomIdentity.translate(vis.config.margin.left, vis.config.margin.top);

        vis.svg.call(vis.zoom)
            .call(vis.zoom.transform, initialTransform)
            .on("dblclick.zoom", null); // Disable D3's default double-click zoom to preserve our reset logic

        vis.svg.on("dblclick", (event) => {
            event.stopPropagation();
            resetAllViews();
        });

        vis.updateVis();
    }

    updateVis() {
        const vis = this;

        // Convert to geojson for D3
        vis.countries = topojson.feature(
            vis.world,
            vis.world.objects["world.geo"]
        );

        vis.continents = vis.continentsGeo.features;

        vis.projection.fitSize([vis.width, vis.height], vis.countries);

        vis.maxContinentFatalities = d3.max(
            vis.continents,
            d => d.properties.totalFatalities || 0
        ) || 0;

        vis.colorScale = d3.scaleLinear()
            .domain([0, vis.maxContinentFatalities])
            .range(["#f6d5d5", "#b30000"]);

        vis.drawLegend();
        vis.renderVis();
    }

    renderVis() {
        const vis = this;

        vis.continentLayer.selectAll(".continent")
            .data(vis.continents, d => d.properties.name)
            .join("path")
            .attr("class", "continent")
            .attr("d", vis.path)
            .attr("fill", d => {
                const value = d.properties.totalFatalities || 0;
                if (value > 0) {
                    return vis.colorScale(value);
                } else {
                    return "#ccc";
                }
            })
            .attr("stroke", "var(--map-stroke-default, #333)")
            .attr("stroke-width", 0.8)
            .style("cursor", "pointer")
            .on("click", function (event, continent) {
                if (continent.properties.totalFatalities > 0) {
                    vis.showContinent(continent);
                    updateSpatialSelection(continent.properties.name, null, null);
                }
            })
            .on("mouseover", showMapTooltip)
            .on("mousemove", showMapTooltip)
            .on("mouseout", hideTooltip);

        // Append the world map
        vis.countryLayer.selectAll(".country")
            .data(vis.countries.features, d => d.properties.name)
            .join("path")
            .attr("class", "country")
            .attr("d", vis.path)
            .attr("fill", d => {
                const value = d.properties.totalFatalities || 0;
                if (value > 0) {
                    return vis.colorScale(value);
                }
                return "#eee";
            })
            .attr("stroke", "var(--map-stroke-default, #333)")
            .attr("stroke-width", 0.5)
            .on("click", function (event, d) {
                event.stopPropagation();
                if (d.properties.totalFatalities > 0) {
                    updateSpatialSelection(d.properties.continent, d.properties.name, null);
                } else {
                    updateSpatialSelection(d.properties.continent, null, null);
                }
                vis.highlightCountry(d.properties.name);
            })
            .on("mouseover", showMapTooltip)
            .on("mousemove", showMapTooltip)
            .on("mouseout", hideTooltip);
    }

    drawLegend() {
        const vis = this;

        const legendHeight = 150;
        const legendWidth = 20;
        const legendSteps = 6;
        const rectHeight = legendHeight / legendSteps;

        // Clear existing legend contents
        vis.legend.selectAll("*").remove();

        vis.legend.append("text")
            .attr("x", -17)
            .attr("y", -15)
            .style("font-size", "12px")
            .style("font-weight", "600")
            .text("Total Fatalities");

        // Use the domain's max value for dynamic update
        const maxVal = vis.colorScale.domain()[1];

        const legendScale = d3.scaleLinear()
            .domain(vis.colorScale.domain())
            .range([legendHeight, 0]);

        const legendAxis = d3.axisRight(legendScale)
            .tickValues([0, maxVal])
            .tickFormat(d3.format("d"));

        vis.legend.selectAll("rect")
            .data(d3.range(legendSteps))
            .enter()
            .append("rect")
            .attr("x", 0)
            .attr("y", d => d * rectHeight)
            .attr("width", legendWidth)
            .attr("height", rectHeight)
            .attr("fill", d => vis.colorScale(
                maxVal * (1 - d / (legendSteps - 1))
            ));

        vis.legend.append("g")
            .attr("transform", `translate(${legendWidth},0)`)
            .call(legendAxis)
            .call(g => g.select(".domain").remove())
            .call(g => g.selectAll(".tick line").remove());
    }

    updateData(newCrashData) {
        const vis = this;
        vis.crashData = newCrashData;

        // Recalculate fatalities based on new filtered data
        const fatalitiesByCountry = d3.rollup(
            vis.crashData,
            rows => d3.sum(rows, d => +d['Total fatalities'] || 0),
            d => (d.Country || '').trim()
        );

        // Update the bound geometries with new totals
        vis.world.objects["world.geo"].geometries.forEach(geometry => {
            const name = geometry.properties.name;
            geometry.properties.totalFatalities = fatalitiesByCountry.get(name) || 0;
        });

        // Rebuild continents so continent polygons have correct totals
        const continents = buildContinentFeatures(vis.world);
        vis.continentsGeo = {
            type: "FeatureCollection",
            features: continents
        };

        vis.updateVis();
    }

    // Extracting the logic for bounds, transformations, filtering to selected continent
    showContinent(continent) {
        const vis = this;

        const bounds = vis.path.bounds(continent);
        const dx = bounds[1][0] - bounds[0][0];
        const dy = bounds[1][1] - bounds[0][1];
        const x = (bounds[0][0] + bounds[1][0]) / 2;
        const y = (bounds[0][1] + bounds[1][1]) / 2;

        const scale = Math.max(1, Math.min(5, 0.9 / Math.max(dx / vis.width, dy / vis.height)));
        const translate = [vis.width / 2 - scale * x, vis.height / 2 - scale * y];

        // Ensure we sync the programmatic animation with the internal d3.zoom state
        const transform = d3.zoomIdentity
            .translate(translate[0] + vis.config.margin.left, translate[1] + vis.config.margin.top)
            .scale(scale);

        vis.svg.transition()
            .duration(750)
            .call(vis.zoom.transform, transform);

        vis.continentLayer.style("display", "none");
        vis.countryLayer.style("display", "block");

        // Update color scale domain to continent's max country fatalities
        const continentName = continent.properties.name;
        const countriesInContinent = vis.countries.features.filter(c => c.properties.continent === continentName);
        const maxCountryFatalities = d3.max(countriesInContinent, d => d.properties.totalFatalities || 0) || 0;
        
        vis.colorScale.domain([0, maxCountryFatalities || 1]);
        vis.drawLegend();

        // Update country colors based on new scale
        vis.countryLayer.selectAll(".country")
            .attr("stroke", "var(--map-stroke-default, #333)")
            .attr("stroke-width", 0.5)
            .style("display", d =>
                d.properties.continent == continent.properties.name ? null : "none"
            ).attr("fill", d => {
                const value = d.properties.totalFatalities || 0;
                return value > 0 ? vis.colorScale(value) : "#eee";
            });
    }

    zoomToContinentByName(continentName) {
        const vis = this;
        const continent = vis.continents.find(d => d.properties.name === continentName);
        if (!continent) return;
        vis.showContinent(continent);
    }

    // Highlight the selected country, staying in country layer of the map
    zoomToCountryByName(continentName, countryName) {
        const vis = this;

        vis.zoomToContinentByName(continentName);

        vis.countryLayer.style("display", "block");
        vis.continentLayer.style("display", "none");

        vis.countryLayer.selectAll(".country")
            .style("display", d =>
                d.properties.continent === continentName ? null : "none"
            );

        vis.highlightCountry(normalizeCountryName(countryName));
    }

    // Add an outline to the country (with a normalized/standardized name across all views)
    highlightCountry(countryName) {
        const vis = this;

        vis.countryLayer.selectAll(".country")
            .attr("stroke", d => d.properties.name === normalizeCountryName(countryName) ? "var(--map-stroke-highlight, #000)" : "var(--map-stroke-default, #333)")
            .attr("stroke-width", d => d.properties.name === normalizeCountryName(countryName) ? 1.3 : 0.5);
    }

    // Called by resetAll() to get it back to the main view
    resetView() {
        const vis = this;

        // Sync the programmatic animation with the internal d3.zoom state
        const transform = d3.zoomIdentity
            .translate(vis.config.margin.left, vis.config.margin.top)
            .scale(1);

        vis.svg.transition()
            .duration(750)
            .call(vis.zoom.transform, transform);

        vis.countryLayer.style("display", "none");
        vis.continentLayer.style("display", "block");

        vis.colorScale.domain([0, vis.maxContinentFatalities || 1]);
        vis.drawLegend();

        vis.countryLayer.selectAll(".country")
            .style("display", null)
            .attr("stroke", "var(--map-stroke-default, #333)")
            .attr("stroke-width", 0.5);

        // Update continent colors based on reset scale
        vis.continentLayer.selectAll(".continent")
            .attr("stroke", "var(--map-stroke-default, #333)")
            .attr("stroke-width", 0.8)
            .attr("fill", d => {
                const value = d.properties.totalFatalities || 0;
                return value > 0 ? vis.colorScale(value) : "#ccc"; 
            });
    }

    // Apply crash site filter from the circle packing
    applyCrashSiteFilter(crashSite) {
        const vis = this;
        let filteredData;

        if (crashSite) {
            filteredData = vis.crashData.filter(d => d['Crash site'] === crashSite);
        } else {
            filteredData = vis.crashData;
        }

        const fatalitiesByCountry = d3.rollup(
            filteredData,
            rows => d3.sum(rows, d => +d['Total fatalities'] || 0),
            d => normalizeCountryName((d['Country'] || '').trim())
        );

        // Recompute the totals
        vis.countries.features.forEach(country => {
            const countryName = normalizeCountryName(country.properties.name || '');
            country.properties.totalFatalities = fatalitiesByCountry.get(countryName) || 0;
        });

        vis.continents.forEach(continent => {
            const continentName = continent.properties.name;
            continent.properties.totalFatalities = d3.sum(
                vis.countries.features.filter(c => c.properties.continent === continentName),
                d => d.properties.totalFatalities || 0
            );
        });

        vis.maxContinentFatalities = d3.max(vis.continents, d => d.properties.totalFatalities || 0) || 0;

        vis.colorScale = d3.scaleLinear()
            .domain([0, vis.maxContinentFatalities || 1]) // domain will always be at least [0, 1] to avoid issues with 0 max
            .range(["#f6d5d5", "#b30000"]);

        vis.legend.selectAll("*").remove();
        vis.drawLegend();

        // Recolour the map using the new values for crash site filtered data
        vis.continentLayer.selectAll(".continent")
            .attr("fill", d => {
                const value = d.properties.totalFatalities || 0;
                return value > 0 ? vis.colorScale(value) : "#ccc";
            });

        vis.countryLayer.selectAll(".country")
            .attr("fill", d => {
                const value = d.properties.totalFatalities || 0;
                return value > 0 ? vis.colorScale(value) : "#eee";
            });
    }

    zoomOutAndHighlightCountry(countryName) {
        const vis = this;

        // Reset zoom to global view
        const transform = d3.zoomIdentity
            .translate(vis.config.margin.left, vis.config.margin.top)
            .scale(1);

        vis.svg.transition()
            .duration(750)
            .call(vis.zoom.transform, transform);

        vis.continentLayer.style("display", "block");
        vis.countryLayer.style("display", "block");

        // Highlight selected country
        vis.countryLayer.selectAll(".country")
            .style("display", d => 
                d.properties.name === normalizeCountryName(countryName) ? null : "none"
            )
            .attr("stroke", d => 
                d.properties.name === normalizeCountryName(countryName) ? "var(--map-stroke-highlight, #000)" : "var(--map-stroke-default, #333)"
            )
            .attr("stroke-width", d => 
                d.properties.name === normalizeCountryName(countryName) ? 1.3 : 0.5
            );
    }
}