# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.2.1] - 2026-12-24

### Fixed

- An error of Gladys right after the connection (restart, too many requests)
  no longer stops the integration.

## [1.2.0] - 2026-12-05

### Changed

- Declared for the United States and Canada only (`countries: ["US", "CA"]`):
  the Gladys catalog of an instance located elsewhere no longer lists it in its
  browse views (the search still finds it). Requires Gladys 5.3.0 or later.

## [1.1.0] - 2026-12-03

### Added

- Bradford White Connect water heaters, read from the Bradford White cloud (Ayla Networks) with the account e-mail and password: mode, target temperature, tank temperature and heating state, with commands for the mode and the target temperature.
- Scene triggers _Heating mode changed_ and _Water heater fault_, scene actions _Set the heating mode_, _Set the target temperature_ and _Refresh the water heaters_, and the _Water heaters_ dashboard widget.
- Real descriptions and texts in English, French, German and Spanish, and user documentation in the four languages.
- Cover image drawn for the integration.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1, already in use).

### Removed

- The demo devices, the Open-Meteo example and their manifest entries, tests and documentation from the template.

[Unreleased]: https://github.com/gboulvin/gladys-bradford-white-connect/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/gboulvin/gladys-bradford-white-connect/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/gboulvin/gladys-bradford-white-connect/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/gboulvin/gladys-bradford-white-connect/releases/tag/v1.1.0
