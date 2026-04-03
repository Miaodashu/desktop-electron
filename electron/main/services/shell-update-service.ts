import { app } from 'electron'
import log from 'electron-log'
import { autoUpdater } from 'electron-updater'

class ShellUpdateService {
  private attached = false

  attach() {
    if (this.attached) {
      return
    }
    this.attached = true
    autoUpdater.logger = log
    autoUpdater.autoDownload = false
  }

  async checkForUpdates() {
    if (!app.isPackaged) {
      return {
        ok: false,
        hasUpdate: false,
        message: 'Shell auto update is only enabled in packaged builds.',
      }
    }

    try {
      const result = await autoUpdater.checkForUpdates()
      return {
        ok: true,
        hasUpdate: Boolean(result?.updateInfo?.version),
        updateInfo: result?.updateInfo || null,
      }
    } catch (error) {
      return {
        ok: false,
        hasUpdate: false,
        message: error instanceof Error ? error.message : String(error),
      }
    }
  }
}

export const shellUpdateService = new ShellUpdateService()
