# ADR 0002: Static export for Cloudflare Pages

## Status

Accepted

## Context

The site will be deployed to Cloudflare Pages. The product needs shareable filter URLs, a globe, stats, and methodology pages. Published data is already available from a public Supabase RPC.

## Decision

Use `output: 'export'`. Generate HTML, JS, and CSS at build time. Load incidents in the browser. Keep a snapshot at `public/data/incidents.geojson` so the globe still works if the key is missing or Supabase is slow.

A static export meets the MVP requirements. No Pages Functions or Node server are needed.

## Consequences

There is no request-time rendering. Filter state lives in the query string and is applied on the client. Environment variables must be `NEXT_PUBLIC_*` so they are available in the browser bundle.
