import { DataFactory, type Store, type Term } from 'n3'
import type { ShapeProperty } from './rdfUtils'
import { DASH_TEXT_AREA_EDITOR, DASH_TEXT_FIELD_EDITOR } from './vocabularies'

/** Editable text plus the term it was read from, which keeps its language tag and datatype. */
export type TermValue = {
  value: string
  originalTerm?: Term
}

/** Form state: the values of each field, by property path. */
export type FormValues = Record<string, TermValue[]>

/** Whether the shape asks for a text input for this field. */
export function isTextField(field: ShapeProperty): boolean {
  return field.editor === DASH_TEXT_FIELD_EDITOR || field.editor === DASH_TEXT_AREA_EDITOR
}

/** The literal values of the text fields; a field without values gets one empty input. */
export function readTextValues(
  store: Store,
  subjectUri: string,
  fields: ShapeProperty[],
): FormValues {
  const { namedNode } = DataFactory
  const values: FormValues = {}
  for (const field of fields.filter(isTextField)) {
    const literals = store
      .getObjects(namedNode(subjectUri), namedNode(field.path), null)
      .filter((term) => term.termType === 'Literal')
    values[field.path] =
      literals.length > 0
        ? literals.map((term) => ({ value: term.value, originalTerm: term }))
        : [{ value: '' }]
  }
  return values
}
