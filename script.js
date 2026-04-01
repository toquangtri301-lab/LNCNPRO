const levels = ["hsk1", "hsk2", "hsk3", "hsk4", "hsk5", "hsk6"];
const levelNames = {
  hsk1: "HSK 1",
  hsk2: "HSK 2",
  hsk3: "HSK 3",
  hsk4: "HSK 4",
  hsk5: "HSK 5",
  hsk6: "HSK 6"
};
const modeNames = {
  vocabulary: "Phản xạ Từ vựng",
  communication: "Phản xạ Giao tiếp"
};

const state = {
  mode: "vocabulary",
  level: "hsk1",
  currentItem: null,
  countdown: null,
  countdownValue: 5,
  audioElement: null,
  pauseTimer: null,
  autoNextTimer: null,
  runToken: 0,
  autoAdvance: true,
  queueKey: "",
  queue: [],
  queuePos: 0,
  currentQueueNumber: 0,
  settings: loadSettings(),
  view: "practice",
  speechFallbackTimer: null,
  audioUnlocked: false
};

const elements = {
  levelGrid: document.getElementById("levelGrid"),
  appTabButtons: Array.from(document.querySelectorAll(".app-tab-btn")),
  practiceTabPanel: document.getElementById("practiceTabPanel"),
  voiceTabPanel: document.getElementById("voiceTabPanel"),
  modeButtons: Array.from(document.querySelectorAll(".mode-btn")),
  activeModeLabel: document.getElementById("activeModeLabel"),
  activeLevelLabel: document.getElementById("activeLevelLabel"),
  meaningText: document.getElementById("meaningText"),
  hanziText: document.getElementById("hanziText"),
  pinyinText: document.getElementById("pinyinText"),
  answerArea: document.getElementById("answerArea"),
  countdownWrap: document.getElementById("countdownWrap"),
  countdownNumber: document.getElementById("countdownNumber"),
  progressText: document.getElementById("progressText"),
  totalText: document.getElementById("totalText"),
  statusBar: document.getElementById("statusBar"),
  startBtn: document.getElementById("startBtn"),
  nextBtn: document.getElementById("nextBtn"),
  repeatBtn: document.getElementById("repeatBtn"),
  shuffleBtn: document.getElementById("shuffleBtn"),
  autoAdvanceBtn: document.getElementById("autoAdvanceBtn"),
  saveVoiceSettings: document.getElementById("saveVoiceSettings"),
  ttsProvider: document.getElementById("ttsProvider"),
  proxyUrl: document.getElementById("proxyUrl"),
  voiceId: document.getElementById("voiceId"),
  modelId: document.getElementById("modelId"),
  practiceStage: document.querySelector(".practice-stage"),
  meaningPanel: document.getElementById("meaningPanel"),
  countdownRing: document.querySelector(".countdown-ring")
};

function loadSettings() {
  const saved = JSON.parse(localStorage.getItem("reflex_cn_settings") || "{}");
  const autoAdvance = saved.autoAdvance ?? true;
  return {
    ...window.APP_CONFIG.tts,
    ...saved,
    autoAdvance
  };
}

function persistSettings() {
  localStorage.setItem(
    "reflex_cn_settings",
    JSON.stringify({
      ...state.settings,
      autoAdvance: state.autoAdvance
    })
  );
}

function fillVoiceSettingsForm() {
  elements.ttsProvider.value = state.settings.provider || "browser";
  elements.proxyUrl.value = state.settings.proxyUrl || "";
  elements.voiceId.value = state.settings.voiceId || "";
  elements.modelId.value = state.settings.modelId || "eleven_multilingual_v2";
}

function updateViewTabs() {
  elements.appTabButtons.forEach((button) => {
    const active = button.dataset.view === state.view;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });

  elements.practiceTabPanel.classList.toggle("active", state.view === "practice");
  elements.voiceTabPanel.classList.toggle("active", state.view === "voice");
}

function getDataset() {
  return window.PRACTICE_DATA[state.mode][state.level] || [];
}

function currentQueueKey() {
  return `${state.mode}_${state.level}`;
}

function shuffleArray(items) {
  const cloned = [...items];
  for (let i = cloned.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cloned[i], cloned[j]] = [cloned[j], cloned[i]];
  }
  return cloned;
}

function updateProgress() {
  const total = getDataset().length;
  const current = total ? Math.min(state.currentQueueNumber, total) : 0;
  const unitLabel = state.mode === "vocabulary" ? "từ" : "câu";
  elements.progressText.textContent = `Tiến độ: ${current} / ${total}`;
  elements.totalText.textContent = `Tổng số ${unitLabel}: ${total}`;
}

function getContentLayoutClasses(item) {
  const classes = [];
  const levelNumber = Number(String(state.level).replace(/\D/g, "")) || 0;
  const isHighLevelCommunication = state.mode === "communication" && levelNumber >= 4;

  if (isHighLevelCommunication) {
    classes.push("compact-communication");
  }

  if (!item) {
    return classes;
  }

  const hanziLength = (item.hanzi || "").replace(/\s+/g, "").length;
  const pinyinLength = (item.pinyin || "").replace(/\s+/g, " ").trim().length;
  const meaningLength = (item.meaning || "").trim().length;

  if (hanziLength >= 16 || pinyinLength >= 34 || meaningLength >= 52) {
    classes.push("long-content");
  }

  if (hanziLength >= 24 || pinyinLength >= 52 || meaningLength >= 78) {
    classes.push("extra-long-content");
  }

  return classes;
}

function applyContentLayout(item) {
  if (!elements.practiceStage) {
    return;
  }

  elements.practiceStage.classList.remove("compact-communication", "long-content", "extra-long-content");
  getContentLayoutClasses(item).forEach((className) => {
    elements.practiceStage.classList.add(className);
  });
}

function positionCountdown() {
  if (!elements.practiceStage || !elements.meaningPanel || !elements.countdownWrap) {
    return;
  }

  const stageRect = elements.practiceStage.getBoundingClientRect();
  const panelRect = elements.meaningPanel.getBoundingClientRect();
  const wrapRect = elements.countdownWrap.getBoundingClientRect();

  if (!stageRect.height || !panelRect.height || !wrapRect.height) {
    return;
  }

  const isMobile = window.innerWidth <= 720;
  const targetCenter = stageRect.height * (isMobile ? 0.56 : 0.54);
  const minCenter = (panelRect.bottom - stageRect.top) + (wrapRect.height / 2) + (isMobile ? 22 : 18);
  const maxCenter = stageRect.height - (wrapRect.height / 2) - (isMobile ? 84 : 70);
  const finalCenter = Math.min(maxCenter, Math.max(targetCenter, minCenter));

  elements.countdownWrap.style.top = `${(finalCenter / stageRect.height) * 100}%`;
}


function resetQueue() {
  const total = getDataset().length;
  state.queueKey = currentQueueKey();
  state.queue = shuffleArray(Array.from({ length: total }, (_, index) => index));
  state.queuePos = 0;
  state.currentQueueNumber = 0;
  updateProgress();
}

function ensureQueue({ restart = false } = {}) {
  if (restart || state.queueKey !== currentQueueKey() || state.queue.length !== getDataset().length) {
    resetQueue();
  }
}

function getNextItem({ restart = false } = {}) {
  const data = getDataset();
  if (!data.length) {
    return null;
  }

  ensureQueue({ restart });

  if (state.queuePos >= state.queue.length) {
    resetQueue();
  }

  const itemIndex = state.queue[state.queuePos];
  const item = data[itemIndex];
  state.currentQueueNumber = state.queuePos + 1;
  state.queuePos += 1;
  updateProgress();
  return item;
}

function initLevels() {
  elements.levelGrid.innerHTML = "";
  levels.forEach((level) => {
    const btn = document.createElement("button");
    btn.className = `level-btn${state.level === level ? " active" : ""}`;
    btn.textContent = levelNames[level];
    btn.addEventListener("click", () => {
      state.level = level;
      handleSelectionChange();
    });
    elements.levelGrid.appendChild(btn);
  });
}

function updateModeLevelUI() {
  elements.activeModeLabel.textContent = modeNames[state.mode];
  elements.activeLevelLabel.textContent = levelNames[state.level];

  elements.modeButtons.forEach((button) => {
    const active = button.dataset.mode === state.mode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });

  Array.from(elements.levelGrid.children).forEach((button, index) => {
    button.classList.toggle("active", levels[index] === state.level);
  });

  elements.autoAdvanceBtn.classList.toggle("active", state.autoAdvance);
  elements.autoAdvanceBtn.textContent = `Tự động chuyển: ${state.autoAdvance ? "Bật" : "Tắt"}`;
  updateProgress();
  updateViewTabs();
}

function clearTimers() {
  if (state.countdown) {
    clearInterval(state.countdown);
    state.countdown = null;
  }
  if (state.pauseTimer) {
    clearTimeout(state.pauseTimer);
    state.pauseTimer = null;
  }
  if (state.autoNextTimer) {
    clearTimeout(state.autoNextTimer);
    state.autoNextTimer = null;
  }
  if (state.speechFallbackTimer) {
    clearTimeout(state.speechFallbackTimer);
    state.speechFallbackTimer = null;
  }
}

function stopSpeech() {
  window.speechSynthesis.cancel();
  if (state.audioElement) {
    state.audioElement.pause();
    if (state.audioElement.dataset.url) {
      URL.revokeObjectURL(state.audioElement.dataset.url);
    }
    state.audioElement.src = "";
    state.audioElement = null;
  }
}

function prepareStage() {
  clearTimers();
  stopSpeech();
  state.runToken += 1;
  state.countdownValue = 5;
  elements.countdownNumber.textContent = String(state.countdownValue);
  elements.answerArea.classList.add("hidden");
  elements.countdownWrap.classList.add("hidden");
  elements.countdownWrap.style.top = "";
}

function setStatus(message) {
  elements.statusBar.textContent = message;
}

function resetViewForSelection() {
  prepareStage();
  state.currentItem = null;
  state.currentQueueNumber = 0;
  updateProgress();
  elements.meaningText.textContent = "Bấm Bắt đầu để luyện phản xạ";
  applyContentLayout(null);
  setStatus(`Đã chọn ${modeNames[state.mode]} - ${levelNames[state.level]}`);
}

function handleSelectionChange() {
  resetQueue();
  updateModeLevelUI();
  resetViewForSelection();
}

function startPractice({ restart = false } = {}) {
  const item = getNextItem({ restart });
  if (!item) {
    setStatus("Chưa có dữ liệu cho lựa chọn hiện tại.");
    return;
  }

  prepareStage();
  state.currentItem = item;
  elements.meaningText.textContent = item.meaning;
  elements.hanziText.textContent = item.hanzi;
  elements.pinyinText.textContent = item.pinyin;
  applyContentLayout(item);
  elements.countdownWrap.classList.remove("hidden");
  requestAnimationFrame(positionCountdown);
  setStatus("Hiện nghĩa tiếng Việt trước. Sau 5 giây sẽ hiện Hán tự và pinyin, rồi đọc 2 lần.");

  const runToken = state.runToken;
  state.countdown = window.setInterval(() => {
    if (runToken !== state.runToken) {
      return;
    }

    state.countdownValue -= 1;
    elements.countdownNumber.textContent = String(state.countdownValue);

    if (state.countdownValue <= 0) {
      clearInterval(state.countdown);
      state.countdown = null;
      revealAnswerAndSpeak(runToken, { autoAdvance: state.autoAdvance });
    }
  }, 1000);
}

function revealAnswerAndSpeak(runToken, { autoAdvance = state.autoAdvance } = {}) {
  if (runToken !== state.runToken) {
    return;
  }

  elements.answerArea.classList.remove("hidden");
  elements.countdownWrap.classList.add("hidden");
  setStatus("Đang đọc lần 1 tốc độ 1.0, nghỉ 2 giây, rồi đọc lần 2 tốc độ 0.8.");
  speakCurrentItem({ autoAdvance, runToken });
}

function queueAutoNext(runToken) {
  if (!state.autoAdvance || runToken !== state.runToken) {
    setStatus("Hoàn tất lượt nghe. Bạn có thể bấm Câu tiếp theo hoặc Nghe lại.");
    return;
  }

  setStatus("Đã đọc đủ 2 lần. Đang tự chuyển sang câu tiếp theo...");
  state.autoNextTimer = window.setTimeout(() => {
    if (runToken === state.runToken) {
      startPractice();
    }
  }, 1400);
}

function chooseChineseVoice() {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((voice) => /^(zh|cmn)(-|_)/i.test(voice.lang))
    || voices.find((voice) => /chinese|mandarin|taiwan|hong kong/i.test(voice.name))
    || null;
}

function isIOSDevice() {
  const ua = window.navigator.userAgent || "";
  const platform = window.navigator.platform || "";
  const touchMac = platform === "MacIntel" && window.navigator.maxTouchPoints > 1;
  return /iPad|iPhone|iPod/i.test(ua) || touchMac;
}

function estimateSpeechDurationMs(text, rate = 1) {
  const normalized = String(text || "").trim();
  const chunks = normalized ? normalized.split(/\s+/).filter(Boolean).length : 0;
  const fallbackChunks = Math.max(1, Math.ceil(normalized.length / 2.2));
  const totalChunks = Math.max(chunks, fallbackChunks);
  const chunksPerMinute = Math.max(120, 210 * rate);
  const duration = (totalChunks / chunksPerMinute) * 60 * 1000;
  return Math.max(1800, Math.round(duration + 1200));
}

function setSpeechFallback(callback, timeoutMs) {
  if (state.speechFallbackTimer) {
    clearTimeout(state.speechFallbackTimer);
  }
  state.speechFallbackTimer = window.setTimeout(() => {
    state.speechFallbackTimer = null;
    callback();
  }, timeoutMs);
}

async function unlockAudioForIOS() {
  if (state.audioUnlocked || !isIOSDevice()) {
    return;
  }

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      const context = unlockAudioForIOS._context || new AudioContextClass();
      unlockAudioForIOS._context = context;
      if (context.state === "suspended") {
        await context.resume();
      }
      const buffer = context.createBuffer(1, 1, 22050);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start(0);
    }
  } catch (error) {
    console.debug("AudioContext unlock skipped", error);
  }

  try {
    if (window.speechSynthesis) {
      const primer = new SpeechSynthesisUtterance(" ");
      primer.volume = 0;
      primer.rate = 1;
      primer.pitch = 1;
      primer.lang = "zh-CN";
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(primer);
      window.setTimeout(() => window.speechSynthesis.cancel(), 40);
    }
  } catch (error) {
    console.debug("Speech synthesis unlock skipped", error);
  }

  state.audioUnlocked = true;
}

async function speakCurrentItem({ autoAdvance = state.autoAdvance, runToken = state.runToken } = {}) {
  if (!state.currentItem) {
    return;
  }

  clearTimers();

  try {
    if (state.settings.provider === "proxy" && state.settings.proxyUrl && state.settings.voiceId) {
      await speakWithProxy(state.currentItem.hanzi, { autoAdvance, runToken });
    } else {
      speakWithBrowser(state.currentItem.hanzi, { autoAdvance, runToken });
    }
  } catch (error) {
    console.error(error);
    setStatus("Không phát được giọng ElevenLabs, đã chuyển sang giọng trình duyệt.");
    speakWithBrowser(state.currentItem.hanzi, { autoAdvance, runToken });
  }
}

function speakWithBrowser(text, { autoAdvance, runToken }) {
  stopSpeech();

  const voice = chooseChineseVoice();
  const utterance1 = new SpeechSynthesisUtterance(text);
  utterance1.lang = "zh-CN";
  utterance1.rate = 1;
  utterance1.pitch = 1;
  if (voice) {
    utterance1.voice = voice;
  }

  const utterance2 = new SpeechSynthesisUtterance(text);
  utterance2.lang = "zh-CN";
  utterance2.rate = 0.8;
  utterance2.pitch = 1;
  if (voice) {
    utterance2.voice = voice;
  }

  let firstPassHandled = false;
  let secondPassHandled = false;

  const finishSecondPass = () => {
    if (secondPassHandled || runToken !== state.runToken) {
      return;
    }
    secondPassHandled = true;
    if (state.speechFallbackTimer) {
      clearTimeout(state.speechFallbackTimer);
      state.speechFallbackTimer = null;
    }
    if (autoAdvance) {
      queueAutoNext(runToken);
    } else {
      setStatus("Hoàn tất lượt nghe. Bạn có thể bấm Câu tiếp theo hoặc Nghe lại.");
    }
  };

  const beginSecondPass = () => {
    if (runToken !== state.runToken) {
      return;
    }
    setStatus("Đang đọc lần 2 với tốc độ 0.8.");
    utterance2.onend = finishSecondPass;
    utterance2.onerror = finishSecondPass;
    setSpeechFallback(finishSecondPass, estimateSpeechDurationMs(text, 0.8) + 900);
    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance2);
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch (error) {
      console.warn("Second browser TTS pass failed", error);
      finishSecondPass();
    }
  };

  const finishFirstPass = () => {
    if (firstPassHandled || runToken !== state.runToken) {
      return;
    }
    firstPassHandled = true;
    if (state.speechFallbackTimer) {
      clearTimeout(state.speechFallbackTimer);
      state.speechFallbackTimer = null;
    }
    setStatus("Nghỉ 2 giây trước lần đọc thứ hai.");
    state.pauseTimer = window.setTimeout(beginSecondPass, 2000);
  };

  utterance1.onend = finishFirstPass;
  utterance1.onerror = finishFirstPass;

  setStatus("Đang đọc lần 1 với tốc độ 1.0.");
  setSpeechFallback(finishFirstPass, estimateSpeechDurationMs(text, 1) + 900);
  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance1);
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  } catch (error) {
    console.warn("First browser TTS pass failed", error);
    finishFirstPass();
  }
}

async function speakWithProxy(text, { autoAdvance, runToken }) {
  stopSpeech();
  setStatus("Đang lấy âm thanh từ ElevenLabs...");

  const response = await fetch(state.settings.proxyUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      text,
      voiceId: state.settings.voiceId,
      modelId: state.settings.modelId || "eleven_multilingual_v2",
      languageCode: "zh"
    })
  });

  if (!response.ok) {
    throw new Error(`TTS proxy error: ${response.status}`);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.preload = "auto";
  audio.preservesPitch = true;
  audio.dataset.url = url;
  state.audioElement = audio;

  audio.onended = () => {
    if (runToken !== state.runToken) {
      return;
    }

    if (audio.dataset.round === "1") {
      setStatus("Nghỉ 2 giây trước lần đọc thứ hai.");
      state.pauseTimer = window.setTimeout(() => {
        if (runToken !== state.runToken) {
          return;
        }
        audio.currentTime = 0;
        audio.playbackRate = 0.8;
        audio.dataset.round = "2";
        setStatus("Đang đọc lần 2 với tốc độ 0.8.");
        audio.play();
      }, 2000);
    } else if (autoAdvance) {
      queueAutoNext(runToken);
    } else {
      setStatus("Hoàn tất lượt nghe. Bạn có thể bấm Câu tiếp theo hoặc Nghe lại.");
    }
  };

  audio.dataset.round = "1";
  audio.playbackRate = 1;
  setStatus("Đang đọc lần 1 với tốc độ 1.0.");
  await audio.play();
}

function saveVoiceSettings() {
  state.settings = {
    provider: elements.ttsProvider.value,
    proxyUrl: elements.proxyUrl.value.trim(),
    voiceId: elements.voiceId.value.trim(),
    modelId: elements.modelId.value.trim() || "eleven_multilingual_v2",
    autoAdvance: state.autoAdvance
  };
  persistSettings();
  fillVoiceSettingsForm();
  setStatus("Đã lưu thiết lập giọng đọc ở tab riêng.");
}

function bindEvents() {
  elements.appTabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.view = button.dataset.view;
      updateViewTabs();
      fillVoiceSettingsForm();
      if (state.view === "voice") {
        setStatus("Bạn đang ở tab thiết lập giọng đọc.");
      } else {
        setStatus(`Đã chuyển về tab luyện tập - ${modeNames[state.mode]}.`);
      }
    });
  });

  elements.modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.mode = button.dataset.mode;
      handleSelectionChange();
    });
  });

  elements.startBtn.addEventListener("click", async () => {
    await unlockAudioForIOS();
    startPractice({ restart: true });
  });

  elements.nextBtn.addEventListener("click", async () => {
    await unlockAudioForIOS();
    startPractice();
  });

  elements.shuffleBtn.addEventListener("click", async () => {
    await unlockAudioForIOS();
    resetQueue();
    startPractice();
    setStatus("Đã đổi thứ tự ngẫu nhiên.");
  });

  elements.repeatBtn.addEventListener("click", async () => {
    await unlockAudioForIOS();
    if (!state.currentItem) {
      setStatus("Hãy bắt đầu một lượt luyện trước.");
      return;
    }
    clearTimers();
    elements.answerArea.classList.remove("hidden");
    elements.countdownWrap.classList.add("hidden");
    state.runToken += 1;
    speakCurrentItem({ autoAdvance: false, runToken: state.runToken });
  });

  elements.autoAdvanceBtn.addEventListener("click", () => {
    state.autoAdvance = !state.autoAdvance;
    persistSettings();
    updateModeLevelUI();
    setStatus(state.autoAdvance ? "Đã bật tự động chuyển câu." : "Đã tắt tự động chuyển câu.");
  });

  elements.saveVoiceSettings.addEventListener("click", saveVoiceSettings);
}

function init() {
  state.autoAdvance = state.settings.autoAdvance ?? true;
  fillVoiceSettingsForm();
  initLevels();
  resetQueue();
  updateModeLevelUI();
  resetViewForSelection();
  bindEvents();
  window.addEventListener("resize", () => {
    if (!elements.countdownWrap.classList.contains("hidden")) {
      requestAnimationFrame(positionCountdown);
    }
  });

  if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = chooseChineseVoice;
  }
}

init();
