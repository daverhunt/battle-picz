(function (root, factory) {
  const advertising = factory();
  if (typeof module === 'object' && module.exports) module.exports = advertising;
  else root.FlatWorldAdvertising = advertising;
})(globalThis, function () {
  'use strict';
  const refreshMs = 5 * 60 * 1000;
  const switches = ['ads_enabled','rewarded_ads_enabled','interstitial_ads_enabled','banner_ads_enabled','ads_test_mode'];
  const ranges = {
    rewarded_ad_coins:[1,1000], interstitial_every_n_games:[1,100],
    interstitial_cooldown_seconds:[60,86400], max_interstitials_per_day:[0,30]
  };

  function validConfig(value) {
    return value && switches.every(key => typeof value[key] === 'boolean') &&
      Object.entries(ranges).every(([key,[min,max]]) =>
        Number.isInteger(value[key]) && value[key] >= min && value[key] <= max) &&
      ['rewarded_unit','interstitial_unit','banner_unit'].every(key =>
        value[key] == null || (typeof value[key] === 'string' && /^ca-app-pub-\d{16}\/\d{10}$/.test(value[key])));
  }

  function create({title, platform, fetchConfig, provider, storage, safeToShow, hasConsent, emit, now = Date.now}) {
    let config, fetchedAt = -Infinity, pending, showing = false;
    const key = 'flat-world.ad-cap.' + title + '.' + platform;
    const report = (name, format) => { try { emit?.(name,format); } catch { /* Optional reporting. */ } };
    function refresh(force = false) {
      if (!force && now() - fetchedAt < refreshMs) return Promise.resolve(config);
      if (pending) return pending;
      pending = Promise.resolve().then(() => fetchConfig(title, platform))
        .then(value => { config = validConfig(value) ? Object.freeze({...value}) : null; })
        .catch(() => { config = null; })
        .then(() => { fetchedAt = now(); return config; })
        .finally(() => { pending = null; });
      return pending;
    }

    async function show(format, allowed) {
      if (!provider || showing || !safeToShow() || !allowed) return false;
      showing = true;
      try {
        report('request',format);
        const ready = await provider.load(format, {test:true});
        if (!ready || !safeToShow() || !enabled(format,config)) {
          if (!ready) report('failure',format);
          return false;
        }
        const shown = await provider.show(format, ready);
        report(shown ? 'impression' : 'failure',format);
        return shown === true;
      } catch {
        report('failure',format);
        return false;
      } finally { showing = false; }
    }

    const enabled = (format, value) => Boolean(value?.ads_enabled && value[format + '_ads_enabled'] &&
      value.ads_test_mode && provider?.testOnly === true && hasConsent());
    let checkingCompletion = false;
    async function completedGame(matchId) {
      if (!matchId || !provider || checkingCompletion) return false;
      checkingCompletion = true;
      try {
        const value = await refresh();
        if (!enabled('interstitial', value) || !safeToShow()) return false;
        const day = new Date(now()).toISOString().slice(0,10);
        let state = JSON.parse(storage.getItem(key) || 'null');
        if (!state || state.day !== day) state = {day,games:0,shown:0,last:0,seen:[]};
        if (state.seen.includes(matchId)) return false;
        state.seen.push(matchId);
        state.games++;
        storage.setItem(key,JSON.stringify(state));
        if (state.shown >= value.max_interstitials_per_day ||
            state.games % value.interstitial_every_n_games !== 0 ||
            (state.last && now() - state.last < value.interstitial_cooldown_seconds * 1000)) return false;
        if (!await show('interstitial',true)) return false;
        state.shown++;
        state.last = now();
        storage.setItem(key,JSON.stringify(state));
        return true;
      } catch { return false; }
      finally { checkingCompletion = false; }
    }

    return {
      refresh, completedGame,
      // Explicit UI action only. Test adapters never issue real currency.
      async testRewardedAd() {
        return show('rewarded', enabled('rewarded',await refresh()));
      }
    };
  }
  function createTestAdapter({load, show}) {
    return Object.freeze({testOnly:true,load,show});
  }
  return {create,validConfig,createTestAdapter};
});
