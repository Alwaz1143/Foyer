"use client";

import { useEffect, useRef, useState } from "react";
import { useCategories } from "@/contexts/CategoriesContext";
import { showToast } from "@/lib/toast";
import {
  clearAllShortcutDragUI,
  getActiveShortcutDrag,
  setActiveShortcutDrag,
} from "@/lib/shortcutDrag";
import CategorySection from "./CategorySection";
import SectionSidebar from "./SectionSidebar";

export default function ShortcutGrid() {
  const {
    categories,
    loading,
    moveSite,
    reorderCategories,
    deleteSite,
    removeFavorite,
  } = useCategories();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const gridRef = useRef<HTMLElement>(null);
  const sectionsPaneRef = useRef<HTMLDivElement>(null);

  const effectiveSelectedId =
    selectedCategoryId === "all" ||
    categories.some((c) => c.id === selectedCategoryId)
      ? selectedCategoryId
      : "all";
  const isFilteredView = effectiveSelectedId !== "all";

  // Reset stored selection if the active category was deleted
  useEffect(() => {
    if (
      selectedCategoryId !== "all" &&
      !loading &&
      !categories.some((c) => c.id === selectedCategoryId)
    ) {
      setSelectedCategoryId("all");
    }
  }, [categories, loading, selectedCategoryId]);

  // Expose deleteSite for ShortcutCard to call
  useEffect(() => {
    (window as any).__deleteSite = deleteSite;
  }, [deleteSite]);

  // Event delegation DnD — single listener per event on the container
  useEffect(() => {
    const container = gridRef.current;
    if (!container) return;

    let draggedElement: HTMLElement | null = null;
    let draggedCategoryIndex: number | null = null;
    let draggedItemIndex: number | null = null;
    let placeholder: HTMLElement | null = null;
    let draggedSidebarIndex: number | null = null;
    let sidebarDropTarget: { targetIdx: number; position: "before" | "after" } | null = null;

    const isSectionDrag = () => {
      const idx = (window as any).__draggedSectionIndex;
      return idx !== null && idx !== undefined;
    };

    const clearSidebarIndicators = () => {
      container.querySelectorAll(".sidebar-item").forEach((el) => {
        el.classList.remove("drag-over", "drop-before", "drop-after");
      });
    };

    const clearSiteDragArtifacts = () => {
      draggedElement = null;
      draggedCategoryIndex = null;
      draggedItemIndex = null;
      placeholder = null;
      clearAllShortcutDragUI();
    };

    // ── Drag Start ────────────────────────────────────────────────────

    const handleDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement;

      // Section header drag — let React onDragStart in CategorySection handle it
      if (target.closest(".category-header[draggable='true']")) return;

      // Sidebar category drag for section reordering
      const sidebarItem = target.closest<HTMLElement>(".sidebar-item[data-category-index]");
      if (sidebarItem && !isSectionDrag()) {
        const catIdx = parseInt(sidebarItem.dataset.categoryIndex || "-1", 10);
        if (catIdx < 0) return;
        draggedSidebarIndex = catIdx;
        e.dataTransfer!.effectAllowed = "move";
        e.dataTransfer!.setData("text/plain", sidebarItem.dataset.categoryId ?? "");
        sidebarItem.classList.add("dragging-sidebar-item");
        return;
      }

      // Shortcut card drag
      const item = target.closest<HTMLElement>(".shortcut-item[draggable]");
      if (!item || isSectionDrag() || draggedSidebarIndex !== null) return;

      e.dataTransfer!.effectAllowed = "copyMove";
      e.dataTransfer!.setData("text/plain", item.dataset.name ?? "");

      draggedElement = item;
      draggedCategoryIndex = parseInt(item.dataset.categoryIndex || "-1", 10);
      draggedItemIndex = parseInt(item.dataset.itemIndex || "-1", 10);
      setActiveShortcutDrag({
        source: "section",
        siteId: item.dataset.siteId || "",
        categoryIndex: draggedCategoryIndex,
        itemIndex: draggedItemIndex,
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
      dragImg.style.background = isWallpaper ? "rgba(25, 28, 45, 0.9)" : "rgba(255, 255, 255, 0.95)";
      dragImg.style.color = isWallpaper ? "#ffffff" : "#1a1a2e";
      dragImg.style.borderRadius = "12px";
      dragImg.style.boxShadow = "0 8px 28px rgba(0, 0, 0, 0.3)";
      document.body.appendChild(dragImg);
      e.dataTransfer!.setDragImage(dragImg, dragImg.offsetWidth / 2, dragImg.offsetHeight / 2);
      setTimeout(() => {
        if (dragImg.parentNode) document.body.removeChild(dragImg);
      }, 0);

      placeholder = document.createElement("div");
      placeholder.className = "shortcut-item placeholder";
      placeholder.style.height = item.offsetHeight + "px";

      setTimeout(() => {
        if (draggedElement) draggedElement.style.opacity = "0.4";
      }, 0);
    };

    // ── Drag Over ─────────────────────────────────────────────────────

    const handleDragOver = (e: DragEvent) => {
      const target = e.target as HTMLElement;

      // Right-pane section header drag
      if (isSectionDrag()) {
        const pane = sectionsPaneRef.current;
        const sp = (window as any).__sectionPlaceholder;
        if (!pane || !sp) return;
        e.preventDefault();
        e.dataTransfer!.dropEffect = "move";
        const afterElement = getSectionAfterElement(pane, e.clientY);
        if (!afterElement) pane.appendChild(sp);
        else pane.insertBefore(sp, afterElement);
        return;
      }

      // Left-sidebar section drag
      if (draggedSidebarIndex !== null) {
        const sidebarEl = target.closest<HTMLElement>(".section-sidebar");
        if (!sidebarEl) return;
        e.preventDefault();
        e.dataTransfer!.dropEffect = "move";
        clearSidebarIndicators();

        const isHorizontal = getComputedStyle(sidebarEl).flexDirection === "row";
        let targetItem = target.closest<HTMLElement>(".sidebar-item[data-category-index]");
        if (!targetItem) {
          targetItem = getNearestSidebarItem(sidebarEl, e.clientX, e.clientY, isHorizontal);
        }
        if (!targetItem) {
          sidebarDropTarget = null;
          return;
        }
        const targetIdx = parseInt(targetItem.dataset.categoryIndex || "-1", 10);
        if (targetIdx < 0 || targetIdx === draggedSidebarIndex) {
          sidebarDropTarget = null;
          return;
        }
        const box = targetItem.getBoundingClientRect();
        const isBefore = isHorizontal
          ? e.clientX < box.left + box.width / 2
          : e.clientY < box.top + box.height / 2;
        targetItem.classList.add(isBefore ? "drop-before" : "drop-after");
        sidebarDropTarget = { targetIdx, position: isBefore ? "before" : "after" };
        return;
      }

      const activeDrag = getActiveShortcutDrag();
      if (!activeDrag) return;

      if (!placeholder) {
        placeholder = document.createElement("div");
        placeholder.className = "shortcut-item placeholder";
        placeholder.style.height = "48px";
      }

      // Dragging a shortcut card over a sidebar category item to move across sections
      const sidebarTarget = target.closest<HTMLElement>(".sidebar-item[data-category-index]");
      if (sidebarTarget) {
        e.preventDefault();
        e.dataTransfer!.dropEffect = "move";
        if (placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
        container.querySelectorAll(".shortcut-item.drop-hover").forEach((el) => el.classList.remove("drop-hover"));
        container.querySelectorAll(".category-grid.drag-over").forEach((el) => el.classList.remove("drag-over"));
        clearSidebarIndicators();

        const targetCatIdx = parseInt(sidebarTarget.dataset.categoryIndex || "-1", 10);
        if (
          targetCatIdx >= 0 &&
          (activeDrag.source === "favorites" || targetCatIdx !== activeDrag.categoryIndex)
        ) {
          sidebarTarget.classList.add("drag-over");
        }
        return;
      }

      clearSidebarIndicators();

      const targetGrid =
        target.closest<HTMLElement>(".category-grid") ??
        (activeDrag.source === "favorites"
          ? target.closest<HTMLElement>(".category-section")?.querySelector<HTMLElement>(".category-grid") ?? null
          : null);
      if (!targetGrid) return;

      e.preventDefault();
      e.dataTransfer!.dropEffect = "move";
      targetGrid.classList.add("drag-over");

      targetGrid.querySelectorAll(".shortcut-item.drop-hover").forEach((el) => el.classList.remove("drop-hover"));

      const afterElement = getDragAfterElement(targetGrid, e.clientX, e.clientY);
      if (placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
      if (!afterElement) {
        targetGrid.appendChild(placeholder);
      } else if (targetGrid.contains(afterElement)) {
        targetGrid.insertBefore(placeholder, afterElement);
        if (afterElement.classList.contains("shortcut-item") && !afterElement.classList.contains("add-site-btn")) {
          afterElement.classList.add("drop-hover");
        }
      } else {
        targetGrid.appendChild(placeholder);
      }
    };

    // ── Drag Enter / Leave (visual feedback on grids) ─────────────────

    const handleDragEnter = (e: DragEvent) => {
      if (!getActiveShortcutDrag()) return;
      const grid = (e.target as HTMLElement).closest<HTMLElement>(".category-grid");
      if (grid) grid.classList.add("drag-over");
    };

    const handleDragLeave = (e: DragEvent) => {
      const target = e.target as HTMLElement;
      const grid = target.closest<HTMLElement>(".category-grid");
      if (grid && !grid.contains(e.relatedTarget as Node)) {
        grid.classList.remove("drag-over");
      }
      const sidebarItem = target.closest<HTMLElement>(".sidebar-item[data-category-index]");
      if (sidebarItem && !sidebarItem.contains(e.relatedTarget as Node)) {
        sidebarItem.classList.remove("drag-over");
      }
    };

    // ── Drop ──────────────────────────────────────────────────────────

    const handleDrop = (e: DragEvent) => {
      const target = e.target as HTMLElement;

      if (isSectionDrag()) {
        e.preventDefault();
        e.stopPropagation();
        const pane = sectionsPaneRef.current;
        const sp = (window as any).__sectionPlaceholder;
        if (!pane || !sp?.parentNode) return;
        const children = [...pane.children];
        const pIdx = children.indexOf(sp);
        let newIdx = 0;
        for (let i = 0; i < pIdx; i++) {
          if (
            children[i].classList.contains("category-section") &&
            !children[i].classList.contains("dragging-section")
          ) {
            newIdx++;
          }
        }
        sp.parentNode.removeChild(sp);
        const draggedIdx = (window as any).__draggedSectionIndex;
        if (draggedIdx !== newIdx) reorderCategories(draggedIdx, newIdx);
        return;
      }

      if (draggedSidebarIndex !== null) {
        e.preventDefault();
        e.stopPropagation();
        const fromIdx = draggedSidebarIndex;
        const dropInfo = sidebarDropTarget;
        container.querySelectorAll(".sidebar-item.dragging-sidebar-item").forEach((el) => {
          el.classList.remove("dragging-sidebar-item");
        });
        clearSidebarIndicators();
        draggedSidebarIndex = null;
        sidebarDropTarget = null;
        if (dropInfo) {
          const rawTo = dropInfo.position === "before" ? dropInfo.targetIdx : dropInfo.targetIdx + 1;
          const toIdx = fromIdx < rawTo ? rawTo - 1 : rawTo;
          if (toIdx !== fromIdx) reorderCategories(fromIdx, toIdx);
        }
        return;
      }

      const activeDrag = getActiveShortcutDrag();
      if (!activeDrag) return;

      // Drop shortcut card onto a sidebar category button
      const sidebarTarget = target.closest<HTMLElement>(".sidebar-item[data-category-index]");
      if (sidebarTarget) {
        e.preventDefault();
        e.stopPropagation();
        const targetCatIdx = parseInt(sidebarTarget.dataset.categoryIndex || "-1", 10);

        clearSiteDragArtifacts();

        if (activeDrag.source === "favorites") {
          removeFavorite(activeDrag.siteId);
          if (targetCatIdx >= 0 && targetCatIdx !== activeDrag.categoryIndex) {
            const targetLen = categories[targetCatIdx]?.websites?.length ?? 0;
            moveSite(activeDrag.categoryIndex, activeDrag.itemIndex, targetCatIdx, targetLen);
          }
          showToast("Removed from favourites");
        } else if (targetCatIdx >= 0 && targetCatIdx !== activeDrag.categoryIndex) {
          const targetLen = categories[targetCatIdx]?.websites?.length ?? 0;
          moveSite(activeDrag.categoryIndex, activeDrag.itemIndex, targetCatIdx, targetLen);
        }
        return;
      }

      const targetGrid =
        target.closest<HTMLElement>(".category-grid") ??
        (activeDrag.source === "favorites"
          ? target.closest<HTMLElement>(".category-section")?.querySelector<HTMLElement>(".category-grid") ?? null
          : null);
      if (!targetGrid) return;

      e.preventDefault();
      e.stopPropagation();

      const dropCatIdx = parseInt(targetGrid.dataset.categoryIndex || "-1", 10);
      const dropItemIdx = placeholder?.parentNode === targetGrid
        ? computeDropIndex(targetGrid, placeholder)
        : (categories[dropCatIdx]?.websites?.length ?? 0);

      clearSiteDragArtifacts();

      if (activeDrag.source === "favorites") {
        removeFavorite(activeDrag.siteId);
        if (
          dropCatIdx >= 0 &&
          (dropCatIdx !== activeDrag.categoryIndex ||
            (dropItemIdx !== activeDrag.itemIndex && dropItemIdx !== activeDrag.itemIndex + 1))
        ) {
          moveSite(activeDrag.categoryIndex, activeDrag.itemIndex, dropCatIdx, dropItemIdx);
        }
        showToast("Removed from favourites");
      } else if (dropCatIdx >= 0) {
        moveSite(activeDrag.categoryIndex, activeDrag.itemIndex, dropCatIdx, dropItemIdx);
      }
    };

    // ── Drag End ──────────────────────────────────────────────────────

    const handleDragEnd = () => {
      if (draggedSidebarIndex !== null) {
        container.querySelectorAll(".sidebar-item.dragging-sidebar-item").forEach((el) => {
          el.classList.remove("dragging-sidebar-item");
        });
        clearSidebarIndicators();
        draggedSidebarIndex = null;
        sidebarDropTarget = null;
        return;
      }

      if (isSectionDrag()) return;
      clearSiteDragArtifacts();
    };

    // Also clean up if a FavoritesBar drag cancels outside #shortcutsGrid
    const handleWindowDragEnd = () => {
      if (getActiveShortcutDrag()?.source === "favorites") {
        clearSiteDragArtifacts();
      }
    };

    container.addEventListener("dragstart", handleDragStart);
    container.addEventListener("dragover", handleDragOver);
    container.addEventListener("dragenter", handleDragEnter);
    container.addEventListener("dragleave", handleDragLeave);
    container.addEventListener("drop", handleDrop);
    container.addEventListener("dragend", handleDragEnd);
    window.addEventListener("dragend", handleWindowDragEnd);

    return () => {
      container.removeEventListener("dragstart", handleDragStart);
      container.removeEventListener("dragover", handleDragOver);
      container.removeEventListener("dragenter", handleDragEnter);
      container.removeEventListener("dragleave", handleDragLeave);
      container.removeEventListener("drop", handleDrop);
      container.removeEventListener("dragend", handleDragEnd);
      window.removeEventListener("dragend", handleWindowDragEnd);
    };
  }, [moveSite, reorderCategories, categories, removeFavorite]);

  if (loading) {
    return (
      <section className="shortcuts-grid" id="shortcutsGrid" ref={gridRef}>
        <aside className="section-sidebar" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="sidebar-item sidebar-item--skeleton">
              <div className="skeleton-shimmer" style={{ width: `${64 + (i % 3) * 22}px`, height: "14px" }} />
              <div className="skeleton-shimmer" style={{ width: "22px", height: "14px" }} />
            </div>
          ))}
        </aside>
        <div className="sections-pane">
          {[1, 2, 3].map((i) => (
            <div key={i} className="category-section" style={{ opacity: 0.65 }}>
              <div className="category-header" style={{ display: "flex", alignItems: "center", gap: "8px", padding: "0 0 12px 0", borderBottom: "1px solid var(--input-border)" }}>
                <div className="skeleton-shimmer" style={{ width: "22px", height: "22px" }} />
                <div className="skeleton-shimmer" style={{ width: `${90 + i * 30}px`, height: "16px" }} />
              </div>
              <div className="category-grid">
                {[1, 2, 3, 4, 5, 6].map((j) => (
                  <div key={j} className="skeleton-shimmer" style={{ width: "100%", height: "48px", borderRadius: "12px" }} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (categories.length === 0) {
    return (
      <section className="shortcuts-grid shortcuts-grid--empty">
        <div className="empty-state">
          <span className="empty-state-icon">📚</span>
          <h2 className="empty-state-title">Welcome to Foyer!</h2>
          <p className="empty-state-desc">
            Add your first section to get started. Click the <strong>+ Add Section</strong> button above
            or import bookmarks from your browser.
          </p>
        </div>
      </section>
    );
  }

  const visibleEntries = categories
    .map((category, originalIndex) => ({ category, originalIndex }))
    .filter(
      ({ category }) =>
        effectiveSelectedId === "all" || category.id === effectiveSelectedId
    );

  return (
    <section className="shortcuts-grid" id="shortcutsGrid" ref={gridRef}>
      <SectionSidebar
        categories={categories}
        selectedCategoryId={effectiveSelectedId}
        onSelectCategory={setSelectedCategoryId}
      />
      <div className="sections-pane" ref={sectionsPaneRef}>
        {visibleEntries.map(({ category, originalIndex }) => (
          <CategorySection
            key={category.id}
            category={category}
            categoryIndex={originalIndex}
            isFilteredView={isFilteredView}
          />
        ))}
      </div>
    </section>
  );
}

function getNearestSidebarItem(
  sidebar: HTMLElement,
  x: number,
  y: number,
  isHorizontal: boolean
): HTMLElement | null {
  const items = [...sidebar.querySelectorAll<HTMLElement>(".sidebar-item[data-category-index]")];
  let closest: HTMLElement | null = null;
  let minDist = Infinity;
  for (const item of items) {
    const box = item.getBoundingClientRect();
    const dist = isHorizontal
      ? Math.abs(x - (box.left + box.width / 2))
      : Math.abs(y - (box.top + box.height / 2));
    if (dist < minDist) {
      minDist = dist;
      closest = item;
    }
  }
  return closest;
}

function getSectionAfterElement(pane: HTMLElement, y: number): Element | null {
  const elements = [...pane.querySelectorAll(".category-section:not(.dragging-section)")];
  let closest: { offset: number; element: Element | null } = {
    offset: Number.NEGATIVE_INFINITY,
    element: null,
  };
  for (const child of elements) {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) {
      closest = { offset, element: child };
    }
  }
  return closest.element;
}

function getDragAfterElement(container: HTMLElement, x: number, y: number): Element | null {
  const elements = [
    ...container.querySelectorAll(".shortcut-item:not(.dragging):not(.add-site-btn):not(.placeholder)"),
  ];
  if (elements.length === 0) return null;

  let closest: Element = elements[0];
  let closestDist = Infinity;
  for (const child of elements) {
    const box = child.getBoundingClientRect();
    const dist = Math.hypot(
      x - (box.left + box.width / 2),
      y - (box.top + box.height / 2)
    );
    if (dist < closestDist) {
      closestDist = dist;
      closest = child;
    }
  }

  const box = closest.getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const insertAfter = y > box.bottom || (y >= box.top && x > cx);

  if (insertAfter) {
    let next = closest.nextElementSibling;
    while (
      next &&
      (next.classList.contains("placeholder") || next.classList.contains("dragging"))
    ) {
      next = next.nextElementSibling;
    }
    return next && !next.classList.contains("add-site-btn") ? next : null;
  }

  return closest;
}

function computeDropIndex(targetGrid: HTMLElement, placeholder: HTMLElement | null): number {
  if (!placeholder?.parentNode) return 0;
  const children = Array.from(placeholder.parentNode.children);
  const pIdx = children.indexOf(placeholder);
  return children
    .slice(0, pIdx)
    .filter(
      (child) =>
        child.classList.contains("shortcut-item") &&
        !child.classList.contains("add-site-btn") &&
        !child.classList.contains("placeholder")
    ).length;
}
