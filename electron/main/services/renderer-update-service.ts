import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

import semver from 'semver'

import { appPaths } from './app-paths'

type RendererManifest = {
  version: string
  publishedAt?: string
  sha512: string
  url: string
  signature?: string
}

class RendererUpdateService {
  private currentVersion = '0.0.0'
  private manifestPath = appPaths.getBundledWebappManifestPath()

  async initialize() {
    try {
      const manifest = JSON.parse(await fs.readFile(this.manifestPath, 'utf8'))
      this.currentVersion = manifest.version || '0.0.0'
    } catch {
      this.currentVersion = '0.0.0'
    }
  }

  getCurrentVersion() {
    return this.currentVersion
  }

  async checkForUpdates() {
    const updateManifestUrl = 'https://desktop-updates.kaichuangli.com/keath-classroom/stable/renderer/latest.json'
    try {
      const response = await fetch(updateManifestUrl)
      if (!response.ok) {
        throw new Error(`Renderer update manifest request failed: ${response.status}`)
      }
      const manifest = (await response.json()) as RendererManifest
      const hasUpdate = semver.valid(manifest.version) && semver.gt(manifest.version, this.currentVersion)
      return {
        ok: true,
        hasUpdate,
        currentVersion: this.currentVersion,
        targetVersion: manifest.version,
        manifest,
      }
    } catch (error) {
      return {
        ok: false,
        hasUpdate: false,
        currentVersion: this.currentVersion,
        message: error instanceof Error ? error.message : String(error),
      }
    }
  }

  async applyPendingUpdate() {
    const checkResult = await this.checkForUpdates()
    if (!checkResult.ok || !checkResult.hasUpdate || !checkResult.manifest) {
      return {
        applied: false,
        message: checkResult.ok ? 'No renderer update available.' : checkResult.message,
      }
    }

    const versionDir = path.join(appPaths.getRendererUpdateRoot(), checkResult.manifest.version)
    await fs.mkdir(versionDir, { recursive: true })
    const archivePath = path.join(versionDir, 'renderer.zip')

    const response = await fetch(checkResult.manifest.url)
    if (!response.ok) {
      throw new Error(`Renderer update package request failed: ${response.status}`)
    }

    const buffer = Buffer.from(await response.arrayBuffer())
    const digest = crypto.createHash('sha512').update(buffer).digest('base64')
    if (digest !== checkResult.manifest.sha512) {
      throw new Error('Renderer update sha512 mismatch.')
    }

    await fs.writeFile(archivePath, buffer)
    await fs.writeFile(
      appPaths.getRendererCurrentLinkPath(),
      JSON.stringify(
        {
          version: checkResult.manifest.version,
          sha512: checkResult.manifest.sha512,
          downloadedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
    )

    return {
      applied: true,
      version: checkResult.manifest.version,
      archivePath,
      message: 'Renderer update downloaded and staged. Restart or reload to apply.',
    }
  }
}

export const rendererUpdateService = new RendererUpdateService()
