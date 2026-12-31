English | [简体中文](CONTRIBUTING_ZH.md)

# Contributing to windy10v10ai-firebase

Thanks for taking the time to contribute!

If you want to change abilities, items, bot AI, or the in-game UI, head over to [windy10v10ai/game](https://github.com/windy10v10ai/game) and read its [contributing guide](https://github.com/windy10v10ai/game/blob/develop/.github/CONTRIBUTING.md).

## Players: use the feedback page

If you are a player or a user of the website and want to report a problem or suggest an idea, please use the feedback page: <https://windy10v10ai.com/feedback>. Choose "Report a problem" or "Suggest an idea", pick what it relates to, and describe it in your own words. Reporting from the launcher can attach game logs, which helps us find the cause faster.

You don't need to know anything about the code, and you don't need a GitHub account.

## Contributors: use GitHub when you plan to implement it

GitHub issues and pull requests are for changes you plan to make yourself, including code, documentation and translations:

- **Small changes**: open a pull request directly without opening an issue.
- **Larger changes**: opening an [issue](https://github.com/windy10v10ai/firebase/issues/new/choose) first to share your idea is recommended so you do not waste effort, though it is not required. Some core features are handled by the maintainer, so an issue is also the place to ask if you are not sure about a change.
- **Only an idea, or you are not going to write it**: use the [feedback page](https://windy10v10ai.com/feedback) instead. The maintainer reads it and decides.

## Good First Pull Requests

| Change | Where to start | Check |
|---|---|---|
| Improve documentation | `README.md` and `docs/` in this repository | Preview and click through links |
| Add backend tests | Add a year-boundary test case to `api/src/util/date.spec.ts` | Run `npm test` in `api/` |
| Update website copy | Translation files in `web/messages/` | Run `npm test` in `web/` |

## Submitting a pull request

1. Search the existing [issues](https://github.com/windy10v10ai/firebase/issues) and [pull requests](https://github.com/windy10v10ai/firebase/pulls) to see whether someone is already working on it.
2. [Fork this project](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request-from-a-fork) and create a branch from the latest `develop`. Project members can create a branch in this repository instead. See the [README](../README.md#get-started) for setup.
3. Make your change and run the [checks](#checks-before-pushing) for the part you changed.
4. Open a pull request to `develop` and fill in the template.

### Branch names

- When working on an issue: `feature/{issue number}-{short-summary}`
- Without an issue: `feature/{short-summary}`, `fix/{short-summary}`, `docs/{short-summary}`, `chore/{short-summary}`

### Checks before pushing

You only need the ones matching your changes. CI runs the same checks.

- Repository root (when changing `.claude/skills/` or skill scripts): `npm run skills:check`
- `api/` (when changing `api/`, `firestore.rules`, or `firestore.indexes.json`): `npm run lint`, `npm run test`, `npm run test:e2e`
- `web/` (when changing `web/`): `npm run lint`, `npm run format:check`, `npm run font:heading:check`, `npx tsc --noEmit`, `npm run test`, `npm run build`
- `launcher/` (when changing `launcher/`): `dotnet format whitespace launcher --folder --verify-no-changes` from the repository root, plus `launcher\build.cmd` and `launcher\test.cmd` on Windows. CI also builds and tests the Mac version (see [launcher/macos/README.md](../launcher/macos/README.md))

### What to include

- What you changed and why.
- `Fixes #{issue number}` if the pull request fully resolves an issue, or `Part of #{issue number}` if it covers only part of it.
- A screenshot for changes to the website or launcher interface.
- What you tested and what you did not. Unchecked items are fine, unverified claims are not.

### Never commit secrets

Do not commit service account files (`serviceAccount*.json`), `.env` files with real keys, API keys, tokens, passwords, Firebase admin credentials or player data, and do not paste them into issues or pull requests. If you find a security problem, contact the maintainer privately on Discord instead of opening a public issue.

## Communication

- Join [Discord](https://discord.com/invite/MfawtDpxks)

## Thank You for Contributing

For meaningful contributions to the project, the maintainer may gift a Windy10v10AI membership as a thank-you. Not every pull request qualifies, and whether to gift one and for how long is up to the maintainer.

If you would like to be considered, you can leave your Dota 2 Friend ID (your 32-bit Steam ID, which you can copy from the membership page in your in-game profile) in your pull request.

If you prefer not to post it publicly, you can message the maintainer privately on [Discord](https://discord.com/invite/MfawtDpxks).

## License of Contributions

This project is licensed under the **GNU GPL version 3** (with a Steam/Workshop
distribution exception — see [`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md)).

By submitting a contribution (a pull request, patch, or any other code), you
agree that:

- Your contribution is licensed to the project and its users under the GPLv3, and
- You grant the project maintainer (windy) a **perpetual, irrevocable,
  non-exclusive, worldwide, royalty-free right** to relicense your contribution,
  as part of this project, under an **OSI-approved open-source license**.

You confirm that you own the necessary rights to your contribution, or have
obtained the permissions required to submit and license it. This grant applies
only to your contribution and does not alter the license or ownership of any
third-party code.
