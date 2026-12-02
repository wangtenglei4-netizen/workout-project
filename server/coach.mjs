import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { healthSnapshot } from './health.mjs'

const origin = 'http://127.0.0.1:5173'
const redirectUri = origin + '/api/health/callback'
const scopes = [
  'sleep',
  'health_metrics_and_measurements',
  'activity_and_fitness',
].map(
  (scope) => `https://www.googleapis.com/auth/googlehealth.${scope}.readonly`,
)
const random = () => randomBytes(32).toString('base64url')
const tokenUrl = 'https://oauth2.googleapis.com/token'

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function upstream(url, options) {
  const result = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(12000),
  })
  if (!result.ok)
    throw new HttpError(
      result.status,
      'The external service rejected the request.',
    )
  return result.json()
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

async function body(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new HttpError(415, 'JSON required.')
  }
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > 4096) throw new HttpError(413, 'Request too large.')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    throw new HttpError(400, 'Invalid JSON.')
  }
}

function modelSummary(input) {
  if (
    !input ||
    !['keep', 'reduce'].includes(input.action) ||
    !Array.isArray(input.signals) ||
    input.signals.length > 4 ||
    !input.signals.every((signal) =>
      [
        'shorter_sleep',
        'lower_hrv',
        'higher_resting_hr',
        'hard_session',
      ].includes(signal),
    ) ||
    !Number.isInteger(input.recentSessions) ||
    input.recentSessions < 0 ||
    input.recentSessions > 24
  ) {
    throw new HttpError(400, 'Invalid training summary.')
  }
  return {
    action: input.action,
    signals: input.signals,
    recentSessions: input.recentSessions,
  }
}

export function coachApi(env, request = upstream) {
  const sessions = new Map()
  const configured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
  const providers = {
    gemini:
      env.GEMINI_BILLING_ENABLED === 'true' &&
      env.GEMINI_API_KEY &&
      env.GEMINI_MODEL,
    claude: env.ANTHROPIC_API_KEY && env.ANTHROPIC_MODEL,
  }

  const tokenRequest = (parameters) =>
    request(tokenUrl, {
      method: 'POST',
      body: new URLSearchParams({
        ...parameters,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
      }),
    })

  function saveToken(session, token) {
    if (
      typeof token.access_token !== 'string' ||
      !Number.isFinite(token.expires_in)
    ) {
      throw new HttpError(502, 'Google returned an invalid token response.')
    }
    session.token = {
      access: token.access_token,
      refresh: token.refresh_token ?? session.token?.refresh,
      expires: Date.now() + token.expires_in * 1000,
    }
    return session.token
  }

  async function freshToken(session) {
    if (session.token.expires > Date.now() + 30000) return session.token
    if (!session.token.refresh)
      throw new HttpError(401, 'Reconnect Fitbit to continue.')
    session.refreshing ??= tokenRequest({
      grant_type: 'refresh_token',
      refresh_token: session.token.refresh,
    })
      .then((token) => saveToken(session, token))
      .finally(() => {
        delete session.refreshing
      })
    try {
      return await session.refreshing
    } catch (error) {
      if ([400, 401].includes(error.status))
        throw new HttpError(401, 'Reconnect Fitbit to continue.')
      throw error
    }
  }

  async function explain(provider, summary) {
    const prompt =
      'You are explaining a recreational workout recommendation already chosen by FitCycle. ' +
      'Explain it in plain English in two short sentences. Treat low HRV or high resting heart rate as context, never a diagnosis. ' +
      'Do not add exercises or change the proposed action. If signals are empty, acknowledge limited evidence. ' +
      'Action keep means keep the session as planned. Action reduce means remove one set from the first eligible exercise. ' +
      JSON.stringify(summary)

    let explanation
    if (provider === 'gemini') {
      const model = encodeURIComponent(env.GEMINI_MODEL)
      const result = await request(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 500 },
          }),
        },
      )
      explanation = result.candidates?.[0]?.content?.parts?.find(
        (part) => !part.thought && part.text,
      )?.text
    } else {
      const result = await request('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: env.ANTHROPIC_MODEL,
          max_tokens: 200,
          messages: [{ role: 'user', content: prompt }],
        }),
      })
      explanation = result.content?.find((part) => part.type === 'text')?.text
    }
    if (
      typeof explanation !== 'string' ||
      !explanation.trim() ||
      explanation.length > 1500
    ) {
      throw new HttpError(502, 'The model did not return a usable explanation.')
    }
    return explanation.trim()
  }

  return async (req, res, next) => {
    if (!/^\/api\/(health|coach)(\/|\?|$)/.test(req.url ?? '')) return next()
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    if (
      req.headers.host !== '127.0.0.1:5173' ||
      !['127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
    ) {
      return json(res, 403, {
        error: 'Open FitCycle at http://127.0.0.1:5173.',
      })
    }
    const url = new URL(req.url, origin)
    const id = /(?:^|;\s*)fitcycle_session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(
      req.headers.cookie ?? '',
    )?.[1]
    for (const [key, session] of sessions) {
      if (session.expires < Date.now()) sessions.delete(key)
    }
    const session = sessions.get(id)

    try {
      if (req.method === 'POST' && req.headers.origin !== origin)
        throw new HttpError(403, 'Invalid request origin.')
      if (req.method === 'GET' && url.pathname === '/api/coach/status') {
        return json(res, 200, {
          configured,
          connected: Boolean(session?.token),
          connectionId: session?.connectionId,
          providers: Object.keys(providers).filter((key) => providers[key]),
        })
      }
      if (req.method === 'POST' && url.pathname === '/api/health/connect') {
        if (!configured)
          throw new HttpError(503, 'Google Health is not configured.')
        if (sessions.size >= 32 && !session)
          throw new HttpError(429, 'Too many pending connections.')
        const key = session ? id : random()
        const state = random()
        const verifier = random()
        sessions.set(key, {
          token: session?.token,
          connectionId: session?.connectionId,
          state,
          verifier,
          pendingUntil: Date.now() + 600000,
          expires: session?.token ? session.expires : Date.now() + 600000,
        })
        const authorization = new URL(
          'https://accounts.google.com/o/oauth2/v2/auth',
        )
        authorization.search = new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID,
          redirect_uri: redirectUri,
          response_type: 'code',
          scope: scopes.join(' '),
          access_type: 'offline',
          prompt: 'consent',
          state,
          code_challenge: createHash('sha256')
            .update(verifier)
            .digest('base64url'),
          code_challenge_method: 'S256',
        }).toString()
        res.setHeader(
          'Set-Cookie',
          `fitcycle_session=${key}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=604800`,
        )
        return json(res, 200, { url: authorization.href })
      }
      if (req.method === 'GET' && url.pathname === '/api/health/callback') {
        const state = url.searchParams.get('state') ?? ''
        const code = url.searchParams.get('code')
        const valid =
          session?.state &&
          /^[A-Za-z0-9_-]{43}$/.test(state) &&
          timingSafeEqual(
            Buffer.from(session.state),
            Buffer.from(state, 'latin1'),
          ) &&
          session.pendingUntil > Date.now()
        let outcome = 'error'
        if (valid) {
          const verifier = session.verifier
          delete session.state
          delete session.verifier
          if (code) {
            try {
              const token = await tokenRequest({
                grant_type: 'authorization_code',
                code,
                code_verifier: verifier,
                redirect_uri: redirectUri,
              })
              // A reconnect may authorize a different Google account.
              if (sessions.get(id) === session) {
                const authorized = {
                  expires: Date.now() + 7 * 86400000,
                  connectionId: random(),
                }
                saveToken(authorized, token)
                sessions.set(id, authorized)
                outcome = 'connected'
              }
            } catch {
              /* The redirect reports the failed connection. */
            }
          }
        }
        res.writeHead(303, { Location: `/?health=${outcome}` })
        return res.end()
      }
      if (req.method === 'POST' && url.pathname === '/api/health/disconnect') {
        sessions.delete(id)
        res.setHeader(
          'Set-Cookie',
          'fitcycle_session=; HttpOnly; SameSite=Lax; Path=/api; Max-Age=0',
        )
        return json(res, 200, {})
      }
      if (req.method === 'POST' && url.pathname === '/api/health/sync') {
        if (!session?.token) throw new HttpError(401, 'Connect Fitbit first.')
        const { today } = (await body(req)) ?? {}
        const date = new Date(today)
        if (
          typeof today !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}$/.test(today) ||
          !Number.isFinite(date.getTime()) ||
          date.toISOString().slice(0, 10) !== today ||
          Math.abs(date.getTime() - Date.now()) > 2 * 86400000
        ) {
          throw new HttpError(400, 'Invalid date.')
        }
        const connectionId = session.connectionId
        const token = await freshToken(session)
        if (sessions.get(id)?.connectionId !== connectionId) {
          throw new HttpError(409, 'The Fitbit connection changed. Sync again.')
        }
        const snapshot = await healthSnapshot(token.access, today, request)
        if (snapshot.missing.length === 4)
          throw new HttpError(
            502,
            'Google Health could not return any requested data. Check permissions and try again.',
          )
        if (sessions.get(id)?.connectionId !== connectionId) {
          throw new HttpError(409, 'The Fitbit connection changed. Sync again.')
        }
        return json(res, 200, { ...snapshot, connectionId })
      }
      if (req.method === 'POST' && url.pathname === '/api/coach/explain') {
        const { provider, consent, summary, connectionId } =
          (await body(req)) ?? {}
        if (consent !== true)
          throw new HttpError(
            400,
            'Confirm sharing before using a cloud model.',
          )
        if (!['gemini', 'claude'].includes(provider) || !providers[provider])
          throw new HttpError(400, 'Model is not configured.')
        if (
          connectionId !== undefined &&
          (typeof connectionId !== 'string' ||
            sessions.get(id)?.connectionId !== connectionId)
        ) {
          throw new HttpError(409, 'The Fitbit connection changed. Sync again.')
        }
        const explanation = await explain(provider, modelSummary(summary))
        if (
          connectionId !== undefined &&
          sessions.get(id)?.connectionId !== connectionId
        ) {
          throw new HttpError(409, 'The Fitbit connection changed. Sync again.')
        }
        return json(res, 200, { explanation })
      }
      return json(res, 404, { error: 'Endpoint not found.' })
    } catch (error) {
      const status =
        error instanceof HttpError && error.status < 500 ? error.status : 502
      return json(res, status, {
        error:
          error instanceof HttpError
            ? error.message
            : 'The request failed. Please try again.',
      })
    }
  }
}
