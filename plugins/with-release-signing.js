// Signs release builds with the upload key named in ~/.gradle/gradle.properties. The key and its passwords never
// enter the repo; without them a release build falls back to the debug key so local builds keep working.
const { withAppBuildGradle } = require('expo/config-plugins')

const RELEASE_CONFIG = `
        release {
            if (project.hasProperty('SNAPCAP_UPLOAD_STORE_FILE')) {
                storeFile file(SNAPCAP_UPLOAD_STORE_FILE)
                storePassword SNAPCAP_UPLOAD_STORE_PASSWORD
                keyAlias SNAPCAP_UPLOAD_KEY_ALIAS
                keyPassword SNAPCAP_UPLOAD_KEY_PASSWORD
            }
        }`

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    let gradle = config.modResults.contents
    if (gradle.includes('SNAPCAP_UPLOAD_STORE_FILE')) return config

    const signingStart = gradle.indexOf('signingConfigs {')
    const release = gradle.indexOf('release {', gradle.indexOf('buildTypes {'))
    if (signingStart < 0 || release < 0) throw new Error('with-release-signing: build.gradle layout changed')

    gradle = gradle.replace('signingConfigs {', `signingConfigs {${RELEASE_CONFIG}`)
    const releaseBlock = gradle.indexOf('release {', gradle.indexOf('buildTypes {'))
    const line = gradle.indexOf('signingConfig signingConfigs.debug', releaseBlock)
    gradle =
      gradle.slice(0, line) +
      "signingConfig project.hasProperty('SNAPCAP_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug" +
      gradle.slice(line + 'signingConfig signingConfigs.debug'.length)

    config.modResults.contents = gradle
    return config
  })
}
