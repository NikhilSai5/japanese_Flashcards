import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion as Motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { useN3Vocab } from '../hooks/useN3Vocab';
import { useCardNavigation } from '../hooks/useCardNavigation';
import { useAuth } from '../hooks/useAuth';
import { useVoice } from '../contexts/VoiceContext';
import '../index.css';

function SpeakerIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
    </svg>
  );
}

function getProgressStorageKey(userId) {
  return `n3VocabProgress_${userId || 'guest'}`;
}

function loadMasteryProgress(storageKey) {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || '{}');
  } catch {
    return {};
  }
}

function getWordAudioText(card) {
  if (!card) return '';
  return (card.jp && card.jp.trim()) || card.kanji || '';
}

function getExampleAudioText(card) {
  if (!card) return '';
  return (card.example_jp && card.example_jp.trim()) || card.example_reading || '';
}

function CardTopRight({ week, day, showAudio, isPlaying, onPlayAudio }) {
  return (
    <div className="n3-card-top-right">
      <span className="n3-card-counter-inline">
        W{week}·D{day}
      </span>
      {showAudio && (
        <button
          type="button"
          className={`card-audio-btn n3-audio-top-right${isPlaying ? ' playing' : ''}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onPlayAudio}
          disabled={isPlaying}
          aria-label="Play Japanese pronunciation"
          title="Play word pronunciation (A)"
        >
          <SpeakerIcon size={15} />
        </button>
      )}
    </div>
  );
}

export default function N3VocabPage() {
  const { authUser } = useAuth();
  const { speak } = useVoice();
  const {
    deck: rawDeck,
    weeks,
    dayEntries,
    visibleDayEntries,
    selectedWeek,
    activeDayKeys,
    selectWeek,
    toggleDayKey,
    selectAllDays,
    resetToFirstDay,
    isLoading,
    error,
    refetch,
  } = useN3Vocab();

  const storageKey = getProgressStorageKey(authUser?.id);
  const [progressMap, setProgressMap] = useState(() => loadMasteryProgress(storageKey));
  const [deckOverride, setDeckOverride] = useState(null);
  const [exitDir, setExitDir] = useState(null);
  const [isSelectorOpen, setIsSelectorOpen] = useState(true);
  const [playingTarget, setPlayingTarget] = useState(null); // null | 'word' | 'example'

  const localDeck = useMemo(() => deckOverride ?? rawDeck, [deckOverride, rawDeck]);

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-14, 14]);
  const cardOpacity = useTransform(x, [-500, -260, 0, 260, 500], [0.35, 0.95, 1, 0.95, 0.35]);

  const nextCardScale = useTransform(x, [-260, 0, 260], [1, 0, 1]);
  const nextCardOpacity = useTransform(x, [-260, 0, 260], [1, 0, 1]);

  const bgOverlay = useTransform(x, [-160, -25, 0, 25, 160], [
    'rgba(239, 68, 68, 0.22)',
    'rgba(239, 68, 68, 0.05)',
    'rgba(0, 0, 0, 0)',
    'rgba(34, 197, 94, 0.05)',
    'rgba(34, 197, 94, 0.22)',
  ]);

  const gotOpacity = useTransform(x, [25, 90], [0, 1]);
  const againOpacity = useTransform(x, [-25, -90], [0, 1]);

  const isDraggingRef = useRef(false);

  const {
    currentIndex,
    correct,
    incorrect,
    isFlipped,
    isReversed,
    isAudioOnly,
    sessionComplete,
    getMissedDeck,
    nextCard,
    prevCard,
    flipCard,
    toggleReverse,
    toggleAudioOnly,
    markCorrect,
    markIncorrect,
    reset,
  } = useCardNavigation(localDeck);

  const safeIndex = localDeck.length > 0 ? Math.min(currentIndex, localDeck.length - 1) : 0;
  const currentCard = localDeck[safeIndex];
  const nextCardData = localDeck[safeIndex + 1];

  const resetDeckAndNavigation = useCallback(() => {
    setDeckOverride(null);
    reset();
    x.jump(0);
    setExitDir(null);
  }, [reset, x]);

  const handleSelectWeek = (week) => {
    selectWeek(week);
    resetDeckAndNavigation();
  };

  const handleToggleDay = (key) => {
    toggleDayKey(key);
    resetDeckAndNavigation();
  };

  const handleSelectAllDays = () => {
    selectAllDays();
    resetDeckAndNavigation();
  };

  const handleResetToFirstDay = () => {
    resetToFirstDay();
    resetDeckAndNavigation();
  };

  const playAudio = useCallback(async (text, target, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!text || playingTarget) return;
    setPlayingTarget(target);
    try {
      await speak(text);
    } catch (err) {
      console.error('Failed to play audio:', err);
    } finally {
      setPlayingTarget(null);
    }
  }, [playingTarget, speak]);

  // Auto-play audio when navigating in Audio Only mode
  useEffect(() => {
    if (!isAudioOnly || sessionComplete || !currentCard) return;
    const text = getWordAudioText(currentCard);
    if (!text) return;

    let cancelled = false;
    speak(text)
      .catch((err) => console.error('Auto-play audio error:', err))
      .finally(() => {
        if (!cancelled) setPlayingTarget(null);
      });

    return () => {
      cancelled = true;
    };
  }, [safeIndex, isAudioOnly, sessionComplete, currentCard, speak]);

  const handleShuffle = () => {
    const newDeck = [...localDeck];
    for (let i = newDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
    }
    setDeckOverride(newDeck);
    reset();
    x.jump(0);
    setExitDir(null);
  };

  const handleReviewWrong = () => {
    const missed = getMissedDeck();
    if (missed.length === 0) return;
    setDeckOverride([...missed]);
    reset();
    x.jump(0);
    setExitDir(null);
  };

  const handleResetStudy = () => {
    resetDeckAndNavigation();
  };

  const handleMarkCard = useCallback((isRight) => {
    const cardId = currentCard?.id;
    if (cardId != null) {
      setProgressMap((prev) => {
        const existing = prev[cardId] || { correct_count: 0, incorrect_count: 0 };
        const updated = {
          ...prev,
          [cardId]: {
            correct_count: existing.correct_count + (isRight ? 1 : 0),
            incorrect_count: existing.incorrect_count + (isRight ? 0 : 1),
            last_studied: new Date().toISOString(),
          },
        };
        try {
          localStorage.setItem(storageKey, JSON.stringify(updated));
        } catch {
          /* ignore storage quota errors */
        }
        return updated;
      });
    }

    if (isRight) {
      markCorrect();
    } else {
      markIncorrect();
    }
  }, [currentCard, storageKey, markCorrect, markIncorrect]);

  const triggerSwipe = useCallback((dir) => {
    if (exitDir || !currentCard) return;
    setExitDir(dir);
    const flyDistance = dir * (typeof window !== 'undefined' ? Math.max(window.innerWidth, 500) : 500);
    animate(x, flyDistance, {
      type: 'spring',
      stiffness: 280,
      damping: 24,
      onComplete: () => {
        x.jump(0);
        setExitDir(null);
        handleMarkCard(dir > 0);
      },
    });
  }, [exitDir, currentCard, x, handleMarkCard]);

  // Keyboard shortcuts
  useEffect(() => {
    if (sessionComplete || isLoading || error || localDeck.length === 0) return;
    const handleKey = (e) => {
      const target = e.target;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === ' ' || e.key === 'Enter') {
        if (tag === 'BUTTON') return;
        e.preventDefault();
        flipCard();
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        playAudio(getWordAudioText(currentCard), 'word');
      } else if (e.key === 'e' || e.key === 'E') {
        const exText = getExampleAudioText(currentCard);
        if (exText) {
          e.preventDefault();
          playAudio(exText, 'example');
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (!isFlipped) {
          nextCard();
        } else {
          triggerSwipe(1);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!isFlipped) {
          prevCard();
        } else {
          triggerSwipe(-1);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    sessionComplete,
    isLoading,
    error,
    localDeck.length,
    isFlipped,
    currentCard,
    flipCard,
    nextCard,
    prevCard,
    triggerSwipe,
    playAudio,
  ]);

  const handleDragStart = () => {
    isDraggingRef.current = true;
  };

  const handleDragEnd = (_e, info) => {
    const offset = info.offset.x;
    const velocity = info.velocity.x;
    if (offset > 70 || velocity > 350) {
      triggerSwipe(1);
    } else if (offset < -70 || velocity < -350) {
      triggerSwipe(-1);
    } else {
      animate(x, 0, { type: 'spring', stiffness: 350, damping: 25 });
    }
    setTimeout(() => {
      isDraggingRef.current = false;
    }, 60);
  };

  const handleCardClick = () => {
    if (isDraggingRef.current || exitDir) return;
    flipCard();
  };

  // Derived stats & labels
  const pct = localDeck.length > 1 ? safeIndex / (localDeck.length - 1) : 1;
  const circ = 2 * Math.PI * 22;
  const ringOffset = circ * (1 - pct);

  const knownCount = useMemo(() => {
    let count = 0;
    for (const card of localDeck) {
      const record = progressMap[card.id];
      if (record && record.correct_count > record.incorrect_count) {
        count += 1;
      }
    }
    return count;
  }, [localDeck, progressMap]);

  const currentCardKnown = Boolean(
    currentCard &&
    progressMap[currentCard.id] &&
    progressMap[currentCard.id].correct_count > progressMap[currentCard.id].incorrect_count
  );

  const singleDayEntry = useMemo(() => {
    if (activeDayKeys.size !== 1) return null;
    const onlyKey = [...activeDayKeys][0];
    return dayEntries.find((d) => d.key === onlyKey) || null;
  }, [activeDayKeys, dayEntries]);

  const selectorSubtitle = singleDayEntry
    ? singleDayEntry.label
    : selectedWeek !== 'all' && activeDayKeys.size === visibleDayEntries.length
      ? `Week ${selectedWeek} · All ${visibleDayEntries.length} Days`
      : selectedWeek === 'all' && activeDayKeys.size === dayEntries.length
        ? `JLPT N3 · Weeks 1–${weeks.length || 6}`
        : `${activeDayKeys.size} Days Selected`;

  const selectorCounter = singleDayEntry
    ? `W${singleDayEntry.week}·D${singleDayEntry.day}`
    : `${activeDayKeys.size} / ${visibleDayEntries.length}`;

  const currentFrontWord = (currentCard?.jp && currentCard.jp.trim()) || currentCard?.kanji || '';
  const currentHasKanji = Boolean(currentCard?.kanji && currentCard.kanji.trim());
  const currentWordAudio = getWordAudioText(currentCard);
  const currentExampleAudio = getExampleAudioText(currentCard);
  const currentHasExample = Boolean(
    currentCard?.example_jp || currentCard?.example_reading || currentCard?.example_en
  );

  const nextFrontWord = (nextCardData?.jp && nextCardData.jp.trim()) || nextCardData?.kanji || '';
  const nextHasKanji = Boolean(nextCardData?.kanji && nextCardData.kanji.trim());

  return (
    <>
      <div className={`loading-overlay ${!isLoading ? 'hidden' : ''}`}>
        <div className="loading-title">読み込み中…</div>
        <div className="loading-subtitle">Loading N3 Vocab from Supabase</div>
      </div>

      {isLoading ? null : error ? (
        <div className="loading-overlay">
          <div className="error-container">
            <div className="error-message">⚠ Could not load N3 Vocabulary</div>
            <div className="error-details">{error}</div>
            <div className="error-hint">Check that the `n3_vocab` table exists and RLS allows SELECT.</div>
            <button type="button" className="kf-action-btn" onClick={refetch} style={{ marginTop: '16px' }}>
              ↻ Retry
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="vocab-page-header">
            <h2 className="vocab-page-title">
              語彙 <span>Vocabulary · JLPT N3</span>
            </h2>
            <p className="vocab-page-subtitle">
              JLPT N3 · Weeks 1–{weeks.length || 6} · {dayEntries.length} Daily Topics
            </p>
          </div>

          {/* Week & Day + Topic Selector Accordion */}
          <div className="lesson-card-container">
            <div
              className="lesson-card-header"
              onClick={() => setIsSelectorOpen((prev) => !prev)}
            >
              <div className="lesson-card-header-left">
                <div className="lesson-card-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                  </svg>
                </div>
                <div className="lesson-card-titles">
                  <span className="lesson-card-title">N3 Vocab</span>
                  <span className="lesson-card-subtitle">{selectorSubtitle}</span>
                </div>
              </div>

              <div className="lesson-card-header-right">
                <span>{selectorCounter}</span>
                <span
                  className="lesson-card-chevron"
                  style={{
                    transform: isSelectorOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease',
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </span>
              </div>
            </div>

            {isSelectorOpen && (
              <div className="lesson-card-body">
                <div className="lesson-card-toolbar">
                  <div className="lesson-card-toolbar-left">
                    <span className="lesson-card-label">Select Week &amp; Day</span>
                    <button
                      type="button"
                      className={`lesson-quick-btn ${selectedWeek === 'all' && activeDayKeys.size === dayEntries.length ? 'active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectAllDays();
                      }}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      className="lesson-quick-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleResetToFirstDay();
                      }}
                    >
                      Reset
                    </button>
                  </div>
                  <span className="lesson-card-total">
                    {dayEntries.length} days total
                  </span>
                </div>

                {/* Week Pills */}
                <div className="n3v-week-row">
                  <button
                    type="button"
                    className={`n3v-week-pill ${selectedWeek === 'all' ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectWeek('all');
                    }}
                  >
                    All Weeks
                  </button>
                  {weeks.map((week) => (
                    <button
                      key={week}
                      type="button"
                      className={`n3v-week-pill ${selectedWeek === week ? 'active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectWeek(week);
                      }}
                    >
                      Week {week}
                    </button>
                  ))}
                </div>

                {/* Day & Topic Selector */}
                <div className="n3v-day-list">
                  {visibleDayEntries.map((entry) => {
                    const isActive = activeDayKeys.has(entry.key);
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        className={`n3v-day-btn ${isActive ? 'active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleDay(entry.key);
                        }}
                        title={entry.label}
                      >
                        <span className="n3v-day-title">{entry.label}</span>
                        <span className="n3v-day-count">{entry.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="stats">
            {localDeck.length} cards · {knownCount} known · {correct} correct this session
          </div>

          {localDeck.length === 0 ? (
            <div className="grammar-error" style={{ maxWidth: '520px', margin: '0 auto' }}>
              <div className="grammar-error-icon">📖</div>
              <div className="grammar-error-title">No N3 vocabulary cards found</div>
              <div className="grammar-error-detail">
                No cards match the selected week or day filter.
              </div>
              <button
                type="button"
                className="kf-action-btn"
                onClick={handleSelectAllDays}
                style={{ marginTop: '14px' }}
              >
                Show All Weeks &amp; Days
              </button>
            </div>
          ) : sessionComplete ? (
            /* ── Completion Screen ── */
            <div className="vocab-complete">
              <div className="vocab-complete-icon">🎉</div>
              <h2 className="vocab-complete-title">Session Complete!</h2>
              <div className="vocab-complete-stats">
                <div className="vocab-complete-stat">
                  <span className="vocab-complete-number green">{correct}</span>
                  <span className="vocab-complete-label">Correct</span>
                </div>
                <div className="vocab-complete-stat">
                  <span className="vocab-complete-number red">{incorrect}</span>
                  <span className="vocab-complete-label">Incorrect</span>
                </div>
                <div className="vocab-complete-stat">
                  <span className="vocab-complete-number">
                    {correct + incorrect > 0 ? Math.round((correct / (correct + incorrect)) * 100) : 0}%
                  </span>
                  <span className="vocab-complete-label">Accuracy</span>
                </div>
              </div>
              {getMissedDeck().length === 0 && (
                <div className="vocab-perfect">
                  <span>🌟</span>
                  <span>Perfect! No missed cards!</span>
                </div>
              )}
              <div className="vocab-complete-actions">
                <button type="button" className="kf-action-btn" onClick={handleResetStudy}>↻ Study Again</button>
                <button type="button" className="kf-action-btn" onClick={handleShuffle}>⇄ Shuffle &amp; Retry</button>
              </div>
              {getMissedDeck().length > 0 && (
                <button type="button" className="kf-action-btn kf-study-missed-btn" onClick={handleReviewWrong}>
                  🔁 Review Wrong Cards ({getMissedDeck().length})
                </button>
              )}
            </div>
          ) : (
            /* ── Active Study ── */
            <>
              <div className="card-stack-container n3v-stack-container">
                {/* Underneath Card */}
                {nextCardData && (
                  <Motion.div
                    className="card-wrapper card-underneath n3v-card-wrapper"
                    style={{
                      scale: nextCardScale,
                      opacity: nextCardOpacity,
                    }}
                  >
                    <div className="card-inner">
                      <div className="card-face front">
                        <span className="card-label">
                          {isAudioOnly ? 'Audio Only · 音声' : isReversed ? 'English · N3' : 'Japanese · N3'}
                        </span>
                        <CardTopRight
                          week={nextCardData.week}
                          day={nextCardData.day}
                          showAudio={false}
                        />
                        {isAudioOnly ? (
                          <div className="audio-card-center">
                            <div className="audio-card-main-btn">
                              <SpeakerIcon size={34} />
                            </div>
                            <div className="audio-card-prompt">Audio Only</div>
                          </div>
                        ) : (
                          <>
                            <div
                              className="card-jp"
                              style={isReversed ? { fontFamily: "'DM Serif Display', serif", fontSize: '1.9rem' } : undefined}
                            >
                              {isReversed ? nextCardData.en : nextFrontWord}
                            </div>
                            {!isReversed && nextHasKanji && nextCardData.kanji !== nextFrontWord && (
                              <div className="card-kanji">{nextCardData.kanji}</div>
                            )}
                            <div className="n3v-meta-badge">
                              Week {nextCardData.week} · Day {nextCardData.day}
                              {nextCardData.topic ? ` · ${nextCardData.topic}` : ''}
                            </div>
                          </>
                        )}
                        <span className="tap-hint">
                          {isAudioOnly ? 'tap to reveal meaning' : 'tap to reveal'}
                        </span>
                      </div>
                    </div>
                  </Motion.div>
                )}

                {/* Top Active Card */}
                <Motion.div
                  className="card-wrapper card-top n3v-card-wrapper"
                  style={{ x, rotate, opacity: cardOpacity }}
                  drag={!exitDir ? 'x' : false}
                  dragElastic={0.8}
                  dragConstraints={{ left: 0, right: 0 }}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onClick={handleCardClick}
                  role="button"
                  tabIndex={0}
                  aria-label="Flashcard - swipe left/right to score or tap to flip"
                >
                  <div className={`card-inner ${isFlipped ? 'flipped' : ''}`}>
                    {/* ── FRONT FACE ── */}
                    <div className="card-face front">
                      <Motion.div className="swipe-bg-overlay" style={{ backgroundColor: bgOverlay }} />
                      <Motion.div className="swipe-stamp got" style={{ opacity: gotOpacity }}>
                        ✓ 正解
                      </Motion.div>
                      <Motion.div className="swipe-stamp again" style={{ opacity: againOpacity }}>
                        ✗ 間違い
                      </Motion.div>

                      <span className="card-label">
                        {isAudioOnly ? 'Audio Only · 音声' : isReversed ? 'English · N3' : 'Japanese · N3'}
                        {currentCardKnown && <span className="n3v-known-tag"> · ✓ Known</span>}
                      </span>

                      <CardTopRight
                        week={currentCard?.week}
                        day={currentCard?.day}
                        showAudio={!isAudioOnly && Boolean(currentWordAudio)}
                        isPlaying={playingTarget === 'word'}
                        onPlayAudio={(e) => playAudio(currentWordAudio, 'word', e)}
                      />

                      {isAudioOnly ? (
                        <div className="audio-card-center">
                          <button
                            type="button"
                            className={`audio-card-main-btn${playingTarget === 'word' ? ' playing' : ''}`}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => playAudio(currentWordAudio, 'word', e)}
                            disabled={playingTarget === 'word'}
                            aria-label="Replay audio pronunciation"
                            title="Click to replay audio"
                          >
                            <SpeakerIcon size={34} />
                          </button>
                          <div className="audio-card-prompt">
                            {playingTarget === 'word' ? (
                              <>
                                <span>Playing</span>
                                <div className="audio-card-soundwaves">
                                  <span></span><span></span><span></span><span></span>
                                </div>
                              </>
                            ) : (
                              <span>Tap icon to replay</span>
                            )}
                          </div>
                          <div className="n3v-meta-badge">
                            Week {currentCard?.week} · Day {currentCard?.day}
                            {currentCard?.topic ? ` · ${currentCard.topic}` : ''}
                          </div>
                        </div>
                      ) : (
                        <>
                          <div
                            className="card-jp"
                            style={isReversed ? { fontFamily: "'DM Serif Display', serif", fontSize: '1.9rem' } : undefined}
                          >
                            {isReversed ? currentCard?.en : currentFrontWord}
                          </div>
                          {!isReversed && currentHasKanji && currentCard.kanji !== currentFrontWord && (
                            <div className="card-kanji">{currentCard.kanji}</div>
                          )}
                          <div className="n3v-meta-badge">
                            Week {currentCard?.week} · Day {currentCard?.day}
                            {currentCard?.topic ? ` · ${currentCard.topic}` : ''}
                          </div>
                        </>
                      )}

                      <span className="tap-hint">
                        {isAudioOnly ? 'tap card to reveal meaning' : 'tap to reveal'}
                      </span>
                    </div>

                    {/* ── BACK FACE ── */}
                    <div className="card-face back n3v-back-face">
                      <Motion.div className="swipe-bg-overlay" style={{ backgroundColor: bgOverlay }} />
                      <Motion.div className="swipe-stamp got" style={{ opacity: gotOpacity }}>
                        ✓ 正解
                      </Motion.div>
                      <Motion.div className="swipe-stamp again" style={{ opacity: againOpacity }}>
                        ✗ 間違い
                      </Motion.div>

                      <span className="card-label">
                        {isAudioOnly ? 'Meaning & Word' : isReversed ? 'Japanese · N3' : 'Reading & Meaning'}
                      </span>

                      <CardTopRight
                        week={currentCard?.week}
                        day={currentCard?.day}
                        showAudio={Boolean(currentWordAudio)}
                        isPlaying={playingTarget === 'word'}
                        onPlayAudio={(e) => playAudio(currentWordAudio, 'word', e)}
                      />

                      <div className="n3v-back-content">
                        {isReversed ? (
                          <>
                            <div className="n3v-back-word-row">
                              <span className="n3v-back-main-jp">{currentFrontWord}</span>
                              {currentHasKanji && currentCard.kanji !== currentFrontWord && (
                                <span className="n3v-back-reading">（{currentCard.kanji}）</span>
                              )}
                            </div>
                            <div className="n3v-back-en-sub">{currentCard?.en}</div>
                          </>
                        ) : (
                          <>
                            {currentCard?.jp && (
                              <div className="n3v-back-reading-hero">{currentCard.jp}</div>
                            )}
                            {currentHasKanji && (
                              <div className="n3v-back-kanji-sub">{currentCard.kanji}</div>
                            )}
                            <div className="card-en n3v-back-en">{currentCard?.en}</div>
                          </>
                        )}

                        {currentHasExample && (
                          <div className="n3v-example-box">
                            <div className="n3v-example-header">
                              <div className="n3v-example-jp">{currentCard.example_jp}</div>
                              {currentExampleAudio && (
                                <button
                                  type="button"
                                  className={`card-audio-btn n3v-example-audio-btn${playingTarget === 'example' ? ' playing' : ''}`}
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => playAudio(currentExampleAudio, 'example', e)}
                                  disabled={playingTarget === 'example'}
                                  aria-label="Play example sentence pronunciation"
                                  title="Play example sentence (E)"
                                >
                                  <SpeakerIcon size={13} />
                                </button>
                              )}
                            </div>
                            {currentCard.example_reading && (
                              <div className="n3v-example-reading">{currentCard.example_reading}</div>
                            )}
                            {currentCard.example_en && (
                              <div className="n3v-example-en">{currentCard.example_en}</div>
                            )}
                          </div>
                        )}
                      </div>

                      <span className="tap-hint">tap to flip back</span>
                    </div>
                  </div>
                </Motion.div>
              </div>

              <div className="nav">
                <button
                  type="button"
                  className="nav-btn"
                  onClick={prevCard}
                  disabled={safeIndex === 0}
                >
                  ← Prev
                </button>
                <div className="progress-ring">
                  <svg width="52" height="52" viewBox="0 0 52 52">
                    <circle className="bg" cx="26" cy="26" r="22" fill="none" strokeWidth="3" />
                    <circle
                      className="fg"
                      cx="26"
                      cy="26"
                      r="22"
                      fill="none"
                      strokeWidth="3"
                      strokeDasharray="138.2"
                      strokeDashoffset={ringOffset}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>
                    {safeIndex + 1}
                    <br />
                    <span style={{ fontSize: '0.5rem', color: 'var(--border)' }}>
                      {localDeck.length}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  className="nav-btn"
                  onClick={nextCard}
                  disabled={safeIndex === localDeck.length - 1}
                >
                  Next →
                </button>
              </div>

              <div className="score-row" style={{ display: isFlipped ? 'flex' : 'none' }}>
                <button
                  type="button"
                  className="score-btn wrong"
                  onClick={() => triggerSwipe(-1)}
                >
                  ✗ Again
                </button>
                <button
                  type="button"
                  className="score-btn right"
                  onClick={() => triggerSwipe(1)}
                >
                  ✓ Got it
                </button>
              </div>

              <div className="bottom-row">
                <button type="button" className="shuffle-btn" onClick={handleShuffle}>
                  ⇄ Shuffle deck
                </button>
                <button
                  type="button"
                  className={`reverse-btn ${isReversed ? 'active' : ''}`}
                  onClick={toggleReverse}
                >
                  ⇅ Reverse mode
                </button>
                <button
                  type="button"
                  className={`audio-only-btn ${isAudioOnly ? 'active' : ''}`}
                  onClick={toggleAudioOnly}
                >
                  🔊 Audio only
                </button>
                <button type="button" className="reset-btn" onClick={handleResetStudy}>
                  ↻ Reset
                </button>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
