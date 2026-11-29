{\rtf1\ansi\ansicpg932\cocoartf2870
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\fswiss\fcharset0 Helvetica;}
{\colortbl;\red255\green255\blue255;}
{\*\expandedcolortbl;;}
\paperw11900\paperh16840\margl1440\margr1440\vieww11520\viewh8400\viewkind0
\pard\tx720\tx1440\tx2160\tx2880\tx3600\tx4320\tx5040\tx5760\tx6480\tx7200\tx7920\tx8640\pardirnatural\partightenfactor0

\f0\fs24 \cf0 /**\
 * \uc0\u12479 \u12531 \u12461 \u12517 \u12454  \u12316 \u12486 \u12461 \u12473 \u12488 \u35501 \u12415 \u19978 \u12370 \u12463 \u12452 \u12474 \u12466 \u12540 \u12512 \u12316 \
 * \uc0\u12513 \u12452 \u12531 \u12525 \u12472 \u12483 \u12463 \
 */\
\
// --- \uc0\u29366 \u24907 \u31649 \u29702  ---\
const state = \{\
  ttsEnabled: false,\
  ttsRate: 1.0,\
  lastSpokenText: "",\
  bgmEnabled: false,\
  bgmInterval: null,\
  audioCtx: null,\
\
  // \uc0\u12466 \u12540 \u12512 \u36914 \u34892 \u29992 \
  mode: null, // 'battle' | 'study'\
  \
  // \uc0\u23550 \u25126 \u12514 \u12540 \u12489 \u29992 \
  npc: null,\
  battleMaxQuestions: 5,\
  playerTurnCount: 0,\
  npcTurnCount: 0,\
  playerScore: 0,\
  npcScore: 0,\
  isPlayerAsking: true, // true: \uc0\u12503 \u12524 \u12452 \u12516 \u12540 \u20986 \u38988 , false: NPC\u20986 \u38988 \
  currentBattleDifficulty: 1,\
\
  // \uc0\u21193 \u24375 \u12514 \u12540 \u12489 \u29992 \
  studyGenre: "all",\
  studyDifficulty: "1",\
  studyMaxQuestions: 5,\
  studyCount: 0,\
  studyCorrect: 0,\
\
  // \uc0\u29694 \u22312 \u12398 \u21839 \u38988 \
  currentQuestion: null,\
  usedQuestionIndices: new Set()\
\};\
\
// --- \uc0\u25104 \u32318 \u12487 \u12540 \u12479 \u31649 \u29702  (LocalStorage) ---\
const STORAGE_KEY = "tankyu_quiz_stats_v1";\
\
function loadStats() \{\
  const raw = localStorage.getItem(STORAGE_KEY);\
  if (raw) \{\
    try \{\
      return JSON.parse(raw);\
    \} catch (e) \{\
      console.error("\uc0\u25104 \u32318 \u12487 \u12540 \u12479 \u12398 \u35501 \u12415 \u36796 \u12415 \u12395 \u22833 \u25943 \u12375 \u12414 \u12375 \u12383 ", e);\
    \}\
  \}\
  return \{\
    battle: \{\}, // npcId: \{ wins, losses, draws, playerCorrect, totalQuestions, difficultyOffset \}\
    study: \{\
      totalAnswered: 0,\
      totalCorrect: 0,\
      byGenre: \{\} // genreId: \{ answered, correct \}\
    \}\
  \};\
\}\
\
function saveStats(stats) \{\
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));\
\}\
\
// --- \uc0\u38899 \u22768 \u35501 \u12415 \u19978 \u12370  (Web Speech API) ---\
function speak(text, interrupt = true) \{\
  state.lastSpokenText = text;\
  // \uc0\u12473 \u12463 \u12522 \u12540 \u12531 \u12522 \u12540 \u12480 \u12540 \u29992 \u12521 \u12452 \u12502 \u12522 \u12540 \u12472 \u12519 \u12531 \u12395 \u12418 \u12486 \u12461 \u12473 \u12488 \u12434 \u36865 \u12427 \
  const sr = document.getElementById("sr-announcer");\
  if (sr) \{\
    sr.textContent = "";\
    setTimeout(() => \{ sr.textContent = text; \}, 50);\
  \}\
\
  if (!state.ttsEnabled || !("speechSynthesis" in window)) return;\
  if (interrupt) \{\
    window.speechSynthesis.cancel();\
  \}\
  const uttr = new SpeechSynthesisUtterance(text);\
  uttr.lang = "ja-JP";\
  uttr.rate = state.ttsRate;\
  window.speechSynthesis.speak(uttr);\
\}\
\
// --- \uc0\u12471 \u12531 \u12503 \u12523 BGM\u29983 \u25104  (Web Audio API: \u22806 \u37096 \u38899 \u22768 \u12501 \u12449 \u12452 \u12523 \u19981 \u35201 ) ---\
function toggleBgm() \{\
  state.bgmEnabled = !state.bgmEnabled;\
  const btn = document.getElementById("toggle-bgm-btn");\
  btn.textContent = `BGM: $\{state.bgmEnabled ? "\uc0\u12458 \u12531 " : "\u12458 \u12501 "\}`;\
  btn.setAttribute("aria-pressed", state.bgmEnabled);\
\
  if (state.bgmEnabled) \{\
    startBgm();\
  \} else \{\
    stopBgm();\
  \}\
\}\
\
function startBgm() \{\
  if (!state.audioCtx) \{\
    state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();\
  \}\
  if (state.audioCtx.state === "suspended") \{\
    state.audioCtx.resume();\
  \}\
  if (state.bgmInterval) return;\
\
  // \uc0\u33853 \u12385 \u30528 \u12356 \u12383 \u29872 \u22659 \u38899 \u39080 \u12398 \u12450 \u12523 \u12506 \u12472 \u12458 \u12523 \u12540 \u12503 \
  const notes = [261.63, 329.63, 392.00, 493.88, 392.00, 329.63]; // Cmaj7\
  let step = 0;\
\
  state.bgmInterval = setInterval(() => \{\
    if (!state.bgmEnabled) return;\
    const osc = state.audioCtx.createOscillator();\
    const gain = state.audioCtx.createGain();\
    osc.type = "sine";\
    osc.frequency.value = notes[step % notes.length];\
\
    gain.gain.setValueAtTime(0.03, state.audioCtx.currentTime);\
    gain.gain.exponentialRampToValueAtTime(0.0001, state.audioCtx.currentTime + 0.8);\
\
    osc.connect(gain);\
    gain.connect(state.audioCtx.destination);\
\
    osc.start();\
    osc.stop(state.audioCtx.currentTime + 0.85);\
    step++;\
  \}, 900);\
\}\
\
function stopBgm() \{\
  if (state.bgmInterval) \{\
    clearInterval(state.bgmInterval);\
    state.bgmInterval = null;\
  \}\
\}\
\
// --- \uc0\u30011 \u38754 \u20999 \u12426 \u26367 \u12360  ---\
function showScreen(screenId) \{\
  const screens = [\
    "screen-title",\
    "screen-battle-setup",\
    "screen-study-setup",\
    "screen-game",\
    "screen-result",\
    "screen-stats"\
  ];\
  screens.forEach(id => \{\
    document.getElementById(id).classList.add("hidden");\
  \});\
  document.getElementById(screenId).classList.remove("hidden");\
\}\
\
// --- \uc0\u21021 \u26399 \u21270 \u20966 \u29702  ---\
window.addEventListener("DOMContentLoaded", () => \{\
  // \uc0\u38899 \u22768 \u12467 \u12531 \u12488 \u12525 \u12540 \u12523 \
  const ttsBtn = document.getElementById("toggle-tts-btn");\
  ttsBtn.addEventListener("click", () => \{\
    state.ttsEnabled = !state.ttsEnabled;\
    ttsBtn.textContent = `\uc0\u38899 \u22768 \u35501 \u12415 \u19978 \u12370 : $\{state.ttsEnabled ? "\u12458 \u12531 " : "\u12458 \u12501 "\}`;\
    ttsBtn.setAttribute("aria-pressed", state.ttsEnabled);\
    if (state.ttsEnabled) \{\
      speak("\uc0\u38899 \u22768 \u35501 \u12415 \u19978 \u12370 \u12434 \u12458 \u12531 \u12395 \u12375 \u12414 \u12375 \u12383 \u12290 \u12479 \u12531 \u12461 \u12517 \u12454 \u12289 \u12486 \u12461 \u12473 \u12488 \u35501 \u12415 \u19978 \u12370 \u12463 \u12452 \u12474 \u12466 \u12540 \u12512 \u12290 ");\
    \} else \{\
      window.speechSynthesis.cancel();\
    \}\
  \});\
\
  document.getElementById("tts-rate").addEventListener("change", (e) => \{\
    state.ttsRate = parseFloat(e.target.value);\
    speak(`\uc0\u35501 \u12415 \u19978 \u12370 \u36895 \u24230 \u12434 $\{e.target.options[e.target.selectedIndex].text\}\u12395 \u22793 \u26356 \u12375 \u12414 \u12375 \u12383 \u12290 `);\
  \});\
\
  document.getElementById("toggle-bgm-btn").addEventListener("click", toggleBgm);\
  document.getElementById("replay-speech-btn").addEventListener("click", () => \{\
    if (state.lastSpokenText) speak(state.lastSpokenText);\
  \});\
\
  // \uc0\u12479 \u12452 \u12488 \u12523 \u30011 \u38754 \u12508 \u12479 \u12531 \
  document.getElementById("btn-mode-battle").addEventListener("click", openBattleSetup);\
  document.getElementById("btn-mode-study").addEventListener("click", openStudySetup);\
  document.getElementById("btn-show-stats").addEventListener("click", showStatsScreen);\
\
  // \uc0\u25147 \u12427 \u12508 \u12479 \u12531 \u20849 \u36890 \
  document.querySelectorAll(".btn-back-title").forEach(btn => \{\
    btn.addEventListener("click", () => \{\
      showScreen("screen-title");\
      speak("\uc0\u12479 \u12452 \u12488 \u12523 \u30011 \u38754 \u12395 \u25147 \u12426 \u12414 \u12375 \u12383 \u12290 \u23550 \u25126 \u12514 \u12540 \u12489 \u12289 \u21193 \u24375 \u12514 \u12540 \u12489 \u12289 \u25104 \u32318 \u12434 \u35211 \u12427 \u12363 \u12425 \u36984 \u25246 \u12375 \u12390 \u12367 \u12384 \u12373 \u12356 \u12290 ");\
    \});\
  \});\
\
  // \uc0\u23550 \u25126 \u12514 \u12540 \u12489 \u12475 \u12483 \u12488 \u12450 \u12483 \u12503 \
  initNpcSelect();\
  document.getElementById("btn-random-npc").addEventListener("click", () => \{\
    const idx = Math.floor(Math.random() * NPCS.length);\
    const sel = document.getElementById("select-npc");\
    sel.selectedIndex = idx;\
    updateNpcDescription();\
  \});\
  document.getElementById("select-npc").addEventListener("change", updateNpcDescription);\
  document.getElementById("btn-start-battle").addEventListener("click", startBattleGame);\
\
  // \uc0\u21193 \u24375 \u12514 \u12540 \u12489 \u12475 \u12483 \u12488 \u12450 \u12483 \u12503 \
  initGenreSelect();\
  document.getElementById("btn-start-study").addEventListener("click", startStudyGame);\
\
  // \uc0\u12466 \u12540 \u12512 \u20013 \u12508 \u12479 \u12531 \
  document.getElementById("btn-pass").addEventListener("click", handlePlayerPass);\
  document.getElementById("btn-surrender").addEventListener("click", handlePlayerSurrender);\
  document.getElementById("btn-next-turn").addEventListener("click", proceedNextTurn);\
  document.getElementById("btn-quit-game").addEventListener("click", () => \{\
    if (state.mode === "study" && state.studyMaxQuestions === 0 && state.studyCount > 0) \{\
      finishStudyGame();\
    \} else \{\
      showScreen("screen-title");\
      speak("\uc0\u12466 \u12540 \u12512 \u12434 \u20013 \u26029 \u12375 \u12390 \u12479 \u12452 \u12488 \u12523 \u30011 \u38754 \u12395 \u25147 \u12426 \u12414 \u12375 \u12383 \u12290 ");\
    \}\
  \});\
\
  // \uc0\u25104 \u32318 \u12522 \u12475 \u12483 \u12488 \
  document.getElementById("btn-reset-stats").addEventListener("click", () => \{\
    localStorage.removeItem(STORAGE_KEY);\
    showStatsScreen();\
    speak("\uc0\u25104 \u32318 \u12487 \u12540 \u12479 \u12434 \u12522 \u12475 \u12483 \u12488 \u12375 \u12414 \u12375 \u12383 \u12290 ");\
  \});\
\});\
\
// --- \uc0\u12475 \u12483 \u12488 \u12450 \u12483 \u12503 \u30011 \u38754 \u12398 \u21021 \u26399 \u21270  ---\
function initNpcSelect() \{\
  const sel = document.getElementById("select-npc");\
  sel.innerHTML = "";\
  NPCS.forEach(npc => \{\
    const opt = document.createElement("option");\
    opt.value = npc.id;\
    opt.textContent = npc.name;\
    sel.appendChild(opt);\
  \});\
\}\
\
function updateNpcDescription() \{\
  const npcId = document.getElementById("select-npc").value;\
  const npc = NPCS.find(n => n.id === npcId);\
  const stats = loadStats();\
  const npcStat = stats.battle[npcId] || \{ wins: 0, losses: 0, difficultyOffset: 0 \};\
  const genreNames = npc.favoriteGenres.map(g => GENRES[g]).join("\uc0\u12289 ");\
  const currentDiff = Math.min(4, Math.max(1, npc.baseDifficulty + (npcStat.difficultyOffset || 0)));\
\
  const desc = `$\{npc.name\}\uc0\u65306 $\{npc.description\} \u24471 \u24847 \u12472 \u12515 \u12531 \u12523 \u12399 \u12300 $\{genreNames\}\u12301 \u12290 \u29694 \u22312 \u12398 \u30456 \u25163 \u12524 \u12505 \u12523 \u12399 \u38627 \u26131 \u24230 $\{currentDiff\}\u12391 \u12377 \u12290 \u65288 \u25126 \u32318 : $\{npcStat.wins\}\u21213  $\{npcStat.losses\}\u25943 \u65289 `;\
  document.getElementById("npc-desc-box").textContent = desc;\
  speak(desc);\
\}\
\
function openBattleSetup() \{\
  showScreen("screen-battle-setup");\
  updateNpcDescription();\
\}\
\
function initGenreSelect() \{\
  const sel = document.getElementById("select-study-genre");\
  Object.entries(GENRES).forEach(([id, name]) => \{\
    const opt = document.createElement("option");\
    opt.value = id;\
    opt.textContent = `$\{id\}: $\{name\}`;\
    sel.appendChild(opt);\
  \});\
\}\
\
function openStudySetup() \{\
  showScreen("screen-study-setup");\
  speak("\uc0\u21193 \u24375 \u12514 \u12540 \u12489 \u12398 \u35373 \u23450 \u12391 \u12377 \u12290 \u12472 \u12515 \u12531 \u12523 \u12289 \u38627 \u26131 \u24230 \u12289 \u20986 \u38988 \u25968 \u12434 \u36984 \u12435 \u12391 \u38283 \u22987 \u12375 \u12390 \u12367 \u12384 \u12373 \u12356 \u12290 ");\
\}\
\
// --- \uc0\u21839 \u38988 \u25277 \u20986 \u12504 \u12523 \u12497 \u12540  ---\
function getFilteredQuestions(genresArray, targetDiff) \{\
  let pool = QUIZ_DATA.map((q, idx) => (\{ ...q, _idx: idx \}))\
    .filter(q => !state.usedQuestionIndices.has(q._idx));\
\
  if (pool.length === 0) \{\
    // \uc0\u20840 \u21839 \u20351 \u12356 \u20999 \u12387 \u12383 \u12425 \u12522 \u12475 \u12483 \u12488 \
    state.usedQuestionIndices.clear();\
    pool = QUIZ_DATA.map((q, idx) => (\{ ...q, _idx: idx \}));\
  \}\
\
  // \uc0\u12472 \u12515 \u12531 \u12523 \u32094 \u12426 \u36796 \u12415 \
  if (genresArray && genresArray.length > 0) \{\
    const genreFiltered = pool.filter(q => genresArray.includes(q.genre));\
    if (genreFiltered.length > 0) pool = genreFiltered;\
  \}\
\
  // \uc0\u38627 \u26131 \u24230 \u32094 \u12426 \u36796 \u12415 \u65288 \u23436 \u20840 \u19968 \u33268 \u12364 \u12394 \u12369 \u12428 \u12400 \u36817 \u12356 \u38627 \u26131 \u24230 \u12434 \u35377 \u23481 \u65289 \
  if (targetDiff && targetDiff !== "all") \{\
    const diffNum = parseInt(targetDiff, 10);\
    const exact = pool.filter(q => q.difficulty === diffNum);\
    if (exact.length > 0) return exact;\
\
    const near = pool.filter(q => Math.abs(q.difficulty - diffNum) <= 1);\
    if (near.length > 0) return near;\
  \}\
\
  return pool;\
\}\
\
// ==========================================\
// \uc0\u23550 \u25126 \u12514 \u12540 \u12489  \u12525 \u12472 \u12483 \u12463 \
// ==========================================\
function startBattleGame() \{\
  const npcId = document.getElementById("select-npc").value;\
  state.npc = NPCS.find(n => n.id === npcId);\
  state.battleMaxQuestions = parseInt(document.getElementById("select-battle-count").value, 10);\
  state.mode = "battle";\
  state.playerTurnCount = 0;\
  state.npcTurnCount = 0;\
  state.playerScore = 0;\
  state.npcScore = 0;\
  state.isPlayerAsking = true; // \uc0\u12503 \u12524 \u12452 \u12516 \u12540 \u12398 \u20986 \u38988 \u12363 \u12425 \u12473 \u12479 \u12540 \u12488 \
  state.usedQuestionIndices.clear();\
\
  // \uc0\u36942 \u21435 \u12398 \u23550 \u25126 \u25104 \u32318 \u12363 \u12425 NPC\u12398 \u38627 \u26131 \u24230 \u12434 \u35519 \u25972 \
  const stats = loadStats();\
  const npcStat = stats.battle[npcId] || \{ difficultyOffset: 0 \};\
  state.currentBattleDifficulty = Math.min(4, Math.max(1, state.npc.baseDifficulty + (npcStat.difficultyOffset || 0)));\
\
  showScreen("screen-game");\
  updateBattleHeader();\
  startPlayerAskPhase();\
\}\
\
function updateBattleHeader() \{\
  const header = document.getElementById("game-header");\
  header.textContent = `\uc0\u12304 \u23550 \u25126 \u20013 \u12305 \u30456 \u25163 : $\{state.npc.name\}\u65288 \u38627 \u26131 \u24230 Lv.$\{state.currentBattleDifficulty\}\u65289  | \u12354 \u12394 \u12383 : $\{state.playerScore\}\u28857  vs \u30456 \u25163 : $\{state.npcScore\}\u28857  | \u27531 \u12426 \u20986 \u38988 \u25968 : \u12354 \u12394 \u12383 $\{state.battleMaxQuestions - state.playerTurnCount\}\u21839  / \u30456 \u25163 $\{state.battleMaxQuestions - state.npcTurnCount\}\u21839 `;\
\}\
\
// \uc0\u12503 \u12524 \u12452 \u12516 \u12540 \u12364 \u21839 \u38988 \u12434 \u36984 \u12435 \u12391 NPC\u12395 \u20986 \u38988 \u12377 \u12427 \u12501 \u12455 \u12540 \u12474 \
function startPlayerAskPhase() \{\
  document.getElementById("player-ask-area").classList.remove("hidden");\
  document.getElementById("answer-area").classList.add("hidden");\
  document.getElementById("feedback-area").classList.add("hidden");\
\
  // \uc0\u12503 \u12524 \u12452 \u12516 \u12540 \u12398 \u25163 \u26413 \u12392 \u12375 \u12390 3\u21839 \u20505 \u35036 \u12434 \u20986 \u12377 \
  const pool = getFilteredQuestions(null, null);\
  const shuffled = pool.sort(() => Math.random() - 0.5).slice(0, 3);\
\
  const container = document.getElementById("player-question-choices");\
  container.innerHTML = "";\
\
  let speechText = `\uc0\u12354 \u12394 \u12383 \u12398 \u20986 \u38988 \u12479 \u12540 \u12531 \u12391 \u12377 \u12290 \u30456 \u25163 \u12395 \u12406 \u12388 \u12369 \u12427 \u21839 \u38988 \u12434 1\u12388 \u36984 \u12435 \u12391 \u12367 \u12384 \u12373 \u12356 \u12290 `;\
\
  shuffled.forEach((q, i) => \{\
    const btn = document.createElement("button");\
    btn.className = "choice-btn";\
    const label = `\uc0\u20505 \u35036 $\{i + 1\} [$\{GENRES[q.genre]\} / \u38627 \u26131 \u24230 $\{q.difficulty\}]: $\{q.question\}`;\
    btn.textContent = label;\
    speechText += ` $\{label\}\uc0\u12290 `;\
\
    btn.addEventListener("click", () => \{\
      state.usedQuestionIndices.add(q._idx);\
      state.playerTurnCount++;\
      resolveNpcAnswer(q);\
    \});\
    container.appendChild(btn);\
  \});\
\
  speak(speechText);\
\}\
\
// NPC\uc0\u12364 \u12503 \u12524 \u12452 \u12516 \u12540 \u12398 \u21839 \u38988 \u12395 \u22238 \u31572 \u12377 \u12427 \u20966 \u29702 \
function resolveNpcAnswer(q) \{\
  document.getElementById("player-ask-area").classList.add("hidden");\
  const feedbackArea = document.getElementById("feedback-area");\
  feedbackArea.classList.remove("hidden");\
\
  // NPC\uc0\u12398 \u24471 \u24847 \u12472 \u12515 \u12531 \u12523 \u12394 \u12425 \u27491 \u35299 \u29575 \u12450 \u12483 \u12503 \u12289 \u38627 \u26131 \u24230 \u12364 \u39640 \u12356 \u12392 \u23569 \u12375 \u19979 \u12364 \u12427 \
  const isFavorite = state.npc.favoriteGenres.includes(q.genre);\
  let correctChance = isFavorite ? 0.85 : 0.55;\
  if (q.difficulty >= 3 && !isFavorite) correctChance -= 0.2;\
\
  const isNpcCorrect = Math.random() < correctChance;\
  const correctText = q.choices[q.answer];\
\
  let msg = "";\
  if (isNpcCorrect) \{\
    state.npcScore++;\
    msg = `$\{state.npc.name\}\uc0\u12398 \u22238 \u31572 \u65306 \u12300 $\{correctText\}\u12301 \'85\'85\u27491 \u35299 \u65281 \u30456 \u25163 \u12395 1\u28857 \u20837 \u12426 \u12414 \u12375 \u12383 \u12290 `;\
  \} else \{\
    msg = `$\{state.npc.name\}\uc0\u12399 \u19981 \u27491 \u35299 \u12391 \u12375 \u12383 \u65281 \u27491 \u35299 \u12399 \u12300 $\{correctText\}\u12301 \u12391 \u12377 \u12290 `;\
  \}\
  if (q.explanation) msg += ` \uc0\u35299 \u35500 \u65306 $\{q.explanation\}`;\
\
  updateBattleHeader();\
  document.getElementById("feedback-text").textContent = msg;\
  speak(msg);\
  state.isPlayerAsking = false; // \uc0\u27425 \u12399 NPC\u12398 \u20986 \u38988 \
\}\
\
// NPC\uc0\u12364 \u21839 \u38988 \u12434 \u20986 \u38988 \u12375 \u12289 \u12503 \u12524 \u12452 \u12516 \u12540 \u12364 \u31572 \u12360 \u12427 \u12501 \u12455 \u12540 \u12474 \
function startNpcAskPhase() \{\
  document.getElementById("player-ask-area").classList.add("hidden");\
  document.getElementById("answer-area").classList.remove("hidden");\
  document.getElementById("feedback-area").classList.add("hidden");\
  document.getElementById("battle-actions").classList.remove("hidden");\
\
  // NPC\uc0\u12398 \u24471 \u24847 \u12472 \u12515 \u12531 \u12523 \u12363 \u12425 \u20778 \u20808 \u20986 \u38988 \u65288 70%\u12398 \u30906 \u29575 \u12391 \u24471 \u24847 \u12472 \u12515 \u12531 \u12523 \u65289 \
  const useFav = Math.random() < 0.7;\
  const targetGenres = useFav ? state.npc.favoriteGenres : null;\
  const pool = getFilteredQuestions(targetGenres, state.currentBattleDifficulty);\
  const q = pool[Math.floor(Math.random() * pool.length)];\
\
  state.currentQuestion = q;\
  state.usedQuestionIndices.add(q._idx);\
  state.npcTurnCount++;\
\
  renderQuestionToAnswer(q, `$\{state.npc.name\}\uc0\u12363 \u12425 \u12398 \u20986 \u38988 `);\
\}\
\
// \uc0\u12497 \u12473 \u20966 \u29702 \u65288 \u25937 \u28168 \u20181 \u27096 \u65306 NPC\u12398 \u20986 \u38988 \u38627 \u26131 \u24230 \u12364 1\u19979 \u12364 \u12427 \u65289 \
function handlePlayerPass() \{\
  const q = state.currentQuestion;\
  const correctText = q.choices[q.answer];\
\
  // \uc0\u25937 \u28168 \u65306 \u38627 \u26131 \u24230 \u12434 1\u27573 \u38542 \u19979 \u12370 \u12427 \
  if (state.currentBattleDifficulty > 1) \{\
    state.currentBattleDifficulty--;\
  \}\
\
  document.getElementById("answer-area").classList.add("hidden");\
  const feedbackArea = document.getElementById("feedback-area");\
  feedbackArea.classList.remove("hidden");\
\
  const msg = `\uc0\u12497 \u12473 \u12375 \u12414 \u12375 \u12383 \u12290 \u27491 \u35299 \u12399 \u12300 $\{correctText\}\u12301 \u12391 \u12375 \u12383 \u12290 $\{state.npc.name\}\u12399 \u23569 \u12375 \u25163 \u21152 \u28187 \u12375 \u12390 \u12289 \u27425 \u12398 \u20986 \u38988 \u38627 \u26131 \u24230 \u12434 \u12524 \u12505 \u12523 $\{state.currentBattleDifficulty\}\u12395 \u19979 \u12370 \u12390 \u12367 \u12428 \u12414 \u12375 \u12383 \u12290 `;\
  updateBattleHeader();\
  document.getElementById("feedback-text").textContent = msg;\
  speak(msg);\
  state.isPlayerAsking = true;\
\}\
\
// \uc0\u21442 \u12387 \u12383 \u65288 \u38477 \u21442 \u65289 \u20966 \u29702 \u65288 \u25937 \u28168 \u20181 \u27096 \u65306 \u25943 \u21271 \u25201 \u12356 \u12395 \u12394 \u12427 \u12364 \u12289 \u27425 \u22238 \u23550 \u25126 \u26178 \u12398 \u38627 \u26131 \u24230 \u12364 \u22823 \u12365 \u12367 \u19979 \u12364 \u12427 \u65289 \
function handlePlayerSurrender() \{\
  const stats = loadStats();\
  const npcId = state.npc.id;\
  if (!stats.battle[npcId]) \{\
    stats.battle[npcId] = \{ wins: 0, losses: 0, draws: 0, playerCorrect: 0, totalQuestions: 0, difficultyOffset: 0 \};\
  \}\
  stats.battle[npcId].losses++;\
  // \uc0\u25937 \u28168 \u65306 \u27425 \u22238 \u23550 \u25126 \u26178 \u12398 \u38627 \u26131 \u24230 \u12434 \u19979 \u12370 \u12427 \
  stats.battle[npcId].difficultyOffset = Math.max(-2, (stats.battle[npcId].difficultyOffset || 0) - 1);\
  saveStats(stats);\
\
  showScreen("screen-result");\
  const msg = `\uc0\u12300 \u21442 \u12387 \u12383 \u12301 \u12434 \u36984 \u25246 \u12375 \u12414 \u12375 \u12383 \u12290 \u20170 \u22238 \u12398 \u23550 \u25126 \u12399 \u12354 \u12394 \u12383 \u12398 \u38477 \u21442 \u65288 \u36000 \u12369 \u65289 \u12392 \u12394 \u12426 \u12414 \u12377 \u12290 \u12375 \u12363 \u12375 \u12289 $\{state.npc.name\}\u12399 \u12354 \u12394 \u12383 \u12398 \u23455 \u21147 \u12434 \u32771 \u24942 \u12375 \u12289 \u27425 \u22238 \u12398 \u23550 \u25126 \u12391 \u12399 \u12418 \u12358 \u23569 \u12375 \u31777 \u21336 \u12394 \u21839 \u38988 \u12434 \u20986 \u12375 \u12390 \u12367 \u12428 \u12427 \u12424 \u12358 \u12395 \u12394 \u12426 \u12414 \u12375 \u12383 \u12290 `;\
  document.getElementById("result-summary").textContent = msg;\
  speak(msg);\
\}\
\
// ==========================================\
// \uc0\u21193 \u24375 \u12514 \u12540 \u12489  \u12525 \u12472 \u12483 \u12463 \
// ==========================================\
function startStudyGame() \{\
  state.mode = "study";\
  state.studyGenre = document.getElementById("select-study-genre").value;\
  state.studyDifficulty = document.getElementById("select-study-diff").value;\
  state.studyMaxQuestions = parseInt(document.getElementById("select-study-count").value, 10);\
  state.studyCount = 0;\
  state.studyCorrect = 0;\
  state.usedQuestionIndices.clear();\
\
  showScreen("screen-game");\
  nextStudyQuestion();\
\}\
\
function nextStudyQuestion() \{\
  document.getElementById("player-ask-area").classList.add("hidden");\
  document.getElementById("answer-area").classList.remove("hidden");\
  document.getElementById("feedback-area").classList.add("hidden");\
  document.getElementById("battle-actions").classList.add("hidden");\
\
  const genresArr = state.studyGenre === "all" ? null : [parseInt(state.studyGenre, 10)];\
  const pool = getFilteredQuestions(genresArr, state.studyDifficulty);\
  const q = pool[Math.floor(Math.random() * pool.length)];\
\
  state.currentQuestion = q;\
  state.usedQuestionIndices.add(q._idx);\
  state.studyCount++;\
\
  const maxLabel = state.studyMaxQuestions === 0 ? "\uc0\u28961 \u21046 \u38480 " : `$\{state.studyMaxQuestions\}\u21839 `;\
  document.getElementById("game-header").textContent = `\uc0\u12304 \u21193 \u24375 \u12514 \u12540 \u12489 \u12305 \u31532 $\{state.studyCount\}\u21839 \u65288 \u20840 $\{maxLabel\}\u65289  | \u29694 \u22312 \u12398 \u27491 \u35299 \u25968 : $\{state.studyCorrect\}\u21839 `;\
\
  renderQuestionToAnswer(q, `\uc0\u31532 $\{state.studyCount\}\u21839 `);\
\}\
\
// ==========================================\
// \uc0\u20849 \u36890 \u65306 \u21839 \u38988 \u34920 \u31034 \u12392 \u22238 \u31572 \u21028 \u23450 \
// ==========================================\
function renderQuestionToAnswer(q, prefixText) \{\
  const diffNames = \{ 1: "\uc0\u31777 \u21336 ", 2: "\u26222 \u36890 ", 3: "\u38627 \u12375 \u12356 ", 4: "\u21338 \u22763 " \};\
  const metaText = `$\{prefixText\} \uc0\u65372  \u12472 \u12515 \u12531 \u12523 \u65306 $\{GENRES[q.genre]\} \u65372  \u38627 \u26131 \u24230 \u65306 $\{diffNames[q.difficulty]\}`;\
  document.getElementById("question-meta").textContent = metaText;\
  document.getElementById("question-text").textContent = q.question;\
\
  const container = document.getElementById("choices-container");\
  container.innerHTML = "";\
\
  let speechText = `$\{metaText\}\uc0\u12290 \u21839 \u38988 \u12290 $\{q.question\}\u12290 `;\
\
  q.choices.forEach((choice, idx) => \{\
    const btn = document.createElement("button");\
    btn.className = "choice-btn";\
    btn.textContent = `$\{idx + 1\}. $\{choice\}`;\
    speechText += ` $\{idx + 1\}\uc0\u30058 \u12289 $\{choice\}\u12290 `;\
\
    btn.addEventListener("click", () => handleAnswerSubmit(idx));\
    container.appendChild(btn);\
  \});\
\
  speak(speechText);\
\}\
\
function handleAnswerSubmit(selectedIndex) \{\
  const q = state.currentQuestion;\
  const isCorrect = selectedIndex === q.answer;\
  const correctText = q.choices[q.answer];\
\
  document.getElementById("answer-area").classList.add("hidden");\
  const feedbackArea = document.getElementById("feedback-area");\
  feedbackArea.classList.remove("hidden");\
\
  let msg = isCorrect ? "\uc0\u27491 \u35299 \u12391 \u12377 \u65281 " : `\u27531 \u24565 \u12289 \u19981 \u27491 \u35299 \u12391 \u12377 \u12290 \u27491 \u35299 \u12399 \u12300 $\{correctText\}\u12301 \u12391 \u12377 \u12290 `;\
  if (q.explanation) msg += ` \uc0\u35299 \u35500 \u65306 $\{q.explanation\}`;\
\
  if (state.mode === "battle") \{\
    if (isCorrect) state.playerScore++;\
    updateBattleHeader();\
    state.isPlayerAsking = true; // \uc0\u27425 \u12399 \u12503 \u12524 \u12452 \u12516 \u12540 \u12398 \u20986 \u38988 \u12479 \u12540 \u12531 \
  \} else if (state.mode === "study") \{\
    if (isCorrect) state.studyCorrect++;\
    recordStudyStat(q.genre, isCorrect);\
  \}\
\
  document.getElementById("feedback-text").textContent = msg;\
  speak(msg);\
\}\
\
function proceedNextTurn() \{\
  if (state.mode === "battle") \{\
    // \uc0\u21452 \u26041 \u12398 \u35215 \u23450 \u20986 \u38988 \u25968 \u12364 \u32066 \u12431 \u12387 \u12383 \u12425 \u32066 \u20102 \
    if (state.playerTurnCount >= state.battleMaxQuestions && state.npcTurnCount >= state.battleMaxQuestions) \{\
      finishBattleGame();\
      return;\
    \}\
    if (state.isPlayerAsking) \{\
      startPlayerAskPhase();\
    \} else \{\
      startNpcAskPhase();\
    \}\
  \} else if (state.mode === "study") \{\
    if (state.studyMaxQuestions > 0 && state.studyCount >= state.studyMaxQuestions) \{\
      finishStudyGame();\
    \} else \{\
      nextStudyQuestion();\
    \}\
  \}\
\}\
\
// --- \uc0\u23550 \u25126 \u32066 \u20102 \u12392 \u25126 \u32318 \u20445 \u23384  ---\
function finishBattleGame() \{\
  const stats = loadStats();\
  const npcId = state.npc.id;\
  if (!stats.battle[npcId]) \{\
    stats.battle[npcId] = \{ wins: 0, losses: 0, draws: 0, playerCorrect: 0, totalQuestions: 0, difficultyOffset: 0 \};\
  \}\
\
  const record = stats.battle[npcId];\
  record.playerCorrect += state.playerScore;\
  record.totalQuestions += state.battleMaxQuestions;\
\
  let resultText = "";\
  if (state.playerScore > state.npcScore) \{\
    record.wins++;\
    // \uc0\u21213 \u21033 \u12377 \u12427 \u12392 \u27425 \u22238 \u12363 \u12425 \u23569 \u12375 \u12378 \u12388 \u38627 \u12375 \u12367 \u12394 \u12427 \u65288 \u26368 \u22823 +2\u65289 \
    record.difficultyOffset = Math.min(2, (record.difficultyOffset || 0) + 1);\
    resultText = `\uc0\u12354 \u12394 \u12383 \u12398 \u21213 \u21033 \u12391 \u12377 \u65281 \u12362 \u12417 \u12391 \u12392 \u12358 \u12372 \u12374 \u12356 \u12414 \u12377 \u65281 $\{state.npc.name\}\u12399 \u27425 \u12399 \u12418 \u12387 \u12392 \u25163 \u24375 \u12356 \u21839 \u38988 \u12434 \u29992 \u24847 \u12375 \u12390 \u12367 \u12427 \u12424 \u12358 \u12391 \u12377 \u12290 `;\
  \} else if (state.playerScore < state.npcScore) \{\
    record.losses++;\
    resultText = `\uc0\u12354 \u12394 \u12383 \u12398 \u25943 \u21271 \u12391 \u12377 \'85\u12290 \u27425 \u12399 \u12522 \u12505 \u12531 \u12472 \u12375 \u12414 \u12375 \u12423 \u12358 \u65281 `;\
  \} else \{\
    record.draws++;\
    resultText = `\uc0\u24341 \u12365 \u20998 \u12369 \u12391 \u12377 \u65281 \u23455 \u21147 \u12364 \u25326 \u25239 \u12375 \u12390 \u12356 \u12414 \u12377 \u12290 `;\
  \}\
\
  saveStats(stats);\
\
  showScreen("screen-result");\
  const summary = `\uc0\u23550 \u25126 \u32066 \u20102 \u65281  \u12354 \u12394 \u12383 : $\{state.playerScore\}\u28857  \u23550  $\{state.npc.name\}: $\{state.npcScore\}\u28857 \u12290  $\{resultText\}`;\
  document.getElementById("result-summary").textContent = summary;\
  speak(summary);\
\}\
\
// --- \uc0\u21193 \u24375 \u12514 \u12540 \u12489 \u25104 \u32318 \u20445 \u23384 \u12392 \u32066 \u20102  ---\
function recordStudyStat(genreId, isCorrect) \{\
  const stats = loadStats();\
  stats.study.totalAnswered++;\
  if (isCorrect) stats.study.totalCorrect++;\
\
  if (!stats.study.byGenre[genreId]) \{\
    stats.study.byGenre[genreId] = \{ answered: 0, correct: 0 \};\
  \}\
  stats.study.byGenre[genreId].answered++;\
  if (isCorrect) stats.study.byGenre[genreId].correct++;\
\
  saveStats(stats);\
\}\
\
function finishStudyGame() \{\
  showScreen("screen-result");\
  const rate = state.studyCount > 0 ? Math.round((state.studyCorrect / state.studyCount) * 100) : 0;\
  const summary = `\uc0\u21193 \u24375 \u12514 \u12540 \u12489 \u32066 \u20102 \u65281  $\{state.studyCount\}\u21839 \u20013  $\{state.studyCorrect\}\u21839 \u27491 \u35299 \u65288 \u27491 \u35299 \u29575  $\{rate\}%\u65289 \u12391 \u12375 \u12383 \u12290 \u25104 \u32318 \u12399 \u33258 \u21205 \u30340 \u12395 \u20445 \u23384 \u12373 \u12428 \u12414 \u12375 \u12383 \u12290 `;\
  document.getElementById("result-summary").textContent = summary;\
  speak(summary);\
\}\
\
// ==========================================\
// \uc0\u25104 \u32318 \u34920 \u31034 \u30011 \u38754 \
// ==========================================\
function showStatsScreen() \{\
  showScreen("screen-stats");\
  const stats = loadStats();\
\
  // 1. \uc0\u23550 \u25126 \u25104 \u32318 \u12486 \u12540 \u12502 \u12523 \
  const battleContainer = document.getElementById("stats-battle-container");\
  let battleHtml = `<table><thead><tr><th>\uc0\u23550 \u25126 \u30456 \u25163 </th><th>\u21213 \u25943 </th><th>\u12354 \u12394 \u12383 \u12398 \u22238 \u31572 \u27491 \u35299 \u29575 </th></tr></thead><tbody>`;\
  let speechSummary = "\uc0\u12371 \u12428 \u12414 \u12391 \u12398 \u25104 \u32318 \u12391 \u12377 \u12290 \u23550 \u25126 \u12514 \u12540 \u12489 \u12391 \u12399 \u12289 ";\
\
  NPCS.forEach(npc => \{\
    const r = stats.battle[npc.id] || \{ wins: 0, losses: 0, draws: 0, playerCorrect: 0, totalQuestions: 0 \};\
    const rate = r.totalQuestions > 0 ? Math.round((r.playerCorrect / r.totalQuestions) * 100) : 0;\
    battleHtml += `<tr>\
      <td>$\{npc.name\}</td>\
      <td>$\{r.wins\}\uc0\u21213  $\{r.losses\}\u25943  $\{r.draws\}\u20998 </td>\
      <td>$\{rate\}% ($\{r.playerCorrect\}/$\{r.totalQuestions\})</td>\
    </tr>`;\
    speechSummary += `$\{npc.name\}\uc0\u12395 $\{r.wins\}\u21213 $\{r.losses\}\u25943 \u12290 `;\
  \});\
  battleHtml += `</tbody></table>`;\
  battleContainer.innerHTML = battleHtml;\
\
  // 2. \uc0\u21193 \u24375 \u12514 \u12540 \u12489 \u25104 \u32318 \u12486 \u12540 \u12502 \u12523 \
  const studyContainer = document.getElementById("stats-study-container");\
  const totalRate = stats.study.totalAnswered > 0\
    ? Math.round((stats.study.totalCorrect / stats.study.totalAnswered) * 100)\
    : 0;\
\
  let studyHtml = `<p><strong>\uc0\u12488 \u12540 \u12479 \u12523 \u27491 \u35299 \u29575 : $\{totalRate\}% ($\{stats.study.totalCorrect\} / $\{stats.study.totalAnswered\}\u21839 )</strong></p>`;\
  studyHtml += `<table><thead><tr><th>\uc0\u12472 \u12515 \u12531 \u12523 </th><th>\u27491 \u35299 \u25968  / \u22238 \u31572 \u25968 </th><th>\u27491 \u35299 \u29575 </th></tr></thead><tbody>`;\
  speechSummary += `\uc0\u21193 \u24375 \u12514 \u12540 \u12489 \u12398 \u12488 \u12540 \u12479 \u12523 \u27491 \u35299 \u29575 \u12399 $\{totalRate\}\u12497 \u12540 \u12475 \u12531 \u12488 \u12391 \u12377 \u12290 `;\
\
  Object.entries(GENRES).forEach(([id, name]) => \{\
    const g = stats.study.byGenre[id] || \{ answered: 0, correct: 0 \};\
    const gRate = g.answered > 0 ? Math.round((g.correct / g.answered) * 100) : 0;\
    studyHtml += `<tr>\
      <td>$\{id\}. $\{name\}</td>\
      <td>$\{g.correct\} / $\{g.answered\}\uc0\u21839 </td>\
      <td>$\{gRate\}%</td>\
    </tr>`;\
  \});\
  studyHtml += `</tbody></table>`;\
  studyContainer.innerHTML = studyHtml;\
\
  speak(speechSummary);\
\}}