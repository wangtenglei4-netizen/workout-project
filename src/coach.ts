export type Metric = 'sleep' | 'hrv' | 'resting' | 'activity'
export type HealthDay = { date: string } & Partial<Record<Metric, number>>
export const connectionEventKey = 'fitcycle-health-connection-change'
export type Snapshot = {
  connectionId: string
  days: HealthDay[]
  missing: Metric[]
  syncedAt: string
}
export type Signal =
  'shorter_sleep' | 'lower_hrv' | 'higher_resting_hr' | 'hard_session'
export type Summary = {
  signals: Signal[]
  action: 'keep' | 'reduce'
  recentSessions: number
}

export const metrics = {
  sleep: { label: 'Sleep', unit: 'min' },
  hrv: { label: 'Heart rate variability', unit: 'ms' },
  resting: { label: 'Resting heart rate', unit: 'bpm' },
  activity: { label: 'Exercise sessions', unit: '' },
}

export const evidence: Record<Signal, string> = {
  shorter_sleep: 'Your latest sleep was shorter than your recent baseline.',
  lower_hrv: 'Your latest HRV was below your recent baseline.',
  higher_resting_hr:
    'Your latest resting heart rate was above your recent baseline.',
  hard_session: 'You rated your last session as hard.',
}

export function localDay(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((value) => String(value).padStart(2, '0'))
    .join('-')
}

export function compare(days: HealthDay[], metric: Metric, today: string) {
  const readings = days
    .filter((day) => day.date <= today && day[metric] !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date))
  const latest = readings.at(-1)
  const past = readings
    .slice(0, -1)
    .map((day) => day[metric]!)
    .sort((a, b) => a - b)
  const middle = Math.floor(past.length / 2)
  const baseline =
    past.length >= 5
      ? (past[middle] + past[Math.floor((past.length - 1) / 2)]) / 2
      : undefined
  return {
    value: latest?.[metric],
    date: latest?.date,
    baseline,
    fresh:
      latest !== undefined &&
      Date.parse(today) - Date.parse(latest.date) <= 86400000,
  }
}

export function assess(
  days: HealthDay[],
  today: string,
  hard: boolean,
  recentSessions: number,
  canReduce: boolean,
): Summary {
  const signals: Signal[] = []
  const sleep = compare(days, 'sleep', today)
  const hrv = compare(days, 'hrv', today)
  const resting = compare(days, 'resting', today)
  if (
    sleep.fresh &&
    sleep.baseline !== undefined &&
    sleep.value! <= sleep.baseline - 60
  )
    signals.push('shorter_sleep')
  if (
    hrv.fresh &&
    hrv.baseline !== undefined &&
    hrv.value! <= hrv.baseline * 0.8
  )
    signals.push('lower_hrv')
  if (
    resting.fresh &&
    resting.baseline !== undefined &&
    resting.value! >= resting.baseline + 5
  )
    signals.push('higher_resting_hr')
  if (hard) signals.push('hard_session')
  return {
    signals,
    recentSessions,
    action: canReduce && signals.length >= 2 ? 'reduce' : 'keep',
  }
}

export function demoDays(today: string): HealthDay[] {
  return Array.from({ length: 14 }, (_, index) => ({
    date: new Date(Date.parse(today) - (13 - index) * 86400000)
      .toISOString()
      .slice(0, 10),
    sleep: index === 13 ? 353 : 450 + (index % 3) * 5,
    hrv: index === 13 ? 36 : 49 + (index % 4),
    resting: index === 13 ? 61 : 57 + (index % 3),
    activity: Number(index % 2 === 0),
  }))
}
