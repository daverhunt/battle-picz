(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BattlePiczBackend = api.BattlePiczBackend;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SESSION_KEY = 'battle-picz.supabase-session';
  const MATCH_KEY = 'battle-picz.current-match';
  const AUTH_PENDING_KEY = 'battle-picz.auth-pending';

  class BattlePiczBackend {
    constructor(options = {}) {
      this.url = String(options.url || '').replace(/\/$/, '');
      this.publishableKey = options.publishableKey || '';
      this.fetch = options.fetchImpl || globalThis.fetch?.bind(globalThis);
      this.storage = options.storage || globalThis.localStorage;
      this.location = options.location || globalThis.location;
      this.shareOrigin = options.shareOrigin;
      this.nativeAuthScheme = options.nativeAuthScheme;
      this.history = options.history || globalThis.history;
      this.now = options.now || (() => Date.now());
    }

    get configured() {
      return Boolean(this.url && this.publishableKey && this.fetch);
    }

    readSession() {
      try {
        return JSON.parse(this.storage?.getItem(SESSION_KEY) || 'null');
      } catch {
        return null;
      }
    }

    saveSession(session) {
      this.storage?.setItem(SESSION_KEY, JSON.stringify(session));
      return session;
    }

    async signOut() {
      const session = this.readSession();
      // Revoke the session at Supabase, then remove only device auth state.
      // Do not delete profiles, game progress, or user data.
      if (session?.access_token) {
        try {
          await this.fetch(`${this.url}/auth/v1/logout`, {
            method: 'POST',
            headers: { apikey: this.publishableKey, Authorization: `Bearer ${session.access_token}` }
          });
        } catch (error) {
          // Offline sign-out must still protect the local account.
          console.warn('Remote sign-out unavailable; clearing local session', error);
        }
      }
      this.storage?.removeItem(SESSION_KEY);
      this.storage?.removeItem(MATCH_KEY);
      this.storage?.removeItem(AUTH_PENDING_KEY);
    }

    async authRequest(path, body) {
      const response = await this.fetch(`${this.url}/auth/v1/${path}`, {
        method: 'POST',
        headers: {
          apikey: this.publishableKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      return this.readResponse(response);
    }

    authRedirectUrl() {
      const url = new URL(this.location?.href || `${this.location?.origin || ''}${this.location?.pathname || '/'}`);
      const destination = new URLSearchParams();
      if (['game', 'results'].includes(url.searchParams.get('screen'))) {
        for (const key of ['match', 'matchId', 'screen', 'round']) {
          if (url.searchParams.has(key)) destination.set(key, url.searchParams.get(key));
        }
      }
      const invite = this.inviteCodeFromLocation();
      if (invite) destination.set('challenge', invite);
      url.search = destination.toString();
      url.hash = '';
      return url.toString();
    }

    savePendingAuth(value) {
      this.storage?.setItem(AUTH_PENDING_KEY, JSON.stringify({ ...value, inviteCode: this.inviteCodeFromLocation() || undefined, startedAt: this.now() }));
    }

    readPendingAuth() {
      try {
        return JSON.parse(this.storage?.getItem(AUTH_PENDING_KEY) || 'null');
      } catch {
        return null;
      }
    }

    clearPendingAuth() {
      this.storage?.removeItem(AUTH_PENDING_KEY);
    }

    async getAuthUser(accessToken) {
      const response = await this.fetch(`${this.url}/auth/v1/user`, {
        headers: {
          apikey: this.publishableKey,
          Authorization: `Bearer ${accessToken}`
        }
      });
      const data = await this.readResponse(response);
      return data?.user || data;
    }

    async prepareNativeAuth(provider) {
      const randomHex = length => Array.from(crypto.getRandomValues(new Uint8Array(length)),
        byte => byte.toString(16).padStart(2, '0')).join('');
      const verifier = randomHex(32);
      const state = randomHex(16);
      const bytes = new TextEncoder().encode(verifier);
      // Some WKWebView custom origins expose getRandomValues but omit SubtleCrypto.
      const hash = crypto.subtle
        ? new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
        : (await import('/native-crypto/sha2.js')).sha256(bytes);
      const challenge = btoa(String.fromCharCode(...hash))
        .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
      this.savePendingAuth({mode:'signin', provider, verifier, state});
      return {
        redirectTo: `${this.nativeAuthScheme}://auth/${state}`,
        code_challenge: challenge,
        code_challenge_method: 's256'
      };
    }

    async openOAuth(provider, options) {
      const url = await this.beginOAuth(provider, options);
      if (this.nativeAuthScheme) await globalThis.Capacitor.Plugins.Browser.open({url});
      else this.location.assign(url);
    }

    async beginOAuth(provider, { link = false, redirectTo = this.authRedirectUrl() } = {}) {
      if (!['google', 'apple', 'facebook', 'twitter'].includes(provider)) {
        throw new Error('Unknown sign-in provider');
      }
      if (this.nativeAuthScheme && link) throw new Error('Account linking is currently available on the web.');
      if (this.nativeAuthScheme) {
        const {redirectTo: callback, ...pkce} = await this.prepareNativeAuth(provider);
        return `${this.url}/auth/v1/authorize?${new URLSearchParams({provider, redirect_to: callback, ...pkce})}`;
      }
      const session = link ? await this.ensureSession() : null;
      if (link && !session?.user?.id) throw new Error('Your guest account is not ready yet');
      this.savePendingAuth({
        mode: link ? 'link' : 'signin',
        provider,
        expectedUserId: link ? session.user.id : null
      });
      const query = new URLSearchParams({
        provider,
        redirect_to: redirectTo
      });
      if (!link) return `${this.url}/auth/v1/authorize?${query}`;
      query.set('skip_http_redirect', 'true');
      const response = await this.fetch(`${this.url}/auth/v1/user/identities/authorize?${query}`, {
        headers: {
          apikey: this.publishableKey,
          Authorization: `Bearer ${session.access_token}`
        }
      });
      const data = await this.readResponse(response);
      if (!data?.url) {
        this.clearPendingAuth();
        throw new Error(`Could not start ${provider} sign-in`);
      }
      return data.url;
    }

    async linkEmailIdentity(value, redirectTo = this.authRedirectUrl()) {
      const email = BattlePiczBackend.normaliseEmail(value);
      if (!email) throw new Error('Enter a valid email address');
      const session = await this.ensureSession();
      const expectedUserId = session.user?.id;
      if (!expectedUserId) throw new Error('Your guest account is not ready yet');
      this.savePendingAuth({ mode: 'link', provider: 'email', expectedUserId });
      const response = await this.fetch(
        `${this.url}/auth/v1/user?redirect_to=${encodeURIComponent(redirectTo)}`,
        {
          method: 'PUT',
          headers: {
            apikey: this.publishableKey,
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email })
        }
      );
      try {
        const data = await this.readResponse(response);
        const user = data?.user || data;
        this.saveSession({ ...session, user });
        return user;
      } catch (error) {
        this.clearPendingAuth();
        throw error;
      }
    }

    async sendEmailSignIn(value, redirectTo = this.authRedirectUrl()) {
      const email = BattlePiczBackend.normaliseEmail(value);
      if (!email) throw new Error('Enter a valid email address');
      let pkce = {};
      if (this.nativeAuthScheme) {
        const {redirectTo: callback, ...challenge} = await this.prepareNativeAuth('email');
        redirectTo = callback;
        pkce = challenge;
      } else {
        this.savePendingAuth({ mode: 'signin', provider: 'email', expectedUserId: null });
      }
      try {
        await this.authRequest(`otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
          email,
          create_user: true,
          ...pkce
        });
      } catch (error) {
        this.clearPendingAuth();
        throw error;
      }
      return true;
    }

    clearAuthRedirect() {
      if (!this.location || !this.history?.replaceState) return;
      this.history.replaceState(null, '', `${this.location.pathname || '/'}${this.location.search || ''}`);
    }

    async completeNativeAuth(params) {
      const pending = this.readPendingAuth();
      this.clearAuthRedirect();
      if (!pending?.verifier || pending.state !== params.get('native_state') ||
          this.now() - pending.startedAt > 60 * 60 * 1000) {
        throw new Error('This sign-in request has expired. Start again in Pic Rivals.');
      }
      const error = params.get('native_error');
      const code = params.get('native_code');
      if (error || !code) {
        this.clearPendingAuth();
        throw new Error(error || 'The sign-in response was incomplete');
      }
      const session = await this.authRequest('token?grant_type=pkce', {
        auth_code: code, code_verifier: pending.verifier
      });
      if (!session?.access_token || !session?.refresh_token || !session?.user?.id) {
        throw new Error('The sign-in response was incomplete');
      }
      const expiresAt = session.expires_at || Math.floor(this.now() / 1000) + Number(session.expires_in || 3600);
      this.saveSession({ ...session, expires_at: expiresAt });
      this.clearPendingAuth();
      return { linked: false, provider: pending.provider, user: session.user };
    }

    async completeAuthRedirect() {
      const hash = String(this.location?.hash || '').replace(/^#/, '');
      if (!hash) return null;
      const params = new URLSearchParams(hash);
      if (this.nativeAuthScheme) return params.has('native_state') ? this.completeNativeAuth(params) : null;
      const hasAuthResult = params.has('access_token') || params.has('error') || params.has('error_description');
      if (!hasAuthResult) return null;
      const pending = this.readPendingAuth();
      const errorMessage = params.get('error_description') || params.get('error');
      if (errorMessage) {
        this.clearPendingAuth();
        this.clearAuthRedirect();
        throw new Error(errorMessage);
      }
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      if (!accessToken || !refreshToken) throw new Error('The sign-in response was incomplete');
      const user = await this.getAuthUser(accessToken);
      if (pending?.mode === 'link' && pending.expectedUserId && user?.id !== pending.expectedUserId) {
        this.clearPendingAuth();
        this.clearAuthRedirect();
        throw new Error('That sign-in belongs to another Pic Rivals account. Your guest progress was kept on this device.');
      }
      const expiresIn = Number(params.get('expires_in') || 3600);
      const session = {
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: params.get('token_type') || 'bearer',
        expires_in: expiresIn,
        expires_at: Math.floor(this.now() / 1000) + expiresIn,
        provider_token: params.get('provider_token') || undefined,
        provider_refresh_token: params.get('provider_refresh_token') || undefined,
        user
      };
      this.saveSession(session);
      this.clearPendingAuth();
      this.clearAuthRedirect();
      return { linked: pending?.mode === 'link', provider: pending?.provider || 'account', user, session };
    }

    async ensureSession() {
      if (!this.configured) throw new Error('Supabase is not configured');
      const saved = this.readSession();
      if (saved?.access_token && Number(saved.expires_at) * 1000 > this.now() + 60_000) return saved;
      if (saved) return this.recoverSession();
      // Only a genuinely new player may create an anonymous account.
      if (!this.sessionPromise) {
        this.sessionPromise = this.authRequest('signup', {}).then(value => this.saveSession(value))
          .finally(() => { this.sessionPromise = null; });
      }
      return this.sessionPromise;
    }

    async recoverSession() {
      if (this.sessionPromise) return this.sessionPromise;
      const before = this.readSession();
      const refresh = async () => {
        const saved = this.readSession();
        // Another tab may have rotated the token while this tab waited.
        if (saved?.access_token !== before?.access_token &&
            Number(saved?.expires_at) * 1000 > this.now() + 60_000) return saved;
        if (!saved?.refresh_token) throw new Error('Please sign in again to restore your player. Your saved account has been kept.');
        try {
          return this.saveSession(await this.authRequest('token?grant_type=refresh_token', {
            refresh_token: saved.refresh_token
          }));
        } catch (error) {
          const authExpired = [400, 401, 403].includes(error.status);
          throw new Error(authExpired
            ? 'Your session has expired. Open Settings and sign in to your existing Google account. Your player has been kept.'
            : 'Connection lost. Your player has been kept. Check your connection and retry.');
        }
      };
      this.sessionPromise = (globalThis.navigator?.locks
        ? globalThis.navigator.locks.request('battle-picz-session-refresh', refresh)
        : refresh()).finally(() => { this.sessionPromise = null; });
      return this.sessionPromise;
    }

    async readResponse(response) {
      const text = await response.text();
      let data = null;
      if (text) {
        try { data = JSON.parse(text); } catch { data = text; }
      }
      if (!response.ok) {
        const message = data?.message || data?.msg || data?.error_description || data?.error || text;
        const error = new Error(message || `Supabase request failed (${response.status})`);
        error.status = response.status;
        throw error;
      }
      return data;
    }

    async request(path, options = {}, canRecover = true) {
      const session = await this.ensureSession();
      const response = await this.fetch(`${this.url}/rest/v1/${path}`, {
        ...options,
        headers: {
          apikey: this.publishableKey,
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
          ...(options.headers || {})
        }
      });
      if (response.status === 401 && canRecover) {
        await this.recoverSession();
        return this.request(path, options, false);
      }
      return this.readResponse(response);
    }

    rpc(name, args = {}) {
      return this.request(`rpc/${name}`, {
        method: 'POST',
        body: JSON.stringify(args)
      });
    }

    async createChallenge(gameConfig = {}) {
      const rows = await this.rpc('create_challenge', {
        p_game_config: gameConfig,
        p_invited_user_id: null
      });
      const challenge = Array.isArray(rows) ? rows[0] : rows;
      if (!challenge?.match_id || !challenge?.invite_code) {
        throw new Error('Supabase did not return a challenge');
      }
      this.storage?.setItem(MATCH_KEY, challenge.match_id);
      return { ...challenge, share_url: this.buildShareUrl(challenge.invite_code) };
    }

    async findRandomChallenge() {
      const rows = await this.rpc('find_random_challenge');
      const result = Array.isArray(rows) ? rows[0] : rows;
      if (!result?.match_id) throw new Error('Unable to find or create a random match');
      this.storage?.setItem(MATCH_KEY, result.match_id);
      return result;
    }

    async joinChallenge(inviteCode) {
      const code = BattlePiczBackend.normaliseInviteCode(inviteCode);
      if (!code) throw new Error('Enter a valid six-character challenge code');
      const matchId = await this.rpc('join_challenge', { p_invite_code: code });
      this.storage?.setItem(MATCH_KEY, matchId);
      return this.getMatch(matchId);
    }

    async getMatch(matchId) {
      const rows = await this.request(
        `matches?id=eq.${encodeURIComponent(matchId)}&select=id,mode,status,invite_code,seed,game_config,created_by,winner_id,week_start,created_at,started_at,completed_at`
      );
      if (!rows?.[0]) throw new Error('Match not found');
      return rows[0];
    }

    async getMatchPlayers(matchId) {
      return this.request(
        `match_players?match_id=eq.${encodeURIComponent(matchId)}&select=user_id,player_no,total_score,accepted_at,profiles!match_players_user_id_fkey(*)&order=player_no`
      );
    }

    async getMatchTurns(matchId) {
      return this.request(
        `match_turns?match_id=eq.${encodeURIComponent(matchId)}&select=user_id,round_no,score,answers,ghost_timeline,is_final,completed_at&order=round_no`
      );
    }

    setRoundConfig(matchId, roundNo, category, difficulty) {
      return this.rpc('set_round_config', {
        p_match_id: matchId,
        p_round_no: roundNo,
        p_category: category,
        p_difficulty: difficulty
      });
    }

    async getMatchContext(matchId, roundNo = null) {
      const session = await this.ensureSession();
      const select = 'id,mode,status,invite_code,seed,game_config,created_by,winner_id,week_start,created_at,started_at,completed_at,'
        + 'players:match_players!match_players_match_id_fkey(user_id,player_no,total_score,accepted_at,profiles!match_players_user_id_fkey(display_name,power_bomb,power_remove,power_reveal)),'
        + 'turns:match_turns!match_turns_match_id_fkey(user_id,round_no,score,answers,ghost_timeline,is_final,completed_at)';
      const rows = await this.request(`matches?id=eq.${encodeURIComponent(matchId)}&select=${select}&turns.order=round_no&players.order=player_no`);
      if (!rows?.[0]) {
        if (await this.hasRemovedMatchNotice(matchId).catch(() => false)) {
          const error = new Error('This match ended because your opponent deleted their account.');
          error.code = 'OPPONENT_ACCOUNT_DELETED';
          throw error;
        }
        throw new Error('Match not found');
      }
      const {players, turns, ...match} = rows[0];
      const userId = session.user?.id;
      const me = players.find(player => player.user_id === userId);
      if (!me) throw new Error('You are not part of this match');
      const opponent = players.find(player => player.user_id !== userId) || null;
      return this.contextForRound({match, me, opponent, turns}, roundNo);
    }

    contextForRound({match, me, opponent, turns}, roundNo) {
      const userId = me.user_id;
      const currentRound = BattlePiczBackend.currentRound(match, turns);
      // Completed matches may have a final, partially recorded round or archived turns.
      // Open the latest round where BOTH players submitted results.
      const pairedRounds = match.status === 'complete' && roundNo == null
        ? BattlePiczBackend.roundResults(turns, userId)
        : [];
      const lastPairedRound = pairedRounds.length ? pairedRounds[pairedRounds.length - 1].roundNo : 0;
      const viewedRound = Number(roundNo) || lastPairedRound || currentRound;
      const ownTurn = turns.find(turn =>
        turn.user_id === userId && Number(turn.round_no) === viewedRound
      ) || null;
      const opponentTurn = turns.find(turn =>
        turn.user_id !== userId && Number(turn.round_no) === viewedRound
      ) || null;
      const roundResults = BattlePiczBackend.roundResults(turns, userId);
      const myRoundsWon = roundResults.filter(result => result.result === 'won').length;
      const theirRoundsWon = roundResults.filter(result => result.result === 'lost').length;
      const canPlayOpeningTurn = match.status === 'waiting' &&
        me.player_no === 1 && viewedRound === 1;
      const roundConfig = match.game_config?.rounds?.[String(viewedRound)] || null;
      const isRoundStarter = me.player_no === (viewedRound % 2 === 1 ? 1 : 2);
      const canChoose = (match.status === 'active' || canPlayOpeningTurn) && isRoundStarter;
      const canPlay = !ownTurn && Boolean(roundConfig) && (
        canPlayOpeningTurn ||
        (match.status === 'active' && (isRoundStarter || Boolean(opponentTurn)))
      );
      return {
        match,
        me,
        opponent,
        turns,
        ownTurn,
        opponentTurn,
        currentRound,
        roundNo: viewedRound,
        roundResults,
        myRoundsWon,
        theirRoundsWon,
        result: match.status !== 'complete' ? null
          : match.winner_id == null ? 'draw'
            : match.winner_id === userId ? 'won' : 'lost',
        roundConfig,
        canChoose,
        canPlay
      };
    }

    async listMatches(userId) {
      const playerFilter = userId ? `user_id=eq.${encodeURIComponent(userId)}&` : '';
      return this.request(
        `match_players?${playerFilter}select=user_id,player_no,total_score,accepted_at,joined_at,matches!match_players_match_id_fkey(id,mode,status,invite_code,seed,game_config,created_by,winner_id,week_start,created_at,started_at,completed_at)&order=joined_at.desc`
      );
    }

    async getProfile() {
      const session = await this.ensureSession();
      const userId = session.user?.id;
      const rows = await this.request(
        `profiles?id=eq.${encodeURIComponent(userId)}&select=id,display_name,xp,coins,skill_rating,games_played,games_won,power_bomb,power_remove,power_reveal`
      );
      const profile = rows?.[0] || null;
      return this.syncGoogleName(profile, session);
    }

    async syncGoogleName(profile, session) {
      const userId = session.user?.id;
      const google = session.user?.identities?.find(identity => identity.provider === 'google');
      const isGoogle = google || session.user?.app_metadata?.providers?.includes('google');
      const metadata = google?.identity_data || session.user?.user_metadata || {};
      const googleName = BattlePiczBackend.normaliseDisplayName(
        String(metadata.full_name || metadata.name || '').trim().replace(/\s+/g, ' ').slice(0, 24)
      );
      if (profile?.display_name === 'Player' && isGoogle && googleName) {
        // Conditional update protects a name changed concurrently on another device.
        const updated = await this.request(
          `profiles?id=eq.${encodeURIComponent(userId)}&display_name=eq.Player&select=display_name`,
          { method: 'PATCH', headers: { Prefer: 'return=representation' },
            body: JSON.stringify({ display_name: googleName }) }
        );
        if (updated?.[0]) profile.display_name = updated[0].display_name;
      }
      return profile;
    }

    async updateDisplayName(value) {
      const displayName = BattlePiczBackend.normaliseDisplayName(value);
      if (!displayName) throw new Error('Choose a player name between 2 and 24 characters');
      const session = await this.ensureSession();
      const userId = session.user?.id;
      if (!userId) throw new Error('Your guest account is not ready yet');
      const rows = await this.request(
        `profiles?id=eq.${encodeURIComponent(userId)}&select=id,display_name`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ display_name: displayName })
        }
      );
      if (!rows?.[0]) throw new Error('Could not save your player name');
      return rows[0];
    }

    async getPowerUps() {
      const profile = await this.getProfile();
      return {
        bomb: Number(profile?.power_bomb || 0),
        remove: Number(profile?.power_remove || 0),
        reveal: Number(profile?.power_reveal || 0)
      };
    }

    async consumePowerUp(powerUp) {
      if (!['bomb', 'remove', 'reveal'].includes(powerUp)) {
        throw new Error('Unknown power-up');
      }
      const result = await this.rpc('consume_power_up', { p_power_up: powerUp });
      return {
        bomb: Number(result?.bomb || 0),
        remove: Number(result?.remove || 0),
        reveal: Number(result?.reveal || 0)
      };
    }

    purchasePowerUp(powerUp) {
      if (!['bomb', 'remove', 'reveal'].includes(powerUp)) throw new Error('Unknown power-up');
      return this.rpc('purchase_power_up', { p_power_up: powerUp });
    }

    finalizeWeeklyTournaments() {
      return this.rpc('finalize_weekly_tournaments');
    }

    clearLocalGameData() {
      if (!this.storage) return;
      const session = this.storage.getItem?.(SESSION_KEY) || null;
      const keys = [];
      if (typeof this.storage.length === 'number' && typeof this.storage.key === 'function') {
        for (let index = 0; index < this.storage.length; index += 1) {
          const key = this.storage.key(index);
          if (key?.startsWith('battle-picz.')) keys.push(key);
        }
      } else {
        keys.push(MATCH_KEY);
      }
      keys.forEach(key => this.storage.removeItem?.(key));
      if (session) this.storage.setItem?.(SESSION_KEY, session);
    }

    async deleteMyAccount() {
      if (!this.readSession()?.user?.id) throw new Error('Sign in before deleting your account');
      await this.rpc('delete_my_account');
      this.clearLocalGameData();
      this.storage?.removeItem(SESSION_KEY);
      this.storage?.removeItem(AUTH_PENDING_KEY);
    }

    async resetMyGameData() {
      const result = await this.rpc('reset_my_game_data');
      this.clearLocalGameData();
      return result;
    }

    async readLobby(week = null) {
      const session = await this.ensureSession();
      const items = [];
      let cursor = null, profile = null, coins = 0;
      do {
        const page = await this.rpc('lobby_page', {p_after: cursor, p_week: week});
        if (!cursor && week) {
          profile = await this.syncGoogleName(page.profile, session);
          coins = Number(page.coins || 0);
        }
        for (const row of page.items) {
          const item = row.expired ? row : BattlePiczBackend.describeMatch(
            row.match, row.players, row.turns, session.user.id, row.nudges
          );
          if (item) items.push(item);
        }
        cursor = page.next;
      } while (cursor);
      items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      return {items, profile, coins};
    }

    async getMatchesDashboard() {
      return (await this.readLobby()).items;
    }

    async getRemovedMatchNotices(matchId = null) {
      if (matchId && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(matchId)) return [];
      try {
        const rows = await this.rpc('removed_match_notices', {p_match_id:matchId});
        return Array.isArray(rows) ? rows.map(row => ({matchId:row.match_id, opponentName:row.opponent_display_name || null})) : [];
      } catch (error) {
        // During rollout the notice RPC may be absent from the backend.
        if (error?.status === 404) return [];
        throw error;
      }
    }

    async hasRemovedMatchNotice(matchId) {
      if (!matchId) return false;
      return (await this.getRemovedMatchNotices(matchId)).length > 0;
    }

    removeEndedMatch(matchId) {
      return this.rpc('remove_ended_match', {p_match_id:matchId});
    }

    hasAcknowledgedWeeklySummary(weekStart) {
      return this.rpc('has_acknowledged_weekly_summary', { p_week_start: weekStart });
    }

    acknowledgeWeeklySummary(weekStart) {
      return this.rpc('acknowledge_weekly_summary', { p_week_start: weekStart });
    }

    async getWeeklyDashboard(referenceTime = this.now()) {
      const week = BattlePiczBackend.utcWeekWindow(referenceTime, -1);
      const {items, profile, coins} = await this.readLobby(week.key);
      const matches = items.filter(item => !item.expired);
      const previous = BattlePiczBackend.weeklySummary(matches, referenceTime, -1);
      previous.expired = items.length - matches.length;
      previous.playerId = profile.id;
      previous.coins = coins;
      return {
        matches,
        profile,
        current: BattlePiczBackend.weeklySummary(matches, referenceTime),
        previous
      };
    }

    async createRematch(matchId) {
      const rows = await this.rpc('create_rematch', { p_match_id: matchId });
      const rematch = Array.isArray(rows) ? rows[0] : rows;
      if (!rematch?.match_id) throw new Error('Supabase did not return a rematch');
      this.storage?.setItem(MATCH_KEY, rematch.match_id);
      return { ...rematch, share_url: rematch.invite_code ? this.buildShareUrl(rematch.invite_code) : '' };
    }

    acceptMatch(matchId) {
      return this.rpc('accept_match', { p_match_id: matchId });
    }

    listNudges() {
      return this.request(
        'match_nudges?select=match_id,from_user_id,to_user_id,created_at&order=created_at.desc'
      );
    }

    sendNudge(matchId) {
      return this.rpc('send_match_nudge', { p_match_id: matchId });
    }

    submitTurn(matchId, roundNo, score, answers, ghostTimeline, isFinal = false) {
      return this.rpc('submit_turn', {
        p_match_id: matchId,
        p_round_no: roundNo,
        p_score: score,
        p_answers: answers,
        p_ghost_timeline: ghostTimeline,
        p_is_final: isFinal
      });
    }

    buildShareUrl(inviteCode) {
      const origin = this.location?.origin || '';
      const pathname = this.shareOrigin ? '/' : this.location?.pathname || '/';
      const shareOrigin = this.shareOrigin || (origin === 'https://battle-picz-game.vercel.app' || !origin ? 'https://pic-rivals.vercel.app' : origin);
      const url = new URL(pathname, shareOrigin);
      url.searchParams.set('challenge', BattlePiczBackend.normaliseInviteCode(inviteCode));
      return url.toString();
    }

    inviteCodeFromLocation() {
      return BattlePiczBackend.normaliseInviteCode(
        new URLSearchParams(this.location?.search || '').get('challenge')
      );
    }

    static normaliseInviteCode(value) {
      const code = String(value || '').trim().toUpperCase();
      return /^[A-Z0-9]{6}$/.test(code) ? code : '';
    }

    static normaliseDisplayName(value) {
      const name = String(value || '').trim().replace(/\s+/g, ' ');
      return name.length >= 2 && name.length <= 24 ? name : '';
    }

    static normaliseEmail(value) {
      const email = String(value || '').trim().toLowerCase();
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : '';
    }

    static currentRound(match, turns = []) {
      let roundNo = 1;
      while (true) {
        const submittedPlayers = new Set((turns || [])
          .filter(turn => Number(turn.round_no) === roundNo)
          .map(turn => turn.user_id));
        if (submittedPlayers.size < 2) {
          return match?.status === 'complete' ? Math.max(1, roundNo - 1) : roundNo;
        }
        roundNo += 1;
      }
    }

    static roundResults(turns = [], userId) {
      const results = [];
      const roundNumbers = [...new Set((turns || [])
        .map(turn => Number(turn.round_no))
        .filter(roundNo => Number.isInteger(roundNo) && roundNo >= 1))]
        .sort((a, b) => a - b);
      for (const roundNo of roundNumbers) {
        const mine = turns.find(turn =>
          turn.user_id === userId && Number(turn.round_no) === roundNo
        );
        const theirs = turns.find(turn =>
          turn.user_id !== userId && Number(turn.round_no) === roundNo
        );
        if (!mine || !theirs) continue;
        const myScore = Number(mine.score) || 0;
        const theirScore = Number(theirs.score) || 0;
        results.push({
          roundNo,
          myScore,
          theirScore,
          result: myScore === theirScore ? 'draw' : myScore > theirScore ? 'won' : 'lost'
        });
      }
      return results;
    }

    // Select answers first, then one image variant per answer. The RNG is supplied
    // by the match seed, so both players can reproduce legacy/local deals.
    static answerKey(value) {
      return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    }

    static selectDistinctQuestions(bank = [], count = 3, random = Math.random) {
      const groups = new Map();
      for (const question of bank) {
        const key = BattlePiczBackend.answerKey(question?.a);
        if (!key) continue;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(question);
      }
      if (groups.size < count) throw new Error('This category needs more distinct answers');
      const shuffle = items => {
        const result = [...items];
        for (let i = result.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
      };
      const keys = shuffle([...groups.keys()]).slice(0, count);
      return keys.map(key => shuffle(groups.get(key))[0]);
    }

    static isRoundComparisonReady(context) {
      return Boolean(context?.ownTurn && context?.opponentTurn);
    }

    static unreadCompletedRound(context, lastSeenRound = 0) {
      if (context?.match?.status === 'complete') return 0;
      const seenRound = Math.max(0, Number(lastSeenRound) || 0);
      return (context?.roundResults || []).reduce((latest, result) => {
        const roundNo = Number(result?.roundNo) || 0;
        return roundNo > seenRound ? Math.max(latest, roundNo) : latest;
      }, 0);
    }

    static nextRoundAction(context, displayedRound) {
      const nextRound = Number(context?.currentRound) || 0;
      const currentRound = Number(displayedRound) || 0;
      const canChoose = Boolean(context?.canChoose && !context?.roundConfig);
      const canPlay = Boolean(context?.canPlay);
      return {
        available: nextRound > currentRound && (canChoose || canPlay),
        roundNo: nextRound,
        mode: canChoose ? 'choose' : canPlay ? 'play' : 'waiting'
      };
    }

    static utcWeekWindow(value = Date.now(), weekOffset = 0) {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) throw new Error('Invalid week date');
      const daysSinceMonday = (date.getUTCDay() + 6) % 7;
      const start = Date.UTC(
        date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday + weekOffset * 7
      );
      const end = start + 7 * 24 * 60 * 60 * 1000;
      return {
        start,
        end,
        key: new Date(start).toISOString().slice(0, 10)
      };
    }

    static weeklySummary(items = [], referenceTime = Date.now(), weekOffset = 0) {
      const window = BattlePiczBackend.utcWeekWindow(referenceTime, weekOffset);
      const battles = items.filter(item => {
        const weekStart = item?.match?.week_start
          ? new Date(`${item.match.week_start}T00:00:00.000Z`).getTime()
          : new Date(item?.match?.created_at || 0).getTime();
        return item?.match?.status !== 'cancelled' && weekStart >= window.start && weekStart < window.end;
      });
      const result = { wins: 0, losses: 0, draws: 0 };
      const roundRecord = { roundWins: 0, roundLosses: 0, roundDraws: 0 };
      const opponents = new Set();
      let roundsPlayed = 0;
      let matchesPlayed = 0;
      battles.forEach(item => {
        const rounds = item.roundResults || BattlePiczBackend.roundResults(
          item.turns || [], item.me?.user_id
        );
        if (!rounds.length) return;
        matchesPlayed += 1;
        if (item.opponent?.user_id) opponents.add(item.opponent.user_id);
        roundsPlayed += rounds.length;
        rounds.forEach(round => {
          if (round.result === 'won') roundRecord.roundWins += 1;
          else if (round.result === 'lost') roundRecord.roundLosses += 1;
          else roundRecord.roundDraws += 1;
        });
        const myWins = rounds.filter(round => round.result === 'won').length;
        const theirWins = rounds.filter(round => round.result === 'lost').length;
        if (myWins > theirWins) result.wins += 1;
        else if (theirWins > myWins) result.losses += 1;
        else result.draws += 1;
      });
      return {
        ...window,
        ...result,
        ...roundRecord,
        matchesPlayed,
        opponentsPlayed: opponents.size,
        roundsPlayed,
        coins: matchesPlayed ? 10 + result.wins * 5 : 0
      };
    }

    static describeMatch(match, players, turns, userId, nudges = []) {
      const me = players.find(player => player.user_id === userId) || null;
      if (!me) return null;
      const opponent = players.find(player => player.user_id !== userId) || null;
      const currentRound = BattlePiczBackend.currentRound(match, turns);
      const roundConfig = match.game_config?.rounds?.[String(currentRound)] || null;
      const ownTurn = turns.find(turn => turn.user_id === userId && Number(turn.round_no) === currentRound) || null;
      const opponentTurn = turns.find(turn => turn.user_id !== userId && Number(turn.round_no) === currentRound) || null;
      const canPlayOpeningTurn = match.status === 'waiting' &&
        me.player_no === 1 && currentRound === 1;
      const isRoundStarter = me.player_no === (currentRound % 2 === 1 ? 1 : 2);
      const canChoose = (match.status === 'active' || canPlayOpeningTurn) && isRoundStarter;
      const canPlay = !ownTurn && Boolean(roundConfig) && (
        canPlayOpeningTurn ||
        (match.status === 'active' && (isRoundStarter || Boolean(opponentTurn)))
      );
      let bucket = 'waiting';
      let action = 'waiting';

      if (match.status === 'complete') {
        bucket = 'completed';
        action = 'result';
      } else if (!me.accepted_at) {
        bucket = 'your-turn';
        action = 'accept';
      } else if (match.status === 'waiting' && canPlayOpeningTurn && !ownTurn) {
        bucket = 'your-turn';
        action = roundConfig ? 'play' : 'choose';
      } else if (match.status === 'waiting') {
        bucket = 'waiting';
      } else if (ownTurn) {
        bucket = 'waiting';
      } else if (canChoose && !roundConfig) {
        bucket = 'your-turn';
        action = 'choose';
      } else if (canPlay) {
        bucket = 'your-turn';
        action = 'play';
      }

      const dates = [match.completed_at, ownTurn?.completed_at, opponentTurn?.completed_at,
        match.started_at, match.created_at].filter(Boolean).map(value => new Date(value).getTime());
      const myScore = Number(me.total_score) || 0;
      const theirScore = Number(opponent?.total_score) || 0;
      const roundResults = BattlePiczBackend.roundResults(turns, userId);
      const myRoundsWon = roundResults.filter(result => result.result === 'won').length;
      const theirRoundsWon = roundResults.filter(result => result.result === 'lost').length;
      const lastSentNudge = nudges.find(nudge => nudge.from_user_id === userId) || null;
      const lastReceivedNudge = nudges.find(nudge => nudge.to_user_id === userId) || null;
      const lastOwnTurnAt = (turns || [])
        .filter(turn => turn.user_id === userId && turn.completed_at)
        .reduce((latest, turn) => Math.max(latest, new Date(turn.completed_at).getTime()), 0);
      const lastReceivedNudgeAt = lastReceivedNudge
        ? new Date(lastReceivedNudge.created_at).getTime()
        : 0;
      const hasActiveReceivedNudge = bucket === 'your-turn' &&
        ['choose', 'play'].includes(action) &&
        lastReceivedNudge?.from_user_id === opponent?.user_id &&
        lastReceivedNudgeAt > lastOwnTurnAt;
      const nudgeCooldownMs = 6 * 60 * 60 * 1000;
      const lastPlayedAt = turns.reduce((latest, turn) => Math.max(latest, Date.parse(turn.completed_at) || 0), 0);
      const waitingSince = Math.max(lastPlayedAt, Date.parse(match.started_at) || Date.parse(match.created_at) || 0);
      return {
        id: match.id, match, me, opponent, turns, ownTurn, opponentTurn,
        currentRound, roundConfig, canChoose, canPlay, bucket, action, myScore, theirScore,
        roundResults, myRoundsWon, theirRoundsWon,
        result: match.status !== 'complete' ? null
          : match.winner_id == null ? 'draw'
            : match.winner_id === userId ? 'won' : 'lost',
        lastSentNudge,
        lastReceivedNudge,
        hasActiveReceivedNudge,
        canNudge: match.status === 'active' && bucket === 'waiting' && Boolean(opponent) &&
          waitingSince > 0 && Date.now() - waitingSince >= nudgeCooldownMs &&
          (!lastSentNudge || Date.now() - new Date(lastSentNudge.created_at).getTime() >= nudgeCooldownMs),
        lastPlayedAt,
        updatedAt: dates.length ? Math.max(...dates) : 0
      };
    }
  }

  return { BattlePiczBackend, SESSION_KEY, MATCH_KEY, AUTH_PENDING_KEY };
});
