// Reference: https://github.com/UBC-InfoVis/447-materials/blob/26Jan/programming-assignments/skeletons/p2/assignment.md
// Reference: https://observablehq.com/@d3/zoomable-circle-packing

class CirclePackingPlot {

  /**
   * Class constructor for circle packing plot
   * @param {Object}
   */
  constructor(_config, data) {
    this.config = {
      parentElement: _config.parentElement,
      containerWidth: 1000,
      containerHeight: 1000,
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
    this.initVis();
  }

  initVis() {
    let vis = this;

    // Calculate inner chart size. Margin specifies the space around the actual chart
    vis.config.width = vis.config.containerWidth - vis.config.margin.left - vis.config.margin.right;
    vis.config.height = vis.config.containerHeight - vis.config.margin.top - vis.config.margin.bottom;

    // Define size of SVG drawing area
    vis.svg = d3.select(vis.config.parentElement).append('svg')
      .attr('class', 'circle-packing-svg')
      .attr('width', vis.config.containerWidth)
      .attr('height', vis.config.containerHeight)
      .attr('viewBox', `-${vis.config.containerWidth / 2} -${vis.config.containerHeight / 2} ${vis.config.containerWidth} ${vis.config.containerHeight}`); // Center origin point to middle of plot

    // Define colour scale
    vis.colorScale = d3.scaleLinear()
      .domain([0, 5])
      .range(['hsl(152,80%,80%)', 'hsl(228,30%,40%)'])
      .interpolate(d3.interpolateHcl);

    vis.updateVis();
  }


  updateVis() {
    let vis = this;

    // Create hierarchical structure for data
    // Restructure data
    vis.structuredPlotData = vis.structureData(vis.plotData);

    // Compute layout
    vis.hierarchicalData = vis.pack(vis.structuredPlotData, vis.config.containerWidth, vis.config.containerHeight);

    vis.renderVis();
    }


  renderVis() {
    let vis = this;

    console.log(vis.hierarchicalData, vis.hierarchicalData.descendants(), vis.hierarchicalData.descendants().slice(1))

    vis.node = vis.svg.append('g')
      .selectAll('.circle')
      .data(vis.hierarchicalData.descendants().slice(1))
      .join('circle')
      .attr('class', 'circle')
      .attr('fill', d => d.children ? vis.colorScale(d.depth) : 'white')
      .attr('pointer-events', d => !d.children ? 'none' : null) // TODO: Replace this with tooltip
      .on('mouseover', function() { 
        d3.select(this).attr('stroke', '#000'); 
      })
      .on('mouseout', function() { 
        d3.select(this).attr('stroke', null); 
      })
      .on('click', (event, d) => vis.focus !== d && (vis.zoom(event, d), event.stopPropagation()));

    // Append the text labels.
    vis.label = vis.svg.append('g')
      .style('font', '10px sans-serif')
      .attr('pointer-events', 'none')
      .attr('text-anchor', 'middle')
      .selectAll('.text')
      .attr('class', 'text')
      .data(vis.hierarchicalData.descendants())
      .join('text')
      .style('fill-opacity', d => d.parent === vis.hierarchicalData ? 1 : 0)
      .style('display', d => d.parent === vis.hierarchicalData ? 'inline' : 'none')
      .text(d => d.data.label);

    vis.svg.on("click", (event) => vis.zoom(event, vis.hierarchicalData));
    
    vis.focus = vis.hierarchicalData;
    let view;

    vis.zoomTo = function (v) {
      const k = vis.config.containerWidth / v[2];

      view = v;

      vis.label.attr("transform", d => `translate(${(d.x - v[0]) * k},${(d.y - v[1]) * k})`);
      vis.node.attr("transform", d => `translate(${(d.x - v[0]) * k},${(d.y - v[1]) * k})`);
      vis.node.attr("r", d => d.r * k);
    }

    vis.zoom = function (event, d) {
      const focus0 = vis.focus;

      vis.focus = d;

      const transition = vis.svg.transition()
          .duration(event.altKey ? 7500 : 750)
          .tween("zoom", d => {
            const i = d3.interpolateZoom(view, [vis.focus.x, vis.focus.y, vis.focus.r * 2]);
            return t => vis.zoomTo(i(t));
          });

      vis.label
        .filter(function(d) { return d.parent === vis.focus || this.style.display === "inline"; })
        .transition(transition)
          .style("fill-opacity", d => d.parent === vis.focus ? 1 : 0)
          .on("start", function(d) { if (d.parent === vis.focus) this.style.display = "inline"; })
          .on("end", function(d) { if (d.parent !== vis.focus) this.style.display = "none"; });
    }

    vis.zoomTo([vis.focus.x, vis.focus.y, vis.focus.r * 2]);
  }

  // TODO: Write comment for this
  structureData(data) {
    let groupedData = d3.groups(
      data, 
      d => d['Region'], 
      d => d['Country'], 
      d => d['Crash site'] // TODO: Refactor this
    );

    console.log(groupedData)
    
    let formattedData = {
      name: 'Crashes',
      children: groupedData.map(([region, countries]) => ({
        label: region,
        id: region,
        children: countries.map(([country, sites]) => ({
          label: country,
          id: `${region},${country}`,
          children: sites.map(([site, rows]) => ({
            label: site,
            id: `${region},${country},${site}`,
            children: rows.map((row) => {
              row['id'] = `${region},${country},${site},${row['Crash cause']}`;
              row['label'] = '';
              return row;
            })
          }))
        }))
      }))
    };

    console.log(formattedData)

    return formattedData;
  }

  // TODO: Write a comment for this
  pack(data, width, height) {
    let packData = d3.pack()
      .size([width, height])
      .padding(3);

    let dataHierarchy = d3.hierarchy(data)
      .sum(d => {
        // If it's a crash cause node, use total fatalities
        // Else do not use sum, just 
        return d['Total fatalities'] ? +d['Total fatalities'] : 0;
      })
      .sort((a, b) => b.value - a.value);

    return packData(dataHierarchy);
  }
}