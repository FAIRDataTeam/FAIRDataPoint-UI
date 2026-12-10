import { describe, it, expect } from 'vitest'
import { parseTurtle, type ShapeProperty } from '../../src/utils/rdfUtils'
import { readTextValues } from '../../src/utils/shapeForm'
import {
  DASH_TEXT_AREA_EDITOR,
  DASH_TEXT_FIELD_EDITOR,
  DCT_DESCRIPTION,
  DCT_LICENSE,
  DCT_TITLE,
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
