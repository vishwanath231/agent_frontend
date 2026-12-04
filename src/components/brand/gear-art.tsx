// Generic engineering line art from the shared design system (no logo or text), used on the sign-in brand panel.
const PITCH_PER_TOOTH = 237 / 24
const ADDENDUM = 13

type Gear = { teeth: number; cx: number; cy: number; phase: number }

/** The pitch radius of a gear with `teeth` teeth; every gear shares one tooth size. */
function pitchOf(teeth: number) {
  return teeth * PITCH_PER_TOOTH
}

/** `value` wrapped into `[0, size)`, also for negative values. */
function wrap(value: number, size: number) {
  return ((value % size) + size) % size
}

/**
 * A gear that meshes with `parent`. It sits on the line from the parent's
 * centre at `direction` (degrees), at the distance where the pitch circles
 * touch. The parent must have a tooth centred on that line, and the new gear
 * is turned so one of its gaps faces that tooth, so the two interlock.
 */
function meshing(parent: Gear, direction: number, teeth: number): Gear {
  const angle = (direction * Math.PI) / 180
  const distance = pitchOf(parent.teeth) + pitchOf(teeth)
  const step = 360 / teeth
  return {
    teeth,
    cx: parent.cx + distance * Math.cos(angle),
    cy: parent.cy + distance * Math.sin(angle),
    phase: wrap(direction + 180 - step / 2, step),
  }
}

const BIG: Gear = { teeth: 24, cx: 0, cy: 0, phase: 0 }
const GEARS: Gear[] = [BIG, meshing(BIG, 225, 12), meshing(BIG, 165, 16)]

/** A point at `radius` and `angle` (radians) around the centre `(cx, cy)`. */
function point(cx: number, cy: number, radius: number, angle: number) {
  return `${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`
}

/**
 * The outline of a gear: each tooth is a trapezoid from the root circle to
 * the tip circle, joined to the next by an arc on the root circle.
 */
function outline({ teeth, cx, cy, phase }: Gear) {
  const outer = pitchOf(teeth) + ADDENDUM
  const root = pitchOf(teeth) - ADDENDUM
  const step = (2 * Math.PI) / teeth
  const start = (phase * Math.PI) / 180
  const parts: string[] = []
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const centre = start + tooth * step
    const rise = point(cx, cy, root, centre - 0.3 * step)
    const tipA = point(cx, cy, outer, centre - 0.16 * step)
    const tipB = point(cx, cy, outer, centre + 0.16 * step)
    const fall = point(cx, cy, root, centre + 0.3 * step)
    const next = point(cx, cy, root, centre + 0.7 * step)
    parts.push(
      `${tooth === 0 ? "M" : "L"} ${rise} L ${tipA} L ${tipB} L ${fall} A ${root} ${root} 0 0 1 ${next}`
    )
  }
  return `${parts.join(" ")} Z`
}

/** Six spokes between a gear's hub circle and its inner rim. */
function spokes(cx: number, cy: number, hub: number, rim: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (i * Math.PI) / 3
    return `M ${point(cx, cy, hub, angle)} L ${point(cx, cy, rim, angle)}`
  }).join(" ")
}

/**
 * Three gears meshing in a row, drawn as thin outlines for the corner of a
 * blue panel (the sign-in brand panel and the sidebar). Tooth size, spacing
 * and the turn of each gear are computed so the teeth of neighbours fall
 * exactly in each other's gaps. Static.
 */
export function GearArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="-560 -400 810 680"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {GEARS.map((gear) => {
          const root = pitchOf(gear.teeth) - ADDENDUM
          return (
            <g key={gear.teeth}>
              <path d={outline(gear)} fill="currentColor" fillOpacity="0.04" />
              <circle cx={gear.cx} cy={gear.cy} r={root * 0.7} />
              <circle cx={gear.cx} cy={gear.cy} r={root * 0.22} />
              <path d={spokes(gear.cx, gear.cy, root * 0.22, root * 0.7)} />
            </g>
          )
        })}
      </g>
    </svg>
  )
}
