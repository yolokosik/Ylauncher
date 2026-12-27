import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DesignCopy } from './copy'

export function useDesignCopy() {
  const { t } = useI18n()
  return computed<DesignCopy>(() => ({
    settings: t('ylauncher.nav.settings'),
    home: t('ylauncher.nav.home'),
    library: t('ylauncher.nav.library'),
    discover: t('ylauncher.nav.discover'),
    workspace: t('ylauncher.nav.workspace'),
    play: t('ylauncher.home.play'),
    welcome: t('ylauncher.home.welcome'),
    subtitle: t('ylauncher.home.subtitle'),
    selected: t('ylauncher.home.selected'),
    noInstance: t('ylauncher.home.noInstance'),
    noInstanceHint: t('ylauncher.home.noInstanceHint'),
    instances: t('ylauncher.home.instances'),
    all: t('ylauncher.home.all'),
    create: t('ylauncher.home.create'),
    search: t('ylauncher.library.search'),
    nothing: t('ylauncher.library.nothing'),
    clear: t('ylauncher.library.clear'),
    libraryHint: t('ylauncher.library.hint'),
    manage: t('ylauncher.home.manage'),
    open: t('ylauncher.library.open'),
    details: t('ylauncher.home.details'),
    back: t('ylauncher.home.back'),
    worlds: t('ylauncher.home.worlds'),
    worldsHint: t('ylauncher.home.worldsHint'),
    customise: t('ylauncher.home.customise'),
    customiseHint: t('ylauncher.home.customiseHint'),
    account: t('ylauncher.nav.account'),
    guest: t('ylauncher.nav.guest'),
    shortcuts: t('ylauncher.home.shortcuts'),
    versions: t('ylauncher.home.versions'),
    vanilla: t('ylauncher.home.vanilla'),
    options: t('ylauncher.home.options'),
  }))
}
