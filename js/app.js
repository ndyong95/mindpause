import { I18N, CRISIS_KEYWORDS } from './i18n.js';
import { soundEngine } from './soundEngine.js';
import { AmbientCanvas } from './canvasEffects.js';
import { ParallaxController } from './parallax.js';
import { renderIcon } from './icons.js';
import { resolveVideoUrl, resolveBackgroundImageUrl } from './assetManifest.js';

const STORAGE = {
  lang: 'mindpause_lang',
  themePrefix: 'mindpause_theme_',
  stones: 'mindpause_stones',
};

const state = {
  lang: detectInitialLang(),
  themeId: null,
  stones: loadStones(),
  activeTimers: [],
  entryTimers: [],
  isEntering: false,
  pendingEntryTheme: null,
  wakeLock: null,
  bgRequestToken: 0,
  lastChoice: '',
  lastQuote: null,
};

const els = {
  bgPhoto: document.getElementById('bg-photo-layer'),
  bgVideo: document.getElementById('bg-video-layer'),
  brandTitle: document.getElementById('brand-title'),
  spaceBadge: document.getElementById('space-badge'),
  langToggle: document.getElementById('lang-toggle-btn'),
  soundToggle: document.getElementById('sound-toggle-btn'),
  settingsBtn: document.getElementById('settings-btn'),

  viewHome: document.getElementById('view-home'),
  viewAction: document.getElementById('view-action'),
  viewChoice: document.getElementById('view-choice'),
  viewComplete: document.getElementById('view-complete'),

  stoneVisual: document.getElementById('stone-stack-visual'),
  stoneLabel: document.getElementById('stone-label'),
  homePrompt: document.getElementById('home-prompt'),
  homeHint: document.getElementById('home-hint'),
  emotionGrid: document.getElementById('emotion-grid'),
  fastTrackBtn: document.getElementById('fast-track-btn'),

  actionBackBtn: document.getElementById('action-back-btn'),
  actionTitle: document.getElementById('action-title'),
  actionGuide: document.getElementById('action-guide'),
  actionBody: document.getElementById('action-body'),
  completeActionBtn: document.getElementById('complete-action-btn'),

  step2Tag: document.getElementById('step2-tag'),
  step2Title: document.getElementById('step2-title'),
  step2Sub: document.getElementById('step2-sub'),
  choiceList: document.getElementById('choice-list'),

  step3Badge: document.getElementById('step3-badge'),
  step3Headline: document.getElementById('step3-headline'),
  step3Chosen: document.getElementById('step3-chosen'),
  quoteText: document.getElementById('quote-text'),
  quoteSource: document.getElementById('quote-source'),
  saveCardBtn: document.getElementById('save-card-btn'),
  returnHomeBtn: document.getElementById('return-home-btn'),
  exploreSpaceBtn: document.getElementById('explore-space-btn'),
  supportLink: document.getElementById('support-link'),

  presenceText: document.getElementById('presence-text'),

  spaceModal: document.getElementById('space-modal'),
  modalTitle: document.getElementById('modal-title'),
  modalSub: document.getElementById('modal-sub'),
  themeGrid: document.getElementById('theme-grid'),
  modalDisclaimer: document.getElementById('modal-disclaimer'),

  entryTransition: document.getElementById('entry-transition'),
  entrySpaceName: document.getElementById('entry-space-name'),
  entryLine: document.getElementById('entry-line'),
  entrySkipHint: document.getElementById('entry-skip-hint'),

  crisisModal: document.getElementById('crisis-modal'),
  crisisTitle: document.getElementById('crisis-title'),
  crisisBody: document.getElementById('crisis-body'),
  crisisHotline: document.getElementById('crisis-hotline'),
  crisisNote: document.getElementById('crisis-note'),
  crisisCallLink: document.getElementById('crisis-call-link'),
  crisisBackBtn: document.getElementById('crisis-back-btn'),
};

const ambientCanvas = new AmbientCanvas(document.getElementById('ambient-canvas'));
const parallax = new ParallaxController();

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(STORAGE.lang);
    if (saved === 'ko' || saved === 'en') return saved;
  } catch {}
  return (navigator.language || 'en').toLowerCase().startsWith('ko') ? 'ko' : 'en';
}

function loadStones() {
  try {
    const val = parseInt(localStorage.getItem(STORAGE.stones) || '0', 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveStones(count) {
  state.stones = count;
  try {
    localStorage.setItem(STORAGE.stones, String(count));
  } catch {}
}

function getSavedThemeForLang(lang) {
  try {
    const saved = localStorage.getItem(`${STORAGE.themePrefix}${lang}`);
    if (saved && I18N[lang].themes[saved]) return saved;
  } catch {}
  return null;
}

function saveThemeForLang(lang, themeId) {
  try {
    localStorage.setItem(`${STORAGE.themePrefix}${lang}`, themeId);
  } catch {}
}

function getDict() {
  return I18N[state.lang];
}

function getTheme() {
  const dict = getDict();
  const keys = Object.keys(dict.themes);
  const id = state.themeId && dict.themes[state.themeId] ? state.themeId : keys[0];
  return dict.themes[id];
}

function clearActionTimers() {
  for (const id of state.activeTimers) {
    clearInterval(id);
    clearTimeout(id);
  }
  state.activeTimers = [];
}

async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try {
    if (state.wakeLock) return;
    state.wakeLock = await navigator.wakeLock.request('screen');
    state.wakeLock.addEventListener('release', () => {
      state.wakeLock = null;
    });
  } catch {}
}

async function releaseWakeLock() {
  if (!state.wakeLock) return;
  try {
    await state.wakeLock.release();
  } catch {}
  state.wakeLock = null;
}

function showView(target) {
  document.body.classList.remove('scenic-fullview');
  clearActionTimers();
  if (target !== els.viewAction) {
    releaseWakeLock();
    ambientCanvas.setRain(false);
    const theme = getTheme();
    ambientCanvas.setAtmosphere(theme.assetKey);
    if (target === els.viewHome) {
      applyRealBackgroundIfPresent(state.lang, theme.assetKey, null);
    }
  }
  [els.viewHome, els.viewAction, els.viewChoice, els.viewComplete].forEach((v) => {
    v.classList.toggle('hidden', v !== target);
  });
}

function applyRealBackgroundIfPresent(lang, assetKey, emotionId = null) {
  const token = ++state.bgRequestToken;
  const vidUrl = resolveVideoUrl(lang, assetKey, emotionId);

  if (els.bgVideo) {
    if (vidUrl) {
      els.bgPhoto.classList.remove('visible');
      if (els.bgVideo.dataset.src !== vidUrl) {
        els.bgVideo.src = vidUrl;
        els.bgVideo.dataset.src = vidUrl;
        els.bgVideo.load();
      }
      els.bgVideo.play().catch(() => {});
      els.bgVideo.classList.add('visible');
      return;
    }
    els.bgVideo.classList.remove('visible');
    try {
      els.bgVideo.pause();
    } catch {}
  }

  const imgUrl = resolveBackgroundImageUrl(lang, assetKey, emotionId);
  if (imgUrl) {
    const nextBg = `url("${imgUrl}")`;
    if (els.bgPhoto.style.backgroundImage !== nextBg) {
      els.bgPhoto.classList.remove('visible');
      setTimeout(() => {
        if (token !== state.bgRequestToken) return;
        els.bgPhoto.style.backgroundImage = nextBg;
        els.bgPhoto.classList.add('visible');
      }, 120);
    } else {
      els.bgPhoto.classList.add('visible');
    }
    return;
  }

  els.bgPhoto.classList.remove('visible');
  els.bgPhoto.style.backgroundImage = '';
}

function applyChameleonTheme() {
  const dict = getDict();
  const theme = getTheme();

  document.documentElement.lang = state.lang;
  document.body.className = theme.cssClass;
  els.brandTitle.textContent = dict.brand;
  els.spaceBadge.innerHTML = `${renderIcon(theme.iconKey, 14)}<span>${theme.name}</span>`;
  els.langToggle.textContent = state.lang === 'ko' ? 'KO · EN' : 'EN · KO';
  els.soundToggle.innerHTML = renderIcon(soundEngine.isMuted ? 'soundOff' : 'soundOn', 16);
  els.settingsBtn.innerHTML = renderIcon('settings', 16);
  els.presenceText.textContent = dict.presence;
  ambientCanvas.setColor(theme.particleColor);
  ambientCanvas.setAtmosphere(theme.assetKey);
  applyRealBackgroundIfPresent(state.lang, theme.assetKey);

  renderHome();
}

function renderStoneStack() {
  const dict = getDict();
  els.stoneVisual.innerHTML = '';
  const visibleCount = Math.min(state.stones, 7);
  if (visibleCount === 0) {
    const base = document.createElement('div');
    base.className = 'stone-pebble';
    base.style.width = '46px';
    base.style.height = '12px';
    base.style.opacity = '0.28';
    els.stoneVisual.appendChild(base);
    els.stoneLabel.textContent = dict.stonesZero;
    return;
  }

  for (let i = 0; i < visibleCount; i++) {
    const pebble = document.createElement('div');
    pebble.className = 'stone-pebble';
    const width = Math.max(20, 56 - i * 5);
    const height = Math.max(8, 13 - Math.floor(i * 0.6));
    pebble.style.width = `${width}px`;
    pebble.style.height = `${height}px`;
    els.stoneVisual.appendChild(pebble);
  }
  els.stoneLabel.textContent = dict.stonesLabel(state.stones);
}

function renderHome() {
  const dict = getDict();
  renderStoneStack();
  els.homePrompt.textContent = dict.homePrompt;
  els.homeHint.textContent = dict.homeHint;
  els.fastTrackBtn.textContent = dict.fastTrack;

  const theme = getTheme();
  els.emotionGrid.innerHTML = '';
  dict.emotions.forEach((em) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'emotion-btn';
    const cardBgUrl = resolveBackgroundImageUrl(state.lang, theme.assetKey, em.id);
    if (cardBgUrl) {
      btn.style.setProperty('--card-bg', `url("${cardBgUrl}")`);
    }
    btn.innerHTML = `
      <span class="emotion-icon-badge">${renderIcon(em.iconKey, 22)}</span>
      <span class="emotion-title">${em.title}</span>
      <span class="emotion-desc">${em.desc}</span>
    `;
    btn.addEventListener('click', () => startEmotionAction(em.id));
    els.emotionGrid.appendChild(btn);
  });
}

function clearEntryTimers() {
  for (const id of state.entryTimers) {
    clearTimeout(id);
  }
  state.entryTimers = [];
}

function applyEnteredTheme(theme) {
  state.themeId = theme.id;
  saveThemeForLang(state.lang, theme.id);
  applyChameleonTheme();
  showView(els.viewHome);
}

function finishEntryTransition(immediate = false) {
  clearEntryTimers();
  if (state.pendingEntryTheme) {
    const pending = state.pendingEntryTheme;
    state.pendingEntryTheme = null;
    applyEnteredTheme(pending);
  }
  parallax.cancelEntryZoom();

  if (!els.entryTransition) {
    state.isEntering = false;
    return;
  }

  if (immediate || els.entryTransition.classList.contains('hidden')) {
    els.entryTransition.classList.remove('is-active', 'is-leaving');
    els.entryTransition.classList.add('hidden');
    state.isEntering = false;
    return;
  }

  els.entryTransition.classList.remove('is-active');
  els.entryTransition.classList.add('is-leaving');
  const t = setTimeout(() => {
    els.entryTransition.classList.remove('is-leaving');
    els.entryTransition.classList.add('hidden');
    state.isEntering = false;
  }, 200);
  state.entryTimers.push(t);
}

function enterSpaceWithTransition(theme) {
  // Keep iOS Safari audio & gyroscope permission strictly inside synchronous tap gesture
  parallax.requestMotionPermission();
  soundEngine.init();
  soundEngine.startAmbient(state.lang, theme.assetKey, theme.ambientType);

  els.spaceModal.classList.add('hidden');
  clearEntryTimers();
  state.isEntering = true;
  state.pendingEntryTheme = theme;

  const dict = getDict();
  const reducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!els.entryTransition || reducedMotion) {
    state.pendingEntryTheme = null;
    applyEnteredTheme(theme);
    if (els.entryTransition) {
      els.entrySpaceName.textContent = theme.name;
      els.entryLine.textContent = theme.entryLine || theme.sub;
      els.entrySkipHint.textContent = dict.skipEntryHint;
      els.entryTransition.classList.remove('hidden', 'is-leaving');
      requestAnimationFrame(() => els.entryTransition.classList.add('is-active'));
      const t1 = setTimeout(() => finishEntryTransition(false), 500);
      state.entryTimers.push(t1);
    } else {
      state.isEntering = false;
    }
    return;
  }

  els.entrySpaceName.textContent = theme.name;
  els.entryLine.textContent = theme.entryLine || theme.sub;
  els.entrySkipHint.textContent = dict.skipEntryHint;

  // Restart CSS ring animation cleanly
  const ring = els.entryTransition.querySelector('.entry-ring');
  if (ring) {
    ring.style.animation = 'none';
    void ring.offsetWidth;
    ring.style.animation = '';
  }

  els.entryTransition.classList.remove('hidden', 'is-leaving', 'is-active');
  requestAnimationFrame(() => {
    els.entryTransition.classList.add('is-active');
  });
  parallax.triggerEntryZoom(1650);

  // Swap background & colors smoothly once overlay covers the screen
  const tSwap = setTimeout(() => {
    if (state.pendingEntryTheme) {
      const target = state.pendingEntryTheme;
      state.pendingEntryTheme = null;
      applyEnteredTheme(target);
    }
  }, 300);

  const tFade = setTimeout(() => {
    els.entryTransition.classList.remove('is-active');
    els.entryTransition.classList.add('is-leaving');
  }, 1350);

  const tDone = setTimeout(() => {
    els.entryTransition.classList.remove('is-leaving');
    els.entryTransition.classList.add('hidden');
    state.isEntering = false;
    clearEntryTimers();
  }, 1750);

  state.entryTimers.push(tSwap, tFade, tDone);
}

function openSpaceModal(isFirstRun = false, { fromComplete = false } = {}) {
  const dict = getDict();
  els.modalTitle.textContent = fromComplete
    ? dict.exploreModalTitle
    : isFirstRun
      ? dict.onboardingTitle
      : dict.settingsTitle;
  els.modalSub.textContent = dict.onboardingSub;
  if (els.modalDisclaimer) els.modalDisclaimer.textContent = dict.disclaimer;
  els.themeGrid.innerHTML = '';

  Object.values(dict.themes).forEach((th) => {
    const isCurrent = state.themeId === th.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-option ${isCurrent ? 'active' : ''}`;
    btn.style.setProperty('--space-bg', `url("./public/assets/${state.lang}/bg_${th.assetKey}.jpg")`);
    btn.innerHTML = `
      <span class="theme-option-main">
        <span class="theme-icon-badge">${renderIcon(th.iconKey, 22)}</span>
        <span>
          <span class="theme-option-name" style="display:block;">${th.name}</span>
          <span class="theme-option-sub" style="display:block;">${th.sub}</span>
        </span>
      </span>
      <span class="theme-option-tail">
        ${isCurrent ? `<span class="theme-current-pill">${dict.currentSpaceTag}</span>` : ''}
        <span class="theme-arrow" aria-hidden="true">→</span>
      </span>
    `;
    btn.addEventListener('click', () => {
      if (isCurrent && !isFirstRun && !fromComplete) {
        els.spaceModal.classList.add('hidden');
        return;
      }
      enterSpaceWithTransition(th);
    });
    els.themeGrid.appendChild(btn);
  });

  els.spaceModal.classList.remove('hidden');
}

function hasCrisisKeyword(text) {
  const lower = text.toLowerCase();
  const list = [...CRISIS_KEYWORDS.ko, ...CRISIS_KEYWORDS.en];
  return list.some((kw) => lower.includes(kw));
}

function showCrisisModal() {
  const dict = getDict();
  els.crisisTitle.textContent = dict.crisisTitle;
  els.crisisBody.textContent = dict.crisisBody;
  els.crisisHotline.textContent = dict.crisisHotline;
  els.crisisNote.textContent = dict.crisisNote;
  els.crisisCallLink.textContent = dict.crisisCallBtn;
  els.crisisCallLink.href = dict.crisisCallHref;
  if (dict.crisisCallHref.startsWith('tel:')) {
    els.crisisCallLink.removeAttribute('target');
    els.crisisCallLink.removeAttribute('rel');
  } else {
    els.crisisCallLink.setAttribute('target', '_blank');
    els.crisisCallLink.setAttribute('rel', 'noopener noreferrer');
  }
  els.crisisBackBtn.textContent = dict.crisisBack;
  els.crisisModal.classList.remove('hidden');
}

function triggerTapBounce(el) {
  if (!el) return;
  el.classList.remove('tap-bounce');
  void el.offsetWidth;
  el.classList.add('tap-bounce');
}

function startEmotionAction(emotionId) {
  parallax.requestMotionPermission();
  const dict = getDict();
  const theme = getTheme();
  soundEngine.startAmbient(state.lang, theme.assetKey, theme.ambientType, emotionId);

  showView(els.viewAction);
  requestWakeLock();
  // Switch background & atmosphere particles to match the chosen mood
  applyRealBackgroundIfPresent(state.lang, theme.assetKey, emotionId);
  if (emotionId === 'angry') {
    ambientCanvas.setAtmosphere('nature');
    ambientCanvas.setRain(false);
  } else if (emotionId === 'heavy') {
    ambientCanvas.setAtmosphere(theme.assetKey);
    ambientCanvas.setRain(true);
  } else if (emotionId === 'anxious') {
    ambientCanvas.setAtmosphere('buddhism');
    ambientCanvas.setRain(false);
  } else {
    ambientCanvas.setAtmosphere('christian');
    ambientCanvas.setRain(false);
  }
  els.actionBackBtn.textContent = `← ${dict.backHome}`;
  els.completeActionBtn.textContent = dict.completeAction;
  els.completeActionBtn.classList.remove('hidden');
  els.actionTitle.classList.remove('is-clickable-pill');
  els.actionTitle.removeAttribute('role');
  els.actionTitle.removeAttribute('tabindex');
  els.actionTitle.onclick = null;
  const actionCard = els.viewAction.querySelector('.glass-card');
  if (actionCard) actionCard.classList.remove('is-scenic-mode');
  state.onActionPrimary = null;
  els.actionBody.innerHTML = '';

  if (emotionId === 'angry') {
    els.actionTitle.textContent = theme.angryTitle;
    renderAngryFlow(dict, theme);
    return;
  }

  if (emotionId === 'heavy') {
    els.actionTitle.textContent = theme.heavyTitle;
    els.actionGuide.textContent = theme.heavyGuide;
    renderWarmAction(theme);
    return;
  }

  if (emotionId === 'anxious') {
    els.actionTitle.textContent = theme.anxiousTitle;
    els.actionGuide.textContent = theme.anxiousGuide;
    if (theme.anxiousMode === 'beads') {
      renderBeadsAction(theme);
    } else {
      renderBreathAction(dict);
    }
    return;
  }

  // Default: Quiet Rest (3-min timer)
  els.actionTitle.textContent = theme.restTitle;
  els.actionGuide.textContent = theme.restGuide;
  if (theme.assetKey === 'buddhism' || theme.assetKey === 'zen') {
    // Immediate gentle opening bell so the user hears instant resonance
    soundEngine.playChime(state.lang, 0.58);
  }
  renderTimerAction(dict);
}

function playAngryTapSound(theme) {
  const kind = theme.tapSound || theme.angryMode;
  if (kind === 'singingbowl') {
    soundEngine.playSingingBowl(state.lang);
  } else if (kind === 'chime') {
    soundEngine.playChime(state.lang, 0.44);
  } else {
    soundEngine.playMoktak(state.lang);
  }
}

function renderAngryFlow(dict, theme) {
  const isTempleStyle = theme.assetKey === 'buddhism' || theme.assetKey === 'zen';
  const isCandleStyle = theme.assetKey === 'christian' || theme.assetKey === 'catholic';
  const step2Guide = isTempleStyle
    ? dict.angryStep2TempleGuide
    : isCandleStyle
      ? dict.angryStep2CandleGuide
      : dict.angryStep2FireGuide;

  const actionCard = els.viewAction.querySelector('.glass-card');
  let tapCount = 0;

  // Stage 1: Tapping (release heat at your own pace) -> '다음'
  const tapPane = document.createElement('div');
  tapPane.className = 'angry-phase-pane';

  const stage = document.createElement('div');
  stage.className = 'resonance-stage';

  const orb = document.createElement('button');
  orb.type = 'button';
  orb.className = 'resonance-orb';
  orb.innerHTML = `<span>${theme.tapLabel}</span><span id="tap-cnt" style="font-size:1.35rem;color:var(--accent);">0</span>`;

  orb.addEventListener('click', () => {
    tapCount += 1;
    const cntEl = orb.querySelector('#tap-cnt');
    if (cntEl) cntEl.textContent = String(tapCount);

    playAngryTapSound(theme);
    if (navigator.vibrate) navigator.vibrate(35);
    triggerTapBounce(orb);

    const ring = document.createElement('div');
    ring.className = 'ripple-ring';
    stage.appendChild(ring);
    setTimeout(() => ring.remove(), 1350);
  });

  stage.appendChild(orb);
  tapPane.append(stage);

  // Stage 2: Unobstructed real background gazing (불멍 / 촛불멍 / 산사멍) -> '마음 비우기'
  const gazePane = document.createElement('div');
  gazePane.className = 'angry-phase-pane hidden';

  const spacer = document.createElement('div');
  spacer.className = 'scenic-spacer';
  spacer.setAttribute('aria-hidden', 'true');
  gazePane.append(spacer);

  // Stage 3: Write & release card (마음 소각장) -> single primary burn button -> Step 2
  const writePane = document.createElement('div');
  writePane.className = 'angry-phase-pane hidden';

  const textarea = document.createElement('textarea');
  textarea.className = 'burn-textarea';
  textarea.placeholder = dict.burnPlaceholder;

  const status = document.createElement('p');
  status.className = 'burn-status';

  const burnBtn = document.createElement('button');
  burnBtn.type = 'button';
  burnBtn.className = 'primary-btn';
  burnBtn.style.display = 'inline-flex';
  burnBtn.style.alignItems = 'center';
  burnBtn.style.justifyContent = 'center';
  burnBtn.style.gap = '8px';
  burnBtn.innerHTML = `${renderIcon('flame', 18)}<span>${theme.angryBtn}</span>`;

  const backToGazeBtn = document.createElement('button');
  backToGazeBtn.type = 'button';
  backToGazeBtn.className = 'link-btn angry-switch-btn';
  backToGazeBtn.textContent = dict.angryBackToGaze;

  const step2BtnLabel = isTempleStyle
    ? dict.angryNextToWrite || '마음 소각장'
    : theme.angryTitle || dict.angryNextToWrite || '마음 소각장';

  const setTopTitleAction = (enabled) => {
    if (enabled) {
      els.actionTitle.textContent = `${step2BtnLabel} →`;
      els.actionTitle.classList.add('is-clickable-pill');
      els.actionTitle.setAttribute('role', 'button');
      els.actionTitle.setAttribute('tabindex', '0');
      els.actionTitle.onclick = () => openStage3Write();
      els.actionTitle.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openStage3Write();
        }
      };
    } else {
      els.actionTitle.textContent = theme.angryTitle;
      els.actionTitle.classList.remove('is-clickable-pill');
      els.actionTitle.removeAttribute('role');
      els.actionTitle.removeAttribute('tabindex');
      els.actionTitle.onclick = null;
      els.actionTitle.onkeydown = null;
    }
  };

  const openStage1Tap = () => {
    tapPane.classList.remove('hidden');
    gazePane.classList.add('hidden');
    writePane.classList.add('hidden');
    document.body.classList.remove('scenic-fullview');
    if (actionCard) actionCard.classList.add('is-scenic-mode');
    setTopTitleAction(false);
    els.actionGuide.textContent = dict.angryStep1Guide || '';
    els.completeActionBtn.textContent = dict.angryStep1Next || '마음 비우기';
    els.completeActionBtn.classList.remove('hidden');
    state.onActionPrimary = openStage2Gaze;
  };

  const openStage2Gaze = () => {
    tapPane.classList.add('hidden');
    gazePane.classList.remove('hidden');
    writePane.classList.add('hidden');
    document.body.classList.add('scenic-fullview');
    if (actionCard) actionCard.classList.add('is-scenic-mode');
    // Hide bottom bar so the entire campfire/candlelight/temple vista shines; use top-right pill button
    els.actionGuide.textContent = step2Guide || '';
    els.completeActionBtn.classList.add('hidden');
    state.onActionPrimary = null;
    setTopTitleAction(true);
  };

  const openStage3Write = () => {
    tapPane.classList.add('hidden');
    gazePane.classList.add('hidden');
    writePane.classList.remove('hidden');
    document.body.classList.remove('scenic-fullview');
    if (actionCard) actionCard.classList.remove('is-scenic-mode');
    setTopTitleAction(false);
    els.actionGuide.textContent = theme.angryGuide;
    els.completeActionBtn.classList.add('hidden');
    state.onActionPrimary = null;
  };

  backToGazeBtn.addEventListener('click', () => openStage2Gaze());

  burnBtn.addEventListener('click', () => {
    const val = textarea.value.trim();
    if (val && hasCrisisKeyword(val)) {
      showCrisisModal();
      return;
    }
    soundEngine.playFireRelease(state.lang);
    if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
    ambientCanvas.triggerBurnBurst(
      state.themeId === 'nature' || state.themeId === 'stoic' ? '#fb923c' : '#fde68a'
    );
    textarea.classList.add('dissolving');
    burnBtn.disabled = true;

    const t1 = setTimeout(() => {
      textarea.value = '';
      status.textContent = theme.angryDoneMsg;
    }, 850);
    const t2 = setTimeout(() => {
      openStep2Choice();
    }, 1650);
    state.activeTimers.push(t1, t2);
  });

  writePane.append(textarea, burnBtn, status, backToGazeBtn);
  els.actionBody.append(tapPane, gazePane, writePane);

  // Start at Stage 1 (Tap) -> Stage 2 (Background only) -> Stage 3 (Write & Burn)
  openStage1Tap();
}

function renderWarmAction(theme) {
  const box = document.createElement('div');
  box.className = 'warm-visual-box';
  if (theme.heavyVisual === 'tea') {
    box.innerHTML = `
      <div class="tea-cup">
        <span class="steam-line"></span>
        <span class="steam-line"></span>
        <span class="steam-line"></span>
      </div>
    `;
  } else {
    box.innerHTML = `<div class="flame-core"></div>`;
  }
  els.actionBody.appendChild(box);
}

function renderBreathAction(dict) {
  const stage = document.createElement('div');
  stage.className = 'breath-stage';
  const circle = document.createElement('div');
  circle.className = 'breath-circle';
  stage.appendChild(circle);

  const label = document.createElement('p');
  label.className = 'breath-label';

  els.actionBody.append(stage, label);

  const runCycle = () => {
    circle.classList.remove('exhale');
    circle.classList.add('inhale');
    label.textContent = dict.breathIn;

    const t1 = setTimeout(() => {
      circle.classList.remove('inhale');
      circle.classList.add('exhale');
      label.textContent = dict.breathOut;
    }, 4000);
    state.activeTimers.push(t1);
  };

  // Start immediately on next frame so CSS transition animates smoothly
  const t0 = setTimeout(runCycle, 60);
  const iv = setInterval(runCycle, 10000);
  state.activeTimers.push(t0, iv);
}

function renderBeadsAction(theme) {
  let count = 0;
  const target = theme.beadTarget || 108;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'bead-orb';
  btn.innerHTML = `
    <span class="bead-count" id="bead-num">0</span>
    <span style="font-size:0.78rem;color:var(--text-muted);">/ ${target} ${theme.beadUnit || ''}</span>
  `;

  btn.addEventListener('click', () => {
    count += 1;
    soundEngine.playBeadClick(state.lang);
    if (navigator.vibrate) navigator.vibrate(25);
    triggerTapBounce(btn);
    const numEl = btn.querySelector('#bead-num');
    if (numEl) numEl.textContent = String(count);
    if (count >= target) {
      openStep2Choice();
    }
  });

  els.actionBody.appendChild(btn);
}

function renderTimerAction(dict) {
  const totalSec = 180;
  let remaining = totalSec;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;

  const wrap = document.createElement('div');
  wrap.className = 'timer-wrap';
  wrap.innerHTML = `
    <svg class="timer-svg" width="196" height="196">
      <circle class="timer-bg" cx="98" cy="98" r="${radius}"></circle>
      <circle id="timer-ring" class="timer-fg" cx="98" cy="98" r="${radius}"
        stroke-dasharray="${circumference}" stroke-dashoffset="0"></circle>
    </svg>
    <div id="timer-display" class="timer-text">03:00</div>
  `;

  const note = document.createElement('p');
  note.className = 'sub-caption';
  note.style.marginBottom = '0';
  note.textContent = dict.timerReady;

  els.actionBody.append(wrap, note);

  const ringEl = wrap.querySelector('#timer-ring');
  const dispEl = wrap.querySelector('#timer-display');

  const iv = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(iv);
      if (dispEl) dispEl.textContent = '00:00';
      if (ringEl) ringEl.setAttribute('stroke-dashoffset', String(circumference));
      note.textContent = dict.timerDone;
      soundEngine.playChime(state.lang);
      const t = setTimeout(() => openStep2Choice(), 900);
      state.activeTimers.push(t);
      return;
    }
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    if (dispEl) dispEl.textContent = `${mm}:${ss}`;
    const progress = (totalSec - remaining) / totalSec;
    if (ringEl) ringEl.setAttribute('stroke-dashoffset', String(circumference * progress));
  }, 1000);
  state.activeTimers.push(iv);
}

function openStep2Choice() {
  const dict = getDict();
  showView(els.viewChoice);
  els.step2Tag.textContent = dict.step2Tag;
  els.step2Title.textContent = dict.step2Title;
  els.step2Sub.textContent = dict.step2Sub;

  const shuffled = [...dict.microActions].sort(() => Math.random() - 0.5).slice(0, 3);
  els.choiceList.innerHTML = '';
  shuffled.forEach((actionText) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-card';
    btn.innerHTML = `<span>${actionText}</span><span style="color:var(--accent);">→</span>`;
    btn.addEventListener('click', () => openStep3Complete(actionText));
    els.choiceList.appendChild(btn);
  });
}

function openStep3Complete(chosenAction) {
  const dict = getDict();
  const theme = getTheme();
  saveStones(state.stones + 1);
  soundEngine.playChime(state.lang);

  showView(els.viewComplete);
  els.step3Badge.textContent = dict.step3Badge;
  els.step3Headline.textContent = dict.step3Headline;
  els.step3Chosen.textContent = `${dict.step3ChosenLabel}: “${chosenAction}”`;

  const quote = theme.quotes[Math.floor(Math.random() * theme.quotes.length)];
  state.lastChoice = chosenAction;
  state.lastQuote = quote;
  els.quoteText.textContent = `“${quote.text}”`;
  els.quoteSource.textContent = `— ${quote.source}`;
  els.saveCardBtn.innerHTML = `${renderIcon('download', 17)}<span>${dict.saveChoiceCard}</span>`;
  els.returnHomeBtn.textContent = dict.step3Return;
  if (els.exploreSpaceBtn) {
    els.exploreSpaceBtn.textContent = dict.exploreOtherSpace;
  }
  if (els.supportLink) {
    if (dict.supportUrl) {
      els.supportLink.textContent = dict.supportText;
      els.supportLink.href = dict.supportUrl;
      els.supportLink.classList.remove('hidden');
    } else {
      els.supportLink.classList.add('hidden');
    }
  }
}

function wrapCanvasText(ctx, text, maxWidth, byWord = false) {
  const lines = [];
  if (byWord) {
    const words = text.split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  let line = '';
  for (const ch of text) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line.trim());
      line = ch;
    } else {
      line = test;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function downloadChoiceCardPng() {
  const dict = getDict();
  const theme = getTheme();
  const cs = getComputedStyle(document.body);
  const bg1 = cs.getPropertyValue('--bg-1').trim() || '#091410';
  const bg2 = cs.getPropertyValue('--bg-2').trim() || '#13281e';
  const accent = cs.getPropertyValue('--accent').trim() || '#86efac';
  const textCol = cs.getPropertyValue('--text').trim() || '#eef5f0';
  const mutedCol = cs.getPropertyValue('--text-muted').trim() || 'rgba(238,245,240,0.68)';

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');

  // Background gradient
  const grad = ctx.createRadialGradient(540, 260, 40, 540, 540, 820);
  grad.addColorStop(0, bg2);
  grad.addColorStop(1, bg1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1080);

  // Subtle decorative breath circles
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(540, 540, 440, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(540, 540, 380, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner card border
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 72, 936, 936);
  ctx.restore();

  // Space & date header
  const today = new Date();
  const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '600 28px "Noto Sans KR", sans-serif';
  ctx.fillText(`${theme.name}  ·  ${dateStr}`, 540, 168);

  // Label
  ctx.fillStyle = mutedCol;
  ctx.font = '600 26px "Noto Sans KR", sans-serif';
  ctx.fillText(dict.step3ChosenLabel, 540, 310);

  // Chosen micro action (large serif)
  const isEn = state.lang === 'en';
  ctx.fillStyle = textCol;
  ctx.font = '700 48px "Noto Serif KR", Georgia, serif';
  const choiceLines = wrapCanvasText(ctx, `“${state.lastChoice}”`, 780, isEn);
  let y = 395;
  for (const l of choiceLines) {
    ctx.fillText(l, 540, y);
    y += 72;
  }

  // Divider
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(460, y + 32);
  ctx.lineTo(620, y + 32);
  ctx.stroke();
  ctx.restore();

  // Quote
  if (state.lastQuote) {
    ctx.fillStyle = textCol;
    ctx.globalAlpha = 0.9;
    ctx.font = '600 30px "Noto Serif KR", Georgia, serif';
    const qLines = wrapCanvasText(ctx, `“${state.lastQuote.text}”`, 760, isEn);
    let qy = y + 108;
    for (const ql of qLines) {
      ctx.fillText(ql, 540, qy);
      qy += 48;
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = mutedCol;
    ctx.font = '500 24px "Noto Sans KR", sans-serif';
    ctx.fillText(`— ${state.lastQuote.source}`, 540, qy + 20);
  }

  // Footer brand mark
  ctx.fillStyle = accent;
  ctx.font = '700 28px "Noto Serif KR", Georgia, serif';
  ctx.fillText('마음쉼표 · MindPause', 540, 940);

  const link = document.createElement('a');
  link.download = `mindpause-choice-${dateStr.replace(/\./g, '')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();

  els.saveCardBtn.innerHTML = `${renderIcon('download', 17)}<span>${dict.saveChoiceDone}</span>`;
}

// Event Bindings
els.langToggle.addEventListener('click', () => {
  finishEntryTransition(true);
  soundEngine.stopAmbient();
  state.lang = state.lang === 'ko' ? 'en' : 'ko';
  try {
    localStorage.setItem(STORAGE.lang, state.lang);
  } catch {}
  state.themeId = getSavedThemeForLang(state.lang);
  applyChameleonTheme();
  showView(els.viewHome);
  if (!state.themeId) {
    openSpaceModal(true);
  }
});

els.soundToggle.addEventListener('click', () => {
  soundEngine.init();
  const muted = soundEngine.toggleMute();
  els.soundToggle.innerHTML = renderIcon(muted ? 'soundOff' : 'soundOn', 16);
});

els.settingsBtn.addEventListener('click', () => openSpaceModal(false));

els.brandTitle.addEventListener('click', () => {
  finishEntryTransition(true);
  soundEngine.stopAmbient();
  showView(els.viewHome);
  renderStoneStack();
});

els.spaceBadge.addEventListener('click', () => openSpaceModal(false));

els.fastTrackBtn.addEventListener('click', () => startEmotionAction('rest'));

els.actionBackBtn.addEventListener('click', () => {
  soundEngine.stopAmbient();
  showView(els.viewHome);
  renderStoneStack();
});

els.completeActionBtn.addEventListener('click', () => {
  if (typeof state.onActionPrimary === 'function') {
    state.onActionPrimary();
    return;
  }
  openStep2Choice();
});

els.saveCardBtn.addEventListener('click', () => downloadChoiceCardPng());

els.returnHomeBtn.addEventListener('click', () => {
  finishEntryTransition(true);
  soundEngine.stopAmbient();
  showView(els.viewHome);
  renderStoneStack();
});

if (els.exploreSpaceBtn) {
  els.exploreSpaceBtn.addEventListener('click', () => {
    openSpaceModal(false, { fromComplete: true });
  });
}

if (els.entryTransition) {
  els.entryTransition.addEventListener('click', () => {
    if (state.isEntering) finishEntryTransition(false);
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.isEntering) {
    finishEntryTransition(false);
  }
});

els.crisisBackBtn.addEventListener('click', () => {
  els.crisisModal.classList.add('hidden');
});

// Close modal on backdrop click (only when theme is already chosen)
els.spaceModal.addEventListener('click', (e) => {
  if (e.target === els.spaceModal && state.themeId) {
    els.spaceModal.classList.add('hidden');
  }
});

// Re-acquire screen Wake Lock when returning to an active healing session
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !els.viewAction.classList.contains('hidden')) {
    requestWakeLock();
  }
});

// Bootstrap
state.themeId = getSavedThemeForLang(state.lang);
applyChameleonTheme();
showView(els.viewHome);
if (!state.themeId) {
  openSpaceModal(true);
}
