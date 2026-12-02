import { useEffect, useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Dumbbell,
  Flame,
  LayoutGrid,
  Sparkles,
  ListChecks,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react'
import { createRoot } from 'react-dom/client'
import {
  available,
  equipment,
  generatePlan,
  goals,
  weekFocus,
  type Exercise,
  type Goal,
  type Plan,
  type Profile,
} from './plan'
import { Coach } from './CoachPanel'
import { connectionEventKey, type Snapshot } from './coach'
import './style.css'

type Effort = 'easy' | 'moderate' | 'hard'
type Log = { sets: boolean[][]; completed?: string; effort?: Effort }
type Saved = { plan: Plan | null; logs: Record<string, Log> }
type View = 'builder' | 'plan' | 'workout' | 'progress' | 'coach'
const storageKey = 'fitcycle-v1'
const defaults: Profile = {
  goal: 'Hypertrophy',
  secondary: '',
  experience: 'Beginner',
  days: 3,
  minutes: 45,
  equipment: ['Dumbbells'],
  avoid: '',
  preferences: '',
}
const goalCopy = [
  'Build muscle',
  'Get stronger',
  'Move better',
  'Develop speed',
  'Combine goals',
]
const goalIcons = [Dumbbell, Target, Activity, Zap, TrendingUp]
const blank: Saved = { plan: null, logs: {} }
function load(): Saved {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? 'null') ?? blank
  } catch {
    return blank
  }
}

function App() {
  const [saved, setSaved] = useState(load)
  const [view, setView] = useState<View>(() =>
    new URLSearchParams(location.search).has('health')
      ? 'coach'
      : load().plan
        ? 'plan'
        : 'builder',
  )
  const [profile, setProfile] = useState(() => load().plan?.profile ?? defaults)
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [connectionEpoch, setConnectionEpoch] = useState(0)
  const [week, setWeek] = useState(0)
  const [day, setDay] = useState(0)
  const [exercise, setExercise] = useState<number | null>(null)
  const [swap, setSwap] = useState(false)
  const [error, setError] = useState('')
  const [storageError, setStorageError] = useState(false)
  const plan = saved.plan
  const workout = plan?.weeks[week][day]
  const log = workout ? saved.logs[workout.id] : undefined
  const all = plan?.weeks.flat() ?? []
  const finished = all.filter((session) => saved.logs[session.id]?.completed)
  const nextWorkout = all.find((session) => !saved.logs[session.id]?.completed)
  const recent = finished
    .map((session) => saved.logs[session.id])
    .filter(
      (entry) => Date.now() - Date.parse(entry.completed!) <= 7 * 86400000,
    )
    .sort((a, b) => b.completed!.localeCompare(a.completed!))
  const percent = all.length
    ? Math.round((100 * finished.length) / all.length)
    : 0
  const doneSets = log?.sets.flat().filter(Boolean).length ?? 0
  const totalSets =
    workout?.exercises.reduce((sum, item) => sum + item.sets, 0) ?? 0

  useEffect(() => {
    function synchronize(event: StorageEvent) {
      if (
        event.storageArea === localStorage &&
        (event.key === connectionEventKey || event.key === null)
      ) {
        setSnapshot(undefined)
        setConnectionEpoch((value) => value + 1)
      }
      if (
        event.storageArea !== localStorage ||
        (event.key !== storageKey && event.key !== null)
      )
        return
      const current = load()
      setSaved(current)
      if (current.plan?.id !== plan?.id) {
        setProfile(current.plan?.profile ?? defaults)
        setWeek(0)
        setDay(0)
        setExercise(null)
        setSwap(false)
        setView(current.plan ? 'plan' : 'builder')
      }
    }
    window.addEventListener('storage', synchronize)
    return () => window.removeEventListener('storage', synchronize)
  }, [plan?.id])

  function persist(next: Saved) {
    setSaved(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }
  function navigate(next: View) {
    setView(next)
    window.scrollTo(0, 0)
  }
  function makePlan(event?: FormEvent) {
    event?.preventDefault()
    try {
      const next = generatePlan(profile)
      if (
        (plan || load().plan) &&
        !window.confirm(
          'Start a new plan? This will replace your current plan and training history on this device.',
        )
      )
        return
      persist({ plan: next, logs: {} })
      setWeek(0)
      setDay(0)
      setError('')
      navigate('plan')
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not create your plan.',
      )
    }
  }
  function openDay(index: number) {
    setDay(index)
    setExercise(null)
    setSwap(false)
    navigate('workout')
  }
  function updateLog(index?: number, set?: number) {
    const current = storageError ? saved : load()
    const currentWorkout = current.plan?.weeks[week][day]
    if (!workout || current.plan?.id !== plan?.id || !currentWorkout) return
    if (
      index !== undefined &&
      (currentWorkout.exercises[index].name !== workout.exercises[index].name ||
        currentWorkout.exercises[index].sets !== workout.exercises[index].sets)
    )
      return
    const currentLog = current.logs[workout.id]
    const sets = currentWorkout.exercises.map((item, row) =>
      Array.from({ length: item.sets }, (_, col) => {
        const existing = currentLog?.sets[row]?.[col] ?? false
        if (row !== index) return existing
        return set === undefined
          ? true
          : col === set
            ? !log?.sets[row]?.[col]
            : existing
      }),
    )
    const allSetsDone = sets.every((row) => row.every(Boolean))
    let completed = allSetsDone ? currentLog?.completed : undefined
    if (allSetsDone && index === undefined && completed === log?.completed) {
      completed = completed ? undefined : new Date().toISOString()
    }
    persist({
      ...current,
      logs: {
        ...current.logs,
        [workout.id]: {
          sets,
          completed,
          effort: completed ? currentLog?.effort : undefined,
        },
      },
    })
  }
  function replace(index: number, replacement: Exercise) {
    const current = storageError ? saved : load()
    const currentPlan = current.plan
    if (!currentPlan || currentPlan.id !== plan?.id || !workout) return
    const currentWorkout = currentPlan.weeks[week][day]
    if (
      currentWorkout.exercises[index].name !== workout.exercises[index].name ||
      currentWorkout.exercises[index].sets !== workout.exercises[index].sets
    )
      return
    const currentLog = current.logs[workout.id]
    const weeks = currentPlan.weeks.map((sessions, currentWeek) =>
      currentWeek === week
        ? sessions.map((session) =>
            session.id === workout.id
              ? {
                  ...session,
                  exercises: session.exercises.map((item, row) =>
                    row === index ? replacement : item,
                  ),
                }
              : session,
          )
        : sessions,
    )
    const sets = currentWorkout.exercises.map((item, row) =>
      Array.from(
        { length: item.sets },
        (_, col) => row !== index && Boolean(currentLog?.sets[row]?.[col]),
      ),
    )
    persist({
      plan: { ...currentPlan, weeks },
      logs: { ...current.logs, [workout.id]: { sets } },
    })
    setSwap(false)
  }

  function recordEffort(effort: Effort | undefined) {
    const current = storageError ? saved : load()
    if (!workout || current.plan?.id !== plan?.id) return
    const entry = current.logs[workout.id]
    if (!entry?.completed) return
    persist({
      ...current,
      logs: { ...current.logs, [workout.id]: { ...entry, effort } },
    })
  }

  function openNext(workoutId: string) {
    const targetWeek =
      plan?.weeks.findIndex((sessions) =>
        sessions.some((session) => session.id === workoutId),
      ) ?? -1
    if (!plan || targetWeek < 0) return
    setWeek(targetWeek)
    openDay(
      plan.weeks[targetWeek].findIndex((session) => session.id === workoutId),
    )
  }

  function applyCoach(workoutId: string, exerciseIndex: number) {
    const current = storageError ? saved : load()
    if (!current.plan || current.plan.id !== plan?.id) return false
    const target = current.plan.weeks
      .flat()
      .find((session) => !current.logs[session.id]?.completed)
    const exercise = target?.exercises[exerciseIndex]
    const original = nextWorkout?.exercises[exerciseIndex]
    if (
      !target ||
      target.id !== workoutId ||
      target.coachAdjusted ||
      !exercise ||
      exercise.name !== original?.name ||
      exercise.sets !== original.sets ||
      exercise.sets < 2 ||
      current.logs[workoutId]?.sets.flat().some(Boolean)
    )
      return false
    const weeks = current.plan.weeks.map((sessions) =>
      sessions.map((session) =>
        session.id === workoutId
          ? {
              ...session,
              coachAdjusted: true,
              exercises: session.exercises.map((item, index) =>
                index === exerciseIndex
                  ? { ...item, sets: item.sets - 1 }
                  : item,
              ),
            }
          : session,
      ),
    )
    const logs = { ...current.logs }
    delete logs[workoutId]
    persist({ plan: { ...current.plan, weeks }, logs })
    return true
  }

  return (
    <>
      <header className="topbar">
        <div className="navwrap">
          <button
            className="brand"
            onClick={() => navigate(plan ? 'plan' : 'builder')}
          >
            <span>
              <Activity size={20} />
            </span>{' '}
            FitCycle
          </button>
          <nav aria-label="Main navigation">
            <button
              className={view === 'builder' ? 'active' : ''}
              onClick={() => navigate('builder')}
            >
              <LayoutGrid size={16} /> <span>Plan builder</span>
            </button>
            <button
              className={view === 'plan' || view === 'workout' ? 'active' : ''}
              disabled={!plan}
              onClick={() => navigate('plan')}
            >
              <CalendarDays size={16} /> <span>My plan</span>
            </button>
            <button
              className={view === 'progress' ? 'active' : ''}
              disabled={!plan}
              onClick={() => navigate('progress')}
            >
              <TrendingUp size={16} /> <span>Progress</span>
            </button>
            <button
              className={view === 'coach' ? 'active' : ''}
              onClick={() => navigate('coach')}
            >
              <Sparkles size={16} /> <span>Coach</span>
            </button>
          </nav>
        </div>
      </header>
      <main>
        {storageError && (
          <p role="alert" className="error">
            Browser storage is unavailable. Changes may disappear when you close
            or refresh this page.
          </p>
        )}
        {view === 'coach' && (
          <Coach
            workout={nextWorkout}
            snapshot={snapshot}
            setSnapshot={setSnapshot}
            connectionEpoch={connectionEpoch}
            eligibility={Boolean(
              nextWorkout &&
              !nextWorkout.coachAdjusted &&
              !saved.logs[nextWorkout.id]?.sets.flat().some(Boolean),
            )}
            recentSessions={recent.length}
            hard={recent[0]?.effort === 'hard'}
            onApply={applyCoach}
            onOpen={() => {
              if (nextWorkout) openNext(nextWorkout.id)
            }}
          />
        )}
        {view === 'builder' && (
          <>
            <section className="hero">
              <p className="eyebrow">
                <span /> WORKOUT PLANNER
              </p>
              <h1>
                Build your
                <br />
                <em>training cycle.</em>
              </h1>
              <p>
                Turn your goals, equipment, and schedule into a personalized
                four-week workout plan.
              </p>
              <a href="#builder" className="hero-link">
                Set up your plan <ArrowDown size={15} />
              </a>
            </section>
            <div className="layout" id="builder">
              <form onSubmit={makePlan} className="stack">
                <section className="panel">
                  <h2>
                    <Target /> Training goal
                  </h2>
                  <p className="muted">What do you want to work on first?</p>
                  <div
                    className="goal-grid"
                    role="group"
                    aria-label="Primary goal"
                  >
                    {goals.map((goal, index) => {
                      const Icon = goalIcons[index]
                      return (
                        <button
                          key={goal}
                          type="button"
                          aria-pressed={profile.goal === goal}
                          className="choice goal"
                          onClick={() =>
                            setProfile({
                              ...profile,
                              goal,
                              secondary:
                                profile.secondary === goal
                                  ? ''
                                  : profile.secondary,
                            })
                          }
                        >
                          <Icon size={20} />
                          <strong>{goal}</strong>
                          <small>{goalCopy[index]}</small>
                        </button>
                      )
                    })}
                  </div>
                  <label className="field">
                    Secondary goal <span>(optional)</span>
                    <select
                      value={profile.secondary}
                      onChange={(event) =>
                        setProfile({
                          ...profile,
                          secondary: event.target.value as Goal | '',
                        })
                      }
                    >
                      <option value="">None</option>
                      {goals
                        .filter((goal) => goal !== profile.goal)
                        .map((goal) => (
                          <option key={goal}>{goal}</option>
                        ))}
                    </select>
                  </label>
                </section>
                <section className="panel">
                  <h2>
                    <CalendarDays /> Training schedule
                  </h2>
                  <div className="fields">
                    <label className="field">
                      Experience
                      <select
                        value={profile.experience}
                        onChange={(event) =>
                          setProfile({
                            ...profile,
                            experience: event.target
                              .value as Profile['experience'],
                          })
                        }
                      >
                        {['Beginner', 'Intermediate', 'Advanced'].map(
                          (level) => (
                            <option key={level}>{level}</option>
                          ),
                        )}
                      </select>
                    </label>
                    <label className="field">
                      Days per week
                      <select
                        value={profile.days}
                        onChange={(event) =>
                          setProfile({
                            ...profile,
                            days: Number(event.target.value),
                          })
                        }
                      >
                        {[2, 3, 4, 5, 6].map((value) => (
                          <option key={value}>{value}</option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      Session length
                      <select
                        value={profile.minutes}
                        onChange={(event) =>
                          setProfile({
                            ...profile,
                            minutes: Number(event.target.value),
                          })
                        }
                      >
                        {[30, 45, 60, 90].map((value) => (
                          <option key={value} value={value}>
                            {value} min
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </section>
                <section className="panel">
                  <h2>
                    <Dumbbell /> Available equipment
                  </h2>
                  <p className="muted">Select everything you can train with.</p>
                  <div
                    className="chips"
                    role="group"
                    aria-label="Available equipment"
                  >
                    {equipment.map((gear) => {
                      const selected = profile.equipment.includes(gear)
                      return (
                        <button
                          type="button"
                          key={gear}
                          aria-pressed={selected}
                          className="choice chip"
                          onClick={() =>
                            setProfile({
                              ...profile,
                              equipment: selected
                                ? profile.equipment.filter(
                                    (item) => item !== gear,
                                  )
                                : [...profile.equipment, gear],
                            })
                          }
                        >
                          {selected && <Check size={14} />} {gear}
                        </button>
                      )
                    })}
                    <button
                      type="button"
                      className="choice chip"
                      aria-pressed={!profile.equipment.length}
                      onClick={() => setProfile({ ...profile, equipment: [] })}
                    >
                      Bodyweight Only
                    </button>
                  </div>
                </section>
                <section className="panel">
                  <h2>
                    <ListChecks /> Movement preferences
                  </h2>
                  <label className="field">
                    Movements to exclude <span>(optional)</span>
                    <input
                      value={profile.avoid}
                      placeholder="e.g. squat, push-up"
                      onChange={(event) =>
                        setProfile({ ...profile, avoid: event.target.value })
                      }
                    />
                    <small>
                      Separate movement names or patterns with commas.
                    </small>
                  </label>
                  <label className="field">
                    Preferred exercise <span>(optional)</span>
                    <input
                      value={profile.preferences}
                      placeholder="e.g. Dumbbell Row"
                      onChange={(event) =>
                        setProfile({
                          ...profile,
                          preferences: event.target.value,
                        })
                      }
                    />
                  </label>
                </section>
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
                <button className="primary generate">
                  Generate my plan <ArrowRight size={19} />
                </button>
              </form>
              <aside className="panel summary">
                <h2>Your cycle</h2>
                <div className="big">
                  04 <span>WEEKS</span>
                </div>
                <dl>
                  <div>
                    <dt>Primary goal</dt>
                    <dd>{profile.goal}</dd>
                  </div>
                  <div>
                    <dt>Training sessions</dt>
                    <dd>{profile.days * 4}</dd>
                  </div>
                  <div>
                    <dt>Session limit</dt>
                    <dd>{profile.minutes} min</dd>
                  </div>
                </dl>
                <p className="muted">
                  Plans use the local exercise library and are saved in this
                  browser.
                </p>
              </aside>
            </div>
          </>
        )}
        {view === 'plan' && plan && (
          <>
            <section className="pageintro">
              <p className="eyebrow">
                <span /> FOUR-WEEK PROGRAM
              </p>
              <h1>
                {plan.profile.goal} <em>Cycle</em>
              </h1>
              <p>
                {plan.profile.days} days per week · Up to {plan.profile.minutes}{' '}
                min per session
                {plan.profile.secondary &&
                  ` · Secondary goal: ${plan.profile.secondary}`}
              </p>
            </section>
            <div className="layout">
              <section className="stack">
                <div className="weeks" aria-label="Choose training week">
                  {weekFocus.map((_, index) => (
                    <button
                      key={index}
                      className="choice"
                      aria-pressed={week === index}
                      onClick={() => setWeek(index)}
                    >
                      Week {index + 1}
                    </button>
                  ))}
                </div>
                <h2>{weekFocus[week]}</h2>
                {plan.weeks[week].map((session, index) => (
                  <button
                    key={session.id}
                    className="session"
                    onClick={() => openDay(index)}
                  >
                    <span className="session-icon">
                      {saved.logs[session.id]?.completed ? (
                        <Check />
                      ) : (
                        <Dumbbell />
                      )}
                    </span>
                    <span>
                      <small>
                        {session.day}
                        {saved.logs[session.id]?.completed && ' · Completed'}
                      </small>
                      <strong>{session.title}</strong>
                      <small>
                        {session.exercises.length} exercises · up to{' '}
                        {session.minutes} min
                      </small>
                    </span>
                    <ArrowRight size={19} />
                  </button>
                ))}
              </section>
              <aside className="panel summary">
                <h2>Program progress</h2>
                <div className="big">
                  {percent}
                  <span>%</span>
                </div>
                <progress value={percent} max={100} />
                <p className="muted">
                  {finished.length} of {all.length} sessions completed
                </p>
                <button
                  className="secondary"
                  onClick={() => navigate('progress')}
                >
                  View progress <ArrowRight size={16} />
                </button>
              </aside>
            </div>
          </>
        )}
        {view === 'workout' && workout && plan && (
          <>
            <button className="back" onClick={() => navigate('plan')}>
              <ArrowLeft size={17} /> Back to plan
            </button>
            <section className="pageintro narrow">
              <p className="eyebrow">
                <span /> WEEK {week + 1} · {workout.day.toUpperCase()}
              </p>
              <h1>{workout.title}</h1>
              <p>
                <Clock3 size={16} /> Up to {workout.minutes} min · {doneSets} /{' '}
                {totalSets} sets complete
              </p>
              <progress value={doneSets} max={totalSets} />
            </section>
            <div className="stack narrow">
              <section className="panel warmup">
                <h2>
                  <Flame /> Warm-up
                </h2>
                <p className="muted">
                  Spend 5 minutes moving at an easy pace, then rehearse your
                  first exercise with a lighter load or a smaller range of
                  motion.
                </p>
              </section>
              <h2>Exercises</h2>
              {workout.exercises.map((item, index) => {
                const open = exercise === index
                const complete = log?.sets[index]?.every(Boolean)
                const alternatives = available(plan.profile).filter(
                  (move) =>
                    move.pattern === item.pattern && move.name !== item.name,
                )
                return (
                  <article
                    key={index}
                    className={open ? 'exercise opened' : 'exercise'}
                  >
                    <h3>
                      <button
                        className="exercise-toggle"
                        aria-expanded={open}
                        aria-controls={`exercise-${index}`}
                        onClick={() => {
                          setExercise(open ? null : index)
                          setSwap(false)
                        }}
                      >
                        <span className="session-icon">
                          {complete ? (
                            <Check size={18} />
                          ) : (
                            <Dumbbell size={18} />
                          )}
                        </span>
                        <span>
                          <strong>{item.name}</strong>
                          <small>
                            {item.sets} × {item.reps}
                          </small>
                        </span>
                        <ChevronDown size={20} />
                      </button>
                    </h3>
                    <div
                      id={`exercise-${index}`}
                      hidden={!open}
                      className="exercise-content"
                    >
                      <div className="chips">
                        <span>{item.rest} sec rest</span>
                        <span>RPE {item.rpe}/10</span>
                        <span>{item.muscles}</span>
                        <span>{item.gear.join(', ') || 'Bodyweight'}</span>
                      </div>
                      <h4>How to perform</h4>
                      <ol>
                        {item.instructions.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ol>
                      <p>
                        <strong>Common mistake</strong> · {item.mistake}
                      </p>
                      <button
                        className="secondary"
                        aria-expanded={swap}
                        onClick={() => setSwap(!swap)}
                      >
                        View alternatives <ChevronDown size={15} />
                      </button>
                      {open && swap && (
                        <div className="alternatives">
                          <p className="muted">
                            If this movement causes pain, stop the movement.
                            Replacing an exercise resets its set records.
                          </p>
                          {alternatives.length ? (
                            alternatives.map((move) => (
                              <button
                                key={move.name}
                                className="secondary"
                                onClick={() =>
                                  replace(index, {
                                    ...move,
                                    sets: item.sets,
                                    reps: move.timed
                                      ? '20–30 sec'
                                      : item.pattern === 'core'
                                        ? '8–10'
                                        : item.reps,
                                    rest: item.rest,
                                    rpe: item.rpe,
                                  })
                                }
                              >
                                {move.name}
                              </button>
                            ))
                          ) : (
                            <p>No compatible alternative in this plan.</p>
                          )}
                        </div>
                      )}
                      <h4>Track sets</h4>
                      <div className="chips">
                        {Array.from({ length: item.sets }, (_, set) => (
                          <button
                            className="choice chip"
                            key={set}
                            aria-pressed={log?.sets[index]?.[set] ?? false}
                            onClick={() => updateLog(index, set)}
                          >
                            {log?.sets[index]?.[set] && <Check size={14} />} Set{' '}
                            {set + 1}
                          </button>
                        ))}
                      </div>
                      <button
                        className="primary next"
                        onClick={() => {
                          updateLog(index)
                          setExercise(
                            index + 1 < workout.exercises.length
                              ? index + 1
                              : null,
                          )
                          setSwap(false)
                        }}
                      >
                        {index + 1 < workout.exercises.length
                          ? 'Complete exercise & next'
                          : 'Complete exercise'}{' '}
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </article>
                )
              })}
              <button
                className="primary"
                disabled={!log?.completed && doneSets !== totalSets}
                onClick={() => updateLog()}
              >
                {log?.completed ? 'Reopen session' : 'Mark session complete'}{' '}
                <Check size={18} />
              </button>
              {log?.completed && (
                <section className="panel">
                  <p role="status" className="muted">
                    Session saved to your history.
                  </p>
                  <label className="field">
                    How hard did it feel?
                    <select
                      value={log.effort ?? ''}
                      onChange={(event) =>
                        recordEffort(
                          (event.target.value || undefined) as
                            Effort | undefined,
                        )
                      }
                    >
                      <option value="">Choose effort (optional)</option>
                      <option value="easy">Easy</option>
                      <option value="moderate">Moderate</option>
                      <option value="hard">Hard</option>
                    </select>
                  </label>
                </section>
              )}
            </div>
          </>
        )}
        {view === 'progress' && plan && (
          <>
            <section className="pageintro">
              <p className="eyebrow">
                <span /> TRAINING HISTORY
              </p>
              <h1>{percent === 100 ? 'Cycle complete.' : 'Your progress.'}</h1>
              <p>{plan.profile.goal} Cycle</p>
            </section>
            <div className="stats">
              {[
                ['Scheduled', all.length],
                ['Completed', finished.length],
                ['Completion', `${percent}%`],
              ].map(([label, value]) => (
                <section className="panel" key={label}>
                  <div className="big">{value}</div>
                  <p className="muted">{label}</p>
                </section>
              ))}
            </div>
            <section className="panel history">
              <h2>Completed sessions</h2>
              {finished.length ? (
                <ul>
                  {[...finished]
                    .sort((a, b) =>
                      saved.logs[b.id].completed!.localeCompare(
                        saved.logs[a.id].completed!,
                      ),
                    )
                    .map((session) => (
                      <li key={session.id}>
                        <span>
                          <Check size={16} /> Week {Number(session.id[1])} ·{' '}
                          {session.title}
                        </span>
                        <time dateTime={saved.logs[session.id].completed}>
                          {new Date(
                            saved.logs[session.id].completed!,
                          ).toLocaleDateString('en-US')}
                        </time>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="muted">
                  Your completed sessions will appear here.
                </p>
              )}
            </section>
            {percent === 100 && (
              <section className="panel history">
                <h2>What’s next?</h2>
                <div className="chips">
                  <button
                    className="secondary"
                    onClick={() => {
                      setProfile(plan.profile)
                      navigate('builder')
                    }}
                  >
                    Repeat or adjust this plan
                  </button>
                  <button
                    className="secondary"
                    onClick={() => {
                      setProfile(defaults)
                      navigate('builder')
                    }}
                  >
                    Choose a new goal
                  </button>
                </div>
                <p className="muted">
                  8–12 week programs are planned for a future release.
                </p>
              </section>
            )}
          </>
        )}
      </main>
      <footer>
        <Activity size={16} /> FitCycle
      </footer>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
