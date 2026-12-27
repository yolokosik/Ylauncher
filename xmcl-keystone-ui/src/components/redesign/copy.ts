export const designCopy = {
  en: {
    settings: 'Settings', home: 'Overview', library: 'My library', discover: 'Discover', workspace: 'THIS INSTANCE',
    play: 'PLAY YOUR WAY', welcome: 'Welcome back', subtitle: 'Your worlds. Your next adventure.',
    selected: 'Selected instance', noInstance: 'Your next adventure starts here',
    noInstanceHint: 'Create an instance or import a modpack to begin.',
    instances: 'Your instances', all: 'View all', create: 'New instance',
    search: 'Search instances', nothing: 'No matching instances', clear: 'Clear search',
    libraryHint: 'A place for every adventure. Pick an instance to continue.',
    manage: 'Instance settings', open: 'Open instance', details: 'Dashboard', back: 'Back to overview',
    worlds: 'Explore your worlds', worldsHint: 'Saves and world management',
    customise: 'Make it yours', customiseHint: 'Java, memory and game settings',
    account: 'Accounts & skins', guest: 'Choose an account', shortcuts: 'QUICK ACCESS',
    versions: 'Minecraft version', vanilla: 'Vanilla', options: 'More actions',
  },
  ru: {
    settings: 'Настройки', home: 'Главная', library: 'Моя библиотека', discover: 'Каталог', workspace: 'ЭТОТ ЭКЗЕМПЛЯР',
    play: 'ИГРАЙ ПО СВОИМ ПРАВИЛАМ', welcome: 'С возвращением', subtitle: 'Твои миры. Твоё следующее приключение.',
    selected: 'Выбранный экземпляр', noInstance: 'Приключение начинается здесь',
    noInstanceHint: 'Создай экземпляр или импортируй сборку, чтобы начать.',
    instances: 'Твои экземпляры', all: 'Все экземпляры', create: 'Новый экземпляр',
    search: 'Найти экземпляр', nothing: 'Ничего не найдено', clear: 'Очистить поиск',
    libraryHint: 'Для каждого приключения — свой мир. Выбери, куда отправиться.',
    manage: 'Настройки экземпляра', open: 'Открыть экземпляр', details: 'Подробная панель', back: 'На новую главную',
    worlds: 'Твои миры', worldsHint: 'Сохранения и управление мирами',
    customise: 'Настрой под себя', customiseHint: 'Java, память и параметры игры',
    account: 'Аккаунты и скины', guest: 'Выбрать аккаунт', shortcuts: 'БЫСТРЫЙ ДОСТУП',
    versions: 'Версия Minecraft', vanilla: 'Vanilla', options: 'Другие действия',
  },
}
export type DesignCopy = typeof designCopy.en
export function getDesignCopy(locale: string): DesignCopy {
  return locale.toLowerCase().startsWith('ru') ? designCopy.ru : designCopy.en
}
