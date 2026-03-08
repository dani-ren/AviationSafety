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
            containerWidth: _config.containerWidth || 800,
            containerHeight: _config.containerHeight || 500,
            margin: _config.margin || { top: 20, right: 20, bottom: 20, left: 20 }
        };

        this.world = _data.world;
        this.continentsGeo = _data.continents;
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

        // Append group element for the actual map chart, then position 
        vis.chart = vis.svg
            .append("g")
            .attr(
                "transform",
                `translate(${vis.config.margin.left},${vis.config.margin.top})`
            );

        // Initialize projection (to convert the longitude/latitude coordinates to x/y pixels)
        // tutorial uses this, may need to change to a different projection since it distorts the poles
        vis.projection = d3.geoMercator();
        // Path generator to convert shapes into SVG path strings to draw
        vis.path = d3.geoPath().projection(vis.projection);
        vis.continentLayer = vis.chart.append("g").attr("class", "continents");
        vis.countryLayer = vis.chart.append("g").attr("class", "countries").style("display", "none");

        // double click anywhere on map area to zoom out
        vis.svg.on("dblclick", () => {

            vis.chart.transition()
                .duration(750)
                .attr(
                    "transform",
                    `translate(${vis.config.margin.left},${vis.config.margin.top}) scale(1)`
                );

            vis.countryLayer.style("display", "none");
            vis.continentLayer.style("display", "block");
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

        // logs
        // console.table(
        //     vis.countries.features.map(d => ({
        //         country: d.properties.name,
        //         continent: d.properties.continent,
        //         fatalities: d.properties.totalFatalities
        //     }))
        // );

        vis.continents = vis.continentsGeo.features;

        // fit projection to the geojson FeatureCollection of countries
        vis.projection.fitSize([vis.width, vis.height], vis.countries);

        // we probbaly don't need this if we are just going to scale to the country fatality for the colour scale
        // const maxCountryFatalities = d3.max(
        //     vis.countries.features,
        //     d => d.properties.totalFatalities || 0
        // ) || 0;

        const maxContinentFatalities = d3.max(
            vis.continents,
            d => d.properties.totalFatalities || 0
        ) || 0;

        // use a shared colour scale to work for both levels, so take the max 
        // covers the case of missing or incomplete data but tbh our dataset seems fine so maybe remove this line
        // const maxFatalities = Math.max(maxCountryFatalities, maxContinentFatalities);

        vis.colorScale = d3.scaleLinear()
            .domain([0, maxContinentFatalities])
            .range(["#f6d5d5", "#b30000"]);
        vis.renderVis();
    }

    renderVis() {
        const vis = this;

        vis.continentLayer.selectAll(".continent")
            .data(vis.continents)
            .join("path")
            .attr("class", "continent")
            .attr("d", vis.path)
            .attr("fill", d => {
                const value = d.properties.totalFatalities || 0;
                if (value > 0) {
                    return vis.colorScale(value);
                } else {
                    return "#ccc"; // unsure -  should 0 fatalities be shown in gray or use the lightest red in the scale? 
                    // ie we want to distinguish between "no crashes" and "missing data"?
                }
            })
            .attr("stroke", "#333")
            .attr("stroke-width", 0.8)
            .style("cursor", "pointer")
            .on("click", function (event, continent) {

                // get the bounds, corners, width/height, center of the continents
                const bounds = vis.path.bounds(continent);
                const dx = bounds[1][0] - bounds[0][0];
                const dy = bounds[1][1] - bounds[0][1];
                const x = (bounds[0][0] + bounds[1][0]) / 2;
                const y = (bounds[0][1] + bounds[1][1]) / 2;

                // zoom scale
                const scale = Math.max(1, Math.min(5, 0.9 / Math.max(dx / vis.width, dy / vis.height))); // 5x max zoom, fill 90% of screen with padding
                const translate = [vis.width / 2 - scale * x, vis.height / 2 - scale * y];

                vis.chart.transition()
                    .duration(750)
                    .attr("transform", `translate(${translate}) scale(${scale})`);

                vis.continentLayer.style("display", "none");
                vis.countryLayer.style("display", "block");

                vis.countryLayer.selectAll(".country")
                    .style("display", d =>
                        d.properties.continent == continent.properties.name ? null : "none"
                    );
            });

        // Append the world map
        vis.countryLayer.selectAll(".country")
            .data(vis.countries.features)
            .join("path")
            .attr("class", "country")
            .attr("d", vis.path)
            .attr("fill", d => {
                const value = d.properties.totalFatalities || 0;
                if (value > 0) {
                    return vis.colorScale(value);
                }
                return "#eee"; // Countries with no crash data will appear gray
            })
            .attr("stroke", "#333")
            .attr("stroke-width", 0.5)
    }
}