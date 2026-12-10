<script setup lang="ts">
import { computed } from 'vue'
import { DataFactory, type Store } from 'n3'
import type { ShapeProperty } from '../utils/rdfUtils'
import { DASH_TEXT_AREA_EDITOR } from '../utils/vocabularies'
import { predicateLabel } from '../utils/shaclFallback'
import { isTextField, type FormValues } from '../utils/shapeForm'

const props = defineProps<{
  fields: ShapeProperty[]
  store: Store
  subjectUri: string
}>()
const formValues = defineModel<FormValues>({ required: true })

/** The current values of a field without an input, as text; a nested node shows its literals. */
function valueTexts(path: string): string[] {
  const { namedNode } = DataFactory
  return props.store.getObjects(namedNode(props.subjectUri), namedNode(path), null).map((term) =>
    term.termType === 'BlankNode'
      ? props.store
          .getObjects(term, null, null)
          .filter((object) => object.termType === 'Literal')
          .map((literal) => literal.value)
          .join(', ')
      : term.value,
  )
}

const fieldLabels = computed(() => props.fields.map((field) => predicateLabel(field.path)))
const fieldTexts = computed(() => props.fields.map((field) => valueTexts(field.path)))
</script>

<template>
  <div class="shape-form">
    <div v-for="(field, fieldIndex) in fields" :key="field.path" class="shape-form__field">
      <template v-if="isTextField(field) && formValues[field.path]">
        <label :for="`shape-form-${fieldIndex}`" class="shape-form__label">{{
          fieldLabels[fieldIndex]
        }}</label>
        <template v-for="(termValue, index) in formValues[field.path]" :key="index">
          <textarea
            v-if="field.editor === DASH_TEXT_AREA_EDITOR"
            :id="index === 0 ? `shape-form-${fieldIndex}` : undefined"
            v-model="termValue.value"
            class="shape-form__input"
            rows="4"
            :aria-label="fieldLabels[fieldIndex]"
          />
          <input
            v-else
            :id="index === 0 ? `shape-form-${fieldIndex}` : undefined"
            v-model="termValue.value"
            class="shape-form__input"
            :aria-label="fieldLabels[fieldIndex]"
          />
        </template>
      </template>
      <template v-else>
        <span class="shape-form__label">{{ fieldLabels[fieldIndex] }}</span>
        <div v-for="(text, index) in fieldTexts[fieldIndex]" :key="index" class="shape-form__text">
          {{ text }}
        </div>
        <div v-if="fieldTexts[fieldIndex]?.length === 0" class="shape-form__text">Not set</div>
      </template>
    </div>
  </div>
</template>
