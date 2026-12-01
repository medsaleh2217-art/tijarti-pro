import { describe, expect, it } from 'vitest'
import { replaceUnsupportedColorFunctions } from '../lib/export'

describe('replaceUnsupportedColorFunctions', () => {
  const stub = (expr: string) => `rgb(/*${expr.split('(')[0]}*/ 1, 2, 3)`

  it('replaces standalone oklch and oklab functions', () => {
    expect(replaceUnsupportedColorFunctions('oklch(0.984 0.003 247.858)', stub)).toBe('rgb(/*oklch*/ 1, 2, 3)')
    expect(replaceUnsupportedColorFunctions('oklab(0.984 -0.0005 -0.0029 / 0.7)', stub)).toBe('rgb(/*oklab*/ 1, 2, 3)')
  })

  it('replaces multiple color functions inside box-shadow and preserves surrounding tokens', () => {
    const raw = 'oklab(0.208 -0.002 -0.042 / 0.1) 0px 1px 3px 0px, oklch(0.5 0.1 180) 0px 1px 2px -1px'
    expect(replaceUnsupportedColorFunctions(raw, stub)).toBe(
      'rgb(/*oklab*/ 1, 2, 3) 0px 1px 3px 0px, rgb(/*oklch*/ 1, 2, 3) 0px 1px 2px -1px',
    )
  })

  it('handles nested parentheses inside color-mix', () => {
    const raw = 'color-mix(in oklab, oklch(0.9 0.1 140) 50%, transparent)'
    expect(replaceUnsupportedColorFunctions(raw, stub)).toBe('rgb(/*color-mix*/ 1, 2, 3)')
  })

  it('ignores hyphenated custom function names like my-color()', () => {
    expect(replaceUnsupportedColorFunctions('my-color(1 2 3)', stub)).toBe('my-color(1 2 3)')
  })
})
