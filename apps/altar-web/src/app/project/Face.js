import s from "./face.module.css";

/**
 * A cartoon profile face, drawn for ALT from a few words about the person, not from a photo. It breathes, blinks and
 * glances about on its own; `useGaze` in parts.js turns its eyes to the mouse, and it grins when the link around it is
 * hovered. A look is `{ shape, hair, extra, wear, skin, hairInk, top }` (team/people.js).
 */

const HAIR = {
  swept: (
    <>
      <path d="M57 96C48 54 72 29 106 31c32 2 47 27 38 65-2-11-6-20-13-27-17 5-36 2-52-8-11 7-19 18-22 35Z" />
      <path d="M76 47c8-7 18-10 29-9M92 63c12 5 24 6 36 3" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".13" />
    </>
  ),
  // A wolf cut: a shaggy crown and a choppy fringe, long at the nape (HAIR_BACK).
  wolf: (
    <>
      <path d="M55 106C50 92 47 74 53 60l-5-2c5-4 8-9 11-14l-3-4c7 0 12-4 18-8l0-5c7 2 13 0 20 0l4-5c4 4 11 5 17 6l5-3c2 5 8 8 13 11l5-1c0 6 5 11 8 16l5 2c-3 3-3 7-3 10 5 14 2 30-3 43-4-4-6-9-6-15-3-4-5-8-6-14-2 4-4 6-7 8-3-4-5-8-6-13-3 5-6 9-11 12-3-4-5-8-5-13-4 6-9 10-15 13-1-5-1-9 0-13-5 4-9 7-13 9-1-3-1-6 0-9-6 6-9 11-10 18-1 6-3 11-7 14Z" />
      <path d="M72 46c7-8 16-11 25-11M108 35c9 1 17 6 22 13M66 62c3-6 7-10 12-13M134 64c-2-5-5-9-9-12" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".16" />
    </>
  ),
  // A receding hairline: bare at the temples, hair kept on top and at the sides.
  receding: (
    <>
      <path d="M53 94C49 62 66 37 100 36c34 1 51 26 47 58-2-8-4-14-8-20-1-9-5-17-12-22-4-2-8-1-11 2-9 5-23 5-32 0-3-3-7-4-11-2-7 5-11 13-12 22-4 6-6 12-8 20Z" />
      <path d="M80 44c12-5 28-5 40 0" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".16" />
    </>
  ),
};

/** Hair that falls behind the head. */
const HAIR_BACK = {
  wolf: <path d="M60 80c-5 14-3 26-9 37 4-1 6 0 7 2-2 6-6 10-11 14 6 1 11 0 15-3 0 5-2 9-5 13 8 0 14-3 18-8l5 8h40l5-8c4 5 10 8 18 8-3-4-5-8-5-13 4 3 9 4 15 3-5-4-9-8-11-14 1-2 3-3 7-2-6-11-4-23-9-37Z" />,
};

/** The head's outline, and what goes with it: how far out the ears sit, the eyes' height, the brows and the nose. */
const SHAPE = {
  oval: {
    head: "M60 88c0-32 18-46 40-46s40 14 40 46c0 30-14 56-40 58-26-2-40-28-40-58Z",
    ears: 40,
    eye: 9.6,
    brows: ["M73 79q9-6 18-2", "M109 77q9-4 18 2"],
    nose: "M100 100q-5 10-1 12t5-1",
  },
  // High cheekbones, a straight jaw to a narrow chin, angled brows.
  sharp: {
    head: "M59 86c0-31 18-44 41-44s41 13 41 44c0 14-1 24-6 33-4 8-11 17-19 25q-16 9-32 0c-8-8-15-17-19-25-5-9-6-19-6-33Z",
    ears: 41,
    eye: 7.8,
    brows: ["M72 81l12-6 8 3", "M108 78l8-3 12 6"],
    nose: "M102 92l-6 18 9 2",
    shade: "M61 106c5 6 12 11 20 14-4 6-4 14 2 23-10-7-20-22-22-37ZM139 106c-5 6-12 11-20 14 4 6 4 14-2 23 10-7 20-22 22-37Z",
  },
  round: {
    head: "M54 92c0-34 20-50 46-50s46 16 46 50c3 34-18 58-46 58s-49-24-46-58Z",
    ears: 46,
    eye: 9.4,
    brows: ["M73 80q9-5 18-2", "M109 78q9-3 18 2"],
    nose: "M96 104q-4 7 0 9 4 2 8 0 4-2 0-9",
    lines: "M89 142q11 4 22 0",
    wide: true,
  },
};

const EXTRA = {
  glasses: (
    <g fill="none" stroke="#1b1d26" strokeWidth="3.4">
      <rect x="69" y="83" width="27" height="24" rx="10" fill="#fff" fillOpacity=".16" />
      <rect x="104" y="83" width="27" height="24" rx="10" fill="#fff" fillOpacity=".16" />
      <path d="M96 93q4-3 8 0M69 91l-9-2M131 91l9-2" strokeLinecap="round" />
    </g>
  ),
};

const TOP = {
  crew: <path d="M80 157q20 17 40 0" fill="none" stroke="#000" strokeWidth="5" strokeLinecap="round" opacity=".16" />,
  hoodie: (
    <>
      <path d="M66 162c2-13 12-18 18-18 4 15 28 15 32 0 6 0 16 5 18 18-14 16-54 16-68 0Z" fill="#000" opacity=".16" />
      <path d="M88 170v18M112 170v18" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
    </>
  ),
};

export default function Face({ id, look, className = "", n = 0 }) {
  const u = (k) => `face-${id}-${k}`;
  const shape = SHAPE[look.shape];
  return (
    <svg viewBox="21 15 158 158" className={`${s.face} ${className}`} style={{ "--n": n }} data-face="" aria-hidden="true">
      <defs>
        <radialGradient id={u("skin")} cx=".42" cy=".34" r=".78">
          <stop offset="0" stopColor={look.skin[0]} />
          <stop offset="1" stopColor={look.skin[1]} />
        </radialGradient>
        <linearGradient id={u("top")} x1="0" y1="0" x2=".5" y2="1">
          <stop offset="0" stopColor={look.top[0]} />
          <stop offset="1" stopColor={look.top[1]} />
        </linearGradient>
        <linearGradient id={u("hair")} x1=".2" y1="0" x2=".7" y2="1">
          <stop offset="0" stopColor={look.hairInk[0]} />
          <stop offset="1" stopColor={look.hairInk[1]} />
        </linearGradient>
      </defs>
      <g className={s.sway}>
        <g fill={`url(#${u("hair")})`}>{HAIR_BACK[look.hair]}</g>
      </g>
      <g className={s.body}>
        <path
          d={shape.wide ? "M8 206c2-36 34-48 70-52 11 9 33 9 44 0 36 4 68 16 70 52Z" : "M22 206c2-32 27-45 60-50 9 9 27 9 36 0 33 5 58 18 60 50Z"}
          fill={`url(#${u("top")})`}
        />
        <path d={shape.wide ? "M79 126h42v28c-9 11-33 11-42 0Z" : "M85 126h30v29c-6 11-24 11-30 0Z"} fill={look.skin[1]} />
        <path d="M85 136c9 9 21 9 30 0v8c-9 9-21 9-30 0Z" fill="#000" opacity=".12" />
        {TOP[look.wear]}
      </g>
      <g className={s.head}>
        <ellipse cx={100 - shape.ears} cy="98" rx="8" ry="11" fill={look.skin[1]} />
        <ellipse cx={100 + shape.ears} cy="98" rx="8" ry="11" fill={look.skin[1]} />
        <path d={shape.head} fill={`url(#${u("skin")})`} />
        {shape.shade && <path d={shape.shade} fill="#000" opacity=".08" />}
        {shape.lines && <path d={shape.lines} fill="none" stroke="#000" strokeWidth="2.6" strokeLinecap="round" opacity=".13" />}
        <ellipse cx="74" cy="115" rx="9" ry="6" fill="#ff5a4d" opacity=".2" />
        <ellipse cx="126" cy="115" rx="9" ry="6" fill="#ff5a4d" opacity=".2" />
        <g className={s.eyes}>
          {[82.5, 117.5].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="95" rx="8.6" ry={shape.eye} fill="#fff" />
              <g className={s.gaze}>
                <circle cx={x} cy="95.5" r="5.8" fill="#4a2c1a" />
                <circle cx={x} cy="95.5" r="3.2" fill="#140b07" />
                <circle cx={x - 2} cy="92.8" r="2" fill="#fff" />
              </g>
            </g>
          ))}
        </g>
        <g className={s.brows} fill="none" stroke={look.hairInk[1]} strokeWidth="4.4" strokeLinecap="round">
          {shape.brows.map((d) => (
            <path key={d} d={d} strokeLinejoin="round" />
          ))}
        </g>
        <path d={shape.nose} fill="none" stroke="#000" strokeWidth="2.8" strokeLinecap="round" opacity=".22" />
        <path className={s.smile} d="M86 124q14 12 28 0" fill="none" stroke="#6e2a22" strokeWidth="3.6" strokeLinecap="round" />
        <g className={s.grin}>
          <path d="M83 121q17 4 34 0c-1 13-8 19-17 19s-16-6-17-19Z" fill="#6e2a22" />
          <path d="M86 122.6q14 2.6 28 0l-1.5 5q-12.500 2-25 0Z" fill="#fff" />
        </g>
        <g fill={`url(#${u("hair")})`}>{HAIR[look.hair]}</g>
        {EXTRA[look.extra]}
      </g>
    </svg>
  );
}
