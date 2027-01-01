# ADR 0005: Data and code licensing

## Status

Accepted

## Context

The repository is both the application and the public data snapshot. Reusers need clear terms.

## Decision

- Application source code: MIT, see root `LICENSE`
- Open-data snapshot in `data/`: CC BY 4.0, see `data/LICENSE`

The snapshot includes the verified seed CSVs and notes. Attribution should name ChurchFireTracker and link to the license.

## Consequences

Code and data can be reused under different, standard licenses. Downstream users of the dataset must give attribution.
