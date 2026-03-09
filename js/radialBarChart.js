// Reference: https://observablehq.com/@d3/radial-stacked-bar-chart/2
class RadialBarChart {

    constructor(_config, _data) {
        this.config = {
            parentElement: _config.parentElement,
            legendElement: _config.legendElement,
            containerWidth: 600,
            containerHeight: 500,
            tooltipPadding: 15,
            margin: {top: 40, right: 40, bottom: 40, left: 40},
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
        // vis.yScale = d3.scaleRadial()
        //     .range([vis.config.innerRadius, vis.outerRadius]);

        // colour palette - from https://observablehq.com/@d3/color-schemes - set 3
        // TODO: update palette
        vis.colourScale = d3.scaleOrdinal()
            .range(['#bebada', '#fb8072', '#80b1d3', '#fdb462', '#b3de69', '#fccde5']);

        vis.svg = d3.select(vis.config.parentElement)
            .append('svg')
            .attr('width', vis.config.containerWidth)
            .attr('height', vis.config.containerHeight);

        vis.chart = vis.svg.append('g')
            .attr('transform', `translate(${vis.width / 2 + vis.config.margin.left},${vis.height / 2 + vis.config.margin.top})`);

        vis.arcGroup = vis.chart.append('g').attr('class', 'arcs');
        vis.xAxisG = vis.chart.append('g').attr('class', 'x-axis').attr('text-anchor', 'middle');
        vis.yAxisG = vis.chart.append('g').attr('class', 'y-axis').attr('text-anchor', 'middle');

        // legend container
        vis.legendSvg = d3.select(vis.config.legendElement)
            .append('svg')
            .attr('width', 220)
            .attr('height', 200);

        vis.updateVis();
    }

    updateVis() {
        let vis = this;

        vis.groupKey = 'timeBin';
        vis.keys = Object.keys(vis.data[0]).filter(k => k !== vis.groupKey);

        vis.stack = d3.stack().keys(vis.keys);
        vis.series = vis.stack(vis.data);

        vis.xScale.domain(vis.data.map(d => d[vis.groupKey]));
        vis.yScale.domain([0, d3.max(vis.series, d => d3.max(d, d => d[1]))]);
        vis.colourScale.domain(vis.keys);

        vis.arc = d3.arc()
            .innerRadius(d => vis.yScale(d[0]))
            .outerRadius(d => vis.yScale(d[1]))
            .startAngle(d => vis.xScale(d.data[vis.groupKey]))
            .endAngle(d => vis.xScale(d.data[vis.groupKey]) + vis.xScale.bandwidth())
            .padAngle(1.5 / vis.config.innerRadius)
            .padRadius(vis.config.innerRadius);

        vis.renderVis();
    }

    renderVis() {
        let vis = this;
        const tooltip = d3.select('#tooltip');

        // draw arcs
        let arcGroups = vis.arcGroup.selectAll('.series')
            .data(vis.series)
            .join('g')
            .attr('class', 'series')
            .attr('fill', d => vis.colourScale(d.key));

        const barThickness = 42;
        arcGroups.selectAll('rect')
            .data(d => d)
            .join('rect')
            .attr('class', 'mark')
            .attr('x', d => vis.yScale(d[0]))
            .attr('y', -barThickness / 2)
            .attr('width', d => vis.yScale(d[1]) - vis.yScale(d[0]))
            .attr('height', barThickness)
            .attr('transform', d => {
                const angleRad = vis.xScale(d.data[vis.groupKey]) + (vis.xScale.bandwidth() / 2);
                const angleDeg = (angleRad * 180 / Math.PI) - 90;
                return `rotate(${angleDeg})`;
            })
            .on('mouseover', function (event, d) {
                d3.select(this).attr('stroke', '#333').attr('stroke-width', 2);

                const parentKey = d3.select(this.parentNode).datum().key;
                const value = d[1] - d[0];
                const timeStr = d.data[vis.groupKey];

                tooltip.style('display', 'block');
                tooltip.html(`<strong>Time:</strong> ${timeStr}<br>
                              <strong>Phase:</strong> ${parentKey}<br>
                              <strong>Fatalities:</strong> ${value}`)
                    .style('left', (event.pageX + vis.config.tooltipPadding) + 'px')
                    .style('top', (event.pageY - vis.config.tooltipPadding) + 'px');
            })
            .on('mousemove', function (event) {
                tooltip.style('left', (event.pageX + vis.config.tooltipPadding) + 'px')
                    .style('top', (event.pageY - vis.config.tooltipPadding) + 'px');
            })
            .on('mouseout', function () {
                d3.select(this).attr('stroke', 'none');
                tooltip.style('display', 'none');
            });

        // arcGroups.selectAll('path')
        //     .data(d => d)
        //     .join('path')
        //     .attr('d', vis.arc)
        //     .on('mouseover', function (event, d) {
        //         d3.select(this).attr('stroke', '#333').attr('stroke-width', 2);
        //
        //         const parentKey = d3.select(this.parentNode).datum().key;
        //         const value = d[1] - d[0];
        //         const timeStr = d.data[vis.groupKey];
        //
        //         tooltip.style('display', 'block')
        //             .style('left', (event.pageX + vis.config.tooltipPadding) + 'px')
        //             .style('top', (event.pageY + vis.config.tooltipPadding) + 'px');
        //         tooltip.html(`<strong>Time:</strong> ${timeStr}<br>
        //               <strong>Phase:</strong> ${parentKey}<br>
        //               <strong>Fatalities:</strong> ${value}`);
        //     })
        //     .on('mousemove', function (event) {
        //         tooltip.style('left', (event.pageX + vis.config.tooltipPadding) + 'px')
        //             .style('top', (event.pageY + vis.config.tooltipPadding) + 'px');
        //     })
        //     .on('mouseout', function () {
        //         d3.select(this).attr('stroke', 'none');
        //         tooltip.style('display', 'none');
        //     });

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
            .attr('stroke', '#ccc')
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

        // draw legend
        vis.legendSvg.selectAll('*').remove();

        vis.legendSvg.append('text')
            .attr('x', 0)
            .attr('y', 15)
            .attr('font-weight', 'bold')
            .attr('font-family', 'sans-serif')
            .text('Flight Phase');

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