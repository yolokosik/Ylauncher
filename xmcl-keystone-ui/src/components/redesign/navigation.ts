export const primaryNavigation = [
  { to: '/', icon: 'grid_view', key: 'home', testId: 'nav-home' },
  { to: '/library', icon: 'folder_open', key: 'library', testId: 'nav-library' },
  { to: '/store', icon: 'explore', key: 'discover', testId: 'nav-store' },
] as const
export const instanceNavigation = [
  { to: '/mods', icon: 'extension', key: 'mod.name', testId: 'nav-mods' },
  { to: '/resourcepacks', icon: 'texture', key: 'resourcepack.name', testId: 'nav-resourcepacks' },
  { to: '/shaderpacks', icon: 'blur_on', key: 'shaderPack.name', testId: 'nav-shaders' },
  { to: '/save?source=remote', icon: 'public', key: 'save.name', testId: 'nav-saves' },
  { to: '/blueprints?source=market', icon: 'view_in_ar', key: 'blueprint.name', testId: 'nav-blueprints' },
] as const
