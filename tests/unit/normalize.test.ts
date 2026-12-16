import { describe, expect, it } from 'vitest'
import { normalize } from '@/lib/normalize'

describe('normalize', () => {
  it('lowercases and trims', () => expect(normalize('  DynamoDB ')).toBe('dynamodb'))
  it('strips a leading amazon prefix', () => expect(normalize('Amazon S3')).toBe('s3'))
  it('strips a leading aws prefix and collapses spaces', () =>
    expect(normalize('  AWS   Lambda ')).toBe('lambda'))
  it('only strips the prefix once, at the start', () => expect(normalize('AWS Amazon Q')).toBe('amazon q'))
  it('keeps symbols inside names', () => expect(normalize('Lambda@Edge')).toBe('lambda@edge'))
  it('turns curly apostrophes straight', () => expect(normalize('Amazon Q’s')).toBe("q's"))
  it('leaves a bare prefix alone', () => expect(normalize('aws')).toBe('aws'))
  it('returns empty for empty input', () => expect(normalize('   ')).toBe(''))
  it('collapses tabs and newlines', () => expect(normalize('Step\tFunctions\n')).toBe('step functions'))
})
