import { summarizeBuildingRoof } from "../roof-function-engine";
import { roofFunctionKeys } from "../roof-function-engine/rules";
import { displayStatus, functionLabel, scoreText } from "./format";
import { WarningList } from "./warnings";

export function BuildingSummary({
  roof,
  building,
  surfaces,
  loadBearingCapacity,
}) {
  const summary = summarizeBuildingRoof(building.id, surfaces);
  return (
    <section>
      <h2>Observed results</h2>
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
                <th scope="col">Selected surface</th>
                <th scope="col">Load-bearing requirement</th>
                <th scope="col">All surfaces by status</th>
              </tr>
            </thead>
            <tbody>
              {roofFunctionKeys.map((key) => (
                <tr key={key}>
                  <th scope="row">{functionLabel(key)}</th>
                  <td>
                    {scoreText(roof.functions[key].score)} ·{" "}
                    {roof.functions[key].status}
                    <small>
                      Certainty {scoreText(roof.functions[key].certainty)}
                    </small>
                  </td>
                  <td>
                    {loadBearingCapacity.checks[key].requiredCapacity} points
                    <small>
                      {displayStatus[loadBearingCapacity.checks[key].status]}
                    </small>
                  </td>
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
