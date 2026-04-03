import { app } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const WEBAPP_SOURCE = process.env.KEATH_WEBAPP_SOURCE || '/Users/zpp/zlyx/keath-app-web/unpackage/dist/build/web'

function ensureDirectory(targetPath: string) {
  fs.mkdirSync(targetPath, { recursive: true })
}

export const appPaths = {
  ensureBaseDirectories() {
    ;[
      this.getCacheRoot(),
      this.getDatabaseRoot(),
      this.getRendererUpdateRoot(),
      this.getClassroomStateRoot(),
    ].forEach(ensureDirectory)
  },
  getCacheRoot() {
    return path.join(app.getPath('userData'), 'courseware')
  },
  getDatabaseRoot() {
    return path.join(app.getPath('userData'), 'db')
  },
  getRendererUpdateRoot() {
    return path.join(app.getPath('userData'), 'webapp-updates')
  },
  getClassroomStateRoot() {
    return path.join(app.getPath('userData'), 'classroom-state')
  },
  getBundledWebappPath() {
    if (app.isPackaged) {
      return path.join(process.resourcesPath, 'webapp', 'current')
    }
    return WEBAPP_SOURCE
  },
  getBundledWebappManifestPath() {
    return path.join(this.getBundledWebappPath(), 'webapp-manifest.json')
  },
  getRendererCurrentLinkPath() {
    return path.join(this.getRendererUpdateRoot(), 'current.json')
  },
  getCourseDbPath() {
    return path.join(this.getDatabaseRoot(), 'course-cache.db')
  },
  getClassroomStatePath() {
    return path.join(this.getClassroomStateRoot(), 'state.json')
  },
  getLocalIpCandidates() {
    const interfaces = os.networkInterfaces()
    return Object.values(interfaces)
      .flat()
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
      .filter((entry) => entry.family === 'IPv4' && !entry.internal)
      .map((entry) => entry.address)
  },
}
