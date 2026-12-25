import { Listr } from 'listr2'
import { fetchReleases } from './api'
import type { App, Source, SourceVersion } from './types'
import { updateToSourceVersion } from './utils'

const appTemplate: Omit<App, 'versions'> = {
  name: 'Zyx',
  bundleIdentifier: 'com.henrywizzrd.zyx',
  developerName: 'henrywizzrd',
  subtitle:
    'A customizable music player for iPhone and Android — vinyl player, live themes, Apple Music–style dock, offline downloads',
  localizedDescription:
    'A customizable music player for iPhone and Android — vinyl player, live themes, Apple Music–style dock, offline downloads',
  iconURL:
    'https://raw.githubusercontent.com/henrywizzrd/zyx/main/assets/icon.png',
  tintColor: '#F1E6C9',
  category: 'entertainment',
  screenshots: {
    iphone: [
      'https://raw.githubusercontent.com/henrywizzrd/zyx/main/docs/screenshots/portrait.png',
      'https://raw.githubusercontent.com/henrywizzrd/zyx/main/docs/screenshots/landscape-player.png',
      'https://raw.githubusercontent.com/henrywizzrd/zyx/main/docs/screenshots/landscape-home.png',
      'https://raw.githubusercontent.com/henrywizzrd/zyx/main/docs/screenshots/landscape-lyrics.png',
    ],
  },
  appPermissions: {
    entitlements: [],
    privacy: {},
  },
}

export const generateSource = async (versionCount: number): Promise<Source> => {
  if (!Number.isInteger(versionCount) || versionCount < 1) {
    throw new RangeError('版本数量必须是大于 0 的整数')
  }

  const releases = await fetchReleases()
  const latestReleases = releases.slice(0, versionCount)
  if (latestReleases.length === 0) {
    throw new Error('未找到任何版本')
  }

  const allVersionResults: Array<SourceVersion | null> = new Array(latestReleases.length).fill(null)

  const tasks = new Listr(
    latestReleases.map((release, index) => ({
      title: `处理 ${release.tag_name}`,
      task: async () => {
        const sourceVersion = await updateToSourceVersion(release)

        allVersionResults[index] = sourceVersion
      },
    })),
    {
      concurrent: Math.min(5, latestReleases.length),
      exitOnError: false,
    }
  )

  await tasks.run()

  const allVersions = allVersionResults.filter(
    (version): version is SourceVersion => version !== null
  )

  if (allVersions.length !== latestReleases.length) {
    const filteredCount = latestReleases.length - allVersions.length
    console.warn(`[warn] 过滤掉了 ${filteredCount} 个无法下载的版本`)
  }

  const apps: App[] = allVersions.map((version) => ({
    ...appTemplate,
    versions: [version],
  }))

  const source: Source = {
    name: 'Zyx Source',
    iconURL: appTemplate.iconURL,
    website: 'https://github.com/henrywizzrd/zyx',
    tintColor: appTemplate.tintColor,
    featuredApps: [appTemplate.bundleIdentifier],
    apps: [...apps],
    news: [],
  }

  return source
}
