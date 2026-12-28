import type { SVGProps } from 'react';

/**
 * A fish hook in line: an eye, a shank, a bend and a barb. Decoration only (it is drawn where a
 * fishing line on the page ends), so it is hidden from assistive technology and takes its color
 * from the text color of whatever places it.
 */
export function FishHook(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 12 18"
      width="12"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <circle cx="8" cy="2" r="1.4" />
      <path d="M8 3.4V12a3.5 3.5 0 0 1-7 0v-1.8" />
      <path d="M1 10.2l1.8 1.6" />
    </svg>
  );
}

/**
 * A slack line between two points: it leaves level, sags and arrives level. Stretched to any
 * width by its box (`preserveAspectRatio="none"`), with a stroke that stays a hairline.
 */
export function SlackLine(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="M0 1Q50 9 100 1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
