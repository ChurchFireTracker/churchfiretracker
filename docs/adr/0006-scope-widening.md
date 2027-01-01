# ADR 0006: Scope widening beyond fire

## Status

Accepted

## Context

The first public dataset recorded church fires only. The owner widened the scope so the tracker also covers churches damaged or destroyed by other criminal acts, while still including accidental fires.

## Decision

Keep the product name ChurchFireTracker. Record `incident_type` as `fire`, `explosion`, `vandalism`, or `break_in_theft`. Rename cause values to `confirmed_criminal` and `suspected_criminal`, and keep `accidental` and `undetermined`. Display fire causes as arson, and other types as criminal acts. Markers continue to encode cause by colour and shape. Incident type appears in filters, lists, the detail panel, and stats.

## Consequences

The initial 15 seed rows remain fires. The methodology, open-data snapshot, and public labels follow the wider inclusion rules. The applied schema change is `supabase/migrations/20270101095407_widen_scope_incident_types.sql`.
