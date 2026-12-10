<script setup lang="ts">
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
const values = defineModel<FormValues>({ required: true })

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
</script>

<template>
  <section class="metadata-table">
    <div v-for="field in fields" :key="field.path" class="metadata-row">
      <div class="metadata-label">{{ predicateLabel(field.path) }}</div>
      <div class="metadata-value">
        <template v-if="isTextField(field) && values[field.path]">
          <template v-for="(termValue, index) in values[field.path]" :key="index">
            <textarea
              v-if="field.editor === DASH_TEXT_AREA_EDITOR"
              v-model="termValue.value"
              class="shape-form__input"
              rows="4"
              :aria-label="predicateLabel(field.path)"
            />
            <input
              v-else
              v-model="termValue.value"
              class="shape-form__input"
              :aria-label="predicateLabel(field.path)"
            />
          </template>
        </template>
        <template v-else>
          <div v-for="(text, index) in valueTexts(field.path)" :key="index">{{ text }}</div>
        </template>
      </div>
    </div>
  </section>
</template>
