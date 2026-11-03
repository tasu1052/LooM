import { useEffect, useState } from 'react'
import { Button } from '../../../shared/ui/Button'

type CapturePreviewProps = {
  image: Blob
  source: 'camera' | 'upload'
  onSubmit: () => void
  onRetake: () => void
  onPickFile: () => void
}

export function CapturePreview({
  image,
  source,
  onSubmit,
  onRetake,
  onPickFile,
}: CapturePreviewProps) {
  const [previewUrl, setPreviewUrl] = useState('')

  useEffect(() => {
    // object URL 은 StrictMode 의 cleanup→재마운트에서 revoke 돼 깨지므로 data URL 로 읽는다.
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setPreviewUrl(reader.result)
    }
    reader.readAsDataURL(image)
    return () => {
      reader.onload = null
      reader.abort()
    }
  }, [image])

  return (
    <div className="grid gap-4">
      <div className="aspect-video w-full overflow-hidden border border-line-strong bg-sunken">
        {previewUrl && (
          // 진단에는 원본 전체가 쓰이므로 미리보기도 자르지 않고 전체를 보여준다.
          // 웹캠 촬영본만 뷰파인더에서 본 그대로 보이도록 좌우 반전한다.
          <img
            src={previewUrl}
            alt="진단에 사용할 사진 미리보기"
            className={`size-full object-contain ${source === 'camera' ? '-scale-x-100' : ''}`}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={onSubmit}>
          이 사진으로 진단하기
        </Button>
        {source === 'camera' ? (
          <>
            <Button variant="secondary" size="lg" onClick={onRetake}>
              다시 촬영하기
            </Button>
            <Button variant="ghost" size="lg" onClick={onPickFile}>
              다른 사진 업로드
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" size="lg" onClick={onPickFile}>
              다른 사진 업로드
            </Button>
            <Button variant="ghost" size="lg" onClick={onRetake}>
              웹캠으로 촬영하기
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
