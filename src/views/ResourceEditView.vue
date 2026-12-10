<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useResourceView } from '../composables/useResourceView'
import { useMeta } from '../composables/useMeta'
import { internalHref } from '../utils/urlUtils'
import { readTextValues, type FormValues } from '../utils/shapeForm'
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

const values = ref<FormValues>({})

// Another resource starts from empty values.
watch(currentNodeUri, () => {
  values.value = {}
})

// Shapes load one by one: fill in fields as they appear, without touching what was typed.
watch(
  shapeFields,
  (fields) => {
    if (!currentNodeUri.value) return
    const newFields = fields.filter((field) => !(field.path in values.value))
    Object.assign(values.value, readTextValues(quads.value, currentNodeUri.value, newFields))
  },
  { immediate: true },
)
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
      <template v-else>
        <h1 class="resource-title">Edit {{ title ?? resourceLabel(resourceUri) }}</h1>
        <p>Saving is not implemented yet.</p>
        <ShapeForm
          v-if="currentNodeUri && shapeFields.length > 0"
          v-model="values"
          :fields="shapeFields"
          :store="quads"
          :subject-uri="currentNodeUri"
        />
      </template>
      <router-link :to="resourcePath" class="text-link">Cancel</router-link>
    </main>
  </div>
</template>
