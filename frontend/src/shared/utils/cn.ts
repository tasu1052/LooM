import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// theme.css 의 이름을 알려 준다. 모르면 text-heading-page 를 글자색으로 보고 text-fg 와 충돌시켜 지운다.
const TEXT_STYLES = [
  'display-statement',
  'display-hero',
  'display-panel',
  'display-number-large',
  'display-number',
  'display-card',
  'display-number-italic',
  'display-subtitle',
  'display-kicker',
  'display-note-italic',
  'brand-logo',
  'heading-section',
  'heading-page',
  'heading-card',
  'heading-panel',
  'heading-sub',
  'heading-tab',
  'title-large',
  'title-default',
  'title-small',
  'body-lead',
  'body-lead-strong',
  'body-large',
  'body-default',
  'body-small',
  'body-small-strong',
  'body-caption',
  'body-micro',
  'ui-arrow',
  'ui-tab-large',
  'ui-tab-medium',
  'ui-button',
  'ui-button-small',
  'ui-nav',
  'ui-nav-active',
  'ui-item-name',
  'ui-field-label',
  'ui-link',
  'ui-tag',
  'ui-avatar',
  'ui-brand-name',
  'ui-landing-nav',
  'label-mono-large',
  'label-mono',
  'label-mono-small',
]

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: TEXT_STYLES,
      shadow: ['pop', 'overlay'],
      ease: ['out', 'weave'],
      animate: ['fade-up'],
      font: ['sans', 'display', 'mono'],
    },
  },
})

/** 조건부 클래스를 합치고, 같은 속성의 Tailwind 클래스가 겹치면 뒤의 것을 남긴다. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
