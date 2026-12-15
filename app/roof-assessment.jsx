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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { useState } from "react";
import { roofSurfaceKey, summarizeBuildingRoof } from "./roof-function-engine";
import {
  roofFunctionKeys,
  defaultRoofRules as rules,
} from "./roof-function-engine/rules";

import { displayPoints, RoofRules } from "./roof-rules";

const { functionMetadata } = rules;
const functionLabel = (key) => functionMetadata[key].label;
const percent = new Intl.NumberFormat("en", { style: "percent" });
const displayStatus = {
  incomplete: "Incomplete",
  within: "Within limit",
  exceeds: "Exceeds limit",
};

const warningDetails = {
  "missing-load-bearing-capacity":
    "The building’s load-bearing capacity is unknown.",
  "unresolved-aggregation":
    "Whole-roof suitability needs an aggregation method.",
};

function AssessmentSelect({ label, items, value, onValueChange }) {
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => onValueChange(next)}
    >
      <SelectTrigger aria-label={label} className="assessment-select">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="assessment-options">
        {items.map(({ value, label }) => (
          <SelectItem key={value} value={value}>
            {label}
            <SelectItemIndicator />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function surfaceLabel(ownerId, geometryIndex, surfaceIndex) {
  return `${ownerId} · Geometry ${geometryIndex} · Surface ${surfaceIndex}`;
}

function WarningList({ warnings }) {
  if (!warnings.length) return null;
  return (
    <ul className="assessment-warnings" aria-label="Assessment warnings">
      {warnings.map((warning) => {
        const {
          buildingId,
          ownerId,
          geometryIndex,
          surfaceIndex,
          functionKey,
          rule,
          missingInput,
          reason,
          detail,
        } = warning;
        const location =
          ownerId === undefined
            ? `Building ${buildingId}`
            : `Building ${buildingId} · ${surfaceLabel(ownerId, geometryIndex, surfaceIndex)}`;
        const subject = functionKey && functionLabel(functionKey);
        return (
          <li key={JSON.stringify(warning)}>
            <strong>{subject ? `${location} · ${subject}` : location}</strong>
            <span>
              {detail ??
                warningDetails[reason] ??
                `The ${rule} rule needs ${missingInput}.`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function BuildingSummary({ building, surfaces, loadBearingCapacity }) {
  const summary = summarizeBuildingRoof(building.id, surfaces);
  return (
    <section>
      <h2>Building summary</h2>
      {summary.status === "empty" ? (
        <p>No LoD2.2 roof surfaces.</p>
      ) : (
        <>
          <p>
            {summary.surfaceCount}{" "}
            {summary.surfaceCount === 1 ? "roof surface" : "roof surfaces"}.
            Whole-roof suitability is incomplete.
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">Function</th>
                <th scope="col">Surface counts by status</th>
              </tr>
            </thead>
            <tbody>
              {roofFunctionKeys.map((key) => (
                <tr key={key}>
                  <th scope="row">{functionLabel(key)}</th>
                  <td>
                    {Object.entries(summary.functions[key])
                      .filter(([, count]) => count > 0)
                      .map(
                        ([status, count]) =>
                          `${count} ${displayStatus[status] ?? status}`,
                      )
                      .join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p>
        Building load-bearing capacity ·{" "}
        {displayStatus[loadBearingCapacity.status]}
        {loadBearingCapacity.availableCapacity !== null &&
          ` · Available ${loadBearingCapacity.availableCapacity} points · ${loadBearingCapacity.exceedances.length} exceedances`}
      </p>
      <WarningList
        warnings={[...summary.warnings, ...loadBearingCapacity.warnings]}
      />
    </section>
  );
}

function RuleEvidence({ requirement }) {
  const { attribute, unit, value, trapezoid, score } = requirement;
  const [lowerCutoff, lowerBound, upperBound = "∞", upperCutoff = "∞"] =
    displayPoints(attribute, trapezoid);
  return (
    <small>
      <code>{attribute}</code> {value === null ? "missing" : `${value} ${unit}`}
      {score !== null && ` → ${percent.format(score)}`}
      {` · Range ${lowerBound}–${upperBound} ${unit} · Cutoffs ${lowerCutoff}–${upperCutoff}`}
    </small>
  );
}

function SurfaceScores({ roof, loadBearingCapacityChecks }) {
  return (
    <>
      <table>
        <thead>
          <tr>
            <th scope="col">Function</th>
            <th scope="col">Suitability</th>
            <th scope="col">Required load-bearing capacity</th>
          </tr>
        </thead>
        <tbody>
          {roofFunctionKeys.map((key) => {
            const {
              score,
              status,
              certainty,
              borderline,
              requirements,
              preferences,
            } = roof.functions[key];
            const capacityCheck = loadBearingCapacityChecks[key];
            return (
              <tr key={key}>
                <th scope="row">{functionLabel(key)}</th>
                <td>
                  {displayStatus[status] ?? status}
                  {score !== null && ` · ${percent.format(score)}`}
                  {borderline && " · Borderline"}
                  {certainty !== null && (
                    <small>{percent.format(certainty)} certainty</small>
                  )}
                  {requirements.map((requirement) => (
                    <RuleEvidence
                      key={requirement.attribute}
                      requirement={requirement}
                    />
                  ))}
                  {preferences
                    .filter(({ score }) => score !== null)
                    .map(({ name, value, score, unit }) => (
                      <small key={name}>
                        {name} · {String(value)}
                        {unit && ` ${unit}`} → {percent.format(score)}
                      </small>
                    ))}
                </td>
                <td>
                  {capacityCheck.requiredCapacity} points
                  <small>{displayStatus[capacityCheck.status]}</small>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <WarningList warnings={roof.warnings} />
    </>
  );
}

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

function BuildingAssessment({
  assessment: { building, surfaces, loadBearingCapacity },
  combinations,
  combinationOptions,
}) {
  const [selected, setSelected] = useState(null);
  const items = surfaces.map((roof) => ({
    value: roofSurfaceKey(roof),
    label: surfaceLabel(roof.owner.id, roof.geometryIndex, roof.surfaceIndex),
  }));
  const selectedIndex =
    selected === null ? 0 : items.findIndex(({ value }) => value === selected);
  const roof = surfaces[selectedIndex];
  const combinationScores = combinations?.get(items[selectedIndex]?.value);
  return (
    <>
      <BuildingSummary
        building={building}
        surfaces={surfaces}
        loadBearingCapacity={loadBearingCapacity}
      />
      {roof && (
        <section>
          <h2>Surface suitability</h2>
          <AssessmentSelect
            label="Roof surface"
            items={items}
            value={items[selectedIndex].value}
            onValueChange={setSelected}
          />
          {combinationScores && (
            <CombinationScores
              scores={combinationScores}
              options={combinationOptions}
            />
          )}
          <SurfaceScores
            roof={roof}
            loadBearingCapacityChecks={loadBearingCapacity.checks}
          />
        </section>
      )}
    </>
  );
}

function AssessmentContent({ buildings, combinations, combinationOptions }) {
  const [selected, setSelected] = useState(null);
  if (!buildings.length) return <p>No LoD2.2 roof surfaces.</p>;
  const assessment =
    buildings.find(({ building }) => building.id === selected) ??
    buildings.find(({ surfaces }) => surfaces.length > 0) ??
    buildings[0];
  return (
    <>
      <AssessmentSelect
        label="Building"
        items={buildings.map(({ building }) => ({
          value: building.id,
          label: `Building ${building.id}`,
        }))}
        value={assessment.building.id}
        onValueChange={setSelected}
      />
      <BuildingAssessment
        key={assessment.building.id}
        assessment={assessment}
        combinations={combinations}
        combinationOptions={combinationOptions}
      />
    </>
  );
}

export function RoofAssessment({
  controller,
  buildings,
  surfaceCount,
  appliedRules,
  onApplyRules,
  combinations,
  onCalculateCombinations,
}) {
  const combinationOptions = appliedRules.combinations;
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
            <TabsTab value="rules">Rules</TabsTab>
            <TabsTab value="results">Results &amp; combinations</TabsTab>
          </TabsList>
          <TabsPanel value="rules" keepMounted>
            <RoofRules appliedRules={appliedRules} onApply={onApplyRules} />
          </TabsPanel>
          <TabsPanel value="results" keepMounted>
            <div className="assessment-body">
              {surfaceCount > 0 && (
                <div className="assessment-combination-actions">
                  <Button
                    className="primary-action"
                    disabled={Boolean(combinations)}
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
              <AssessmentContent
                buildings={buildings}
                combinations={combinations}
                combinationOptions={combinationOptions}
              />
            </div>
          </TabsPanel>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
