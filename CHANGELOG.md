# Changelog

All notable changes to NEON//DEPOT. Format based on [Keep a Changelog](https://keepachangelog.com/), versions follow [SemVer](https://semver.org/).

## [Unreleased]

### Added
- Animated demo GIF and social preview image in `docs/`
- Issue templates for bug reports and feature requests (EN/DE)
- This changelog

### Fixed
- Chart time-axis labels no longer overlap on narrow (phone) screens
- Search results show security types in the interface language (e.g. "Equity" instead of "Aktie")

## [1.0.0] - 2026-11-30

First public release.

### Added
- Portfolio dashboard: live quotes (Yahoo Finance), total portfolio value, daily change, P/L
- Total portfolio chart 1D–5Y and a chart per holding with a cost-basis line
- Automatic conversion of foreign-currency holdings to EUR
- Allocation by holding and by trading currency
- News per holding in English and German (Google News RSS, Yahoo)
- Search by name, ticker or ISIN
- English / German interface with language-aware number and date formats
- Mobile layout and "Add to Home Screen" support (iPhone)
- Optional HTTP Basic Auth login (`DEPOT_PASSWORD`)
- Daily record of the real portfolio value (`data/history.json`)
- Proxmox VE one-liner installer: unprivileged Debian LXC with Docker, interactive or unattended (`AUTO=1`), password prompt with `*` and confirmation, EN/DE messages, update mode (`-- update <CTID>`)

[Unreleased]: https://github.com/yps008/neon-depot/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/yps008/neon-depot/releases/tag/v1.0.0
