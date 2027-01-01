# ADR 0003: Cesium without ion

## Status

Accepted

## Context

The project must not depend on Cesium ion or paid map services.

## Decision

Self-host Cesium Workers, Assets, Widgets, and ThirdParty from `public/cesium/<version>`. Set `CESIUM_BASE_URL` to `/cesium/<version>/`. Use the Natural Earth II imagery bundled with Cesium through `TileMapServiceImageryProvider`. Leave the ion access token empty. Load Cesium only in the browser.

## Consequences

Imagery is low resolution, which is acceptable for a global incident map. Each deployed file stays under Cloudflare Pages' 25 MiB limit. The copy step runs before `dev` and `build`.
