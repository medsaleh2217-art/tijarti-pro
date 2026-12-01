import { describe, expect, it } from 'vitest'
import { resolveBackTarget } from '../components/ui'

describe('منطق زر الرجوع بين الصفحات', () => {
  it('يستخدم الرجوع في السجل عندما يوجد سجل تنقّل داخلي ويعود للمسار الاحتياطي عند الفتح المباشر', () => {
    expect(resolveBackTarget(0, '/', '/')).toEqual({
      show: false,
      useHistoryBack: false,
      fallbackTo: '/',
    })

    expect(resolveBackTarget(0, '/products', '/')).toEqual({
      show: true,
      useHistoryBack: false,
      fallbackTo: '/',
    })

    expect(resolveBackTarget(2, '/products', '/')).toEqual({
      show: true,
      useHistoryBack: true,
      fallbackTo: '/',
    })

    expect(resolveBackTarget(1, '/', '/')).toEqual({
      show: true,
      useHistoryBack: true,
      fallbackTo: '/',
    })
  })
})
