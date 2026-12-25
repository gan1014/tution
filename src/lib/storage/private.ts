import "server-only";
import { isDemoMode } from "@/lib/env";
import { createServerClient } from "@/lib/supabase/server";
import type { FileRef } from "@/lib/types";

export const TUITION_PRIVATE_BUCKET = "tuition-private";
export const MAX_PRIVATE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_PRIVATE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export type PrivateFileCategory = "payment-proofs" | "homework-submissions" | "homework-attachments";

export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "file";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "");
  return cleaned.slice(0, 120) || "file";
}

export function validatePrivateFile(file: File): string | null {
  if (!file || file.size <= 0) return "File is empty";
  if (file.size > MAX_PRIVATE_FILE_BYTES) return "File must be under 10 MB";
  if (!ALLOWED_PRIVATE_MIME_TYPES.has(file.type)) {
    return "Only JPG, PNG, WebP, or PDF files are allowed";
  }
  return null;
}

export function isSafeStoragePath(path: string, workspaceId: string): boolean {
  if (!path || path.includes("..") || path.startsWith("/")) return false;
  return path.startsWith(`${workspaceId}/`);
}

export async function uploadPrivateFile(
  file: File,
  workspaceId: string,
  category: PrivateFileCategory,
  ownerId: string
): Promise<FileRef> {
  const validationError = validatePrivateFile(file);
  if (validationError) throw new Error(validationError);

  const safeName = sanitizeFileName(file.name);
  const path = `${workspaceId}/${category}/${ownerId}/${Date.now()}-${safeName}`;

  if (isDemoMode()) {
    return { path, label: file.name, type: file.type, size: file.size };
  }

  const sb = await createServerClient();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error } = await sb.storage.from(TUITION_PRIVATE_BUCKET).upload(path, bytes, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }
  return { path, label: file.name, type: file.type, size: file.size };
}

export async function createSignedPrivateUrl(path: string, expiresInSeconds = 300): Promise<string | null> {
  if (!path || path.includes("..")) return null;
  if (isDemoMode()) return null;

  const sb = await createServerClient();
  const { data, error } = await sb.storage
    .from(TUITION_PRIVATE_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
