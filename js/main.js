import { LineCanvas, drawStrokeOnCanvas } from "./canvas.js";
import { DIFFICULTY_META, createWordDeck, normalizeGuess } from "./words.js";

const STORAGE_KEY = "draw-with-one-line:scoreboard:v1";
const GALLERY_KEY = "draw-with-one-line:gallery:v1";
const MAX_GALLERY_ITEMS = 50;
const DRAW_TIME_SECONDS = 60;
const MAX_GUESSES = 3;
const MAX_REDRAWS = 2;
const MAX_WORD_CHANGES = 2;
const MAX_DRAWER_REDRAWS = 2;
const REDRAW_PENALTY_STEP = 0.25;
const DRAWER_PENALTY_STEP = 0.25;

const ACTIVE_GAME_SCREENS = new Set([
  "passDraw",
  "word",
  "draw",
  "passGuess",
  "guess",
  "result",
]);

const screens = {
  home: document.getElementById("screen-home"),
  passDraw: document.getElementById("screen-pass-draw"),
  word: document.getElementById("screen-word"),
  draw: document.getElementById("screen-draw"),
  passGuess: document.getElementById("screen-pass-guess"),
  guess: document.getElementById("screen-guess"),
  result: document.getElementById("screen-result"),
  pause: document.getElementById("screen-pause"),
  summary: document.getElementById("screen-summary"),
};

const els = {
  roundMeta: document.getElementById("round-meta"),
  headerControls: document.getElementById("header-controls"),
  btnPause: document.getElementById("btn-pause"),
  btnFinishHeader: document.getElementById("btn-finish-header"),
  startForm: document.getElementById("start-form"),
  playerAInput: document.getElementById("player-a-input"),
  playerBInput: document.getElementById("player-b-input"),
  startError: document.getElementById("start-error"),
  homeScoreSection: document.getElementById("home-scoreboard-section"),
  homeScoreboard: document.getElementById("home-scoreboard"),
  gallerySection: document.getElementById("gallery-section"),
  galleryEmpty: document.getElementById("gallery-empty"),
  galleryGrid: document.getElementById("gallery-grid"),
  btnClearGallery: document.getElementById("btn-clear-gallery"),
  galleryClearConfirm: document.getElementById("gallery-clear-confirm"),
  btnClearGalleryYes: document.getElementById("btn-clear-gallery-yes"),
  btnClearGalleryNo: document.getElementById("btn-clear-gallery-no"),
  passDrawHeading: document.getElementById("pass-draw-heading"),
  passDrawNote: document.getElementById("pass-draw-note"),
  btnReadyDraw: document.getElementById("btn-ready-draw"),
  wordHeading: document.getElementById("word-heading"),
  wordDifficulty: document.getElementById("word-difficulty"),
  wordRevealBox: document.getElementById("word-reveal-box"),
  secretWordText: document.getElementById("secret-word-text"),
  btnHoldWord: document.getElementById("btn-hold-word"),
  btnGoDraw: document.getElementById("btn-go-draw"),
  btnChangeWordFromWord: document.getElementById("btn-change-word-word"),
  drawHeading: document.getElementById("draw-heading"),
  drawTimer: document.getElementById("draw-timer"),
  drawCanvas: document.getElementById("draw-canvas"),
  drawStatus: document.getElementById("draw-status"),
  btnFinishDraw: document.getElementById("btn-finish-draw"),
  btnDrawerRedraw: document.getElementById("btn-drawer-redraw"),
  btnChangeWordFromDraw: document.getElementById("btn-change-word-draw"),
  passGuessHeading: document.getElementById("pass-guess-heading"),
  btnReadyGuess: document.getElementById("btn-ready-guess"),
  guessHeading: document.getElementById("guess-heading"),
  guessDifficulty: document.getElementById("guess-difficulty"),
  guessCanvas: document.getElementById("guess-canvas"),
  guessesLeft: document.getElementById("guesses-left"),
  btnReplay: document.getElementById("btn-replay"),
  guessForm: document.getElementById("guess-form"),
  guessInput: document.getElementById("guess-input"),
  btnSubmitGuess: document.getElementById("btn-submit-guess"),
  guessFeedback: document.getElementById("guess-feedback"),
  wrongGuesses: document.getElementById("wrong-guesses"),
  btnRedraw: document.getElementById("btn-redraw"),
  resultOutcome: document.getElementById("result-outcome"),
  resultHeading: document.getElementById("result-heading"),
  resultPoints: document.getElementById("result-points"),
  resultRedrawNote: document.getElementById("result-redraw-note"),
  resultDrawerPenalty: document.getElementById("result-drawer-penalty"),
  resultCanvas: document.getElementById("result-canvas"),
  resultScoreboard: document.getElementById("result-scoreboard"),
  btnNextRound: document.getElementById("btn-next-round"),
  btnFinishResult: document.getElementById("btn-finish-result"),
  pauseHeading: document.getElementById("pause-heading"),
  pauseNote: document.getElementById("pause-note"),
  btnResume: document.getElementById("btn-resume"),
  btnFinishPause: document.getElementById("btn-finish-pause"),
  finishConfirm: document.getElementById("finish-confirm"),
  btnFinishConfirmYes: document.getElementById("btn-finish-confirm-yes"),
  btnFinishConfirmNo: document.getElementById("btn-finish-confirm-no"),
  summaryHeading: document.getElementById("summary-heading"),
  summaryRounds: document.getElementById("summary-rounds"),
  summaryScoreboard: document.getElementById("summary-scoreboard"),
  btnSummaryHome: document.getElementById("btn-summary-home"),
  galleryModal: document.getElementById("gallery-modal"),
  modalWord: document.getElementById("modal-word"),
  modalCounter: document.getElementById("modal-counter"),
  modalCanvas: document.getElementById("modal-canvas"),
  modalEmptyNote: document.getElementById("modal-empty-note"),
  modalMeta: document.getElementById("modal-meta"),
  btnModalClose: document.getElementById("btn-modal-close"),
  btnModalPrev: document.getElementById("btn-modal-prev"),
  btnModalReplay: document.getElementById("btn-modal-replay"),
  btnModalNext: document.getElementById("btn-modal-next"),
  drawerNameEls: document.querySelectorAll("[data-drawer-name]"),
  guesserNameEls: document.querySelectorAll("[data-guesser-name]"),
  resetButtons: document.querySelectorAll("[data-reset-scores]"),
  resetConfirms: document.querySelectorAll("[data-reset-confirm]"),
  resetConfirmYes: document.querySelectorAll("[data-reset-confirm-yes]"),
  resetConfirmNo: document.querySelectorAll("[data-reset-confirm-no]"),
};

const deck = createWordDeck();

const state = {
  players: ["", ""],
  drawerIndex: 0,
  round: 0,
  completedRounds: 0,
  difficulty: "all",
  currentWord: "",
  currentDifficulty: "easy",
  strokePoints: [],
  strokeLocked: false,
  wrongGuesses: [],
  redrawsUsed: 0,
  wordChangesUsed: 0,
  drawerRedrawsUsed: 0,
  guesserHasSeenDrawing: false,
  isRedraw: false,
  wordRevealed: false,
  activeScreen: "home",
  pausedFromScreen: null,
  finishOpenedFromPause: false,
  discardedOnPause: false,
  timerId: null,
  timerDeadline: 0,
  timerRemainingMs: DRAW_TIME_SECONDS * 1000,
  scoreboard: loadScoreboard(),
  gallery: loadGallery(),
  modalIndex: -1,
  modalOpenerEl: null,
};

const drawCanvas = new LineCanvas(els.drawCanvas, {
  interactive: true,
  onStrokeStart: () => {
    setDrawStatus("Keep going. Lift when finished.", false);
  },
  onStrokeTooShort: () => {
    setDrawStatus("Stroke too short. Try again.", true);
  },
  onStrokeCancel: () => {
    setDrawStatus("Drawing interrupted. Try again.", true);
  },
  onStrokeComplete: (points) => {
    finishStroke(points, "Line locked.");
  },
});

const guessCanvas = new LineCanvas(els.guessCanvas, { interactive: false });
const resultCanvas = new LineCanvas(els.resultCanvas, { interactive: false });
const modalCanvas = new LineCanvas(els.modalCanvas, { interactive: false });

function loadScoreboard() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        continue;
      }
      if (entry && typeof entry.name === "string" && Number.isFinite(entry.score)) {
        clean[key] = { name: entry.name, score: entry.score };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveScoreboard() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.scoreboard));
  } catch {
    // Ignore storage quota or privacy-mode errors so play continues.
  }
}

function sanitizePoints(points) {
  if (!Array.isArray(points)) {
    return [];
  }
  const clean = [];
  for (const point of points) {
    if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) {
      clean.push({
        x: Math.round(Math.max(0, Math.min(1, point.x)) * 10000) / 10000,
        y: Math.round(Math.max(0, Math.min(1, point.y)) * 10000) / 10000,
      });
    }
  }
  return clean;
}

function loadGallery() {
  try {
    const raw = localStorage.getItem(GALLERY_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const clean = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item.word === "string" &&
        typeof item.drawer === "string" &&
        typeof item.guesser === "string" &&
        Number.isFinite(item.round) &&
        typeof item.guessed === "boolean"
      ) {
        clean.push({
          word: item.word,
          drawer: item.drawer,
          guesser: item.guesser,
          round: item.round,
          guessed: item.guessed,
          strokePoints: sanitizePoints(item.strokePoints),
        });
      }
    }
    return clean.slice(0, MAX_GALLERY_ITEMS);
  } catch {
    return [];
  }
}

function saveGallery() {
  // If localStorage fills up, trim oldest drawings until it fits or give up safely.
  let items = state.gallery.slice(0, MAX_GALLERY_ITEMS);
  while (items.length >= 0) {
    try {
      localStorage.setItem(GALLERY_KEY, JSON.stringify(items));
      return;
    } catch (error) {
      const isQuotaError =
        error?.name === "QuotaExceededError" ||
        error?.name === "NS_ERROR_DOM_QUOTA_REACHED";
      if (!isQuotaError || items.length === 0) {
        return;
      }
      items = items.slice(0, items.length - 1);
    }
  }
}

function addGalleryEntry(entry) {
  const cleanEntry = {
    word: entry.word,
    drawer: entry.drawer,
    guesser: entry.guesser,
    round: entry.round,
    guessed: Boolean(entry.guessed),
    strokePoints: sanitizePoints(entry.strokePoints),
  };
  state.gallery = [cleanEntry, ...state.gallery].slice(0, MAX_GALLERY_ITEMS);
  saveGallery();
  renderGallery();
}

function redrawGalleryThumbnails() {
  const canvases = els.galleryGrid.querySelectorAll("canvas[data-gallery-index]");
  for (const canvas of canvases) {
    const index = Number(canvas.dataset.galleryIndex);
    const entry = state.gallery[index];
    if (entry) {
      drawStrokeOnCanvas(canvas, entry.strokePoints, 2.25);
    }
  }
}

function renderGallery() {
  const hasItems = state.gallery.length > 0;
  els.galleryEmpty.hidden = hasItems;
  els.galleryGrid.hidden = !hasItems;
  els.btnClearGallery.hidden = !hasItems;
  if (!hasItems) {
    els.galleryClearConfirm.hidden = true;
    els.galleryGrid.innerHTML = "";
    return;
  }

  els.galleryGrid.innerHTML = "";
  state.gallery.forEach((entry, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "gallery-card";
    card.dataset.galleryIndex = String(index);
    card.addEventListener("click", () => openGalleryModal(index, card));

    const thumbWrap = document.createElement("div");
    thumbWrap.className = "gallery-thumb-wrap";

    const canvas = document.createElement("canvas");
    canvas.className = "gallery-thumb";
    canvas.dataset.galleryIndex = String(index);
    canvas.setAttribute("aria-hidden", "true");
    thumbWrap.appendChild(canvas);

    if (entry.strokePoints.length < 2) {
      const note = document.createElement("p");
      note.className = "empty-canvas-note";
      note.textContent = "No line";
      thumbWrap.appendChild(note);
    }

    const wordEl = document.createElement("span");
    wordEl.className = "gallery-word";
    wordEl.textContent = entry.word;

    const peopleEl = document.createElement("span");
    peopleEl.className = "gallery-detail";
    peopleEl.textContent = `${entry.drawer} to ${entry.guesser}`;

    const roundEl = document.createElement("span");
    roundEl.className = "gallery-detail";
    roundEl.textContent = `Round ${entry.round}`;

    const statusEl = document.createElement("span");
    statusEl.className = entry.guessed ? "gallery-status guessed" : "gallery-status";
    statusEl.textContent = entry.guessed ? "Guessed" : "Missed";

    card.append(thumbWrap, wordEl, peopleEl, roundEl, statusEl);
    els.galleryGrid.appendChild(card);
  });

  if (!screens.home.hidden) {
    requestAnimationFrame(redrawGalleryThumbnails);
  }
}

function showModalEntry(index, shouldReplay = true) {
  const entry = state.gallery[index];
  if (!entry) {
    return;
  }
  state.modalIndex = index;
  els.modalWord.textContent = entry.word;
  els.modalCounter.textContent = `${index + 1} of ${state.gallery.length}`;
  const status = entry.guessed ? "Guessed" : "Missed";
  els.modalMeta.textContent = `Round ${entry.round} · ${entry.drawer} to ${entry.guesser} · ${status}`;
  els.btnModalPrev.disabled = index <= 0;
  els.btnModalNext.disabled = index >= state.gallery.length - 1;

  const hasStroke = entry.strokePoints.length >= 2;
  els.modalEmptyNote.hidden = hasStroke;
  els.btnModalReplay.disabled = !hasStroke;

  if (!hasStroke) {
    modalCanvas.clear();
  } else if (shouldReplay) {
    modalCanvas.replay(entry.strokePoints);
  } else {
    modalCanvas.renderStatic(entry.strokePoints);
  }
}

function openGalleryModal(index, openerEl = null) {
  if (index < 0 || index >= state.gallery.length) {
    return;
  }
  state.modalOpenerEl = openerEl;
  els.galleryModal.hidden = false;
  showModalEntry(index, true);
  els.modalWord.focus();
}

function closeGalleryModal() {
  if (els.galleryModal.hidden) {
    return;
  }
  modalCanvas.stopReplay();
  els.galleryModal.hidden = true;
  state.modalIndex = -1;
  if (state.modalOpenerEl && state.modalOpenerEl.isConnected) {
    state.modalOpenerEl.focus();
  }
  state.modalOpenerEl = null;
}

function getPlayerKey(name) {
  return normalizeGuess(name);
}

function ensurePlayerScore(name) {
  const key = getPlayerKey(name);
  if (!state.scoreboard[key]) {
    state.scoreboard[key] = { name, score: 0 };
  } else {
    state.scoreboard[key].name = name;
  }
  return state.scoreboard[key];
}

function addPoints(name, amount) {
  const entry = ensurePlayerScore(name);
  entry.score += amount;
}

function getSortedScores() {
  return Object.values(state.scoreboard).sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.name.localeCompare(b.name);
  });
}

function renderScoreboard(listEl) {
  const entries = getSortedScores();
  listEl.innerHTML = "";

  if (entries.length === 0) {
    const item = document.createElement("li");
    item.textContent = "No scores yet.";
    listEl.appendChild(item);
    return;
  }

  for (const entry of entries) {
    const item = document.createElement("li");
    const nameEl = document.createElement("span");
    nameEl.className = "score-name";
    nameEl.textContent = entry.name;

    const scoreEl = document.createElement("span");
    scoreEl.className = "score-value";
    scoreEl.textContent = `${entry.score} pts`;

    item.append(nameEl, scoreEl);
    listEl.appendChild(item);
  }
}

function updateScoreboards() {
  const hasScores = Object.keys(state.scoreboard).length > 0;
  els.homeScoreSection.hidden = !hasScores;
  renderScoreboard(els.homeScoreboard);
  renderScoreboard(els.resultScoreboard);
  renderScoreboard(els.summaryScoreboard);
}

function hideResetConfirms() {
  for (const el of els.resetConfirms) {
    el.hidden = true;
  }
  els.galleryClearConfirm.hidden = true;
}

function getDrawerName() {
  return state.players[state.drawerIndex];
}

function getGuesserName() {
  return state.players[1 - state.drawerIndex];
}

function updateRoleLabels() {
  const drawer = getDrawerName();
  const guesser = getGuesserName();
  for (const el of els.drawerNameEls) {
    el.textContent = drawer;
  }
  for (const el of els.guesserNameEls) {
    el.textContent = guesser;
  }
}

function showScreen(name, focusTarget = null) {
  hideResetConfirms();
  hideWord();
  if (name !== "draw") {
    stopTimer();
  }
  if (name !== "guess") {
    guessCanvas.stopReplay();
  }
  if (name !== "home") {
    closeGalleryModal();
  }

  state.activeScreen = name;
  for (const [key, section] of Object.entries(screens)) {
    section.hidden = key !== name;
  }

  const isGameScreen = ACTIVE_GAME_SCREENS.has(name);
  els.headerControls.hidden = !isGameScreen;
  els.roundMeta.hidden = !isGameScreen && name !== "pause";
  if (!els.roundMeta.hidden && state.round > 0) {
    els.roundMeta.textContent = `Round ${state.round}`;
  }

  if (name === "home") {
    requestAnimationFrame(redrawGalleryThumbnails);
  }

  if (focusTarget) {
    focusTarget.focus();
  }
}

function setDrawStatus(text, isError) {
  els.drawStatus.textContent = text;
  els.drawStatus.classList.toggle("error", Boolean(isError));
}

function revealWord() {
  if (state.wordRevealed || state.activeScreen !== "word") {
    return;
  }
  state.wordRevealed = true;
  els.secretWordText.textContent = state.currentWord;
  els.wordRevealBox.classList.add("revealed");
  els.btnHoldWord.textContent = "Release to hide";
}

function hideWord() {
  state.wordRevealed = false;
  els.secretWordText.textContent = "Hidden";
  els.wordRevealBox.classList.remove("revealed");
  els.btnHoldWord.textContent = "Hold to reveal word";
}

function stopTimer() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function updateTimerDisplay(secondsLeft) {
  els.drawTimer.textContent = String(secondsLeft);
  const timerBox = els.drawTimer.closest(".timer");
  if (timerBox) {
    timerBox.classList.toggle("urgent", secondsLeft <= 10);
  }
}

function handleTimeUp() {
  stopTimer();
  state.timerRemainingMs = 0;
  updateTimerDisplay(0);
  const points = drawCanvas.lock();
  if (drawCanvas.hasValidStroke()) {
    finishStroke(points, "Time is up. Line locked.");
  } else {
    drawCanvas.clear();
    drawCanvas.lock();
    drawCanvas.setEnabled(false);
    state.strokePoints = [];
    state.strokeLocked = true;
    els.btnFinishDraw.disabled = false;
    updateDrawerActionButtons();
    setDrawStatus("Time is up. No line was drawn.", true);
  }
}

function startTimer(durationMs = DRAW_TIME_SECONDS * 1000) {
  stopTimer();
  state.timerRemainingMs = Math.max(0, durationMs);
  state.timerDeadline = Date.now() + state.timerRemainingMs;
  updateTimerDisplay(Math.ceil(state.timerRemainingMs / 1000));

  if (state.timerRemainingMs <= 0) {
    handleTimeUp();
    return;
  }

  state.timerId = setInterval(() => {
    const remainingMs = state.timerDeadline - Date.now();
    state.timerRemainingMs = Math.max(0, remainingMs);
    const secondsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
    updateTimerDisplay(secondsLeft);

    if (remainingMs <= 0) {
      handleTimeUp();
    }
  }, 150);
}

function finishStroke(points, message) {
  stopTimer();
  state.strokePoints = points;
  state.strokeLocked = true;
  drawCanvas.setEnabled(false);
  els.btnFinishDraw.disabled = false;
  updateDrawerActionButtons();
  setDrawStatus(message, false);
}

function pauseGame({ showFinishConfirm = false, openedFromPause = false } = {}) {
  if (state.activeScreen === "pause") {
    if (showFinishConfirm) {
      els.finishConfirm.hidden = false;
      els.btnFinishConfirmNo.focus();
    }
    return;
  }
  if (!ACTIVE_GAME_SCREENS.has(state.activeScreen)) {
    return;
  }

  const fromScreen = state.activeScreen;
  state.pausedFromScreen = fromScreen;
  state.finishOpenedFromPause = openedFromPause;
  state.discardedOnPause = false;

  if (fromScreen === "draw") {
    if (!state.strokeLocked && state.timerId !== null) {
      state.timerRemainingMs = Math.max(0, state.timerDeadline - Date.now());
    }
    stopTimer();
    if (drawCanvas.isDrawing()) {
      state.discardedOnPause = drawCanvas.discardActiveStroke();
    }
  }

  els.finishConfirm.hidden = !showFinishConfirm;
  els.pauseNote.textContent = state.discardedOnPause
    ? "The current stroke was cleared. Resume to draw again."
    : "The word and canvas are hidden.";

  showScreen("pause", showFinishConfirm ? els.btnFinishConfirmNo : els.btnResume);
}

function resumeGame() {
  const targetScreen = state.pausedFromScreen;
  if (!targetScreen) {
    showScreen("home", els.playerAInput);
    return;
  }

  const discarded = state.discardedOnPause;
  state.pausedFromScreen = null;
  state.finishOpenedFromPause = false;
  state.discardedOnPause = false;
  els.finishConfirm.hidden = true;

  showScreen(targetScreen);

  if (targetScreen === "draw") {
    drawCanvas.resize();
    if (state.strokeLocked) {
      drawCanvas.setEnabled(false);
      els.btnFinishDraw.disabled = false;
      if (state.strokePoints.length >= 2) {
        drawCanvas.renderStatic(state.strokePoints);
      }
    } else {
      drawCanvas.setEnabled(true);
      els.btnFinishDraw.disabled = true;
      if (discarded) {
        setDrawStatus("Stroke cleared while paused. Try again.", true);
      }
      startTimer(state.timerRemainingMs);
    }
    updateDrawerActionButtons();
    els.drawHeading.focus();
  } else if (targetScreen === "guess") {
    if (state.strokePoints.length >= 2) {
      guessCanvas.renderStatic(state.strokePoints);
    } else {
      guessCanvas.clear();
    }
    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
    (isTouchDevice ? els.guessHeading : els.guessInput).focus();
  } else if (targetScreen === "result") {
    if (state.strokePoints.length >= 2) {
      resultCanvas.renderStatic(state.strokePoints);
    } else {
      resultCanvas.clear();
    }
    els.resultHeading.focus();
  } else if (targetScreen === "word") {
    updateDrawerActionButtons();
    els.btnHoldWord.focus();
  } else if (targetScreen === "passDraw") {
    els.passDrawHeading.focus();
  } else if (targetScreen === "passGuess") {
    els.passGuessHeading.focus();
  }
}

function openFinishConfirmFromPause() {
  state.finishOpenedFromPause = true;
  els.finishConfirm.hidden = false;
  els.btnFinishConfirmNo.focus();
}

function finishGame() {
  stopTimer();
  guessCanvas.stopReplay();
  state.pausedFromScreen = null;
  state.finishOpenedFromPause = false;
  state.discardedOnPause = false;
  els.finishConfirm.hidden = true;

  const entries = getSortedScores();
  if (entries.length >= 2 && entries[0].score > entries[1].score) {
    els.summaryHeading.textContent = `${entries[0].name} wins`;
  } else if (entries.length === 1) {
    els.summaryHeading.textContent = `${entries[0].name} wins`;
  } else {
    els.summaryHeading.textContent = "It is a draw";
  }

  const label = state.completedRounds === 1 ? "round" : "rounds";
  els.summaryRounds.textContent = `${state.completedRounds} ${label} completed`;
  updateScoreboards();
  showScreen("summary", els.summaryHeading);
}

function beginRound() {
  state.round += 1;
  state.strokePoints = [];
  state.strokeLocked = false;
  state.discardedOnPause = false;
  state.timerRemainingMs = DRAW_TIME_SECONDS * 1000;
  state.wrongGuesses = [];
  state.redrawsUsed = 0;
  state.wordChangesUsed = 0;
  state.drawerRedrawsUsed = 0;
  state.guesserHasSeenDrawing = false;
  state.isRedraw = false;
  const chosen = deck.nextWord(state.difficulty);
  state.currentWord = chosen.word;
  state.currentDifficulty = chosen.difficulty;

  updateRoleLabels();
  const levelLabel = DIFFICULTY_META[state.currentDifficulty].label;
  els.wordDifficulty.textContent = levelLabel;
  els.guessDifficulty.textContent = levelLabel;
  els.passDrawNote.textContent = "You are drawing this round.";
  updateDrawerActionButtons();
  showScreen("passDraw", els.passDrawHeading);
}

function updateDrawerActionButtons() {
  const changesLeft = Math.max(0, MAX_WORD_CHANGES - state.wordChangesUsed);
  const wordChangeDisabled = changesLeft === 0 || state.guesserHasSeenDrawing;
  let wordChangeLabel = `Change word (${changesLeft} left, -25%)`;
  if (changesLeft > 0 && state.guesserHasSeenDrawing) {
    wordChangeLabel = "Change word (word locked)";
  }
  els.btnChangeWordFromWord.textContent = wordChangeLabel;
  els.btnChangeWordFromWord.disabled = wordChangeDisabled;
  els.btnChangeWordFromDraw.textContent = wordChangeLabel;
  els.btnChangeWordFromDraw.disabled = wordChangeDisabled;

  const redrawsLeft = Math.max(0, MAX_DRAWER_REDRAWS - state.drawerRedrawsUsed);
  els.btnDrawerRedraw.textContent = `Redraw (${redrawsLeft} left, -25%)`;
  els.btnDrawerRedraw.disabled =
    redrawsLeft === 0 || state.activeScreen !== "draw" || !state.strokeLocked;
}

function changeWord() {
  if (
    (state.activeScreen !== "word" && state.activeScreen !== "draw") ||
    state.guesserHasSeenDrawing ||
    state.wordChangesUsed >= MAX_WORD_CHANGES
  ) {
    return;
  }

  state.wordChangesUsed += 1;
  state.strokePoints = [];
  state.strokeLocked = false;
  state.discardedOnPause = false;
  state.timerRemainingMs = DRAW_TIME_SECONDS * 1000;
  stopTimer();
  drawCanvas.discardActiveStroke();
  drawCanvas.clear();
  drawCanvas.setEnabled(false);
  els.btnFinishDraw.disabled = true;
  updateTimerDisplay(DRAW_TIME_SECONDS);

  const chosen = deck.nextWord(state.currentDifficulty);
  state.currentWord = chosen.word;
  state.currentDifficulty = chosen.difficulty;

  const levelLabel = DIFFICULTY_META[state.currentDifficulty].label;
  els.wordDifficulty.textContent = levelLabel;
  els.guessDifficulty.textContent = levelLabel;

  showScreen("word", els.btnHoldWord);
  updateDrawerActionButtons();
}

function drawerRedraw() {
  if (
    state.activeScreen !== "draw" ||
    !state.strokeLocked ||
    state.drawerRedrawsUsed >= MAX_DRAWER_REDRAWS
  ) {
    return;
  }

  state.drawerRedrawsUsed += 1;
  state.strokePoints = [];
  state.strokeLocked = false;
  state.discardedOnPause = false;
  state.timerRemainingMs = DRAW_TIME_SECONDS * 1000;

  drawCanvas.resize();
  drawCanvas.clear();
  drawCanvas.setEnabled(true);
  els.btnFinishDraw.disabled = true;
  setDrawStatus("Redraw: press and drag to draw. Lift to lock.", false);
  startTimer(DRAW_TIME_SECONDS * 1000);
  updateDrawerActionButtons();
  els.drawHeading.focus();
}

function updateRedrawButton() {
  const left = Math.max(0, MAX_REDRAWS - state.redrawsUsed);
  if (left === 0) {
    els.btnRedraw.textContent = "No redraws left";
    els.btnRedraw.disabled = true;
  } else {
    const label = left === 1 ? "1 left" : `${left} left`;
    els.btnRedraw.textContent = `Ask for redraw (${label}, -25% points)`;
    els.btnRedraw.disabled = false;
  }
}

function requestRedraw() {
  if (state.activeScreen !== "guess" || state.redrawsUsed >= MAX_REDRAWS) {
    return;
  }
  state.redrawsUsed += 1;
  state.isRedraw = true;
  state.strokePoints = [];
  state.strokeLocked = false;
  state.discardedOnPause = false;
  state.timerRemainingMs = DRAW_TIME_SECONDS * 1000;
  els.passDrawNote.textContent = "Redraw requested. Draw the same word again.";
  updateDrawerActionButtons();
  showScreen("passDraw", els.passDrawHeading);
}

function enterDrawScreen() {
  showScreen("draw", els.drawHeading);
  state.strokePoints = [];
  state.strokeLocked = false;
  drawCanvas.resize();
  drawCanvas.clear();
  drawCanvas.setEnabled(true);
  els.btnFinishDraw.disabled = true;
  updateDrawerActionButtons();
  setDrawStatus(
    state.isRedraw
      ? "Redraw: press and drag to draw. Lift to lock."
      : "Press and drag to draw. Lift to lock.",
    false,
  );
  startTimer(DRAW_TIME_SECONDS * 1000);
}

function updateGuessCount() {
  const left = MAX_GUESSES - state.wrongGuesses.length;
  els.guessesLeft.textContent = `Guesses left: ${left}`;
}

function renderWrongGuesses() {
  els.wrongGuesses.innerHTML = "";
  els.wrongGuesses.hidden = state.wrongGuesses.length === 0;
  for (const guess of state.wrongGuesses) {
    const item = document.createElement("li");
    item.textContent = guess;
    els.wrongGuesses.appendChild(item);
  }
}

function enterGuessScreen() {
  state.guesserHasSeenDrawing = true;
  updateDrawerActionButtons();
  const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
  showScreen("guess", isTouchDevice ? els.guessHeading : els.guessInput);
  els.guessInput.value = "";
  els.guessInput.disabled = false;
  els.btnSubmitGuess.disabled = false;
  els.guessFeedback.hidden = true;
  els.guessFeedback.classList.remove("error");
  updateGuessCount();
  renderWrongGuesses();
  updateRedrawButton();

  if (state.strokePoints.length < 2) {
    guessCanvas.clear();
    els.btnReplay.disabled = true;
    els.guessFeedback.textContent = "No drawing was finished this round.";
    els.guessFeedback.hidden = false;
  } else {
    els.btnReplay.disabled = false;
    guessCanvas.replay(state.strokePoints);
  }
}

function showResult(wasGuessed) {
  const drawer = getDrawerName();
  const guesser = getGuesserName();
  const meta = DIFFICULTY_META[state.currentDifficulty];

  ensurePlayerScore(drawer);
  ensurePlayerScore(guesser);

  let outcomeLabel = "Not guessed";
  let pointsSummary = "0 points awarded";

  const drawerPenaltyCount = state.wordChangesUsed + state.drawerRedrawsUsed;
  const drawerPenaltyPct = drawerPenaltyCount * Math.round(DRAWER_PENALTY_STEP * 100);

  if (wasGuessed) {
    const attemptIndex = state.wrongGuesses.length;
    const baseGuesserPts = meta.guesserPoints[attemptIndex];
    const multiplier = 1 - REDRAW_PENALTY_STEP * state.redrawsUsed;
    const guesserPts = Math.max(1, Math.round(baseGuesserPts * multiplier));

    const baseDrawerPts = meta.drawerPoints[attemptIndex];
    const drawerMultiplier = Math.max(0, 1 - DRAWER_PENALTY_STEP * drawerPenaltyCount);
    const drawerPts = Math.max(1, Math.round(baseDrawerPts * drawerMultiplier));

    addPoints(guesser, guesserPts);
    addPoints(drawer, drawerPts);

    const tries = attemptIndex + 1;
    outcomeLabel = tries === 1 ? "Guessed on the first try" : `Guessed in ${tries} tries`;
    pointsSummary = `${guesser} +${guesserPts} pts, ${drawer} +${drawerPts} pts`;
  } else {
    outcomeLabel = "Out of guesses";
  }

  if (state.redrawsUsed > 0) {
    const penaltyPct = state.redrawsUsed * Math.round(REDRAW_PENALTY_STEP * 100);
    const redrawLabel = state.redrawsUsed === 1 ? "redraw" : "redraws";
    if (wasGuessed) {
      els.resultRedrawNote.textContent = drawerPenaltyCount === 0
        ? `${state.redrawsUsed} ${redrawLabel} used: guesser points -${penaltyPct}%. Drawer points unchanged.`
        : `${state.redrawsUsed} guesser ${redrawLabel} used: guesser points -${penaltyPct}%.`;
    } else {
      els.resultRedrawNote.textContent = `${state.redrawsUsed} guesser ${redrawLabel} used (-${penaltyPct}% guesser penalty).`;
    }
    els.resultRedrawNote.hidden = false;
  } else {
    els.resultRedrawNote.hidden = true;
  }

  if (drawerPenaltyCount > 0) {
    const parts = [];
    if (state.wordChangesUsed > 0) {
      parts.push(
        state.wordChangesUsed === 1
          ? "1 word change"
          : `${state.wordChangesUsed} word changes`,
      );
    }
    if (state.drawerRedrawsUsed > 0) {
      parts.push(
        state.drawerRedrawsUsed === 1
          ? "1 drawer redraw"
          : `${state.drawerRedrawsUsed} drawer redraws`,
      );
    }
    const breakdown = parts.join(" and ");
    if (wasGuessed) {
      const attemptIndex = state.wrongGuesses.length;
      const baseDrawerPts = meta.drawerPoints[attemptIndex];
      const drawerMultiplier = Math.max(0, 1 - DRAWER_PENALTY_STEP * drawerPenaltyCount);
      const hitFloor = Math.round(baseDrawerPts * drawerMultiplier) < 1;
      els.resultDrawerPenalty.textContent = hitFloor
        ? `Drawer penalty: ${breakdown} (-${drawerPenaltyPct}%, minimum 1 pt).`
        : `Drawer penalty: ${breakdown} (-${drawerPenaltyPct}% drawer points).`;
    } else {
      els.resultDrawerPenalty.textContent = `Drawer penalty: ${breakdown} (-${drawerPenaltyPct}% drawer penalty).`;
    }
    els.resultDrawerPenalty.hidden = false;
  } else {
    els.resultDrawerPenalty.hidden = true;
  }

  state.completedRounds += 1;
  saveScoreboard();
  updateScoreboards();

  addGalleryEntry({
    word: state.currentWord,
    drawer,
    guesser,
    round: state.round,
    guessed: wasGuessed,
    strokePoints: state.strokePoints,
  });

  els.resultOutcome.textContent = `${outcomeLabel} (${meta.label})`;
  els.resultHeading.textContent = state.currentWord;
  els.resultPoints.textContent = pointsSummary;

  showScreen("result", els.resultHeading);
  if (state.strokePoints.length >= 2) {
    resultCanvas.renderStatic(state.strokePoints);
  } else {
    resultCanvas.clear();
  }
}

function handleStartSubmit(event) {
  event.preventDefault();
  const playerA = els.playerAInput.value.trim().replace(/\s+/g, " ");
  const playerB = els.playerBInput.value.trim().replace(/\s+/g, " ");

  if (!playerA || !playerB) {
    els.startError.textContent = "Enter names for both players.";
    els.startError.hidden = false;
    (!playerA ? els.playerAInput : els.playerBInput).focus();
    return;
  }

  if (getPlayerKey(playerA) === getPlayerKey(playerB)) {
    els.startError.textContent = "Use two different player names.";
    els.startError.hidden = false;
    els.playerBInput.focus();
    return;
  }

  const selectedDifficulty = els.startForm.querySelector('input[name="difficulty"]:checked');
  state.difficulty = selectedDifficulty ? selectedDifficulty.value : "all";
  state.players = [playerA, playerB];
  state.drawerIndex = 0;
  state.round = 0;
  state.completedRounds = 0;
  state.scoreboard = {};
  deck.reset();

  els.startError.hidden = true;
  ensurePlayerScore(playerA);
  ensurePlayerScore(playerB);
  saveScoreboard();
  updateScoreboards();
  beginRound();
}

function handleGuessSubmit(event) {
  event.preventDefault();
  const rawGuess = els.guessInput.value.trim().replace(/\s+/g, " ");
  if (!rawGuess) {
    els.guessFeedback.textContent = "Type a word first.";
    els.guessFeedback.classList.add("error");
    els.guessFeedback.hidden = false;
    els.guessInput.focus();
    return;
  }

  const normalized = normalizeGuess(rawGuess);
  const answer = normalizeGuess(state.currentWord);

  if (normalized === answer) {
    showResult(true);
    return;
  }

  state.wrongGuesses.push(rawGuess);
  renderWrongGuesses();
  updateGuessCount();
  els.guessInput.value = "";

  if (state.wrongGuesses.length >= MAX_GUESSES) {
    showResult(false);
    return;
  }

  els.guessFeedback.textContent = "Not quite. Try again.";
  els.guessFeedback.classList.add("error");
  els.guessFeedback.hidden = false;
  els.guessInput.focus();
}

function bindHoldToReveal() {
  let holdingPointerId = null;

  const endPointerHold = (event) => {
    if (holdingPointerId !== null && event.pointerId === holdingPointerId) {
      holdingPointerId = null;
      hideWord();
    }
  };

  els.btnHoldWord.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 && event.pointerType === "mouse") {
      return;
    }
    event.preventDefault();
    holdingPointerId = event.pointerId;
    try {
      els.btnHoldWord.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable.
    }
    revealWord();
  });

  els.btnHoldWord.addEventListener("pointerup", endPointerHold);
  els.btnHoldWord.addEventListener("pointercancel", endPointerHold);
  els.btnHoldWord.addEventListener("lostpointercapture", () => {
    holdingPointerId = null;
    hideWord();
  });

  // Prevent context menu from interrupting touch long-press on mobile.
  els.btnHoldWord.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });

  els.btnHoldWord.addEventListener("keydown", (event) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      revealWord();
    }
  });

  els.btnHoldWord.addEventListener("keyup", (event) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      hideWord();
    }
  });

  els.btnHoldWord.addEventListener("blur", hideWord);
  window.addEventListener("blur", hideWord);
}

function bindResetControls() {
  for (const btn of els.resetButtons) {
    btn.addEventListener("click", () => {
      const container = btn.closest("section");
      const confirmBox = container?.querySelector("[data-reset-confirm]");
      if (confirmBox) {
        confirmBox.hidden = false;
        confirmBox.querySelector("[data-reset-confirm-no]")?.focus();
      }
    });
  }

  for (const btn of els.resetConfirmNo) {
    btn.addEventListener("click", () => {
      const section = btn.closest("section");
      hideResetConfirms();
      section?.querySelector("[data-reset-scores]")?.focus();
    });
  }

  for (const btn of els.resetConfirmYes) {
    btn.addEventListener("click", () => {
      state.scoreboard = {};
      saveScoreboard();
      hideResetConfirms();
      updateScoreboards();
    });
  }

  els.btnClearGallery.addEventListener("click", () => {
    els.galleryClearConfirm.hidden = false;
    els.btnClearGalleryNo.focus();
  });

  els.btnClearGalleryNo.addEventListener("click", () => {
    els.galleryClearConfirm.hidden = true;
    els.btnClearGallery.focus();
  });

  els.btnClearGalleryYes.addEventListener("click", () => {
    state.gallery = [];
    saveGallery();
    els.galleryClearConfirm.hidden = true;
    renderGallery();
  });
}

function bindGalleryModal() {
  els.btnModalClose.addEventListener("click", closeGalleryModal);
  els.btnModalPrev.addEventListener("click", () => {
    if (state.modalIndex > 0) {
      showModalEntry(state.modalIndex - 1, true);
    }
  });
  els.btnModalNext.addEventListener("click", () => {
    if (state.modalIndex < state.gallery.length - 1) {
      showModalEntry(state.modalIndex + 1, true);
    }
  });
  els.btnModalReplay.addEventListener("click", () => {
    const entry = state.gallery[state.modalIndex];
    if (entry && entry.strokePoints.length >= 2) {
      modalCanvas.replay(entry.strokePoints);
    }
  });
  els.galleryModal.addEventListener("click", (event) => {
    if (event.target === els.galleryModal) {
      closeGalleryModal();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (els.galleryModal.hidden) {
      return;
    }
    if (event.key === "Escape") {
      closeGalleryModal();
    } else if (event.key === "ArrowLeft" && state.modalIndex > 0) {
      showModalEntry(state.modalIndex - 1, true);
    } else if (event.key === "ArrowRight" && state.modalIndex < state.gallery.length - 1) {
      showModalEntry(state.modalIndex + 1, true);
    }
  });
}

function init() {
  updateScoreboards();
  renderGallery();
  bindHoldToReveal();
  bindResetControls();
  bindGalleryModal();

  els.startForm.addEventListener("submit", handleStartSubmit);
  els.btnReadyDraw.addEventListener("click", () => {
    hideWord();
    showScreen("word", els.btnHoldWord);
  });
  els.btnGoDraw.addEventListener("click", enterDrawScreen);
  els.btnChangeWordFromWord.addEventListener("click", changeWord);
  els.btnChangeWordFromDraw.addEventListener("click", changeWord);
  els.btnDrawerRedraw.addEventListener("click", drawerRedraw);
  els.btnFinishDraw.addEventListener("click", () => {
    showScreen("passGuess", els.passGuessHeading);
  });
  els.btnReadyGuess.addEventListener("click", enterGuessScreen);
  els.btnReplay.addEventListener("click", () => {
    if (state.strokePoints.length >= 2) {
      guessCanvas.replay(state.strokePoints);
    }
  });
  els.guessForm.addEventListener("submit", handleGuessSubmit);
  els.btnRedraw.addEventListener("click", requestRedraw);
  els.btnNextRound.addEventListener("click", () => {
    state.drawerIndex = 1 - state.drawerIndex;
    beginRound();
  });

  els.btnPause.addEventListener("click", () => pauseGame());
  els.btnFinishHeader.addEventListener("click", () => {
    pauseGame({ showFinishConfirm: true, openedFromPause: false });
  });
  els.btnFinishResult.addEventListener("click", () => {
    pauseGame({ showFinishConfirm: true, openedFromPause: false });
  });
  els.btnResume.addEventListener("click", resumeGame);
  els.btnFinishPause.addEventListener("click", openFinishConfirmFromPause);
  els.btnFinishConfirmNo.addEventListener("click", () => {
    els.finishConfirm.hidden = true;
    if (state.finishOpenedFromPause) {
      els.btnFinishPause.focus();
    } else {
      resumeGame();
    }
  });
  els.btnFinishConfirmYes.addEventListener("click", finishGame);
  els.btnSummaryHome.addEventListener("click", () => {
    updateScoreboards();
    renderGallery();
    showScreen("home", els.playerAInput);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hideWord();
      if (ACTIVE_GAME_SCREENS.has(state.activeScreen)) {
        pauseGame();
      }
    }
  });

  window.addEventListener("resize", () => {
    if (!screens.home.hidden) {
      redrawGalleryThumbnails();
    }
  });

  showScreen("home");
}

init();
