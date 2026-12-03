export function getStoredImageKeys(
  storedImages: unknown,
  legacyImage?: string | null,
): string[] {
  if (Array.isArray(storedImages)) {
    return [...new Set(
      storedImages.filter(
        (value): value is string =>
          typeof value === "string" && value.length > 0,
      ),
    )];
  }

  return legacyImage ? [legacyImage] : [];
}
