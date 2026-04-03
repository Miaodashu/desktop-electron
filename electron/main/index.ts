import { app, BrowserWindow, ipcMain, shell } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { registerDesktopIpc } from './ipc'
import { registerAppProtocol } from './protocol'
import { appPaths } from './services/app-paths'
import { classroomStateStore } from './services/classroom-state-store'
import { courseCacheService } from './services/course-cache-service'
import { lanClassroomService } from './services/lan-classroom-service'
import { rendererUpdateService } from './services/renderer-update-service'
import { shellUpdateService } from './services/shell-update-service'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const isDev = !!process.env.VITE_DEV_SERVER_URL

let mainWindow: BrowserWindow | null = null

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: '#eef4ff',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  registerDesktopIpc(ipcMain, mainWindow)

  if (isDev) {
    await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL!)
  } else {
    await mainWindow.loadURL('app://webapp/index.html')
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(async () => {
  appPaths.ensureBaseDirectories()
  await registerAppProtocol()
  await courseCacheService.initialize()
  await classroomStateStore.initialize()
  await rendererUpdateService.initialize()
  await createWindow()
  shellUpdateService.attach()

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow()
    }
  })
})

app.on('window-all-closed', async () => {
  await lanClassroomService.stop()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
