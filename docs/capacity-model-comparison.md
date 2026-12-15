# Why the two scoring documents give different answers

Use [Roof function engine](roof-function-engine.md) for the assessment UI. It answers **how suitable is this surface for each function?** The opening model in [Fuzzy membership](fuzzy-membership.md) asks **how should a total probability of one be distributed across categories?** Those questions lead to different interpretations of the same observations. A roof can score 1.00 for several functions simultaneously.

The fuzzy note contains several alternatives, including arithmetic and geometric means. Only its opening equation prescribes normalisation across categories. Its trapezoid illustrations are useful for explaining a single criterion. Its example parameters, suggested positive floor and aggregation methods would change the results of the app.

## What differs, and why it matters

| Decision | Fuzzy membership note | Current single-surface engine |
| --- | --- | --- |
| Unit of analysis | Building attributes and seven example categories | One semantic roof surface and nine independently assessed functions, with preferences from the parent Building |
| Applicability | Combines available attributes for each category | First filters by scope and `appliesTo`. Even a complete tuple has no effect on a function outside that list. |
| Meaning of four numbers | Full-score lower and upper bounds followed by left and right **distances** | Four ordered **coordinates** A, B, C, D. Full score from B through C inclusive. Equal neighbours are valid. |
| Outside the range | Recommends a small positive floor to keep products alive | Exact zero. A known zero sets the minimum to zero and excludes the function. |
| Combining requirements | Starts with prior × product of weighted memberships. Later suggests weighted geometric or arithmetic means. | Lowest known surface requirement. Several moderate scores do not compound. A higher score elsewhere cannot compensate for a failure. |
| Preferences | No equivalent separate stage. Priors weight categories and exponents weight attributes. | Arithmetic mean of scorable applicable Building preferences, including zeros. Multiplies the minimum once. Defaults to 1 if none can be scored. |
| Across functions | The opening formula divides by the total across categories. Changing one category can affect all the others. | No cross-function denominator. Changing a Mobility rule leaves Water unchanged. |
| Missing inputs | Skips missing factors and suggests entropy as an uncertainty measure | Skips unknown scores in the minimum and mean. Certainty is the fraction of applicable requirements and preferences with scores. Status separately records missing requirements. |
| Rounding and decisions | No equivalent decision sequence | Rounds each membership to two decimals, keeps the preference mean at calculation precision, then rounds the product to two decimals before determining status. |

The distinction is visible even with two equally weighted scores of 0.80 and 0.60. The raw product is 0.48, the geometric mean is about 0.69, the arithmetic mean is 0.70 and the engine minimum is 0.60 before preferences. The normalised probability also needs the other categories. If two categories each have perfect scores and equal priors, the opening equation assigns each 0.50. The engine can assign both 1.00 with neutral preferences. Neither capacity implies that a combined layout is feasible.

## Reading the curve correctly

For a finite rule, translate the note's tuple `[L, U, leftWidth, rightWidth]` into `[L − leftWidth, L, U, U + rightWidth]` before comparing shapes. That translation aligns the breakpoints only. The note's positive floor still changes membership.

The [scorer](../app/roof-function-engine/scoring.js) tests the full-score interval first. This order matters at coincident points.

1. If B ≤ x ≤ C, return 1.
2. Otherwise, if x ≤ A or x ≥ D, return 0.
3. On the rising edge, return (x − A) / (B − A). On the falling edge, return (D − x) / (D − C). Round to two decimals.

For Water, slope uses [0, 0, 0, 10]. Exactly 0° earns 1, 0.4° earns 0.96 and 10° earns 0. The coincident points never require division by zero. The note's illustrative 0.03 floor would keep a failed slope above zero.

**Open ends and applicability are separate.** In [the project rules](../app/roof-function-engine/rules.json), Mobility area has a full-score upper limit and cutoff of 999999. Utilities area has a stored curve but is outside `appliesTo`. The prototype labels known placeholder upper ends as open. The engine still compares finite numerical placeholders literally. Only null upper coordinates in numerical preferences are converted to infinity. A future editor must retain that distinction when saving. Treating every occurrence of 99 as infinity could corrupt a genuine threshold.

## Following one result from input to status

In [workbook v9](20261202%20-%20MultiRoofs%20workbook%20v9.xlsx), see **1 Settings** blocks A and A2 and **2 Capacity** block F, row 97 (R1, Orange). The [R1 Mobility test](../tests/roof-function-engine.spec.js) reproduces the capacity using the application's inputs.

| Step | App fixture |
| --- | --- |
| Area on the selected RoofSurface | `mr_roof-surface-area` = 47.1 m². (47.1 − 35) / (50 − 35) = 0.8066… → 0.81. |
| Other applicable surface scores | Height, compactness, slope and sun hours each earn 1.00. Irradiance does not apply. Minimum = 0.81. |
| Parent Building | `+building-type` = terraced scores 0.20. `+building-monument` = false scores 1.00. Three other applicable preferences have no score. Mean = (0.20 + 1.00) / 2 = 0.60. |
| Capacity | 0.81 × 0.60 = 0.486 → **0.49**. All requirements are known. Below the default 0.50 threshold this is **Weak**. The minimum is between zero and one, so it is also **borderline**. |
| Certainty | (5 scored requirements + 2 scored preferences) / (5 applicable requirements + 5 applicable preferences) = **0.70**. |

**Workbook and app scope differ even when capacity agrees.** Row 97 shows the comparison average in K97 (0.86), minimum in L97 (0.81), preference in M97 (0.60), capacity in N97 (0.49) and certainty in O97 (1.00). The workbook counts load-bearing in that row and uses two preferences. The app includes compactness for Mobility, [checks load-bearing separately](../app/roof-function-engine/building.js) and counts three additional applicable preferences for certainty. Ownership, protected area and public transport accessibility are unscored in the fixture. The workbook's certainty should therefore not be copied into the inspector.

## How to explain incomplete results

- All applicable surface requirements unknown → **Unscored**. A preference alone cannot produce capacity.
- Rounded capacity zero → **Excluded**, even with missing observations. A zero preference mean can also produce this result.
- Positive capacity with any required surface input missing → **Unverified**.
- Otherwise, compare with the feasibility threshold. At or above it is **Feasible**, below it is **Weak**. Missing preferences alone reduce certainty without triggering Unverified.
- **Borderline** is an additional flag when the rounded minimum is strictly between 0 and 1 and capacity is nonzero. It does not measure distance to the feasibility threshold.

For an expert reading the inspector, show the measured input, applicable curve, rounded score, minimum, preference calculation and status in that order. Keep certainty alongside the result. A simulated observation should retain the original value and result for comparison.

## Evidence and limits

The repository history records the fuzzy note in `6689c2a` and the preference and capacity implementation in the later `7d2b35f`. The workbook, implementation and tests support the minimum-based interpretation. The note explores classifiers and alternative pooling methods. That difference in objectives explains the mathematical disagreement. The history alone does not establish why the authors chose one model over another.
