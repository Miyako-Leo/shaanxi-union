/* All public data is bundled so the archive also works without a server. */
(() => {
  'use strict';
  const { fixtures: archive, club, squad } = window.UNION_DATA;
  const details = window.UNION_DETAILS;
  const depth = window.UNION_DEPTH;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const escape = (v = '') => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  const positions = { GK: '门将', DF: '后卫', MF: '中场', FW: '前锋' };
  const storageKey = 'union-stand-v1';
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch { saved = {}; }
  saved = { players: [], matches: {}, journal: '', ...saved };
  if (!Array.isArray(saved.players)) saved.players = [];
  if (!saved.matches || typeof saved.matches !== 'object') saved.matches = {};
  let toastTimer;
  const state = { position: 'all', playerQuery: '', playerLimit: 8, coach: 'current', season: '2026', competition: 'league', venue: 'all', matchQuery: '', matchLimit: 6 };
  const players = squad.players;
  const allMatches = Object.entries(archive.seasons).flatMap(([season, data]) => data.fixtures.map(row => ({
    ...Object.fromEntries(archive.rowColumns.map((k, i) => [k, row[i]])), season, competition: data.competition, type: 'league'
  }))).concat(archive.cupFixtures.map(m => ({ ...m, season: m.date.slice(0, 4), type: 'cup' })));
  allMatches.forEach(m => { m.id = `${m.date}-${m.type}-${m.home}-${m.away}`; if (m.type === 'league') Object.assign(m, archive.fixtureExtras?.[m.date] || {}); if (depth.matches[m.id]?.kickoffTime) m.time = depth.matches[m.id].kickoffTime; });
  function refreshIcons() { window.lucide?.createIcons({ attrs: { 'stroke-width': 1.7 } }); }
  function toast(message) {
    $('#toast').textContent = message;
    $('#toast').classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 2800);
  }
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); return true; }
    catch { toast('浏览器无法保存，请检查本地存储设置'); return false; }
  }
  function updateCollectionCount() {
    $('#collection-count').textContent = saved.players.length + Object.values(saved.matches).filter(m => m.attended || m.note).length;
  }
  function showDialog(html, wide = false) {
    const dialog = $('#detail-dialog');
    dialog.classList.toggle('is-wide', wide);
    $('#dialog-content').innerHTML = html;
    dialog.scrollTop = 0;
    if (!dialog.open) dialog.showModal();
    document.body.classList.add('modal-open');
    refreshIcons();
  }
  function closeDialog() { $('#detail-dialog').close(); }
  $('#close-dialog').addEventListener('click', closeDialog);
  $('#detail-dialog').addEventListener('close', () => document.body.classList.remove('modal-open'));
  $('#detail-dialog').addEventListener('click', event => { if (event.target === $('#detail-dialog')) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeDialog(); } });

  function playerPhoto(p) { return p.photo || 'assets/crest.png'; }
  function renderPlayers() {
    const query = state.playerQuery.trim().toLocaleLowerCase();
    const filtered = players.filter(p => (state.position === 'all' || p.position === state.position) && `${p.name} ${p.englishName || ''} ${p.number}`.toLocaleLowerCase().includes(query));
    $('#player-grid').innerHTML = filtered.length ? filtered.slice(0, state.playerLimit).map(p => `
      <article class="player-card">
        <div class="player-visual"><button class="player-photo-button" data-player="${escape(p.id)}" aria-label="查看${escape(p.name)}球员档案"><span class="player-number" aria-hidden="true">${escape(p.number)}</span><span class="player-position">${escape(p.position)}</span><img class="player-photo" src="${escape(playerPhoto(p))}" alt="${escape(p.name)}" loading="lazy" width="420" height="480"></button><button class="icon-button favorite-button ${saved.players.includes(p.id) ? 'is-saved' : ''}" data-favorite="${escape(p.id)}" title="${saved.players.includes(p.id) ? '取消收藏' : '收藏球员'}" aria-label="${saved.players.includes(p.id) ? '取消收藏' : '收藏'}${escape(p.name)}" aria-pressed="${saved.players.includes(p.id)}">${icon('bookmark')}</button></div>
        <div class="player-info"><button class="player-name" data-player="${escape(p.id)}">${escape(p.displayName || p.name)} ${icon('arrow-up-right')}</button><p class="player-english">${escape(p.englishName || 'SHAANXI UNION')}</p><div class="player-meta"><span>${escape(positions[p.position] || p.position)}</span><span>${escape(p.nationality || '陕西联合')}</span></div>${details.cardStats(p)}</div>
      </article>`).join('') : `<div class="empty-state">${icon('search')}<h3>没有找到这位球员</h3><p>试试其他姓名、号码或位置。</p></div>`;
    $('#player-count').textContent = `${filtered.length} 位球员 · 已展示 ${Math.min(state.playerLimit, filtered.length)} 位`;
    $('#more-players').hidden = state.playerLimit >= filtered.length;
    refreshIcons();
  }
  function toggleFavorite(id) {
    const index = saved.players.indexOf(id);
    if (index >= 0) saved.players.splice(index, 1); else saved.players.push(id);
    const stored = persist(); updateCollectionCount(); renderPlayers();
    if (stored) toast(index >= 0 ? '已取消收藏' : '已加入「我的看台」');
    $$(`[data-favorite="${CSS.escape(id)}"]`).forEach(b => {
      const isSaved = saved.players.includes(id);
      b.classList.toggle('is-saved', isSaved);
      b.setAttribute('aria-pressed', String(isSaved));
      b.title = isSaved ? '取消收藏' : '收藏球员';
      b.innerHTML = icon('bookmark') + (b.classList.contains('favorite-button') ? '' : `<span>${isSaved ? '已收藏' : '收藏球员'}</span>`);
    });
    refreshIcons();
  }
  function showPlayer(id) {
    const p = players.find(x => x.id === id); if (!p) return;
    showDialog(details.player(p, { photo: playerPhoto(p), isSaved: saved.players.includes(p.id) }), true);
  }
  function renderCoaches() {
    const coaches = squad.coaches.filter(c => state.coach === 'current' ? c.current : !c.current);
    $('#coach-grid').innerHTML = coaches.map(c => `<article class="coach-card"><div class="coach-photo">${c.photo ? `<img src="${escape(c.photo)}" alt="${escape(c.name)}" loading="lazy" width="240" height="280">` : `<span class="coach-initial" aria-hidden="true">${escape(c.name.slice(0,1))}</span>`}</div><div class="coach-info"><span class="coach-role">${escape(c.role)}</span><h4>${escape(c.name)}</h4><p class="coach-english">${escape(c.englishName || 'SHAANXI UNION')}</p><p class="coach-period">${escape(c.period)}</p><p class="coach-description">${escape(c.description || '')}</p><a class="source-link" href="${escape(c.source || squad.source)}" target="_blank" rel="noopener noreferrer">档案来源 ${icon('arrow-up-right')}</a></div></article>`).join('');
    $('#coach-note').textContent = state.coach === 'current' ? (squad.coachNote || '依据中足联公开人员档案；未公开的教练组成员不列入。') : '历史任职记录，按档案所属赛季标注。';
    refreshIcons();
  }
  const dateLabel = date => date.replaceAll('-', '.');
  function weekday(date) { return ['周日','周一','周二','周三','周四','周五','周六'][new Date(`${date}T12:00:00+08:00`).getUTCDay()]; }
  function result(m) { const own = m.home === '陕西联合' ? m.homeScore : m.awayScore, other = m.home === '陕西联合' ? m.awayScore : m.homeScore; return own > other ? 'win' : own < other ? 'loss' : 'draw'; }
  function outcomeLabel(m) {
    if (m.penaltyHome != null) {
      const won = m.home === '陕西联合' ? m.penaltyHome > m.penaltyAway : m.penaltyAway > m.penaltyHome;
      return won ? '点胜' : '点负';
    }
    return {win:'胜',draw:'平',loss:'负'}[result(m)];
  }
  function filteredMatches() { return allMatches.filter(m => m.season === state.season && (state.competition === 'all' || m.type === state.competition) && (state.venue === 'all' || (state.venue === 'home' ? m.home === '陕西联合' : m.away === '陕西联合')) && `${m.home} ${m.away}`.includes(state.matchQuery.trim())).sort((a,b) => b.date.localeCompare(a.date)); }
  function renderMatches() {
    const season = archive.seasons[state.season];
    const league = allMatches.filter(m => m.season === state.season && m.type === 'league');
    const wins = league.filter(m => result(m) === 'win').length, draws = league.filter(m => result(m) === 'draw').length, losses = league.length-wins-draws;
    const gf = league.reduce((s,m) => s+(m.home === '陕西联合' ? m.homeScore : m.awayScore),0), ga = league.reduce((s,m) => s+(m.home === '陕西联合' ? m.awayScore : m.homeScore),0);
    const summaryPoints = state.season === '2023' ? '中冠季军' : `${wins*3+draws}分 · 第${season.position}名`;
    $('#season-summary').innerHTML = `<div class="summary-main"><small class="summary-label">联赛全季统计</small><strong>${summaryPoints}</strong><span>${wins}胜 <span class="muted">/</span> ${draws}平 <span class="muted">/</span> ${losses}负</span></div><div class="form-bar" title="联赛胜${wins}场、平${draws}场、负${losses}场" aria-label="胜平负比例"><span class="form-win" style="width:${wins/league.length*100}%"></span><span class="form-draw" style="width:${draws/league.length*100}%"></span><span class="form-loss" style="width:${losses/league.length*100}%"></span></div><div class="summary-goals"><strong>${gf}</strong> 进球 <span class="muted">/</span> <strong>${ga}</strong> 失球</div>`;
    const filtered = filteredMatches();
    $('#match-table').innerHTML = filtered.length ? `<div class="match-header"><span>比赛日期</span><span>赛事 / 轮次</span><span>主客场</span><span>对阵与赛果</span><span>结果</span><span></span></div>${filtered.slice(0,state.matchLimit).map(m => { const outcome = result(m); return `<button class="match-row" data-match="${escape(m.id)}" aria-label="${escape(m.date)} ${escape(m.home)} ${m.homeScore}比${m.awayScore} ${escape(m.away)} 比赛详情"><span class="match-date"><strong>${dateLabel(m.date)}</strong><small>${weekday(m.date)} ${m.time || '时间未核实'}</small></span><span class="match-round">${escape(m.competition)}<small>${typeof m.round === 'number' ? `第${m.round}轮` : escape(m.round)}</small></span><span class="venue-badge ${m.home === '陕西联合' ? 'is-home' : ''}">${m.home === '陕西联合' ? '主场' : '客场'}</span><span class="match-teams"><span class="home-team ${m.home === '陕西联合' ? 'union-team' : ''}">${escape(m.home)}</span><strong class="match-score">${m.homeScore} <span>:</span> ${m.awayScore}${m.penaltyHome != null ? '<small>点球</small>' : ''}</strong><span class="away-team ${m.away === '陕西联合' ? 'union-team' : ''}">${escape(m.away)}</span></span><span class="match-outcome ${outcome}">${outcomeLabel(m)}</span>${icon(saved.matches[m.id]?.attended ? 'ticket-check' : 'arrow-up-right')}</button>`; }).join('')}` : `<div class="empty-state">${icon('calendar-search')}<h3>这里还没有比赛</h3><p>${state.season === '2023' && state.competition === 'cup' ? '2023赛季无足协杯记录。' : '调整赛事、主客场或对手筛选后再查看。'}</p></div>`;
    $('#fixture-count').textContent = `${filtered.length} 场比赛 · 已展示 ${Math.min(state.matchLimit,filtered.length)} 场 · 北京时间`;
    $('#more-fixtures').hidden = state.matchLimit >= filtered.length;
    $('#season-footnote').textContent = state.season === '2023' ? '2023档案含彬州辉龙（陕西长安联合）更名前的大区赛；赛会制为名义主客场。淘汰赛点球大战按常规平局计入统计。该季逐场阵容与技术统计尚未核实。' : '联赛统计不含足协杯；开球时间、阵容与技术统计按中足联逐场档案补充。缺失或异常的原始资料会在详情中标注；xG暂无可核实来源。';
    refreshIcons();
  }
  function sourceFor(m) { return archive.sources[m.sourceId]; }
  function showMatch(id) {
    const m = allMatches.find(x => x.id === id); if (!m) return;
    const source = sourceFor(m), personal = saved.matches[id] || {};
    showDialog(details.match(m, { matches: allMatches, source, personal }), true);
    $('#save-match').addEventListener('click', () => { saved.matches[id] = { attended: $('#match-attended').checked, note: $('#match-note').value.trim() }; if (persist()) { updateCollectionCount(); renderMatches(); toast('观赛记录已保存'); } });
  }
  function renderTimeline() {
    const timeline = club.timeline.map(x => ({...x}));
    if (timeline[0]) timeline[0].date = '2023-05-20';
    $('#timeline').innerHTML = timeline.map((event,i) => `<article class="timeline-item"><div class="timeline-marker"><span>${String(i+1).padStart(2,'0')}</span></div><div class="timeline-date">${event.date === '2024-10-20' ? '2024 赛季' : dateLabel(event.date)}</div><h3>${escape(event.label)}</h3><p>${escape(event.body)}</p><a class="timeline-link" href="${escape(club.sources[event.sourceId]?.url || archive.sources.cfl.url)}" target="_blank" rel="noopener noreferrer" aria-label="查看${escape(event.label)}报道">查看当时 ${icon('arrow-up-right')}</a></article>`).join('');
  }
  function showCollection() {
    const favoritePlayers = players.filter(p => saved.players.includes(p.id));
    const memories = allMatches.filter(m => saved.matches[m.id]?.attended || saved.matches[m.id]?.note).sort((a,b) => b.date.localeCompare(a.date));
    showDialog(`<div class="dialog-body collection-dialog"><p class="eyebrow red-text">MY OWN STAND</p><h2 id="dialog-title">我的看台</h2><p class="collection-intro">${favoritePlayers.length} 位收藏球员 · ${memories.filter(m => saved.matches[m.id].attended).length} 场现场见证</p><h3>心中的联合</h3>${favoritePlayers.length ? favoritePlayers.map(p=>`<div class="saved-item"><img src="${escape(playerPhoto(p))}" alt="${escape(p.name)}" width="58" height="65"><div><h4>${escape(p.name)}</h4><p>${p.number}号 · ${positions[p.position]}</p></div><button class="icon-button" data-player="${escape(p.id)}" aria-label="查看${escape(p.name)}">${icon('arrow-up-right')}</button></div>`).join('') : '<p class="data-note collection-empty">还没有收藏球员。把喜欢的名字留在看台上。</p>'}<h3>我的比赛记忆</h3>${memories.length ? memories.map(m=>`<button class="saved-match" data-match="${escape(m.id)}"><span>${saved.matches[m.id].attended ? icon('ticket-check') : icon('notebook-pen')}</span><span><small>${dateLabel(m.date)} ${saved.matches[m.id].attended ? '· 现场见证' : ''}</small><strong>${escape(m.home)} ${m.homeScore}:${m.awayScore} ${escape(m.away)}</strong><p>${escape(saved.matches[m.id].note || '这一天，我和联合站在一起。')}</p></span>${icon('arrow-up-right')}</button>`).join('') : '<p class="data-note collection-empty">打开比赛档案，留下一场属于你的比赛记忆。</p>'}<p class="data-note collection-privacy">收藏与手记仅保存在此浏览器。清除浏览器数据会移除记录。</p></div>`);
  }
  function showSources() {
    const entries = Object.values({...archive.sources,...club.sources,...depth.sources}).filter(s=>!s.detailOnly);
    const unique = entries.filter((s,i,a)=>a.findIndex(x=>x.url===s.url)===i);
    const officialSource = squad.source || archive.sources.cfl.url;
    showDialog(`<div class="dialog-body"><p class="eyebrow red-text">THE RECORD, WITH CONTEXT</p><h2 id="dialog-title">资料与图片来源</h2><p class="data-note">整理日期：2026年11月17日。联赛档案102场，足协杯9场；未核实的开球时间留空。2026数据采用11月7日收官后的完整赛季统计。</p><h3>球员与教练档案</h3><a class="source-item" href="${escape(officialSource)}" target="_blank" rel="noopener noreferrer"><span>中足联官方 · 球队人员资料与公开赛季数据</span>${icon('external-link')}</a><p class="data-note">${escape(squad.statsNote || '球员统计与联赛最终统计可能存在更新时点差异，以来源页面为准。')}</p><h3>照片与队徽</h3><p class="data-note">主场、TIFO、球迷与球队合影来自西安市体育局2026年4月7日报道；球员及教练肖像、队徽来自中足联公开档案。图片版权归原作者及相应机构所有。本地页面为非商业球迷作品，公开发布前需取得图片授权。</p><a class="source-item" href="${escape(club.sources.home2026.url)}" target="_blank" rel="noopener noreferrer"><span>西安市体育局 · 新主场首秀图集</span>${icon('external-link')}</a><h3>赛果与球队历史</h3><div class="source-list">${unique.map(s=>`<a class="source-item" href="${escape(s.url)}" target="_blank" rel="noopener noreferrer"><span>${escape(s.name || s.title)}<small>${escape(s.publisher || s.type || '')}${s.published ? ` · ${escape(s.published)}` : ''}</small></span>${icon('external-link')}</a>`).join('')}</div><p class="data-note">本网站是个人球迷档案，与陕西联合俱乐部及中足联无隶属关系。球队名称在赛程中统一为陕西联合；2023历史报名名及赛制说明见赛季注释。</p></div>`);
    const coverage = document.createElement('p');
    coverage.className = 'data-note';
    coverage.textContent = `新增深度档案：${depth.coverage.withStats}场技术统计、${depth.coverage.withBothStartingXIs}场双方完整首发、${depth.coverage.withReports}场原文战报与${depth.fanStories.length}篇球迷作品。潜力观察与数据推读由本站整理；未核实的xG保持空值。作品封面与作者头像归原作者和相应平台所有。`;
    $('#dialog-title').after(coverage);
  }
  function exportMatches() {
    const rows = [['赛季','赛事','轮次','日期','北京时间','主队','客队','主队进球','客队进球','点球主队','点球客队','来源'], ...filteredMatches().map(m => [m.season,m.competition,m.round,m.date,m.time || '',m.home,m.away,m.homeScore,m.awayScore,m.penaltyHome ?? '',m.penaltyAway ?? '',sourceFor(m)?.url || ''])];
    const csv = '\uFEFF'+rows.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
    const link = document.createElement('a'); link.href = url; link.download = `陕西联合-${state.season}-赛程档案.csv`; document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000); toast(`已导出 ${rows.length-1} 场比赛`);
  }
  function activateTab(button, groupSelector, attribute) { $$(groupSelector).forEach(b=>{ const active = b === button; b.classList.toggle('active',active); b.setAttribute('aria-selected',String(active)); }); return button.getAttribute(attribute); }
  $$('[data-position]').forEach(button=>button.addEventListener('click',()=>{ state.position=activateTab(button,'[data-position]','data-position'); state.playerLimit=8; renderPlayers(); }));
  $('#player-search').addEventListener('input',e=>{ state.playerQuery=e.target.value; state.playerLimit=8; renderPlayers(); });
  $('#more-players').addEventListener('click',()=>{ state.playerLimit+=12; renderPlayers(); });
  $$('[data-coach]').forEach(button=>button.addEventListener('click',()=>{ state.coach=activateTab(button,'[data-coach]','data-coach'); renderCoaches(); }));
  $$('[data-season]').forEach(button=>button.addEventListener('click',()=>{ state.season=activateTab(button,'[data-season]','data-season'); state.matchLimit=6; renderMatches(); }));
  $('#competition-filter').addEventListener('change',e=>{state.competition=e.target.value;state.matchLimit=6;renderMatches();});
  $('#venue-filter').addEventListener('change',e=>{state.venue=e.target.value;state.matchLimit=6;renderMatches();});
  $('#fixture-search').addEventListener('input',e=>{state.matchQuery=e.target.value;state.matchLimit=6;renderMatches();});
  $('#more-fixtures').addEventListener('click',()=>{state.matchLimit+=10;renderMatches();});
  $('#export-fixtures').addEventListener('click',exportMatches);
  $('#latest-match').addEventListener('click',()=>showMatch(allMatches.find(m=>m.date==='2026-11-07' && m.type==='league').id));
  $('#open-collection').addEventListener('click',showCollection);
  $('#open-sources').addEventListener('click',showSources);
  document.addEventListener('click',event=>{
    const favorite=event.target.closest('[data-favorite]'); if(favorite){toggleFavorite(favorite.dataset.favorite);return;}
    const player=event.target.closest('[data-player]'); if(player){showPlayer(player.dataset.player);return;}
    const match=event.target.closest('[data-match]'); if(match){showMatch(match.dataset.match);return;}
    const story=event.target.closest('[data-story]'); if(story){const html=details.story(story.dataset.story);if(html)showDialog(html,true);return;}
    const gallery=event.target.closest('[data-gallery]'); if(gallery){const item=gallery.dataset.gallery==='tifo'?{photo:'tifo',title:'一面旗，一座城，一起战。'}:{photo:'fans',title:'把热爱，穿在身上。'};showDialog(`<figure class="gallery-dialog"><img src="assets/${item.photo}.webp" alt="${item.title}"><figcaption class="dialog-body"><p class="eyebrow red-text">2026.04.05 · 西安国际足球中心</p><h2 id="dialog-title">${item.title}</h2><p>43937人，一起见证新主场首秀。</p><a class="source-link" href="${escape(club.sources.home2026.url)}" target="_blank" rel="noopener noreferrer">图片来源：西安市体育局 ${icon('external-link')}</a></figcaption></figure>`);}
  });
  $('#fan-note').value = saved.journal || '';
  const updateJournalCount = ()=>$('#journal-count').textContent=`${$('#fan-note').value.length} / 2000`;
  $('#fan-note').addEventListener('input',()=>{updateJournalCount();$('#journal-status').textContent='尚未保存';});
  $('#save-note').addEventListener('click',()=>{saved.journal=$('#fan-note').value;if(persist()){$('#journal-status').textContent='已保存 · 仅在此浏览器';toast('看台手记已保存');}});
  $('#menu-toggle').addEventListener('click',()=>{const open=$('#menu-toggle').getAttribute('aria-expanded')!=='true';$('#menu-toggle').setAttribute('aria-expanded',String(open));$('.site-header').classList.toggle('menu-open',open);});
  $$('.main-nav a').forEach(link=>link.addEventListener('click',()=>{$('.site-header').classList.remove('menu-open');$('#menu-toggle').setAttribute('aria-expanded','false');}));
  $$('[role="tablist"]').forEach(group => group.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    const tabs = $$('[role="tab"]', group).filter(tab=>!tab.hidden&&!tab.disabled), current = tabs.indexOf(document.activeElement);
    if (current < 0) return;
    event.preventDefault();
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length-1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[index].focus(); tabs[index].click();
  }));
  const observedSections = ['main','squad','fixtures','history','stands'].map(id=>document.getElementById(id));
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){$$('.main-nav a').forEach(a=>a.classList.toggle('active',a.getAttribute('href')===`#${entry.target.id}`));}});},{rootMargin:'-15% 0px -65% 0px',threshold:0});observedSections.forEach(s=>observer.observe(s));}
  renderPlayers(); renderCoaches(); renderMatches(); renderTimeline(); details.init(); updateCollectionCount(); updateJournalCount(); refreshIcons();
})();
