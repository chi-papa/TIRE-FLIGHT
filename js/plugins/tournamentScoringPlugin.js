const FALLBACK_RIVALS = [
  { code: 'NOR', dist: 318.5, style: 28.6 },
  { code: 'AUT', dist: 296.0, style: 27.9 },
  { code: 'GER', dist: 278.4, style: 27.1 },
  { code: 'SLO', dist: 261.2, style: 26.4 },
  { code: 'FIN', dist: 244.8, style: 25.5 },
  { code: 'SUI', dist: 226.5, style: 24.6 },
  { code: 'USA', dist: 208.0, style: 23.8 },
];

export const tournamentScoringPlugin = {
  name: 'tournamentScoringPlugin',
  passedCodes: null,

  init(kernel) {
    this.passedCodes = new Set();
    kernel.on('run:finished', () => this.evaluateRun(kernel));
    kernel.on('stage:changed', () => this.buildInitialBoard(kernel));
    this.buildInitialBoard(kernel);
  },

  getRivals(kernel) {
    const stage = kernel.services.getCurrentStage ? kernel.services.getCurrentStage() : null;
    return (stage && stage.rivals && stage.rivals.length) ? stage.rivals : FALLBACK_RIVALS;
  },

  onReset(state, kernel) {
    this.passedCodes.clear();
    this.buildInitialBoard(kernel);
  },

  buildInitialBoard(kernel) {
    const rivals = this.getRivals(kernel);
    kernel.state.leaderboard = rivals
      .map((r) => ({
        code: r.code,
        dist: r.dist,
        totalPts: +(r.dist * 1.2 + r.style * 3.0).toFixed(1),
        isPlayer: false,
      }))
      .sort((a, b) => b.totalPts - a.totalPts);
  },

  update(dt, state, kernel) {
    // 飛行・転がり中に強敵ライバルの記録を抜いた瞬間のライブ競り合い演出
    if (state.phase !== 'FLIGHT' && state.phase !== 'LANDING') return;
    const dist = state.tire.distance;
    if (dist <= 0) return;

    const rivals = this.getRivals(kernel);
    // 下位から順にチェックして、抜いた瞬間に実況バナー発火
    for (let i = rivals.length - 1; i >= 0; i--) {
      const r = rivals[i];
      if (dist >= r.dist && !this.passedCodes.has(r.code)) {
        this.passedCodes.add(r.code);
        const rankNum = i + 1;
        if (rankNum === 1) {
          kernel.emit('hype:banner', { text: `NEW LEADER!! PASSED ${r.code} (${r.dist}m)` });
          kernel.emit('crowd:cheer', { intensity: 1.4 });
        } else if (rankNum <= 3) {
          kernel.emit('hype:banner', { text: `OVERTOOK ${r.code} (#${rankNum})!!` });
          kernel.emit('crowd:cheer', { intensity: 0.9 });
        } else {
          kernel.emit('hype:banner', { text: `PASSED ${r.code} (${r.dist}m)` });
        }
      }
    }
  },

  evaluateRun(kernel) {
    const { tire, metrics } = kernel.state;
    const rivals = this.getRivals(kernel);

    const distPts = +(tire.distance * 1.2).toFixed(1);
    const stabilityPts = +((metrics.stabilityCount ? metrics.stabilitySum / metrics.stabilityCount : 0.5) * 10).toFixed(1);
    const formPts = +((metrics.formCount ? metrics.formSum / metrics.formCount : 0.5) * 10).toFixed(1);
    const landingPts = +(metrics.landingScore * 10).toFixed(1);
    const stylePts = +(stabilityPts + formPts + landingPts).toFixed(1);
    const totalPts = +(distPts + stylePts * 3.0).toFixed(1);

    const board = rivals.map((r) => ({
      code: r.code,
      dist: r.dist,
      totalPts: +(r.dist * 1.2 + r.style * 3.0).toFixed(1),
      isPlayer: false,
    }));

    board.push({ code: 'JPN', dist: tire.distance, totalPts, isPlayer: true });
    board.sort((a, b) => b.totalPts - a.totalPts);

    const rank = board.findIndex((e) => e.isPlayer) + 1;
    kernel.state.leaderboard = board;
    kernel.state.lastResult = {
      distance: tire.distance,
      distPts,
      stabilityPts,
      formPts,
      landingPts,
      stylePts,
      totalPts,
      rank,
    };
    kernel.emit('run:scored', kernel.state.lastResult);
  },
};
