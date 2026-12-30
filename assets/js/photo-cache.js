const CACHE_NAME = "rrn-member-photo-v3";
const activeUrls = new WeakMap();

function cacheKey(uid) {
  return "https://rrcn-photo-cache.invalid/latest/" + encodeURIComponent(uid);
}

export async function showCachedMemberPhoto(uid, imageElement) {
  if (!uid || !imageElement || !("caches" in window)) return false;
  localStorage.setItem("rrn-photo-cache-uid", uid);
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(cacheKey(uid));
  if (!saved) return false;
  const blob = await saved.blob();
  if (!blob.size) return false;
  showPhoto(imageElement, blob);
  return true;
}

export async function loadCachedMemberPhoto({
  uid, updatedAt, storagePath, token, imageElement
}) {
  if (!uid || !storagePath || !imageElement) {
    throw new Error("Photo information is incomplete");
  }
  if (!storagePath.startsWith("users/")) {
    throw new Error("Legacy photo path needs Firebase Storage loading");
  }
  if (!token) throw new Error("Authentication token missing");

  localStorage.setItem("rrn-photo-cache-uid", uid);
  const cache = await caches.open(CACHE_NAME);
  const key = cacheKey(uid);
  const saved = await cache.match(key);

  if (saved) {
    const savedUpdatedAt = saved.headers.get("X-Photo-Updated") || "";
    const savedStoragePath = saved.headers.get("X-Photo-Storage-Path") || "";
    if (savedUpdatedAt === String(updatedAt || "") &&
        savedStoragePath === storagePath) {
      const blob = await saved.blob();
      if (blob.size) {
        showPhoto(imageElement, blob);
        return true;
      }
    }
  }

  const photoUrl = new URL(
    "https://rr-community-photo-api.rrcommunity-nepal.workers.dev/photo"
  );
  photoUrl.searchParams.set("key", storagePath);

  try {
    const response = await fetch(photoUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error(`Photo load failed: ${response.status}`);

    const blob = await response.blob();
    if (!blob.size) throw new Error("Photo is empty");

    await cache.put(key, new Response(blob, {
      headers: {
        "Content-Type": blob.type || "image/jpeg",
        "X-Photo-Updated": String(updatedAt || ""),
        "X-Photo-Storage-Path": storagePath
      }
    }));

    showPhoto(imageElement, blob);
    return true;
  } catch (error) {
    if (saved) {
      const blob = await saved.blob();
      if (blob.size) {
        showPhoto(imageElement, blob);
        return true;
      }
    }
    throw error;
  }
}

function showPhoto(imageElement, blob) {
  const newUrl = URL.createObjectURL(blob);
  const oldUrl = activeUrls.get(imageElement);

  imageElement.onload = () => {
    if (oldUrl && oldUrl !== newUrl) URL.revokeObjectURL(oldUrl);
    imageElement.onload = null;
  };

  imageElement.src = newUrl;
  activeUrls.set(imageElement, newUrl);
}
