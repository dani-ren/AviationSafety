// Reference: https://github.com/UBC-InfoVis/447-materials/blob/26Jan/programming-assignments/skeletons/p2/assignment.md

class CirclePackingPlot {

  /**
   * Class constructor for circle packing plot
   * @param {Object}
   */
  constructor(_config, data) {
    this.config = {
      parentElement: _config.parentElement,
      containerWidth: 1000,
      containerHeight: 380,
      margin: {
        top: 15,
        right: 15,
        bottom: 20,
        left: 25
      },
      tooltipPadding: 15,
    }

    this.fullData = data;
    this.initVis();
  }

  initVis() {
    let vis = this;

    // Calculate inner chart size. Margin specifies the space around the actual chart.
    vis.config.width = vis.config.containerWidth - vis.config.margin.left - vis.config.margin.right;
    vis.config.height = vis.config.containerHeight - vis.config.margin.top - vis.config.margin.bottom;

    // Define size of SVG drawing area
    vis.svg = d3.select(vis.config.parentElement)
      .attr('width', vis.config.containerWidth)
      .attr('height', vis.config.containerHeight);

    vis.updateVis();
  }


  updateVis() {
    let vis = this;
    vis.renderVis();
  }


  renderVis() {
    let vis = this;
  }
}