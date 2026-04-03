import crypto from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'

import mime from 'mime-types'

import { appPaths } from './app-paths'
import { cacheDb } from './cache-db'
import { networkStateService } from './network-state-service'

type CacheableResource = {
  resourceId?: string
  url: string
  mimeType?: string
}

type CacheCoursePayload =
  | string
  | {
      courseId: string
      resources?: CacheableResource[]
      token?: string
      baseURL?: string
      headers?: Record<string, string>
    }

class CourseCacheService {
  async initialize() {
    cacheDb.initialize()
  }

  getDefaultBaseURL() {
    return 'https://client.kaichuangli.com'
  }

  async cacheCourse(payload: CacheCoursePayload) {
    const normalized = typeof payload === 'string' ? { courseId: payload } : payload
    const courseId = String(normalized.courseId || '')

    if (!courseId) {
      return { ok: false, status: 'failed', message: '缺少课程 ID。' }
    }

    const resources = normalized.resources || []
    if (!resources.length) {
      return {
        ok: true,
        status: 'queued',
        message: '已创建缓存任务。请在业务层传入课件资源清单后执行实际下载。',
        resources: cacheDb.getCourseResources(courseId),
      }
    }

    const targetDir = path.join(appPaths.getCacheRoot(), courseId)
    await fsp.mkdir(targetDir, { recursive: true })

    const results = []
    for (const resource of resources) {
      results.push(await this.downloadResource(courseId, resource, normalized))
    }

    const hasFailure = results.some((item) => !item.ok)
    networkStateService.report({
      transportMode: hasFailure ? 'cloud-fallback' : 'local-cache',
      weakNetwork: hasFailure,
      message: hasFailure
        ? '部分资源缓存失败，课堂播放将自动回退到 LAN 或云端。'
        : '课程缓存完成，课堂播放将优先使用本地资源。',
    })

    return {
      ok: !hasFailure,
      status: hasFailure ? 'partial' : 'completed',
      resources: cacheDb.getCourseResources(courseId),
    }
  }

  async getCourseCacheStatus(courseId: string) {
    return {
      courseId,
      resources: cacheDb.getCourseResources(courseId),
    }
  }

  async deleteCourse(courseId: string) {
    const resources = cacheDb.getCourseResources(courseId)
    await Promise.all(resources.map((item: any) => fsp.rm(item.filePath, { force: true })))
    await fsp.rm(path.join(appPaths.getCacheRoot(), courseId), { recursive: true, force: true })
    cacheDb.deleteCourse(courseId)
    return { ok: true }
  }

  async resolveAsset(resourceId: string) {
    return cacheDb.findResourceById(resourceId)
  }

  private async downloadResource(
    courseId: string,
    resource: CacheableResource,
    options: Exclude<CacheCoursePayload, string>,
  ) {
    const resourceId = resource.resourceId || crypto.createHash('sha1').update(resource.url).digest('hex')
    const extension = this.guessExtension(resource.url, resource.mimeType)
    const targetPath = path.join(appPaths.getCacheRoot(), courseId, `${resourceId}${extension}`)
    const startedAt = Date.now()

    cacheDb.upsertResource({
      courseId,
      resourceId,
      resourceUrl: resource.url,
      filePath: targetPath,
      mimeType: resource.mimeType,
      status: 'downloading',
    })

    try {
      const response = await fetch(resource.url, {
        headers: {
          authorization: options.token || '',
          ...(options.headers || {}),
        },
      })

      if (!response.ok || !response.body) {
        throw new Error(`Download failed with status ${response.status}`)
      }

      await pipeline(response.body as any, fs.createWriteStream(targetPath))
      const stat = await fsp.stat(targetPath)
      const contentHash = await this.hashFile(targetPath)
      const mimeType = resource.mimeType || response.headers.get('content-type') || undefined

      cacheDb.upsertResource({
        courseId,
        resourceId,
        resourceUrl: resource.url,
        filePath: targetPath,
        mimeType,
        contentHash,
        etag: response.headers.get('etag') || undefined,
        fileSize: stat.size,
        status: 'completed',
      })

      return {
        ok: true,
        resourceId,
        elapsedMs: Date.now() - startedAt,
      }
    } catch (error) {
      cacheDb.upsertResource({
        courseId,
        resourceId,
        resourceUrl: resource.url,
        filePath: targetPath,
        mimeType: resource.mimeType,
        status: 'failed',
        errorMessage: error instanceof Error ? error.message : String(error),
      })
      return {
        ok: false,
        resourceId,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  private async hashFile(filePath: string) {
    const hash = crypto.createHash('sha256')
    const stream = fs.createReadStream(filePath)
    for await (const chunk of stream) {
      hash.update(chunk)
    }
    return hash.digest('hex')
  }

  private guessExtension(resourceUrl: string, mimeType?: string) {
    const pathname = new URL(resourceUrl).pathname
    const extname = path.extname(pathname)
    if (extname) {
      return extname
    }
    const ext = mime.extension(mimeType || '') || 'bin'
    return `.${ext}`
  }
}

export const courseCacheService = new CourseCacheService()
