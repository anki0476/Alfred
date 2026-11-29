/** Shared alpha mark for Alfred's header and conversation avatar. */
export function AlfredMark({size = 34}: {size?: number}) {
  return <svg aria-hidden="true" viewBox="0 0 40 40" width={size} height={size} fill="none"><path d="M33 8C28 4 25 11 21 18C17 25 11 32 7 29C3 26 5 15 10 13C16 9 20 16 23 22C26 28 29 31 33 28" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
