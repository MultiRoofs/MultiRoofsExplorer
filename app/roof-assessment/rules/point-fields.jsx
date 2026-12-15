import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import {
  NumberInput,
  NumberInputControl,
  NumberInputGroup,
} from "@ui-sdk/react/number-input";
import { Check } from "lucide-react";
import { useState } from "react";
import { openLimit } from "../surface-criteria";

const pointLabels = [
  "Lower cutoff",
  "Lower bound",
  "Upper bound",
  "Upper cutoff",
];

export function PointFields({ rule, raw, points, step, onChange }) {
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
            <span aria-hidden="true" className="rule-point-marker">
              {"ABCD"[i]}
            </span>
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
