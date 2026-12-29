<script setup lang="ts">
import { timeOf } from '@shared/lib/clock'
import { describeRecurrence } from '@shared/lib/recurrence'
import { useEventTemplates } from '../composables/event-templates'
import { emptyTemplate, formOf, lengthLabel, type EventTemplate, type TemplateForm } from '../helpers/template-form'
import TemplateModal from './TemplateModal.vue'

const emit = defineEmits<{ close: [] }>()

const { templates, isLoaded, load, remove } = useEventTemplates()

const edited = ref<TemplateForm | null>(null)
const toDelete = ref<EventTemplate | null>(null)

const detailsOf = (template: EventTemplate) =>
  [
    template.title !== template.name && template.title,
    lengthLabel(template.duration_minutes),
    template.start_time && `at ${timeOf(new Date(`2026-01-01T${template.start_time}`))}`,
    template.recurrence_rule && describeRecurrence(template.recurrence_rule).replace('R', 'r'),
    (template.note_id || template.note_title || template.note_content) && 'with a note',
  ].filter(Boolean).join(', ')

const confirmDelete = async () => {
  const picked = toDelete.value
  toDelete.value = null
  if (picked) await remove(picked.id)
}

onMounted(load)
</script>

<template>
  <SupaModal
    title="Templates"
    role="dialog"
    aria-label="Templates"
    scrollable-content
    data-testid="template-manager"
    :ui="{ wrapper: 'max-w-[520px] z-90 max-h-[calc(100%-2rem)]', backdrop: edited || toDelete ? 'z-80 bg-transparent' : 'z-80' }"
    @close="emit('close')"
  >
    <p class="pt-1 pb-4 text-sm text-black/60">For events you create again and again. Choose one in a new event and it fills the form.</p>

    <SupaSkeleton v-if="!isLoaded" class="h-16 w-full rounded-md" />

    <p v-else-if="!templates.length" class="rounded-md border border-dashed border-border p-8 text-center text-sm text-placeholder" data-testid="templates-empty">
      No templates yet. Make one here, or open an event and choose "Save as template".
    </p>

    <ul v-else class="divide-y divide-border rounded-md border border-border" data-testid="templates">
      <li v-for="template in templates" :key="template.id" class="flex items-center justify-between gap-3 p-4" data-testid="template-row">
        <div class="min-w-0">
          <p class="truncate text-sm font-medium" :title="template.name">{{ template.name }}</p>
          <p class="text-xs wrap-anywhere text-muted-foreground">{{ detailsOf(template) }}</p>
        </div>
        <div class="flex shrink-0">
          <SupaButton variant="transparent" size="sm" test-id="template-edit" @click="edited = formOf(template)">Edit</SupaButton>
          <SupaButton variant="transparent" size="sm" test-id="template-delete" @click="toDelete = template">Delete</SupaButton>
        </div>
      </li>
    </ul>

    <template #actions>
      <SupaButton variant="transparent" test-id="template-manager-close" @click="emit('close')">Close</SupaButton>
      <SupaButton color="primary" test-id="template-manager-new" @click="edited = emptyTemplate()">New template</SupaButton>
    </template>
  </SupaModal>

  <TemplateModal v-if="edited" :template="edited" @close="edited = null" />

  <SupaModal
    v-if="toDelete"
    title="Delete this template?"
    role="alertdialog"
    aria-label="Delete this template?"
    :ui="{ wrapper: 'max-w-[440px] z-110', backdrop: 'z-100' }"
    @close="toDelete = null"
  >
    <p class="py-2 text-sm"><span class="font-medium wrap-anywhere">{{ toDelete.name }}</span> goes for good. Events and notes made from it stay.</p>

    <template #actions>
      <SupaButton variant="transparent" @click="toDelete = null">Cancel</SupaButton>
      <SupaButton color="error" test-id="template-delete-confirm" @click="confirmDelete">Delete</SupaButton>
    </template>
  </SupaModal>
</template>
