import type { Place } from "../../services/contracts";
import type { TripPrefs } from "../../stores/appStore";
import { normalizePlaceName, placeLocality } from "./placeContext";

type DraftResult =
  | { kind: "ready"; draft: TripPrefs }
  | { kind: "included"; draft: TripPrefs }
  | { kind: "different-destination" | "full" | "unmapped" };

export function addPlaceToDraft(
  place: Pick<Place, "name" | "cityName" | "stateName">,
  draft: TripPrefs | null,
  relaxedPace: boolean,
): DraftResult {
  const destination = placeLocality(place);
  if (!destination) return { kind: "unmapped" };
  if (draft?.destination.trim() && ![destination, place.cityName, place.stateName].some(
    name => normalizePlaceName(name) === normalizePlaceName(draft.destination),
  )) return { kind: "different-destination" };

  const stateWide = place.cityName && place.stateName &&
    normalizePlaceName(draft?.destination) === normalizePlaceName(place.stateName);
  const requestedStop = stateWide ? `${place.name} (${place.cityName})` : place.name;
  const previous = draft?.constraints?.mustVisit?.trim() ?? "";
  if (draft && [previous, ...previous.split(/[\n;,]+/)].some(name =>
    normalizePlaceName(name) === normalizePlaceName(requestedStop),
  )) return { kind: "included", draft };

  const mustVisit = [previous, requestedStop].filter(Boolean).join("\n");
  if (mustVisit.length > 300) return { kind: "full" };

  // These are the existing planner's defaults. Empty dates let it choose its usual starting window.
  const defaults: TripPrefs = {
    destination, origin: "", startDate: "", endDate: "", budget: 40000, currency: "INR",
    travelers: 2, pace: relaxedPace ? "relaxed" : "moderate", interests: [],
    stayType: "budget", transportMode: "any",
  };
  return {
    kind: "ready",
    draft: { ...defaults, ...draft, destination: draft?.destination.trim() || destination, constraints: { ...draft?.constraints, mustVisit } },
  };
}
