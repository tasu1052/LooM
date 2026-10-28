import type { ReactNode } from 'react'

export function PageFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="page-frame">
      <h1>{title}</h1>
      {children}
    </section>
  )
}
