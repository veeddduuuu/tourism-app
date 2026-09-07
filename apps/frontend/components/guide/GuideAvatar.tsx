import React from "react";
import MascotAvatar from "./MascotAvatar";
import { type AvatarExpression } from "../../constants/avatarExpressions";
import type { Gender, AgeGroup } from "../../stores/appStore";

export interface GuideAvatarProps {
  gender?: Gender;
  age?: AgeGroup;
  color?: string; // clothing / role accent
  size?: number;
  background?: boolean;
  skin?: string;
  /** Guide id — for backward compatibility */
  id?: string;
  /** Expression to display (defaults to idle) */
  expression?: AvatarExpression;
  showRing?: boolean;
  ringColor?: string;
  testID?: string;
}

/**
 * @deprecated GuideAvatar is deprecated in favor of MascotAvatar for the single-mascot (Aarohi) architecture.
 * This component acts as a backward-compatible facade forwarding calls to MascotAvatar.
 */
export default function GuideAvatar({
  color = "#FF6B35",
  size = 96,
  background = true,
  expression = "idle",
  showRing = true,
  ringColor,
  testID = "deprecated-guide-avatar",
}: GuideAvatarProps) {
  return (
    <MascotAvatar
      expression={expression}
      size={size}
      showRing={showRing ?? background}
      ringColor={ringColor ?? color}
      testID={testID}
    />
  );
}
