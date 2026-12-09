/** A number drawn as game tiles: the one loud element of the app. */
export function NumberTiles({ value, size = 'mid' }: { value: number; size?: 'big' | 'mid' | 'small' }) {
  return (
    <span class={`numtiles ${size}`} aria-label={String(value)}>
      {String(value)
        .split('')
        .map((d, i) => (
          <span class="numtile" key={i} aria-hidden="true">
            {d}
          </span>
        ))}
    </span>
  );
}
