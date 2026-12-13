// Shapes for the landing title sequence (PRD 21.13), all in the full stop's viewBox:
// 0..100 square, baseline at y = 100. The glass, handset and bar each fit the same 300 x 300 box,
// bottom on the baseline and left edge at the dot's left edge (the SVG has overflow: visible).
// Filled with fill-rule nonzero: outer subpaths wind one way, holes the other.

export const TITLE_SHAPES = {
  dot: "M8,58 a42,42 0 1,0 84,0 a42,42 0 1,0 -84,0 Z",
  glass: "M69.5,-86.2 a113.8,113.8 0 1,0 227.6,0 a113.8,113.8 0 1,0 -227.6,0 Z M102.3,-86.2 a81,81 0 1,1 162,0 a81,81 0 1,1 -162,0 Z M32.8,100 L128.7,1.1 L96,-31.6 L0,67.2 Z",
  handset: "M39.3,39.8 L46.2,26.4 L54.4,13.8 L63.9,2.1 L74.6,-8.6 L86.2,-18.1 L98.9,-26.3 L112.3,-33.2 L126.4,-38.6 L141,-42.5 L155.9,-44.9 L171,-45.6 L186.1,-44.9 L200.9,-42.5 L215.5,-38.6 L229.6,-33.2 L243,-26.3 L257.4,-51.3 L241.3,-59.5 L224.5,-66 L206.9,-70.7 L189,-73.5 L171,-74.5 L152.9,-73.5 L135,-70.7 L117.5,-66 L100.7,-59.5 L84.5,-51.3 L69.3,-41.5 L55.2,-30 L42.5,-17.3 L31,-3.2 L21.2,12 L13,28.2 Z M8.3,94.2 L17.6,100 L92.5,66.7 L94.3,55.9 L47.1,2.1 L0,23.2 Z M208,18.9 L215.8,26.6 L296,9.6 L300,-0.6 L265,-62.9 L214.6,-52.2 Z",
  bar: "M0,100 L300,100 L300,-26 L0,-26 Z",
} as const;
