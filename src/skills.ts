// Skill profiles belong to the club and squad slot. Home/away, difficulty and new matches never reroll them.
export const attributes = ['speed', 'aim', 'stamina', 'passing', 'fantasy'] as const
export const roles = ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST']
export type Skills = Record<(typeof attributes)[number], number>

const baseline = [
  [58, 42, 74, 78, 43],
  [81, 58, 87, 72, 61],
  [66, 55, 84, 71, 48],
  [69, 53, 78, 75, 56],
  [83, 60, 90, 74, 62],
  [72, 66, 90, 86, 66],
  [78, 74, 85, 91, 79],
  [80, 80, 73, 88, 87],
  [92, 78, 80, 77, 85],
  [89, 83, 77, 77, 86],
  [81, 92, 72, 70, 82],
]
// Each club has a playing style, with room for individual specialists.
const clubs = [
  [4, 0, -1, -2, 0],
  [0, 4, 0, -1, -2],
  [-2, 1, -1, 5, 0],
  [-1, 0, 6, 0, -2],
  [1, -2, 3, 2, -1],
  [0, 0, -2, -2, 7],
  [2, -2, 0, 3, 1],
  [-1, 2, 1, -2, 4],
]
const squads = clubs.map((bias, club) =>
  baseline.map((row, i) => {
    let seed = (137 + club * 181 + i * 47) * 1607
    const values = row.map((base, j) => {
      seed = (seed * 48271) % 2147483647
      return Math.max(35, Math.min(99, base + bias[j] + Math.floor((seed / 2147483647) * 19) - 9))
    })
    const [speed, aim, stamina, passing, fantasy] = values
    return { speed, aim, stamina, passing, fantasy }
  }),
)
export const ratings = (club: number, i: number): Readonly<Skills> => squads[club][i]

export type Finish = 'Header' | 'Flying header' | 'Volley' | 'Scorpion' | 'Rabona' | 'Bicycle kick'
export type SkillMove = Finish | 'Roulette' | 'No-look pass' | 'Rabona cross' | 'Heel flick' | 'Flick up'

// Height, direction of service and the player's imagination determine a first-time finish.
export function technique(
  height: number,
  cutback: boolean,
  across: boolean,
  flair: number,
  roll: number,
  fantasy = false,
  backToGoal = false,
): Finish | null {
  const daring = fantasy || roll < Math.max(0, (flair - 53) / 50)
  if (height >= 1.44 && daring && backToGoal) return 'Bicycle kick'
  if (height >= 1.44) return daring && cutback ? 'Scorpion' : 'Header'
  if (height >= 0.86 && daring && !cutback) return 'Flying header'
  if (height >= 0.5) return 'Volley'
  return (across || fantasy) && daring ? 'Rabona' : null
}
