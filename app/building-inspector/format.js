import { defaultRoofRules } from "../roof-function-engine/rules";

const { functionMetadata } = defaultRoofRules;
export const scoreText = (score) =>
  score === null ? "Unknown" : score.toFixed(2);
export const functionLabel = (key) => functionMetadata[key].label;
export const displayStatus = {
  incomplete: "Incomplete",
  within: "Within limit",
  exceeds: "Exceeds limit",
};

export function measurement(value, unit) {
  if (value === null) return "Missing";
  const suffix = unit === "degrees" ? "°" : unit === "–" ? "" : ` ${unit}`;
  return `${Number(value.toFixed(3))}${suffix}`;
}
