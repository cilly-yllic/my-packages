# firestore-document-type-patterns

> firestore-document-type-patterns gives you type test patterns.
> Then you might be able to check value types for security rule test easily.

## Table of Contents

- [Requirements](#requirements)
- [Installation](#installation)
- [How To Use](#how-to-use)
- [Entry Points / API Reference](#entry-points--api-reference)
- [Type Variables](#type-variables)
- [DocumentType Rule](#documenttype-rule)
- [Tips](#tips)
- [License](#license)

## Requirements

- Peer dependencies (both required):
  - `firebase`: `^12.2.1 || ^13.0.0`
  - `@firebase/rules-unit-testing`: `^5.0.0 || ^6.0.0`
- ESM only (`"type": "module"`). Import from the subpath entry points listed in
  [Entry Points / API Reference](#entry-points--api-reference); there is no root (`.`) export.
- Intended for Firestore security rule tests run against the Firestore emulator
  (e.g. `firebase emulators:exec --only firestore "vitest run"`). The `db` passed to the
  `security-rule` helpers is a `RulesTestContext` Firestore instance from `@firebase/rules-unit-testing`.

## Installation

NPM Packages

It is a test helper, so install it as a devDependency together with its peers:

```bash
$ npm i -D firestore-document-type-patterns firebase @firebase/rules-unit-testing
```

## How To Use

```ts
import { assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc } from 'firebase/firestore'
import { v4 as randomStr } from 'uuid'
import {
  getKeyTypePatterns,
  convertTypeToValue,
  getRecursiveWrongTypes,
} from 'firestore-document-type-patterns/security-rule'
import {
  DocumentType,
  TypePattern,
  ALL_FIELD_TYPES,
} from 'firestore-document-type-patterns/types/firestore-field-types'

const documentTypes: DocumentType = {
  uid: ALL_FIELD_TYPES.string,
  'tags[]': ALL_FIELD_TYPES.string,
  createdAt: ALL_FIELD_TYPES.timestamp,
}

const wrongTypes = getRecursiveWrongTypes([documentTypes])
const rightTypes = getKeyTypePatterns([documentTypes])
const path = 'users'
const uid = randomStr()
const pathSegments = [uid]

describe('', () => {
  rightTypes.forEach(data => {
    test(`${JSON.stringify(data, null, 2)}`, async () => {
      await assertSucceeds(setDoc(doc(db, path, ...pathSegments), convertTypeToValue(data, db)))
    })
  })

  wrongTypes.forEach(data => {
    test(`${JSON.stringify(data, null, 2)}`, async () => {
      await assertFails(setDoc(doc(db, path, ...pathSegments), convertTypeToValue(data, db)))
    })
  })
})
```

`db` is a Firestore instance from `@firebase/rules-unit-testing`, e.g.:

```ts
import { readFileSync } from 'fs'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'

const testEnv = await initializeTestEnvironment({
  projectId: 'demo-project',
  firestore: { rules: readFileSync('firestore.rules', 'utf8') },
})
const db = testEnv.authenticatedContext('uid').firestore()
```

## Entry Points / API Reference

Every entry point below is a subpath export of `package.json` (`"exports"`).

### `firestore-document-type-patterns/security-rule`

Firestore-flavoured helpers. Field types are fixed to `ALL_FIELD_TYPES` (with `INCLUSIONS` for
`number` / `int` / `float`), and values are generated with real Firestore values for the given `db`.

| Function                                                                                 | Description                                                                                                       |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `getKeyTypePatterns(documentTypes: DocumentType[]): KeyTypePatterns[]`                   | Expands every combination of the declared types into right type patterns (deduplicated).                          |
| `getRecursiveWrongTypes(documentTypes: DocumentType[]): KeyTypePatterns[]`               | Returns patterns where exactly one field (recursively, including maps and arrays) has a type that is not allowed. |
| `convertTypeToValue(pattern: DocumentType, db: Firestore): KeyValues`                    | Converts one type pattern into a document value that can be written with `setDoc`.                                |
| `getRecursiveRightTypeValues(documentTypes: DocumentType[], db: Firestore): KeyValues[]` | `getKeyTypePatterns` + `convertTypeToValue` for each pattern.                                                     |
| `getRecursiveWrongTypeValues(documentTypes: DocumentType[], db: Firestore): KeyValues[]` | `getRecursiveWrongTypes` + `convertTypeToValue` for each pattern.                                                 |

Values used by `convertTypeToValue`:

| Type             | Value                                                                 |
| ---------------- | --------------------------------------------------------------------- |
| `string`         | `'hoge'`                                                              |
| `number`         | `-1`                                                                  |
| `int`            | `1`                                                                   |
| `float`          | `1.1`                                                                 |
| `bool`           | `true`                                                                |
| `map`            | `{}`                                                                  |
| `list`           | `[]`                                                                  |
| `null`           | `null`                                                                |
| `timestamp`      | `serverTimestamp()` (`FieldValue`); `new Date()` when inside an array |
| `latlng`         | `new GeoPoint(1, 1)`                                                  |
| `path`           | `doc(db, <random collection>, <random id>)` (`DocumentReference`)     |
| any other string | the string itself (specific value, see [Ex5](#ex5-specific-value))    |

### `firestore-document-type-patterns/core`

Generic versions that work with your own key types, inclusions and values.

| Function                                                                                                                                            | Description                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `getKeyTypePatterns(keyTypesList: KeyTypePatterns[]): KeyTypePatterns[]`                                                                            | Expands every combination of the declared types into right type patterns (deduplicated). |
| `getRecursiveWrongTypes(keyTypesList: KeyTypePatterns[], keyType: KeyType, inclusions: Inclusions): KeyTypePatterns[]`                              | Returns patterns where exactly one field has a type from `keyType` that is not allowed.  |
| `getRecursiveRightTypeValues(keyTypesList: KeyTypePatterns[], keyValueFnc: KeyTypeValueFnc): KeyValues[]`                                           | Right type patterns converted to values with `keyValueFnc`.                              |
| `getRecursiveWrongTypeValues(keyTypesList: KeyTypePatterns[], keyType: KeyType, inclusions: Inclusions, keyValueFnc: KeyTypeValueFnc): KeyValues[]` | Wrong type patterns converted to values with `keyValueFnc`.                              |
| `convertTypeToValue(keyTypes: KeyTypePatterns, keyValueFnc: KeyTypeValueFnc, depth = 0, isInArray = false): KeyValues`                              | Converts one type pattern into values.                                                   |
| `getAllTheOtherFieldTypes(keyTypes: KeyTypePatterns, keyType: KeyType, inclusions: Inclusions, path = ''): PathType[]`                              | Lists every `{ path, type }` pair that is not allowed for each field path.               |

All functions are generic (`<D extends Data, C extends KeyTypeConst, V extends KeyValue>`); generics are omitted above.
`KeyTypePatterns` is exported from `types/key-type-patterns` and is parameterized with the same `D`
(e.g. `getKeyTypePatterns<User>(...)` returns `KeyTypePatterns<User>[]`). Every field of `KeyTypePatterns<D>` is
optional, because a document type may omit fields of `D` and the returned patterns omit them as well.

### `firestore-document-type-patterns/types/*`

| Entry point                   | Exports                                                                                                                                                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `types/firestore-field-types` | `ALL_FIELD_TYPES`, `PRIMITIVE_FIELD_TYPES`, `INCLUSIONS`, `collectionName`, `documentId`, `date`; types `DocumentType`, `FieldMap`, `FieldType`, `Firestore`, `AllFieldTypes`, `PrimitiveFieldTypes`, `TypePattern`, `PatternType`, `PatternMap`, `PathType` |
| `types/inclusion-types`       | type `Inclusions`                                                                                                                                                                                                                                            |
| `types/key-type`              | types `KeyType`, `KeyTypeConst`, `Type`                                                                                                                                                                                                                      |
| `types/key-type-patterns`     | types `KeyTypePatterns`, `KeyTypeMap`, `Type`                                                                                                                                                                                                                |
| `types/key-type-values`       | types `KeyValue`, `KeyValues`, `KeyTypeValues`, `KeyTypeValueFnc`, `KeyTypeValue`, `Value`                                                                                                                                                                   |
| `types/path-type`             | type `PathType` (`{ path, type }`, as returned by `getAllTheOtherFieldTypes`)                                                                                                                                                                                |
| `types/key-value-patterns`    | Same as `types/path-type` (kept for backward compatibility; prefer `types/path-type`)                                                                                                                                                                        |
| `types/types`                 | `REQUIRED_TYPES` (`map: '__map__'`, `list: '__list__'`), `REQUIRED_TYPE_VALUES`; types `RequiredTypes`, `RequiredTypeValues`, `RequiredKeyValue`                                                                                                             |
| `types/utilities`             | types `Data`, `KeyMap`, `ArrayKey`, `IncludeArrayKeyMap`                                                                                                                                                                                                     |

## Type Variables

| Field type | rule         | name                      |
| ---------- | ------------ | ------------------------- |
| string     | is string    | ALL_FIELD_TYPES.string    |
| number     | is number    | ALL_FIELD_TYPES.number    |
| int        | is int       | ALL_FIELD_TYPES.int       |
| float      | is float     | ALL_FIELD_TYPES.float     |
| bool       | is bool      | ALL_FIELD_TYPES.bool      |
| map        | is map       | ALL_FIELD_TYPES.map       |
| list       | is list      | ALL_FIELD_TYPES.list      |
| null       | == null      | ALL_FIELD_TYPES.null      |
| timestamp  | is timestamp | ALL_FIELD_TYPES.timestamp |
| latlng     | is latlng    | ALL_FIELD_TYPES.latlng    |
| path       | is path      | ALL_FIELD_TYPES.path      |

## DocumentType Rule

> The lists below show each pattern after `convertTypeToValue` (i.e. what `getRecursiveRightTypeValues` /
> `getRecursiveWrongTypeValues` return). `getKeyTypePatterns` / `getRecursiveWrongTypes` themselves return
> type names (e.g. `{ uid: 'string' }`). `FieldValue` stands for `serverTimestamp()`, `GeoPoint` for
> `new GeoPoint(1, 1)` and `DocumentReference<DocumentData>` for a reference to a random document.

### Ex1: Simple

```firebase_rules
function isStr(data) {
    return data is string;
}
```

```ts
const documentTypes: DocumentType = {
  uid: ALL_FIELD_TYPES.string,
}
```

`getKeyTypePatterns`

```text
[
  { uid: 'hoge' }
]
```

`getRecursiveWrongTypes`

```text
[
  { uid: -1 },
  { uid: 1 },
  { uid: 1.1 },
  { uid: true },
  { uid: null },
  { uid: FieldValue },
  { uid: GeoPoint },
  { uid: DocumentReference<DocumentData> },
  { uid: {} },
  { uid: [] },
]
```

### Ex2: Multiple types of One Field

```firebase_rules
function(data) {
    return data.uid is string
        && (data.createdAt is timestamp || data.createdAt == null);
}
```

```ts
const documentTypes: DocumentType = {
  uid: ALL_FIELD_TYPES.string,
  createdAt: [ALL_FIELD_TYPES.timestamp, ALL_FIELD_TYPES.null],
}
```

`getKeyTypePatterns`

```text
[
  {
    uid: 'hoge',
    createdAt: FieldValue,
  },
  {
    uid: 'hoge',
    createdAt: null,
  }
]
```

`getRecursiveWrongTypes`

```text
[
  { uid: -1, createdAt: FieldValue },
  { uid: 1, createdAt: FieldValue },
  { uid: 1.1, createdAt: FieldValue },
  { uid: true, createdAt: FieldValue },
  { uid: null, createdAt: FieldValue },
  { uid: FieldValue, createdAt: FieldValue },
  { uid: GeoPoint, createdAt: FieldValue },
  { uid: DocumentReference<DocumentData>, createdAt: FieldValue },
  { uid: {}, createdAt: FieldValue },
  { uid: [], createdAt: FieldValue },

  { uid: 'hoge', createdAt: 'hoge' },
  { uid: 'hoge', createdAt: -1 },
  { uid: 'hoge', createdAt: 1 },
  { uid: 'hoge', createdAt: 1.1 },
  { uid: 'hoge', createdAt: true },
  { uid: 'hoge', createdAt: GeoPoint },
  { uid: 'hoge', createdAt: DocumentReference<DocumentData> },
  { uid: 'hoge', createdAt: {} },
  { uid: 'hoge', createdAt: [] },

  { uid: -1, createdAt: null },
  { uid: 1, createdAt: null },
  { uid: 1.1, createdAt: null },
  { uid: true, createdAt: null },
  { uid: null, createdAt: null },
  { uid: FieldValue, createdAt: null },
  { uid: GeoPoint, createdAt: null },
  { uid: DocumentReference<DocumentData>, createdAt: null },
  { uid: {}, createdAt: null },
  { uid: [], createdAt: null },
]
```

### Ex3: Array Field

```firebase_rules
function isStrings(strings) {
    return strings.size() == 0 || ( strings.size() >= 1 && strings[strings.size() - 1] is string )
}
```

```ts
const documentTypes: DocumentType = {
  'tags[]': ALL_FIELD_TYPES.string,
}
```

`getKeyTypePatterns`

```text
[
  {
    tags: ['hoge'],
  }
]
```

`getRecursiveWrongTypes`

```text
[
  { tags: 'hoge' },
  { tags: -1 },
  { tags: 1 },
  { tags: 1.1 },
  { tags: true },
  { tags: null },
  { tags: FieldValue },
  { tags: GeoPoint },
  { tags: DocumentReference<DocumentData> },
  { tags: {} },

  { tags: [-1] },
  { tags: [1] },
  { tags: [1.1] },
  { tags: [true] },
  { tags: [null] },
  { tags: [Date] },
  { tags: [GeoPoint] },
  { tags: [DocumentReference<DocumentData>] },
  { tags: [{}] },
]
```

### Ex4: Map Field

```firebase_rules
function(data) {
    return data.map.size() == 1
        && data.map.uid is string
}
```

```ts
const documentTypes: DocumentType = {
  map: {
    uid: ALL_FIELD_TYPES.string,
  },
}
```

`getKeyTypePatterns`

```text
[
  {
    map: {
      uid: 'hoge',
    }
  }
]
```

`getRecursiveWrongTypes`

```text
[
  { map: 'hoge' },
  { map: -1 },
  { map: 1 },
  { map: 1.1 },
  { map: true },
  { map: null },
  { map: FieldValue },
  { map: GeoPoint },
  { map: DocumentReference<DocumentData> },
  { map: [] },

  { map: { uid: -1 } },
  { map: { uid: 1 } },
  { map: { uid: 1.1 } },
  { map: { uid: true } },
  { map: { uid: null } },
  { map: { uid: FieldValue } },
  { map: { uid: GeoPoint } },
  { map: { uid: DocumentReference<DocumentData> } },
  { map: { uid: {} } },
  { map: { uid: [] } },
]
```

### Ex5: Specific Value

```firebase_rules
function isStatus(status) {
    return status == 'success' || status == 'error';
}
function hasStatusKey(data) {
  return 'status' in data && isStatus(data.status);
}
```

```ts
const documentTypes: DocumentType = {
  status: ['success', 'error'],
}
```

`getKeyTypePatterns`

```text
[
  { status: 'success' },
  { status: 'error' },
]
```

`getRecursiveWrongTypes`

```text
[
  { status: 'hoge' },
  { status: -1 },
  { status: 1 },
  { status: 1.1 },
  { status: true },
  { status: null },
  { status: FieldValue },
  { status: GeoPoint },
  { status: DocumentReference<DocumentData> },
  { status: {} },
  { status: [] },
]
```

## Tips

Might be work

```ts
const documentTypes: DocumentType = {
  uid: ALL_FIELD_TYPES.string,
  'list[]': [
    ALL_FIELD_TYPES.number,
    {
      uid: ALL_FIELD_TYPES.string,
      'list[]': ALL_FIELD_TYPES.bool,
    },
  ],
  map: {
    'list[]': [ALL_FIELD_TYPES.bool, ALL_FIELD_TYPES.number],
    nestedMap: [
      ALL_FIELD_TYPES.null,
      {
        hoge: ALL_FIELD_TYPES.string,
      },
    ],
  },
}
```

### Timestamp for In Array

> usually use serverTimestamp(), but use new Date() in Array
> because FieldValue.serverTimestamp() is not currently supported inside array.

### number, int, float

```txt
number's concept include int and float
```

ex:

```txt
int: allow 1 and -1, reject 1.1 and -1.1
float: allow 1.1 and -1.1, reject 1 and -1
number: allow all these above (1, -1, 1.1, and -1.1)
```

```txt
then, wrong type of number not contain int or float neither.
and also wrong type of (int / float) not contain number.
```

### Set Key Types / Type Values

```ts
import {
  getKeyTypePatterns,
  getRecursiveWrongTypes,
  getRecursiveRightTypeValues,
  getRecursiveWrongTypeValues,
} from 'firestore-document-type-patterns/core'
import { Inclusions } from 'firestore-document-type-patterns/types/inclusion-types'
import { KeyTypePatterns } from 'firestore-document-type-patterns/types/key-type-patterns'
import { KeyTypeValueFnc, KeyTypeValues, KeyValues } from 'firestore-document-type-patterns/types/key-type-values'
import { KeyType } from 'firestore-document-type-patterns/types/key-type'
import { REQUIRED_TYPE_VALUES } from 'firestore-document-type-patterns/types/types'

interface Data {
  hoge: string
  foo: string
}

type KeyTypeConst = {
  hoge: string
  foo: string
}

type KeyValue = {
  hoge: number
  foo: number
}

const keyType: KeyType<KeyTypeConst> = {
  hoge: 'hoge',
  foo: 'foo',
}
const inclusions: Inclusions<KeyTypeConst> = {
  [keyType.hoge]: [keyType.hoge, keyType.foo],
}
const keyTypesList: KeyTypePatterns<Data>[] = [
  {
    hoge: keyType.hoge,
    foo: keyType.foo,
  },
]

const KEY_VALUES: KeyTypeValues<KeyValue> = {
  hoge: 1,
  foo: 2,
  ...REQUIRED_TYPE_VALUES,
}
const keyValueFnc: KeyTypeValueFnc<KeyValue> = () => {
  return KEY_VALUES
}

const rightTypes = getKeyTypePatterns<Data>(keyTypesList)
const wrongTypes = getRecursiveWrongTypes<Data, KeyTypeConst>(keyTypesList, keyType, inclusions)
const rightTypeValues = getRecursiveRightTypeValues<Data, KeyValue>(keyTypesList, keyValueFnc)
const wrongTypeValues = getRecursiveWrongTypeValues<Data, KeyTypeConst, KeyValue>(
  keyTypesList,
  keyType,
  inclusions,
  keyValueFnc
)
```

## License

MIT
