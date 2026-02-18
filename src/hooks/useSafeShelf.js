/**
 * useSafeShelf.js
 * ────────────────────────────────────────────────────────────────────
 * Persistent storage hook for the Safety Shelf feature.
 *
 * Rules:
 *   • Products with score > 85 are considered "Safe" products
 *   • Any product can be manually saved via addToShelf()
 *   • autoSave(item) will silently save when score > 85
 *   • safeProducts = subset where score > 85
 */
import { useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const SAFE_SCORE_THRESHOLD = 85;

export function useSafeShelf(userId) {
  const [shelf, setShelf] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const shelfKey = `shelf_${userId || "default"}`;

  // Load from AsyncStorage
  const load = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(shelfKey);
      if (stored) setShelf(JSON.parse(stored));
    } catch {}
    setLoaded(true);
  }, [shelfKey]);

  useEffect(() => {
    load();
  }, [load]);

  // Persist to AsyncStorage whenever shelf changes (after initial load)
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(shelfKey, JSON.stringify(shelf)).catch(() => {});
  }, [shelf, loaded, shelfKey]);

  // Check if an item is already saved (by productName + timestamp)
  const isOnShelf = useCallback(
    (productName, timestamp) =>
      shelf.some(
        (i) => i.productName === productName && i.timestamp === timestamp,
      ),
    [shelf],
  );

  // Add item to shelf (deduplicates by productName + timestamp)
  const addToShelf = useCallback(
    (item) => {
      if (!item) return false;
      const key = (item.productName || "") + (item.timestamp || "");
      const alreadySaved = shelf.some(
        (i) => (i.productName || "") + (i.timestamp || "") === key,
      );
      if (alreadySaved) return false;
      setShelf((prev) => [
        ...prev,
        { ...item, savedAt: new Date().toISOString() },
      ]);
      return true;
    },
    [shelf],
  );

  // Auto-save: silently saves if score > SAFE_SCORE_THRESHOLD
  const autoSave = useCallback(
    (item) => {
      if (!item || item.score == null) return false;
      if (item.score <= SAFE_SCORE_THRESHOLD) return false;
      return addToShelf(item);
    },
    [addToShelf],
  );

  // Remove item by originalIndex in the shelf array
  const removeFromShelf = useCallback((predicate) => {
    setShelf((prev) =>
      prev.filter((item, idx) =>
        typeof predicate === "function"
          ? !predicate(item, idx)
          : idx !== predicate,
      ),
    );
  }, []);

  // Products that qualify as "Safe" (score > 85)
  const safeProducts = shelf.filter(
    (item) => (item.score ?? 0) > SAFE_SCORE_THRESHOLD,
  );

  return {
    shelf,
    safeProducts,
    loaded,
    load,
    addToShelf,
    autoSave,
    removeFromShelf,
    isOnShelf,
    SAFE_SCORE_THRESHOLD,
  };
}
