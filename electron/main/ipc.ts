import type { BrowserWindow, IpcMain, IpcMainInvokeEvent } from 'electron'

import { classroomStateStore } from './services/classroom-state-store'
import { courseCacheService } from './services/course-cache-service'
import { lanClassroomService } from './services/lan-classroom-service'
import { networkStateService } from './services/network-state-service'
import { rendererUpdateService } from './services/renderer-update-service'
import { shellUpdateService } from './services/shell-update-service'

let ipcRegistered = false

export function registerDesktopIpc(ipcMain: IpcMain, mainWindow?: BrowserWindow | null) {
  if (ipcRegistered) {
    return
  }
  ipcRegistered = true

  ipcMain.handle('desktop:cache-course', async (_event, payload) => {
    return courseCacheService.cacheCourse(payload)
  })

  ipcMain.handle('desktop:get-cache-status', async (_event, courseId) => {
    return courseCacheService.getCourseCacheStatus(courseId)
  })

  ipcMain.handle('desktop:delete-cache', async (_event, courseId) => {
    return courseCacheService.deleteCourse(courseId)
  })

  ipcMain.handle('desktop:start-lan-classroom', async (_event, payload) => {
    return lanClassroomService.start(payload)
  })

  ipcMain.handle('desktop:get-lan-classroom-info', async () => {
    return lanClassroomService.getLanClassroomInfo()
  })

  ipcMain.handle('desktop:emit-lan-event', async (_event, eventName, payload) => {
    await lanClassroomService.broadcastBusinessEvent(eventName, payload)
    await classroomStateStore.updateFromEvent(eventName, payload)
    return { ok: true }
  })

  ipcMain.handle('desktop:get-network-state', async () => {
    return networkStateService.getState()
  })

  ipcMain.handle('desktop:report-network-state', async (_event, partialState) => {
    return networkStateService.report(partialState)
  })

  ipcMain.handle('desktop:check-shell-update', async () => {
    return shellUpdateService.checkForUpdates()
  })

  ipcMain.handle('desktop:check-renderer-update', async () => {
    return rendererUpdateService.checkForUpdates()
  })

  ipcMain.handle('desktop:apply-renderer-update', async () => {
    const result = await rendererUpdateService.applyPendingUpdate()
    if (result.applied && mainWindow) {
      mainWindow.webContents.reloadIgnoringCache()
    }
    return result
  })

  ipcMain.handle('desktop:get-runtime-context', async (_event: IpcMainInvokeEvent) => {
    return {
      isDesktop: true,
      cloudBaseURL: courseCacheService.getDefaultBaseURL(),
      transportMode: networkStateService.getState().transportMode,
      rendererVersion: rendererUpdateService.getCurrentVersion(),
    }
  })
}
