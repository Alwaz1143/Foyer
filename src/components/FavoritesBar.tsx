"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCategories } from "@/contexts/CategoriesContext";
import type { Website } from "@/lib/types";
import { showToast } from "@/lib/toast";
import {
  clearAllShortcutDragUI,
  getActiveShortcutDrag,
  setActiveShortcutDrag,
} from "@/lib/shortcutDrag";
import {
  closeShortcutContextMenus,
  FAVICON_FALLBACKS,
  openEditSiteModal,
  showContextMenuAt,
} from "@/lib/shortcutHelpers";

interface ResolvedFavorite {
  site: Website;
  categoryIndex: number;
  itemIndex: number;
  favIndex: number;
}

function FavoriteTile({
  entry,
  dropClass,
  onDragStartItem,
  onDragEndItem,
  onRemove,
}: {
  entry: ResolvedFavorite;
  dropClass: string;
  onDragStartItem: (e: React.DragEvent<HTMLDivElement>, entry: ResolvedFavorite) => void;
  onDragEndItem: () => void;
  onRemove: (site: Website) => void;
}) {
  const { site, categoryIndex, itemIndex } = entry;
  const [fallbackIdx, setFallbackIdx] = useState(0);
  const [showInitial, setShowInitial] = useState(false);
  const [mounted, setMounted] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setFallbackIdx(0);
    setShowInitial(false);
  }, [site.url, site.domain, site.customIcon]);

  const getSrc = useCallback(() => {
    if (site.customIcon) return site.customIcon;
    if (showInitial) return "";
    return FAVICON_FALLBACKS[fallbackIdx](site.domain, site.url);
  }, [site.customIcon, site.domain, site.url, fallbackIdx, showInitial]);

  const handleError = useCallback(() => {
    if (fallbackIdx < FAVICON_FALLBACKS.length - 1) {
      setFallbackIdx((i) => i + 1);
    } else {
      setShowInitial(true);
    }
  }, [fallbackIdx]);

  const handleLinkClick = (e: React.MouseEvent) => {
    if (
      longPressTriggeredRef.current ||
      itemRef.current?.classList.contains("dragging")
    ) {
      e.preventDefault();
      longPressTriggeredRef.current = false;
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    showContextMenuAt(dropdownRef.current, itemRef.current, e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest(".shortcut-menu-dropdown")) return;
    longPressTriggeredRef.current = false;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    longPressTimerRef.current = setTimeout(() => {
      if (touchStartRef.current) {
        longPressTriggeredRef.current = true;
        showContextMenuAt(
          dropdownRef.current,
          itemRef.current,
          touchStartRef.current.x,
          touchStartRef.current.y
        );
        touchStartRef.current = null;
      }
      longPressTimerRef.current = null;
    }, 500);
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartRef.current = null;
  };

  const handleTouchMove = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartRef.current = null;
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    closeShortcutContextMenus();
    openEditSiteModal(site, categoryIndex, itemIndex);
  };

  const handleRemoveFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    closeShortcutContextMenus();
    onRemove(site);
  };

  return (
    <div
      ref={itemRef}
      className={`favorite-item${dropClass}`}
      data-site-id={site.id}
      data-fav-index={entry.favIndex}
      draggable
      onDragStart={(e) => onDragStartItem(e, entry)}
      onDragEnd={onDragEndItem}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchMove={handleTouchMove}
    >
      <a
        href={site.url}
        target="_self"
        rel="noopener noreferrer"
        className="favorite-link"
        aria-label={`Visit ${site.name}`}
        draggable={false}
        onClick={handleLinkClick}
        onContextMenu={handleContextMenu}
      >
        <div className="favorite-item-icon">
          {showInitial ? (
            <span className="favorite-item-initial">
              {site.name.charAt(0).toUpperCase()}
            </span>
          ) : (
            <img
              src={getSrc()}
              alt={site.name}
              loading="lazy"
              draggable={false}
              onError={handleError}
            />
          )}
        </div>
        <span className="favorite-item-name" title={site.name}>
          {site.name}
        </span>
      </a>
      {mounted &&
        createPortal(
          <div className="shortcut-menu-dropdown" ref={dropdownRef}>
            <button className="menu-option edit-option" onClick={handleEdit}>
              <i className="fas fa-edit"></i>
              <span>Edit</span>
            </button>
            <button
              className="menu-option favorite-option"
              onClick={handleRemoveFavorite}
            >
              <i className="far fa-star"></i>
              <span>Remove from Favourites</span>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function FavoritesBar() {
  const {
    categories,
    favorites,
    addFavorite,
    removeFavorite,
    reorderFavorites,
  } = useCategories();

  const barRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dropInsertIdx, setDropInsertIdx] = useState<number | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const prevCountRef = useRef(0);

  const resolvedFavorites = useMemo<ResolvedFavorite[]>(() => {
    const byId = new Map<
      string,
      { site: Website; categoryIndex: number; itemIndex: number }
    >();
    categories.forEach((cat, categoryIndex) => {
      (cat.websites || []).forEach((site, itemIndex) => {
        if (site.id) byId.set(site.id, { site, categoryIndex, itemIndex });
      });
    });

    const list: ResolvedFavorite[] = [];
    favorites.forEach((id) => {
      const found = byId.get(id);
      if (found) {
        list.push({
          site: found.site,
          categoryIndex: found.categoryIndex,
          itemIndex: found.itemIndex,
          favIndex: list.length,
        });
      }
    });
    return list;
  }, [categories, favorites]);

  // Smoothly scroll to the right when a new favorite is appended
  useEffect(() => {
    const el = scrollRef.current;
    if (el && resolvedFavorites.length > prevCountRef.current) {
      el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
    }
    prevCountRef.current = resolvedFavorites.length;
  }, [resolvedFavorites.length]);

  // Allow mouse vertical wheel to scroll horizontally when overflowing
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const computeHorizontalDropIndex = (clientX: number): number => {
    const el = scrollRef.current;
    if (!el) return resolvedFavorites.length;
    const items = Array.from(el.querySelectorAll<HTMLElement>(".favorite-item"));
    for (let i = 0; i < items.length; i++) {
      const box = items[i].getBoundingClientRect();
      if (clientX < box.left + box.width / 2) {
        return i;
      }
    }
    return items.length;
  };

  const handleDragStartItem = (
    e: React.DragEvent<HTMLDivElement>,
    entry: ResolvedFavorite
  ) => {
    const item = e.currentTarget;
    e.dataTransfer.effectAllowed = "copyMove";
    e.dataTransfer.setData("text/plain", entry.site.name);

    setActiveShortcutDrag({
      source: "favorites",
      siteId: entry.site.id,
      favIndex: entry.favIndex,
      categoryIndex: entry.categoryIndex,
      itemIndex: entry.itemIndex,
    });

    item.classList.add("dragging");
    document.body.classList.add("drag-active");

    const dragImg = item.cloneNode(true) as HTMLElement;
    dragImg.classList.remove("dragging");
    const isWallpaper = document.body.classList.contains("wallpaper-active");
    dragImg.style.position = "absolute";
    dragImg.style.top = "-9999px";
    dragImg.style.left = "-9999px";
    dragImg.style.width = item.offsetWidth + "px";
    dragImg.style.height = item.offsetHeight + "px";
    dragImg.style.pointerEvents = "none";
    dragImg.style.opacity = "1";
    dragImg.style.background = isWallpaper
      ? "rgba(25, 28, 45, 0.9)"
      : "rgba(255, 255, 255, 0.95)";
    dragImg.style.color = isWallpaper ? "#ffffff" : "#1a1a2e";
    dragImg.style.borderRadius = "12px";
    dragImg.style.boxShadow = "0 8px 28px rgba(0, 0, 0, 0.3)";
    document.body.appendChild(dragImg);
    e.dataTransfer.setDragImage(
      dragImg,
      dragImg.offsetWidth / 2,
      dragImg.offsetHeight / 2
    );
    setTimeout(() => {
      if (dragImg.parentNode) document.body.removeChild(dragImg);
    }, 0);

    setTimeout(() => {
      if (item.classList.contains("dragging")) item.style.opacity = "0.4";
    }, 0);
  };

  const handleDragEndItem = () => {
    setDropInsertIdx(null);
    setIsDragOver(false);
    clearAllShortcutDragUI();
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const drag = getActiveShortcutDrag();
    if (!drag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setIsDragOver(true);

    // Auto-scroll horizontally when dragging near container edges
    const scrollEl = scrollRef.current;
    if (scrollEl && scrollEl.scrollWidth > scrollEl.clientWidth) {
      const rect = scrollEl.getBoundingClientRect();
      const edge = 44;
      if (e.clientX - rect.left < edge) {
        scrollEl.scrollLeft -= 14;
      } else if (rect.right - e.clientX < edge) {
        scrollEl.scrollLeft += 14;
      }
    }

    const nextIdx = computeHorizontalDropIndex(e.clientX);
    setDropInsertIdx((prev) => (prev === nextIdx ? prev : nextIdx));
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!barRef.current?.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
      setDropInsertIdx(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const drag = getActiveShortcutDrag();
    if (!drag) return;
    e.preventDefault();
    e.stopPropagation();

    const dropIdx = computeHorizontalDropIndex(e.clientX);

    if (drag.source === "favorites") {
      reorderFavorites(drag.favIndex, dropIdx);
    } else {
      const added = addFavorite(drag.siteId, dropIdx);
      if (added) {
        const siteName =
          categories[drag.categoryIndex]?.websites?.[drag.itemIndex]?.name ||
          "Shortcut";
        showToast(`"${siteName}" added to favourites`);
      }
    }

    setIsDragOver(false);
    setDropInsertIdx(null);
    clearAllShortcutDragUI();
  };

  const handleRemoveSite = (site: Website) => {
    removeFavorite(site.id);
    showToast(`Removed "${site.name}" from favourites`);
  };

  return (
    <div
      ref={barRef}
      className={`widget favorites-bar${isDragOver ? " drag-over" : ""}${
        resolvedFavorites.length === 0 ? " is-empty" : ""
      }`}
      id="favoritesBar"
      aria-label="Favourite shortcuts"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="favorites-scroll" ref={scrollRef}>
        {resolvedFavorites.length === 0 ? (
          <div className="favorites-empty">
            <i className="far fa-star" aria-hidden="true"></i>
            <span>
              Right-click any shortcut or drag here to add favourites
            </span>
          </div>
        ) : (
          resolvedFavorites.map((entry, i) => {
            let dropClass = "";
            if (dropInsertIdx !== null) {
              if (dropInsertIdx === i) {
                dropClass = " drop-before";
              } else if (
                dropInsertIdx === resolvedFavorites.length &&
                i === resolvedFavorites.length - 1
              ) {
                dropClass = " drop-after";
              }
            }

            return (
              <FavoriteTile
                key={entry.site.id}
                entry={entry}
                dropClass={dropClass}
                onDragStartItem={handleDragStartItem}
                onDragEndItem={handleDragEndItem}
                onRemove={handleRemoveSite}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
