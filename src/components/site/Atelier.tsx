import type { ReactNode } from "react";

// Decorative artwork only. The control's text or aria-label carries its meaning.
const marks = {
  review: (
    <>
      <path
        d="M10 4q2-4 4 0l2 4 4 .6q4 .6 1 3.7l-3 3 .6 4.2q.4 3-2.5 1.4L12 19l-4.1 2q-3 1.5-2.5-1.5l.6-4.2-3-3Q0 9 4 8.6L8 8Z"
        fill="var(--gold-thread)"
      />
      <path d="M9.8 13q2.2 2.4 4.4 0" />
    </>
  ),
  help: (
    <>
      <path d="M5 17A9 9 0 0 1 12 2a9 9 0 1 1-2 17.8L4 22Z" fill="var(--lilac-thread)" />
      <path d="M9.5 8.5c.5-3 5.5-3 5.5 0 0 2.5-3 2-3 4m0 3v.1" />
    </>
  ),
  letter: (
    <>
      <rect x="2" y="5" width="20" height="15" rx="3" fill="var(--cream-thread)" />
      <path d="m3 7 9 7 9-7" />
      <path
        d="M12 11c-2-3-6 0-3 3l3 2.5 3-2.5c3-3-1-6-3-3Z"
        fill="var(--rose-thread)"
        strokeWidth="1.4"
      />
    </>
  ),
  profile: (
    <>
      <path d="M3 21q0-6 9-6t9 6Z" fill="var(--lilac-thread)" />
      <circle cx="12" cy="8.5" r="4.5" fill="var(--cream-thread)" />
      <path d="m7 2 3 2 2-3 2 3 3-2-1 5H8Z" fill="var(--gold-thread)" strokeWidth="1.5" />
    </>
  ),
  all: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="3" fill="var(--lilac-thread)" />
      <rect x="14" y="3" width="7" height="7" rx="3" />
      <rect x="3" y="14" width="7" height="7" rx="3" />
      <rect x="14" y="14" width="7" height="7" rx="3" fill="var(--rose-thread)" />
    </>
  ),
  doll: (
    <>
      <path d="M7 8C1 6 0 13 3 16l3-2m11-6c6-2 7 5 4 8l-3-2" fill="var(--lilac-thread)" />
      <path
        d="M4.5 12a7.5 7.5 0 0 1 15 0v1c0 4-3 7-7.5 7s-7.5-3-7.5-7Z"
        fill="var(--cream-thread)"
      />
      <path
        d="M4.5 12c4-1 6-2 7.5-5 1 3 4 4.5 7.5 5A7.5 7.5 0 0 0 12 4.5 7.5 7.5 0 0 0 4.5 12Z"
        fill="var(--gold-thread)"
      />
      <path d="M9 13.5v.4m6-.4v.4M11 16.2q1 1 2 0" />
    </>
  ),
  plushie: (
    <>
      <path
        d="M6 10C-1-1 10-1 10.4 9h3.2C14-1 25-1 18 10c6 6 2 12-6 12s-12-6-6-12Z"
        fill="var(--cream-thread)"
      />
      <path d="m7 5 1 2m9-2-1 2" stroke="var(--blush-thread)" />
      <path d="M8 14v.5m8-.5v.5m-6 2q1 1.5 2 0 1 1.5 2 0m-2 0v-1" />
    </>
  ),
  bouquet: (
    <>
      <path
        d="M12 14v8m0 0C8 22 5 20 4 17q6-1 8 5Zm0 0q1-6 8-5-2 5-8 5Z"
        fill="var(--leaf-thread)"
      />
      <path
        d="M9 5a3 3 0 1 1 6 0c5-2 7 5 2 6 1 4-3 5-5 2-2 3-6 2-5-2C2 10 4 3 9 5Z"
        fill="var(--rose-thread)"
      />
      <circle cx="12" cy="8.5" r="2" fill="var(--gold-thread)" />
    </>
  ),
  keychain: (
    <>
      <circle cx="9" cy="6.5" r="4.5" fill="var(--gold-thread)" />
      <path d="M13 12a4 4 0 0 1 7 4.5L14 22l-6-5.5A4 4 0 0 1 13 12Z" fill="var(--rose-thread)" />
      <path d="m10 8 3.5 5" />
    </>
  ),
  misc: (
    <>
      <circle cx="12" cy="12" r="9.5" fill="var(--lilac-thread)" />
      <circle cx="12" cy="12" r="6.5" strokeWidth="1.1" />
      <path d="m10 10 4 4m0-4-4 4" />
    </>
  ),
  basket: (
    <>
      <path d="M5 10c0-10 14-10 14 0" />
      <path d="M2 10h20l-2 9q-.5 2-3 2H7q-2.5 0-3-2Z" fill="var(--lilac-thread)" />
      <path d="m7.5 14 .5 3m4-3v3m4.5-3-.5 3" />
    </>
  ),
  yarn: (
    <>
      <path d="m14.5 8 5-5c2-2 4 1 2 2.5" />
      <circle cx="10" cy="13.5" r="8.5" fill="var(--lilac-thread)" />
      <path d="M2 11q9-1 14 8m-14.5-5q6 0 11 7m-10-3.5q3.5 0 6 4M6 6q8 1 12 9m-3 5q3 2 7 0" />
    </>
  ),
  search: (
    <>
      <circle cx="10" cy="10" r="7.5" fill="var(--glass-thread)" />
      <path d="M6 10q0-3 3-4" />
      <path d="m16 15 5 4q2 2-1 3l-5-6Z" fill="var(--rose-thread)" />
    </>
  ),
  heart: (
    <>
      <path
        d="M12 21C8 18 2 14 2 8.8 2 3.2 8 1 12 6.3 16 1 22 3.2 22 8.8 22 14 16 18 12 21Z"
        fill="var(--heart-fill,none)"
      />
      <path
        d="M5.5 9q0 3 5 6.8"
        stroke="var(--stitch-line,currentColor)"
        strokeWidth="1.3"
        strokeDasharray="1.2 2.7"
      />
    </>
  ),
  parcel: (
    <>
      <rect x="3.5" y="9.5" width="17" height="12" rx="2" fill="var(--gold-thread)" />
      <path d="M12 8C2 9 5-4 12 8c7-12 10 1 0 0Z" fill="var(--rose-thread)" />
      <rect x="2" y="8" width="20" height="4" rx="1" fill="var(--rose-thread)" />
      <path d="M12 8v13" />
    </>
  ),
} satisfies Record<string, ReactNode>;

type Mark = keyof typeof marks;
export function StitchIcon({
  name,
  size = 20,
  filled = false,
  className = "",
}: {
  name: Mark;
  size?: number;
  filled?: boolean;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={"stitch-icon " + className}
      data-mark={name}
      data-filled={filled || undefined}
      viewBox="0 0 24 24"
      height={size}
      width={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {marks[name]}
    </svg>
  );
}

export function YarnIcon({ size = 20 }: { size?: number }) {
  return <StitchIcon name="yarn" size={size} />;
}

export function BasketIcon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return <StitchIcon name="basket" size={size} className={className} />;
}

export function Charm({ name }: { name: "yarn" | "love" | "gift" | "delivery" }) {
  return <span aria-hidden="true" className="crochet-charm" data-charm={name} />;
}

type Pose = "wave" | "love" | "make" | "gift";

export function Queenie({ pose, className = "" }: { pose: Pose; className?: string }) {
  return <span className={"queenie " + className} data-pose={pose} aria-hidden="true" />;
}

export function QueenieScene({ pose }: { pose: Pose }) {
  return (
    <div className="queenie-scene" aria-hidden="true">
      <svg viewBox="0 0 380 150" preserveAspectRatio="none" fill="none" strokeLinecap="round">
        <path
          d="M-10 98C43 110 102 24 57 39S65 114 122 93Q165 76 183 95T312 88C334 68 328 44 309 61S331 133 390 87"
          stroke="currentColor"
          strokeDasharray="4 6"
          strokeWidth="2"
        />
      </svg>
      <StitchIcon name="bouquet" size={32} />
      <Queenie pose={pose} />
      <StitchIcon name="heart" size={24} filled />
    </div>
  );
}
