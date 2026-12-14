/**
 * Line diagrams for the how-to-draw-anime guide (app/learn-to-draw-anime): an anime head built up in four steps, and
 * body proportions measured in head-heights. Drawn here as SVG (no traced or third-party art), in currentColor so they
 * follow the theme; guide lines are dashed and muted. Server component, no JS.
 */

const GUIDE = { stroke: "currentColor", strokeOpacity: 0.35, strokeDasharray: "4 4", fill: "none", strokeWidth: 1.5 } as const;
const INK = { stroke: "currentColor", fill: "none", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

// Shared geometry for the head (200 x 240 box): skull circle, jaw to the chin, and the guide lines.
const SKULL = { cx: 100, cy: 95, r: 60 };
const JAW = "M40 100 Q44 162 100 206 Q156 162 160 100";
const TOP = 35, CHIN = 206, EYE = 122, NOSE = 158;

function Skull({ guide = false }: { guide?: boolean }) {
  return (
    <>
      <circle {...SKULL} {...(guide ? GUIDE : INK)} />
      <path d={JAW} {...(guide ? GUIDE : INK)} />
    </>
  );
}

function Guides() {
  return (
    <>
      <line x1={100} y1={TOP - 8} x2={100} y2={CHIN + 8} {...GUIDE} />
      <line x1={30} y1={EYE} x2={170} y2={EYE} {...GUIDE} />
      <line x1={44} y1={NOSE} x2={156} y2={NOSE} {...GUIDE} />
    </>
  );
}

/** One eye: thick upper lash line, lower lid tick, tall iris with pupil and two highlights. `flip` mirrors it. */
function Eye({ x, flip = false }: { x: number; flip?: boolean }) {
  const s = flip ? -1 : 1;
  return (
    <g transform={`translate(${x} ${EYE}) scale(${s} 1)`}>
      <path d="M-17 -8 Q-2 -17 16 -10" {...INK} strokeWidth={4.5} />
      <path d="M-10 13 Q0 15 10 12" {...INK} strokeWidth={1.8} />
      <ellipse cx={1} cy={2} rx={9} ry={12} fill="currentColor" fillOpacity={0.85} />
      <ellipse cx={1} cy={4} rx={4.5} ry={6.5} fill="currentColor" />
      <circle cx={-3} cy={-3} r={3.2} fill="var(--color-card)" />
      <circle cx={5} cy={8} r={1.6} fill="var(--color-card)" />
      <path d="M-15 -19 Q0 -25 15 -20" {...INK} strokeWidth={2.5} />
    </g>
  );
}

function Face() {
  return (
    <>
      <Eye x={70} />
      <Eye x={130} flip />
      <path d="M101 150 L98 158" {...INK} strokeWidth={2} />
      <path d="M90 180 Q100 185 110 180" {...INK} strokeWidth={2.2} />
      {/* Ears sit between the eye line and the nose line. */}
      <path d="M41 118 Q30 124 34 140 Q38 152 45 154" {...INK} strokeWidth={2} />
      <path d="M159 118 Q170 124 166 140 Q162 152 155 154" {...INK} strokeWidth={2} />
    </>
  );
}

// Hair: clumps that start above the skull (volume) and fall over the forehead in points.
const HAIR =
  "M34 112 Q22 40 92 26 Q170 18 170 104 L160 92 L152 118 L142 80 L128 102 L116 70 L102 98 L90 66 L76 100 L66 74 L52 112 L46 92 Z";

function Panel({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <figure className="card p-3 text-ink">
      <svg viewBox="0 0 200 240" className="mx-auto h-auto w-full max-w-[200px]" role="img" aria-label={`Step ${n}: ${title}`}>
        {children}
      </svg>
      <figcaption className="mt-2 text-center text-sm"><span className="font-semibold">Step {n}.</span> {title}</figcaption>
    </figure>
  );
}

/** The head in four steps: shape, guide lines, features, hair. */
export function HeadSteps() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Panel n={1} title="A circle for the skull, a jaw down to a pointed chin">
        <Skull />
      </Panel>
      <Panel n={2} title="Centre line, eye line halfway down, nose line">
        <Skull />
        <Guides />
        <text x={176} y={EYE + 4} fontSize={11} fill="currentColor" fillOpacity={0.6}>eyes</text>
        <text x={160} y={NOSE + 4} fontSize={11} fill="currentColor" fillOpacity={0.6}>nose</text>
      </Panel>
      <Panel n={3} title="Eyes one eye-width apart, small nose and mouth, ears">
        <circle {...SKULL} {...GUIDE} />
        <path d={JAW} {...INK} />
        <Guides />
        <Face />
      </Panel>
      <Panel n={4} title="Hair in clumps, drawn out past the skull line">
        <circle {...SKULL} {...GUIDE} />
        <path d={JAW} {...INK} />
        <Face />
        <path d={HAIR} {...INK} fill="var(--color-card)" />
      </Panel>
    </div>
  );
}

/** A figure measured in heads: head, torso, arms and legs placed on the head-height grid. */
function Figure({ x, heads, unit, label, sub }: { x: number; heads: number; unit: number; label: string; sub: string }) {
  const top = 20, h = heads * unit, bottom = top + h;
  const headR = unit / 2;
  const neck = top + unit;
  const hip = top + h * (heads <= 3 ? 0.66 : 0.5);
  const shoulder = neck + Math.min(unit * 0.2, 7);
  const sw = heads <= 3 ? unit * 0.32 : unit * 0.95;
  return (
    <g>
      {Array.from({ length: Math.ceil(heads) + 1 }, (_, i) => (
        <line key={i} x1={x - 50} y1={top + Math.min(i * unit, h)} x2={x + 50} y2={top + Math.min(i * unit, h)} {...GUIDE} strokeDasharray="2 4" />
      ))}
      <circle cx={x} cy={top + headR} r={headR * 0.92} {...INK} />
      <path d={`M${x - sw} ${shoulder} L${x + sw} ${shoulder} L${x + sw * 0.7} ${hip} L${x - sw * 0.7} ${hip} Z`} {...INK} />
      <path d={`M${x - sw} ${shoulder + 2} L${x - sw * 1.25} ${hip + (heads <= 3 ? 0 : unit * 0.3)}`} {...INK} />
      <path d={`M${x + sw} ${shoulder + 2} L${x + sw * 1.25} ${hip + (heads <= 3 ? 0 : unit * 0.3)}`} {...INK} />
      <path d={`M${x - sw * 0.4} ${hip} L${x - sw * 0.5} ${bottom}`} {...INK} />
      <path d={`M${x + sw * 0.4} ${hip} L${x + sw * 0.5} ${bottom}`} {...INK} />
      <text x={x} y={bottom + 22} textAnchor="middle" fontSize={13} fontWeight={600} fill="currentColor">{label}</text>
      <text x={x} y={bottom + 38} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>{sub}</text>
    </g>
  );
}

/** Chibi, teen and adult drawn to the same total height, so the head shrinks as the head count grows. */
export function Proportions() {
  const H = 220;
  return (
    <figure className="card p-3 text-ink">
      <svg viewBox="0 0 420 290" className="mx-auto h-auto w-full max-w-xl" role="img" aria-label="Three figures of the same height: a chibi about 2.5 heads tall, a teen about 6.5 and an adult about 7.5">
        <Figure x={70} heads={2.5} unit={H / 2.5} label="Chibi" sub="2-3 heads" />
        <Figure x={210} heads={6.5} unit={H / 6.5} label="Teen" sub="6-7 heads" />
        <Figure x={350} heads={7.5} unit={H / 7.5} label="Adult" sub="7-8 heads" />
      </svg>
      <figcaption className="mt-2 text-center text-sm text-muted">Same height, different head counts. Each dotted band is one head-height; halfway down a teen or adult is roughly the hips.</figcaption>
    </figure>
  );
}
