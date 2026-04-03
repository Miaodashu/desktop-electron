import { net, protocol } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { appPaths } from './services/app-paths'

function resolveWebappFile(requestPathname: string) {
  const cleanPath = decodeURIComponent(requestPathname || '/')
  const relativePath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '')
  const candidate = path.join(appPaths.getBundledWebappPath(), relativePath)

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate
  }

  return path.join(appPaths.getBundledWebappPath(), 'index.html')
}

export async function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    const url = new URL(request.url)

    if (url.hostname === 'webapp') {
      const target = resolveWebappFile(url.pathname)
      return net.fetch(pathToFileURL(target).toString())
    }

    if (url.hostname === 'assets') {
      const target = path.join(appPaths.getBundledWebappPath(), url.pathname.replace(/^\/+/, ''))
      return net.fetch(pathToFileURL(target).toString())
    }

    return new Response('Not Found', { status: 404 })
  })
}
