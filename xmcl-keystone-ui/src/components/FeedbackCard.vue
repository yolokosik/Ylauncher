<template>
  <div class="feedback-card flex flex-col gap-4">
    <div class="flex w-full">
      <v-btn
        class="flex-grow"
        rounded="pill"
        color="primary"
        size="large"
        variant="flat"
        href="https://t.me/yolokoss"
        target="browser"
      >
        <v-icon start>telegram</v-icon>
        {{ t('feedback.telegram') }}
      </v-btn>
    </div>
  </div>
</template>

<script lang="ts" setup>
const { t } = useI18n()
</script>

<style scoped>
.feedback-card {
  width: 100%;
}
</style>
