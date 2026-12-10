<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useResourceView } from '../composables/useResourceView'
import { useMeta } from '../composables/useMeta'
import { putResource } from '../api/fdpApi'
import { writeTurtle } from '../utils/rdfUtils'
import { internalHref } from '../utils/urlUtils'
import { buildUpdatedGraph, readTextValues, type FormValues } from '../utils/shapeForm'
import ShapeForm from '../components/ShapeForm.vue'

const {
  loading,
  error,
  resource,
  resourceUri,
  currentNodeUri,
  quads,
  title,
  breadcrumbs,
  resourceLabel,
  shapeFields,
} = useResourceView()
const { canEdit, loaded, error: metaError } = useMeta(resource)
const router = useRouter()

const resourcePath = computed(() => internalHref(resourceUri.value))

// Without edit access, go back to the resource, as the legacy client does.
watch(
  [loaded, canEdit],
  ([isLoaded, allowed]) => {
    if (isLoaded && !allowed) void router.replace(resourcePath.value)
  },
  { immediate: true },
)

// Fields without a dash:editor are only for viewing, as in the legacy client.
const editableFields = computed(() => shapeFields.value.filter((field) => field.editor !== null))

const formShown = computed(
  () =>
    !error.value &&
    !metaError.value &&
    !loading.value &&
    loaded.value &&
    currentNodeUri.value !== null &&
    editableFields.value.length > 0,
)

const formValues = ref<FormValues>({})

// Another resource starts from empty values.
watch(currentNodeUri, () => {
  formValues.value = {}
})

// Shapes load one by one: fill in fields as they appear, without touching what was typed.
watch(
  shapeFields,
  (fields) => {
    if (!currentNodeUri.value) return
    const newFields = fields.filter((field) => !(field.path in formValues.value))
    Object.assign(formValues.value, readTextValues(quads.value, currentNodeUri.value, newFields))
  },
  { immediate: true },
)

const saveError = ref<string | null>(null)
const saving = ref(false)

/** Saves the form, then shows the resource. */
async function handleSave() {
  if (!currentNodeUri.value || saving.value) return
  const savedUri = resourceUri.value
  saveError.value = null
  saving.value = true
  try {
    const updatedGraph = buildUpdatedGraph(quads.value, currentNodeUri.value, formValues.value)
    await putResource(resource.value, writeTurtle(updatedGraph))
    // Stay put if another resource was opened meanwhile.
    if (resourceUri.value === savedUri) await router.push(resourcePath.value)
  } catch (err) {
    if (resourceUri.value === savedUri) {
      saveError.value = err instanceof Error ? err.message : 'Unable to save.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <nav v-if="breadcrumbs.length > 0" class="breadcrumbs" aria-label="Breadcrumb">
      <div class="breadcrumbs__inner">
        <template v-for="item in breadcrumbs" :key="item.uri">
          <router-link :to="internalHref(item.uri)" class="breadcrumb-link">{{
            item.text
          }}</router-link>
          <span class="breadcrumb-sep">/</span>
        </template>
        <span class="breadcrumb-current">Edit</span>
      </div>
    </nav>

    <main class="page-container">
      <p v-if="error || metaError" class="alert alert-danger">Error: {{ error ?? metaError }}</p>
      <p v-else-if="loading || !loaded">Loading…</p>
      <h1 v-else class="user-form__title">Edit {{ title ?? resourceLabel(resourceUri) }}</h1>
      <form v-if="formShown && currentNodeUri" @submit.prevent="handleSave">
        <fieldset class="resource-edit-fields" :disabled="saving">
          <ShapeForm
            v-model="formValues"
            :fields="editableFields"
            :store="quads"
            :subject-uri="currentNodeUri"
          />
        </fieldset>
        <p v-if="saveError" class="alert alert-danger">Could not save: {{ saveError }}</p>
        <div class="resource-edit-actions">
          <button type="submit" class="user-form__btn" :disabled="saving">
            {{ saving ? 'Saving…' : 'Save' }}
          </button>
          <router-link :to="resourcePath" class="user-form__btn user-form__btn--secondary"
            >Cancel</router-link
          >
        </div>
      </form>
      <router-link v-else :to="resourcePath" class="text-link">Cancel</router-link>
    </main>
  </div>
</template>
