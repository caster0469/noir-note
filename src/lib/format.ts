import type { NoteSummary } from "../types/vault";

export function formatRelativeTime(isoString: string, nowMs: number = Date.now()): string {
  const timestamp = Date.parse(isoString);
  if (Number.isNaN(timestamp)) {
    return "";
  }

  const diffSeconds = Math.floor((nowMs - timestamp) / 1000);
  if (diffSeconds < 60) {
    return "たった今";
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}分前`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}時間前`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return "昨日";
  }
  if (diffDays < 30) {
    return `${diffDays}日前`;
  }

  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}/${month}/${day}`;
}

export function getVaultDisplayName(vaultPath: string | null): string {
  if (!vaultPath) {
    return "未選択";
  }
  const trimmed = vaultPath.replace(/[\\/]+$/, "");
  if (!trimmed) {
    return vaultPath;
  }
  const parts = trimmed.split(/[\\/]/);
  return parts[parts.length - 1] || vaultPath;
}

export interface NoteBadgeFlags {
  isVertical: boolean;
  hasDiagram: boolean;
  hasPdf: boolean;
}

export function getNoteBadges(note: Pick<NoteSummary, "writingMode" | "tags">): NoteBadgeFlags {
  const lowered = note.tags.map((tag) => tag.replace(/^#/, "").trim().toLowerCase());
  return {
    isVertical:
      note.writingMode === "vertical" ||
      lowered.includes("縦書き") ||
      lowered.includes("vertical"),
    hasDiagram: lowered.includes("図解") || lowered.includes("diagram"),
    hasPdf: lowered.includes("pdf"),
  };
}
