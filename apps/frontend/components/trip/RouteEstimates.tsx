import Text from "../common/ReadableText";
import { desk } from "./PlanningDesk";
import type { schedule } from "../../lib/daySchedule";
type Rows = ReturnType<typeof schedule>;
export function RouteEstimates({ before, after }: { before: Rows; after: Rows }) {
  const travel = (rows: typeof after) => rows.reduce((sum, r) => sum + r.transfer, 0);
  const fees = (rows: typeof after) =>
    rows.every((r) => r.place?.entryFee != null)
      ? rows.reduce((sum, r) => sum + (r.place?.entryFee ?? 0), 0)
      : null;
  return (
    <>
      <Text style={desk.note}>
        Estimated transfers · {travel(before)} → {travel(after)} min
      </Text>
      <Text style={desk.note}>
        {fees(before) === null || fees(after) === null
          ? "Some entry fees are unknown. Keep the original day budget as a guide."
          : "Listed entry fees per person · ₹" + fees(before) + " → ₹" + fees(after)}
      </Text>
    </>
  );
}
