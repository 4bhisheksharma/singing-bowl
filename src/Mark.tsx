/** The site's mark, the same shape as public/favicon.svg. */
export function Mark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path fill="#f0b95c" d="M4 28H60C60 46 51 57 41 57H23C13 57 4 46 4 28Z"/>
      <path stroke="var(--mark, #f8e3c6)" strokeWidth="8" strokeLinecap="round" d="M38 18 54 7"/>
    </svg>
  )
}
