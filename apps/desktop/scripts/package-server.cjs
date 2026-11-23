// The SQLite service runs under its own Node ABI. Keep it outside app.asar
// and away from electron-builder's native module rebuild.
const { cp, mkdir, readFile, realpath, stat } = require('node:fs/promises')
const { existsSync } = require('node:fs')
const { createRequire } = require('node:module')
const path = require('node:path')
const { Arch } = require('builder-util')

async function copyDependencies(source, dest, installed) {
  const pkg = JSON.parse(await readFile(path.join(source, 'package.json'), 'utf8'))
  const resolveFrom = createRequire(path.join(source, 'package.json'))
  const deps = { ...pkg.dependencies, ...pkg.optionalDependencies }
  for (const name of Object.keys(deps)) {
    const dir = resolveFrom.resolve
      .paths('package-lookup')
      .map((base) => path.join(base, name))
      .find((p) => existsSync(path.join(p, 'package.json')))
    if (!dir && pkg.optionalDependencies?.[name]) continue
    if (!dir) throw new Error('Missing runtime dependency ' + name + ' required by ' + pkg.name)
    const origin = await realpath(dir)
    const target = path.join(dest, 'node_modules', name)
    // Reuse matching versions already visible from this package. A conflicting
    // version gets a nested install with Node's ordinary resolution semantics.
    const visible = createRequire(path.join(dest, 'package.json'))
      .resolve.paths('package-lookup')
      .map((p) => path.join(p, name))
      .find((p) => installed.has(p))
    if (visible && installed.get(visible) === origin) continue
    installed.set(target, origin)
    await cp(origin, target, {
      recursive: true,
      dereference: true,
      filter: (p) => path.basename(p) !== 'node_modules' && path.basename(p) !== '.git',
    })
    await copyDependencies(origin, target, installed)
  }
}
module.exports = async (ctx) => {
  const platform = ctx.electronPlatformName
  const arch = Arch[ctx.arch]
  const bundle = process.env.ULTRAHUMAN_SERVER_BUNDLE?.replaceAll('{platform}', platform).replaceAll(
    '{arch}',
    arch,
  )
  const server = bundle || process.env.ULTRAHUMAN_SERVER_SOURCE || path.resolve(__dirname, '../../server')
  if (!existsSync(path.join(server, 'dist/index.js'))) {
    if (bundle) throw new Error('Server bundle missing dist/index.js at ' + server)
    console.log('Packaging desktop for use with an external sync service (server workspace has no build).')
    return
  }
  const resources =
    platform === 'darwin'
      ? path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.app', 'Contents', 'Resources')
      : path.join(ctx.appOutDir, 'resources')
  const dest = path.join(resources, 'server')
  if (bundle) {
    await stat(path.join(server, 'bin', platform === 'win32' ? 'node.exe' : 'node'))
    await cp(server, dest, { recursive: true, dereference: true })
    return
  }
  if (platform !== process.platform || arch !== process.arch)
    throw new Error('Provide a target-native ULTRAHUMAN_SERVER_BUNDLE for cross builds.')
  if (process.versions.node.split('.')[0] !== '22') throw new Error('Package the service under Node 22.')
  await mkdir(path.join(dest, 'bin'), { recursive: true })
  await cp(process.execPath, path.join(dest, 'bin', platform === 'win32' ? 'node.exe' : 'node'))
  await cp(path.join(server, 'dist'), path.join(dest, 'dist'), { recursive: true })
  await cp(path.join(server, 'package.json'), path.join(dest, 'package.json'))
  await copyDependencies(server, dest, new Map())
}
