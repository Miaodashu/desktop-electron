import fs from 'node:fs/promises'

import { appPaths } from './app-paths'

type ClassroomState = {
  currentCoursewareKey: string | null
  isAllLockscreen: boolean
  interactionCoursewareKey: string | null
  updatedAt: number
  onlineStudents: number
}

const DEFAULT_STATE: ClassroomState = {
  currentCoursewareKey: null,
  isAllLockscreen: false,
  interactionCoursewareKey: null,
  updatedAt: 0,
  onlineStudents: 0,
}

class ClassroomStateStore {
  private state: ClassroomState = { ...DEFAULT_STATE }

  async initialize() {
    try {
      const raw = await fs.readFile(appPaths.getClassroomStatePath(), 'utf8')
      this.state = { ...DEFAULT_STATE, ...JSON.parse(raw) }
    } catch {
      await this.persist()
    }
  }

  getSnapshot() {
    return { ...this.state }
  }

  async updateFromEvent(eventName: string, payload: Record<string, any>) {
    if (eventName === 'unlock_courseware' || eventName === 'courseware_unlocked') {
      this.state.interactionCoursewareKey = payload.courseware_key || this.state.interactionCoursewareKey
      this.state.currentCoursewareKey = payload.courseware_key || this.state.currentCoursewareKey
    }
    if (eventName === 'lockscreen_all_control') {
      this.state.isAllLockscreen = Boolean(payload.is_all_lockscreen)
    }
    if (eventName === 'participant_status_update' && Array.isArray(payload.participants)) {
      this.state.onlineStudents = payload.participants.length
    }
    this.state.updatedAt = Date.now()
    await this.persist()
  }

  private async persist() {
    await fs.writeFile(appPaths.getClassroomStatePath(), JSON.stringify(this.state, null, 2))
  }
}

export const classroomStateStore = new ClassroomStateStore()
