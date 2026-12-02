export const goals = [
  'Hypertrophy',
  'Strength',
  'Functional Fitness',
  'Explosive Power',
  'Hybrid Training',
] as const
export const equipment = [
  'Dumbbells',
  'Barbell',
  'Squat Rack',
  'Bench',
  'Cable Machine',
  'Resistance Bands',
  'Kettlebells',
  'Pull-up Bar',
  'Cardio Equipment',
] as const
export type Goal = (typeof goals)[number]
export type Equipment = (typeof equipment)[number]
export type Profile = {
  goal: Goal
  secondary: Goal | ''
  experience: 'Beginner' | 'Intermediate' | 'Advanced'
  days: number
  minutes: number
  equipment: Equipment[]
  avoid: string
  preferences: string
}
type Pattern = 'squat' | 'hinge' | 'push' | 'pull' | 'core' | 'power'
type Movement = {
  name: string
  pattern: Pattern
  relatedPattern?: Pattern
  gear: Equipment[]
  muscles: string
  instructions: string[]
  mistake: string
  timed?: boolean
}
export const movements: Movement[] = [
  {
    name: 'Goblet Squat',
    pattern: 'squat',
    gear: ['Dumbbells'],
    muscles: 'Quads, glutes',
    instructions: [
      'Hold a dumbbell close to your chest.',
      'Bend your hips and knees to squat within a comfortable range.',
      'Press through your whole foot to stand.',
    ],
    mistake: 'Letting your heels lift.',
  },
  {
    name: 'Barbell Back Squat',
    pattern: 'squat',
    gear: ['Barbell', 'Squat Rack'],
    muscles: 'Quads, glutes',
    instructions: [
      'Set the rack safeties and brace under the bar.',
      'Sit between your hips with your feet planted.',
      'Stand smoothly and return the bar to the rack.',
    ],
    mistake: 'Rushing the descent.',
  },
  {
    name: 'Kettlebell Goblet Squat',
    pattern: 'squat',
    gear: ['Kettlebells'],
    muscles: 'Quads, glutes',
    instructions: [
      'Hold the bell at chest height.',
      'Lower with your knees tracking over your toes.',
      'Drive through the floor to stand.',
    ],
    mistake: 'Allowing the bell to drift forward.',
  },
  {
    name: 'Bodyweight Squat',
    pattern: 'squat',
    gear: [],
    muscles: 'Quads, glutes',
    instructions: [
      'Stand with feet about shoulder-width apart.',
      'Lower your hips and bend your knees.',
      'Press through your feet to stand.',
    ],
    mistake: 'Letting your knees collapse inward.',
  },
  {
    name: 'Dumbbell Romanian Deadlift',
    pattern: 'hinge',
    gear: ['Dumbbells'],
    muscles: 'Hamstrings, glutes',
    instructions: [
      'Hold the dumbbells in front of your thighs.',
      'Push your hips back with a soft bend in your knees.',
      'Stand tall when you feel a stretch in your hamstrings.',
    ],
    mistake: 'Reaching past your controlled range.',
  },
  {
    name: 'Barbell Romanian Deadlift',
    pattern: 'hinge',
    gear: ['Barbell'],
    muscles: 'Hamstrings, glutes',
    instructions: [
      'Hold the bar close to your legs.',
      'Brace and hinge at the hips.',
      'Drive your hips forward to stand.',
    ],
    mistake: 'Letting the bar drift away from your legs.',
  },
  {
    name: 'Glute Bridge',
    pattern: 'hinge',
    gear: [],
    muscles: 'Glutes, hamstrings',
    instructions: [
      'Lie on your back with knees bent and feet flat.',
      'Push through your heels to lift your hips.',
      'Pause briefly and lower under control.',
    ],
    mistake: 'Arching your lower back at the top.',
  },
  {
    name: 'Dumbbell Bench Press',
    pattern: 'push',
    gear: ['Dumbbells', 'Bench'],
    muscles: 'Chest, triceps',
    instructions: [
      'Plant both feet and start with dumbbells above your chest.',
      'Lower slowly with elbows angled toward your sides.',
      'Press both dumbbells up smoothly.',
    ],
    mistake: 'Flaring the elbows straight out.',
  },
  {
    name: 'Dumbbell Floor Press',
    pattern: 'push',
    gear: ['Dumbbells'],
    muscles: 'Chest, triceps',
    instructions: [
      'Lie on your back with knees bent.',
      'Lower until your upper arms gently touch the floor.',
      'Press up with wrists stacked over elbows.',
    ],
    mistake: 'Bouncing your elbows off the floor.',
  },
  {
    name: 'Knee Push-up',
    pattern: 'push',
    gear: [],
    muscles: 'Chest, triceps',
    instructions: [
      'Set your hands below your shoulders with knees on the floor.',
      'Keep a straight line from shoulders to knees as you lower.',
      'Press back up while keeping your trunk steady.',
    ],
    mistake: 'Letting your hips sag.',
  },
  {
    name: 'Dumbbell Row',
    pattern: 'pull',
    gear: ['Dumbbells'],
    muscles: 'Lats, upper back',
    instructions: [
      'Hinge at the hips with a flat back.',
      'Pull the weights toward your ribs.',
      'Lower under control without rocking.',
    ],
    mistake: 'Using momentum from your torso.',
  },
  {
    name: 'Cable Row',
    pattern: 'pull',
    gear: ['Cable Machine'],
    muscles: 'Lats, upper back',
    instructions: [
      'Sit tall with your arms extended.',
      'Guide your elbows back toward your sides.',
      'Return the handle slowly.',
    ],
    mistake: 'Leaning back to finish the pull.',
  },
  {
    name: 'Band Row',
    pattern: 'pull',
    gear: ['Resistance Bands'],
    muscles: 'Lats, upper back',
    instructions: [
      'Check that the band is secured to a stable anchor.',
      'Pull your elbows back with shoulders relaxed.',
      'Return slowly while keeping tension.',
    ],
    mistake: 'Shrugging during the pull.',
  },
  {
    name: 'Pull-up',
    pattern: 'pull',
    gear: ['Pull-up Bar'],
    muscles: 'Lats, biceps',
    instructions: [
      'Grip a secure bar and start with arms extended.',
      'Drive your elbows down to lift yourself.',
      'Lower slowly to the starting position.',
    ],
    mistake: 'Swinging your legs for momentum.',
  },
  {
    name: 'Prone W Raise',
    pattern: 'pull',
    gear: [],
    muscles: 'Upper back, rear shoulders',
    instructions: [
      'Lie face down with elbows bent to form a W.',
      'Lift your arms slightly by drawing your shoulder blades together.',
      'Lower smoothly while keeping your neck relaxed.',
    ],
    mistake: 'Lifting your chest by arching your back.',
  },
  {
    name: 'Dead Bug',
    pattern: 'core',
    gear: [],
    muscles: 'Abdominals',
    instructions: [
      'Lie on your back with arms up and knees bent.',
      'Extend opposite arm and leg while keeping your trunk steady.',
      'Return and switch sides.',
    ],
    mistake: 'Letting your lower back lift.',
  },
  {
    name: 'Forearm Plank',
    pattern: 'core',
    gear: [],
    muscles: 'Abdominals, shoulders',
    timed: true,
    instructions: [
      'Place your elbows under your shoulders.',
      'Brace your trunk and hold a straight line from head to heels.',
      'Breathe steadily throughout the hold.',
    ],
    mistake: 'Holding your breath or dropping your hips.',
  },
  {
    name: 'Snap-down',
    pattern: 'power',
    relatedPattern: 'squat',
    gear: [],
    muscles: 'Quads, calves, glutes',
    instructions: [
      'Stand tall with arms overhead.',
      'Drop quickly into a shallow athletic stance.',
      'Stop with both feet planted, then reset fully.',
    ],
    mistake: 'Allowing your knees to collapse on landing.',
  },
  {
    name: 'Squat Jump',
    pattern: 'power',
    gear: [],
    muscles: 'Quads, calves, glutes',
    instructions: [
      'Lower into a shallow squat.',
      'Jump upward with intent.',
      'Land quietly with soft knees and reset before the next rep.',
    ],
    mistake: 'Starting the next rep before regaining balance.',
  },
]
export type Exercise = Movement & {
  sets: number
  reps: string
  rest: number
  rpe: number
}
export type Workout = {
  coachAdjusted?: boolean
  id: string
  day: string
  title: string
  minutes: number
  exercises: Exercise[]
}
export type Plan = { id: string; profile: Profile; weeks: Workout[][] }

export const weekFocus = [
  'Establish your baseline',
  'Build momentum',
  'Progress with control',
  'Recover and review',
]
const schedules = [
  ['Monday', 'Thursday'],
  ['Monday', 'Wednesday', 'Friday'],
  ['Monday', 'Tuesday', 'Thursday', 'Saturday'],
  ['Monday', 'Tuesday', 'Thursday', 'Friday', 'Saturday'],
  ['Monday', 'Tuesday', 'Wednesday', 'Friday', 'Saturday', 'Sunday'],
]
const upper: Pattern[] = ['push', 'pull', 'core']
const lower: Pattern[] = ['squat', 'hinge', 'core']
const full: Pattern[] = ['squat', 'push', 'hinge', 'pull', 'core']
const splits = [
  [
    ['Full Body A', full],
    ['Full Body B', full],
  ],
  [
    ['Upper Body', upper],
    ['Lower Body', lower],
    ['Full Body', full],
  ],
  [
    ['Upper Body A', upper],
    ['Lower Body A', lower],
    ['Upper Body B', upper],
    ['Lower Body B', lower],
  ],
  [
    ['Upper Body A', upper],
    ['Lower Body A', lower],
    ['Upper Body B', upper],
    ['Lower Body B', lower],
    ['Core & Control', ['core']],
  ],
  [
    ['Upper Body A', upper],
    ['Lower Body A', lower],
    ['Core & Control', ['core']],
    ['Upper Body B', upper],
    ['Lower Body B', lower],
    ['Core & Control', ['core']],
  ],
] satisfies [string, Pattern[]][][]

export function available(profile: Profile) {
  const avoid = profile.avoid
    .toLowerCase()
    .split(/[,;\n]/)
    .map((word) => word.trim())
    .filter(Boolean)
  return movements.filter(
    (move) =>
      move.gear.every((gear) => profile.equipment.includes(gear)) &&
      !avoid.some(
        (word) =>
          move.name.toLowerCase().includes(word) ||
          move.pattern === word ||
          move.relatedPattern === word,
      ) &&
      !(
        profile.experience === 'Beginner' &&
        ['Pull-up', 'Squat Jump'].includes(move.name)
      ),
  )
}

export function generatePlan(profile: Profile): Plan {
  const pool = available(profile)
  const id = crypto.randomUUID()
  const split = splits[profile.days - 2]
  const sessionGoals = split.map((_, day) =>
    profile.secondary && day % 2 === 1 ? profile.secondary : profile.goal,
  )
  if (profile.goal === 'Explosive Power' && profile.secondary) {
    const firstLowerDay = split.findIndex(([, patterns]) =>
      patterns.includes('squat'),
    )
    if (sessionGoals[firstLowerDay] !== profile.goal) {
      sessionGoals[firstLowerDay] = profile.goal
      sessionGoals[0] = profile.secondary
    }
  }
  const weeks = weekFocus.map((_, week) =>
    split.map(([title, patterns], day) => {
      const goal = sessionGoals[day]
      const order: Pattern[] =
        goal === 'Explosive Power' && patterns.includes('squat')
          ? ['power', ...patterns]
          : patterns
      const exercises = order
        .slice(0, profile.minutes === 30 ? 4 : 6)
        .flatMap((pattern) => {
          const candidates = pool.filter((move) => move.pattern === pattern)
          const preferred = candidates.find((move) =>
            profile.preferences.toLowerCase().includes(move.name.toLowerCase()),
          )
          const loaded = candidates.filter((move) => move.gear.length)
          const choices = loaded.length ? loaded : candidates
          const move = preferred ?? choices[day % choices.length]
          if (!move) return []
          const power = pattern === 'power'
          const strength =
            goal === 'Strength' && move.gear.length > 0 && pattern !== 'core'
          const base =
            profile.experience === 'Beginner' || profile.minutes === 30 ? 2 : 3
          const sets =
            week === 3
              ? Math.max(1, base - 1)
              : base + Number(week === 2 && profile.minutes >= 60 && !power)
          const reps = move.timed
            ? '20–30 sec'
            : power
              ? '3'
              : strength
                ? '5–6'
                : goal === 'Hypertrophy'
                  ? week === 2
                    ? '10–12'
                    : '8–10'
                  : '8–10'
          return [
            {
              ...move,
              sets,
              reps,
              rest: power || strength ? 120 : 60,
              rpe: week === 3 ? 6 : [6, 7, 8][week],
            },
          ]
        })
      return {
        id: `w${week + 1}-d${day + 1}`,
        day: schedules[profile.days - 2][day],
        title,
        minutes: profile.minutes,
        exercises,
      }
    }),
  )
  if (weeks.some((week) => week.some((workout) => !workout.exercises.length))) {
    throw new Error(
      'At least one session has no matching exercises. Try adjusting your movement exclusions or training frequency.',
    )
  }
  return { id, profile, weeks }
}
