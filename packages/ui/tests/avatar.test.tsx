import { act, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Avatar, avatarColor, avatarInitials } from '../src/avatar'

it('uses one source character and the case-sensitive UTF-16 sum for mail initials', () => {
  expect(avatarInitials('lisa may')).toBe('L')
  expect(avatarInitials(undefined, 'x@example.test')).toBe('X')
  expect(avatarColor('A')).toBe('shell')
  localStorage.setItem('A:accountColor', 'orchid')
  try {
    expect(avatarColor('A')).toBe('orchid')
    localStorage.setItem('A:accountColor', 'invalid')
    expect(avatarColor('A')).toBe('shell')
  } finally {
    localStorage.removeItem('A:accountColor')
  }
})
it('holds the contact fallback until the current photo loads and keeps CRM badge precedence', () => {
  const images: { src: string; onload: (() => void) | null }[] = []
  class MockPhoto {
    src = ''
    onload = null
    constructor() {
      images.push(this)
    }
  }
  vi.stubGlobal('Image', MockPhoto)
  const props = {
    small: true,
    name: 'A',
    fallback: { initial: {} },
    memberSince: '2020-01-01',
    crmBadgeType: 'salesforce' as const,
    responseStatus: 'confirmed' as const,
  }
  const { container, rerender } = render(<Avatar {...props} src="/a" />)
  expect(container.querySelector('.Icon-text')?.textContent).toBe('A')
  expect(
    container.querySelector('.Icon-background')?.getAttribute('fill'),
  ).toBe('#CFDFE1')
  expect(
    container.querySelector('.Avatar-rsvp-status.Avatar-accepted'),
  ).toBeTruthy()
  expect(container.querySelector('.crm-badge-salesforce')).toBeTruthy()
  expect(container.querySelector('.StatusBadgeCircle')).toBeNull()
  rerender(<Avatar {...props} src="/b" />)
  expect(images[0]?.onload).toBeNull()
  act(() => images[1]?.onload?.())
  expect(container.querySelector('.Avatar-fallback-initial')).toBeNull()
  expect(
    (container.querySelector('.Avatar-image') as HTMLElement).style
      .backgroundImage,
  ).toContain('/b')
})
