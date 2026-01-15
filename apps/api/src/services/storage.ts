import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const TEMP_DIR = path.join(process.cwd(), "temp");
const SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour

export interface SessionInfo {
  imageId: string;
  createdAt: Date;
  basePath: string;
}

/**
 * Creates a new session with a unique imageId and directory structure
 */
export async function createSession(): Promise<SessionInfo> {
  const imageId = randomUUID();
  const basePath = path.join(TEMP_DIR, imageId);

  await fs.mkdir(basePath, { recursive: true });
  await fs.mkdir(path.join(basePath, "masks"), { recursive: true });
  await fs.mkdir(path.join(basePath, "objects"), { recursive: true });
  await fs.mkdir(path.join(basePath, "thumbnails"), { recursive: true });
  await fs.mkdir(path.join(basePath, "svgs"), { recursive: true });

  // Write session metadata
  const metadata = { createdAt: new Date().toISOString() };
  await fs.writeFile(path.join(basePath, "metadata.json"), JSON.stringify(metadata));

  return {
    imageId,
    createdAt: new Date(),
    basePath,
  };
}

/**
 * Gets the base path for a session
 */
export function getSessionPath(imageId: string): string {
  return path.join(TEMP_DIR, imageId);
}

/**
 * Saves a file to the session directory
 */
export async function saveFile(
  imageId: string,
  subdir: string,
  filename: string,
  data: Buffer | string
): Promise<string> {
  const filePath = path.join(TEMP_DIR, imageId, subdir, filename);
  await fs.writeFile(filePath, data);
  return filePath;
}

/**
 * Gets the full path for a file in a session
 */
export function getFilePath(imageId: string, subdir: string, filename: string): string {
  return path.join(TEMP_DIR, imageId, subdir, filename);
}

/**
 * Reads a file from the session directory
 */
export async function readFile(imageId: string, subdir: string, filename: string): Promise<Buffer> {
  const filePath = getFilePath(imageId, subdir, filename);
  return fs.readFile(filePath);
}

/**
 * Lists files in a session subdirectory
 */
export async function listFiles(imageId: string, subdir: string): Promise<string[]> {
  const dirPath = path.join(TEMP_DIR, imageId, subdir);
  try {
    const files = await fs.readdir(dirPath);
    return files.filter((f) => !f.startsWith("."));
  } catch {
    return [];
  }
}

/**
 * Checks if a session exists
 */
export async function sessionExists(imageId: string): Promise<boolean> {
  const sessionPath = getSessionPath(imageId);
  try {
    await fs.access(sessionPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Deletes a session and all its files
 */
export async function deleteSession(imageId: string): Promise<void> {
  const sessionPath = getSessionPath(imageId);
  try {
    await fs.rm(sessionPath, { recursive: true, force: true });
  } catch {
    // Ignore errors if directory doesn't exist
  }
}

/**
 * Cleans up expired sessions (older than SESSION_TTL_MS)
 */
export async function cleanExpiredSessions(): Promise<number> {
  let cleaned = 0;
  try {
    await fs.mkdir(TEMP_DIR, { recursive: true });
    const sessions = await fs.readdir(TEMP_DIR);
    const now = Date.now();

    for (const sessionId of sessions) {
      const metadataPath = path.join(TEMP_DIR, sessionId, "metadata.json");
      try {
        const metadataContent = await fs.readFile(metadataPath, "utf-8");
        const metadata = JSON.parse(metadataContent);
        const createdAt = new Date(metadata.createdAt).getTime();

        if (now - createdAt > SESSION_TTL_MS) {
          await deleteSession(sessionId);
          cleaned++;
        }
      } catch {
        // If metadata is missing or invalid, consider it expired
        await deleteSession(sessionId);
        cleaned++;
      }
    }
  } catch {
    // Ignore errors if temp directory doesn't exist
  }

  return cleaned;
}

/**
 * Gets the URL path for accessing a file via static file server
 */
export function getFileUrl(imageId: string, subdir: string, filename: string): string {
  return `/temp/${imageId}/${subdir}/${filename}`;
}

/**
 * Gets the temp directory path
 */
export function getTempDir(): string {
  return TEMP_DIR;
}
