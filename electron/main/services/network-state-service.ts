type NetworkState = {
  transportMode: 'local-cache' | 'lan-primary' | 'cloud-fallback'
  weakNetwork: boolean
  bandwidthLimited: boolean
  lastUpdatedAt: number
  message: string
}

class NetworkStateService {
  private state: NetworkState = {
    transportMode: 'cloud-fallback',
    weakNetwork: false,
    bandwidthLimited: false,
    lastUpdatedAt: Date.now(),
    message: '云端兜底已启用，优先使用局域网和本地缓存。',
  }

  getState() {
    return { ...this.state }
  }

  report(partialState: Partial<NetworkState>) {
    this.state = {
      ...this.state,
      ...partialState,
      lastUpdatedAt: Date.now(),
    }
    return this.getState()
  }
}

export const networkStateService = new NetworkStateService()
