(() => {
  const TIMER_DURATION_SECONDS = 300; // 5 minutes

  const state = {
    data: null,
    storageKey: "ibc-review-default",
    activeMode: "live", // 'live' | 'all'
    currentIndex: 0,
    discussed: new Set(),
    revealedSpoilers: new Set(),
    expandedFollowUps: new Set(),
    timers: new Map(), // questionNumber -> { remaining, running, ended, intervalId }
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatTimer(seconds) {
    const m = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  function loadPersistedState() {
    try {
      const raw = localStorage.getItem(state.storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.discussedSlides)
          ? parsed.discussedSlides
          : [];
      state.discussed = new Set(
        list.filter((n) => Number.isInteger(n) && n >= 1),
      );
    } catch {
      // Ignore storage access errors
    }
  }

  function persistState() {
    try {
      localStorage.setItem(
        state.storageKey,
        JSON.stringify({
          discussedSlides: Array.from(state.discussed).sort((a, b) => a - b),
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  function applyTheme(theme) {
    if (!theme) return;
    const root = document.documentElement.style;
    if (theme.from) root.setProperty("--theme-from", theme.from);
    if (theme.to) root.setProperty("--theme-to", theme.to);
    if (theme.text) root.setProperty("--theme-text", theme.text);
    if (theme.buttonText) root.setProperty("--theme-btn-text", theme.buttonText);
  }

  function getOrCreateTimer(questionNumber) {
    if (!state.timers.has(questionNumber)) {
      state.timers.set(questionNumber, {
        remaining: TIMER_DURATION_SECONDS,
        running: false,
        paused: false,
        ended: false,
        intervalId: null,
      });
    }
    return state.timers.get(questionNumber);
  }

  function pauseAllTimersExcept(activeNumber) {
    for (const [num, timer] of state.timers.entries()) {
      if (num !== activeNumber && timer.running) {
        clearInterval(timer.intervalId);
        timer.intervalId = null;
        timer.running = false;
        timer.paused = true;
      }
    }
  }

  function syncTimerUi(questionNumber) {
    const btn = document.getElementById("cardTimerBtn");
    if (!btn || Number(btn.dataset.qnum) !== questionNumber) return;
    const display = btn.querySelector(".timer-display");
    const timer = getOrCreateTimer(questionNumber);

    btn.classList.remove("timer-running", "timer-paused", "timer-ended");
    if (timer.ended) {
      btn.classList.add("timer-ended");
      display.textContent = "00:00 (Time's up)";
    } else {
      if (timer.running) btn.classList.add("timer-running");
      else if (timer.paused) btn.classList.add("timer-paused");
      display.textContent = formatTimer(timer.remaining);
    }
  }

  function toggleTimer(questionNumber) {
    const timer = getOrCreateTimer(questionNumber);

    if (timer.ended || timer.remaining <= 0) {
      timer.remaining = TIMER_DURATION_SECONDS;
      timer.ended = false;
      timer.paused = false;
      timer.running = false;
      syncTimerUi(questionNumber);
      return;
    }

    if (timer.running) {
      clearInterval(timer.intervalId);
      timer.intervalId = null;
      timer.running = false;
      timer.paused = true;
      syncTimerUi(questionNumber);
      return;
    }

    pauseAllTimersExcept(questionNumber);
    timer.running = true;
    timer.paused = false;
    timer.ended = false;
    syncTimerUi(questionNumber);

    timer.intervalId = setInterval(() => {
      timer.remaining--;
      if (timer.remaining <= 0) {
        timer.remaining = 0;
        clearInterval(timer.intervalId);
        timer.intervalId = null;
        timer.running = false;
        timer.paused = false;
        timer.ended = true;
      }
      syncTimerUi(questionNumber);
    }, 1000);
  }

  function hydrateHero(book) {
    const titleEl = document.getElementById("heroTitle");
    const authorEl = document.getElementById("heroAuthor");
    const translatorEl = document.getElementById("heroTranslator");
    const synopsisEl = document.getElementById("heroSynopsis");
    const pullQuoteEl = document.getElementById("heroPullQuote");
    const coverImg = document.getElementById("heroCoverImg");
    const fallbackTitle = document.getElementById("heroCoverFallbackTitle");
    const fallbackAuthor = document.getElementById("heroCoverFallbackAuthor");
    const tagsEl = document.getElementById("heroTags");

    if (titleEl) titleEl.textContent = book.title;
    if (authorEl) authorEl.textContent = book.author;

    if (translatorEl) {
      if (book.translator) {
        translatorEl.textContent = `Translated by ${book.translator}`;
        translatorEl.classList.remove("hidden");
      } else {
        translatorEl.classList.add("hidden");
      }
    }

    if (synopsisEl && Array.isArray(book.synopsis)) {
      synopsisEl.innerHTML = book.synopsis
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("");
    }

    if (pullQuoteEl) {
      if (book.pullQuote) {
        pullQuoteEl.textContent = book.pullQuote;
        pullQuoteEl.classList.remove("hidden");
      } else {
        pullQuoteEl.classList.add("hidden");
      }
    }

    if (fallbackTitle) fallbackTitle.textContent = book.title;
    if (fallbackAuthor) fallbackAuthor.textContent = book.author;

    if (coverImg) {
      coverImg.src = book.cover || "./book_photo.jpg";
      coverImg.alt = book.coverAlt || `${book.title} Cover`;
      coverImg.onerror = () => {
        coverImg.style.display = "none";
      };
    }

    if (tagsEl && Array.isArray(book.tags)) {
      tagsEl.innerHTML = book.tags
        .map(
          (tag) =>
            `<span class="bg-white/15 backdrop-blur-xl border border-white/15 rounded-full px-3.5 py-1 text-white/90 text-xs font-medium">${escapeHtml(tag)}</span>`,
        )
        .join("");
    }
  }

  function renderDeckTabs() {
    const total = state.data.questions.length;
    const liveTab = document.querySelector('.deck-tab[data-mode="live"]');
    const allTab = document.querySelector('.deck-tab[data-mode="all"]');

    if (liveTab) liveTab.textContent = `Live Session (${total} Cards)`;
    if (allTab) allTab.textContent = `All Questions (${total})`;

    document.querySelectorAll(".deck-tab").forEach((tab) => {
      const isActive = tab.dataset.mode === state.activeMode;
      tab.setAttribute("aria-selected", String(isActive));
      tab.className = `deck-tab px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
        isActive
          ? "bg-white text-gray-900 shadow-md"
          : "text-white/80 hover:text-white hover:bg-white/10"
      }`;
    });

    const panelLive = document.getElementById("panelLive");
    const panelAll = document.getElementById("panelAll");
    if (panelLive) panelLive.classList.toggle("hidden", state.activeMode !== "live");
    if (panelAll) panelAll.classList.toggle("hidden", state.activeMode !== "all");
  }

  function renderLiveCard(animate = false) {
    const mount = document.getElementById("liveCardMount");
    if (!mount) return;

    const questions = state.data.questions;
    const total = questions.length;
    const q = questions[state.currentIndex];
    const qNum = q.number || state.currentIndex + 1;
    const progressPct = Math.round(((state.currentIndex + 1) / total) * 100);

    const isDiscussed = state.discussed.has(qNum);
    const isSpoilerHidden = q.isSpoiler && !state.revealedSpoilers.has(qNum);
    const hasFollowUps =
      Array.isArray(q.backupFollowUps) && q.backupFollowUps.length > 0;
    const isFollowUpsOpen = state.expandedFollowUps.has(qNum);

    const timer = getOrCreateTimer(qNum);
    const timerStateClass = timer.ended
      ? "timer-ended"
      : timer.running
        ? "timer-running"
        : timer.paused
          ? "timer-paused"
          : "";
    const timerText = timer.ended
      ? "00:00 (Time's up)"
      : formatTimer(timer.remaining);

    const sourceHtml = q.source
      ? `<div class="mb-3.5"><span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-700 border border-gray-200">${escapeHtml(q.source)}</span></div>`
      : "";

    const spoilerOverlayHtml = isSpoilerHidden
      ? `
        <div class="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 text-center bg-white/60 backdrop-blur-[2px] rounded-2xl">
          <p class="text-xs sm:text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-3.5 py-2 rounded-xl mb-3 max-w-[420px]">
            ${escapeHtml(q.spoilerText || "Contains plot spoilers.")}
          </p>
          <button
            type="button"
            id="revealSpoilerBtn"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gray-900 hover:bg-gray-800 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer"
          >
            Reveal Spoiler
          </button>
        </div>
      `
      : "";

    const followUpsToggleHtml = hasFollowUps
      ? `
        <button
          type="button"
          id="toggleFollowUpsBtn"
          aria-expanded="${isFollowUpsOpen}"
          class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200/80 px-3.5 py-2 rounded-full transition-colors cursor-pointer"
        >
          <span>Backup follow-ups (${q.backupFollowUps.length})</span>
          <svg class="w-4 h-4 transition-transform duration-200 ${isFollowUpsOpen ? "rotate-180" : ""}" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      `
      : "";

    const followUpsDrawerHtml =
      hasFollowUps && isFollowUpsOpen
        ? `
          <div class="mt-5 rounded-2xl border border-gray-200 bg-gray-50 p-4 sm:p-5 animate-soft-fade">
            <p class="text-[11px] font-black uppercase tracking-wider text-gray-500 mb-3">
              Backup Follow-Up Prompts
            </p>
            <ul class="space-y-2.5">
              ${q.backupFollowUps
                .map(
                  (prompt, i) => `
                    <li class="flex items-start gap-2.5 text-sm text-gray-700 leading-relaxed">
                      <span class="inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold shrink-0 mt-0.5 bg-gray-200 text-gray-700">
                        ${i + 1}
                      </span>
                      <span>${escapeHtml(prompt)}</span>
                    </li>
                  `,
                )
                .join("")}
            </ul>
          </div>
        `
        : "";

    mount.innerHTML = `
      <article class="bg-white text-gray-900 rounded-[1.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.3)] overflow-hidden ${animate ? "animate-soft-fade" : ""}">
        <div class="h-1.5 w-full bg-gray-100">
          <div
            class="h-full review-theme-progress transition-all duration-300"
            style="width: ${progressPct}%"
          ></div>
        </div>

        <div class="p-6 sm:p-8 md:p-10">
          <div class="flex items-center justify-between gap-3 flex-wrap mb-5">
            <div class="flex items-center gap-2.5 flex-wrap">
              <span class="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold shadow-sm review-theme-bg">
                Question ${pad2(qNum)}
              </span>
              <button
                type="button"
                id="cardTimerBtn"
                data-qnum="${qNum}"
                class="question-timer ${timerStateClass}"
                aria-label="Start or pause 5 minute timer"
                title="Click to start / pause 5-minute timer"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
                <span class="timer-display tabular-nums">${timerText}</span>
              </button>
            </div>
            <span class="text-sm font-bold tracking-wider text-gray-400 tabular-nums">
              ${pad2(state.currentIndex + 1)} / ${pad2(total)}
            </span>
          </div>

          ${sourceHtml}

          <div class="relative ${isSpoilerHidden ? "min-h-[140px] flex items-center" : ""}">
            <p class="whitespace-pre-line text-lg sm:text-xl md:text-[1.35rem] font-bold text-gray-800 leading-snug transition-all duration-300 ${
              isSpoilerHidden ? "blur-md select-none pointer-events-none opacity-60" : ""
            }">${escapeHtml(q.prompt)}</p>
            ${spoilerOverlayHtml}
          </div>

          <div class="mt-7 pt-5 border-t border-gray-100 flex items-center justify-between flex-wrap gap-3">
            <button
              type="button"
              id="toggleDiscussedBtn"
              role="checkbox"
              aria-checked="${isDiscussed}"
              class="inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                isDiscussed
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                  : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }"
            >
              <span class="inline-flex items-center justify-center w-4 h-4 rounded-full border ${
                isDiscussed
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "border-gray-400 bg-white"
              } text-[10px]">
                ${isDiscussed ? "✓" : ""}
              </span>
              <span>${isDiscussed ? "Discussed" : "Mark as discussed"}</span>
            </button>

            ${followUpsToggleHtml}
          </div>

          ${followUpsDrawerHtml}
        </div>
      </article>
    `;

    const timerBtn = document.getElementById("cardTimerBtn");
    if (timerBtn) {
      timerBtn.addEventListener("click", () => toggleTimer(qNum));
    }

    const revealBtn = document.getElementById("revealSpoilerBtn");
    if (revealBtn) {
      revealBtn.addEventListener("click", () => {
        state.revealedSpoilers.add(qNum);
        renderLiveCard(false);
        renderAllQuestions();
      });
    }

    const discussedBtn = document.getElementById("toggleDiscussedBtn");
    if (discussedBtn) {
      discussedBtn.addEventListener("click", () => {
        if (state.discussed.has(qNum)) state.discussed.delete(qNum);
        else state.discussed.add(qNum);
        persistState();
        renderLiveCard(false);
        renderLiveControls();
        renderAllQuestions();
      });
    }

    const followUpsBtn = document.getElementById("toggleFollowUpsBtn");
    if (followUpsBtn) {
      followUpsBtn.addEventListener("click", () => {
        if (state.expandedFollowUps.has(qNum)) state.expandedFollowUps.delete(qNum);
        else state.expandedFollowUps.add(qNum);
        renderLiveCard(false);
      });
    }
  }

  function renderLiveControls() {
    const prevBtn = document.getElementById("prevBtn");
    const nextBtn = document.getElementById("nextBtn");
    const indicator = document.getElementById("progressIndicator");
    const total = state.data.questions.length;

    if (prevBtn) prevBtn.disabled = state.currentIndex === 0;
    if (nextBtn) {
      if (state.currentIndex === total - 1) {
        nextBtn.innerHTML = "&#x21bb;";
        nextBtn.setAttribute("aria-label", "Restart from question 1");
      } else {
        nextBtn.innerHTML = "→";
        nextBtn.setAttribute("aria-label", "Next question");
      }
    }

    if (indicator) {
      indicator.textContent = `${pad2(state.currentIndex + 1)} / ${pad2(total)} · ${state.discussed.size} of ${total} discussed`;
    }
  }

  function renderAllQuestions() {
    const mount = document.getElementById("allQuestionsMount");
    if (!mount) return;

    const questions = state.data.questions;
    mount.innerHTML = `
      <div class="bg-white/95 backdrop-blur-md text-gray-900 rounded-2xl shadow-xl overflow-hidden divide-y divide-gray-100">
        ${questions
          .map((q, idx) => {
            const qNum = q.number || idx + 1;
            const isDiscussed = state.discussed.has(qNum);
            const isSpoilerHidden =
              q.isSpoiler && !state.revealedSpoilers.has(qNum);

            return `
              <div class="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 hover:bg-gray-50/70 transition-colors">
                <span class="inline-flex items-center justify-center w-8 h-8 rounded-full text-xs font-black shrink-0 shadow-xs review-theme-bg tabular-nums">
                  ${pad2(qNum)}
                </span>

                <div class="flex-1 min-w-0">
                  ${
                    q.source
                      ? `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700 border border-gray-200 mb-2">${escapeHtml(q.source)}</span>`
                      : ""
                  }
                  ${
                    isSpoilerHidden
                      ? `
                        <div class="relative rounded-xl bg-amber-50/50 border border-amber-200/70 p-3 min-h-[64px] flex items-center">
                          <p class="text-sm sm:text-base text-gray-800 leading-relaxed blur-sm select-none pointer-events-none opacity-65">${escapeHtml(q.prompt)}</p>
                          <div class="absolute inset-0 flex items-center justify-center p-2">
                            <button type="button" data-bank-reveal="${qNum}" class="px-3.5 py-1.5 rounded-full bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold shadow-md cursor-pointer">
                              Reveal Spoiler
                            </button>
                          </div>
                        </div>
                      `
                      : `<p class="text-sm sm:text-base text-gray-800 font-medium leading-relaxed whitespace-pre-line">${escapeHtml(q.prompt)}</p>`
                  }

                  <div class="mt-3 flex items-center gap-2.5 flex-wrap">
                    <button
                      type="button"
                      data-bank-discussed="${qNum}"
                      class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                        isDiscussed
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                          : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                      }"
                    >
                      <span>${isDiscussed ? "✓ Discussed" : "Mark discussed"}</span>
                    </button>
                    <button
                      type="button"
                      data-jump-index="${idx}"
                      class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200/80 transition-colors cursor-pointer"
                    >
                      Open in Live →
                    </button>
                  </div>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;

    mount.querySelectorAll("[data-bank-discussed]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qNum = Number(btn.dataset.bankDiscussed);
        if (state.discussed.has(qNum)) state.discussed.delete(qNum);
        else state.discussed.add(qNum);
        persistState();
        renderAllQuestions();
        renderLiveCard(false);
        renderLiveControls();
      });
    });

    mount.querySelectorAll("[data-bank-reveal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.revealedSpoilers.add(Number(btn.dataset.bankReveal));
        renderAllQuestions();
        renderLiveCard(false);
      });
    });

    mount.querySelectorAll("[data-jump-index]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.jumpIndex);
        if (!Number.isNaN(idx)) {
          state.activeMode = "live";
          renderDeckTabs();
          goToSlide(idx);
        }
      });
    });
  }

  function goToSlide(index) {
    const total = state.data.questions.length;
    state.currentIndex = Math.max(0, Math.min(total - 1, index));
    renderLiveCard(true);
    renderLiveControls();
  }

  function bindEvents() {
    document.querySelectorAll(".deck-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const mode = tab.dataset.mode;
        if (mode && mode !== state.activeMode) {
          state.activeMode = mode;
          renderDeckTabs();
        }
      });
    });

    const prevBtn = document.getElementById("prevBtn");
    const nextBtn = document.getElementById("nextBtn");

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (state.currentIndex > 0) {
          goToSlide(state.currentIndex - 1);
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        const total = state.data.questions.length;
        if (state.currentIndex === total - 1) goToSlide(0);
        else goToSlide(state.currentIndex + 1);
      });
    }

    document.addEventListener("keydown", (e) => {
      if (state.activeMode !== "live") return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowLeft" && state.currentIndex > 0) {
        e.preventDefault();
        goToSlide(state.currentIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const total = state.data.questions.length;
        if (state.currentIndex === total - 1) goToSlide(0);
        else goToSlide(state.currentIndex + 1);
      }
    });
  }

  async function init() {
    const jsonUrl = document.body?.dataset?.reviewJson;
    if (!jsonUrl) return;

    try {
      const res = await fetch(jsonUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
    } catch (err) {
      console.error("Failed to load review JSON:", err);
      const panelLive = document.getElementById("panelLive");
      const errorBox = document.getElementById("loadErrorBox");
      if (panelLive) panelLive.classList.add("hidden");
      if (errorBox) errorBox.classList.remove("hidden");
      return;
    }

    const slug = state.data.session?.slug || "book";
    state.storageKey = `ibc-review-${slug}`;
    loadPersistedState();

    applyTheme(state.data.session?.theme);
    if (state.data.book) hydrateHero(state.data.book);

    renderDeckTabs();
    renderLiveCard(false);
    renderLiveControls();
    renderAllQuestions();
    bindEvents();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
