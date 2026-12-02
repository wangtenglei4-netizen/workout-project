const types = {
  sleep: ['sleep', 'sleep.interval.civil_end_time'],
  hrv: ['daily-heart-rate-variability', 'daily_heart_rate_variability.date'],
  resting: ['daily-resting-heart-rate', 'daily_resting_heart_rate.date'],
  activity: ['exercise', 'exercise.interval.civil_start_time'],
}

const dateString = (value) => {
  if (typeof value === 'string') return value.slice(0, 10)
  if (!value?.year || !value?.month || !value?.day) return ''
  return [value.year, value.month, value.day]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')
}

function civilDay(interval, edge) {
  const civil = interval?.[`civil${edge}Time`]
  if (civil) return dateString(civil.date)
  const key = edge.toLowerCase()
  const time = Date.parse(interval?.[`${key}Time`])
  const offset = Number(interval?.[`${key}UtcOffset`]?.replace(/s$/, '') ?? 0)
  return Number.isFinite(time + offset)
    ? new Date(time + offset * 1000).toISOString().slice(0, 10)
    : ''
}

export async function healthSnapshot(token, today, request) {
  const start = new Date(Date.parse(today) - 13 * 86400000)
    .toISOString()
    .slice(0, 10)
  const tomorrow = new Date(Date.parse(today) + 86400000)
    .toISOString()
    .slice(0, 10)
  const results = await Promise.allSettled(
    Object.entries(types).map(async ([metric, [type, field]]) => {
      const endpoint = new URL(
        `https://health.googleapis.com/v4/users/me/dataTypes/${type}/dataPoints`,
      )
      const suffix =
        metric === 'sleep' || metric === 'activity' ? 'T00:00:00' : ''
      endpoint.searchParams.set(
        'filter',
        `${field} >= "${start}${suffix}" AND ${field} < "${tomorrow}${suffix}"`,
      )
      if (metric === 'hrv' || metric === 'resting') {
        endpoint.searchParams.set(
          'dataSourceFamily',
          'users/me/dataSourceFamilies/google-wearables',
        )
      }
      endpoint.searchParams.set('pageSize', suffix ? '25' : '100')
      const points = []
      const pages = new Set()
      do {
        const page = await request(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
        })
        points.push(...(page.dataPoints ?? []))
        if (!page.nextPageToken) break
        if (pages.size >= 10 || pages.has(page.nextPageToken))
          throw new Error('Pagination limit')
        pages.add(page.nextPageToken)
        endpoint.searchParams.set('pageToken', page.nextPageToken)
      } while (true)
      return [metric, points]
    }),
  )

  const days = new Map()
  const missing = []
  const record = (date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < start || date > today)
      return null
    if (!days.has(date)) days.set(date, { date })
    return days.get(date)
  }
  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') {
      missing.push(Object.keys(types)[index])
      continue
    }
    const [metric, points] = result.value
    const activity = new Set()
    for (const point of points) {
      if (metric === 'activity') {
        const interval = point.exercise?.interval
        const date = civilDay(interval, 'Start')
        const key =
          point.name ??
          (interval?.startTime && interval.startTime + ':' + interval.endTime)
        if (!date || !key || activity.has(key)) continue
        activity.add(key)
        const day = record(date)
        if (day) day.activity = (day.activity ?? 0) + 1
        continue
      }
      const sleep = point.sleep
      if (metric === 'sleep' && sleep?.metadata?.mainSleep !== true) continue
      const hrv = point.dailyHeartRateVariability
      const resting = point.dailyRestingHeartRate
      const date =
        metric === 'sleep'
          ? civilDay(sleep?.interval, 'End')
          : dateString(hrv?.date ?? resting?.date)
      const value = Number(
        metric === 'sleep'
          ? sleep?.summary?.minutesAsleep
          : (hrv?.averageHeartRateVariabilityMilliseconds ??
              resting?.beatsPerMinute),
      )
      if (!Number.isFinite(value) || value <= 0) continue
      const day = record(date)
      if (day && day[metric] === undefined) day[metric] = Math.round(value)
    }
  }

  return {
    days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
    missing,
    syncedAt: new Date().toISOString(),
  }
}
