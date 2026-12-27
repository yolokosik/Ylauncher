import { LauncherAppPlugin } from '@xmcl/runtime/app'
import { autoUpdater } from 'electron-updater'
import { kSettings } from '~/settings'

export const pluginAutoUpdate: LauncherAppPlugin = async (app) => {
  // E2E hook: skip the auto-updater entirely when running under Playwright.
  // The updater hits real network endpoints and would otherwise add nondeterminism.
  if (process.env.XMCL_E2E) {
    return
  }
  // Point the electron-updater feed at the fork's GitHub releases. This makes
  // the full-installer auto-update path (latest.yml + installer exe) resolve
  // from the same repository as the incremental asar updates in
  // `xmcl-electron-app/main/utils/updater.ts`.
  autoUpdater.setFeedURL({
    provider: 'github',
    owner: 'yolokosik',
    repo: 'Ylauncher',
  })
  // Avoid racing auto-update installation when closing a secondary launcher
  // window while the primary launcher process is still active.
  if (!app.isPrimaryInstance) {
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = false
    return
  }
  const state = await app.registry.get(kSettings)
  state.subscribe('autoInstallOnAppQuitSet', (value) => {
    autoUpdater.autoInstallOnAppQuit = value
  }).subscribe('allowPrereleaseSet', (value) => {
    autoUpdater.allowPrerelease = value
  }).subscribe('autoDownloadSet', (value) => {
    autoUpdater.autoDownload = value
  }).subscribe('config', (config) => {
    autoUpdater.autoInstallOnAppQuit = config.autoInstallOnAppQuit
    autoUpdater.allowPrerelease = config.allowPrerelease
    autoUpdater.autoDownload = config.autoDownload
  })
}
