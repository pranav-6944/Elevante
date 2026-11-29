const DRAFT_PREFIX = "elevante:brief-draft:";
const DRAFT_EVENT = "elevante:brief-draft-change";

export interface ServiceBriefDraft {
  serviceSlug: string;
  dynamicResponses: Record<string, unknown>;
  savedAt: string;
}

export function subscribeBriefDraft(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(DRAFT_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(DRAFT_EVENT, handler);
  };
}

export function readServiceBriefDraftRaw(serviceSlug: string): string | null {
  if (typeof window === "undefined" || !serviceSlug.trim()) return null;
  try {
    return window.sessionStorage.getItem(buildBriefDraftStorageKey(serviceSlug));
  } catch {
    return null;
  }
}

export function parseServiceBriefDraftRaw(
  serviceSlug: string,
  raw: string | null
): ServiceBriefDraft | null {
  if (!raw || !serviceSlug.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceBriefDraft>;
    if (!parsed || typeof parsed.dynamicResponses !== "object" || !parsed.dynamicResponses) {
      return null;
    }
    const cleaned = sanitizeDraftResponses(parsed.dynamicResponses as Record<string, unknown>);
    if (Object.keys(cleaned).length === 0) return null;
    return {
      serviceSlug,
      dynamicResponses: cleaned,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function buildBriefDraftStorageKey(serviceSlug: string): string {
  return `${DRAFT_PREFIX}${serviceSlug.trim().toLowerCase()}`;
}

export function sanitizeDraftResponses(
  values: Record<string, unknown>,
  excludedFileKeys: ReadonlySet<string> = new Set()
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(values)) {
    if (excludedFileKeys.has(key)) continue;

    if (typeof value === "string") {
      if (value.trim().length > 0) cleaned[key] = value;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      cleaned[key] = value;
    } else if (value === true) {
      cleaned[key] = true;
    } else if (Array.isArray(value)) {
      const items = value.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
      if (items.length > 0) cleaned[key] = items;
    }
  }

  return cleaned;
}

export function hasNonEmptyDraftResponses(values: Record<string, unknown>): boolean {
  return Object.keys(sanitizeDraftResponses(values)).length > 0;
}

export function readServiceBriefDraft(serviceSlug: string): ServiceBriefDraft | null {
  if (typeof window === "undefined" || !serviceSlug.trim()) return null;
  try {
    const raw = window.sessionStorage.getItem(buildBriefDraftStorageKey(serviceSlug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ServiceBriefDraft>;
    if (!parsed || typeof parsed.dynamicResponses !== "object" || !parsed.dynamicResponses) {
      return null;
    }
    const cleaned = sanitizeDraftResponses(parsed.dynamicResponses as Record<string, unknown>);
    if (Object.keys(cleaned).length === 0) return null;
    return {
      serviceSlug,
      dynamicResponses: cleaned,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeServiceBriefDraft(
  serviceSlug: string,
  values: Record<string, unknown>,
  excludedFileKeys: ReadonlySet<string> = new Set()
): boolean {
  if (typeof window === "undefined" || !serviceSlug.trim()) return false;
  try {
    const key = buildBriefDraftStorageKey(serviceSlug);
    const cleaned = sanitizeDraftResponses(values, excludedFileKeys);
    if (Object.keys(cleaned).length === 0) {
      window.sessionStorage.removeItem(key);
      return false;
    }
    const payload: ServiceBriefDraft = {
      serviceSlug,
      dynamicResponses: cleaned,
      savedAt: new Date().toISOString(),
    };
    window.sessionStorage.setItem(key, JSON.stringify(payload));
    window.dispatchEvent(new Event(DRAFT_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function clearServiceBriefDraft(serviceSlug: string): void {
  if (typeof window === "undefined" || !serviceSlug.trim()) return;
  try {
    window.sessionStorage.removeItem(buildBriefDraftStorageKey(serviceSlug));
    window.dispatchEvent(new Event(DRAFT_EVENT));
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}
