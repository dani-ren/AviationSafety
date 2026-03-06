/**
 * Choropleth Map:
 * 
 * Renders map showing the distribution of plane crash fatalities 
 * Countries are coloured based on aggregated fatalities from dataset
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

        this.data = _data;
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

        vis.updateVis();
    }

    updateVis() {
        const vis = this;

        // Convert to geojson for D3 
        // We will store it in vis.countries, note that the tutorial does the conversion in renderVis as a local var instead
        vis.countries = topojson.feature(
            vis.data,
            vis.data.objects["world.geo"]
        );

        vis.projection.fitSize([vis.width, vis.height], vis.countries);

        const maxFatalities = d3.max(
            vis.countries.features,
            d => d.properties.totalFatalities || 0
        );

        // In the tutorial this was done in initvis, however, want access to maxFatalities so I've moved it here
        vis.colorScale = d3.scaleLinear()
            .domain([0, maxFatalities])
            .range(["#f6d5d5", "#b30000"]);

        vis.renderVis();
    }

    renderVis() {
        const vis = this;

        // Append the world map
        vis.chart.selectAll(".country")
            .data(vis.countries.features)
            .join("path")
            .attr("class", "country")
            .attr("d", vis.path)
            .attr("fill", d => {
                const value = d.properties.totalFatalities || 0;
                if (value > 0) {
                    return vis.colorScale(value);
                }
                return "#e5e7eb"; // Countries with no crash data will appear gray
            })
            .attr("stroke", "#333")
            .attr("stroke-width", 0.5)
    }
}