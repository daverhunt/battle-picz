(function () {
  const mode = new URLSearchParams(location.search).get('practice');
  if (mode !== 'lobby' && mode !== '1') return;

  function navigate(mode) {
    const url = new URL('/', location.origin);
    url.searchParams.set('practice', mode);
    location.assign(url);
  }

  window.PicRivalsPractice = {
    showLobby: mode === 'lobby',
    openLobby: () => navigate('lobby'),
    openCategories: () => navigate('1'),
    fixtures() {
      const rows = [
        ['Carly S', 'Tools & DIY', 'Medium', 'your-turn', 'play', 2, 1],
        ['Jamie P', 'Food & Drink', 'Easy', 'your-turn', 'choose', 0, 0],
        ['Alex', 'Nature', 'Medium', 'waiting', 'waiting', 1, 0],
        ['Sam', 'Flags', 'Hard', 'completed', 'result', 3, 1],
      ];
      return rows.map(([display_name, category, difficulty, bucket, action, myRoundsWon, theirRoundsWon], index) => ({
        id: 'practice-' + index,
        match: { status: bucket === 'completed' ? 'completed' : 'active', created_at: new Date(Date.now() - 86400000).toISOString() },
        lastPlayedAt: myRoundsWon + theirRoundsWon ? Date.now() - (index + 1) * 3600000 : 0,
        bucket, action, myRoundsWon, theirRoundsWon,
        result: 'won',
        currentRound: myRoundsWon + theirRoundsWon + 1,
        opponent: { profiles: { display_name } },
        roundConfig: { category, difficulty },
      }));
    },
  };
})();
