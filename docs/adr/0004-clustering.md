# ADR 0004: Marker clustering

## Status

Accepted

## Context

Incidents can sit close together on a world view. The MVP dataset has 15 points, and later releases will add more.

## Decision

Use Cesium `EntityCluster` on a `CustomDataSource`. It clusters in screen space, works with the existing viewer, and needs no extra library. At the current and near-term dataset sizes, the cost of clustering is negligible.

Supercluster would help if the dataset grew into the thousands of points and clustering moved off the main thread. That is not required for the MVP.

## Consequences

Cluster markers show a count. Clicking a cluster zooms to its members. Individual markers stay colour- and shape-coded by cause.
