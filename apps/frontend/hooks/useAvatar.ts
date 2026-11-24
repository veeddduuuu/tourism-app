import { useAvatarStore, avatarStore } from "../stores/avatarStore";

/**
 * Hook providing reactive avatar state and methods to trigger mascot expressions and speech.
 *
 * Example:
 * ```tsx
 * const { expression, message, speak, react } = useAvatar();
 *
 * useEffect(() => {
 *   react("welcome");
 * }, []);
 * ```
 */
export function useAvatar() {
  const expression = useAvatarStore((s) => s.expression);
  const message = useAvatarStore((s) => s.message);
  const visible = useAvatarStore((s) => s.visible);
  const activityStatus = useAvatarStore((s) => s.activityStatus);

  return {
    expression,
    message,
    visible,
    activityStatus,
    setExpression: avatarStore.setExpression,
    speak: avatarStore.speak,
    dismiss: avatarStore.dismiss,
    react: avatarStore.react,
    setVisible: avatarStore.setVisible,
  };
}
