const RIVALS_BASE = [
  { code: 'NOR', dist: 128.4, style: 26.8 },
  { code: 'AUT', dist: 123.1, style: 25.9 },
  { code: 'GER', dist: 118.5, style: 24.7 },
  { code: 'SLO', dist: 114.2, style: 24.2 },
  { code: 'FIN', dist: 108.9, style: 23.5 },
  { code: 'SUI', dist: 102.6, style: 22.8 },
  { code: 'USA', dist: 96.4, style: 21.6 },
];

export const tournamentScoringPlugin = {
  name: 'tournamentScoringPlugin',

  init(kernel) {
    kernel.on('run:finished', () => this.evaluateRun(kernel));
    this.buildInitialBoard(kernel);
  },

  buildInitialBoard(kernel) {
    kernel.state.leaderboard = RIVALS_BASE.map((r) => ({
      code: r.code,
      dist: r.dist,
      totalPts: +(r.dist * 1.2 + r.style * 3.0).toFixed(1),
      isPlayer: false,
    })).sort((a, b) => b.totalPts - a.totalPts);
  },

  evaluateRun(kernel) {
    const { tire, metrics } = kernel.state;
    const distPts = +(tire.distance * 1.2).toFixed(1);
    const stabilityPts = +((metrics.stabilityCount ? metrics.stabilitySum / metrics.stabilityCount : 0.5) * 10).toFixed(1);
    const formPts = +((metrics.formCount ? metrics.formSum / metrics.formCount : 0.5) * 10).toFixed(1);
    const landingPts = +(metrics.landingScore * 10).toFixed(1);
    const stylePts = +(stabilityPts + formPts + landingPts).toFixed(1);
    const totalPts = +(distPts + stylePts * 3.0).toFixed(1);

    const board = RIVALS_BASE.map((r) => ({
      code: r.code,
      dist: r.dist,
      totalPts: +(r.dist * 1.2 + r.style * 3.0).toFixed(1),
      isPlayer: false,
    }));

    const playerEntry = { code: 'JPN', dist: tire.distance, totalPts, isPlayer: true };
    board.push(playerEntry);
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
