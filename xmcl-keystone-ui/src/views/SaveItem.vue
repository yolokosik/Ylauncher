<template>
  <MarketItem
    :item="item"
    :selection-mode="selectionMode"
    :selected="selected"
    :has-update="hasUpdate"
    :checked="checked"
    :height="itemHeight"
    :get-context-menu-items="getContextMenuItems"
    :dense="dense"
    :droppable="!isSearchResult"
    @click="emit('click', $event)"
    @checked="emit('checked', $event)"
    @drop-files="onDropFiles"
  >
    <template
      v-if="isSearchResult"
      #title-chip
    >
      <v-chip
        size="x-small"
        label
        variant="tonal"
        :color="isDatapack ? 'orange' : 'primary'"
      >
        <v-icon start size="x-small">
          {{ isDatapack ? 'layers' : 'public' }}
        </v-icon>
        {{ isDatapack ? t('save.datapack.name', 1) : t('save.name', 1) }}
      </v-chip>
    </template>
    <template
      v-if="!dense && installedOne"
      #labels
    >
      <AvatarChip
        small
        :avatar="BuiltinImages.minecraft"
        :text="installedOne.gameVersion"
      />
    </template>
  </MarketItem>
</template>

<script lang="ts" setup>
import AvatarChip from '@/components/AvatarChip.vue'
import MarketItem from '@/components/MarketItem.vue'
import { ContextMenuItem } from '@/composables/contextMenu'
import { kInstance } from '@/composables/instance'
import { InstanceSaveFile, kInstanceSave } from '@/composables/instanceSave'
import { useNotifier } from '@/composables/notifier'
import { useService } from '@/composables/service'
import { BuiltinImages } from '@/constant'
import { injection } from '@/util/inject'
import { buildSaveBackupPath } from '@/util/saveBackup'
import { ProjectEntry } from '@/util/search'
import { BaseServiceKey, InstanceSavesServiceKey } from '@xmcl/runtime-api'

const props = defineProps<{
  item: ProjectEntry<InstanceSaveFile>
  selectionMode: boolean
  checked: boolean
  selected: boolean
  itemHeight: number
  hasUpdate?: boolean
  dense?: boolean
  isDatapack?: boolean
}>()

const installedOne = computed(() => props.item.installed[0])
const isSearchResult = computed(() => props.item.installed.length === 0)

const emit = defineEmits(['click', 'checked', 'install', 'delete', 'import-datapack'])

const onDropFiles = (paths: string[]) => {
  if (installedOne.value && paths.length > 0) {
    emit('import-datapack', { save: installedOne.value, paths })
  }
}

const { t } = useI18n()
const { showItemInDirectory } = useService(BaseServiceKey)
const { exportSave } = useService(InstanceSavesServiceKey)
const { duplicateSave } = injection(kInstanceSave)
const { notify } = useNotifier()
const { showSaveDialog } = windowController
const { path } = injection(kInstance)
async function doExport(name: string) {
  const { filePath } = await showSaveDialog({
    title: t('save.exportTitle'),
    message: t('save.exportMessage'),
    filters: [{ extensions: ['zip'], name: 'zip' }],
    defaultPath: `${name}.zip`,
  })
  if (filePath) {
    await exportSave({ destination: filePath, zip: true, saveName: name, instancePath: path.value })
  }
}
async function doBackup(name: string) {
  const target = buildSaveBackupPath(path.value, name)
  try {
    await exportSave({
      destination: target.fullPath,
      zip: true,
      saveName: name,
      instancePath: path.value,
    })
    notify({
      level: 'success',
      title: t('ylauncher.saveBackup.success', { name: target.fileName }),
      operations: [{
        text: t('ylauncher.saveBackup.openFolder'),
        icon: 'folder_open',
        handler: () => {
          showItemInDirectory(target.fullPath)
        },
      }],
    })
  } catch (e) {
    console.error('Failed to backup save:', e)
    notify({
      level: 'error',
      title: t('ylauncher.saveBackup.failed'),
    })
  }
}
const _getContextMenuItems = () => {
  const items: ContextMenuItem[] = []
  const file = props.item.files?.[0]
  if (file) {
    items.push({
      text: t('mod.showFile', { file: file.path }),
      onClick: () => {
        showItemInDirectory(file.path)
      },
      icon: 'folder',
      section: 'action',
    }, {
      text: t('ylauncher.saveBackup.action'),
      onClick: () => doBackup(file.name),
      icon: 'backup',
      section: 'action',
    }, {
      text: t('save.export'),
      onClick: () => doExport(file.name),
      icon: 'map',
      section: 'action',
    })
    if (!props.item.disabled) {
      items.push({
        text: t('save.duplicate'),
        onClick: () => duplicateSave(installedOne.value),
        icon: 'content_copy',
        section: 'action',
      })
    }
    items.push({
      text: t('delete.name', { name: file.path }),
      icon: 'delete',
      onClick: () => emit('delete', file),
      color: 'red',
      section: 'danger',
    })
  }
  return items
}
const getContextMenuItems = () => {
  return _getContextMenuItems()
}
</script>
