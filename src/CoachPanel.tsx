import { useEffect, useState } from 'react'
import { Activity, ArrowRight, Link2, RefreshCw, Sparkles } from 'lucide-react'
import {
  assess,
  connectionEventKey,
  compare,
  demoDays,
  evidence,
  localDay,
  metrics,
  type Metric,
  type Snapshot,
} from './coach'
import type { Workout } from './plan'

type Provider = 'gemini' | 'claude'
type Status = {
  configured: boolean
  connected: boolean
  connectionId?: string
  providers: Provider[]
}
const labels = { gemini: 'Google Gemini', claude: 'Anthropic Claude' }

async function api<T>(path: string, payload?: object): Promise<T> {
  const response = await fetch(
    path,
    payload
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      : undefined,
  )
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The local coach server is unavailable.')
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'The request failed.')
  return result
}

function publishConnectionChange() {
  try {
    localStorage.setItem(connectionEventKey, crypto.randomUUID())
  } catch {
    // Server-side connection checks still protect sync and cloud requests.
  }
}

export function Coach({
  workout,
  eligibility,
  recentSessions,
  hard,
  snapshot: syncedSnapshot,
  setSnapshot,
  connectionEpoch,
  onApply,
  onOpen,
}: {
  workout?: Workout
  eligibility: boolean
  recentSessions: number
  hard: boolean
  snapshot?: Snapshot
  connectionEpoch: number
  setSnapshot: (snapshot: Snapshot | undefined) => void
  onApply: (workoutId: string, exerciseIndex: number) => boolean
  onOpen: () => void
}) {
  const [status, setStatus] = useState<Status>()
  const [demo, setDemo] = useState(false)
  const [provider, setProvider] = useState<Provider | ''>('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [explanation, setExplanation] = useState<{
    text: string
    context: string
  }>()
  const applied = Boolean(workout?.coachAdjusted)
  const snapshot =
    syncedSnapshot?.connectionId === status?.connectionId
      ? syncedSnapshot
      : undefined
  const today = localDay()
  const days = demo ? demoDays(today) : (snapshot?.days ?? [])
  const target = workout?.exercises.findIndex((item) => item.sets > 1) ?? -1
  const summary = assess(
    days,
    today,
    hard,
    recentSessions,
    eligibility && target >= 0,
  )
  const explanationContext = JSON.stringify([
    provider,
    demo,
    connectionEpoch,
    snapshot?.connectionId,
    workout?.id,
    summary,
  ])
  const plannedChange =
    workout && target >= 0 && summary.action === 'reduce'
      ? workout.exercises[target]
      : undefined

  useEffect(() => {
    const health = new URLSearchParams(location.search).get('health')
    if (health === 'error')
      setError(
        'Could not connect Google Health. Check your test account and OAuth settings.',
      )
    if (health === 'connected') publishConnectionChange()
    if (health) history.replaceState(null, '', location.pathname)
    setStatus(undefined)
    let active = true
    api<Status>('/api/coach/status')
      .then((result) => {
        if (active) {
          setStatus(result)
          if (!result.connected) setSnapshot(undefined)
        }
      })
      .catch((cause) => {
        if (active) setError(cause.message)
      })
    return () => {
      active = false
    }
  }, [connectionEpoch, setSnapshot])

  async function run(job: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await job()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The request failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="pageintro">
        <p className="eyebrow">
          <span /> PERSONAL COACH
        </p>
        <h1>
          Today’s <em>Coach</em>
        </h1>
        <p>
          Use your recent recovery signals and training feedback to review your
          next session.
        </p>
      </section>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="layout coach-layout">
        <div className="stack">
          <section className="panel">
            <h2>
              <Activity /> Recovery signals
            </h2>
            <p className="muted">
              {demo
                ? 'Sample data for demonstration.'
                : snapshot
                  ? `Google Health synced ${new Date(snapshot.syncedAt).toLocaleString()} · last 14 calendar days`
                  : 'Sync Fitbit Air through your Google Health account to see your recent data.'}
            </p>
            <div className="coach-metrics">
              {(Object.keys(metrics) as Metric[]).map((metric) => {
                const reading = compare(days, metric, today)
                const total = days.reduce(
                  (sum, date) => sum + (date.activity ?? 0),
                  0,
                )
                return (
                  <div key={metric}>
                    <small>{metrics[metric].label}</small>
                    <strong>
                      {metric === 'activity'
                        ? demo ||
                          (snapshot && !snapshot.missing.includes(metric))
                          ? total
                          : '—'
                        : (reading.value ?? '—')}{' '}
                      <small>{metrics[metric].unit}</small>
                    </strong>
                    <small>
                      {metric === 'activity'
                        ? 'Last 14 days'
                        : reading.value === undefined
                          ? 'No reading'
                          : `${reading.date}${reading.baseline === undefined ? ' · baseline pending' : ` · baseline ${Math.round(reading.baseline)}`}${reading.fresh ? '' : ' · older reading'}`}
                    </small>
                  </div>
                )
              })}
            </div>
            {!demo && Boolean(snapshot?.missing.length) && (
              <p className="muted">
                Unavailable on last sync:{' '}
                {snapshot?.missing
                  .map((metric) => metrics[metric].label)
                  .join(', ')}
                .
              </p>
            )}
          </section>
          <section className="panel">
            <h2>
              <Sparkles /> Next session
            </h2>
            <p className="muted">
              {workout
                ? `${workout.title} · ${workout.day}`
                : 'Generate a plan with an unfinished workout to get a session recommendation.'}
            </p>
            {workout && (
              <div className="coach-recommendation">
                <h3>
                  {applied
                    ? 'Adjustment applied'
                    : plannedChange
                      ? 'Reduce one set'
                      : 'Keep your planned sets'}
                </h3>
                <p className="muted">
                  {plannedChange
                    ? `${plannedChange.name}: ${plannedChange.sets} → ${plannedChange.sets - 1} sets.`
                    : applied
                      ? 'Your next workout now includes the change.'
                      : 'FitCycle suggests a change when multiple recent signals support it and the session has not started.'}
                </p>
                {summary.signals.length > 0 && (
                  <ul>
                    {summary.signals.map((signal) => (
                      <li key={signal}>{evidence[signal]}</li>
                    ))}
                  </ul>
                )}
                <div className="chips">
                  {plannedChange && (
                    <button
                      className="primary"
                      disabled={demo || busy}
                      onClick={() =>
                        run(async () => {
                          if (snapshot) {
                            const current =
                              await api<Status>('/api/coach/status')
                            if (
                              current.connectionId !== snapshot.connectionId
                            ) {
                              setStatus(current)
                              setSnapshot(undefined)
                              throw new Error(
                                'The Fitbit connection changed. Sync again.',
                              )
                            }
                          }
                          if (!onApply(workout.id, target))
                            throw new Error(
                              'The workout changed. Review your current plan before applying an adjustment.',
                            )
                        })
                      }
                    >
                      Apply adjustment <ArrowRight size={17} />
                    </button>
                  )}
                  <button className="secondary" onClick={onOpen}>
                    Open workout <ArrowRight size={16} />
                  </button>
                </div>
                {plannedChange && demo && (
                  <p className="muted">
                    Sample data can preview an adjustment.
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
        <aside className="stack">
          <section className="panel">
            <h2>
              <Link2 /> Fitbit connection
            </h2>
            <p className="muted">
              {status?.connected
                ? 'Google Health connected.'
                : status?.configured
                  ? 'Connect your Google Health account.'
                  : 'Google Health credentials are required to sync.'}
            </p>
            <p className="muted coach-disclosure">
              FitCycle reads up to 14 days of sleep, HRV, resting heart rate,
              and exercise records to review your next workout. The synced
              summary stays in memory and Disconnect clears it. A cloud model
              receives signal labels and session count only after you agree.
            </p>
            <p className="muted coach-disclosure">
              FitCycle uses Google Health data in accordance with the Limited
              Use requirements.{' '}
              <a
                href="https://developers.google.com/health/policies/health-api-developer-user-data-policy"
                target="_blank"
                rel="noreferrer"
              >
                Google Health data policy
              </a>
            </p>
            <div className="chips">
              {status?.configured && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const { url } = await api<{ url: string }>(
                        '/api/health/connect',
                        {},
                      )
                      location.assign(url)
                    })
                  }
                >
                  {status.connected ? 'Reconnect' : 'Connect Fitbit'}
                </button>
              )}
              {status?.connected && (
                <>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        setSnapshot(
                          await api<Snapshot>('/api/health/sync', { today }),
                        )
                        setDemo(false)
                      })
                    }
                  >
                    <RefreshCw size={15} /> Sync 14 days
                  </button>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api('/api/health/disconnect', {})
                        publishConnectionChange()
                        setSnapshot(undefined)
                        setExplanation(undefined)
                        setConsent(false)
                        setStatus({
                          ...status,
                          connected: false,
                          connectionId: undefined,
                        })
                      })
                    }
                  >
                    Disconnect
                  </button>
                </>
              )}
              <button
                className="choice"
                disabled={busy}
                aria-pressed={demo}
                onClick={() => {
                  setDemo(!demo)
                  setConsent(false)
                  setExplanation(undefined)
                }}
              >
                Sample data
              </button>
            </div>
          </section>
          <section className="panel">
            <h2>
              <Sparkles /> Explanation model
            </h2>
            <p className="muted">
              FitCycle computes the suggested change locally. A cloud model can
              explain the same suggestion.
            </p>
            <label className="field">
              Model
              <select
                value={provider}
                disabled={busy}
                onChange={(event) => {
                  setProvider(event.target.value as Provider | '')
                  setConsent(false)
                  setExplanation(undefined)
                }}
              >
                <option value="">Local explanation</option>
                {status?.providers.map((key) => (
                  <option key={key} value={key}>
                    {labels[key]}
                  </option>
                ))}
              </select>
            </label>
            {provider && (
              <div className="stack coach-model">
                <label className="coach-consent">
                  <input
                    type="checkbox"
                    checked={consent}
                    disabled={busy}
                    onChange={(event) => setConsent(event.target.checked)}
                  />
                  <span>
                    Share the suggested action, recovery signal labels and
                    recent session count with {labels[provider]}.
                  </span>
                </label>
                <button
                  className="secondary"
                  disabled={!workout || !consent || busy}
                  onClick={() =>
                    run(async () => {
                      const result = await api<{ explanation: string }>(
                        '/api/coach/explain',
                        {
                          provider,
                          consent,
                          summary,
                          connectionId: demo
                            ? undefined
                            : snapshot?.connectionId,
                        },
                      )
                      setExplanation({
                        text: result.explanation,
                        context: explanationContext,
                      })
                    })
                  }
                >
                  Generate model explanation
                </button>
                {explanation?.context === explanationContext && (
                  <p className="muted">{explanation.text}</p>
                )}
              </div>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
