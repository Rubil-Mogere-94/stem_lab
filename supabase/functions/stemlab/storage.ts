import type { FileStore } from "./types.ts";

function safeName(filename: string): string {
  const clean = filename.replace(/[^\w.-]+/g, "-");
  return `${crypto.randomUUID().slice(0, 8)}-${clean}`;
}

export class SupabaseFiles implements FileStore {
  #url: string;
  #key: string;
  #bucket: string;

  constructor(url: string, key: string, bucket = "course-materials") {
    this.#url = url.replace(/\/+$/, "");
    this.#key = key;
    this.#bucket = bucket;
  }

  /** Make the public bucket when it is missing. Safe to call on every start. */
  async ensureBucket(): Promise<boolean> {
    const response = await fetch(`${this.#url}/storage/v1/bucket`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.#key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ id: this.#bucket, name: this.#bucket, public: true }),
    });
    if (response.ok) return true;
    const detail = await response.text();
    if (/already exists|duplicate/i.test(detail)) return true;
    console.warn("Bucket check failed", response.status, detail.slice(0, 160));
    return false;
  }

  async save(filename: string, data: ArrayBuffer, contentType: string) {
    const name = safeName(filename);
    const response = await fetch(`${this.#url}/storage/v1/object/${this.#bucket}/${name}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.#key}`,
        "x-upsert": "true",
        "content-type": contentType || "application/octet-stream",
      },
      body: data,
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Storage upload failed (${response.status}). ${detail.slice(0, 160)}`);
    }

    return {
      name: filename,
      url: `${this.#url}/storage/v1/object/public/${this.#bucket}/${name}`,
    };
  }
}

export class MissingFiles implements FileStore {
  save(): Promise<{ name: string; url: string }> {
    throw new Error("File storage is not set. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
}
