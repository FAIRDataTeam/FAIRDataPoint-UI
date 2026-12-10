import { describe, it, expect } from 'vitest'
import { DataFactory, type Store } from 'n3'
import { parseTurtle, type ShapeProperty } from '../../src/utils/rdfUtils'
import { buildUpdatedGraph, readTextValues } from '../../src/utils/shapeForm'
import {
  DASH_TEXT_AREA_EDITOR,
  DASH_TEXT_FIELD_EDITOR,
  DCAT_ENDPOINT_DESCRIPTION,
  DCAT_ENDPOINT_URL,
  DCAT_VERSION,
  DCT_CONFORMS_TO,
  DCT_DESCRIPTION,
  DCT_LICENSE,
  DCT_TITLE,
  FDP_METADATA_CATALOG,
} from '../../src/utils/vocabularies'

const subject = 'http://example.org/catalog/1'
const field = (path: string, editor: string | null): ShapeProperty => ({
  path,
  label: null,
  order: 0,
  viewer: null,
  editor,
  nodeKind: null,
})

describe('readTextValues', () => {
  it('reads the literals of text fields, keeping each original term', () => {
    const store = parseTurtle(`
      @prefix dct: <http://purl.org/dc/terms/> .
      <${subject}> dct:title "Catalog"@en, "Katalog"@de ;
        dct:license <https://example.org/license> .
    `)
    const values = readTextValues(store, subject, [
      field(DCT_TITLE, DASH_TEXT_FIELD_EDITOR),
      field(DCT_LICENSE, null),
    ])
    expect(Object.keys(values)).toEqual([DCT_TITLE])
    expect(values[DCT_TITLE]?.map(({ value }) => value)).toEqual(['Catalog', 'Katalog'])
    expect(values[DCT_TITLE]?.map(({ originalTerm }) => originalTerm)).toEqual([
      expect.objectContaining({ language: 'en' }),
      expect.objectContaining({ language: 'de' }),
    ])
  })

  it('gives a text field without literals one empty value', () => {
    const store = parseTurtle(`
      @prefix dct: <http://purl.org/dc/terms/> .
      <${subject}> dct:description <https://example.org/not-a-literal> .
    `)
    const values = readTextValues(store, subject, [field(DCT_DESCRIPTION, DASH_TEXT_AREA_EDITOR)])
    expect(values).toEqual({ [DCT_DESCRIPTION]: [{ value: '' }] })
  })
})

describe('buildUpdatedGraph', () => {
  const { namedNode } = DataFactory
  const objectsOf = (store: Store, subjectUri: string, path: string) =>
    store.getObjects(namedNode(subjectUri), namedNode(path), null)

  it('leaves out the parts the backend adds to every GET, keeping the stored ones', () => {
    // The base URL in the test config.
    const root = 'http://localhost'
    const otherProfile = 'https://other.example.org/profile/0d7c3d3e-8f0a-4f43-9f4c-3c1b2e5d6a7f'
    const store = parseTurtle(`
      @prefix dct: <http://purl.org/dc/terms/> .
      @prefix dcat: <http://www.w3.org/ns/dcat#> .
      @prefix ldp: <http://www.w3.org/ns/ldp#> .
      @prefix fdp: <https://w3id.org/fdp/fdp-o#> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
      <${root}> dct:title "Root" ;
        fdp:metadataCatalog <${root}/catalog/1> ;
        dct:conformsTo <${root}/profile/77aaad6a-0136-4c6e-88b9-07ffccd0ee4c>, <${otherProfile}>,
          <https://example.org/standard> ;
        fdp:fdpSoftwareVersion "FDP:v1" ;
        dcat:endpointURL <${root}> ;
        dcat:endpointDescription <${root}/v3/api-docs> .
      <${root}/profile/77aaad6a-0136-4c6e-88b9-07ffccd0ee4c> rdfs:label "Root Profile" .
      <${otherProfile}> rdfs:label "Other Profile" .
      <${root}/catalog/> a ldp:DirectContainer ;
        dct:title "Catalogs" ;
        ldp:membershipResource <${root}> ;
        ldp:contains <${root}/catalog/1> .
    `)
    const graph = buildUpdatedGraph(store, root, {})
    expect(graph.getSubjects(null, null, null).map(({ value }) => value)).toEqual([
      root,
      otherProfile,
    ])
    expect(graph.getPredicates(namedNode(root), null, null).map(({ value }) => value)).toEqual([
      DCT_TITLE,
      FDP_METADATA_CATALOG,
      DCT_CONFORMS_TO,
      DCAT_ENDPOINT_DESCRIPTION,
    ])
    expect(objectsOf(graph, root, DCT_CONFORMS_TO).map(({ value }) => value)).toEqual([
      otherProfile,
      'https://example.org/standard',
    ])
  })

  it('keeps the endpoint URL of a resource that is not the root', () => {
    const store = parseTurtle(`
      <${subject}> <http://www.w3.org/ns/dcat#endpointURL> <https://example.org/sparql> .
    `)
    const graph = buildUpdatedGraph(store, subject, {})
    expect(objectsOf(graph, subject, DCAT_ENDPOINT_URL)).toHaveLength(1)
  })

  it('writes the form values, keeping the language tag or datatype of edited ones', () => {
    const store = parseTurtle(`
      @prefix dct: <http://purl.org/dc/terms/> .
      @prefix dcat: <http://www.w3.org/ns/dcat#> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
      <${subject}> dct:title "Catalog"@en, "Katalog"@de ;
        dcat:version "1.0"^^xsd:float ;
        dct:description "Old" .
    `)
    const values = readTextValues(store, subject, [
      field(DCT_TITLE, DASH_TEXT_FIELD_EDITOR),
      field(DCAT_VERSION, DASH_TEXT_FIELD_EDITOR),
      field(DCT_DESCRIPTION, DASH_TEXT_AREA_EDITOR),
    ])
    values[DCT_TITLE]![1]!.value = 'Datenkatalog'
    values[DCAT_VERSION]![0]!.value = '1.1'
    values[DCT_DESCRIPTION]![0]!.value = ' '
    values[DCT_TITLE]!.push({ value: 'Catalogue' })

    const graph = buildUpdatedGraph(store, subject, values)
    expect(objectsOf(graph, subject, DCT_TITLE).map((term) => [term.value, term.language])).toEqual(
      [
        ['Catalog', 'en'],
        ['Datenkatalog', 'de'],
        ['Catalogue', ''],
      ],
    )
    expect(objectsOf(graph, subject, DCAT_VERSION)).toEqual([
      expect.objectContaining({
        value: '1.1',
        datatype: expect.objectContaining({ value: 'http://www.w3.org/2001/XMLSchema#float' }),
      }),
    ])
    expect(objectsOf(graph, subject, DCT_DESCRIPTION)).toEqual([])
  })
})
