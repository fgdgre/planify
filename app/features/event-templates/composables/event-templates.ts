import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { useToast } from '@shared/lib/toast'
import { useUserStore } from '@entities/user'
import { rowOf, type TemplateForm } from '../helpers/template-form'
import { useEventTemplatesStore } from '../stores/event-templates'

export const useEventTemplates = () => {
  const supabase = useDb()
  const store = useEventTemplatesStore()
  const userStore = useUserStore()
  const { showErrorToast, showSuccessToast } = useToast()
  const { templates, isLoaded } = storeToRefs(store)

  const fail = (message: string) => {
    showErrorToast({ title: 'Error', description: message })
    return false
  }

  const load = async () => {
    const { data, error } = await supabase.from(API.TABLES.EVENT_TEMPLATES).select('*').order('name')
    if (error) return fail(error.message)

    store.setTemplates(data ?? [])
    return true
  }

  const save = async (form: TemplateForm) => {
    const userId = userStore.user?.id
    if (!userId) return false

    const table = supabase.from(API.TABLES.EVENT_TEMPLATES)
    const { error } = form.id
      ? await table.update({ ...rowOf(form), updated_at: new Date().toISOString() }).eq('id', form.id)
      : await table.insert({ ...rowOf(form), user_id: userId })
    if (error) return fail(error.message)

    showSuccessToast({ title: 'Template saved' })
    await load()
    return true
  }

  const remove = async (id: string) => {
    const { error } = await supabase.from(API.TABLES.EVENT_TEMPLATES).delete().eq('id', id)
    if (error) return fail(error.message)

    showSuccessToast({ title: 'Template deleted' })
    await load()
    return true
  }

  const loadNotes = async () => {
    const { data, error } = await supabase.from(API.TABLES.NOTES).select('id, title').order('updated_at', { ascending: false })
    if (error) fail(error.message)
    return data ?? []
  }

  return { templates, isLoaded, load, save, remove, loadNotes }
}
