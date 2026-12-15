import { rooftopStyleByColour } from "../roof-function-colormaps";
import { defaultRoofRules } from "../roof-function-engine/rules";

export function functionColor(key) {
  return rooftopStyleByColour.get(defaultRoofRules.functionMetadata[key].colour)
    .accent;
}
