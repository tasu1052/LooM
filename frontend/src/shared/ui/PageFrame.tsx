import type { ReactNode } from 'react'

type Props = {
  title: string
  children: ReactNode
  /** 영상처럼 넓은 화면이 필요한 페이지에서 최대 너비를 늘린다 */
  wide?: boolean
}

export function PageFrame({ title, children, wide = false }: Props) {
  return (
    <section className={wide ? 'page-frame page-frame--wide' : 'page-frame'}>
      <h1>{title}</h1>
      {children}
    </section>
  )
}
