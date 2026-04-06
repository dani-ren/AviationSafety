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
            containerWidth: 550,
            containerHeight: 200,
            margin: {top: 38, right: 50, bottom: 60, left: 50},
        }

        this.data = _data;
        this.selectedDate = selectedYear;
        this.initVis();
    }

    initVis() {
        let vis = this;

        // Calculating the inner chart area
        vis.width = vis.config.containerWidth - vis.config.margin.left - vis.config.margin.right;
        vis.height = vis.config.containerHeight - vis.config.margin.top - vis.config.margin.bottom;

        // Create the scales and axes
        vis.xScale = d3.scaleTime()
            .range([0, vis.width])

        vis.yScale = d3.scaleLinear()
            .range([vis.height, 0])

        vis.xAxis = d3.axisBottom(vis.xScale)
            .tickSizeOuter(0)
            .ticks(d3.timeYear.every(1)) // tick for every year
            .tickFormat((d, i) => {
                // only include label string for every 2nd tick
                return i % 2 === 0 ? d3.timeFormat("%Y")(d) : "";
            });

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

        // Create the slider with the associated filter line and text label
        vis.slider = vis.chart.append('g')
            .attr('class', 'slider')
            .attr('transform', `translate(0, ${vis.height + 35})`)

        vis.slider.append('line')
            .attr('class', 'timeline-filter')
            .attr('x1', 0)
            .attr('x2', vis.width)
            .attr('stroke', '#999')
            .attr('stroke-width', 6)
            .attr('stroke-linecap', 'round');

        vis.handle = vis.slider.append('circle')
            .attr('class', 'timeline-filter')
            .attr('r', 8)
            .attr('cx', 0)
            .attr('cy', 0)
            .attr('fill', 'black')
            .style('cursor', 'ew-resize');

        vis.filterLine = vis.chart.append("line")
            .attr('class', 'timeline-filter')
            .attr("y1", -15)
            .attr("y2", vis.height)
            .attr("stroke", "black")
            .attr("stroke-width", 2);

        vis.topText = vis.chart.append('text')
            .attr('class', 'timeline-filter timeline-count-label')
            .attr('y', -23)
            .attr('text-anchor', 'middle');

        vis.yearLabel = vis.chart.append('text')
            .attr('class', 'timeline-filter timeline-year-label')
            .attr('y', vis.height + 58) // position below the slider
            .attr('font-size', '11px')
            .attr('text-anchor', 'middle');

        vis.handle.call(
            d3.drag()
                .on("drag", (event) => {
                let xPos = Math.max(0, Math.min(vis.width, event.x));
                let date = vis.xScale.invert(xPos);
                let snappedYear = new Date(Math.round(date.getFullYear()), 0, 1);
                let snappedX = vis.xScale(snappedYear);
                vis.handle.attr("cx", snappedX);

            vis.filterLine
                .attr("x1", snappedX)
                .attr("x2", snappedX);

            vis.filterLine
                .attr("x1", snappedX)
                .attr("x2", snappedX);

            // bottom year label
            vis.yearLabel
                .attr("x", snappedX)
                .text(snappedYear.getFullYear());

            // find the fatality count for the snapped year
            const yearRecord = vis.fatalitiesPerYear.find(d => d.year.getFullYear() === snappedYear.getFullYear());
            const count = yearRecord ? yearRecord.fatalities : 0;

            vis.topText
                .attr("x", snappedX)
                .text(`${count.toLocaleString()} Fatalities`);

            // only update other plots if the year has changed
            if (snappedYear.getFullYear() !== vis.selectedDate.getFullYear()) {
                vis.selectedDate = snappedYear;
                filterByYear(snappedYear);
            }
            })
        );

        vis.updateVis();
    }

    updateVis() {
        let vis = this;

        vis.xValue = d => d.Date

        // Calculate the total fatalities per year for the line chart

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

        // Line generator
        vis.line = d3.line()
            .x(d => vis.xScale(d.year))
            .y(d => vis.yScale(d.fatalities))

        vis.renderVis();

        const initialX = vis.xScale(vis.selectedDate);
        const initialData = vis.fatalitiesPerYear.find(d =>
            d.year.getFullYear() === vis.selectedDate.getFullYear()
        );

        // sync the visuals to the current selectedDate
        vis.handle.attr("cx", initialX);
        vis.filterLine.attr("x1", initialX).attr("x2", initialX);
        vis.yearLabel.attr("x", initialX).text(vis.selectedDate.getFullYear());

        // populate the fatalities count
        vis.topText
            .attr("x", initialX)
            .text(`${(initialData ? initialData.fatalities : 0).toLocaleString()} Fatalities`);
    }

    renderVis() {
        let vis = this;

        // Create the chart area
        vis.chart.selectAll(".chart-area")
                .data([vis.fatalitiesPerYear])
            .join("path")
                .attr('class', 'chart-area')
                .attr('fill', 'steelblue')
                .attr('opacity', 0.5)
                .attr('d', vis.area)

        // Create the line that overlays on top of the chart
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