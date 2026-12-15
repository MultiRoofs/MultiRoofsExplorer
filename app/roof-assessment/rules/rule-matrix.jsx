import { Button } from "@ui-sdk/react/button";
import { Check } from "lucide-react";
import {
  defaultRoofRules,
  roofFunctionKeys,
} from "../../roof-function-engine/rules";
import { functionColor } from "../function-color";
import { surfaceKeys } from "../surface-criteria";

const { functionMetadata } = defaultRoofRules;

export function RuleMatrix({ criteria, criterion, selected, choose, changed }) {
  const load = criteria["load-bearing-capacity"];
  return (
    <div className="rule-scroll">
      <table
        className="rule-matrix"
        aria-label="Assessment requirements by rooftop function"
      >
        <thead>
          <tr>
            <th scope="col">Criterion</th>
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
                    <span style={{ backgroundColor: functionColor(key) }} />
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
        <tbody className="rule-building-check">
          <tr>
            <th scope="row">{load.label}</th>
            {roofFunctionKeys.map((key) => (
              <td key={key} data-current={key === selected}>
                {load.appliesTo.includes(key) ? load.trapezoids[key][1] : "—"}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
