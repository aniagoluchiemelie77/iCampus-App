export interface HeadTurnState {
  turnedAt: number | null;
  reported: boolean;
}

export const MAX_HEAD_TURN_MS = 5_000;
const MAX_YAW_DEG = 30;
const MAX_PITCH_DEG = 25;

export const createHeadTurnState = (): HeadTurnState => ({
  turnedAt: null,
  reported: false,
});

export const trackHeadTurn = (
  state: HeadTurnState,
  faceCount: number,
  yawAngle: number | null | undefined,
  pitchAngle: number | null | undefined,
  now: number,
) => {
  const turned =
    faceCount === 1 &&
    typeof yawAngle === 'number' &&
    typeof pitchAngle === 'number' &&
    (Math.abs(yawAngle) > MAX_YAW_DEG ||
      Math.abs(pitchAngle) > MAX_PITCH_DEG);

  if (!turned) {
    return { state: createHeadTurnState(), exceeded: false };
  }

  const turnedAt = state.turnedAt ?? now;
  const exceeded =
    !state.reported && now - turnedAt >= MAX_HEAD_TURN_MS;
  return {
    state: {
      turnedAt,
      reported: state.reported || exceeded,
    },
    exceeded,
  };
};
