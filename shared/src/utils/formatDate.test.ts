import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime } from './formatDate'

// 端末のタイムゾーンで日付がずれないよう、タイムゾーンなしの時刻（端末のローカル時刻）を使う
describe('formatDate', () => {
  it('日付を「2026年11月19日」の形にする', () => {
    expect(formatDate('2026-11-19T12:00:00')).toBe('2026年11月19日')
  })

  it('月と日は 0 埋めしない', () => {
    expect(formatDate('2026-01-05T12:00:00')).toBe('2026年1月5日')
  })
})

describe('formatDateTime', () => {
  it('日時を「2026年11月19日 12:05」の形にする', () => {
    expect(formatDateTime('2026-11-19T12:05:00')).toBe('2026年11月19日 12:05')
  })

  it('月と日は 0 埋めせず、時と分は 0 埋めする', () => {
    expect(formatDateTime('2026-01-05T09:05:00')).toBe('2026年1月5日 09:05')
  })
})
