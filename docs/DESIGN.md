# Design

ChurchFireTracker uses the official mark: a dark globe, a white church, a flame, and a red location pin. The interface is a dark, source-backed record. The flame belongs to the brand. The incident text stays factual and does not speculate about motive.

## Palette

Colours were sampled from `logo-master.png`.

- Near-black background `#07080A`
- Graphite surfaces `#0E1014`, `#15181E`, `#1C2027`
- Signal red `#E3262B` for pins, primary actions, and large accents
- Ember `#F26A1B` and amber `#FFB21A` for fire, heat, and severity
- White `#F5F6F8` and grey `#B7BDC7` text

Dark is the flagship theme. A light theme remains available. Signal red on near-black is 4.37:1, so it is used for large text and controls, not for small body copy. Body links on dark surfaces are white. Light-theme links use `#C41E24`, which meets AA on white.

## Type

- Space Grotesk for headlines, self-hosted by the framework with `font-display: swap` and a Latin subset
- Inter for interface text, with tabular numerals for counts and tables

## Markers

Markers are coloured by incident type and keep a distinct shape: fire, explosion, vandalism, and break-in. Severity changes marker size. Recent incidents use a slow ripple, and that motion is off when the visitor prefers reduced motion. Cause remains a labelled field, not the only visual cue.

## Performance

The home page is a full-bleed dark globe. The poster and the live globe use the same near-black oceans, grey continents, and red atmosphere rim. The headline and statistics sit over the globe. The home page paints a poster, headline, statistics, controls, and the incident list first. Cesium stays out of that first load and starts when the visitor chooses Load 3D globe. Save-Data, low memory, and reduced motion keep the poster until that choice. Cesium files are served from `/cesium/` with an immutable cache header.

## Accessibility

Focus is visible, colour is not the only cue, charts have tables, and the globe has a list alternative. Keyboard shortcuts: `/` focuses search, Escape closes the detail panel or filters.
