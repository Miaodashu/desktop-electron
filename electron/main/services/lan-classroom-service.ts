import crypto from 'node:crypto'
import fs from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import path from 'node:path'

import Fastify from 'fastify'
import mime from 'mime-types'
import { WebSocketServer } from 'ws'

import { appPaths } from './app-paths'
import { classroomStateStore } from './classroom-state-store'
import { courseCacheService } from './course-cache-service'
import { networkStateService } from './network-state-service'

type ClassroomSessionPayload = {
  classId: string
  courseId?: string
  teacherId?: string
  teacherName?: string
}

class LanClassroomService {
  private fastify = Fastify({ logger: false })
  private httpServer: ReturnType<typeof createServer> | null = null
  private wsServer: WebSocketServer | null = null
  private activeSession:
    | {
        sessionId: string
        token: string
        port: number
        payload: ClassroomSessionPayload
        startedAt: number
      }
    | null = null
  private initialized = false

  private async ensureServer() {
    if (this.initialized) {
      return
    }
    this.initialized = true

    this.fastify.get('/health', async () => ({ ok: true, sessionId: this.activeSession?.sessionId || null }))
    this.fastify.get('/classroom/bootstrap', async () => ({
      session: this.activeSession,
      state: classroomStateStore.getSnapshot(),
      transport: networkStateService.getState(),
    }))
    this.fastify.get('/courseware/manifest', async () => ({
      session: this.activeSession,
      state: classroomStateStore.getSnapshot(),
    }))
    this.fastify.get('/assets/:resourceId', async (request, reply) => {
      const resourceId = (request.params as { resourceId: string }).resourceId
      const resource = await courseCacheService.resolveAsset(resourceId)

      if (!resource || !fs.existsSync(resource.filePath)) {
        reply.status(404)
        return { message: 'Resource not found in local cache.' }
      }

      const stat = fs.statSync(resource.filePath)
      const rangeHeader = request.headers.range
      const mimeType = resource.mimeType || mime.lookup(resource.filePath) || 'application/octet-stream'

      reply.header('Accept-Ranges', 'bytes')
      reply.header('Content-Type', mimeType)

      if (!rangeHeader) {
        reply.header('Content-Length', stat.size)
        return reply.send(fs.createReadStream(resource.filePath))
      }

      const [startText, endText] = rangeHeader.replace('bytes=', '').split('-')
      const start = Number(startText || 0)
      const end = Number(endText || stat.size - 1)

      reply.status(206)
      reply.header('Content-Range', `bytes ${start}-${end}/${stat.size}`)
      reply.header('Content-Length', end - start + 1)
      return reply.send(fs.createReadStream(resource.filePath, { start, end }))
    })
  }

  async start(payload: ClassroomSessionPayload) {
    await this.ensureServer()
    if (this.activeSession) {
      return this.getLanClassroomInfo()
    }

    await this.fastify.listen({ port: 0, host: '0.0.0.0' })
    this.httpServer = this.fastify.server
    this.wsServer = new WebSocketServer({ server: this.httpServer, path: '/ws/classroom' })
    this.activeSession = {
      sessionId: crypto.randomUUID(),
      token: crypto.randomBytes(24).toString('hex'),
      port: Number(this.fastify.server.address() && typeof this.fastify.server.address() !== 'string'
        ? this.fastify.server.address().port
        : 0),
      payload,
      startedAt: Date.now(),
    }

    this.wsServer.on('connection', (socket) => {
      socket.send(JSON.stringify({
        event: 'classroom_snapshot',
        data: {
          session: this.activeSession,
          state: classroomStateStore.getSnapshot(),
          transport: networkStateService.getState(),
        },
      }))
    })

    networkStateService.report({
      transportMode: 'lan-primary',
      message: '局域网课堂已启用，学生端将优先使用 LAN 进行同步和资源访问。',
    })

    return this.getLanClassroomInfo()
  }

  async stop() {
    if (this.wsServer) {
      this.wsServer.clients.forEach((socket) => socket.close())
      this.wsServer.close()
      this.wsServer = null
    }
    if (this.initialized) {
      await this.fastify.close()
      this.initialized = false
    }
    this.activeSession = null
  }

  async broadcastBusinessEvent(eventName: string, payload: Record<string, any>) {
    if (!this.wsServer) {
      return
    }

    const serialized = JSON.stringify({
      event: 'classroom_delta',
      data: {
        eventName,
        payload,
        timestamp: Date.now(),
      },
    })

    this.wsServer.clients.forEach((socket) => {
      if (socket.readyState === socket.OPEN) {
        socket.send(serialized)
      }
    })
  }

  async getLanClassroomInfo() {
    if (!this.activeSession) {
      return null
    }

    const host = appPaths.getLocalIpCandidates()[0] || '127.0.0.1'
    return {
      sessionId: this.activeSession.sessionId,
      url: `http://${host}:${this.activeSession.port}`,
      wsUrl: `ws://${host}:${this.activeSession.port}/ws/classroom`,
      token: this.activeSession.token,
      startedAt: this.activeSession.startedAt,
      payload: this.activeSession.payload,
    }
  }
}

export const lanClassroomService = new LanClassroomService()
