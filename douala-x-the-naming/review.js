(() => {
  const STORAGE_KEY = "ibc-review-douala-x-the-naming";
  const DATA_URL = "./douala-x-the-naming-review.json";

  const BOOK_MEDIA = {
    douala: {
      coverSrc: "./douala.jpg",
      fallbackGradient: "from-[#d97706] to-[#9a3412]",
    },
    "the-naming": {
      coverSrc: "./ohaeto-the-naming.jpg",
      fallbackGradient: "from-[#2563eb] to-[#1e3a8a]",
    },
  };

  const state = {
    data: null,
    activeBookId: "douala",
    activeMode: "live", // 'live' | 'douala-bank' | 'naming-bank'
    doualaBankView: "byLevel", // 'byLevel' | 'byTheme'
    currentSlideIndex: 0,
    discussedSlides: new Set(),
    revealedLiveSpoilers: new Set(),
    revealedBankSpoilers: new Set(),
    expandedFollowUps: new Set(),
    openAccordions: new Set(["douala-level-1", "d-t1", "naming-level-1"]),
    modalOpen: false,
    activeModalTab: "poems", // 'poems' | 'glossary'
  };

  // DOM Elements
  const els = {
    bgLayerDouala: document.getElementById("bgLayerDouala"),
    bgLayerNaming: document.getElementById("bgLayerNaming"),
    heroBookTabs: document.getElementById("heroBookTabs"),
    heroTextColumn: document.getElementById("heroTextColumn"),
    heroTitle: document.getElementById("heroTitle"),
    heroAuthor: document.getElementById("heroAuthor"),
    heroTranslator: document.getElementById("heroTranslator"),
    heroHook: document.getElementById("heroHook"),
    heroSynopsis: document.getElementById("heroSynopsis"),
    heroCoverFrame: document.getElementById("heroCoverFrame"),
    heroCoverImg: document.getElementById("heroCoverImg"),
    heroCoverFallbackTitle: document.getElementById("heroCoverFallbackTitle"),
    heroCoverFallbackAuthor: document.getElementById("heroCoverFallbackAuthor"),
    heroTags: document.getElementById("heroTags"),

    deckTabs: document.querySelectorAll(".deck-tab"),
    panelLive: document.getElementById("panelLive"),
    panelDoualaBank: document.getElementById("panelDoualaBank"),
    panelNamingBank: document.getElementById("panelNamingBank"),
    pacingBar: document.getElementById("pacingBar"),
    liveCardMount: document.getElementById("liveCardMount"),
    prevBtn: document.getElementById("prevBtn"),
    nextBtn: document.getElementById("nextBtn"),
    progressIndicator: document.getElementById("progressIndicator"),

    doualaSubtabs: document.querySelectorAll(".douala-subtab"),
    doualaBankMount: document.getElementById("doualaBankMount"),
    namingBankMount: document.getElementById("namingBankMount"),

    openCompanionBtn: document.getElementById("openCompanionBtn"),
    closeCompanionBtn: document.getElementById("closeCompanionBtn"),
    companionModal: document.getElementById("companionModal"),
    companionModalBody: document.getElementById("companionModalBody"),
    modalTabs: document.querySelectorAll(".modal-tab"),
    loadErrorBox: document.getElementById("loadErrorBox"),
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

  function loadPersistedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.discussedSlides)
          ? parsed.discussedSlides
          : [];
      state.discussedSlides = new Set(
        list.filter((n) => Number.isInteger(n) && n >= 1),
      );
    } catch {
      // Ignore storage access/parse errors
    }
  }

  function persistState() {
    try {
      const payload = {
        discussedSlides: Array.from(state.discussedSlides).sort((a, b) => a - b),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }

  function getScopeAccent(bookScope) {
    if (bookScope === "the-naming") {
      return {
        pill: "bg-gradient-to-br from-[#2563eb] to-[#1d4ed8] text-white",
        progress: "bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8]",
        drawer: "bg-blue-50/75 border-blue-200/70",
        drawerBadge: "bg-blue-100 text-blue-800",
      };
    }
    if (bookScope === "both") {
      return {
        pill: "bg-gradient-to-br from-[#d97706] to-[#b45309] text-white",
        progress: "bg-gradient-to-r from-[#f59e0b] to-[#c2410c]",
        drawer: "bg-amber-50/75 border-amber-200/70",
        drawerBadge: "bg-amber-100 text-amber-800",
      };
    }
    return {
      pill: "bg-gradient-to-br from-[#d97706] to-[#9a3412] text-white",
      progress: "bg-gradient-to-r from-[#ea580c] to-[#b45309]",
      drawer: "bg-orange-50/75 border-orange-200/70",
      drawerBadge: "bg-orange-100 text-orange-800",
    };
  }

  // ============================================
  // A. Tabbed Dual-Book Hero
  // ============================================
  function renderHeroTabs() {
    const books = state.data.books;
    els.heroBookTabs.innerHTML = books
      .map((book) => {
        const isActive = book.id === state.activeBookId;
        return `
          <button
            type="button"
            role="tab"
            aria-selected="${isActive}"
            data-book-id="${escapeHtml(book.id)}"
            class="hero-book-tab px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
              isActive
                ? "bg-white text-gray-900 shadow-md"
                : "text-white/80 hover:text-white hover:bg-white/10"
            }"
          >
            ${escapeHtml(book.tabLabel)}
          </button>
        `;
      })
      .join("");

    els.heroBookTabs.querySelectorAll(".hero-book-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.bookId;
        if (id && id !== state.activeBookId) {
          state.activeBookId = id;
          renderHeroTabs();
          renderHeroContent(true);
        }
      });
    });
  }

  function renderHeroContent(animate = false) {
    const book =
      state.data.books.find((b) => b.id === state.activeBookId) ||
      state.data.books[0];
    const media = BOOK_MEDIA[book.id] || BOOK_MEDIA.douala;

    // Cross-fade background layers
    if (book.id === "the-naming") {
      els.bgLayerDouala.classList.replace("opacity-100", "opacity-0");
      els.bgLayerNaming.classList.replace("opacity-0", "opacity-100");
    } else {
      els.bgLayerDouala.classList.replace("opacity-0", "opacity-100");
      els.bgLayerNaming.classList.replace("opacity-100", "opacity-0");
    }

    if (animate) {
      els.heroTextColumn.classList.remove("animate-soft-fade");
      void els.heroTextColumn.offsetWidth;
      els.heroTextColumn.classList.add("animate-soft-fade");
    }

    els.heroTitle.textContent = book.title;
    els.heroAuthor.textContent = book.author;

    if (book.translator) {
      els.heroTranslator.textContent = `Translated by ${book.translator}`;
      els.heroTranslator.classList.remove("opacity-0");
    } else {
      els.heroTranslator.textContent = "\u00A0";
      els.heroTranslator.classList.add("opacity-0");
    }

    els.heroHook.textContent = book.hook;
    els.heroSynopsis.innerHTML = book.synopsis
      .map((para) => `<p>${escapeHtml(para)}</p>`)
      .join("");

    // Cover image + fallback
    els.heroCoverFallbackTitle.textContent = book.title;
    els.heroCoverFallbackAuthor.textContent = book.author;
    els.heroCoverFrame.className = `w-full max-w-[330px] sm:max-w-[350px] aspect-[2/3] max-h-[500px] rounded-[20px] my-2 md:my-6 mx-auto relative overflow-hidden shadow-[0_25px_50px_-12px_rgba(0,0,0,0.45)] bg-gradient-to-br ${media.fallbackGradient} flex items-center justify-center transition-transform duration-500 ease-in-out hover:scale-[1.03]`;

    els.heroCoverImg.style.display = "block";
    els.heroCoverImg.src = media.coverSrc;
    els.heroCoverImg.alt = book.coverAlt || `${book.title} Cover`;
    els.heroCoverImg.onerror = () => {
      els.heroCoverImg.style.display = "none";
    };

    els.heroTags.innerHTML = book.tags
      .map(
        (tag) =>
          `<span class="bg-white/15 backdrop-blur-xl border border-white/15 rounded-full px-3.5 py-1 text-white/90 text-xs font-medium">${escapeHtml(tag)}</span>`,
      )
      .join("");
  }

  // ============================================
  // B. Companion Guide Modal (Glossary & Poems)
  // ============================================
  function openModal() {
    state.modalOpen = true;
    els.companionModal.classList.remove("hidden");
    els.companionModal.classList.add("flex");
    document.body.style.overflow = "hidden";
    renderModalTabs();
    renderModalBody();
    els.closeCompanionBtn.focus();
  }

  function closeModal() {
    if (!state.modalOpen) return;
    state.modalOpen = false;
    els.companionModal.classList.add("hidden");
    els.companionModal.classList.remove("flex");
    document.body.style.overflow = "";
    els.openCompanionBtn.focus();
  }

  function renderModalTabs() {
    els.modalTabs.forEach((tab) => {
      const isActive = tab.dataset.modalTab === state.activeModalTab;
      tab.setAttribute("aria-selected", String(isActive));
      tab.className = `modal-tab px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
        isActive
          ? "bg-gray-900 text-white shadow-sm"
          : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-100 hover:text-gray-900"
      }`;
    });
  }

  function renderModalBody() {
    const guide = state.data.companionGuide;
    if (state.activeModalTab === "poems") {
      const sectionColors = {
        "Our Fathers' Fathers": "bg-amber-100 text-amber-800 border-amber-200",
        Worries: "bg-rose-100 text-rose-800 border-rose-200",
        "Dear Hope": "bg-blue-100 text-blue-800 border-blue-200",
      };

      els.companionModalBody.innerHTML = `
        <div class="space-y-3">
          ${guide.anchorPoems
            .map((poem, idx) => {
              const badgeStyle =
                sectionColors[poem.section] ||
                "bg-gray-100 text-gray-700 border-gray-200";
              return `
                <article class="p-4 rounded-2xl border border-gray-100 bg-gray-50/70 hover:bg-gray-50 transition-colors">
                  <div class="flex items-start justify-between gap-3 flex-wrap mb-1.5">
                    <h4 class="font-bold text-gray-900 text-base leading-snug">
                      <span class="text-gray-400 font-semibold mr-1.5">${pad2(idx + 1)}.</span>${escapeHtml(poem.title)}
                    </h4>
                    <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle} shrink-0">
                      ${escapeHtml(poem.section)}
                    </span>
                  </div>
                  <p class="text-sm text-gray-600 leading-relaxed">${escapeHtml(poem.note)}</p>
                </article>
              `;
            })
            .join("")}
        </div>
      `;
      return;
    }

    // Glossary tab: two-column on md+, stacked on mobile
    const renderGlossaryList = (items, accentClass) =>
      items
        .map(
          (entry) => `
            <div class="py-3 border-b border-gray-100 last:border-b-0">
              <dt class="font-bold text-sm ${accentClass}">${escapeHtml(entry.term)}</dt>
              <dd class="text-sm text-gray-600 mt-0.5 leading-relaxed">${escapeHtml(entry.meaning)}</dd>
            </div>
          `,
        )
        .join("");

    els.companionModalBody.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section class="rounded-2xl border border-orange-100 bg-orange-50/40 p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2 pb-3 mb-1 border-b border-orange-200/60">
            <h4 class="font-black text-base text-gray-900">Camfranglais</h4>
            <span class="text-[11px] font-bold uppercase tracking-wider text-orange-700 bg-orange-100 px-2.5 py-0.5 rounded-full">
              Douala
            </span>
          </div>
          <dl>
            ${renderGlossaryList(guide.glossary.camfranglais, "text-orange-900")}
          </dl>
        </section>

        <section class="rounded-2xl border border-blue-100 bg-blue-50/40 p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2 pb-3 mb-1 border-b border-blue-200/60">
            <h4 class="font-black text-base text-gray-900">Igbo &amp; Pidgin</h4>
            <span class="text-[11px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
              The Naming
            </span>
          </div>
          <dl>
            ${renderGlossaryList(guide.glossary.igboAndPidgin, "text-blue-900")}
          </dl>
        </section>
      </div>
    `;
  }

  // ============================================
  // C. Deck Switcher
  // ============================================
  function renderDeckTabs() {
    els.deckTabs.forEach((tab) => {
      const isActive = tab.dataset.mode === state.activeMode;
      tab.setAttribute("aria-selected", String(isActive));
      tab.className = `deck-tab px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
        isActive
          ? "bg-white text-gray-900 shadow-md"
          : "text-white/80 hover:text-white hover:bg-white/10"
      }`;
    });

    els.panelLive.classList.toggle("hidden", state.activeMode !== "live");
    els.panelDoualaBank.classList.toggle(
      "hidden",
      state.activeMode !== "douala-bank",
    );
    els.panelNamingBank.classList.toggle(
      "hidden",
      state.activeMode !== "naming-bank",
    );
  }

  // ============================================
  // Mode 1: Live Session Carousel
  // ============================================
  function renderPacingBar() {
    const blocks = state.data.session.pacingBlocks;
    const currentSlide = state.data.liveSession[state.currentSlideIndex];

    els.pacingBar.innerHTML = blocks
      .map((block) => {
        const isCurrent = currentSlide.blockId === block.id;
        const [startSlide, endSlide] = block.slideRange;
        let blockDiscussedCount = 0;
        const blockTotal = endSlide - startSlide + 1;
        for (let s = startSlide; s <= endSlide; s++) {
          if (state.discussedSlides.has(s)) blockDiscussedCount++;
        }
        const isBlockDone = blockDiscussedCount === blockTotal;

        return `
          <button
            type="button"
            data-jump-slide="${startSlide - 1}"
            aria-current="${isCurrent ? "step" : "false"}"
            class="pacing-block inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer border max-w-full ${
              isCurrent
                ? "bg-white text-gray-900 border-white shadow-md scale-[1.02]"
                : "bg-white/10 text-white/85 border-white/15 hover:bg-white/20 hover:text-white backdrop-blur-md"
            }"
          >
            ${
              isBlockDone
                ? `<span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500 text-white text-[10px] font-bold shrink-0" title="All slides in block discussed">✓</span>`
                : ""
            }
            <span class="truncate">${escapeHtml(block.label)}</span>
            <span class="${
              isCurrent
                ? "bg-gray-900/10 text-gray-700"
                : "bg-black/25 text-white/80"
            } px-1.5 py-0.5 rounded-full text-[11px] font-bold shrink-0">${block.durationMinutes}m</span>
          </button>
        `;
      })
      .join("");

    els.pacingBar.querySelectorAll(".pacing-block").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.jumpSlide);
        if (!Number.isNaN(idx)) {
          goToSlide(idx);
        }
      });
    });
  }

  function renderLiveCard(animate = false) {
    const slides = state.data.liveSession;
    const total = slides.length;
    const slide = slides[state.currentSlideIndex];
    const accent = getScopeAccent(slide.bookScope);
    const progressPct = Math.round((slide.slideNumber / total) * 100);

    const isDiscussed = state.discussedSlides.has(slide.slideNumber);
    const isSpoilerHidden =
      slide.isSpoiler && !state.revealedLiveSpoilers.has(slide.slideNumber);
    const hasFollowUps =
      Array.isArray(slide.backupFollowUps) && slide.backupFollowUps.length > 0;
    const isFollowUpsOpen = state.expandedFollowUps.has(slide.slideNumber);

    const spoilerOverlayHtml = isSpoilerHidden
      ? `
        <div class="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 text-center bg-white/55 backdrop-blur-[2px] rounded-2xl">
          <p class="text-xs sm:text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-3.5 py-2 rounded-xl mb-3 max-w-[440px] shadow-xs">
            ${escapeHtml(slide.spoilerText || "Contains plot spoilers.")}
          </p>
          <button
            type="button"
            id="revealLiveSpoilerBtn"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gray-900 hover:bg-gray-800 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            Reveal Spoiler
          </button>
        </div>
      `
      : "";

    const rehideSpoilerLink =
      slide.isSpoiler && !isSpoilerHidden
        ? `
          <div class="mt-2.5 flex items-center gap-2 text-xs text-amber-700">
            <span class="font-semibold">Spoiler shown</span>
            <span>·</span>
            <button type="button" id="hideLiveSpoilerBtn" class="underline hover:text-amber-900 cursor-pointer font-semibold">
              Hide again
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
          <span>Backup follow-ups (${slide.backupFollowUps.length})</span>
          <svg class="w-4 h-4 transition-transform duration-200 ${isFollowUpsOpen ? "rotate-180" : ""}" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      `
      : "";

    const followUpsDrawerHtml =
      hasFollowUps && isFollowUpsOpen
        ? `
          <div class="mt-5 rounded-2xl border p-4 sm:p-5 ${accent.drawer} animate-soft-fade">
            <p class="text-[11px] font-black uppercase tracking-wider text-gray-500 mb-3">
              Backup Follow-Up Prompts
            </p>
            <ul class="space-y-3">
              ${slide.backupFollowUps
                .map(
                  (prompt, i) => `
                    <li class="flex items-start gap-2.5 text-sm text-gray-700 leading-relaxed">
                      <span class="inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold shrink-0 mt-0.5 ${accent.drawerBadge}">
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

    els.liveCardMount.innerHTML = `
      <article class="bg-white text-gray-900 rounded-[1.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.3)] overflow-hidden ${animate ? "animate-soft-fade" : ""}">
        <!-- Top Edge Thin Progress Bar -->
        <div class="h-1.5 w-full bg-gray-100">
          <div
            class="h-full ${accent.progress} transition-all duration-300"
            style="width: ${progressPct}%"
          ></div>
        </div>

        <div class="p-6 sm:p-8 md:p-10">
          <!-- Card Header -->
          <div class="flex items-center justify-between gap-3 flex-wrap mb-5">
            <span class="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold shadow-sm ${accent.pill}">
              ${escapeHtml(slide.blockLabel)} · ${slide.blockDurationMinutes}m
            </span>
            <span class="text-sm font-bold tracking-wider text-gray-400 tabular-nums">
              ${pad2(slide.slideNumber)} / ${pad2(total)}
            </span>
          </div>

          <!-- Card Body -->
          <h3 class="text-xl sm:text-2xl font-black text-gray-900 leading-snug mb-3.5">
            ${escapeHtml(slide.title)}
          </h3>

          <div class="relative ${isSpoilerHidden ? "min-h-[155px] flex items-center" : ""}">
            <p class="whitespace-pre-line text-base sm:text-lg md:text-[1.22rem] font-medium text-gray-700 leading-relaxed transition-all duration-300 ${
              isSpoilerHidden ? "blur-md select-none pointer-events-none opacity-60" : ""
            }">${escapeHtml(slide.prompt)}</p>
            ${spoilerOverlayHtml}
          </div>
          ${rehideSpoilerLink}

          <!-- Card Footer Actions -->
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

    // Wire card interactive controls
    const revealBtn = document.getElementById("revealLiveSpoilerBtn");
    if (revealBtn) {
      revealBtn.addEventListener("click", () => {
        state.revealedLiveSpoilers.add(slide.slideNumber);
        renderLiveCard(false);
      });
    }

    const hideBtn = document.getElementById("hideLiveSpoilerBtn");
    if (hideBtn) {
      hideBtn.addEventListener("click", () => {
        state.revealedLiveSpoilers.delete(slide.slideNumber);
        renderLiveCard(false);
      });
    }

    const discussedBtn = document.getElementById("toggleDiscussedBtn");
    if (discussedBtn) {
      discussedBtn.addEventListener("click", () => {
        if (state.discussedSlides.has(slide.slideNumber)) {
          state.discussedSlides.delete(slide.slideNumber);
        } else {
          state.discussedSlides.add(slide.slideNumber);
        }
        persistState();
        renderPacingBar();
        renderLiveCard(false);
        renderLiveControls();
      });
    }

    const followUpsBtn = document.getElementById("toggleFollowUpsBtn");
    if (followUpsBtn) {
      followUpsBtn.addEventListener("click", () => {
        if (state.expandedFollowUps.has(slide.slideNumber)) {
          state.expandedFollowUps.delete(slide.slideNumber);
        } else {
          state.expandedFollowUps.add(slide.slideNumber);
        }
        renderLiveCard(false);
      });
    }
  }

  function renderLiveControls() {
    const total = state.data.liveSession.length;
    const idx = state.currentSlideIndex;
    const discussedCount = state.discussedSlides.size;

    els.prevBtn.disabled = idx === 0;
    if (idx === total - 1) {
      els.nextBtn.innerHTML = "&#x21bb;";
      els.nextBtn.setAttribute("aria-label", "Restart from slide 1");
    } else {
      els.nextBtn.innerHTML = "→";
      els.nextBtn.setAttribute("aria-label", "Next question");
    }

    els.progressIndicator.textContent = `${pad2(idx + 1)} / ${pad2(total)} · ${discussedCount} of ${total} discussed`;
  }

  function goToSlide(index) {
    const total = state.data.liveSession.length;
    const clamped = Math.max(0, Math.min(total - 1, index));
    state.currentSlideIndex = clamped;
    renderPacingBar();
    renderLiveCard(true);
    renderLiveControls();
  }

  // ============================================
  // Mode 2 & 3: Full Question Banks (Accordions)
  // ============================================
  function renderSpoilerText(spoilerKey, text, isSpoiler) {
    if (!isSpoiler) {
      return `<p class="text-sm sm:text-base text-gray-800 leading-relaxed">${escapeHtml(text)}</p>`;
    }

    const isRevealed = state.revealedBankSpoilers.has(spoilerKey);
    if (isRevealed) {
      return `
        <div>
          <p class="text-sm sm:text-base text-gray-800 leading-relaxed">${escapeHtml(text)}</p>
          <button
            type="button"
            data-toggle-bank-spoiler="${escapeHtml(spoilerKey)}"
            class="mt-1.5 text-xs font-semibold text-amber-700 hover:text-amber-900 underline cursor-pointer"
          >
            Hide spoiler
          </button>
        </div>
      `;
    }

    return `
      <div class="relative rounded-xl bg-amber-50/50 border border-amber-200/70 p-3 min-h-[64px] flex items-center">
        <p class="text-sm sm:text-base text-gray-800 leading-relaxed blur-sm select-none pointer-events-none opacity-65">
          ${escapeHtml(text)}
        </p>
        <div class="absolute inset-0 flex items-center justify-center p-2">
          <button
            type="button"
            data-toggle-bank-spoiler="${escapeHtml(spoilerKey)}"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
          >
            Reveal Spoiler
          </button>
        </div>
      </div>
    `;
  }

  function renderByLevelAccordions(levels, mountEl, accent) {
    const topicBadgeClass =
      accent === "blue"
        ? "bg-blue-100 text-blue-800 border-blue-200"
        : "bg-amber-100 text-amber-800 border-amber-200";
    const countBadgeClass =
      accent === "blue"
        ? "bg-blue-50 text-blue-700 border-blue-200"
        : "bg-orange-50 text-orange-800 border-orange-200";

    mountEl.innerHTML = levels
      .map((group) => {
        const isOpen = state.openAccordions.has(group.id);
        return `
          <div class="bg-white/95 backdrop-blur-md text-gray-900 rounded-2xl shadow-lg overflow-hidden ${isOpen ? "accordion-open" : ""}">
            <button
              type="button"
              data-accordion-id="${escapeHtml(group.id)}"
              aria-expanded="${isOpen}"
              class="accordion-trigger w-full px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left hover:bg-gray-50/80 transition-colors cursor-pointer"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-2.5 flex-wrap">
                  <h3 class="text-base sm:text-lg font-black text-gray-900">
                    ${escapeHtml(group.level)}
                  </h3>
                  <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${countBadgeClass}">
                    ${group.questions.length} prompts
                  </span>
                </div>
                <p class="text-xs sm:text-sm text-gray-500 mt-0.5">
                  ${escapeHtml(group.description)}
                </p>
              </div>
              <svg
                class="accordion-chevron w-5 h-5 text-gray-400 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            <div class="${isOpen ? "block" : "hidden"} border-t border-gray-100 px-5 sm:px-6 py-4 divide-y divide-gray-100">
              ${group.questions
                .map(
                  (q, idx) => `
                    <div class="py-3.5 first:pt-1 last:pb-1">
                      <div class="flex items-start gap-3">
                        <span class="text-xs font-bold text-gray-400 tabular-nums mt-1 shrink-0 w-5">
                          ${pad2(idx + 1)}
                        </span>
                        <div class="flex-1 min-w-0 space-y-2">
                          ${
                            q.topic
                              ? `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${topicBadgeClass}">${escapeHtml(q.topic)}</span>`
                              : ""
                          }
                          ${renderSpoilerText(q.id, q.text, Boolean(q.isSpoiler))}
                        </div>
                      </div>
                    </div>
                  `,
                )
                .join("")}
            </div>
          </div>
        `;
      })
      .join("");

    attachBankHandlers(mountEl, () =>
      renderByLevelAccordions(levels, mountEl, accent),
    );
  }

  function renderDoualaByThemeAccordions() {
    const themes = state.data.questionVault.douala.byTheme;
    els.doualaBankMount.innerHTML = themes
      .map((item) => {
        const isOpen = state.openAccordions.has(item.id);
        return `
          <div class="bg-white/95 backdrop-blur-md text-gray-900 rounded-2xl shadow-lg overflow-hidden ${isOpen ? "accordion-open" : ""}">
            <button
              type="button"
              data-accordion-id="${escapeHtml(item.id)}"
              aria-expanded="${isOpen}"
              class="accordion-trigger w-full px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left hover:bg-gray-50/80 transition-colors cursor-pointer"
            >
              <div class="flex items-center gap-3 min-w-0 flex-wrap">
                <span class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-[#d97706] to-[#9a3412] text-white text-xs font-black shrink-0 shadow-xs">
                  ${pad2(item.number)}
                </span>
                <h3 class="text-base sm:text-lg font-black text-gray-900">
                  ${escapeHtml(item.theme)}
                </h3>
                ${
                  item.isSpoiler
                    ? `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Spoiler in Stretch</span>`
                    : ""
                }
              </div>
              <svg
                class="accordion-chevron w-5 h-5 text-gray-400 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            <div class="${isOpen ? "block" : "hidden"} border-t border-gray-100 px-5 sm:px-6 py-5 space-y-4">
              <div class="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3.5">
                <span class="inline-flex items-center justify-center px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200 w-fit shrink-0 sm:w-[76px]">
                  Start
                </span>
                <p class="text-sm sm:text-base text-gray-800 leading-relaxed flex-1">
                  ${escapeHtml(item.start)}
                </p>
              </div>

              <div class="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3.5">
                <span class="inline-flex items-center justify-center px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200 w-fit shrink-0 sm:w-[76px]">
                  Dig
                </span>
                <p class="text-sm sm:text-base text-gray-800 leading-relaxed flex-1">
                  ${escapeHtml(item.dig)}
                </p>
              </div>

              <div class="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3.5">
                <span class="inline-flex items-center justify-center px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200 w-fit shrink-0 sm:w-[76px]">
                  Stretch
                </span>
                <div class="flex-1 min-w-0">
                  ${renderSpoilerText(`${item.id}-stretch`, item.stretch, Boolean(item.isSpoiler))}
                </div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    attachBankHandlers(els.doualaBankMount, renderDoualaByThemeAccordions);
  }

  function attachBankHandlers(mountEl, rerenderFn) {
    mountEl.querySelectorAll(".accordion-trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const id = trigger.dataset.accordionId;
        if (!id) return;
        if (state.openAccordions.has(id)) {
          state.openAccordions.delete(id);
        } else {
          state.openAccordions.add(id);
        }
        rerenderFn();
      });
    });

    mountEl
      .querySelectorAll("[data-toggle-bank-spoiler]")
      .forEach((spoilerBtn) => {
        spoilerBtn.addEventListener("click", () => {
          const key = spoilerBtn.dataset.toggleBankSpoiler;
          if (!key) return;
          if (state.revealedBankSpoilers.has(key)) {
            state.revealedBankSpoilers.delete(key);
          } else {
            state.revealedBankSpoilers.add(key);
          }
          rerenderFn();
        });
      });
  }

  function renderDoualaSubtabs() {
    els.doualaSubtabs.forEach((btn) => {
      const isActive = btn.dataset.doualaView === state.doualaBankView;
      btn.setAttribute("aria-selected", String(isActive));
      btn.className = `douala-subtab px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
        isActive
          ? "bg-white text-gray-900 shadow-sm"
          : "text-white/80 hover:text-white hover:bg-white/10"
      }`;
    });
  }

  function renderDoualaBank() {
    renderDoualaSubtabs();
    if (state.doualaBankView === "byTheme") {
      renderDoualaByThemeAccordions();
    } else {
      renderByLevelAccordions(
        state.data.questionVault.douala.byLevel,
        els.doualaBankMount,
        "amber",
      );
    }
  }

  function renderNamingBank() {
    renderByLevelAccordions(
      state.data.questionVault.theNaming.byLevel,
      els.namingBankMount,
      "blue",
    );
  }

  // ============================================
  // Global Event Wiring & Initialization
  // ============================================
  function bindEvents() {
    // Deck Switcher
    els.deckTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const mode = tab.dataset.mode;
        if (mode && mode !== state.activeMode) {
          state.activeMode = mode;
          renderDeckTabs();
        }
      });
    });

    // Douala Full Bank subtabs
    els.doualaSubtabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const view = btn.dataset.doualaView;
        if (view && view !== state.doualaBankView) {
          state.doualaBankView = view;
          renderDoualaBank();
        }
      });
    });

    // Carousel prev / next buttons
    els.prevBtn.addEventListener("click", () => {
      if (state.currentSlideIndex > 0) {
        goToSlide(state.currentSlideIndex - 1);
      }
    });

    els.nextBtn.addEventListener("click", () => {
      const total = state.data.liveSession.length;
      if (state.currentSlideIndex === total - 1) {
        goToSlide(0);
      } else {
        goToSlide(state.currentSlideIndex + 1);
      }
    });

    // Companion Modal
    els.openCompanionBtn.addEventListener("click", openModal);
    els.closeCompanionBtn.addEventListener("click", closeModal);
    els.companionModal.addEventListener("click", (e) => {
      if (e.target === els.companionModal) {
        closeModal();
      }
    });

    els.modalTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const nextTab = tab.dataset.modalTab;
        if (nextTab && nextTab !== state.activeModalTab) {
          state.activeModalTab = nextTab;
          renderModalTabs();
          renderModalBody();
        }
      });
    });

    // Keyboard navigation (disabled for carousel when modal is open)
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.modalOpen) {
        e.preventDefault();
        closeModal();
        return;
      }

      if (state.modalOpen || state.activeMode !== "live") return;

      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowLeft" && state.currentSlideIndex > 0) {
        e.preventDefault();
        goToSlide(state.currentSlideIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const total = state.data.liveSession.length;
        if (state.currentSlideIndex === total - 1) {
          goToSlide(0);
        } else {
          goToSlide(state.currentSlideIndex + 1);
        }
      }
    });
  }

  async function init() {
    loadPersistedState();
    try {
      const res = await fetch(DATA_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
    } catch (err) {
      console.error("Failed to load double-feature review JSON:", err);
      els.panelLive.classList.add("hidden");
      els.loadErrorBox.classList.remove("hidden");
      return;
    }

    renderHeroTabs();
    renderHeroContent(false);
    renderDeckTabs();
    renderPacingBar();
    renderLiveCard(false);
    renderLiveControls();
    renderDoualaBank();
    renderNamingBank();
    bindEvents();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
