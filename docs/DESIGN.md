# Design

ChurchFireTracker is designed as a calm public record, closer to a data-journalism desk than a dashboard. The interface uses restraint, visible sourcing, and a globe-first layout.

## Source of the decisions

Design choices were informed by the UI/UX Pro Max skill, cloned outside this repository and not vendored here. The skill was searched for editorial style, journalism typography, neutral archive colour, keyboard and modal focus, reduced motion, accessible charts, and Next.js metadata.

The skill's first design-system match leaned toward a technical dashboard: Fira Code and Fira Sans, navy and amber. That pairing was rejected because the brief asks for a characterful serif and a clean sans. The skill's news-media palette used breaking red. That palette was rejected because the brief forbids alarm colour.

## What was kept from the skill

- Editorial Grid / Magazine as the closest style match for a public record: high contrast, print-like hierarchy, and generous space.
- Newsreader as the headline face, from the skill's News Editorial pairing. Newsreader is drawn for long-form reading and gives the record a documentary voice.
- Source Sans 3 for interface text and data, with tabular numerals. The skill paired Newsreader with Roboto; Source Sans 3 was chosen instead because it stays quiet beside the serif and supports tabular figures for counts.
- Knowledge-base neutrals rather than news red: warm paper, ink text, and one deep blue accent.
- UX rules that shaped the build: visible focus, labelled controls, no colour-only meaning, reduced-motion camera jumps, chart tables as the accessible alternative, and reserved space to limit layout shift.

## Visual system

- Tokens live in CSS variables: colour, spacing, radius, and elevation.
- Light mode uses paper `#f6f4ef` and ink `#1c1917`. Dark mode uses `#12110f` and `#f4f0e8`.
- The accent is `#1f4e79` in light mode and `#8fb4d6` in dark mode.
- Cause colours follow a colourblind-safe set and keep a distinct shape: confirmed blue diamond, suspected amber triangle, accidental green circle, undetermined purple square. Shapes remain the non-colour cue.
- Motion is limited to the globe fade-in and short camera moves. Reduced motion jumps the camera and skips the fade.

## Layout

The globe fills the view. Search stays visible. Filters open in a collapsible panel, with active filters shown as chips that clear in one action. The list view is a sortable table, not a secondary afterthought. Incident pages are static, source-complete, and shareable.

## Deferred

Timeline playback, a command palette, and cause-mix cluster rings are recorded in `docs/ROADMAP.md`.
