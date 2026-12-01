const DRAFT_PREFIX = "vingo_delivery_draft:";

export const getDraftKey = (userId, suffix = "partner") =>
  `${DRAFT_PREFIX}${userId || "guest"}:${suffix}`;

export const loadDraft = (key) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

export const saveDraft = (key, data) => {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        ...data,
        savedAt: Date.now(),
      })
    );
  } catch (e){
    console.log(e);
  }
};

export const clearDraft = (key) => {
  try {
    localStorage.removeItem(key);
  } catch (e){
    console.log(e);
  }
};
