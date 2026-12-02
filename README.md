# FitCycle

FitCycle is an English-language workout planner and personal coaching prototype. It turns your goals and equipment into a four-week plan and uses recent recovery signals and workout feedback to suggest a small adjustment to the next session.

See [SPEC.md](SPEC.md) for the product requirements and [AGENTS.md](AGENTS.md) for coding-agent instructions.

## Run locally

Install Node.js 22.18 or newer and run:

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Use that exact address for Google authorization. The planner and the coach's **Sample data** view work without credentials. Generate a plan first to preview an adjustment to a workout. Use `npm test` for automated tests and `npm run build` to type-check and build. `npm run preview` serves the build and the local API after the development server is stopped.

## Implemented

- **Plan builder** with equipment filters, primary and secondary goals, experience, frequency, session length caps, and movement exclusions. The plan uses a local exercise library.
- **Four-week schedule and workout tracking** with inline exercise instructions, compatible alternatives, set check-offs, completion history, and optional post-session effort feedback. Plans and training logs are stored in the browser.
- **Today’s Coach** with a local Google OAuth flow and a manual 14-day Google Health sync. The coach displays sleep duration, HRV, resting heart rate, and recorded exercise counts, including sync and reading dates.
- **Confirmable session adjustment.** FitCycle looks for multiple recent signals against the user's own baseline and can propose removing one set from an eligible exercise in the next unfinished session. Applying the proposal requires a click and is limited to one adjustment per session before any sets have been recorded. Sample data can preview the change.
- **Switchable model explanations** from Gemini and Claude. The same suggested action, signal labels, and seven-day session count can be sent to either configured provider after consent. The local scoring and change stay the same across providers.

## Connect Fitbit Air and model providers

1. Pair Fitbit Air with the Google Health phone app and sync it.
2. In a Google Cloud test project, enable Google Health API, configure the consent screen, and add your Google account as a test user. Create a **Web application** OAuth client and register `http://127.0.0.1:5173/api/health/callback` as an authorized redirect URI.
3. Configure the read-only Google Health scopes for sleep, health metrics and measurements, and activity and fitness. Copy `.env.example` to `.env.local` and fill in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
4. To enable cloud explanations, fill in the API key and model ID for either provider or both. Supply model IDs supported by your accounts. For Gemini, confirm the key belongs to a billing-enabled project and set `GEMINI_BILLING_ENABLED=true`. Gemini unpaid services have restrictions on personal data. [Gemini API terms](https://ai.google.dev/gemini-api/terms) Restart the local server after changing settings.
5. In **Coach**, click **Connect Fitbit** and consent to the requested Google scopes. Then choose **Sync 14 days**. Select a cloud model and confirm sharing if you want an additional explanation.

OAuth tokens live in server memory and expire with the local server session. Google test-mode refresh tokens have a seven-day lifetime. The synced health summary stays in page memory until reload or disconnect. Disconnect removes the local connection and synced summary. To revoke the Google grant itself, use your [Google Account connections](https://myaccount.google.com/connections). Model API keys stay on the server.

FitCycle's use of Google Health data follows the Limited Use requirements. The Coach page explains which data are read and how they are used before Google authorization.

The local API is designed for one person's loopback use. Keep model credentials in the ignored environment file. Before distributing this to others, review Google's developer and user data policy, the provider's data handling, and OAuth verification requirements. [Google Health setup](https://developers.google.com/health/setup) · [Google Health data policy](https://developers.google.com/health/policies/health-api-developer-user-data-policy)

## Live verification

On December 1, 2026, Google OAuth completed with a Fitbit Air test account and FitCycle loaded live Google Health values for sleep, HRV, resting heart rate, and recorded exercise count in the 14-day view. The app is configured in Google Cloud testing mode. Google may show an unverified-app prompt to approved test users during authorization.

## Open tasks

- [ ] Measure how quickly new device readings reach Google Health during everyday use.
- [ ] Verify both cloud models with configured API keys and account-specific model IDs.
- [ ] Run a week of personal use to evaluate the thresholds and usefulness of the proposed adjustments.
- [ ] Add per-set weight and actual rep logging. Today, training feedback uses completion and a session-level effort rating.
- [ ] Support persistent connections and background sync for use beyond the local prototype.

## Roadmap

1. **Weekly coach review** that connects effort, volume, sleep trends, and completed workouts to the next week's plan.
2. **Side-by-side model comparison** on the same summary, with saved feedback on which explanation helped.
3. **More useful adjustments** such as moving a session or choosing a compatible exercise alternative, with a preview and undo.
4. **Production accounts and device integrations** with secure persistent OAuth, data export and deletion, Google verification, and optional additional wearable sources.
