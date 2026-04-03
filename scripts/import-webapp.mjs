import crypto from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'

const sourceDir = process.env.KEATH_WEBAPP_SOURCE || '/Users/zpp/zlyx/keath-app-web/unpackage/dist/build/web'
const targetDir = path.resolve('resources/webapp/current')
const versionSource = '/Users/zpp/zlyx/keath-app-web/utils/env_const.js'

async function ensureCleanDir(dir) {
  await fsp.rm(dir, { recursive: true, force: true })
  await fsp.mkdir(dir, { recursive: true })
}

async function copyDirectory(source, target) {
  const entries = await fsp.readdir(source, { withFileTypes: true })
  for (const entry of entries) {
    const sourcePath = path.join(source, entry.name)
    const targetPath = path.join(target, entry.name)
    if (entry.isDirectory()) {
      await fsp.mkdir(targetPath, { recursive: true })
      await copyDirectory(sourcePath, targetPath)
    } else {
      await fsp.copyFile(sourcePath, targetPath)
    }
  }
}

async function collectFiles(dir, baseDir = dir, files = []) {
  const entries = await fsp.readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const entryPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      await collectFiles(entryPath, baseDir, files)
    } else {
      const relativePath = path.relative(baseDir, entryPath)
      const buffer = await fsp.readFile(entryPath)
      files.push({
        path: relativePath,
        size: buffer.byteLength,
        sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
      })
    }
  }
  return files
}

function readVersion() {
  const file = fs.readFileSync(versionSource, 'utf8')
  const match = file.match(/version\s*=\s*"([^"]+)"/)
  return match ? match[1] : '0.0.0'
}

async function main() {
  await ensureCleanDir(targetDir)
  await copyDirectory(sourceDir, targetDir)
  const files = await collectFiles(targetDir)
  const manifest = {
    version: readVersion(),
    builtAt: new Date().toISOString(),
    entry: 'index.html',
    sourceDir,
    files,
  }
  await fsp.writeFile(path.join(targetDir, 'webapp-manifest.json'), JSON.stringify(manifest, null, 2))
  console.log(`Imported webapp from ${sourceDir} to ${targetDir}`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
