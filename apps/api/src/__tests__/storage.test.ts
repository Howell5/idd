import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs/promises";
import path from "node:path";
import {
  createSession,
  saveFile,
  readFile,
  listFiles,
  sessionExists,
  deleteSession,
  getFilePath,
  getFileUrl,
  getTempDir,
} from "../services/storage";

describe("storage service", () => {
  let testImageId: string;

  beforeEach(async () => {
    // Create a test session
    const session = await createSession();
    testImageId = session.imageId;
  });

  afterEach(async () => {
    // Clean up test session
    if (testImageId) {
      await deleteSession(testImageId);
    }
  });

  describe("createSession", () => {
    it("should create a session with required directories", async () => {
      const session = await createSession();
      expect(session.imageId).toBeDefined();
      expect(session.basePath).toContain(session.imageId);

      // Check directories exist
      const dirs = ["masks", "objects", "thumbnails", "svgs"];
      for (const dir of dirs) {
        const dirPath = path.join(session.basePath, dir);
        const stat = await fs.stat(dirPath);
        expect(stat.isDirectory()).toBe(true);
      }

      // Check metadata exists
      const metadataPath = path.join(session.basePath, "metadata.json");
      const metadata = await fs.readFile(metadataPath, "utf-8");
      const parsed = JSON.parse(metadata);
      expect(parsed.createdAt).toBeDefined();

      // Clean up
      await deleteSession(session.imageId);
    });
  });

  describe("saveFile and readFile", () => {
    it("should save and read a file", async () => {
      const content = Buffer.from("test content");
      await saveFile(testImageId, "objects", "test.png", content);

      const readContent = await readFile(testImageId, "objects", "test.png");
      expect(readContent.toString()).toBe("test content");
    });

    it("should save string content", async () => {
      const svgContent = "<svg></svg>";
      await saveFile(testImageId, "svgs", "test.svg", svgContent);

      const readContent = await readFile(testImageId, "svgs", "test.svg");
      expect(readContent.toString()).toBe(svgContent);
    });
  });

  describe("listFiles", () => {
    it("should list files in a directory", async () => {
      await saveFile(testImageId, "objects", "obj1.png", "data1");
      await saveFile(testImageId, "objects", "obj2.png", "data2");

      const files = await listFiles(testImageId, "objects");
      expect(files).toContain("obj1.png");
      expect(files).toContain("obj2.png");
      expect(files.length).toBe(2);
    });

    it("should return empty array for non-existent directory", async () => {
      const files = await listFiles("non-existent-id", "objects");
      expect(files).toEqual([]);
    });
  });

  describe("sessionExists", () => {
    it("should return true for existing session", async () => {
      const exists = await sessionExists(testImageId);
      expect(exists).toBe(true);
    });

    it("should return false for non-existing session", async () => {
      const exists = await sessionExists("non-existent-id");
      expect(exists).toBe(false);
    });
  });

  describe("deleteSession", () => {
    it("should delete session and all files", async () => {
      await saveFile(testImageId, "objects", "test.png", "data");
      await deleteSession(testImageId);

      const exists = await sessionExists(testImageId);
      expect(exists).toBe(false);
    });

    it("should not throw for non-existent session", async () => {
      await expect(deleteSession("non-existent-id")).resolves.not.toThrow();
    });
  });

  describe("getFilePath", () => {
    it("should return correct file path", () => {
      const filePath = getFilePath(testImageId, "objects", "test.png");
      expect(filePath).toContain(testImageId);
      expect(filePath).toContain("objects");
      expect(filePath).toContain("test.png");
    });
  });

  describe("getFileUrl", () => {
    it("should return correct URL path", () => {
      const url = getFileUrl(testImageId, "objects", "test.png");
      expect(url).toBe(`/temp/${testImageId}/objects/test.png`);
    });
  });

  describe("getTempDir", () => {
    it("should return temp directory path", () => {
      const tempDir = getTempDir();
      expect(tempDir).toContain("temp");
    });
  });
});
