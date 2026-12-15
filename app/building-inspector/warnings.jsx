import { surfaceLabel } from "../roof-assessment/roof-selection";
import { functionLabel } from "./format";

const warningDetails = {
  "missing-load-bearing-capacity":
    "The building’s load-bearing capacity is unknown.",
  "unresolved-aggregation":
    "Whole-roof suitability needs an aggregation method.",
};

export function WarningList({ warnings }) {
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
