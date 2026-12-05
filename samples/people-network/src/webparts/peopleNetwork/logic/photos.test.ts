import { blobFromBase64, createPhotoUrlCache, displayPhoto, initialsFromName, photoBlobFromBatchItem } from "./photos";

describe("photo fallback", () => {
  it("builds initials from a display name", () => {
    expect(initialsFromName("Maya Ellison")).toBe("ME");
    expect(initialsFromName("You")).toBe("YO");
    expect(initialsFromName("   ")).toBe("?");
  });

  it("uses initials when the photo is missing", () => {
    expect(displayPhoto(undefined, "Maya Ellison")).toEqual({ kind: "initials", initials: "ME" });
    expect(displayPhoto("", "Noor Hale")).toEqual({ kind: "initials", initials: "NH" });
  });

  it("uses a blob URL when a photo exists and revokes it on dispose", () => {
    const revoked: string[] = [];
    const cache = createPhotoUrlCache(
      () => "blob:photo-1",
      (url) => { revoked.push(url); }
    );
    const blob = new Blob([Uint8Array.from([1, 2, 3, 4])], { type: "image/jpeg" });
    const url = cache.add(blob);
    expect(displayPhoto(url, "Maya Ellison")).toEqual({ kind: "photo", initials: "ME", url: "blob:photo-1" });
    cache.dispose();
    expect(revoked).toEqual(["blob:photo-1"]);
    cache.dispose();
    expect(revoked).toEqual(["blob:photo-1"]);
  });

  it("does not revoke a sample data URL", () => {
    const revoked: string[] = [];
    const cache = createPhotoUrlCache(
      () => "data:image/svg+xml;base64,abc",
      (url) => { revoked.push(url); }
    );
    cache.add(new Blob(["x"]));
    cache.dispose();
    expect(revoked).toEqual([]);
  });

  it("decodes a Graph batch photo and ignores a missing one", () => {
    const bytes = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 2, 3, 4, 5, 6, 7]);
    let binary = "";
    bytes.forEach((value) => { binary += String.fromCharCode(value); });
    const encoded = btoa(binary);
    const photo = photoBlobFromBatchItem(200, encoded, "image/png");
    expect(photo && photo.size).toBe(bytes.length);
    expect(photo && photo.type).toBe("image/png");
    expect(photoBlobFromBatchItem(404, { error: { code: "ErrorItemNotFound" } }, undefined)).toBeUndefined();
    expect(blobFromBase64("abc", "image/jpeg")).toBeUndefined();
  });
});
