// One exercise as a small looping clip, in the version that fits the theme.
// Reduced motion gets a still frame through <picture>, with no JavaScript.
// Decorative: the exercise name and cue next to it carry the meaning.

function Clip({ id, theme, size }: { id: string; theme: "light" | "dark"; size: number }) {
  return (
    <picture className={`exercise-clip exercise-clip--${theme}`}>
      <source media="(prefers-reduced-motion: reduce)" srcSet={`/exercises/${id}-${theme}-still.webp`} />
      <img src={`/exercises/${id}-${theme}.webp`} width={size} height={size} alt="" loading="lazy" decoding="async" />
    </picture>
  );
}

export function ExerciseLoop({ id, size = 96 }: { id: string; size?: number }) {
  return (
    <>
      <Clip id={id} theme="light" size={size} />
      <Clip id={id} theme="dark" size={size} />
    </>
  );
}
