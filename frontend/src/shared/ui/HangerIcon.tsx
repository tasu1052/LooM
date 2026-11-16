/** 옷걸이 — "옷장에 담기" 버튼 앞 아이콘 (S15P31A104-182). 색은 currentColor, 크기는 className 의 size-* */
export function HangerIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
    >
      <path d="M12 4.5a2 2 0 0 1 2 2c0 1.2-2 1.6-2 3.2v1" strokeLinecap="round" />
      <path
        d="M12 10.7 3.6 16.3A1.5 1.5 0 0 0 4.4 19h15.2a1.5 1.5 0 0 0 .8-2.7L12 10.7Z"
        strokeLinejoin="round"
      />
    </svg>
  )
}
