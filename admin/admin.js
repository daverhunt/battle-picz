(async () => {
  const title = 'pic-rivals';
  const $ = id => document.getElementById(id);
  const local = {
    getItem:key => localStorage.getItem('pic-rivals-admin.' + key),
    setItem:(key,value) => localStorage.setItem('pic-rivals-admin.' + key,value),
    removeItem:key => localStorage.removeItem('pic-rivals-admin.' + key)
  };
  const backend = new window.BattlePiczBackend({...window.BATTLE_PICZ_SUPABASE,storage:local});
  const status = text => { $('status').textContent = text; };
  const safeError = error => {
    if ([401,403].includes(error?.status)) status('This account does not have administration access.');
    else status('Could not complete the request. Please try again.');
  };

  function element(tag,text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function table(id,headers,rows) {
    const node = element('table'), head = element('thead'), body = element('tbody');
    const heading = element('tr');
    heading.append(...headers.map(label => {
      const col = element('th',label);
      col.scope = 'col';
      return col;
    }));
    head.append(heading);
    for (const cells of rows) {
      const row = element('tr');
      row.append(...cells.map(value=>element('td',value)));
      body.append(row);
    }
    node.append(head,body);
    $(id).replaceChildren(rows.length ? node : element('p','No activity in this range.'));
  }

  function percent(top,bottom) {
    return bottom ? (100 * top / bottom).toFixed(1) + '%' : '—';
  }
  let metricsRequest = 0;
  async function loadMetrics() {
    const version = ++metricsRequest;
    const values = await backend.rpc('pic_rivals_admin_metrics',{p_range:$('range').value});
    if (metricsRequest !== version) return;
    const metrics = [
      ['Total players',values.total_players],['DAU',values.dau],
      ['WAU',values.wau],['MAU',values.mau],
      ['New players',values.new_players],['Games started',values.games_started],
      ['Games completed',values.games_completed],
      ['First-game completion',percent(values.first_game_players,values.new_players)],
      ['First-round completion',percent(values.first_round_players,values.new_players)],
      ['Average completed games per participating player',values.participating_players
        ? (values.participations / values.participating_players).toFixed(1) : '—'],
      ...values.retention.map(row=>['Day ' + row.days + ' retention',percent(row.returned,row.eligible)]),
      ['Revenue',values.revenue ?? 'Not available']
    ];
    $('metrics').replaceChildren(...metrics.map(([label,value]) => {
      const card = element('div');
      card.append(element('dt',label),element('dd',value));
      return card;
    }));
    table('new-by-day',['UTC date','Players'],values.new_by_day.map(row=>[row.day,row.players]));
    table('categories',['Category','Turns'],values.categories.map(row=>[row.category,row.turns]));
    table('events',['Signal','Observations','Total value'],values.events.map(row=>[
      row.event.replaceAll('_',' '),row.observations,row.value || '—'
    ]));
    $('dashboard').hidden = false;
  }

  const fields = {
    ads_enabled:'Enable ads', rewarded_ads_enabled:'Enable rewarded ads',
    interstitial_ads_enabled:'Enable interstitial ads', banner_ads_enabled:'Enable banner ads',
    ads_test_mode:'Test mode', rewarded_ad_coins:'Rewarded ad coins',
    interstitial_every_n_games:'Games between interstitials',
    interstitial_cooldown_seconds:'Interstitial cooldown (seconds)',
    max_interstitials_per_day:'Maximum interstitials per day',
    rewarded_unit:'Rewarded unit ID',interstitial_unit:'Interstitial unit ID',banner_unit:'Banner unit ID'
  };
  let configs = [];
  function renderConfig() {
    const form = $('ad-settings');
    const config = configs.find(row=>row.platform === $('platform').value);
    form.replaceChildren();
    if (!config) return;
    const fieldset = element('fieldset');
    for (const [field,label] of Object.entries(fields)) {
      const wrapper = element('label',label);
      const input = element('input');
      input.name = field;
      input.type = typeof config[field] === 'boolean' ? 'checkbox'
        : typeof config[field] === 'number' ? 'number' : 'text';
      if (input.type === 'checkbox') input.checked = config[field];
      else input.value = config[field] ?? '';
      if (field === 'ads_test_mode') input.disabled = true;
      if (input.type === 'number') {input.min = 0; input.required = true;}
      wrapper.append(input);
      fieldset.append(wrapper);
    }
    const save = element('button','Save advertising settings');
    save.type = 'submit';
    form.append(fieldset,save);
    form.onsubmit = async event => {
      event.preventDefault();
      if (save.disabled) return;
      const settings = {};
      for (const input of fieldset.querySelectorAll('input:not(:disabled)')) {
        settings[input.name] = input.type === 'checkbox' ? input.checked
          : input.type === 'number' ? input.valueAsNumber : input.value.trim() || null;
      }
      save.disabled = true;
      $('platform').disabled = true;
      try {
        const updated = await backend.rpc('studio_admin_update_ads',{
          p_title:title,p_platform:config.platform,p_revision:config.revision,p_settings:settings
        });
        configs = configs.map(row=>row.platform === updated.platform ? updated : row);
        renderConfig();
        status('Advertising settings saved.');
      } catch (error) {
        safeError(error);
        await loadConfig().catch(() => {});
      } finally {
        save.disabled = false;
        $('platform').disabled = false;
      }
    };
  }
  async function loadConfig() {
    const platform = $('platform'), selection = platform.value;
    configs = await backend.rpc('studio_admin_ad_settings',{p_title:title});
    platform.replaceChildren(...configs.map(config => {
      const option = element('option',config.platform);
      option.value = config.platform;
      return option;
    }));
    platform.value = configs.some(row=>row.platform === selection) ? selection : 'global';
    platform.disabled = false;
    renderConfig();
  }

  $('range').onchange = () => loadMetrics().catch(safeError);
  $('platform').onchange = renderConfig;
  $('google').onclick = async () => {
    $('google').disabled = true;
    try { location.assign(await backend.beginOAuth('google')); }
    catch (error) { safeError(error); $('google').disabled = false; }
  };
  $('email-form').onsubmit = async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try { await backend.sendEmailSignIn($('email').value, undefined, {createUser:false}); status('Check your email for the sign-in link.'); }
    catch (error) { safeError(error); }
    finally {button.disabled = false;}
  };
  $('logout').onclick = async () => { await backend.signOut(); location.reload(); };

  try { await backend.completeAuthRedirect(); }
  catch (error) { safeError(error); }
  if (!backend.readSession()) {
    $('sign-in').hidden = false;
    return;
  }
  $('logout').hidden = false;
  try {
    await loadMetrics();
    await loadConfig();
  } catch (error) { safeError(error); }
})();
