import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import test from 'node:test'
import { coachApi } from '../server/coach.mjs'
import { assess, demoDays, localDay } from '../src/coach.ts'

const origin = 'http://127.0.0.1:5173'
const today = localDay()
const [year, month, day] = today.split('-').map(Number)
const date = { year, month, day }

function call(
  api,
  url,
  { method = 'GET', payload, cookie, requestOrigin = origin } = {},
) {
  const req = Object.assign(
    Readable.from(payload ? [Buffer.from(JSON.stringify(payload))] : []),
    {
      url,
      method,
      headers: {
        host: '127.0.0.1:5173',
        origin: requestOrigin,
        cookie,
        'content-type': 'application/json',
      },
      socket: { remoteAddress: '127.0.0.1' },
    },
  )
  const headers = {}
  return new Promise((resolve, reject) => {
    let status
    const res = {
      setHeader(name, value) {
        headers[name] = value
      },
      writeHead(code, extra) {
        status = code
        Object.assign(headers, extra)
      },
      end(body) {
        resolve({ status, headers, data: body && JSON.parse(body) })
      },
    }
    api(req, res, () => reject(new Error('Unexpected next()'))).catch(reject)
  })
}

test('coach uses fresh signals and only adjusts an eligible session', () => {
  const sample = demoDays(today)
  assert.equal(assess(sample, today, false, 2, true).action, 'reduce')
  assert.equal(assess(sample, today, false, 2, false).action, 'keep')
  assert.equal(assess(sample.slice(-1), today, true, 2, true).action, 'keep')
  const later = new Date(Date.parse(today) + 3 * 86400000)
    .toISOString()
    .slice(0, 10)
  assert.deepEqual(assess(sample, later, false, 0, true).signals, [])
})

test('OAuth rejects cross-origin connect and invalid state, then syncs paginated metrics', async () => {
  const env = {
    GOOGLE_CLIENT_ID: 'test-client',
    GOOGLE_CLIENT_SECRET: 'test-secret',
  }
  let exchanges = 0
  const api = coachApi(env, async (input, options) => {
    const url = new URL(input)
    if (url.hostname === 'oauth2.googleapis.com') {
      exchanges++
      assert.equal(options.body.get('code'), 'example-code')
      assert.ok(options.body.get('code_verifier'))
      return {
        access_token: 'test-token',
        refresh_token: 'test-refresh',
        expires_in: 3600,
      }
    }
    assert.equal(options.headers.Authorization, 'Bearer test-token')
    assert.ok(url.searchParams.get('filter').includes(today.slice(0, 4)))
    if (url.pathname.includes('/sleep/')) {
      if (!url.searchParams.has('pageToken'))
        return { dataPoints: [], nextPageToken: 'next' }
      return {
        dataPoints: [
          {
            sleep: {
              interval: { civilEndTime: { date } },
              metadata: { mainSleep: true },
              summary: { minutesAsleep: '442' },
            },
          },
        ],
      }
    }
    if (url.pathname.includes('/daily-heart-rate-variability/')) {
      return {
        dataPoints: [
          {
            dailyHeartRateVariability: {
              date,
              averageHeartRateVariabilityMilliseconds: 47.4,
            },
          },
        ],
      }
    }
    if (url.pathname.includes('/daily-resting-heart-rate/'))
      throw new Error('missing scope')
    return {
      dataPoints: [
        {
          name: 'a',
          exercise: { interval: { civilStartTime: { date } } },
        },
      ],
    }
  })
  assert.equal(
    (
      await call(api, '/api/health/connect', {
        method: 'POST',
        requestOrigin: 'https://other.com',
      })
    ).status,
    403,
  )
  const connect = await call(api, '/api/health/connect', { method: 'POST' })
  assert.equal(connect.status, 200)
  assert.match(connect.headers['Set-Cookie'], /HttpOnly; SameSite=Lax/)
  const cookie = connect.headers['Set-Cookie'].split(';')[0]
  const auth = new URL(connect.data.url)
  assert.equal(auth.searchParams.get('code_challenge_method'), 'S256')
  assert.equal(
    (
      await call(api, '/api/health/callback?state=bad&code=example-code', {
        cookie,
      })
    ).headers.Location,
    '/?health=error',
  )
  assert.equal(exchanges, 0)
  const callback =
    '/api/health/callback?state=' +
    auth.searchParams.get('state') +
    '&code=example-code'
  assert.equal(
    (await call(api, callback, { cookie })).headers.Location,
    '/?health=connected',
  )
  assert.equal(
    (await call(api, callback, { cookie })).headers.Location,
    '/?health=error',
  )
  assert.equal(exchanges, 1)
  const sync = await call(api, '/api/health/sync', {
    method: 'POST',
    cookie,
    payload: { today },
  })
  assert.equal(sync.status, 200)
  assert.deepEqual(sync.data.days, [
    { date: today, sleep: 442, hrv: 47, activity: 1 },
  ])
  assert.deepEqual(sync.data.missing, ['resting'])
  assert.equal(
    (await call(api, '/api/coach/status', { cookie })).data.connectionId,
    sync.data.connectionId,
  )
  assert.equal(
    (await call(api, '/api/health/disconnect', { method: 'POST', cookie }))
      .status,
    200,
  )
  assert.equal(
    (
      await call(api, '/api/health/sync', {
        method: 'POST',
        cookie,
        payload: { today },
      })
    ).status,
    401,
  )
})

test('model providers require consent and receive only the validated summary', async () => {
  const hosts = []
  const api = coachApi(
    {
      GEMINI_API_KEY: 'gemini-key',
      GEMINI_MODEL: 'gemini-test',
      GEMINI_BILLING_ENABLED: 'true',
      ANTHROPIC_API_KEY: 'claude-key',
      ANTHROPIC_MODEL: 'claude-test',
    },
    async (url, { body }) => {
      const host = new URL(url).hostname
      hosts.push(host)
      assert.ok(body.includes('shorter_sleep'))
      assert.ok(!body.includes('never-send-this'))
      return host === 'api.anthropic.com'
        ? { content: [{ type: 'text', text: 'Claude explanation' }] }
        : {
            candidates: [
              { content: { parts: [{ text: 'Gemini explanation' }] } },
            ],
          }
    },
  )
  const summary = {
    action: 'keep',
    signals: ['shorter_sleep'],
    recentSessions: 3,
    private: 'never-send-this',
  }
  assert.equal(
    (
      await call(api, '/api/coach/explain', {
        method: 'POST',
        payload: { provider: 'gemini', summary },
      })
    ).status,
    400,
  )
  assert.equal(hosts.length, 0)
  for (const [provider, explanation] of [
    ['gemini', 'Gemini explanation'],
    ['claude', 'Claude explanation'],
  ]) {
    const result = await call(api, '/api/coach/explain', {
      method: 'POST',
      payload: { provider, consent: true, summary },
    })
    assert.deepEqual(result.data, { explanation })
  }
  assert.deepEqual(hosts, [
    'generativelanguage.googleapis.com',
    'api.anthropic.com',
  ])
})

test('Gemini billing flag and active Health generation are checked before external requests', async () => {
  const env = { GEMINI_API_KEY: 'configured', GEMINI_MODEL: 'configured' }
  const unexpected = () => assert.fail('No provider request expected')
  const api = coachApi(env, unexpected)
  assert.deepEqual((await call(api, '/api/coach/status')).data.providers, [])
  const billed = coachApi(
    { ...env, GEMINI_BILLING_ENABLED: 'true' },
    unexpected,
  )
  const result = await call(billed, '/api/coach/explain', {
    method: 'POST',
    payload: {
      provider: 'gemini',
      consent: true,
      connectionId: 'expired',
      summary: { action: 'keep', signals: [], recentSessions: 0 },
    },
  })
  assert.equal(result.status, 409)
})

test('a deferred refresh cannot restore the previous account after reconnect', async () => {
  const authHeaders = []
  let finishOldRefresh
  let oldRefreshStarted
  const refreshStarted = new Promise((resolve) => {
    oldRefreshStarted = resolve
  })
  const api = coachApi(
    { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' },
    async (input, options) => {
      if (new URL(input).hostname !== 'oauth2.googleapis.com') {
        authHeaders.push(options.headers.Authorization)
        return { dataPoints: [] }
      }
      if (options.body.get('grant_type') === 'authorization_code') {
        const code = options.body.get('code')
        return {
          access_token: code,
          refresh_token: code + '-refresh',
          expires_in: 1,
        }
      }
      if (options.body.get('refresh_token') === 'new-refresh') {
        return { access_token: 'new-fresh', expires_in: 3600 }
      }
      return new Promise((resolve) => {
        finishOldRefresh = resolve
        oldRefreshStarted()
      })
    },
  )

  async function connect(cookie) {
    const start = await call(api, '/api/health/connect', {
      method: 'POST',
      cookie,
    })
    return {
      cookie: start.headers['Set-Cookie'].split(';')[0],
      state: new URL(start.data.url).searchParams.get('state'),
    }
  }
  async function callback({ cookie, state }, code) {
    const result = await call(
      api,
      '/api/health/callback?state=' + state + '&code=' + code,
      { cookie },
    )
    assert.equal(result.headers.Location, '/?health=connected')
  }
  const first = await connect()
  await callback(first, 'old')
  const next = await connect(first.cookie)
  const sync = () =>
    call(api, '/api/health/sync', {
      method: 'POST',
      cookie: first.cookie,
      payload: { today },
    })
  const oldSync = sync()
  await refreshStarted
  await callback(next, 'new')
  finishOldRefresh({ access_token: 'old-fresh', expires_in: 3600 })
  assert.equal((await oldSync).status, 409)
  assert.equal((await sync()).status, 200)
  assert.deepEqual(authHeaders, Array(4).fill('Bearer new-fresh'))
})
