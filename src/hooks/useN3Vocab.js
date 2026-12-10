import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../config/supabase';

const PAGE_SIZE = 1000;

async function fetchAllN3Vocab() {
  let allData = [];
  let from = 0;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from('n3_vocab')
      .select('id, week, day, topic, jp, kanji, en, example_jp, example_reading, example_en')
      .order('week', { ascending: true, nullsFirst: false })
      .order('day', { ascending: true, nullsFirst: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;

    const batch = data || [];
    allData = allData.concat(batch);
    hasMore = batch.length === PAGE_SIZE;
    from += PAGE_SIZE;
  }

  return allData;
}

export function makeDayKey(week, day) {
  return `${Number(week)}-${Number(day)}`;
}

export function useN3Vocab() {
  const [allCards, setAllCards] = useState([]);
  const [selectedWeek, setSelectedWeek] = useState('all');
  const [selectedDayKeys, setSelectedDayKeys] = useState(null); // null = all days in selectedWeek
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchAllN3Vocab()
      .then((data) => {
        if (cancelled) return;
        setAllCards(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Error fetching N3 vocab from Supabase:', err);
        setError(err.message || 'Failed to load N3 Vocab from Supabase');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const refetch = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await fetchAllN3Vocab();
      setAllCards(data);
    } catch (err) {
      console.error('Error fetching N3 vocab from Supabase:', err);
      setError(err.message || 'Failed to load N3 Vocab from Supabase');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Sorted unique week numbers (1..6)
  const weeks = useMemo(() => {
    return [
      ...new Set(
        allCards
          .map((item) => Number(item.week))
          .filter((w) => Number.isFinite(w) && w > 0)
      ),
    ].sort((a, b) => a - b);
  }, [allCards]);

  // Unique (week, day) entries with topic name and card count
  const dayEntries = useMemo(() => {
    const map = new Map();
    for (const item of allCards) {
      const week = Number(item.week);
      const day = Number(item.day);
      if (!Number.isFinite(week) || !Number.isFinite(day) || week <= 0 || day <= 0) continue;

      const key = makeDayKey(week, day);
      const topic = typeof item.topic === 'string' ? item.topic.trim() : '';

      if (!map.has(key)) {
        map.set(key, {
          key,
          week,
          day,
          topic,
          label: `Week ${week} - Day ${day}${topic ? `: ${topic}` : ''}`,
          count: 1,
        });
      } else {
        const existing = map.get(key);
        existing.count += 1;
        if (!existing.topic && topic) {
          existing.topic = topic;
          existing.label = `Week ${week} - Day ${day}: ${topic}`;
        }
      }
    }

    return [...map.values()].sort((a, b) => (a.week !== b.week ? a.week - b.week : a.day - b.day));
  }, [allCards]);

  // Visible day entries scoped by selectedWeek
  const visibleDayEntries = useMemo(() => {
    if (selectedWeek === 'all') return dayEntries;
    return dayEntries.filter((entry) => entry.week === Number(selectedWeek));
  }, [dayEntries, selectedWeek]);

  // Active day keys resolved against visibleDayEntries
  const activeDayKeys = useMemo(() => {
    if (visibleDayEntries.length === 0) return new Set();
    const visibleKeys = new Set(visibleDayEntries.map((d) => d.key));
    if (!selectedDayKeys || selectedDayKeys.size === 0) {
      return visibleKeys;
    }
    const valid = new Set([...selectedDayKeys].filter((k) => visibleKeys.has(k)));
    return valid.size > 0 ? valid : visibleKeys;
  }, [visibleDayEntries, selectedDayKeys]);

  // Select a week filter ('all' or 1..6) and show all days in that week
  const selectWeek = useCallback((week) => {
    setSelectedWeek(week === 'all' ? 'all' : Number(week));
    setSelectedDayKeys(null);
  }, []);

  // Toggle an individual Week-Day entry.
  // When all days in the current scope are selected (selectedDayKeys === null),
  // clicking a single day focuses on that day; subsequent clicks toggle days on/off.
  const toggleDayKey = useCallback((key) => {
    setSelectedDayKeys((prev) => {
      if (!prev || prev.size === 0) {
        return new Set([key]);
      }
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next.size === 0 ? new Set([key]) : next;
    });
  }, []);

  // Select only a single day (helpful for focusing on one day directly)
  const selectAllDays = useCallback(() => {
    setSelectedWeek('all');
    setSelectedDayKeys(null);
  }, []);

  const resetToFirstDay = useCallback(() => {
    if (dayEntries.length > 0) {
      const first = dayEntries[0];
      setSelectedWeek(first.week);
      setSelectedDayKeys(new Set([first.key]));
    } else {
      setSelectedWeek(1);
      setSelectedDayKeys(new Set(['1-1']));
    }
  }, [dayEntries]);

  // Filtered deck for study
  const deck = useMemo(() => {
    return allCards.filter((card) => {
      const key = makeDayKey(card.week, card.day);
      return activeDayKeys.size === 0 || activeDayKeys.has(key);
    });
  }, [allCards, activeDayKeys]);

  return {
    allCards,
    deck,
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
  };
}
