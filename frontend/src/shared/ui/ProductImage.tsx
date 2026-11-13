import { useState, type ImgHTMLAttributes, type ReactNode } from 'react'

type ProductImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError'> & {
  src?: string | null
  /** 주소가 없거나 불러오지 못했을 때 대신 그릴 것. 기본은 아무것도 없음 → 부모의 bg-placeholder 가 보인다 */
  fallback?: ReactNode
}

/**
 * 상품 사진. 쇼핑몰 이미지가 내려가 깨지면 브라우저 기본 깨진 아이콘 대신 fallback 을 그린다 (REC-TC-10).
 * 실패한 주소만 기억하므로 src 가 바뀌면 다시 시도한다.
 */
export function ProductImage({ src, fallback = null, ...rest }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (!src || failedSrc === src) return <>{fallback}</>
  return <img src={src} {...rest} onError={() => setFailedSrc(src)} />
}
