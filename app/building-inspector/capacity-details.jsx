import { displayStatus, scoreText } from "./format";

export function CapacityDetails({
  result,
  baseline,
  threshold,
  load,
  criteria,
}) {
  const {
    requirements,
    preferences,
    preferenceFactor,
    certainty,
    certaintyLevel,
    score,
    status,
    borderline,
  } = result;
  const known = requirements.filter((item) => item.score !== null);
  const minimum = known.length
    ? Math.min(...known.map((item) => item.score))
    : null;
  const limiting = known
    .filter((item) => item.score === minimum)
    .map(
      (item) =>
        Object.values(criteria).find(
          (rule) => rule.source.attribute === item.attribute,
        ).label,
    );
  const scored = preferences.filter((item) => item.score !== null);
  const values = (items) => items.map((item) => scoreText(item.score));
  const factor = scored.length
    ? `((${values(scored).join(" + ")}) / ${scored.length})`
    : "1";
  return (
    <>
      <div className="capacity-totals" aria-live="polite">
        <div>
          Minimum<strong>{scoreText(minimum)}</strong>
        </div>
        ×{" "}
        <div>
          Preferences
          <strong>
            {preferenceFactor.toLocaleString("en", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 5,
            })}
          </strong>
        </div>
        ={" "}
        <div>
          {baseline ? "Test capacity" : "Capacity"}
          <strong>
            {score === null ? "—" : scoreText(score)} · {status}
          </strong>
        </div>
        <div>
          Certainty
          <strong>
            {known.length + scored.length} /{" "}
            {requirements.length + preferences.length} · {scoreText(certainty)}
          </strong>
        </div>
        {baseline ? (
          <div>
            Observed capacity
            <strong>
              {scoreText(baseline.score)} · {baseline.status}
            </strong>
          </div>
        ) : (
          <div>
            Feasibility threshold<strong>{scoreText(threshold)}</strong>
          </div>
        )}
      </div>
      <p>
        {minimum === null
          ? "No requirement has a known score."
          : minimum === 1
            ? "All known requirements score 1.00."
            : `Lowest score from ${limiting.join(", ")}.`}{" "}
        {borderline &&
          "Borderline because the lowest requirement score lies between 0 and 1. "}
        {status === "Unverified"
          ? "Some requirements are missing."
          : status === "Excluded"
            ? "A zero capacity excludes this function."
            : status === "Feasible"
              ? `Capacity meets the ${scoreText(threshold)} threshold.`
              : status === "Weak"
                ? `Capacity is below ${scoreText(threshold)}.`
                : ""}
      </p>
      <details>
        <summary>Inspect the capacity arithmetic and evidence</summary>
        {minimum !== null && (
          <p className="score-formula">
            min({values(known).join(", ")}) × {factor} → {scoreText(score)}
          </p>
        )}
        <p>
          Each requirement is rounded to two decimals. The engine multiplies the
          lowest known score by the mean of scored Building preferences, then
          rounds the result to two decimals.
        </p>
        {preferences.length > 0 && (
          <ul>
            {preferences.map(({ attribute, name, value, score, unit }) => (
              <li key={name}>
                {name} · <code>{attribute ?? "No mapped field"}</code> ·{" "}
                {value == null ? "Missing" : String(value)} {unit} →{" "}
                {score === null ? "Skipped" : scoreText(score)}
              </li>
            ))}
          </ul>
        )}
        {!scored.length && (
          <p>There are no scored preferences, so the factor defaults to 1.</p>
        )}
        <p>
          Certainty is {certaintyLevel.toLowerCase()}. It counts {known.length}{" "}
          scored requirements and {scored.length} scored preferences out of{" "}
          {requirements.length + preferences.length} applicable rules. Missing
          preferences alone do not make a result Unverified.
        </p>
        <p>
          Load-bearing capacity is checked separately.{" "}
          {load
            ? `Required ${load.requiredCapacity} points · Available ${load.availableCapacity ?? "unknown"} · ${displayStatus[load.status]}`
            : "No parent Building available."}
        </p>
      </details>
    </>
  );
}
