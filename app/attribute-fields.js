import {
  collectAttributeFields,
  collectAttributeValues,
  collectSurfaceAttributeValues,
} from "vimoc/cityjson-core/attributes";
import { rooftopStyleByColour } from "./roof-function-colormaps";
import {
  defaultRoofRules,
  roofFunctionKeys,
} from "./roof-function-engine/rules";

export const displayMode = { kind: "best" };
const rooftopFunctionAttribute = "+rooftop-function";
export const rooftopFunctionGroup = "rooftop-function";
const scopeLabels = {
  [rooftopFunctionGroup]: "Rooftop function capacities",
  object: "Object attributes",
  surface: "Surface attributes",
};

export function rooftopFunctionEntries(dataset) {
  return collectSurfaceAttributeValues(
    dataset,
    rooftopFunctionAttribute,
    displayMode,
  );
}

export function fieldGroups(dataset) {
  const keys = collectAttributeFields(dataset, displayMode);
  const { functionMetadata } = defaultRoofRules;
  const functionFields =
    dataset.hasMultiRoofsExtension &&
    keys.surface.includes(rooftopFunctionAttribute)
      ? roofFunctionKeys.map((key) => {
          const metadata = functionMetadata[key];
          const style = rooftopStyleByColour.get(metadata.colour);
          return {
            key,
            scope: "surface",
            value: `${rooftopFunctionGroup}/${key}`,
            label: metadata.label,
            rooftopFunction: true,
            defaultPalette: style?.palette,
            accentColor: style?.accent,
          };
        })
      : [];
  if (functionFields.length) {
    keys.surface = keys.surface.filter(
      (key) => key !== rooftopFunctionAttribute,
    );
  }
  const fieldsByScope = Object.entries(keys).map(([scope, names]) => [
    scope,
    names.map((key) => ({
      key,
      scope,
      value: `${scope}/${key}`,
      label: keys[scope === "object" ? "surface" : "object"].includes(key)
        ? `${key} (${scope})`
        : key,
    })),
  ]);
  return [[rooftopFunctionGroup, functionFields], ...fieldsByScope]
    .filter(([, fields]) => fields.length)
    .map(([value, children]) => ({
      value,
      label: scopeLabels[value],
      children,
    }));
}

export function* fieldEntries(dataset, field) {
  const { scope, key, rooftopFunction } = field;
  if (rooftopFunction) {
    for (const [surfaceKey, scores] of rooftopFunctionEntries(dataset)) {
      const score =
        scores && typeof scores === "object" && Object.hasOwn(scores, key)
          ? scores[key]
          : null;
      yield [
        surfaceKey,
        Number.isFinite(score) && score >= 0 && score <= 1 ? score : null,
      ];
    }
  } else if (scope === "surface") {
    yield* collectSurfaceAttributeValues(dataset, key, displayMode);
  } else {
    yield* collectAttributeValues(dataset, key, true, displayMode);
  }
}
