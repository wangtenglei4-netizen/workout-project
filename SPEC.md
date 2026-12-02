# FitCycle product specification

## Purpose

FitCycle helps an individual create a four-week workout plan, track their workouts, and use Fitbit Air recovery signals to decide whether to adjust their next session. The current release runs locally and uses an English-language interface.

## User workflow

1. **Build a plan.** Choose a goal, experience level, weekly frequency, session length cap, available equipment, and movements to exclude. FitCycle generates four weeks of sessions from its exercise library.
2. **Complete a workout.** Open a session, expand exercises inline to see instructions and alternatives, and check off sets. Mark the session complete and optionally record how hard it felt. Review progress and completed sessions.
3. **Connect Fitbit Air.** Pair the device with the Google Health phone app and authorize FitCycle with a Google Cloud test account. Use **Sync 14 days** to fetch main sleep duration, daily HRV, resting heart rate, and exercise records through the Google Health API. The app displays a count for exercise records.
4. **Review a coach recommendation.** View the latest available recovery measurements and compare them with recent personal baselines. When multiple signals support a change, FitCycle can suggest removing one set from an eligible exercise in the next unfinished workout. The user confirms any change.
5. **Choose an explanation.** Use the local explanation or select a configured cloud model. After explicit consent, Gemini or Claude receives the proposed action, signal labels, and recent session count. FitCycle calculates and applies the adjustment locally.

## Behavior and acceptance criteria

| Area | Acceptance criteria |
| --- | --- |
| Planning | A plan contains four weeks at the selected weekly frequency. Exercises match the available equipment and stated movement exclusions. |
| Tracking | Completed sets and workout history survive a browser reload. Exercise details expand within the selected exercise card. |
| Fitbit sync | A test user can complete OAuth and pull a 14-day snapshot. The interface shows a sync timestamp and distinguishes unavailable metrics from successful results. |
| Coaching | Stale or missing readings do not count as recovery signals. The user can preview an adjustment with sample data. A live adjustment requires confirmation, must leave at least one set, and can apply only once to a session before any sets have been logged. |
| Model providers | The interface lists configured providers. Each cloud explanation requires user consent, and an explanation cannot change the workout. |
| Privacy | OAuth tokens and API keys stay on the local server. The synced health snapshot stays in page memory. Disconnect clears the local connection and synced data. |

## Architecture

- **Client** uses React and TypeScript. Browser storage holds workout plans, sets, completions, and effort ratings.
- **Local API** runs through Vite middleware on the loopback address. It handles Google OAuth, Fitbit data retrieval, and optional model requests.
- **Coach rules** compare recent measurements to personal baselines and combine those signals with workout feedback. The rules produce a bounded recommendation that the user can review.

## Verification and remaining work

Google OAuth and live Fitbit Air sync were verified for the four current data categories. Model routing and consent were tested with simulated responses. Live Gemini and Claude calls, sync after Premium expiration, and day-to-day sync timing still need verification. Future work includes per-set weight and rep logging, weekly reviews, persistent connections, and background sync.
