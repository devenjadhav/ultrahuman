// A configured feed adds the metadata and ZIP required by macOS updates.
const feed = process.env.ULTRAHUMAN_UPDATE_URL
module.exports = {
  extends: './electron-builder.yml',
  ...(feed
    ? {
        publish: { provider: 'generic', url: feed },
        mac: { target: ['dmg', 'zip'].map((target) => ({ target, arch: ['arm64', 'x64'] })) },
      }
    : {}),
}
