import { useSyncExternalStore } from "react";
import {
  type AvatarExpression,
  type AvatarActivityStatus,
  type AvatarEvent,
  type AvatarEventContext,
  EVENT_EXPRESSION_MAP,
  expressionToStatus,
  getEventMessage,
} from "../constants/avatarExpressions";

export interface AvatarState {
  expression: AvatarExpression;
  message: string | null;
  visible: boolean;
  activityStatus: AvatarActivityStatus;
  setExpression: (expression: AvatarExpression) => void;
  speak: (text: string, durationMs?: number) => void;
  dismiss: () => void;
  react: (event: AvatarEvent, ctx?: AvatarEventContext) => void;
  setVisible: (visible: boolean) => void;
}

interface InternalState {
  expression: AvatarExpression;
  message: string | null;
  visible: boolean;
  activityStatus: AvatarActivityStatus;
}

let state: InternalState = {
  expression: "idle",
  message: null,
  visible: true,
  activityStatus: "idle",
};

let messageTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function setState(partial: Partial<InternalState>) {
  const nextExpression = partial.expression ?? state.expression;
  const nextStatus =
    partial.activityStatus ??
    (partial.expression ? expressionToStatus(nextExpression) : state.activityStatus);

  state = {
    ...state,
    ...partial,
    activityStatus: nextStatus,
  };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function clearActiveTimer() {
  if (messageTimer) {
    clearTimeout(messageTimer);
    messageTimer = null;
  }
}

// Temporary reactions that should auto-revert to "idle" once their speech/duration expires
const AUTO_REVERT_EVENTS = new Set<AvatarEvent>([
  "welcome",
  "planSuccess",
  "favourite",
  "amazing",
  "thankYou",
  "retry",
  "festivalContent",
  "lateNight",
]);

const actions = {
  setExpression: (expression: AvatarExpression) => {
    setState({
      expression,
      activityStatus: expressionToStatus(expression),
    });
  },

  speak: (text: string, durationMs = 4000) => {
    clearActiveTimer();
    setState({
      message: text,
      visible: true,
    });

    if (durationMs > 0) {
      messageTimer = setTimeout(() => {
        messageTimer = null;
        setState({ message: null });
      }, durationMs);
    }
  },

  dismiss: () => {
    clearActiveTimer();
    setState({
      message: null,
      expression: "idle",
      activityStatus: "idle",
    });
  },

  react: (event: AvatarEvent, ctx?: AvatarEventContext) => {
    clearActiveTimer();
    const expression = EVENT_EXPRESSION_MAP[event] ?? "idle";
    const message = getEventMessage(event, ctx);
    const shouldAutoRevert = AUTO_REVERT_EVENTS.has(event);
    const durationMs = 4000;

    setState({
      expression,
      message,
      visible: true,
      activityStatus: expressionToStatus(expression),
    });

    messageTimer = setTimeout(() => {
      messageTimer = null;
      setState({
        message: null,
        ...(shouldAutoRevert ? { expression: "idle", activityStatus: "idle" } : {}),
      });
    }, durationMs);
  },

  setVisible: (visible: boolean) => {
    setState({ visible });
  },
};

function getSnapshot(): AvatarState {
  return {
    ...state,
    ...actions,
  };
}

/**
 * React hook to subscribe to a slice of the global avatar state.
 * Uses useSyncExternalStore (same dependency-free pattern as appStore).
 */
export function useAvatarStore<T>(selector: (s: AvatarState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(getSnapshot()),
    () => selector(getSnapshot())
  );
}

/** Imperative access for non-component calls or event callbacks. */
export const avatarStore = {
  getState: getSnapshot,
  setExpression: actions.setExpression,
  speak: actions.speak,
  dismiss: actions.dismiss,
  react: actions.react,
  setVisible: actions.setVisible,
};
