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

    // Define colour scale, interpolate the colours for middle ranges
    vis.depthColorScale = d3.scaleLinear()
      .domain([0, 3])
      .range(['hsl(152,80%,80%)', 'hsl(197,47%,49%)'])
      .interpolate(d3.interpolateHcl);

    // Define colours for crash causes
    vis.crashCauseScale = d3.scaleOrdinal()
      .domain(['Weather', 'Technical failure', 'Human factor', 'Terrorism act, Hijacking, Sabotage', 'Other causes', 'Unknown'])
      .range(['hsl(190, 93.30%, 76.70%)', 'hsl(61, 81.60%, 70.20%)', 'hsl(273, 89.20%, 78.20%)', 'hsl(4, 90.00%, 78.20%)', 'hsl(118, 85.10%, 71.00%)', 'hsl(0, 0.00%, 69.40%)']);
    
    // Create once
    vis.circles = vis.svg.append('g');
    vis.texts = vis.svg.append('g');
    
    vis.updateVis();
  }


  updateVis() {
    let vis = this;

    // Create hierarchical structure for data
    // Restructure data
    vis.structuredPlotData = vis.structureData(vis.plotData);

    // Compute layout
    vis.hierarchicalData = vis.pack(vis.structuredPlotData, vis.config.containerWidth, vis.config.containerHeight);

    // Reset focus
    vis.focus = vis.hierarchicalData;

    vis.renderVis();
    }


  renderVis() {
    let vis = this;

    // First render only
    if (!vis.focus) {
      // Set focus of zoom to top layer
      vis.focus = vis.hierarchicalData;
    }

    // Render all circles
    vis.node = vis.circles.selectAll('.circle')
      .data(vis.hierarchicalData.descendants().slice(1), d => d.data.id)
      .join('circle')
      .attr('class', 'circle')
      .attr('fill', d => vis.getColour(d))
      .on('mouseover', function() { 
        // Outline
        d3.select(this).attr('stroke', '#000');
      })
      .on('mouseout', function() { 
        // Stop outline
        d3.select(this).attr('stroke', null); 
      })
      // Click to zoom in and out
      .on('click', (event, d) => {
        // Crash cause circle should not be zoomed into
        if (!d.children) {
          event.stopPropagation();
          return;
        }
        // Zoom into different circle
        if (vis.focus !== d) {
          vis.zoom(event, d);
          event.stopPropagation();
          vis.renderVis();
          return;
        }
        // Zoom out to overall view (clicking on circle that is already the focus)        
      });

    // Render all text labels desired
    vis.label = vis.texts.selectAll('.circle-text')
      .data(vis.hierarchicalData.descendants().filter(d => d.depth === vis.focus.depth + 1 && d.parent === vis.focus && d.depth !== 4), d => d.data.id)
      .join('text')
      .attr('class', 'circle-text')
      .text(d => d.data.label);

    // Allow for user to click overall background of svg to zoom out to global view
    vis.svg.on("click", (event) => {
      vis.zoom(event, vis.hierarchicalData); 
      vis.renderVis();
    });

    // Ensures transition is not cut off
    if (!vis.isZooming) {
      vis.zoomTo([vis.focus.x, vis.focus.y, vis.focus.r * 2]);
    }
  }

  // Structure data from CSV data into data readable for d3.pack and d3.hierarchy
  structureData(data) {
    // Group data by region, then country, then crash site
    let groupedData = d3.groups(
      data, 
      d => d['Region'], 
      d => d['Country'], 
      d => d['Crash site'] // TODO: Refactor this
    );
    
    // Format grouped data into correct data format for d3.pack and d3.hierarchy
    // All layers must have label and id, except for the individual crashes
    // TODO: Refactor this to look nicer? Unsure how to approach that though...
    let formattedData = {
      name: 'Crashes', // for global view
      children: groupedData.map(([region, countries]) => ({
        label: region, // for visual text
        id: region, // for tracking circle when rendering
        children: countries.map(([country, sites]) => ({
          label: country,
          id: `${region},${country}`,
          children: sites.map(([site, crashes]) => ({
            label: site,
            id: `${region},${country},${site}`,
            children: crashes.map((crash) => {
              crash['id'] = `${region},${country},${site},${crash['Crash cause']}`;
              crash['label'] = ''; // TODO: Consider displaying the total fatalities?
              return crash;
            })
          }))
        }))
      }))
    };

    return formattedData;
  }

  // Creates packing layout for the specific data based on given width and height
  pack(data, width, height) {
    // Packing function with custom padding set and size to be specified width and height
    let packData = d3.pack()
      .size([width, height])
      .padding(3);

    let dataHierarchy = d3.hierarchy(data)
      .sum(d => {
        // Takes the returned value and sums it with descendant's value
        // If it's a crash cause row, use total fatalities
        // Else, return 0 so that the value is the sum of the total fatalities of its descendants
        return d['Total fatalities'] ? +d['Total fatalities'] : 0;
      })
      .sort((a, b) => d3.descending(a.value, b.value));

    return packData(dataHierarchy);
  }

  // Grab the correct colours for each circle (crash cause vs others)
  getColour(circleData) {
    let vis = this;
    if (circleData.depth <= 3) {
      return vis.depthColorScale(circleData.depth);
    }
    else {
      return vis.crashCauseScale(circleData.data['Crash cause'])
    }
  }

  // Zooms to the appropriate location newView
  zoomTo(newView) {
    let vis = this;
    let zoomFactor = vis.config.containerWidth / newView[2];

    vis.view = newView;

    // Make sure that circles are translated and scaled appropriately
    vis.label.attr("transform", d => `translate(${(d.x - newView[0]) * zoomFactor},${(d.y - newView[1]) * zoomFactor})`);
    vis.node.attr("transform", d => `translate(${(d.x - newView[0]) * zoomFactor},${(d.y - newView[1]) * zoomFactor})`);
    vis.node.attr("r", d => d.r * zoomFactor);
  }

  // Zooms to location of clicked circle in the plot
  zoom(event, d) {
    let vis = this;
    // Change the focus and set zooming mode to true
    vis.focus = d;
    vis.isZooming = true;

    // Create transition
    let transition = vis.svg.transition()
        .duration(event.altKey ? 7500 : 750) // Slow for fun!
        .tween("zoom", d => {
          // Create intermediate zoom location and scaling based on progress
          let i = d3.interpolateZoom(vis.view, [vis.focus.x, vis.focus.y, vis.focus.r * 2]);
          return progress => {console.log(i, progress); vis.zoomTo(i(progress))};
        });
  }
}