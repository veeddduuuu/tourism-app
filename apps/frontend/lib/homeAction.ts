import type { TripPlan } from "../services/contracts";
import type { TripPrefs } from "../stores/appStore";

export function homeAction(
  plan: TripPlan | null, draft: TripPrefs | null, today: string, tracking: boolean,
) {
  if (plan && (tracking || (plan.start_date <= today && today <= plan.end_date))) {
    return { kind: "active", plan } as const;
  }
  if (draft) return { kind: "draft", draft } as const;
  if (plan && plan.start_date > today) return { kind: "upcoming", plan } as const;
  return { kind: "new" } as const;
}
