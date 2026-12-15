import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import {
  NumberInput,
  NumberInputControl,
  NumberInputGroup,
} from "@ui-sdk/react/number-input";
import { useState } from "react";
import { RoofCurves } from "../roof-assessment/curves/roof-curves";
import { AssessmentSelect } from "../roof-assessment/roof-selection";
import { surfaceKeys } from "../roof-assessment/surface-criteria";
import { roofFunctionKeys } from "../roof-function-engine/rules";
import { previewObservation } from "../roof-function-engine/scoring";
import { CapacityDetails } from "./capacity-details";
import { functionLabel, measurement, scoreText } from "./format";

const functionOptions = roofFunctionKeys.map((key) => ({
  value: key,
  label: functionLabel(key),
}));

function arithmetic({ value, score, trapezoid, unit }) {
  if (value === null) return "Missing observation. Skipped in the minimum.";
  const [a, b, c, d] = trapezoid;
  if (value >= b && value <= c)
    return `${measurement(value, unit)} is in the full-score range → 1.00`;
  if (value <= a || value >= d)
    return `${measurement(value, unit)} is at or beyond the zero-score cutoff → 0.00`;
  const ratio =
    value < b
      ? `(${value} − ${a}) / (${b} − ${a})`
      : `(${d} − ${value}) / (${d} − ${c})`;
  return `${ratio} → ${scoreText(score)}`;
}

export function SurfaceInspector({
  roof,
  group,
  appliedRules,
  initialFunction,
}) {
  const { criteria } = appliedRules;
  const [selected, setSelected] = useState(initialFunction);
  const [criterion, setCriterion] = useState(() =>
    surfaceKeys.find((key) =>
      criteria[key].appliesTo.includes(initialFunction),
    ),
  );
  const [test, setTest] = useState(null);
  const rule = criteria[criterion];
  const attribute = rule.source.attribute;
  const baseline = roof.functions[selected];
  const observed = baseline.requirements.find(
    (item) => item.attribute === attribute,
  );
  const testing = test !== null;
  const result = testing
    ? previewObservation(
        baseline,
        attribute,
        test,
        appliedRules.feasibilityThreshold,
      )
    : baseline;
  const byAttribute = new Map(
    result.requirements.map((item) => [item.attribute, item]),
  );
  function chooseCriterion(key) {
    if (criterion !== key) setTest(null);
    setCriterion(key);
  }
  function chooseFunction(key) {
    if (!rule.appliesTo.includes(key))
      chooseCriterion(
        surfaceKeys.find((k) => criteria[k].appliesTo.includes(key)),
      );
    setSelected(key);
  }
  const trial = testing ? byAttribute.get(attribute) : null;
  return (
    <section className="surface-inspection">
      <div className="rule-heading">
        <h2>Surface suitability</h2>
        <AssessmentSelect
          label="Rooftop function"
          items={functionOptions}
          value={selected}
          onValueChange={chooseFunction}
        />
      </div>
      <div className="inspector-scores">
        {surfaceKeys.map((key) => {
          const { label, source } = criteria[key];
          const item = byAttribute.get(source.attribute);
          const simulated = testing && key === criterion;
          return (
            <Button
              key={key}
              disabled={!item}
              aria-pressed={key === criterion}
              onClick={() => chooseCriterion(key)}
            >
              {label}
              <strong>{item ? scoreText(item.score) : "—"}</strong>
              {item ? measurement(item.value, item.unit) : "Does not apply"}
              {simulated && " · Test"}
            </Button>
          );
        })}
      </div>
      <CapacityDetails
        result={result}
        baseline={testing ? baseline : null}
        threshold={appliedRules.feasibilityThreshold}
        load={group.loadBearingCapacity?.checks[selected]}
        criteria={criteria}
      />
      <RoofCurves
        rule={rule}
        criterion={criterion}
        selected={selected}
        onSelect={chooseFunction}
        inspection={{ observed, trial, onTest: setTest }}
      >
        <div className="observation-controls">
          <strong>
            Observed · {measurement(observed.value, observed.unit)}
          </strong>
          <Field key={attribute}>
            <FieldLabel>
              Test value{observed.unit === "–" ? "" : ` (${observed.unit})`}
            </FieldLabel>
            <NumberInput
              value={test ?? observed.value}
              step={0.01}
              format={{ useGrouping: false, maximumFractionDigits: 3 }}
              onValueChange={(value) => setTest(value)}
            >
              <NumberInputGroup>
                <NumberInputControl />
              </NumberInputGroup>
            </NumberInput>
          </Field>
          <Button disabled={!testing} onClick={() => setTest(null)}>
            Use observed value
          </Button>
        </div>
        <p>
          Drag on the graph or enter a value to test this criterion.{" "}
          {observed.value !== null &&
            "The dashed line marks the original observation. "}
          Switching criteria clears the test.
        </p>
        <div className="score-formula">
          Observed · {arithmetic(observed)}
          {trial && <div>Test · {arithmetic(trial)}</div>}
        </div>
      </RoofCurves>
    </section>
  );
}
