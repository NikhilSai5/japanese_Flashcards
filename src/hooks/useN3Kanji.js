import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../config/supabase';

const PAGE_SIZE = 1000;

async function fetchAllRows(tableName, orderColumns) {
  let allData = [];
  let from = 0;
  let hasMore = true;

  while (hasMore) {
    let query = supabase.from(tableName).select('*');
    for (const col of orderColumns) {
      query = query.order(col, { ascending: true, nullsFirst: false });
    }
    const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
    if (error) throw error;

    const batch = data || [];
    allData = allData.concat(batch);
    hasMore = batch.length === PAGE_SIZE;
    from += PAGE_SIZE;
  }

  return allData;
}

export function useN3Kanji(initialMode = 'reading') {
  const [readingList, setReadingList] = useState([]);
  const [vocabList, setVocabList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Active sub-tab / mode: 'reading' | 'vocab'
  const [activeMode, setActiveMode] = useState(initialMode === 'vocab' ? 'vocab' : 'reading');
  const [selectedLessons, setSelectedLessons] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadAll = useCallback(async () => {
    const [readingData, vocabData] = await Promise.all([
      fetchAllRows('n3_kanji_reading', ['lesson', 'kanji_number', 'id']),
      fetchAllRows('n3_kanji_vocab', ['lesson', 'id']),
    ]);
    return { readingData, vocabData };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadAll()
      .then(({ readingData, vocabData }) => {
        if (cancelled) return;
        setReadingList(readingData);
        setVocabList(vocabData);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Error fetching N3 kanji data from Supabase:', err);
        setError(err.message || 'Failed to load N3 Kanji data from Supabase');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  const refetch = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const { readingData, vocabData } = await loadAll();
      setReadingList(readingData);
      setVocabList(vocabData);
    } catch (err) {
      console.error('Error fetching N3 kanji data from Supabase:', err);
      setError(err.message || 'Failed to load N3 Kanji data from Supabase');
    } finally {
      setIsLoading(false);
    }
  }, [loadAll]);

  // Derived current raw list based on active mode
  const currentRawList = useMemo(() => {
    return activeMode === 'reading' ? readingList : vocabList;
  }, [activeMode, readingList, vocabList]);

  // Extract unique sorted lesson numbers (e.g. [1, 2, ..., 20])
  const lessons = useMemo(() => {
    return [
      ...new Set(
        currentRawList
          .map((item) => Number(item.lesson))
          .filter((n) => Number.isFinite(n) && n > 0)
      ),
    ].sort((a, b) => a - b);
  }, [currentRawList]);

  // Derive activeLessons safely against available lessons
  const activeLessons = useMemo(() => {
    if (lessons.length === 0) return new Set();
    if (!selectedLessons || selectedLessons.size === 0) {
      return new Set(lessons);
    }
    const valid = new Set([...selectedLessons].filter((l) => lessons.includes(l)));
    return valid.size > 0 ? valid : new Set(lessons);
  }, [lessons, selectedLessons]);

  // Map lesson number -> topic name from n3_kanji_reading (shared across Reading & Vocab)
  const lessonTopics = useMemo(() => {
    const topics = {};
    for (const item of readingList) {
      const lessonNum = Number(item.lesson);
      const topicName = typeof item.topic === 'string' ? item.topic.trim() : '';
      if (Number.isFinite(lessonNum) && lessonNum > 0 && topicName && !topics[lessonNum]) {
        topics[lessonNum] = topicName;
      }
    }
    return topics;
  }, [readingList]);

  const toggleActiveLesson = useCallback((lesson) => {
    const num = Number(lesson);
    setSelectedLessons((prev) => {
      const base = prev && prev.size > 0 ? new Set(prev) : new Set(lessons);
      if (base.has(num)) {
        base.delete(num);
      } else {
        base.add(num);
      }
      return base.size === 0 ? new Set([num]) : base;
    });
  }, [lessons]);

  const selectAllLessons = useCallback(() => {
    setSelectedLessons(null);
  }, []);

  const resetToLesson1 = useCallback(() => {
    if (lessons.length > 0) {
      setSelectedLessons(new Set([lessons[0]]));
    } else {
      setSelectedLessons(new Set([1]));
    }
  }, [lessons]);

  const setActiveLesson = useCallback((selected) => {
    if (selected === 'all') {
      setSelectedLessons(null);
    } else {
      setSelectedLessons(new Set([Number(selected)]));
    }
  }, []);

  // Filter current deck based on activeLessons and searchQuery
  const filteredDeck = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return currentRawList.filter((item) => {
      const itemLesson = Number(item.lesson);
      const matchesLesson =
        activeLessons.size === 0 ||
        activeLessons.size === lessons.length ||
        activeLessons.has(itemLesson);

      if (!matchesLesson) return false;
      if (!q) return true;

      const topicMatch =
        (item.topic && item.topic.toLowerCase().includes(q)) ||
        (lessonTopics[itemLesson] && lessonTopics[itemLesson].toLowerCase().includes(q));

      if (activeMode === 'reading') {
        return (
          (item.kanji && item.kanji.includes(q)) ||
          (item.meaning_en && item.meaning_en.toLowerCase().includes(q)) ||
          (item.onyomi && item.onyomi.toLowerCase().includes(q)) ||
          (item.kunyomi && item.kunyomi.toLowerCase().includes(q)) ||
          topicMatch
        );
      }

      return (
        (item.word_kanji && item.word_kanji.includes(q)) ||
        (item.reading_hiragana && item.reading_hiragana.includes(q)) ||
        (item.meaning_en && item.meaning_en.toLowerCase().includes(q)) ||
        (item.kanji && item.kanji.includes(q)) ||
        topicMatch
      );
    });
  }, [currentRawList, activeLessons, lessons.length, searchQuery, activeMode, lessonTopics]);

  return {
    readingList,
    vocabList,
    deck: filteredDeck,
    lessons,
    lessonTopics,
    activeLessons,
    setActiveLessons: setSelectedLessons,
    toggleActiveLesson,
    selectAllLessons,
    resetToLesson1,
    setActiveLesson,
    activeMode,
    setActiveMode,
    searchQuery,
    setSearchQuery,
    isLoading,
    error,
    refetch,
  };
}
