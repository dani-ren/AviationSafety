// Reference: https://github.com/UBC-InfoVis/447-materials/blob/26Jan/programming-assignments/skeletons/p2/assignment.md
// Reference: https://observablehq.com/@d3/zoomable-circle-packing
// Reference: https://codesandbox.io/p/sandbox/github/UBC-InfoVis/2021-436V-examples/tree/master/d3-interactive-scatter-plot
// Reference: https://github.com/UBC-InfoVis/447-materials/blob/26Jan/programming-assignments/skeletons/p1/assignment.md

class CirclePackingPlot {

  constructor(_config, data) {
    this.config = {
      parentElement: _config.parentElement,
      containerWidth: 300,
      containerHeight: 300,
      margin: {
        top: 15,
        right: 15,
        bottom: 20,
        left: 25
      },
      tooltipPadding: 15,
    }
    this.plotData = data;
    this.fullData = data;
    this.selectedCrashCause = [];
    this.initVis();
  }

  initVis() {
    let vis = this;

    vis.config.width = vis.config.containerWidth - vis.config.margin.left - vis.config.margin.right;
    vis.config.height = vis.config.containerHeight - vis.config.margin.top - vis.config.margin.bottom;

    vis.svg = d3.select(vis.config.parentElement).append('svg')
        .attr('class', 'circle-packing-svg')
        .attr('width', vis.config.containerWidth)
        .attr('height', vis.config.containerHeight)
        .attr('viewBox', `-${vis.config.containerWidth / 2} -${vis.config.containerHeight / 2} ${vis.config.containerWidth} ${vis.config.containerHeight}`);

    vis.depthColorScale = d3.scaleLinear()
        .domain([0, 3])
        .range(['hsl(152,80%,80%)', 'hsl(197,47%,49%)'])
        .interpolate(d3.interpolateHcl);

    vis.crashCauseScale = d3.scaleOrdinal()
        .domain(['Weather', 'Technical failure', 'Human factor', 'Terrorism act, Hijacking, Sabotage', 'Other causes', 'Unknown'])
        .range(['hsl(190, 93.30%, 76.70%)', 'hsl(61, 81.60%, 70.20%)', 'hsl(273, 89.20%, 78.20%)', 'hsl(4, 90.00%, 78.20%)', 'hsl(118, 85.10%, 71.00%)', 'hsl(0, 0.00%, 69.40%)']);

    vis.circles = vis.svg.append('g');
    vis.labels = vis.svg.append('g');

    vis.updateVis();
  }

  updateVis() {
    let vis = this;
    
    // Filter out no fatality crashes
    vis.plotData = vis.fullData.filter(d => d['Total fatalities'] > 0);
    
    vis.structuredPlotData = vis.structureData(vis.plotData);
    vis.hierarchicalData = vis.pack(vis.structuredPlotData, vis.config.containerWidth, vis.config.containerHeight);

    // reset focus to the root node so it fills the screen
    vis.focus = vis.hierarchicalData;

    vis.renderVis();
  }


  renderVis() {
    let vis = this;

    if (!vis.focus) {
      vis.focus = vis.hierarchicalData;
    }

    vis.node = vis.circles.selectAll('.circle')
        .data(vis.hierarchicalData.descendants().slice(1), d => d.data.id)
        .join('circle')
        .attr('class', 'circle')
        .attr('fill', d => vis.getColour(d))
        .on('mouseover', function (event, d) {
          d3.select(this).attr('stroke', '#000');
          if (d.depth === 4) {
            d3.select(this).attr('cursor', 'default');
            showCircleTooltip(event, d, vis.config.tooltipPadding);
          }
        })
        .on('mousemove', function (event, d) {
          if (d.depth === 4) {
            showCircleTooltip(event, d, vis.config.tooltipPadding);
          }
        })
        .on('mouseout', function () {
          d3.select(this).attr('stroke', null);
          hideTooltip();
        })
        .on('click', (event, d) => {
          event.stopPropagation();

          if (!d.children) {
            return;
          }

          if (vis.focus !== d) {
            vis.zoom(event, d);
            vis.renderVis();
          }

          if (d.depth === 1) {
            updateSpatialSelection(d.data.label, null, null);
          }
          else if (d.depth === 2) {
            updateSpatialSelection(d.parent.data.label, d.data.label, null);
          }
          else if (d.depth === 3) {
            updateSpatialSelection(
                d.parent.parent.data.label,
                d.parent.data.label,
                d.data.label
            );
          }
        });

    vis.nodeLabel = vis.labels.selectAll('.circle-text')
        .data(vis.hierarchicalData.descendants().filter(d => d.depth === vis.focus.depth + 1 && d.parent === vis.focus && d.depth !== 4), d => d.data.id)
        .join('text')
        .attr('class', 'circle-text')
        .text(d => d.data.label);

    vis.svg.on("click", (event) => {
      event.stopPropagation();
      resetAllViews();
    });

    // ensures transition is not cut off; explicitly uses the node's native diameter
    if (!vis.isZooming) {
      vis.zoomTo([vis.focus.x, vis.focus.y, vis.focus.r * 2]);
    }

    vis.renderLegend();
  }

  renderLegend() {
    let vis = this;

    const legendContainer = d3.select('#circle-packing-legend-container');
    if (legendContainer.select('.legend-title').empty()) {
      legendContainer.insert('div', ':first-child')
          .attr('class', 'legend-title')
          .style('font-weight', 'bold')
          .style('margin-bottom', '10px')
          .text('Crash Cause');
    }

    vis.legend = d3.select('#circle-packing-legend')
        .selectAll('.circle-packing-legend-item')
        .data(vis.crashCauseScale.domain(), d => d)
        .join('li')
        .attr('class', 'circle-packing-legend-item')
        .classed('active', d => vis.selectedCrashCause.includes(d))
        .attr('data-cause', d => d)
        .on('click', function () {
          let isSelected = d3.select(this).classed('active');
          d3.select(this).classed('active', !isSelected);

          vis.selectedCrashCause = [];
          d3.selectAll('.circle-packing-legend-item.active').each(function () {
            vis.selectedCrashCause.push(this.dataset.cause);
          });

          vis.renderLegend();
        });

    vis.legend.selectAll('.circle-packing-color-box')
        .data(d => [d])
        .join('span')
        .attr('class', 'circle-packing-color-box')
        .style('background-color', d => vis.crashCauseScale(d));

    vis.legend.selectAll('.circle-packing-category-text')
        .data(d => [d])
        .join('span')
        .attr('class', 'circle-packing-category-text')
        .text(d => d)
        .style('color', d => (vis.selectedCrashCause.includes(d) ? 'var(--text-primary)' : 'var(--text-secondary)'));
  }

  updateData(newCrashData) {
    let vis = this;
    vis.fullData = newCrashData;
    vis.updateVis();
  }

  structureData(data) {
    let groupedData = d3.groups(
        data,
        d => d['Region'],
        d => normalizeCountryName(d['Country']),
        d => d['Crash site']
    );

    let formattedData = {
      name: 'Crashes',
      children: groupedData.map(([region, countries]) => ({
        label: region,
        id: region,
        children: countries.map(([country, sites]) => ({
          label: country,
          id: `${region},${country}`,
          children: sites.map(([site, crashes]) => ({
            label: site,
            id: `${region},${country},${site}`,
            children: crashes.map((crash) => {
              crash['id'] = `${region},${country},${site},${crash['Crash cause']}`;
              crash['label'] = '';
              return crash;
            })
          }))
        }))
      }))
    };

    return formattedData;
  }

  pack(data, width, height) {
    let packData = d3.pack()
        .size([width, height])
        .padding(3);

    let dataHierarchy = d3.hierarchy(data)
        .sum(d => {
          return d['Total fatalities'] ? +d['Total fatalities'] : 0;
        })
        .sort((a, b) => d3.descending(a.value, b.value));

    return packData(dataHierarchy);
  }

  getColour(circleData) {
    let vis = this;
    if (circleData.depth <= 3) {
      return vis.depthColorScale(circleData.depth);
    }
    else {
      return vis.crashCauseScale(circleData.data['Crash cause'])
    }
  }

  zoomTo(newView) {
    let vis = this;
    let zoomFactor = vis.config.containerWidth / newView[2];

    vis.view = newView;

    vis.nodeLabel.attr("transform", d => `translate(${(d.x - newView[0]) * zoomFactor},${(d.y - newView[1]) * zoomFactor})`);
    vis.node.attr("transform", d => `translate(${(d.x - newView[0]) * zoomFactor},${(d.y - newView[1]) * zoomFactor})`);
    vis.node.attr("r", d => d.r * zoomFactor);
  }

  zoom(event, d) {
    let vis = this;
    vis.focus = d;
    vis.isZooming = true;

    vis.svg.transition()
        .duration(event.altKey ? 7500 : 750)
        .tween("zoom", () => {
          // forces the zoom to match the native diameter of the focused node
          let interpolator = d3.interpolateZoom(vis.view, [vis.focus.x, vis.focus.y, vis.focus.r * 2]);
          return progress => vis.zoomTo(interpolator(progress));
        })
        .on("end", () => {
          vis.isZooming = false;
        });
  }

  zoomToNode(node) {
    let vis = this;
    if (!node) return;
    vis.zoom({ altKey: false }, node);
    vis.renderVis();
  }

  zoomToContinent(continentName) {
    let vis = this;

    const node = vis.hierarchicalData.descendants().find(
        d => d.depth === 1 && d.data.label === continentName
    );

    vis.zoomToNode(node);
  }

  zoomToCountry(continentName, countryName) {
    let vis = this;

    const node = vis.hierarchicalData.descendants().find(d =>
        d.depth === 2 &&
        d.data.label === normalizeCountryName(countryName) &&
        d.parent.data.label === continentName
    );

    vis.zoomToNode(node);
  }

  resetView() {
    let vis = this;
    vis.focus = vis.hierarchicalData;
    vis.zoomToNode(vis.hierarchicalData);
  }
}