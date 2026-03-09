/**
 * Timeline Widget
 * 
 * Widget that renders the total fatalities per year in an area chart.
 * 
 * Reference: https://github.com/UBC-InfoVis/447-materials/tree/26Jan/d3-examples/d3-static-area-chart
 * Reference: https://github.com/UBC-InfoVis/447-materials/tree/26Jan/programming-assignments/skeletons/p1
 */

class TimelineWidget {
    constructor(_config, _data) {
        this.config = {
            parentElement: _config.parentElement,
            containerWidth: 600,
            containerHeight: 225,
            margin: {top: 50, right: 50, bottom: 50, left: 50},
        }

        this.data = _data;
        this.initVis();
    }

    initVis() {
        let vis = this;

        // Calculating the inner chart area

        vis.width = vis.config.containerWidth - vis.config.margin.left - vis.config.margin.right;
        vis.height = vis.config.containerHeight - vis.config.margin.top - vis.config.margin.bottom;

        vis.xScale = d3.scaleTime()
            .range([0, vis.width])

        vis.yScale = d3.scaleLinear()
            .range([vis.height, 0])

        vis.xAxis = d3.axisBottom(vis.xScale)
            .tickSizeOuter(0)
            .ticks(d3.timeYear.every(2));

        vis.yAxis = d3.axisLeft(vis.yScale)
            .tickSizeOuter(0)

        vis.svg = d3.select(vis.config.parentElement)
            .append('svg')
            .attr('id', 'timeline-widget')
            .attr('width', vis.config.containerWidth)
            .attr('height', vis.config.containerHeight);

        vis.chart = vis.svg.append('g')
            .attr('transform', `translate(${vis.config.margin.left}, ${vis.config.margin.top})`)

        vis.xAxisG = vis.chart.append('g')
            .attr('class', 'axis x-axis')
            .attr('transform', `translate(0, ${vis.height})`);
        
        vis.yAxisG = vis.chart.append('g')
            .attr('class', 'axis y-axis')

        vis.updateVis();
    }

    updateVis() {
        let vis = this;

        vis.xValue = d => d.Date

        vis.fatalitiesPerYear = d3.rollups(vis.data,
            v => d3.sum(v, d => d["Total fatalities"]),
            d => d.Date.getFullYear()
        ).map(d => ({
            year: new Date(d[0], 0, 1),
            fatalities: d[1]
        }))

        vis.xScale.domain(d3.extent(vis.fatalitiesPerYear, d => d.year));
        vis.yScale.domain([0, d3.max(vis.fatalitiesPerYear, d => d.fatalities)]);

        // Area generator
        vis.area = d3.area()
            .x(d => vis.xScale(d.year))
            .y1(d => vis.yScale(d.fatalities))
            .y0(vis.height)
            .curve(d3.curveMonotoneX)

        // Line generator
        vis.line = d3.line()
            .x(d => vis.xScale(d.year))
            .y(d => vis.yScale(d.fatalities))
            .curve(d3.curveMonotoneX)

        vis.renderVis();
    }

    renderVis() {
        let vis = this;

        vis.chart.selectAll(".chart-area")
                .data([vis.fatalitiesPerYear])
            .join("path")
                .attr('class', 'chart-area')
                .attr('fill', 'steelblue')
                .attr('opacity', 0.5)
                .attr('d', vis.area)

        vis.chart.selectAll(".chart-line")
                .data([vis.fatalitiesPerYear])
            .join("path")
                .attr('class', 'chart-line')
                .attr('fill', 'none')
                .attr('stroke', 'black')
                .attr('stroke-width', 2)
                .attr('d', vis.line)
        
        vis.xAxisG.call(vis.xAxis)
        vis.yAxisG.call(vis.yAxis)
    }
}