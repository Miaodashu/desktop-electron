import { contextBridge, ipcRenderer } from 'electron'

const desktopApi = {
  cacheCourse: (payload: string | Record<string, any>) => ipcRenderer.invoke('desktop:cache-course', payload),
  getCourseCacheStatus: (courseId: string) => ipcRenderer.invoke('desktop:get-cache-status', courseId),
  deleteCourseCache: (courseId: string) => ipcRenderer.invoke('desktop:delete-cache', courseId),
  startLanClassroom: (payload: Record<string, any>) => ipcRenderer.invoke('desktop:start-lan-classroom', payload),
  getLanClassroomInfo: () => ipcRenderer.invoke('desktop:get-lan-classroom-info'),
  emitLanEvent: (eventName: string, payload: Record<string, any>) =>
    ipcRenderer.invoke('desktop:emit-lan-event', eventName, payload),
  getNetworkState: () => ipcRenderer.invoke('desktop:get-network-state'),
  reportNetworkState: (partialState: Record<string, any>) =>
    ipcRenderer.invoke('desktop:report-network-state', partialState),
  checkShellUpdate: () => ipcRenderer.invoke('desktop:check-shell-update'),
  checkRendererUpdate: () => ipcRenderer.invoke('desktop:check-renderer-update'),
  applyRendererUpdate: () => ipcRenderer.invoke('desktop:apply-renderer-update'),
  getRuntimeContext: () => ipcRenderer.invoke('desktop:get-runtime-context'),
}

contextBridge.exposeInMainWorld('desktop', desktopApi)
