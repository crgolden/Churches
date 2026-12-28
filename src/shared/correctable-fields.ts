export const CORRECTABLE_FIELD_KEYS = {
  canonicalName: 'canonicalName',
  street: 'street',
  city: 'city',
  state: 'state',
  zip: 'zip',
  phoneNumber: 'phoneNumber',
  website: 'website',
  emailAddress: 'emailAddress',
  primaryLanguage: 'primaryLanguage',
  worshipStyle: 'worshipStyle',
  denominationId: 'denominationId',
  wheelchairAccessible: 'wheelchairAccessible',
  hasNursery: 'hasNursery',
  hasYouthProgram: 'hasYouthProgram',
} as const;

export const FIELD_KINDS = {
  text: 'text',
  worshipStyle: 'worshipStyle',
  denomination: 'denomination',
  boolean: 'boolean',
} as const;

export const CORRECTABLE_FIELDS = [
  { key: CORRECTABLE_FIELD_KEYS.canonicalName, label: 'Church name', kind: FIELD_KINDS.text },
  { key: CORRECTABLE_FIELD_KEYS.street, label: 'Street', kind: FIELD_KINDS.text },
  { key: CORRECTABLE_FIELD_KEYS.city, label: 'City', kind: FIELD_KINDS.text },
  { key: CORRECTABLE_FIELD_KEYS.state, label: 'State', kind: FIELD_KINDS.text },
  { key: CORRECTABLE_FIELD_KEYS.zip, label: 'ZIP code', kind: FIELD_KINDS.text },
  { key: CORRECTABLE_FIELD_KEYS.phoneNumber, label: 'Phone number', kind: FIELD_KINDS.text },
  { key: CORRECTABLE_FIELD_KEYS.website, label: 'Website', kind: FIELD_KINDS.text },
  { key: CORRECTABLE_FIELD_KEYS.emailAddress, label: 'Email address', kind: FIELD_KINDS.text },
  { key: CORRECTABLE_FIELD_KEYS.primaryLanguage, label: 'Primary language', kind: FIELD_KINDS.text },
  { key: CORRECTABLE_FIELD_KEYS.worshipStyle, label: 'Worship style', kind: FIELD_KINDS.worshipStyle },
  { key: CORRECTABLE_FIELD_KEYS.denominationId, label: 'Denomination', kind: FIELD_KINDS.denomination },
  { key: CORRECTABLE_FIELD_KEYS.wheelchairAccessible, label: 'Wheelchair accessible', kind: FIELD_KINDS.boolean },
  { key: CORRECTABLE_FIELD_KEYS.hasNursery, label: 'Nursery', kind: FIELD_KINDS.boolean },
  { key: CORRECTABLE_FIELD_KEYS.hasYouthProgram, label: 'Youth program', kind: FIELD_KINDS.boolean },
] as const;

export type CorrectableField = typeof CORRECTABLE_FIELDS[number]['key'];
export type FieldKind = typeof CORRECTABLE_FIELDS[number]['kind'];
