"use client";

import { Button } from "@ui-sdk/react/button";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import {
  NumberInput,
  NumberInputControl,
  NumberInputGroup,
} from "@ui-sdk/react/number-input";
import { Check } from "lucide-react";
import { useState } from "react";
import { MembershipGraph } from "./membership-graph";
import { ColorSwatch } from "./numeric-histogram";
import { rooftopStyleByColour } from "./roof-function-colormaps";
import {
  defaultRoofRules,
  isTrapezoid,
  roofFunctionKeys,
} from "./roof-function-engine/rules";

const { functionMetadata } = defaultRoofRules;
const surfaceKeys = Object.keys(defaultRoofRules.criteria).filter(
  (key) => defaultRoofRules.criteria[key].source.scope === "RoofSurface",
);
const descriptions = {
  "nature-extensive":
    "Low-growing vegetation on a shallow substrate, such as a sedum roof.",
  "nature-semi-intensive":
    "A planted roof with a deeper growing layer for grasses, herbs and shrubs.",
  "nature-intensive":
    "A roof garden with larger plants and deeper planting beds.",
  water: "Temporary storage of rainfall on the roof to delay runoff.",
  energy: "On-roof energy generation, such as solar panels.",
  social: "Shared outdoor space for people to gather, relax or play.",
  mobility:
    "Space for movement or parking, such as a cycle route or bicycle parking.",
  densification: "Additional built space above the existing building.",
  utilities: "Space for equipment and services such as ventilation units.",
};
const charts = {
  "roof-area": {
    min: 0,
    max: 70,
    step: 10,
    description:
      "Area of this individual roof surface. Adjacent surfaces are assessed separately.",
  },
  "roof-height": {
    min: 0,
    max: 100,
    step: 20,
    description: "Height of the roof surface as reported in the input model.",
  },
  "roof-compactness": {
    min: -1,
    max: 4,
    step: 1,
    description:
      "A unitless measure of surface shape. The engine uses the compactness index supplied by the model.",
  },
  "roof-slope": {
    min: 0,
    max: 90,
    step: 15,
    description:
      "Inclination from horizontal. A level surface has a slope of 0°.",
  },
  "sun-hours-on-roof": {
    min: 0,
    max: 10,
    step: 2,
    description:
      "Hours of sunlight on this surface over the observation period used by the source.",
  },
  "solar-irradiance": {
    min: 0,
    max: 1200,
    step: 200,
    description:
      "Solar energy received per square metre over the period covered by the source.",
  },
};
const pointLabels = [
  "Lower cutoff",
  "Lower bound",
  "Upper bound",
  "Upper cutoff",
];

function color(key) {
  return rooftopStyleByColour.get(functionMetadata[key].colour).accent;
}

// These workbook placeholders are specific to their measurement units.
function openLimit(attribute) {
  if (attribute === "mr_roof-sun-hours") return 99;
  if (attribute === "mr_roof-irradiance") return 9999;
  return 999999;
}

export function displayPoints(attribute, points) {
  return points[2] === openLimit(attribute) ? points.slice(0, 2) : points;
}

function describe([a, b, c, d], unit) {
  const value = (n) =>
    unit === "degrees" ? `${n}°` : unit === "–" ? String(n) : `${n} ${unit}`;
  const full =
    c === undefined
      ? `from ${value(b)} upwards`
      : b === c
        ? `only at ${value(b)}`
        : `from ${value(b)} through ${value(c)}`;
  const left =
    a !== b
      ? `The score rises linearly from zero at ${value(a)} to one at ${value(b)}.`
      : a === 0
        ? ""
        : `Below ${value(a)}, the score is zero.`;
  const right =
    c === undefined
      ? "There is no upper limit."
      : c === d
        ? `Above ${value(c)}, the score is zero.`
        : `The score falls linearly to zero at ${value(d)}.`;
  return `Full score ${full}. ${left} ${right}`;
}

function curveGroups(rule, selected) {
  const groups = new Map();
  for (const key of rule.appliesTo) {
    const points = displayPoints(rule.source.attribute, rule.trapezoids[key]);
    const id = points.join(",");
    if (!groups.has(id))
      groups.set(id, {
        points,
        keys: [],
        number: groups.size + 1,
        color: color(key),
      });
    const group = groups.get(id);
    group.keys.push(key);
    if (key === selected) group.color = color(key);
  }
  return [...groups.values()];
}

function RuleMatrix({ criteria, criterion, selected, choose, changed }) {
  return (
    <div className="rule-scroll">
      <table
        className="rule-matrix"
        aria-label="Surface requirements by rooftop function"
      >
        <thead>
          <tr>
            <th scope="col">Criterion / CityJSON attribute</th>
            {roofFunctionKeys.map((key) => {
              const label = functionMetadata[key].label;
              const target = criteria[criterion].appliesTo.includes(key)
                ? criterion
                : surfaceKeys.find((k) => criteria[k].appliesTo.includes(key));
              return (
                <th key={key} scope="col">
                  <Button
                    aria-pressed={key === selected}
                    onClick={() => choose(target, key)}
                  >
                    <span style={{ backgroundColor: color(key) }} />
                    {label.replace(" · ", " ")}
                  </Button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {surfaceKeys.map((k) => {
            const rule = criteria[k];
            return (
              <tr key={k} data-current={criterion === k}>
                <th scope="row">
                  <Button
                    aria-pressed={criterion === k}
                    onClick={() =>
                      choose(
                        k,
                        rule.appliesTo.includes(selected)
                          ? selected
                          : rule.appliesTo[0],
                      )
                    }
                  >
                    {rule.label}
                    <code>{rule.source.attribute}</code>
                  </Button>
                </th>
                {roofFunctionKeys.map((key) => (
                  <td key={key} data-current={key === selected}>
                    {rule.appliesTo.includes(key) ? (
                      <Button
                        aria-label={`${rule.label} for ${functionMetadata[key].label}${changed(k, key) ? ", draft change" : ""}`}
                        aria-pressed={k === criterion && key === selected}
                        onClick={() => choose(k, key)}
                      >
                        <Check size={15} aria-hidden="true" />
                        {changed(k, key) && <sup>*</sup>}
                      </Button>
                    ) : (
                      <>
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">Does not apply</span>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PointFields({ rule, raw, points, step, onChange }) {
  const [previous, setPrevious] = useState(null);
  const open = points.length === 2;
  function toggle(checked) {
    const [a, b] = points;
    if (checked) {
      setPrevious(points);
      const limit = openLimit(rule.source.attribute);
      onChange([a, b, limit, limit]);
    } else {
      const upper = Math.max(b, previous?.[2] ?? b + step);
      onChange([a, b, upper, Math.max(upper, previous?.[3] ?? upper + step)]);
    }
  }
  return (
    <div className="assessment-parameters">
      {pointLabels.map((label, i) => (
        <Field key={label}>
          <FieldLabel>
            <span aria-hidden="true">{"ABCD"[i]} · </span>
            <span className="sr-only">{rule.label} </span>
            {label}
          </FieldLabel>
          {open && i >= 2 ? (
            <span className="rule-unbounded">Unbounded</span>
          ) : (
            <NumberInput
              value={points[i]}
              min={points[i - 1]}
              max={points[i + 1]}
              step={0.01}
              required
              format={{ useGrouping: false, maximumFractionDigits: 2 }}
              onValueChange={(value) => {
                if (value !== null) onChange(raw.with(i, value));
              }}
            >
              <NumberInputGroup>
                <NumberInputControl />
              </NumberInputGroup>
            </NumberInput>
          )}
        </Field>
      ))}
      <Field className="rule-open-end">
        <Checkbox checked={open} onCheckedChange={toggle}>
          <CheckboxIndicator>
            <Check size={14} aria-hidden="true" />
          </CheckboxIndicator>
        </Checkbox>
        <FieldLabel>No upper limit</FieldLabel>
      </Field>
    </div>
  );
}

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
  const groups = curveGroups(rule, selected);
  const name = functionMetadata[selected].label;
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
      <div className="rule-heading">
        <h2>Which requirements apply?</h2>
        <small>✓ Applies · — Does not apply · * Draft change</small>
      </div>
      <RuleMatrix {...{ criteria, criterion, selected, choose, changed }} />
      <details>
        <summary>
          Where do these values come from? How is capacity calculated?
        </summary>
        <p>
          Each row reads a field on the CityJSON <code>RoofSurface</code> in{" "}
          <code>geometry[].semantics.surfaces[]</code>. Only checked
          requirements count for each function.
        </p>
        <p>
          Capacity is the lowest known requirement score multiplied by the mean
          of known Building preference scores, rounded to two decimals. The
          factor defaults to 1 when no preferences can be scored.
        </p>
        <p>
          A zero capacity is Excluded. No known requirements means Unscored.
          Missing requirements make a positive capacity Unverified. Otherwise, a
          capacity of {draft.feasibilityThreshold.toFixed(2)} or above is
          Feasible and a lower score is Weak.
        </p>
        <p>
          The Building attribute <code>+building-load-bearing-capacity</code> is
          checked separately. {name} requires{" "}
          {criteria["load-bearing-capacity"].trapezoids[selected][1]} points.
        </p>
      </details>
      <div className="rule-workspace">
        <fieldset>
          <legend>
            {rule.label}
            {rule.unit !== "–" && ` (${rule.unit})`}
          </legend>
          <code>
            {rule.source.scope} · {rule.source.attribute}
          </code>
          <p>{chart.description}</p>
          <MembershipGraph
            key={criterion}
            groups={groups}
            chart={chart}
            selected={selected}
            onSelect={(key) => choose(criterion, key)}
            onMove={(i, value) => edit(raw.with(i, value))}
          />
          <div className="rule-description">
            <strong>
              <ColorSwatch color={color(selected)} /> {name} · {rule.label}
            </strong>
            <p>{describe(points, rule.unit)}</p>
          </div>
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
              Drag A–D horizontally or enter exact values. Keep A ≤ B ≤ C ≤ D.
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
        </fieldset>
        <aside>
          <h3>Rooftop functions</h3>
          <p>
            Select a label to edit its curve. Functions grouped under one number
            have identical points.
          </p>
          {groups.map((group) => (
            <div className="curve-group" key={group.keys[0]}>
              <span>{group.number}</span>
              <div>
                {group.keys.map((key) => (
                  <Button
                    key={key}
                    aria-pressed={key === selected}
                    onClick={() => choose(criterion, key)}
                  >
                    <ColorSwatch color={color(key)} />
                    {functionMetadata[key].label}
                  </Button>
                ))}
              </div>
            </div>
          ))}
          <div className="rule-description">
            <strong>
              <ColorSwatch color={color(selected)} /> {name}
            </strong>
            <p>{descriptions[selected]}</p>
          </div>
          <small>
            Edits affect only {name}, even when other functions share its curve.
          </small>
        </aside>
      </div>
      <footer className="assessment-rule-actions">
        <output>
          {count
            ? `${count} draft change${count === 1 ? "" : "s"}. Applying recalculates all surfaces and clears combination results.`
            : message || "Rules apply to all roof surfaces."}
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
