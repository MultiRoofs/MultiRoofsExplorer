"use client";

import { Button } from "@ui-sdk/react/button";
import { useState } from "react";
import {
  defaultRoofRules,
  isTrapezoid,
} from "../../roof-function-engine/rules";
import { RoofCurves } from "../curves/roof-curves";
import { charts, displayPoints, surfaceKeys } from "../surface-criteria";
import { PointFields } from "./point-fields";
import { RuleMatrix } from "./rule-matrix";

export function RoofRules({ appliedRules, onApply }) {
  const [draft, setDraft] = useState(appliedRules);
  const [criterion, setCriterion] = useState("roof-slope");
  const [selected, setSelected] = useState("mobility");
  const [message, setMessage] = useState("");
  const { criteria } = draft;
  const rule = criteria[criterion];
  const chart = charts[criterion];
  const raw = rule.trapezoids[selected];
  const points = displayPoints(rule.source.attribute, raw);
  const threshold = draft.feasibilityThreshold.toFixed(2);
  function changed(k, key) {
    const applied = appliedRules.criteria[k].trapezoids[key];
    return criteria[k].trapezoids[key].some((v, i) => v !== applied[i]);
  }
  const count = surfaceKeys.reduce(
    (n, k) => n + criteria[k].appliesTo.filter((key) => changed(k, key)).length,
    0,
  );
  function choose(k, key) {
    setCriterion(k);
    setSelected(key);
  }
  function edit(next) {
    if (!isTrapezoid(next)) return;
    setMessage("");
    setDraft({
      ...draft,
      criteria: {
        ...criteria,
        [criterion]: {
          ...rule,
          trapezoids: { ...rule.trapezoids, [selected]: next },
        },
      },
    });
  }
  function apply(event) {
    event.preventDefault();
    if (!count) return;
    onApply(draft);
    setMessage("Assessment recalculated.");
  }
  return (
    <form className="assessment-rules" onSubmit={apply}>
      <div className="rule-heading rule-matrix-title">
        <h2>Criteria by rooftop function</h2>
      </div>
      <RuleMatrix {...{ criteria, criterion, selected, choose, changed }} />
      <details open>
        <summary>Capacity formula and ratings</summary>
        <div className="rule-help">
          <div>
            <h3>Surface capacity · {draft.functionMetadata[selected].label}</h3>
            <dl>
              <dt>Roof score</dt>
              <dd>
                For each ✓, read the roof measurement on its curve to get a
                score from 0 to 1. Skip missing or nonnumeric measurements.
                Include scores of zero. The lowest of these scores is the roof
                score.
              </dd>
              <dt>Building factor</dt>
              <dd>
                Each preference maps a building measurement or category to a
                score from 0 to 1. Average the scores, skipping missing or
                unrecognized values. Use 1 if none can be scored.
              </dd>
              <dt>Capacity</dt>
              <dd>
                Multiply the roof score by the building factor and round to two
                decimals. One zero roof score makes the capacity zero.
              </dd>
              <dt>Preferences</dt>
              <dd>
                {Object.values(draft.preferences)
                  .filter((preference) =>
                    preference.appliesTo.includes(selected),
                  )
                  .map((preference) => preference.label)
                  .join(", ") || "None"}
              </dd>
              <dt>Load-bearing capacity</dt>
              <dd>
                The check passes when the building has at least as many points
                as the function requires. That required number is in the bottom
                row of the table above.
              </dd>
            </dl>
          </div>
          <table>
            <caption>Capacity ratings</caption>
            <thead>
              <tr>
                <th scope="col">How many applicable criteria have a score</th>
                <th scope="col">Capacity (C)</th>
                <th scope="col">Rating</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>None</td>
                <td>—</td>
                <td>Unscored</td>
              </tr>
              <tr>
                <td>At least one</td>
                <td>C = 0</td>
                <td>Excluded</td>
              </tr>
              <tr>
                <td>Some</td>
                <td>C &gt; 0</td>
                <td>Unverified</td>
              </tr>
              <tr>
                <td>All</td>
                <td>0 &lt; C &lt; {threshold}</td>
                <td>Weak</td>
              </tr>
              <tr>
                <td>All</td>
                <td>C ≥ {threshold}</td>
                <td>Feasible</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
      <RoofCurves
        criterion={criterion}
        rule={rule}
        selected={selected}
        onSelect={setSelected}
        onMove={(i, value) => edit(raw.with(i, value))}
      >
        <PointFields
          key={`${criterion}-${selected}`}
          rule={rule}
          raw={raw}
          points={points}
          step={chart.step}
          onChange={edit}
        />
        <div className="rule-heading">
          <small>
            Drag the graph markers or enter values in the fields. Keep A ≤ B ≤ C
            ≤ D.
          </small>
          <Button
            disabled={!changed(criterion, selected)}
            onClick={() =>
              edit(appliedRules.criteria[criterion].trapezoids[selected])
            }
          >
            Undo curve changes
          </Button>
        </div>
      </RoofCurves>
      <footer className="assessment-rule-actions">
        <output>
          {count
            ? `${count} draft change${count === 1 ? "" : "s"}. Applying recalculates all surfaces and clears combination results.`
            : message}
        </output>
        <Button
          disabled={draft === defaultRoofRules}
          onClick={() => {
            setDraft(defaultRoofRules);
            setMessage("");
          }}
        >
          Load defaults into draft
        </Button>
        <Button
          disabled={!count}
          onClick={() => {
            setDraft(appliedRules);
            setMessage("");
          }}
        >
          Discard draft
        </Button>
        <Button type="submit" className="primary-action" disabled={!count}>
          Apply parameters
        </Button>
      </footer>
    </form>
  );
}
