// Reference: https://observablehq.com/@d3/radial-stacked-bar-chart/2
class RadialBarChart {

    constructor(_config, _data) {
        this.config = {
            parentElement: _config.parentElement,
            legendElement: _config.legendElement,
            containerWidth: 400,
            containerHeight: 400,
            tooltipPadding: 15,
            margin: {top: 20, right: 10, bottom: 10, left: 10},
            innerRadius: 80
        }
        this.data = _data;
        this.initVis();
    }

    initVis() {
        let vis = this;

        vis.width = vis.config.containerWidth - vis.config.margin.left - vis.config.margin.right;
        vis.height = vis.config.containerHeight - vis.config.margin.top - vis.config.margin.bottom;
        vis.outerRadius = Math.min(vis.width, vis.height) / 2;

        vis.xScale = d3.scaleBand()
            .range([0, 2 * Math.PI])
            .align(0);

        vis.yScale = d3.scaleLinear()
            .range([vis.config.innerRadius, vis.outerRadius]);

        // colour palette from https://observablehq.com/@d3/color-schemes - set 3
        vis.colourScale = d3.scaleOrdinal()
            .range(['#bebada', '#fb8072', '#80b1d3', '#fdb462', '#b3de69', '#fccde5']);

        vis.svg = d3.select(vis.config.parentElement)
            .append('svg')
            .attr('width', vis.config.containerWidth)
            .attr('height', vis.config.containerHeight);
        
        // Transparent layer that is clickable to remove selection
        vis.plotArea = vis.svg.append('rect')
            .attr('width', vis.config.containerWidth)
            .attr('height', vis.config.containerHeight)
            .attr('fill', 'transparent');

        vis.chart = vis.svg.append('g')
            .attr('transform', `translate(${vis.width / 2 + vis.config.margin.left},${vis.height / 2 + vis.config.margin.top})`);

        vis.arcGroup = vis.chart.append('g').attr('class', 'arcs');
        vis.xAxisG = vis.chart.append('g').attr('class', 'x-axis').attr('text-anchor', 'middle');
        vis.yAxisG = vis.chart.append('g').attr('class', 'y-axis').attr('text-anchor', 'middle');

        // legend container
        vis.legendSvg = d3.select(vis.config.legendElement)
            .append('svg')
            .attr('width', 220)
            .attr('height', 350);

        vis.updateVis();
    }

    updateVis() {
        let vis = this;

        vis.groupKey = 'timeBin';
        vis.keys = Object.keys(vis.data[0]).filter(k => k !== vis.groupKey);

        vis.stack = d3.stack().keys(vis.keys);
        vis.series = vis.stack(vis.data);

        vis.xScale.domain(vis.data.map(d => d[vis.groupKey]));
        vis.yScale.domain([0, globalMaxFatalities || 100]);
        vis.colourScale.domain(vis.keys);

        vis.renderVis();
    }

    renderVis() {
        let vis = this;

        vis.svg.on('click', () => {
            updateTimeFilter(null);
            vis.renderVis();
        });

        // draw arcs
        let arcGroups = vis.arcGroup.selectAll('.series')
            .data(vis.series)
            .join('g')
            .attr('class', 'series')
            .attr('fill', d => vis.colourScale(d.key));

        const barThickness = 42;

        // draw the stacked segments (no hover events here so they don't block the overlay)
        arcGroups.selectAll('rect')
            .data(d => d)
            .join('rect')
            .attr('class', 'mark')
            .attr('x', d => vis.yScale(d[0]))
            .attr('y', -barThickness / 2)
            .attr('width', d => vis.yScale(d[1]) - vis.yScale(d[0]))
            .attr('height', barThickness)
            .attr('fill-opacity', d => {
                const timeStr = d.data[vis.groupKey];
                return (!selectedTimeBin || selectedTimeBin === timeStr) ? 1 : 0.4;
            })
            .attr('transform', d => {
                const angleRad = vis.xScale(d.data[vis.groupKey]) + (vis.xScale.bandwidth() / 2);
                const angleDeg = (angleRad * 180 / Math.PI) - 90;
                return `rotate(${angleDeg})`;
            });

        // add some invisible overlay rectangles to handle hovering/clicking the whole bar
        let overlayGroup = vis.chart.selectAll('.overlays')
            .data([null])
            .join('g')
            .attr('class', 'overlays');

        overlayGroup.selectAll('.overlay-bar')
            .data(vis.data)
            .join('rect')
            .attr('class', 'overlay-bar')
            .attr('x', vis.yScale(0))
            .attr('y', -barThickness / 2)
            .attr('width', d => {
                // sum up all flight phases to make the overlay span the entire length of the stacked bar
                let totalSum = vis.keys.reduce((sum, k) => sum + (d[k] || 0), 0);
                return vis.yScale(totalSum) - vis.yScale(0);
            })
            .attr('height', barThickness)
            .attr('fill', 'transparent')
            .attr('stroke', d => selectedTimeBin === d[vis.groupKey] ? '#333' : 'none')
            .attr('stroke-width', 2)
            .attr('cursor', 'pointer')
            .attr('transform', d => {
                // rotate the overlay to match the visible stacked segments underneath
                const angleRad = vis.xScale(d[vis.groupKey]) + (vis.xScale.bandwidth() / 2);
                const angleDeg = (angleRad * 180 / Math.PI) - 90;
                return `rotate(${angleDeg})`;
            })
            .on('mouseover', function (event, d) {
                d3.select(this).attr('stroke', '#333');
                showRadialTooltip(event, d, vis.keys, vis.colourScale, vis.config.tooltipPadding);
            })
            .on('mousemove', function (event, d) {
                showRadialTooltip(event, d, vis.keys, vis.colourScale, vis.config.tooltipPadding);
            })
            .on('mouseout', function (event, d) {
                if (selectedTimeBin !== d[vis.groupKey]) {
                    d3.select(this).attr('stroke', 'none');
                }
                hideTooltip();
            })
            .on('click', (event, d) => {
                event.stopPropagation();

                const timeStr = d[vis.groupKey];
                if (selectedTimeBin === timeStr) {
                    updateTimeFilter(null);
                } else {
                    updateTimeFilter(timeStr);
                }
                event.stopPropagation();
                vis.renderVis();
            });

        // draw x axis
        vis.xAxisG.selectAll('*').remove();

        vis.xAxisG.selectAll('.x-tick')
            .data(vis.xScale.domain())
            .join('g')
            .attr('class', 'x-tick')
            .attr('transform', d => `
                rotate(${(vis.xScale(d) * 180 / Math.PI - 90)})
                translate(${vis.config.innerRadius},0)
            `)
            .call(g => g.append('line')
                .attr('x1', -5)
                .attr('x2', 5)
                .attr('stroke', '#000')
                .attr('stroke-width', 1)
            )
            .call(g => g.append('text')
                .attr('transform', d => (vis.xScale(d) + Math.PI / 2) % (2 * Math.PI) < Math.PI
                    ? 'rotate(90)translate(0,16)'
                    : 'rotate(-90)translate(0,-9)')
                .attr('font-size', '11px')
                .attr('font-weight', '550')
                .attr('font-family', 'sans-serif')
                .text(d => {
                    let startHourStr = d.split(':')[0];
                    let startHourNum = parseInt(startHourStr, 10);
                    return `${startHourNum}:00`;
                })
            );

        // draw y axis
        vis.yAxisG.selectAll('*').remove();
        let yTicks = vis.yScale.ticks(5).slice(1);

        vis.yAxisG.append('text')
            .attr('y', d => -vis.yScale(vis.yScale.ticks(5).pop()))
            .attr('dy', '-1em')
            .attr('font-family', 'sans-serif')
            .text('Total Fatalities');

        let yTickGroup = vis.yAxisG.selectAll('.y-tick')
            .data(yTicks)
            .join('g')
            .attr('class', 'y-tick');

        yTickGroup.append('circle')
            .attr('fill', 'none')
            .attr('class', 'y-axis-ring')
            .attr('r', vis.yScale);

        yTickGroup.append('text')
            .attr('y', d => -vis.yScale(d))
            .attr('dy', '0.35em')
            .attr('stroke', '#fff')
            .attr('stroke-width', 4)
            .attr('font-size', '10px')
            .attr('font-family', 'sans-serif')
            .text(vis.yScale.tickFormat(5, 's'))
            .clone(true)
            .attr('fill', '#666')
            .attr('stroke', 'none');

        vis.yAxisG.raise(); // push the y-axis labels to the top of the SVG drawing order

        // draw legend
        vis.legendSvg.selectAll('*').remove();

        vis.legendSvg.append('text')
            .attr('x', 0)
            .attr('y', 15)
            .attr('font-weight', 'bold')
            .attr('font-family', 'sans-serif')
            .text('Flight Phase');

        vis.legendSvg.append('text')
            .attr('class', 'selected-time-label')
            .attr('x', 0)
            .attr('y', (vis.colourScale.domain().length * 25) + 60) // position below the list
            .attr('font-family', 'sans-serif')
            .attr('font-size', '13px')
            .html(() => {
                return selectedTimeBin ? `Selected Time: ${selectedTimeBin}` : "No Time Selected";
            });

        let legend = vis.legendSvg.selectAll('.legend-item')
            .data(vis.colourScale.domain())
            .join('g')
            .attr('class', 'legend-item')
            .attr('transform', (d, i) => `translate(0, ${i * 25 + 30})`);

        legend.append('rect')
            .attr('width', 15)
            .attr('height', 15)
            .attr('fill', vis.colourScale);

        legend.append('text')
            .attr('x', 25)
            .attr('y', 12)
            .attr('font-family', 'sans-serif')
            .attr('font-size', '13px')
            .text(d => d);
    }
}