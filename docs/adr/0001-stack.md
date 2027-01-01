# ADR 0001: Application stack

## Status

Accepted

## Context

The MVP needs an interactive 3D globe, static hosting, and a small public dataset.

## Decision

Use Next.js App Router with TypeScript in strict mode, and CesiumJS for the globe. Fetch published data in the browser from Supabase, with a static GeoJSON snapshot as fallback.

## Consequences

The UI can be exported as static files. Cesium stays on the client. Server-only Next.js features are out of scope for the MVP.
