/** Profile photos are blob URLs. A missing photo falls back to initials. */

export interface IPhotoDisplay {
  kind: "photo" | "initials";
  initials: string;
  url?: string;
}

export interface IPhotoUrlCache {
  add(blob: Blob): string;
  dispose(): void;
}

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter((part) => part.length > 0);
  if (parts.length === 0) {
    return "?";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export function displayPhoto(url: string | undefined, name: string): IPhotoDisplay {
  const initials = initialsFromName(name);
  if (url && url.length > 0) {
    return { kind: "photo", initials, url };
  }
  return { kind: "initials", initials };
}

export function createPhotoUrlCache(
  createObjectUrl: (blob: Blob) => string,
  revokeObjectUrl: (url: string) => void
): IPhotoUrlCache {
  const urls: string[] = [];
  return {
    add(blob: Blob): string {
      const url = createObjectUrl(blob);
      urls.push(url);
      return url;
    },
    dispose(): void {
      urls.forEach((url) => {
        if (url.indexOf("blob:") === 0) {
          revokeObjectUrl(url);
        }
      });
      urls.length = 0;
    }
  };
}

export function blobFromBase64(value: string, type: string): Blob | undefined {
  const cleaned = value.replace(/\s/g, "");
  if (cleaned.length < 16) {
    return undefined;
  }
  try {
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    if (bytes.length === 0) {
      return undefined;
    }
    return new Blob([bytes], { type: type || "image/jpeg" });
  } catch {
    return undefined;
  }
}

export function photoBlobFromBatchItem(status: number, body: unknown, contentType: string | undefined): Blob | undefined {
  if (status !== 200) {
    return undefined;
  }
  if (typeof body !== "string") {
    return undefined;
  }
  const type = contentType && contentType.indexOf("image/") === 0 ? contentType : "image/jpeg";
  return blobFromBase64(body, type);
}
