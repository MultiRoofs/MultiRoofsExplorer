# Changelog

## Unreleased

### Added

- Filter the map by numeric CityJSON attributes or rooftop function capacities.
  Enabled filters combine with AND. Excluded objects and surfaces stay visible
  in a subdued color.

- Open standard CityJSON and CityJSONSeq files from the file picker or by
  dropping them onto the explorer. Files without the MultiRoofs extension
  support map navigation and coloring by object or surface attributes. Roof
  assessment and rooftop function coloring require version `0.4.0` of the
  extension.

### Fixed

- Filter the native file picker by `.json` and `.jsonl` so macOS can select
  files ending in `.city.json` and `.city.jsonl`.
