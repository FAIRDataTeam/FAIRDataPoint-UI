import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, beforeAll } from 'vitest'
import { DataFactory } from 'n3'
import type { Store } from 'n3'
import {
  parseTurtle,
  writeTurtle,
  hasType,
  compactUri,
  formatLiteralValue,
  getFirstLiteral,
  resolveSubjectUri,
  getNodeRefs,
  uriLabel,
  getMetadataRows,
  getShapeFields,
} from '../../src/utils/rdfUtils'
import {
  DCT_TITLE,
  DCT_DESCRIPTION,
  DCT_PUBLISHER,
  DCT_LICENSE,
  DCT_CONFORMS_TO,
  DCAT_ENDPOINT_URL,
  DCAT_ENDPOINT_DESCRIPTION,
  FDP_METADATA_ISSUED,
  FDP_METADATA_MODIFIED,
  FDP_METADATA_CATALOG,
  FDP_TYPE,
  RDFS_LABEL,
  FOAF_NAME,
  LDP_DIRECT_CONTAINER,
  LDP_CONTAINS,
  LDP_HAS_MEMBER_RELATION,
  LDP_MEMBERSHIP_RESOURCE,
  XSD_DATE,
  XSD_DATETIME,
} from '../../src/utils/vocabularies'

const XSD_STRING = 'http://www.w3.org/2001/XMLSchema#string'

let rootStore: Store
let catalogStore: Store

beforeAll(() => {
  rootStore = parseTurtle(readFileSync(resolve(__dirname, '../fixtures/fdp-root.ttl'), 'utf-8'))
  catalogStore = parseTurtle(readFileSync(resolve(__dirname, '../fixtures/catalog.ttl'), 'utf-8'))
})

describe('writeTurtle', () => {
  it('writes a store that parses back to the same quads', () => {
    const store = parseTurtle(`
      <http://example.org/1> <http://purl.org/dc/terms/title> "Katalog"@de ;
        <http://www.w3.org/ns/dcat#version> "1.0"^^<http://www.w3.org/2001/XMLSchema#float> ;
        <http://purl.org/dc/terms/publisher> [ <http://xmlns.com/foaf/0.1/name> "Publisher" ] .
    `)
    const roundTripped = parseTurtle(writeTurtle(store))
    expect(roundTripped.size).toBe(store.size)
    for (const quad of store.getQuads(null, null, null, null)) {
      if (quad.object.termType !== 'BlankNode' && quad.subject.termType !== 'BlankNode') {
        expect(roundTripped.has(quad)).toBe(true)
      }
    }
  })
})

describe('parseTurtle', () => {
  it('returns an empty Store for empty input', () => {
    expect(parseTurtle('').size).toBe(0)
  })

  it('throws on invalid Turtle', () => {
    expect(() => parseTurtle('this is not valid turtle @@')).toThrow()
  })

  it('contains all top-level named subject IRIs', () => {
    const uris = rootStore
      .getSubjects(null, null, null)
      .filter((s) => s.termType === 'NamedNode')
      .map((s) => s.value)
    expect(uris).toContain('http://localhost')
    expect(uris).toContain('http://localhost/catalog/')
    expect(uris).toContain('http://localhost/profile/77aaad6a-0136-4c6e-88b9-07ffccd0ee4c')
    expect(uris).toContain('http://localhost#accessRights')
    expect(uris).toContain('http://localhost#publisher')
    expect(uris).toContain('http://localhost#identifier')
    expect(uris).toContain('http://localhost/metrics/445c0a70d1e214e545b261559e2842f4')
    expect(uris).toContain('http://localhost/metrics/5d27e854a9e78eb3f663331cd47cdc13')
  })

  it('makes rdf:type values queryable for the root node', () => {
    expect(
      hasType(rootStore, 'http://localhost', 'https://w3id.org/fdp/fdp-o#MetadataService'),
    ).toBe(true)
    expect(hasType(rootStore, 'http://localhost', 'http://www.w3.org/ns/dcat#DataService')).toBe(
      true,
    )
    expect(hasType(rootStore, 'http://localhost', 'http://www.w3.org/ns/dcat#Resource')).toBe(true)
    expect(hasType(rootStore, 'http://localhost', 'https://w3id.org/fdp/fdp-o#FAIRDataPoint')).toBe(
      true,
    )
  })

  it('makes string literals queryable', () => {
    expect(getFirstLiteral(rootStore, 'http://localhost', DCT_TITLE)).toBe('My FAIR Data Point')
    expect(getFirstLiteral(rootStore, 'http://localhost#publisher', FOAF_NAME)).toBe(
      'Default Publisher',
    )
    expect(getFirstLiteral(rootStore, 'http://localhost/catalog/', DCT_TITLE)).toBe('Catalogs')
  })

  it('makes dateTime literals queryable (formatted as DD-MM-YYYY)', () => {
    expect(getFirstLiteral(rootStore, 'http://localhost', FDP_METADATA_ISSUED)).toBe('23-04-2026')
    expect(getFirstLiteral(rootStore, 'http://localhost', FDP_METADATA_MODIFIED)).toBe('23-04-2026')
  })

  it('makes named node links queryable', () => {
    expect(getNodeRefs(rootStore, 'http://localhost', FDP_METADATA_CATALOG)).toContain(
      'http://localhost/catalog/37691d1d-94b4-4376-80a9-e49cab8e676f',
    )
    expect(getNodeRefs(rootStore, 'http://localhost', DCT_PUBLISHER)).toContain(
      'http://localhost#publisher',
    )
    expect(getNodeRefs(rootStore, 'http://localhost', DCT_LICENSE)).toContain(
      'http://purl.org/NET/rdflicense/cc-zero1.0',
    )
  })

  it('represents sub-resources with their own types and properties', () => {
    expect(
      hasType(rootStore, 'http://localhost#publisher', 'http://xmlns.com/foaf/0.1/Agent'),
    ).toBe(true)
    expect(
      hasType(
        rootStore,
        'http://localhost#accessRights',
        'http://purl.org/dc/terms/RightsStatement',
      ),
    ).toBe(true)
    expect(getFirstLiteral(rootStore, 'http://localhost#accessRights', DCT_DESCRIPTION)).toBe(
      'This resource has no access restriction',
    )
  })

  it('represents the LDP container with its structure and links', () => {
    expect(hasType(rootStore, 'http://localhost/catalog/', LDP_DIRECT_CONTAINER)).toBe(true)
    expect(getNodeRefs(rootStore, 'http://localhost/catalog/', LDP_MEMBERSHIP_RESOURCE)).toContain(
      'http://localhost',
    )
    expect(getNodeRefs(rootStore, 'http://localhost/catalog/', LDP_HAS_MEMBER_RELATION)).toContain(
      FDP_METADATA_CATALOG,
    )
    expect(getNodeRefs(rootStore, 'http://localhost/catalog/', LDP_CONTAINS)).toContain(
      'http://localhost/catalog/37691d1d-94b4-4376-80a9-e49cab8e676f',
    )
  })

  it('returns blank node IDs prefixed with _: for blank node object values', () => {
    const publisherRefs = getNodeRefs(
      catalogStore,
      'http://localhost/catalog/37691d1d-94b4-4376-80a9-e49cab8e676f',
      DCT_PUBLISHER,
    )
    expect(publisherRefs).toHaveLength(1)
    expect(publisherRefs[0]).toMatch(/^_:/)
  })

  it('stores blank node triples queryable by their term', () => {
    const catalog = DataFactory.namedNode(
      'http://localhost/catalog/37691d1d-94b4-4376-80a9-e49cab8e676f',
    )
    const publisherTerms = catalogStore.getObjects(
      catalog,
      DataFactory.namedNode(DCT_PUBLISHER),
      null,
    )
    expect(publisherTerms).toHaveLength(1)
    expect(publisherTerms[0].termType).toBe('BlankNode')

    const foafName = catalogStore
      .getObjects(publisherTerms[0], DataFactory.namedNode(FOAF_NAME), null)
      .find((o) => o.termType === 'Literal')
    expect(foafName?.value).toBe('Default Publisher')
  })
})

describe('hasType', () => {
  it('returns true when the subject has the given type among multiple types', () => {
    const store = parseTurtle(`<http://ex/a> a <${FDP_TYPE}>, <${LDP_DIRECT_CONTAINER}> .`)
    expect(hasType(store, 'http://ex/a', FDP_TYPE)).toBe(true)
  })

  it('returns false when the subject does not have the given type', () => {
    const store = parseTurtle(`<http://ex/a> a <${LDP_DIRECT_CONTAINER}> .`)
    expect(hasType(store, 'http://ex/a', FDP_TYPE)).toBe(false)
  })

  it('returns false when the subject has no rdf:type', () => {
    const store = parseTurtle(`<http://ex/a> <${DCT_TITLE}> "test" .`)
    expect(hasType(store, 'http://ex/a', FDP_TYPE)).toBe(false)
  })

  it('returns false for a URI not present in the store', () => {
    const store = parseTurtle(`<http://ex/b> a <${FDP_TYPE}> .`)
    expect(hasType(store, 'http://ex/a', FDP_TYPE)).toBe(false)
  })
})

describe('resolveSubjectUri', () => {
  it('matches the preferred URI without a trailing slash when the store subject omits it', () => {
    expect(resolveSubjectUri(rootStore, 'http://localhost/')).toBe('http://localhost')
  })

  it('matches the preferred URI with a trailing slash when the store subject includes it', () => {
    const store = parseTurtle(`<http://ex/root/> a <${FDP_TYPE}> .`)
    expect(resolveSubjectUri(store, 'http://ex/root')).toBe('http://ex/root/')
  })

  it('returns null when neither preferred URI variant is a subject', () => {
    const store = parseTurtle(`<http://ex/other> a <${FDP_TYPE}> .`)
    expect(resolveSubjectUri(store, 'http://ex/root')).toBeNull()
  })
})

describe('compactUri', () => {
  it('compacts a slash-namespace URI to a prefixed name', () => {
    expect(compactUri('http://purl.org/dc/terms/title')).toBe('dct:title')
  })

  it('compacts a hash-namespace URI to a prefixed name', () => {
    expect(compactUri('http://www.w3.org/ns/ldp#DirectContainer')).toBe('ldp:DirectContainer')
  })

  it('compacts a URI whose prefix alias contains a hyphen', () => {
    expect(compactUri('https://w3id.org/fdp/fdp-o#FAIRDataPoint')).toBe('fdp-o:FAIRDataPoint')
  })

  it('returns the full URI unchanged when no prefix matches', () => {
    expect(compactUri('http://purl.org/NET/rdflicense/cc-zero1.0')).toBe(
      'http://purl.org/NET/rdflicense/cc-zero1.0',
    )
  })
})

describe('formatLiteralValue', () => {
  it('returns the string value for a typed xsd:string literal', () => {
    const lit = DataFactory.literal('My FAIR Data Point', DataFactory.namedNode(XSD_STRING))
    expect(formatLiteralValue(lit)).toBe('My FAIR Data Point')
  })

  it('returns the string value for a plain literal (xsd:string default)', () => {
    const lit = DataFactory.literal('My FAIR Data Point')
    expect(formatLiteralValue(lit)).toBe('My FAIR Data Point')
  })

  it('formats an xsd:dateTime value as DD-MM-YYYY', () => {
    const lit = DataFactory.literal(
      '2026-04-23T12:31:46.89141577Z',
      DataFactory.namedNode(XSD_DATETIME),
    )
    expect(formatLiteralValue(lit)).toBe('23-04-2026')
  })

  it('formats an xsd:date value as DD-MM-YYYY', () => {
    const lit = DataFactory.literal('2026-04-23', DataFactory.namedNode(XSD_DATE))
    expect(formatLiteralValue(lit)).toBe('23-04-2026')
  })
})

describe('getFirstLiteral', () => {
  it('returns the first literal value for a given predicate', () => {
    const store = parseTurtle(`<http://ex/a> <${DCT_TITLE}> "Hello" .`)
    expect(getFirstLiteral(store, 'http://ex/a', DCT_TITLE)).toBe('Hello')
  })

  it('returns null when the predicate is not present', () => {
    const store = parseTurtle(`<http://ex/a> a <http://ex/Type> .`)
    expect(getFirstLiteral(store, 'http://ex/a', DCT_TITLE)).toBeNull()
  })

  it('returns null for a URI not in the store', () => {
    const store = parseTurtle(`<http://ex/b> <${DCT_TITLE}> "Hello" .`)
    expect(getFirstLiteral(store, 'http://ex/a', DCT_TITLE)).toBeNull()
  })

  it('skips named node values and returns the first literal', () => {
    const store = parseTurtle(
      `<http://ex/a> <${DCT_TITLE}> <http://ex/link> ; <${DCT_TITLE}> "Hello" .`,
    )
    expect(getFirstLiteral(store, 'http://ex/a', DCT_TITLE)).toBe('Hello')
  })

  it('returns null when only named node values are present', () => {
    const store = parseTurtle(`<http://ex/a> <${DCT_TITLE}> <http://ex/link> .`)
    expect(getFirstLiteral(store, 'http://ex/a', DCT_TITLE)).toBeNull()
  })
})

describe('getNodeRefs', () => {
  it('returns the named node values for a given predicate', () => {
    const store = parseTurtle(`<http://ex/a> <${DCT_PUBLISHER}> <http://ex/publisher> .`)
    expect(getNodeRefs(store, 'http://ex/a', DCT_PUBLISHER)).toEqual(['http://ex/publisher'])
  })

  it('returns an empty array when the predicate is not present', () => {
    const store = parseTurtle(`<http://ex/a> a <http://ex/Type> .`)
    expect(getNodeRefs(store, 'http://ex/a', DCT_PUBLISHER)).toEqual([])
  })

  it('returns an empty array for a URI not in the store', () => {
    const store = parseTurtle(`<http://ex/b> <${DCT_PUBLISHER}> <http://ex/publisher> .`)
    expect(getNodeRefs(store, 'http://ex/a', DCT_PUBLISHER)).toEqual([])
  })

  it('skips literal values and returns only named node IRIs', () => {
    const store = parseTurtle(
      `<http://ex/a> <${DCT_PUBLISHER}> "not a link" ; <${DCT_PUBLISHER}> <http://ex/publisher> .`,
    )
    expect(getNodeRefs(store, 'http://ex/a', DCT_PUBLISHER)).toEqual(['http://ex/publisher'])
  })

  it('returns blank node IDs prefixed with _:', () => {
    const store = parseTurtle(`<http://ex/a> <${DCT_PUBLISHER}> [] .`)
    const ids = getNodeRefs(store, 'http://ex/a', DCT_PUBLISHER)
    expect(ids).toHaveLength(1)
    expect(ids[0]).toMatch(/^_:/)
  })
})

describe('uriLabel', () => {
  it('returns dct:title when available', () => {
    const store = parseTurtle(`<http://ex/catalog> <${DCT_TITLE}> "My Catalog" .`)
    expect(uriLabel(store, 'http://ex/catalog')).toBe('My Catalog')
  })

  it('returns rdfs:label when dct:title is not present', () => {
    const store = parseTurtle(`<http://ex/catalog> <${RDFS_LABEL}> "My Label" .`)
    expect(uriLabel(store, 'http://ex/catalog')).toBe('My Label')
  })

  it('returns foaf:name when no title or label is present', () => {
    const store = parseTurtle(`<http://ex/pub> <${FOAF_NAME}> "Default Publisher" .`)
    expect(uriLabel(store, 'http://ex/pub')).toBe('Default Publisher')
  })

  it('falls back to the last URI path segment when the store has no label for the URI', () => {
    const store = parseTurtle('')
    expect(uriLabel(store, 'http://ex/some/resource')).toBe('resource')
  })

  it('falls back to the last URI path segment for an unrelated store', () => {
    const store = parseTurtle(`<http://ex/other> <${DCT_TITLE}> "Other" .`)
    expect(uriLabel(store, 'http://ex/some/resource')).toBe('resource')
  })
})

describe('getMetadataRows', () => {
  // isInternalUri() checks against the mocked base URL from tests/vitest.setup.ts.
  const BASE_URI = 'http://localhost'

  const find = (rows: ReturnType<typeof getMetadataRows>['rows'], predicate: string) =>
    rows.find((r) => r.predicate === predicate)

  it('marks a same-origin dcat:endpointURL as external', () => {
    const store = parseTurtle(`<${BASE_URI}> <${DCAT_ENDPOINT_URL}> <${BASE_URI}> .`)
    const { rows } = getMetadataRows(store, BASE_URI, [])
    expect(find(rows, DCAT_ENDPOINT_URL)).toMatchObject({
      values: [{ href: BASE_URI, internal: false }],
    })
  })

  it('marks a same-origin dcat:endpointDescription as external', () => {
    const store = parseTurtle(
      `<${BASE_URI}> <${DCAT_ENDPOINT_DESCRIPTION}> <${BASE_URI}/v3/api-docs> .`,
    )
    const { rows } = getMetadataRows(store, BASE_URI, [])
    expect(find(rows, DCAT_ENDPOINT_DESCRIPTION)).toMatchObject({
      values: [{ href: `${BASE_URI}/v3/api-docs`, internal: false }],
    })
  })

  it('still marks an ordinary same-origin link as internal', () => {
    const store = parseTurtle(`<${BASE_URI}> <${DCT_CONFORMS_TO}> <${BASE_URI}/profile/1> .`)
    const { rows } = getMetadataRows(store, BASE_URI, [])
    expect(find(rows, DCT_CONFORMS_TO)).toMatchObject({
      values: [{ href: `${BASE_URI}/profile/1`, internal: true }],
    })
  })
})

describe('getShapeFields', () => {
  const resource = parseTurtle(`
    @prefix dcat: <http://www.w3.org/ns/dcat#> .
    <http://example.org/catalog/1> a dcat:Catalog .
  `)
  const shapePrefixes = `
    @prefix sh: <http://www.w3.org/ns/shacl#> .
    @prefix dash: <http://datashapes.org/dash#> .
    @prefix dcat: <http://www.w3.org/ns/dcat#> .
    @prefix dct: <http://purl.org/dc/terms/> .
  `

  it('returns the properties of shapes targeting the resource, in shacl:order', () => {
    const shapes = parseTurtle(`${shapePrefixes}
      <http://example.org/CatalogShape> a sh:NodeShape ;
        sh:targetClass dcat:Catalog ;
        sh:property [ sh:path dct:description ; sh:order 2 ; dash:editor dash:TextAreaEditor ] ,
          [ sh:path dct:title ; sh:name "title" ; sh:order 1 ; dash:editor dash:TextFieldEditor ] .
      <http://example.org/DatasetShape> a sh:NodeShape ;
        sh:targetClass dcat:Dataset ;
        sh:property [ sh:path dcat:keyword ; sh:order 0 ] .
    `)
    const fields = getShapeFields(resource, 'http://example.org/catalog/1', [shapes])
    expect(fields.map(({ path, label, editor }) => ({ path, label, editor }))).toEqual([
      { path: DCT_TITLE, label: 'title', editor: 'http://datashapes.org/dash#TextFieldEditor' },
      { path: DCT_DESCRIPTION, label: null, editor: 'http://datashapes.org/dash#TextAreaEditor' },
    ])
  })

  it('keeps the editor of a superseded property when the lower order has none', () => {
    const shapes = parseTurtle(`${shapePrefixes}
      <http://example.org/ResourceShape> a sh:NodeShape ;
        sh:targetClass dcat:Catalog ;
        sh:property [ sh:path dct:title ; sh:order 5 ; dash:editor dash:TextFieldEditor ] .
      <http://example.org/CatalogShape> a sh:NodeShape ;
        sh:targetClass dcat:Catalog ;
        sh:property [ sh:path dct:title ; sh:order 1 ] .
    `)
    const [title] = getShapeFields(resource, 'http://example.org/catalog/1', [shapes])
    expect(title).toMatchObject({ order: 1, editor: 'http://datashapes.org/dash#TextFieldEditor' })
  })

  it('merges the same way whichever shape document loads first', () => {
    const resourceShape = parseTurtle(`${shapePrefixes}
      <http://example.org/ResourceShape> a sh:NodeShape ;
        sh:targetClass dcat:Catalog ;
        sh:property [ sh:path dct:title ; sh:order 5 ; dash:editor dash:TextFieldEditor ] .
    `)
    const catalogShape = parseTurtle(`${shapePrefixes}
      <http://example.org/CatalogShape> a sh:NodeShape ;
        sh:targetClass dcat:Catalog ;
        sh:property [ sh:path dct:title ; sh:order 1 ] .
    `)
    const subject = 'http://example.org/catalog/1'
    const fields = getShapeFields(resource, subject, [resourceShape, catalogShape])
    expect(getShapeFields(resource, subject, [catalogShape, resourceShape])).toEqual(fields)
    expect(fields[0]).toMatchObject({
      order: 1,
      editor: 'http://datashapes.org/dash#TextFieldEditor',
    })
  })
})
