"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Website } from "@/lib/types";
import { useCategories } from "@/contexts/CategoriesContext";
import { showToast } from "@/lib/toast";
import {
  closeShortcutContextMenus,
  FAVICON_FALLBACKS,
  openEditSiteModal,
  showContextMenuAt,
} from "@/lib/shortcutHelpers";

export default function ShortcutCard({
  site,
  categoryIndex,
  itemIndex,
}: {
  site: Website;
  categoryIndex: number;
  itemIndex: number;
}) {
  const { favorites, toggleFavorite } = useCategories();
  const isFavorite = site.id ? favorites.includes(site.id) : false;

  const [fallbackIdx, setFallbackIdx] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);
  const [showInitial, setShowInitial] = useState(false);
  const [mounted, setMounted] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);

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

  useEffect(() => {
    setMounted(true);
  }, []);

  const delay = Math.min(itemIndex, 12) * 0.015;
  const animationDelay = `${delay}s`;

  const handleLinkClick = (e: React.MouseEvent) => {
    const parent = (e.currentTarget as HTMLElement).closest(".shortcut-item");
    if (longPressTriggeredRef.current || parent?.classList.contains("dragging")) {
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

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    closeShortcutContextMenus();
    if (!site.id) return;
    const added = toggleFavorite(site.id);
    showToast(
      added
        ? `"${site.name}" added to favourites`
        : `"${site.name}" removed from favourites`
    );
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    closeShortcutContextMenus();
    openEditSiteModal(site, categoryIndex, itemIndex);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    closeShortcutContextMenus();
    if (confirm(`Remove "${site.name}" from shortcuts?`)) {
      (window as any).__deleteSite?.(categoryIndex, itemIndex);
    }
  };

  return (
    <div
      className="shortcut-item"
      data-site-id={site.id}
      data-name={site.name}
      data-category-index={categoryIndex}
      data-item-index={itemIndex}
      draggable
      style={{ animationDelay }}
      ref={itemRef}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchMove={handleTouchMove}
    >
      <a
        href={site.url}
        target="_self"
        rel="noopener noreferrer"
        className="shortcut-link"
        aria-label={`Visit ${site.name}`}
        draggable={false}
        onClick={handleLinkClick}
        onContextMenu={handleContextMenu}
      >
        <div className="shortcut-icon">
          {showInitial ? (
            <span className="shortcut-icon-initial">
              {site.name.charAt(0).toUpperCase()}
            </span>
          ) : (
            <img
              ref={imgRef}
              src={getSrc()}
              alt={site.name}
              loading="lazy"
              draggable={false}
              onError={handleError}
            />
          )}
        </div>
        <span className="shortcut-name" title={site.name}>{site.name}</span>
      </a>
      {mounted && createPortal(
        <div className="shortcut-menu-dropdown" ref={dropdownRef}>
          <button className="menu-option favorite-option" onClick={handleToggleFavorite}>
            <i className={`${isFavorite ? "fas" : "far"} fa-star`}></i>
            <span>{isFavorite ? "Remove from Favourites" : "Add to Favourites"}</span>
          </button>
          <button className="menu-option edit-option" onClick={handleEdit}>
            <i className="fas fa-edit"></i><span>Edit</span>
          </button>
          <button className="menu-option delete-option" onClick={handleDelete}>
            <i className="fas fa-trash"></i><span>Delete</span>
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}
