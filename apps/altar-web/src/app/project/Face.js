import s from "./face.module.css";

/**
 * A cartoon profile face, drawn for ALT (not a likeness of anyone). It breathes, blinks and glances about on its own;
 * `useGaze` in parts.js turns its eyes to the mouse, and it grins when the link around it is hovered.
 * A look is `{ hair, extra, skin, hairInk, top }` (team/people.js).
 */

const HAIR = {
  swept: (
    <>
      <path d="M57 96C48 54 72 29 106 31c32 2 47 27 38 65-2-11-6-20-13-27-17 5-36 2-52-8-11 7-19 18-22 35Z" />
      <path d="M79 61c16 10 35 13 52 8-10-3-22-8-31-17-6 5-13 8-21 9Z" fill="#fff" opacity=".1" />
    </>
  ),
  curly: (
    <>
      {[
        [59, 84, 10],
        [60, 68, 13],
        [70, 53, 15],
        [87, 43, 16],
        [106, 40, 16],
        [124, 46, 15],
        [137, 60, 14],
        [142, 77, 11],
        [78, 63, 12],
        [95, 57, 13],
        [113, 57, 13],
        [128, 66, 11],
      ].map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
      ))}
      {[
        [68, 50],
        [86, 39],
        [106, 36],
        [124, 43],
      ].map(([x, y]) => (
        <path key={x} d={`M${x - 6} ${y + 3}q4-9 12-6`} fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".16" />
      ))}
    </>
  ),
  quiff: (
    <>
      <path d="M58 94C52 66 60 46 78 41c4-14 26-20 44-12 18 1 27 18 22 34 2 9 1 20-2 31-2-11-5-19-11-25-16-7-42-7-60 0-7 6-11 14-13 25Z" />
      <path d="M80 44c12-9 28-11 42-6M76 53c14-8 32-10 48-5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".14" />
    </>
  ),
};

const EXTRA = {
  glasses: (
    <g fill="none" stroke="#1b1d26" strokeWidth="3.4">
      <rect x="69" y="83" width="27" height="24" rx="10" fill="#fff" fillOpacity=".16" />
      <rect x="104" y="83" width="27" height="24" rx="10" fill="#fff" fillOpacity=".16" />
      <path d="M96 93q4-3 8 0M69 91l-9-2M131 91l9-2" strokeLinecap="round" />
    </g>
  ),
  headphones: (
    <g>
      <path d="M55 98C44 12 156 12 145 98" fill="none" stroke="#1b1d26" strokeWidth="7" strokeLinecap="round" />
      <rect x="45" y="84" width="17" height="30" rx="8" fill="var(--accent)" />
      <rect x="138" y="84" width="17" height="30" rx="8" fill="var(--accent)" />
      <path d="M50 91v14M150 91v14" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".5" />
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
      <g className={s.body}>
        <path d="M22 206c2-32 27-45 60-50 9 9 27 9 36 0 33 5 58 18 60 50Z" fill={`url(#${u("top")})`} />
        <path d="M85 126h30v29c-6 11-24 11-30 0Z" fill={look.skin[1]} />
        <path d="M85 136c9 9 21 9 30 0v8c-9 9-21 9-30 0Z" fill="#000" opacity=".12" />
        {TOP[look.wear]}
      </g>
      <g className={s.head}>
        <ellipse cx="60" cy="98" rx="8" ry="11" fill={look.skin[1]} />
        <ellipse cx="140" cy="98" rx="8" ry="11" fill={look.skin[1]} />
        <path d="M60 88c0-32 18-46 40-46s40 14 40 46c0 30-14 56-40 58-26-2-40-28-40-58Z" fill={`url(#${u("skin")})`} />
        <ellipse cx="74" cy="115" rx="9" ry="6" fill="#ff5a4d" opacity=".2" />
        <ellipse cx="126" cy="115" rx="9" ry="6" fill="#ff5a4d" opacity=".2" />
        <g className={s.eyes}>
          {[82.5, 117.5].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="95" rx="8.6" ry="9.6" fill="#fff" />
              <g className={s.gaze}>
                <circle cx={x} cy="95.5" r="6" fill="#4a2c1a" />
                <circle cx={x} cy="95.5" r="3.2" fill="#140b07" />
                <circle cx={x - 2} cy="92.8" r="2" fill="#fff" />
              </g>
            </g>
          ))}
        </g>
        <g className={s.brows} fill="none" stroke={look.hairInk[1]} strokeWidth="4.4" strokeLinecap="round">
          <path d="M73 79q9-6 18-2" />
          <path d="M109 77q9-4 18 2" />
        </g>
        <path d="M100 100q-5 10-1 12t5-1" fill="none" stroke="#000" strokeWidth="2.8" strokeLinecap="round" opacity=".22" />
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
