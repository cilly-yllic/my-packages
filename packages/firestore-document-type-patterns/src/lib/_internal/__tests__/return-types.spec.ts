import { DocumentData } from 'firebase/firestore'

import { getKeyTypePatterns, getRecursiveWrongTypes } from '~internal/index.js'
import {
  getKeyTypePatterns as getSecurityRuleKeyTypePatterns,
  getRecursiveWrongTypes as getSecurityRuleRecursiveWrongTypes,
} from '~internal/security-rule.js'
import { ALL_FIELD_TYPES, DocumentType, INCLUSIONS, PRIMITIVE_FIELD_TYPES } from '~types/firestore-field-types.js'
import { KeyTypeMap, KeyTypePatterns } from '~types/key-type-patterns.js'
import { getUnique } from '~utils/utilities.js'

type Data = DocumentData
type KeyTypeConst = typeof ALL_FIELD_TYPES

interface User {
  uid: string
  age: number
}

describe(__filename, () => {
  describe('getUnique', () => {
    it('引数の要素型を保ったまま重複を除く', () => {
      const result = getUnique([{ a: 1 }, { a: 1 }, { a: 2 }])
      expectTypeOf(result).toEqualTypeOf<{ a: number }[]>()
      expect(result).toEqual([{ a: 1 }, { a: 2 }])
    })
  })

  describe('core', () => {
    const DOCUMENT_TYPE = { uid: [ALL_FIELD_TYPES.string, ALL_FIELD_TYPES.null] }

    it('getKeyTypePatterns は KeyTypePatterns<D>[] を返す', () => {
      const result = getKeyTypePatterns<Data>([DOCUMENT_TYPE])
      expectTypeOf(result).toEqualTypeOf<KeyTypePatterns<Data>[]>()
      expectTypeOf(getKeyTypePatterns<User>([{ uid: ALL_FIELD_TYPES.string }])).toEqualTypeOf<
        KeyTypePatterns<User>[]
      >()
      expectTypeOf(result).not.toBeAny()
      expect(result).toEqual([{ uid: ALL_FIELD_TYPES.string }, { uid: ALL_FIELD_TYPES.null }])
    })

    it('getRecursiveWrongTypes は KeyTypeMap<D>[] を返す', () => {
      const result = getRecursiveWrongTypes<Data, KeyTypeConst>([DOCUMENT_TYPE], ALL_FIELD_TYPES, INCLUSIONS)
      expectTypeOf(result).toEqualTypeOf<KeyTypeMap<Data>[]>()
      expectTypeOf(result).not.toBeAny()
      expect(result.length).toBeGreaterThan(0)
    })
  })

  describe('security-rule', () => {
    const DOCUMENT_TYPE: DocumentType<User> = {
      uid: PRIMITIVE_FIELD_TYPES.string,
      age: [PRIMITIVE_FIELD_TYPES.int, PRIMITIVE_FIELD_TYPES.float],
    }

    it('getKeyTypePatterns は KeyTypePatterns<D>[] を返す', () => {
      const result = getSecurityRuleKeyTypePatterns<User>([DOCUMENT_TYPE])
      expectTypeOf(result).toEqualTypeOf<KeyTypePatterns<User>[]>()
      expectTypeOf(result).not.toBeAny()
      expect(result).toEqual([
        { uid: PRIMITIVE_FIELD_TYPES.string, age: PRIMITIVE_FIELD_TYPES.int },
        { uid: PRIMITIVE_FIELD_TYPES.string, age: PRIMITIVE_FIELD_TYPES.float },
      ])
    })

    it('getRecursiveWrongTypes は KeyTypeMap<D>[] を返す', () => {
      const result = getSecurityRuleRecursiveWrongTypes<User>([DOCUMENT_TYPE])
      expectTypeOf(result).toEqualTypeOf<KeyTypeMap<User>[]>()
      expectTypeOf(result).not.toBeAny()
      expect(result.length).toBeGreaterThan(0)
    })
  })
})
