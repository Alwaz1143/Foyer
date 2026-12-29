export type ActiveShortcutDrag =
  | {
      source: "section";
      siteId: string;
      categoryIndex: number;
      itemIndex: number;
    }
  | {
      source: "favorites";
      siteId: string;
      favIndex: number;
      categoryIndex: number;
      itemIndex: number;
    }
  | null;

let currentShortcutDrag: ActiveShortcutDrag = null;

export function setActiveShortcutDrag(drag: ActiveShortcutDrag): void {
  currentShortcutDrag = drag;
}

export function getActiveShortcutDrag(): ActiveShortcutDrag {
  return currentShortcutDrag;
}

export function clearAllShortcutDragUI(): void {
  currentShortcutDrag = null;
  document.body.classList.remove("drag-active");
  document
    .querySelectorAll(
      ".shortcut-item.dragging, .shortcut-item.drop-hover, .favorite-item.dragging, .favorite-item.drop-before, .favorite-item.drop-after"
    )
    .forEach((el) => {
      el.classList.remove("dragging", "drop-hover", "drop-before", "drop-after");
      (el as HTMLElement).style.opacity = "";
    });
  document
    .querySelectorAll(".category-grid.drag-over, .sidebar-item.drag-over, .favorites-bar.drag-over")
    .forEach((el) => el.classList.remove("drag-over"));
  document.querySelectorAll(".shortcut-item.placeholder").forEach((el) => {
    el.parentNode?.removeChild(el);
  });
}
