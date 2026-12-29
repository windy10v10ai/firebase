# windy10v10ai-firebase

English | [简体中文](docs/README_ZH.md)

[![Build Status](https://github.com/windy10v10ai/firebase/actions/workflows/ci.yml/badge.svg)](https://github.com/windy10v10ai/firebase/actions/workflows/ci.yml)
[![Deploy Firebase](https://github.com/windy10v10ai/firebase/actions/workflows/deploy_firebase.yml/badge.svg?branch=main)](https://github.com/windy10v10ai/firebase/actions/workflows/deploy_firebase.yml)
[![License: GPL v3](https://img.shields.io/badge/license-GPLv3-blue.svg)](LICENSE)
[![GitHub contributors](https://img.shields.io/github/contributors/windy10v10ai/firebase.svg)](https://github.com/windy10v10ai/firebase/graphs/contributors)
[![GitHub stars](https://img.shields.io/github/stars/windy10v10ai/firebase.svg)](https://github.com/windy10v10ai/firebase/stargazers)

Backend API (`api/`), official website (`web/`), dedicated-server launcher (`launcher/`), and BigQuery table definitions (`bigquery/`) for [Windy10v10AI](https://github.com/windy10v10ai/game), a 10v10 co-op vs. AI Dota 2 custom game. Visit the official website at [windy10v10ai.com](https://windy10v10ai.com).

## Architecture

![Windy10v10AI Architecture](https://raw.githubusercontent.com/windy10v10ai/game/develop/docs/images/architecture-en.svg)

For detailed module architecture, see [API Architecture](docs/api/README.md) and [Web Architecture](docs/web/README.md).

## Repository Layout

| Directory | What it contains | Tech stack | Details |
|---|---|---|---|
| `api/` | Backend API deployed as Firebase Cloud Functions (player data, points, membership, daily tasks, leaderboards, launcher rooms) | NestJS, TypeScript, Firebase Cloud Functions, Firestore, Firebase Hosting | [docs/api/README.md](docs/api/README.md), [api/CLAUDE.md](api/CLAUDE.md) |
| `web/` | Official website ([windy10v10ai.com](https://windy10v10ai.com)) for profiles, properties, awakening, wiki, membership, and launcher downloads | Next.js, React, Tailwind CSS, Firebase App Hosting | [docs/web/README.md](docs/web/README.md), [web/CLAUDE.md](web/CLAUDE.md) |
| `launcher/` | Local dedicated-server launcher and multiplayer rooms for Windows and Mac | C# WinForms (Windows), AppKit with shared C# core (Mac) | [launcher/README.md](launcher/README.md), [launcher/macos/README.md](launcher/macos/README.md) |
| `bigquery/` | BigQuery dataset, table, view, and query definitions for match analytics | SQL, `bq` CLI scripts | [bigquery/create-tables.sh](bigquery/create-tables.sh) |
| `docs/` | Architecture docs, design specs, and maintainer runbooks | Markdown | [docs/api/README.md](docs/api/README.md), [docs/web/README.md](docs/web/README.md), [docs/maintenance.md](docs/maintenance.md) |

## Which Repository to Edit

| What you want to change | Repository | Tech stack |
|---|---|---|
| Abilities, items, bot AI, in-game UI, in-game localization | [game](https://github.com/windy10v10ai/game) | TypeScript, React, KV |
| Website pages, website translations | `web/` in this repository | Next.js |
| Points, membership, daily tasks, leaderboard endpoints | `api/` in this repository | NestJS, Firestore |
| Launcher, multiplayer rooms | `launcher/` in this repository | C# (Mac also has a native UI) |
| Anime edition | [anime](https://github.com/windy10v10ai/anime) | Same as `game`, separate Workshop map |

### Changes spanning both repositories

- **Match settlement fields**: defined separately in both repositories and aligned manually; deploy the backend first.
- **New backend endpoints called from in-game**: add a proxy route in addition to the endpoint itself.
- **New or updated abilities, items, or awakenings**: run `npm run game:sync` in `web/` to update the website wiki, with both repositories checked out in the same parent folder. It also needs the extracted vanilla Dota 2 files in the game repository, so the maintainer usually runs it after the game change is merged.
- **Game logs and room status read by the launcher**: both repositories agree on the format.

## Quick Start

### Fork and clone

Fork this repository on GitHub, then clone your fork:

```bash
git clone https://github.com/<your-username>/firebase.git
cd firebase
```

### Prerequisites

- **Node.js**: version pinned in [`.nvmrc`](.nvmrc) (`24.21.0`). Installing via [nvm](https://github.com/nvm-sh/nvm?tab=readme-ov-file#installing-and-updating) is recommended.
- **Java**: Java 25 (matching [`.github/workflows/ci.yml`](.github/workflows/ci.yml)) — only required to run the Firebase emulators or API e2e tests.
- **Firebase CLI**: `npm install -g firebase-tools` — only required for the Firebase emulators or API e2e tests.

```bash
# Linux / macOS (nvm-sh reads .nvmrc)
nvm install
nvm use
nvm alias default $(cat .nvmrc)
```

```powershell
# Windows (nvm-windows needs an explicit version)
nvm install $(Get-Content .nvmrc)
nvm use $(Get-Content .nvmrc)
```

### Website only

If you are only editing website pages or copy, you do not need Java, the Firebase emulators, or the backend API to preview static pages (such as `/launch` or `/wiki/abilities`):

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:3000/` (for example `http://localhost:3000/launch`). Pages that require login or player data also need the local API (port 3001) and Auth emulator (port 9099).

### API with local emulators

Start with the local Firebase emulators and an empty database. No Firebase project access or production backup is required.

Install dependencies from the repository root (`postinstall` installs dependencies for both `api/` and `web/`):

```bash
npm install
```

Then start the emulators and API in separate terminals:

```bash
# Terminal 1: start Firestore and Auth emulators with an empty database
firebase emulators:start --only firestore,auth --project windy10v10ai
```

```bash
# Terminal 2: start the NestJS API (connects to local emulators on 8080 and 9099)
cd api
npm run start
```

Open `http://localhost:3001/api-doc` to verify the API is running. To run the website against the local API at the same time, start `cd web` and `npm run dev` in a third terminal (`web/.env.development` already points to `http://localhost:3001`).

You can also run `npm run start` at the repository root to start the emulators, API and Web together. It loads data from `firestore-backup/`, so create an empty folder with that name first to start with an empty database. Maintainers can [download a backup](docs/maintenance.md#download-db-data) instead.

## Launcher

The launcher runs a local dedicated Dota 2 server and handles friend rooms for Windows and Mac. See [launcher/README.md](launcher/README.md) (and [launcher/macos/README.md](launcher/macos/README.md) for Mac) for architecture and setup details. On Windows, build and test from the repository root with:

```bat
launcher\build.cmd
launcher\test.cmd
```

## Local Endpoints

| Service | Address |
|---|---|
| Next.js Web | `http://localhost:3000/` |
| NestJS API (local dev/debug) | `http://localhost:3001/api/` |
| OpenAPI Document (Swagger) | `http://localhost:3001/api-doc` |
| Firebase Emulator UI | `http://localhost:4000/` |
| Firestore Emulator | `localhost:8080` |
| Firebase Auth Emulator | `localhost:9099` |
| Firebase Hosting Emulator (full emulators) | `http://localhost:5000/api/` |
| Functions Emulator (not used directly) | `http://localhost:5001/windy10v10ai/asia-northeast1/client/api/` |

## Testing and Troubleshooting

### Tests and REPL

```bash
# API REPL
cd api
npm run start -- --entryFile repl

# API unit tests (no emulator needed)
cd api
npm run test

# API e2e tests (stop any running Firebase emulator on port 8080 first)
cd api
npm run test:e2e

# Web unit tests
cd web
npm run test
```

### Port already in use

If debugging or e2e tests fail because a port (such as `8080`, `3001`, or `3000`) is already in use, find the PID listening on that port and stop only that process:

```powershell
# Windows (PowerShell)
Get-NetTCPConnection -LocalPort 8080 -State Listen | Select-Object OwningProcess
Stop-Process -Id <PID>
```

```bash
# macOS / Linux
lsof -i :8080
kill <PID>
```

On Windows, if a port remains unavailable even when no process is listening on it, try restarting `winnat` from an elevated terminal:

```bat
net stop winnat
net start winnat
```

## Agent Skills

Task instructions for AI coding agents live in [`.claude/skills`](.claude/skills). Claude Code reads them directly. Tools that read `.agents/skills` (such as Codex) can run `npm run skills:link` once per checkout to create the local link (not committed). Run `npm run skills:check` to validate skill frontmatter.

## Maintenance (Maintainers Only)

GCP setup, downloading production Firestore backups, deployment, Firebase App Hosting configuration, Secret Manager, IAM, Firestore backups, dependency updates, Admin API, Postman, and Alipay sandbox instructions live in [docs/maintenance.md](docs/maintenance.md).

## Contributing

See [CONTRIBUTING.md](.github/CONTRIBUTING.md) for guidelines, good first pull requests, and required checks.

## Activity

![](https://api.moedog.org/count/@windybirth.readme)

## License

Licensed under the **GNU GPL v3** ([`LICENSE`](LICENSE)), with a Steam/Workshop distribution exception and notes on prior MIT releases in [`LICENSE.EXCEPTIONS.md`](LICENSE.EXCEPTIONS.md).
