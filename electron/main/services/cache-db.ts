import Database from 'better-sqlite3'

import { appPaths } from './app-paths'

type DownloadStatus = 'queued' | 'downloading' | 'verifying' | 'completed' | 'failed'

class CacheDb {
  private db: Database.Database | null = null

  initialize() {
    if (this.db) {
      return this.db
    }

    this.db = new Database(appPaths.getCourseDbPath())
    this.db.pragma('journal_mode = WAL')
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS course_resource (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id TEXT NOT NULL,
        resource_id TEXT NOT NULL,
        resource_url TEXT NOT NULL,
        file_path TEXT NOT NULL,
        mime_type TEXT,
        content_hash TEXT,
        etag TEXT,
        file_size INTEGER DEFAULT 0,
        status TEXT NOT NULL,
        error_message TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(course_id, resource_id)
      );
    `)

    return this.db
  }

  upsertResource(input: {
    courseId: string
    resourceId: string
    resourceUrl: string
    filePath: string
    mimeType?: string
    contentHash?: string
    etag?: string
    fileSize?: number
    status: DownloadStatus
    errorMessage?: string
  }) {
    const db = this.initialize()
    const now = Date.now()
    db.prepare(`
      INSERT INTO course_resource (
        course_id, resource_id, resource_url, file_path, mime_type, content_hash, etag, file_size, status, error_message, created_at, updated_at
      ) VALUES (
        @courseId, @resourceId, @resourceUrl, @filePath, @mimeType, @contentHash, @etag, @fileSize, @status, @errorMessage, @now, @now
      )
      ON CONFLICT(course_id, resource_id) DO UPDATE SET
        resource_url = excluded.resource_url,
        file_path = excluded.file_path,
        mime_type = excluded.mime_type,
        content_hash = excluded.content_hash,
        etag = excluded.etag,
        file_size = excluded.file_size,
        status = excluded.status,
        error_message = excluded.error_message,
        updated_at = excluded.updated_at
    `).run({
      ...input,
      now,
    })
  }

  getCourseResources(courseId: string) {
    const db = this.initialize()
    return db.prepare(`
      SELECT course_id as courseId, resource_id as resourceId, resource_url as resourceUrl, file_path as filePath,
             mime_type as mimeType, content_hash as contentHash, etag, file_size as fileSize, status, error_message as errorMessage,
             created_at as createdAt, updated_at as updatedAt
      FROM course_resource
      WHERE course_id = ?
      ORDER BY created_at ASC
    `).all(courseId)
  }

  findResourceById(resourceId: string) {
    const db = this.initialize()
    return db.prepare(`
      SELECT course_id as courseId, resource_id as resourceId, resource_url as resourceUrl, file_path as filePath,
             mime_type as mimeType, content_hash as contentHash, etag, file_size as fileSize, status
      FROM course_resource
      WHERE resource_id = ?
      LIMIT 1
    `).get(resourceId)
  }

  deleteCourse(courseId: string) {
    const db = this.initialize()
    db.prepare('DELETE FROM course_resource WHERE course_id = ?').run(courseId)
  }
}

export const cacheDb = new CacheDb()
