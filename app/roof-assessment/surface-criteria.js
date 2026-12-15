import { defaultRoofRules } from "../roof-function-engine/rules";

export const surfaceKeys = Object.keys(defaultRoofRules.criteria).filter(
  (key) => defaultRoofRules.criteria[key].source.scope === "RoofSurface",
);
export const charts = {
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
// These workbook placeholders are specific to their measurement units.
export function openLimit(attribute) {
  if (attribute === "mr_roof-sun-hours") return 99;
  if (attribute === "mr_roof-irradiance") return 9999;
  return 999999;
}

export function displayPoints(attribute, points) {
  return points[2] === openLimit(attribute) ? points.slice(0, 2) : points;
}
