import type { Website } from "@/lib/types";

export const FAVICON_FALLBACKS: ((domain: string, url: string) => string)[] = [
  (domain) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
  (domain) => `https://logo.clearbit.com/${domain}`,
  (domain) => `https://icons.duckduckgo.com/ip3/${domain}.ico`,
  (domain) => `https://api.faviconkit.com/${domain}/128`,
  (_domain, url) => {
    try {
      return new URL(url).origin + "/favicon.ico";
    } catch {
      return "";
    }
  },
];

export function closeShortcutContextMenus(): void {
  document.querySelectorAll(".shortcut-menu-dropdown.show").forEach((m) => m.classList.remove("show"));
  document
    .querySelectorAll(".shortcut-item.menu-open, .favorite-item.menu-open")
    .forEach((m) => m.classList.remove("menu-open"));
}

export function showContextMenuAt(
  dropdown: HTMLElement | null,
  itemEl: HTMLElement | null,
  x: number,
  y: number
): void {
  closeShortcutContextMenus();
  if (!dropdown) return;

  const ddWidth = dropdown.offsetWidth;
  const ddHeight = dropdown.offsetHeight;

  let top = y + 4;
  let left = x + 4;

  const margin = 10;
  if (left + ddWidth > window.innerWidth - margin) {
    left = window.innerWidth - ddWidth - margin;
  }
  if (left < margin) left = margin;
  if (top + ddHeight > window.innerHeight - margin) {
    top = y - ddHeight - 4;
  }
  if (top < margin) top = margin;

  dropdown.style.top = top + "px";
  dropdown.style.left = left + "px";

  dropdown.classList.add("show");
  itemEl?.classList.add("menu-open");
}

export function openEditSiteModal(
  site: Website,
  categoryIndex: number,
  itemIndex: number
): void {
  const editModal = document.getElementById("editSiteModal");
  if (!editModal) return;
  const nameInput = document.getElementById("editSiteName") as HTMLInputElement | null;
  const urlInput = document.getElementById("editSiteUrl") as HTMLInputElement | null;
  const catSelect = document.getElementById("editSiteCategory") as HTMLSelectElement | null;
  if (nameInput) nameInput.value = site.name;
  if (urlInput) urlInput.value = site.url;
  if (catSelect) {
    const cats = (window as any).__categories;
    if (cats?.[categoryIndex]) catSelect.value = cats[categoryIndex].id;
  }
  (window as any).__editingCategoryIndex = categoryIndex;
  (window as any).__editingItemIndex = itemIndex;
  editModal.style.display = "flex";
  nameInput?.focus();
}
