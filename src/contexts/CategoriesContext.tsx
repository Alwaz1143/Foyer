"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import { doc, collection as fsCollection, getDoc, getDocs } from "firebase/firestore";
import { useFirestoreSync } from "@/hooks/useFirestoreSync";
import { defaultCategories } from "@/lib/defaults";
import { generateSiteId, generateCategoryId, getRootDomain } from "@/lib/utils";
import { foyerKey } from "@/lib/storage";
import { classifySite } from "@/lib/classifySite";
import { normalizeUrl } from "@/lib/normalizeUrl";
import type { Category, Website, ParsedBookmark } from "@/lib/types";
import type { ClassificationResult } from "@/lib/classifySite";

interface CategoriesContextValue {
  categories: Category[];
  favorites: string[];
  loading: boolean;
  addSite: (name: string, url: string, categoryId: string, customIcon?: string) => void;
  editSite: (catIndex: number, siteIndex: number, updates: Partial<Website>) => void;
  deleteSite: (catIndex: number, siteIndex: number) => void;
  moveSite: (fromCatIdx: number, fromSiteIdx: number, toCatIdx: number, toSiteIdx: number) => void;
  addCategory: (name: string, icon: string) => void;
  editCategory: (catIndex: number, name: string, icon: string) => void;
  deleteCategory: (catIndex: number) => void;
  reorderCategories: (fromIdx: number, toIdx: number) => void;
  replaceAll: (newCategories: Category[]) => void;
  addFavorite: (siteId: string, insertIndex?: number) => boolean;
  removeFavorite: (siteId: string) => void;
  toggleFavorite: (siteId: string) => boolean;
  reorderFavorites: (fromIdx: number, toIdx: number) => void;
  importBookmarks: (
    bookmarks: ParsedBookmark[],
    opts?: { autoCreateCategories?: boolean; categoryOverrides?: Record<string, string>; autoImportHighConfidence?: boolean }
  ) => { added: number; skipped: number; uncategorized: ParsedBookmark[]; createdCategories: string[]; pending: { bookmark: ParsedBookmark; classification: ClassificationResult }[] };
}

const CategoriesContext = createContext<CategoriesContextValue | null>(null);

function ensureSiteIds(cats: Category[]): { categories: Category[]; changed: boolean } {
  let changed = false;
  const normalized = cats.map((cat) => {
    const sites = (cat.websites || []).map((site) => {
      if (site.id && site.id.trim()) return site;
      changed = true;
      return { ...site, id: generateSiteId() };
    });
    return { ...cat, websites: sites };
  });
  return { categories: normalized, changed };
}

function pruneFavoriteIds(favIds: string[], cats: Category[]): string[] {
  const validIds = new Set<string>();
  for (const cat of cats) {
    for (const site of cat.websites) {
      if (site.id) validIds.add(site.id);
    }
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of favIds) {
    if (validIds.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

function parseStoredFavorites(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
    }
  } catch { /* ignore */ }
  return [];
}

export function CategoriesProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const { scheduleSync, forceSync, initKnownIds } = useFirestoreSync();

  const prevUidRef = useRef<string | null>(null);
  const uidRef = useRef<string | null>(null);
  uidRef.current = user?.uid || null;
  const categoriesRef = useRef<Category[]>(categories);
  categoriesRef.current = categories;
  const favoritesRef = useRef<string[]>(favorites);
  favoritesRef.current = favorites;

  // Unified loading effect — gated on auth resolution to avoid stale-key reads and double-renders.
  // Uses a `cancelled` flag so stale async Firestore responses can't race after user changes.
  useEffect(() => {
    // Wait until Firebase Auth has resolved — prevents reading the wrong localStorage key
    // while user is transiently null during the auth handshake.
    if (authLoading) return;

    let cancelled = false;

    if (!user) {
      // ── Unauthenticated path ─────────────────────────────────────────────
      const key = foyerKey("categories", null);
      const favKey = foyerKey("favorites", null);
      const local = localStorage.getItem(key) || localStorage.getItem("categories");
      let initialCats: Category[] = [];
      if (local) {
        try {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) {
            const { categories: withIds, changed } = ensureSiteIds(parsed);
            initialCats = withIds;
            if (changed) localStorage.setItem(key, JSON.stringify(withIds));
          }
        } catch { /* ignore parse errors */ }
      } else {
        const seeded = JSON.parse(JSON.stringify(defaultCategories)) as Category[];
        initialCats = ensureSiteIds(seeded).categories;
        localStorage.setItem(key, JSON.stringify(initialCats));
      }
      const initialFavs = pruneFavoriteIds(
        parseStoredFavorites(localStorage.getItem(favKey)),
        initialCats
      );
      if (!cancelled) {
        setCategories(initialCats);
        setFavorites(initialFavs);
        setLoading(false);
      }
      return;
    }

    // ── Authenticated path ───────────────────────────────────────────────
    const uid = user.uid;

    // Clear state when the logged-in user changes
    if (prevUidRef.current !== null && prevUidRef.current !== uid) {
      setCategories([]);
      setFavorites([]);
      setLoading(true);
    }
    prevUidRef.current = uid;

    const catKey = foyerKey("categories", uid);
    const favKey = foyerKey("favorites", uid);

    // ── Instant paint from localStorage ─────────────────────────────────────
    const cached = localStorage.getItem(catKey);
    const cachedFavs = parseStoredFavorites(localStorage.getItem(favKey));
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          const { categories: withIds } = ensureSiteIds(parsed);
          if (!cancelled) {
            setCategories(withIds);
            setFavorites(pruneFavoriteIds(cachedFavs, withIds));
          }
        }
      } catch { /* ignore */ }
    }

    (async () => {
      try {
        const [catsSnap, userSnap] = await Promise.all([
          getDocs(fsCollection(db, "users", uid, "categories")),
          getDoc(doc(db, "users", uid)),
        ]);
        if (cancelled) return;

        const remoteFavsRaw = userSnap.exists() ? userSnap.data()?.favorites : undefined;
        const remoteFavs = Array.isArray(remoteFavsRaw)
          ? remoteFavsRaw.filter((id): id is string => typeof id === "string" && id.length > 0)
          : null;

        if (!catsSnap.empty) {
          const sortedCats = catsSnap.docs
            .sort((a, b) => (a.data().orderIndex ?? 999) - (b.data().orderIndex ?? 999))
            .map((d) => ({ id: d.id, name: d.data().name, icon: d.data().icon }));

          // ── Parallel fetch all websites ───────────────────────────────────
          const sitesResults = await Promise.all(
            sortedCats.map((cat) =>
              getDocs(fsCollection(db, "users", uid, "categories", cat.id, "websites"))
            )
          );
          if (cancelled) return;

          const loaded: Category[] = sortedCats.map((cat, i) => {
            const sitesSnap = sitesResults[i];
            const sortedSites = sitesSnap.docs
              .sort((a, b) => (a.data().orderIndex ?? 999) - (b.data().orderIndex ?? 999))
              .map((s) => ({ id: s.id, name: s.data().name, url: s.data().url, domain: s.data().domain, customIcon: s.data().customIcon } as Website));
            return { id: cat.id, name: cat.name, icon: cat.icon || "", websites: sortedSites };
          });

          // ── Dedup pass ──────────────────────────────────────────────────
          let dedupNeeded = false;
          const deduped = loaded.map((cat) => {
            const seen = new Map<string, Website>();
            for (const site of cat.websites) {
              const key = normalizeUrl(site.url);
              if (!seen.has(key)) {
                seen.set(key, site);
              } else {
                dedupNeeded = true;
              }
            }
            return { ...cat, websites: Array.from(seen.values()) };
          });

          const resolvedFavs = pruneFavoriteIds(remoteFavs ?? cachedFavs, deduped);

          if (cancelled) return;
          setCategories(deduped);
          setFavorites(resolvedFavs);
          localStorage.setItem(catKey, JSON.stringify(deduped));
          localStorage.setItem(favKey, JSON.stringify(resolvedFavs));
          initKnownIds(deduped);
          if (dedupNeeded) {
            console.info("Foyer: deduplicated sites detected and cleaned.");
            await forceSync(deduped, resolvedFavs);
          }
        } else {
          // Firestore returned empty — check localStorage first
          const sentinelKey = foyerKey("defaultsSeeded", uid);
          const local = localStorage.getItem(catKey);
          if (local) {
            try {
              const parsed = JSON.parse(local);
              if (Array.isArray(parsed) && parsed.length > 0) {
                const { categories: withIds } = ensureSiteIds(parsed);
                const resolvedFavs = pruneFavoriteIds(remoteFavs ?? cachedFavs, withIds);
                if (cancelled) return;
                setCategories(withIds);
                setFavorites(resolvedFavs);
                localStorage.setItem(catKey, JSON.stringify(withIds));
                localStorage.setItem(favKey, JSON.stringify(resolvedFavs));
                initKnownIds(withIds);
                await forceSync(withIds, resolvedFavs);
                return;
              }
            } catch { /* ignore parse */ }
          }
          if (localStorage.getItem(sentinelKey) === "true") return;
          const data: Category[] = ensureSiteIds(JSON.parse(JSON.stringify(defaultCategories))).categories;
          const resolvedFavs = pruneFavoriteIds(remoteFavs ?? cachedFavs, data);
          if (cancelled) return;
          setCategories(data);
          setFavorites(resolvedFavs);
          if (!localStorage.getItem(catKey)) {
            localStorage.setItem(catKey, JSON.stringify(data));
          }
          localStorage.setItem(favKey, JSON.stringify(resolvedFavs));
          localStorage.setItem(sentinelKey, "true");
          initKnownIds(data);
          await forceSync(data, resolvedFavs);
        }
      } catch (err) {
        console.error("Firestore load failed, falling back to localStorage:", err);
        if (cancelled) return;
        const sentinelKey = foyerKey("defaultsSeeded", uid);
        const local = localStorage.getItem(catKey) || localStorage.getItem("categories");
        if (local) {
          try {
            const parsed = JSON.parse(local);
            if (Array.isArray(parsed)) {
              const { categories: withIds } = ensureSiteIds(parsed);
              setCategories(withIds);
              setFavorites(pruneFavoriteIds(cachedFavs, withIds));
            }
          } catch { /* ignore */ }
        } else if (!localStorage.getItem(sentinelKey)) {
          const seeded = ensureSiteIds(JSON.parse(JSON.stringify(defaultCategories))).categories;
          setCategories(seeded);
          setFavorites([]);
          if (!localStorage.getItem(catKey)) {
            localStorage.setItem(catKey, JSON.stringify(seeded));
          }
          localStorage.setItem(sentinelKey, "true");
        }
      }
      if (!cancelled) setLoading(false);
    })();

    return () => { cancelled = true; };
  }, [user, authLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  const persistFavorites = useCallback((nextFavs: string[], cats: Category[]) => {
    setFavorites(nextFavs);
    localStorage.setItem(foyerKey("favorites", uidRef.current), JSON.stringify(nextFavs));
    scheduleSync(cats, nextFavs);
  }, [scheduleSync]);

  const addSite = useCallback((name: string, url: string, categoryId: string, customIcon?: string) => {
    const prev = categoriesRef.current;
    const next = prev.map((c) => ({ ...c, websites: [...c.websites] }));
    const cat = next.find((c) => c.id === categoryId);
    if (!cat) return;
    const domain = getRootDomain(url);
    cat.websites.push({ id: generateSiteId(), name, url, domain, customIcon: customIcon || "" });
    setCategories(next);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(next));
    scheduleSync(next, favoritesRef.current);
  }, [scheduleSync]);

  const editSite = useCallback((catIndex: number, siteIndex: number, updates: Partial<Website>) => {
    const prev = categoriesRef.current;
    const next = prev.map((c) => ({ ...c, websites: [...c.websites] }));
    Object.assign(next[catIndex].websites[siteIndex], updates);
    setCategories(next);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(next));
    scheduleSync(next, favoritesRef.current);
  }, [scheduleSync]);

  const deleteSite = useCallback((catIndex: number, siteIndex: number) => {
    const prev = categoriesRef.current;
    const next = prev.map((c) => ({ ...c, websites: [...c.websites] }));
    const [removed] = next[catIndex].websites.splice(siteIndex, 1);
    setCategories(next);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(next));

    let nextFavs = favoritesRef.current;
    if (removed?.id && nextFavs.includes(removed.id)) {
      nextFavs = nextFavs.filter((id) => id !== removed.id);
      setFavorites(nextFavs);
      localStorage.setItem(foyerKey("favorites", uidRef.current), JSON.stringify(nextFavs));
    }
    scheduleSync(next, nextFavs);
  }, [scheduleSync]);

  const moveSite = useCallback((fromCatIdx: number, fromSiteIdx: number, toCatIdx: number, toSiteIdx: number) => {
    const prev = categoriesRef.current;
    const next = prev.map((c) => ({ ...c, websites: [...c.websites] }));
    const [site] = next[fromCatIdx].websites.splice(fromSiteIdx, 1);
    if (!site) return;
    const adjustedIdx = fromCatIdx === toCatIdx && fromSiteIdx < toSiteIdx ? toSiteIdx - 1 : toSiteIdx;
    next[toCatIdx].websites.splice(adjustedIdx, 0, site);
    setCategories(next);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(next));
    scheduleSync(next, favoritesRef.current);
  }, [scheduleSync]);

  const addCategory = useCallback((name: string, icon: string) => {
    const prev = categoriesRef.current;
    const existingIds = new Set(prev.map((c) => c.id));
    const newCat: Category = { id: generateCategoryId(name, existingIds), name, icon: icon || "📁", websites: [] };
    const next = [...prev, newCat];
    setCategories(next);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(next));
    scheduleSync(next, favoritesRef.current);
  }, [scheduleSync]);

  const editCategory = useCallback((catIndex: number, name: string, icon: string) => {
    const prev = categoriesRef.current;
    const next = [...prev];
    next[catIndex] = { ...next[catIndex], name, icon };
    setCategories(next);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(next));
    scheduleSync(next, favoritesRef.current);
  }, [scheduleSync]);

  const deleteCategory = useCallback((catIndex: number) => {
    const prev = categoriesRef.current;
    const next = prev.filter((_, i) => i !== catIndex);
    setCategories(next);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(next));

    const nextFavs = pruneFavoriteIds(favoritesRef.current, next);
    setFavorites(nextFavs);
    localStorage.setItem(foyerKey("favorites", uidRef.current), JSON.stringify(nextFavs));
    scheduleSync(next, nextFavs);
  }, [scheduleSync]);

  const reorderCategories = useCallback((fromIdx: number, toIdx: number) => {
    const prev = categoriesRef.current;
    const next = [...prev];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setCategories(next);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(next));
    scheduleSync(next, favoritesRef.current);
  }, [scheduleSync]);

  const replaceAll = useCallback((newCats: Category[]) => {
    const { categories: withIds } = ensureSiteIds(newCats);
    const nextFavs = pruneFavoriteIds(favoritesRef.current, withIds);
    setCategories(withIds);
    setFavorites(nextFavs);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(withIds));
    localStorage.setItem(foyerKey("favorites", uidRef.current), JSON.stringify(nextFavs));
    forceSync(withIds, nextFavs);
  }, [forceSync]);

  const addFavorite = useCallback((siteId: string, insertIndex?: number): boolean => {
    if (!siteId) return false;
    const prev = favoritesRef.current;
    const existingIdx = prev.indexOf(siteId);
    const next = [...prev];

    if (existingIdx >= 0) {
      if (insertIndex === undefined) return false;
      next.splice(existingIdx, 1);
      const adjusted = existingIdx < insertIndex ? insertIndex - 1 : insertIndex;
      next.splice(Math.max(0, Math.min(adjusted, next.length)), 0, siteId);
      persistFavorites(next, categoriesRef.current);
      return false;
    }

    if (insertIndex !== undefined) {
      next.splice(Math.max(0, Math.min(insertIndex, next.length)), 0, siteId);
    } else {
      next.push(siteId);
    }
    persistFavorites(next, categoriesRef.current);
    return true;
  }, [persistFavorites]);

  const removeFavorite = useCallback((siteId: string) => {
    const prev = favoritesRef.current;
    if (!prev.includes(siteId)) return;
    const next = prev.filter((id) => id !== siteId);
    persistFavorites(next, categoriesRef.current);
  }, [persistFavorites]);

  const toggleFavorite = useCallback((siteId: string): boolean => {
    const prev = favoritesRef.current;
    if (prev.includes(siteId)) {
      persistFavorites(prev.filter((id) => id !== siteId), categoriesRef.current);
      return false;
    }
    persistFavorites([...prev, siteId], categoriesRef.current);
    return true;
  }, [persistFavorites]);

  const reorderFavorites = useCallback((fromIdx: number, toIdx: number) => {
    const prev = favoritesRef.current;
    if (fromIdx < 0 || fromIdx >= prev.length) return;
    const next = [...prev];
    const [moved] = next.splice(fromIdx, 1);
    const adjustedIdx = fromIdx < toIdx ? toIdx - 1 : toIdx;
    next.splice(Math.max(0, Math.min(adjustedIdx, next.length)), 0, moved);
    persistFavorites(next, categoriesRef.current);
  }, [persistFavorites]);

  const importBookmarks = useCallback((
    bookmarks: ParsedBookmark[],
    opts?: { autoCreateCategories?: boolean; categoryOverrides?: Record<string, string>; autoImportHighConfidence?: boolean }
  ): { added: number; skipped: number; uncategorized: ParsedBookmark[]; createdCategories: string[]; pending: { bookmark: ParsedBookmark; classification: ClassificationResult }[] } => {
    const autoCreate = opts?.autoCreateCategories ?? false;
    const overrides = opts?.categoryOverrides ?? {};
    const highConfidenceOnly = opts?.autoImportHighConfidence ?? false;

    const currentCats = categoriesRef.current;

    const result = { added: 0, skipped: 0, uncategorized: [] as ParsedBookmark[], createdCategories: [] as string[], pending: [] as { bookmark: ParsedBookmark; classification: ClassificationResult }[] };
    const next = currentCats.map((c) => ({ ...c, websites: [...c.websites] }));
    const existingUrls = new Set<string>();
    const existingIds = new Set(next.map((c) => c.id));
    for (const cat of next) {
      for (const site of cat.websites) {
        existingUrls.add(normalizeUrl(site.url));
      }
    }

    for (const bookmark of bookmarks) {
      const normalUrl = normalizeUrl(bookmark.url);
      if (existingUrls.has(normalUrl)) {
        result.skipped++;
        continue;
      }

      const overrideCategoryId = overrides[normalUrl];
      if (overrideCategoryId) {
        const cat = next.find((c) => c.id === overrideCategoryId);
        if (cat) {
          const domain = getRootDomain(bookmark.url);
          cat.websites.push({
            id: generateSiteId(),
            name: bookmark.title,
            url: bookmark.url,
            domain,
            customIcon: bookmark.icon || "",
          });
          existingUrls.add(normalUrl);
          result.added++;
          continue;
        }
      }

      const classification = classifySite(bookmark.title, bookmark.url, next, bookmark.folder);

      if (highConfidenceOnly && classification.confidence !== "high") {
        result.pending.push({ bookmark, classification });
        continue;
      }

      let categoryId = classification.categoryId;
      if (!categoryId && autoCreate && classification.suggestedCategoryName) {
        const newId = generateCategoryId(classification.suggestedCategoryName, existingIds);
        const newCategory: Category = {
          id: newId,
          name: classification.suggestedCategoryName,
          icon: "📁",
          websites: [],
        };
        next.push(newCategory);
        existingIds.add(newId);
        categoryId = newId;
        result.createdCategories.push(classification.suggestedCategoryName);
      }

      if (categoryId) {
        const cat = next.find((c) => c.id === categoryId);
        if (cat) {
          const domain = getRootDomain(bookmark.url);
          cat.websites.push({
            id: generateSiteId(),
            name: bookmark.title,
            url: bookmark.url,
            domain,
            customIcon: bookmark.icon || "",
          });
          existingUrls.add(normalUrl);
          result.added++;
        } else {
          result.uncategorized.push(bookmark);
        }
      } else {
        result.uncategorized.push(bookmark);
      }
    }

    if (autoCreate && result.uncategorized.length > 0) {
      const existingIds = new Set(next.map((c) => c.id));
      const stillUncategorized: ParsedBookmark[] = [];

      const folderMap = new Map<string, ParsedBookmark[]>();
      for (const b of result.uncategorized) {
        const key = b.folder || "";
        if (!folderMap.has(key)) folderMap.set(key, []);
        folderMap.get(key)!.push(b);
      }

      for (const [folder, folderBookmarks] of folderMap) {
        if (!folder) {
          stillUncategorized.push(...folderBookmarks);
          continue;
        }
        if (folderBookmarks.length >= 2) {
          const sectionName = folder;
          const newId = generateCategoryId(sectionName, existingIds);
          existingIds.add(newId);
          const section: Category = {
            id: newId,
            name: sectionName,
            icon: "📁",
            websites: folderBookmarks.map((b) => ({
              id: generateSiteId(),
              name: b.title,
              url: b.url,
              domain: getRootDomain(b.url),
              customIcon: b.icon || "",
            })),
          };
          next.push(section);
          result.added += folderBookmarks.length;
          result.createdCategories.push(sectionName);
        } else {
          stillUncategorized.push(...folderBookmarks);
        }
      }

      const domainMap = new Map<string, ParsedBookmark[]>();
      for (const b of stillUncategorized) {
        const domain = getRootDomain(b.url);
        if (!domainMap.has(domain)) domainMap.set(domain, []);
        domainMap.get(domain)!.push(b);
      }

      const domainUncategorized: ParsedBookmark[] = [];
      for (const [domain, domainBookmarks] of domainMap) {
        if (domainBookmarks.length >= 3) {
          const sectionName = domain.charAt(0).toUpperCase() + domain.slice(1);
          const newId = generateCategoryId(sectionName, existingIds);
          existingIds.add(newId);
          const section: Category = {
            id: newId,
            name: sectionName,
            icon: "🌐",
            websites: domainBookmarks.map((b) => ({
              id: generateSiteId(),
              name: b.title,
              url: b.url,
              domain,
              customIcon: b.icon || "",
            })),
          };
          next.push(section);
          result.added += domainBookmarks.length;
          result.createdCategories.push(sectionName);
        } else {
          domainUncategorized.push(...domainBookmarks);
        }
      }

      if (domainUncategorized.length > 0) {
        const sectionName = "Uncategorized";
        const newId = generateCategoryId(sectionName, existingIds);
        const section: Category = {
          id: newId,
          name: sectionName,
          icon: "📂",
          websites: domainUncategorized.map((b) => ({
            id: generateSiteId(),
            name: b.title,
            url: b.url,
            domain: getRootDomain(b.url),
            customIcon: b.icon || "",
          })),
        };
        next.push(section);
        result.added += domainUncategorized.length;
        result.createdCategories.push(sectionName);
      }

      result.uncategorized = [];
    }

    setCategories(next);
    localStorage.setItem(foyerKey("categories", uidRef.current), JSON.stringify(next));
    forceSync(next, favoritesRef.current);
    return result;
  }, [forceSync]);

  return (
    <CategoriesContext.Provider value={{
      categories, favorites, loading,
      addSite, editSite, deleteSite, moveSite,
      addCategory, editCategory, deleteCategory, reorderCategories,
      replaceAll,
      addFavorite, removeFavorite, toggleFavorite, reorderFavorites,
      importBookmarks,
    }}>
      {children}
    </CategoriesContext.Provider>
  );
}

export function useCategories() {
  const ctx = useContext(CategoriesContext);
  if (!ctx) throw new Error("useCategories must be used within a CategoriesProvider");
  return ctx;
}
