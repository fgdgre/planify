<script setup lang="ts">
import { clockOptions } from '@shared/lib/clock'
import { useNoteConflict } from '../composables/note-conflict'

const { conflict, answer } = useNoteConflict()

const changedAt = computed(() =>
  conflict.value
    ? new Date(conflict.value.updated_at).toLocaleString('en-US', { month: 'short', day: 'numeric', ...clockOptions() })
    : ''
)

onBeforeUnmount(() => answer('cancel'))
</script>

<template>
  <SupaModal
    v-if="conflict"
    title="This note was changed while you were editing"
    scrollable-content
    role="alertdialog"
    aria-label="This note was changed while you were editing"
    data-testid="note-conflict"
    :ui="{ wrapper: 'max-w-[520px]', actions: 'flex-wrap gap-y-2' }"
    @close="answer('cancel')"
  >
    <div class="flex flex-col gap-3 text-sm">
      <p>
        Another version was saved on {{ changedAt }}, in another tab or by your AI assistant. Your text is not saved yet.
      </p>

      <div class="flex max-h-[240px] flex-col gap-2 overflow-y-auto rounded-md border border-border p-3 text-foreground" data-testid="note-conflict-other">
        <p class="text-sm font-medium">{{ conflict.title }}</p>
        <SupaRichText v-if="conflict.content" :content="conflict.content" />
        <p v-else class="text-placeholder">No text</p>
      </div>

      <p>
        If you save your version, you can restore this one from the Log for 30 days. If you use this one, your text is lost.
      </p>
    </div>

    <template #actions>
      <SupaButton variant="transparent" test-id="note-conflict-cancel" @click="answer('cancel')">
        Keep editing
      </SupaButton>
      <SupaButton outline test-id="note-conflict-theirs" @click="answer('theirs')">
        Use this version
      </SupaButton>
      <SupaButton color="primary" test-id="note-conflict-mine" @click="answer('mine')">
        Save mine
      </SupaButton>
    </template>
  </SupaModal>
</template>
