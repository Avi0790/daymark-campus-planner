import { useId } from "react";

export type Bar = { label: string; value: number };

/**
 * Horizontal bars drawn with CSS, plus a real table for screen readers. The visual list is aria-hidden
 * because bar widths carry no meaning to assistive tech; the table carries the same numbers.
 */
export function BarChart({ title, bars, unit }: { title: string; bars: Bar[]; unit?: string }) {
  const id = useId();
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <figure style={{ margin: 0 }} aria-labelledby={id}>
      <figcaption id={id} className="dm-eyebrow" style={{ marginBottom: "var(--space-3)" }}>
        {title}
      </figcaption>
      <ul className="dm-bars" aria-hidden="true">
        {bars.map((bar) => (
          <li key={bar.label}>
            <span>{bar.label}</span>
            <span className="dm-bars__track">
              <span className="dm-bars__fill" style={{ width: `${(bar.value / max) * 100}%` }} />
            </span>
            <span className="dm-bars__value">{bar.value}</span>
          </li>
        ))}
      </ul>
      <table className="dm-visually-hidden">
        <thead>
          <tr>
            <th scope="col">Label</th>
            <th scope="col">{unit ?? "Value"}</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.label}>
              <th scope="row">{bar.label}</th>
              <td>{bar.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
