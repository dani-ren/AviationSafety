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
            containerWidth: _config.containerWidth || 500,
            containerHeight: _config.containerHeight || 300,
            margin: _config.margin || { top: 20, right: 20, bottom: 20, left: 20 },
        };

        this.world = _data.world;
        this.continentsGeo = _data.continents;
        this.choroplethMap = _config.choroplethMap; // This is passed into the constructor in main.js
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

        vis.tooltip = d3.select("body")
            .append("div")
            .attr("class", "map-tooltip")
            .style("position", "absolute")
            .style("background", "#bcd5e6")
            .style("border", "3px solid #1b5ea6")
            .style("border-radius", "8px")
            .style("padding", "10px 14px")
            .style("font-family", "serif")
            .style("font-size", "16px")
            .style("pointer-events", "none")
            .style("opacity", 0);

        vis.legend = vis.svg.append("g")
            .attr("class", "legend")
            .attr("transform", `translate(${vis.config.containerWidth - 80}, 50)`);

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

        // Double click anywhere on map area to zoom out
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
            .attr("stroke", "#333")
            .attr("stroke-width", 0.8)
            .style("cursor", "pointer")
            .on("click", function (event, continent) {

                vis.zoomToContinent(continent.properties.name)
                // vis.countryLayer.selectAll(".country")
                //     .style("display", d =>
                //         d.properties.continent == continent.properties.name ? null : "none"
                //     );
            }).on("mouseover", function (event, d) {
                vis.tooltip
                    .style("opacity", 1)
                    .html(`
            <strong>${d.properties.name}</strong><br>
            ${d.properties.totalFatalities.toLocaleString()} Total Fatalities
        `);
            })
            .on("mousemove", function (event) {
                vis.tooltip
                    .style("left", (event.pageX + 15) + "px")
                    .style("top", (event.pageY - 30) + "px");
            })
            .on("mouseout", function () {
                vis.tooltip.style("opacity", 0);
            });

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
                return "#eee"; // Countries with no crash data will appear gray
            })
            .attr("stroke", "#333")
            .attr("stroke-width", 0.5)
            .on("mouseover", function (event, d) {
                vis.tooltip
                    .style("opacity", 1)
                    .html(`
                <strong>${d.properties.name}</strong><br>
                ${(d.properties.totalFatalities || 0)} Total Fatalities
            `);
                d3.select(this)
                    .attr("stroke", "#000")
                    .raise()
                    .attr("stroke-width", 2);
            })
            .on("mousemove", function (event) {
                vis.tooltip
                    .style("left", (event.pageX + 15) + "px")
                    .style("top", (event.pageY - 30) + "px");
            })
            .on("mouseout", function () {
                vis.tooltip.style("opacity", 0);
                d3.select(this)
                    .attr("stroke", "#333")
                    .attr("stroke-width", 0.5);
            });
    }

    drawLegend() {
        const vis = this;

        const legendHeight = 150;
        const legendWidth = 20;
        const legendSteps = 6;
        const rectHeight = legendHeight / legendSteps;

        vis.legend.append("text")
            .attr("x", -17)
            .attr("y", -15)
            .style("font-size", "12px")
            .style("font-weight", "600")
            .text("Total Fatalities");

        const legendScale = d3.scaleLinear()
            .domain(vis.colorScale.domain())
            .range([legendHeight, 0]);

        const legendAxis = d3.axisRight(legendScale)
            .tickValues([0, vis.maxContinentFatalities]);

        vis.legend.selectAll("rect")
            .data(d3.range(legendSteps))
            .enter()
            .append("rect")
            .attr("x", 0)
            .attr("y", d => d * rectHeight)
            .attr("width", legendWidth)
            .attr("height", rectHeight)
            .attr("fill", d => vis.colorScale(
                vis.maxContinentFatalities * (1 - d / (legendSteps - 1))
            ));

        vis.legend.append("g")
            .attr("transform", `translate(${legendWidth},0)`)
            .call(legendAxis)
            .call(g => g.select(".domain").remove())
            .call(g => g.selectAll(".tick line").remove());
    }

    zoomToContinent(continentName) {
        const vis = this;

        const continent = vis.continents.find(
            d => d.properties.name === continentName
        );
        if (!continent) return;

        const bounds = vis.path.bounds(continent);
        const dx = bounds[1][0] - bounds[0][0];
        const dy = bounds[1][1] - bounds[0][1];
        const x = (bounds[0][0] + bounds[1][0]) / 2;
        const y = (bounds[0][1] + bounds[1][1]) / 2;

        const scale = Math.max(1, Math.min(5, 0.9 / Math.max(dx / vis.width, dy / vis.height)));
        const translate = [vis.width / 2 - scale * x, vis.height / 2 - scale * y];

        vis.chart.transition()
            .duration(750)
            .attr("transform", `translate(${translate}) scale(${scale})`);

        vis.continentLayer.style("display", "none");
        vis.countryLayer.style("display", "block");

        vis.countryLayer.selectAll(".country")
            .style("display", d =>
                d.properties.continent === continentName ? null : "none"
            );
    }

}