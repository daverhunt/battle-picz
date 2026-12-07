(function (root) {
  'use strict';

  root.picRivalsPersistRound = async function (backend, matchId, payload, setMessage) {
    let submitted = false;
    let submitError;
    let delay = 1000;
    for (;;) {
      try {
        if (root.navigator.onLine === false) throw new TypeError('Offline');
        let nextContext;
        // A lost submission response may mean the server already saved the turn.
        // Confirm it before making another write.
        if (submitError) {
          nextContext = await backend.getMatchContext(matchId);
          submitted = Boolean(backend.contextForRound(nextContext, payload.roundNo).ownTurn);
          if (!submitted) {
            const retryError = submitError;
            submitError = undefined;
            throw retryError;
          }
          submitError = undefined;
        }
        if (!submitted) {
          try {
            await backend.submitTurn(matchId, payload.roundNo, payload.score,
              payload.answers, payload.ghostTimeline, false);
            submitted = true;
          } catch (error) {
            submitError = error;
            continue;
          }
        }
        nextContext ||= await backend.getMatchContext(matchId);
        return nextContext;
      } catch (error) {
        if (!isRoundConnectionError(error)) throw error;
        setMessage('Reconnecting to save your round…');
        await waitForRoundConnection(delay);
        delay = Math.min(15000, delay * 2);
      }
    }
  };
})(window);
