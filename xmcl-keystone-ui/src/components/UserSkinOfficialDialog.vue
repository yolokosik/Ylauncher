<template>
  <v-dialog
    :model-value="modelValue"
    max-width="800"
    content-class="elevation-0"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <v-card class="skin-official-dialog rounded-2xl flex flex-row h-[500px] overflow-hidden border border-[rgba(var(--v-theme-on-surface),0.1)]">
      <div class="w-[280px] flex-shrink-0 flex flex-col items-center justify-between p-6 border-r border-[rgba(var(--v-theme-on-surface),0.08)] bg-black/25">
        <div class="w-full flex items-center justify-between">
          <div class="text-xs font-bold uppercase tracking-wider opacity-60">
            {{ t('userSkin.preview') }}
          </div>
          <v-chip size="small" :color="previewSlim ? 'purple' : 'blue'" variant="tonal" class="font-medium">
            {{ previewSlim ? t('userSkin.slim') : t('userSkin.classic') }}
          </v-chip>
        </div>
        <div class="w-full flex-1 flex items-center justify-center my-2 relative">
          <SkinView
            v-if="modelValue && previewUrl"
            :paused="false"
            :height="280"
            :skin="previewUrl"
            :slim="previewSlim"
            :cape="activeCapeUrl"
            :name="''"
            animation="idle"
          />
          <div v-else class="flex flex-col items-center gap-3 text-center opacity-40">
            <v-icon size="56">person</v-icon>
            <span class="text-sm font-medium">{{ t('userSkin.previewPlaceholder') }}</span>
          </div>
        </div>
        <div class="w-full flex flex-col gap-3">
          <div class="text-center">
            <div class="text-base font-bold truncate px-2">
              {{ previewName || t('userSkin.noSkinSelected') }}
            </div>
          </div>
          <v-btn
            :color="isCurrentlyEquipped ? 'success' : 'primary'"
            :variant="isCurrentlyEquipped ? 'tonal' : 'elevated'"
            size="large"
            block
            class="font-semibold"
            :disabled="!selectedSkin || isCurrentlyEquipped || isUploading"
            :loading="isUploading"
            @click="equipSelectedSkin()"
          >
            <v-icon start>{{ isCurrentlyEquipped ? 'check_circle' : 'check' }}</v-icon>
            {{ isCurrentlyEquipped ? t('userSkin.equipped') : t('userSkin.equip') }}
          </v-btn>
        </div>
      </div>
      <div class="flex-1 flex flex-col overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b border-[rgba(var(--v-theme-on-surface),0.08)]">
          <div>
            <h2 class="text-lg font-bold">{{ t('userSkin.officialWardrobe') }}</h2>
            <p class="text-xs opacity-60 mt-0.5">{{ t('userSkin.officialWardrobeSubtitle') }}</p>
          </div>
          <v-btn icon="close" variant="text" size="small" @click="$emit('update:modelValue', false)" />
        </div>
        <div class="flex-1 overflow-y-auto p-4">
          <div v-if="officialSkins.length > 0" class="grid grid-cols-3 gap-3">
            <div
              v-for="skin in officialSkins"
              :key="skin.id"
              class="skin-item relative rounded-xl overflow-hidden cursor-pointer transition-all"
              :class="{ 'ring-2 ring-primary': selectedSkin?.id === skin.id }"
              @click="selectedSkin = skin"
            >
              <div class="aspect-square bg-gradient-to-br from-primary/10 to-secondary/10 flex items-center justify-center">
                <img :src="skin.url" :alt="skin.id" class="w-full h-full object-contain" style="image-rendering: pixelated;" />
              </div>
              <div class="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                <div class="text-xs font-medium text-white truncate">{{ skin.id }}</div>
                <div class="flex items-center gap-1 mt-0.5">
                  <v-chip x-small :color="skin.state === 'ACTIVE' ? 'success' : 'default'" class="text-[10px]">
                    {{ skin.state === 'ACTIVE' ? t('userSkin.active') : t('userSkin.inactive') }}
                  </v-chip>
                  <v-chip x-small :color="skin.variant === 'SLIM' ? 'purple' : 'blue'" class="text-[10px]">
                    {{ skin.variant === 'SLIM' ? t('userSkin.slim') : t('userSkin.classic') }}
                  </v-chip>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="flex flex-col items-center justify-center h-full gap-4 opacity-50">
            <v-icon size="64">inventory_2</v-icon>
            <div class="text-center">
              <div class="text-lg font-medium">{{ t('userSkin.noSkins') }}</div>
              <div class="text-sm opacity-70">{{ t('userSkin.noSkinsHint') }}</div>
            </div>
          </div>
        </div>
      </div>
    </v-card>
  </v-dialog>
</template>
<script lang="ts" setup>
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import SkinView from '@/components/SkinView.vue'
import { UserSkinModel } from '@/composables/userSkin'
import { useService } from '@/composables'
import { UserServiceKey, GameProfileAndTexture, Skin } from '@xmcl/runtime-api'

const props = defineProps<{
  modelValue: boolean
  gameProfile: GameProfileAndTexture
}>()

defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const { t } = useI18n()
const { uploadSkin } = useService(UserServiceKey)
const skinModel = inject(UserSkinModel, null)

const selectedSkin = ref<Skin | undefined>()
const isUploading = ref(false)

const officialSkins = computed(() => props.gameProfile?.skins || [])
const activeCapeUrl = computed(() => {
  const active = props.gameProfile?.capes?.find(c => c.state === 'ACTIVE')
  return active?.url || props.gameProfile?.textures?.CAPE?.url
})

const previewUrl = computed(() => selectedSkin.value?.url || officialSkins.value.find(s => s.state === 'ACTIVE')?.url || '')
const previewSlim = computed(() => {
  if (selectedSkin.value) return selectedSkin.value.variant === 'SLIM'
  const active = officialSkins.value.find(s => s.state === 'ACTIVE')
  return active?.variant === 'SLIM'
})
const previewName = computed(() => selectedSkin.value?.id || '')
const isCurrentlyEquipped = computed(() => selectedSkin.value?.state === 'ACTIVE')

async function equipSelectedSkin() {
  if (!selectedSkin.value || selectedSkin.value.state === 'ACTIVE') return
  isUploading.value = true
  try {
    await uploadSkin({
      skin: { url: selectedSkin.value.url, slim: selectedSkin.value.variant === 'SLIM' },
      gameProfileId: props.gameProfile.id,
      userId: skinModel?.save ? '' : '',
    })
    // Reset selected to refresh from API
    selectedSkin.value = undefined
  } finally {
    isUploading.value = false
  }
}

watch(() => [props.gameProfile?.id, props.modelValue], () => {
  selectedSkin.value = undefined
})
</script>

<style scoped>
.skin-official-dialog { background: rgba(var(--v-theme-surface), 0.95); backdrop-filter: blur(20px); }
.skin-item { background: rgba(var(--v-theme-surface), 0.5); }
</style>

