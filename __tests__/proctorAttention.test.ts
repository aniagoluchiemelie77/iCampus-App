import {
  createHeadTurnState,
  MAX_HEAD_TURN_MS,
  trackHeadTurn,
} from '../src/utils/proctorAttention';

describe('trackHeadTurn', () => {
  it('reports a continuous head turn only after the configured duration', () => {
    let state = createHeadTurnState();
    let result = trackHeadTurn(state, 1, 35, 0, 1000);
    state = result.state;
    expect(result.exceeded).toBe(false);

    result = trackHeadTurn(state, 1, 35, 0, 1000 + MAX_HEAD_TURN_MS - 1);
    state = result.state;
    expect(result.exceeded).toBe(false);

    result = trackHeadTurn(
      state,
      1,
      35,
      0,
      1000 + MAX_HEAD_TURN_MS,
    );
    expect(result.exceeded).toBe(true);
    expect(result.state.reported).toBe(true);
  });

  it('resets the timer when the face returns to a frontal position', () => {
    const turned = trackHeadTurn(createHeadTurnState(), 1, 35, 0, 1000);
    const frontal = trackHeadTurn(turned.state, 1, 0, 0, 2000);
    const turnedAgain = trackHeadTurn(frontal.state, 1, 35, 0, 3000);

    expect(frontal.state.turnedAt).toBeNull();
    expect(turnedAgain.state.turnedAt).toBe(3000);
    expect(turnedAgain.exceeded).toBe(false);
  });

  it('does not track head turns when zero or multiple faces are present', () => {
    const state = trackHeadTurn(createHeadTurnState(), 2, 45, 0, 1000);
    expect(state.state.turnedAt).toBeNull();
    expect(state.exceeded).toBe(false);
  });
});
