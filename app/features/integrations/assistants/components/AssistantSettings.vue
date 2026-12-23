<script setup lang="ts">
import { onMounted } from 'vue'
import { useConnectedAssistants } from '../composables/connected-assistants'
import CopyField from './CopyField.vue'

const { address, claudeCodeCommand, agentPrompt, assistants, isLoading, isBusy, error, load, disconnect, setCanChange } = useConnectedAssistants()

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

onMounted(load)
</script>

<template>
  <div class="space-y-3">
    <div v-if="error" data-testid="assistant-error">
      <SupaInlineAlert color="error" icon="lucide:triangle-alert" :message="error" />
    </div>

    <div class="divide-y divide-border rounded-md border border-border">
      <div class="space-y-3 p-4">
        <div>
          <p class="text-sm font-medium">Server address</p>
          <p class="text-xs text-muted-foreground">
            Add it as a custom connector in your assistant, then sign in and allow access. On a Claude Team or Enterprise plan only an owner can add it.
          </p>
        </div>

        <CopyField :text="address" label="the server address" test-id="assistant-address" />
      </div>

      <div class="space-y-3 p-4">
        <div>
          <p class="text-sm font-medium">Claude Code</p>
          <p class="text-xs text-muted-foreground">
            Run this in a terminal, then type /mcp in Claude Code, pick planify and sign in.
          </p>
        </div>

        <CopyField :text="claudeCodeCommand" label="the Claude Code command" test-id="assistant-command" />
      </div>

      <div class="space-y-3 p-4">
        <div>
          <p class="text-sm font-medium">Prompt for an agent</p>
          <p class="text-xs text-muted-foreground">
            Paste it into Codex, Cursor or another agent that can add MCP servers.
          </p>
        </div>

        <CopyField :text="agentPrompt" label="the prompt" test-id="assistant-prompt" />
      </div>

      <div v-if="isLoading" class="p-4">
        <p class="text-xs text-muted-foreground">Loading...</p>
      </div>

      <div v-else-if="assistants && !assistants.length" class="p-4">
        <p class="text-xs text-muted-foreground">No connected assistants yet.</p>
      </div>

      <div
        v-for="assistant in assistants"
        :key="assistant.id"
        class="space-y-3 p-4"
        :data-testid="`assistant-${assistant.id}`"
      >
        <div class="flex items-center justify-between gap-4">
          <div class="min-w-0">
            <p class="break-words text-sm font-medium">{{ assistant.name }}</p>
            <p class="text-xs text-muted-foreground">Connected on {{ formatDate(assistant.connectedAt) }}</p>
          </div>

          <SupaButton
            variant="transparent"
            size="sm"
            :disabled="isBusy"
            :test-id="`assistant-disconnect-${assistant.id}`"
            @click="disconnect(assistant.id)"
          >
            Disconnect
          </SupaButton>
        </div>

        <div class="flex items-center justify-between gap-4">
          <div class="min-w-0">
            <p class="text-sm">Can make changes</p>
            <p class="text-xs text-muted-foreground">
              Add, edit and delete notes and Planify events, never Google events. You can restore edits and deletions from the Log for 30 days.
            </p>
          </div>

          <SupaSwitch
            :model-value="assistant.canChange ?? false"
            :disabled="isBusy || assistant.canChange === null"
            color="primary"
            :aria-label="`${assistant.name} can make changes`"
            :data-testid="`assistant-can-change-${assistant.id}`"
            @update:model-value="(value) => setCanChange(assistant.id, Boolean(value))"
          />
        </div>
      </div>
    </div>
  </div>
</template>
