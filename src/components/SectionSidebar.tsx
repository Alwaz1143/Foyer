"use client";

import type { Category } from "@/lib/types";
import { getCategoryDisplayName } from "@/lib/utils";

interface SectionSidebarProps {
  categories: Category[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

export default function SectionSidebar({
  categories,
  selectedCategoryId,
  onSelectCategory,
}: SectionSidebarProps) {
  const totalCount = categories.reduce(
    (sum, cat) => sum + (cat.websites?.length ?? 0),
    0
  );

  return (
    <nav className="section-sidebar" aria-label="Shortcut sections">
      <button
        type="button"
        className={`sidebar-item${selectedCategoryId === "all" ? " active" : ""}`}
        aria-pressed={selectedCategoryId === "all"}
        onClick={() => onSelectCategory("all")}
      >
        <span className="sidebar-item-main">
          <span className="sidebar-item-name">All</span>
        </span>
        <span className="sidebar-item-count">{totalCount}</span>
      </button>

      {categories.map((cat, idx) => {
        const displayName =
          getCategoryDisplayName(cat) || cat.name || "Untitled Section";
        const icon = (cat.icon && cat.icon.trim()) || "📁";
        const count = cat.websites?.length ?? 0;
        const isActive = selectedCategoryId === cat.id;

        return (
          <button
            key={cat.id}
            type="button"
            className={`sidebar-item${isActive ? " active" : ""}`}
            data-category-id={cat.id}
            data-category-index={idx}
            draggable={categories.length > 1}
            aria-pressed={isActive}
            title={displayName}
            onClick={() => onSelectCategory(cat.id)}
          >
            <span className="sidebar-item-main">
              <span className="sidebar-item-icon" aria-hidden="true">
                {icon}
              </span>
              <span className="sidebar-item-name">{displayName}</span>
            </span>
            <span className="sidebar-item-count">{count}</span>
          </button>
        );
      })}
    </nav>
  );
}
