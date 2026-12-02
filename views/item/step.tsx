// One next-step card on the item page ("Today: Order at least 105 cases").
import type { StepText } from "./story";

export function Step({
  when,
  title,
  text,
  tone,
  options,
  optionsLabel,
}: StepText) {
  const style = {
    plain: "ring-neutral-300",
    red: "bg-red-50 ring-red-200 text-red-800",
    orange: "bg-orange-50 ring-orange-200 text-orange-900",
  }[tone];
  return (
    <div className={`rounded-xl px-4 py-3 ring-1 ${style}`}>
      <p className={`text-sm ${tone === "plain" ? "text-neutral-700" : ""}`}>
        {when}
      </p>
      <p className="text-xl font-semibold">{title}</p>
      {text && (
        <p
          className={`mt-1 text-base ${tone === "plain" ? "text-neutral-700" : ""}`}
        >
          {text}
        </p>
      )}
      {options && options.length > 0 && optionsLabel && (
        <p className="mt-2 text-sm font-medium">{optionsLabel}</p>
      )}
      {options && options.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-base tabular-nums">
          {options.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
