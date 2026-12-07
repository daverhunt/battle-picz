(function () {
  const generations = new WeakMap();
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  window.picRivalsAnimateWeeklyResults = async function (dialog, coins, { sound }) {
    const generation = Symbol();
    generations.set(dialog, generation);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const counts = [...dialog.querySelectorAll('.weekly-result-grid strong')];
    const totals = counts.map(node => Number(node.textContent) || 0);
    const rows = [...dialog.querySelectorAll('.weekly-details > div:not([hidden])')];
    const reward = dialog.querySelector('.weekly-coins');
    const stages = [...rows, reward];
    for (const stage of dialog.querySelectorAll('[data-weekly-stage]')) delete stage.dataset.weeklyStage;
    if (reduced) return;

    for (const stage of stages) stage.dataset.weeklyStage = 'waiting';
    const current = () => generations.get(dialog) === generation && !dialog.hidden;
    const play = name => { if (sound && !document.hidden) window.battlePiczSound?.play(name); };
    const begin = performance.now();
    counts.forEach(node => { node.textContent = '0'; });
    play('weekly-count');
    while (current()) {
      const progress = Math.min(1, (performance.now() - begin) / 650);
      counts.forEach((node, index) => { node.textContent = Math.floor(totals[index] * progress); });
      if (progress === 1) break;
      await new Promise(requestAnimationFrame);
    }
    if (generations.get(dialog) !== generation) return;
    counts.forEach((node, index) => { node.textContent = totals[index]; });

    for (const row of rows) {
      if (!current()) return;
      await wait(220);
      if (!current()) return;
      row.dataset.weeklyStage = 'shown';
      play('weekly-row');
    }
    await wait(260);
    if (!current()) return;
    reward.dataset.weeklyStage = 'shown';
    if (coins > 0) {
      window.picRivalsCelebrateCoins?.(reward, coins, { sound: false });
      play('weekly-coins');
    }
  };
})();
