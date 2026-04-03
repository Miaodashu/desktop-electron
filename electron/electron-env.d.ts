/// <reference types="vite-plugin-electron/electron-env" />

declare interface Window {
  desktop?: {
    cacheCourse: (payload: string | Record<string, any>) => Promise<any>
    getCourseCacheStatus: (courseId: string) => Promise<any>
    deleteCourseCache: (courseId: string) => Promise<any>
    startLanClassroom: (payload: Record<string, any>) => Promise<any>
    getLanClassroomInfo: () => Promise<any>
    emitLanEvent: (eventName: string, payload: Record<string, any>) => Promise<any>
    getNetworkState: () => Promise<any>
    reportNetworkState: (partialState: Record<string, any>) => Promise<any>
    checkShellUpdate: () => Promise<any>
    checkRendererUpdate: () => Promise<any>
    applyRendererUpdate: () => Promise<any>
    getRuntimeContext: () => Promise<any>
  }
}
