import { DataFactory, Store, type Literal, type Term } from 'n3'
import type { ShapeProperty } from './rdfUtils'
import { getBaseUrl } from './urlUtils'
import {
  DASH_TEXT_AREA_EDITOR,
  DASH_TEXT_FIELD_EDITOR,
  DCAT_ENDPOINT_URL,
  DCT_CONFORMS_TO,
  FDP_SOFTWARE_VERSION,
  LDP_MEMBERSHIP_RESOURCE,
  RDFS_LABEL,
} from './vocabularies'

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

/** The literal for a form value; an edited value keeps the language tag or datatype it was read with. */
function toLiteral({ value, originalTerm }: TermValue): Literal {
  const { literal } = DataFactory
  if (originalTerm?.termType !== 'Literal') return literal(value)
  if (value === originalTerm.value) return originalTerm
  return literal(value, originalTerm.language || originalTerm.datatype)
}

/** Whether this is the profile URI the backend links on GET: `<persistentUrl>/profile/<uuid>`. */
function isGeneratedProfileUri(uri: string): boolean {
  const prefix = `${getBaseUrl()}/profile/`
  return uri.startsWith(prefix) && /^[0-9a-f-]{36}$/.test(uri.slice(prefix.length))
}

/**
 * The graph to PUT: the resource as fetched, with the form's values in place of the old ones.
 * Leaves out what the backend adds to every GET, which it would otherwise store a second time.
 */
export function buildUpdatedGraph(store: Store, subjectUri: string, values: FormValues): Store {
  const { namedNode } = DataFactory
  const subject = namedNode(subjectUri)
  const graph = new Store(store.getQuads(null, null, null, null))

  // Child containers (enhanceWithLinks).
  for (const container of graph.getSubjects(LDP_MEMBERSHIP_RESOURCE, subject, null)) {
    graph.removeQuads(graph.getQuads(container, null, null, null))
  }
  // Profile link and its label (enhanceWithResourceDefinition); other conformsTo links are stored.
  const generatedProfiles = graph
    .getObjects(subject, DCT_CONFORMS_TO, null)
    .filter(
      (object) =>
        isGeneratedProfileUri(object.value) && graph.countQuads(object, RDFS_LABEL, null, null) > 0,
    )
  for (const profile of generatedProfiles) {
    graph.removeQuads(graph.getQuads(subject, DCT_CONFORMS_TO, profile, null))
    graph.removeQuads(graph.getQuads(profile, RDFS_LABEL, null, null))
  }
  // Only the root has a software version, and only then is its endpoint URL added.
  if (graph.countQuads(subject, FDP_SOFTWARE_VERSION, null, null) > 0) {
    graph.removeQuads(graph.getQuads(subject, FDP_SOFTWARE_VERSION, null, null))
    graph.removeQuads(graph.getQuads(subject, DCAT_ENDPOINT_URL, null, null))
  }

  for (const [path, termValues] of Object.entries(values)) {
    const literals = graph
      .getQuads(subject, path, null, null)
      .filter(({ object }) => object.termType === 'Literal')
    graph.removeQuads(literals)
    for (const termValue of termValues.filter(({ value }) => value.trim() !== '')) {
      graph.addQuad(subject, namedNode(path), toLiteral(termValue))
    }
  }
  return graph
}
