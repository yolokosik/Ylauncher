import { writeFile } from 'fs/promises'

export function getAppInstallerContent(version: string, publisher: string) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('APPX requires a numeric x.y.z version')
  if (!publisher) throw new Error('APPX publisher is required')
  publisher = publisher.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!)
  const tag = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : version
  const releaseTag = encodeURIComponent(tag || version)
  const result = `<?xml version="1.0" encoding="utf-8"?>
  <AppInstaller
      xmlns="http://schemas.microsoft.com/appx/appinstaller/2018"
      Version="${version}.0"
      Uri="https://github.com/yolokosik/Ylauncher/releases/latest/download/yolo.appinstaller" >
      <MainPackage
          Name="yolo"
          Publisher="${publisher}"
          Version="${version}.${process.env.BUILD_NUMBER || '0'}"
          ProcessorArchitecture="x64"
          Uri="https://github.com/yolokosik/Ylauncher/releases/download/${releaseTag}/yolo-${version}-win32-x64.appx" />
      <UpdateSettings>
      </UpdateSettings>
  </AppInstaller>`
  return result.padEnd(1024, ' ')
}

export async function buildAppInstaller(version: string, destination: string, publisher: string) {
  await writeFile(destination, getAppInstallerContent(version, publisher))
}
