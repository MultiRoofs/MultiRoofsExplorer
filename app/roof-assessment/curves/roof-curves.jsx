"use client";

import { Button } from "@ui-sdk/react/button";
import { ColorSwatch } from "../../color-swatch";
import {
  defaultRoofRules,
  roofFunctionKeys,
} from "../../roof-function-engine/rules";
import { functionColor } from "../function-color";
import { charts, displayPoints } from "../surface-criteria";
import { MembershipGraph } from "./membership-graph";

const { functionMetadata } = defaultRoofRules;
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
        color: functionColor(key),
      });
    const group = groups.get(id);
    group.keys.push(key);
    if (key === selected) group.color = functionColor(key);
  }
  return [...groups.values()];
}

export function RoofCurves({
  rule,
  criterion,
  selected,
  onSelect,
  onMove,
  inspection,
  children,
}) {
  const chart = charts[criterion];
  const name = functionMetadata[selected].label;
  const points = displayPoints(
    rule.source.attribute,
    rule.trapezoids[selected],
  );
  const groups = curveGroups(rule, selected);
  return (
    <div className="rule-workspace">
      <fieldset>
        <legend>
          {rule.label}
          {rule.unit !== "–" && ` (${rule.unit})`}
        </legend>
        <div className="curve-criterion-details">
          <p className="curve-criterion-description">{chart.description}</p>
          <p className="curve-source">
            {rule.source.scope} attribute <code>{rule.source.attribute}</code>
          </p>
        </div>
        <MembershipGraph
          key={criterion}
          groups={groups}
          chart={chart}
          selected={selected}
          onSelect={onSelect}
          onMove={onMove}
          inspection={inspection}
        />
        {!inspection && children}
        <div className="rule-description">
          <strong>
            <ColorSwatch color={functionColor(selected)} /> {name} ·{" "}
            {rule.label}
          </strong>
          <p>{describe(points, rule.unit)}</p>
        </div>
        {inspection && children}
      </fieldset>
      <aside>
        <h3>Rooftop functions</h3>
        <p>
          Select a function to highlight its curve. Functions with the same
          number share a curve.
        </p>
        <div className="curve-function-list">
          {roofFunctionKeys.map((key) => {
            const group = groups.find(({ keys }) => keys.includes(key));
            return (
              <div className="curve-function" key={key}>
                <span aria-hidden="true">{group?.number ?? "—"}</span>
                <Button
                  aria-description={group && `Curve ${group.number}`}
                  disabled={!group}
                  aria-pressed={key === selected}
                  onClick={() => onSelect(key)}
                >
                  <ColorSwatch color={functionColor(key)} />
                  {functionMetadata[key].label}
                </Button>
              </div>
            );
          })}
        </div>
        <div className="rule-description">
          <strong>
            <ColorSwatch color={functionColor(selected)} /> {name}
          </strong>
          <p>{descriptions[selected]}</p>
        </div>
        <small>
          {inspection
            ? "Curves use the applied rules. Testing a value leaves the roof and the rules unchanged."
            : `Edits affect only ${name}, even when other functions share its curve.`}
        </small>
      </aside>
    </div>
  );
}
