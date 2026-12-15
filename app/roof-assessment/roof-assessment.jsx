"use client";

import { Button } from "@ui-sdk/react/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { roofSurfaceKey } from "../roof-function-engine";
import { RoofSelection } from "./roof-selection";
import { RoofRules } from "./rules/roof-rules";

const percent = new Intl.NumberFormat("en", { style: "percent" });
function CombinationScores({ scores, options }) {
  return (
    <Collapsible>
      <CollapsibleTrigger>Combination results</CollapsibleTrigger>
      <CollapsiblePanel>
        <table aria-label="Roof combination results">
          <thead>
            <tr>
              <th scope="col">Combination</th>
              <th scope="col">Suitability</th>
            </tr>
          </thead>
          <tbody>
            {options.map(({ id, label, layout }) => {
              const { score, status, certainty, borderline } = scores[id];
              return (
                <tr key={id}>
                  <th scope="row">
                    {id} · {label}
                    <small>{layout}</small>
                  </th>
                  <td>
                    {status}
                    {score !== null && ` · ${percent.format(score)}`}
                    {borderline && " · Borderline"}
                    <small>{percent.format(certainty)} certainty</small>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CollapsiblePanel>
    </Collapsible>
  );
}

export function RoofAssessment({
  controller,
  assessment,
  appliedRules,
  onApplyRules,
  combinations,
  onCalculateCombinations,
}) {
  const { surfaceCount } = assessment;
  return (
    <Dialog controller={controller}>
      <DialogBackdrop />
      <DialogContent className="roof-assessment" initialFocus="content">
        <header>
          <DialogTitle>Roof assessment</DialogTitle>
          <DialogClose>Close</DialogClose>
        </header>
        <Tabs defaultValue="rules">
          <TabsList aria-label="Roof assessment views">
            <TabsTab value="rules">Criteria</TabsTab>
            <TabsTab value="results">Combinations</TabsTab>
          </TabsList>
          <TabsPanel value="rules" keepMounted>
            <RoofRules appliedRules={appliedRules} onApply={onApplyRules} />
          </TabsPanel>
          <TabsPanel value="results">
            <div className="assessment-body">
              {surfaceCount > 0 && (
                <div className="assessment-combination-actions">
                  <Button
                    className="primary-action"
                    disabled
                    focusableWhenDisabled
                    onClick={onCalculateCombinations}
                    pendingAnnouncement="Calculating combinations"
                    render={(props, { pending, error }) => (
                      <button {...props}>
                        {pending
                          ? "Calculating combinations…"
                          : error
                            ? "Retry combination calculation"
                            : "Calculate combinations"}
                      </button>
                    )}
                  />
                  <output>
                    {combinations &&
                      `Combinations calculated for ${surfaceCount} ${surfaceCount === 1 ? "roof surface" : "roof surfaces"}.`}
                  </output>
                </div>
              )}
              {combinations ? (
                <RoofSelection assessment={assessment}>
                  {(roof) => (
                    <CombinationScores
                      scores={combinations.get(roofSurfaceKey(roof))}
                      options={appliedRules.combinations}
                    />
                  )}
                </RoofSelection>
              ) : (
                <p>
                  {surfaceCount
                    ? "Calculate combinations to inspect layouts for each surface."
                    : "No LoD2.2 roof surfaces."}
                </p>
              )}
            </div>
          </TabsPanel>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
