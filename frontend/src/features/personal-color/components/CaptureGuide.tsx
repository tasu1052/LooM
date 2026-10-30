import { Button } from '../../../shared/ui/Button'

type CaptureGuideProps = {
  onStartCamera: () => void
  onPickFile: () => void
}

const GUIDE_ITEMS = [
  { title: '정면 응시', description: '카메라를 똑바로 바라보고 얼굴 전체가 나오게 해주세요.' },
  { title: '자연광', description: '창가처럼 밝고 색이 변하지 않는 조명 아래가 가장 정확해요.' },
  { title: '민낯 권장', description: '화장·컬러 렌즈·모자는 진단 정확도를 떨어뜨릴 수 있어요.' },
  {
    title: '혼자 촬영',
    description: '얼굴이 한 명만 나와야 해요. 뒤에 다른 사람이 없게 해주세요.',
  },
]

export function CaptureGuide({ onStartCamera, onPickFile }: CaptureGuideProps) {
  return (
    <div className="flex flex-1 flex-col gap-8">
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
        {GUIDE_ITEMS.map((item, index) => (
          <li key={item.title} className="border border-line bg-surface p-4">
            <p className="font-mono text-label-mono uppercase text-fg-muted">
              {String(index + 1).padStart(2, '0')}
            </p>
            <p className="mt-2 text-title-default text-fg">{item.title}</p>
            <p className="mt-1 break-keep text-body-small text-fg-secondary">{item.description}</p>
          </li>
        ))}
      </ul>
      <p className="text-body-micro text-fg-muted">
        촬영한 사진은 진단에만 쓰고 진단이 끝나면 바로 삭제돼요. 진단 결과는 확인 후 직접 저장해요.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={onStartCamera}>
          웹캠으로 촬영하기
        </Button>
        <Button variant="secondary" size="lg" onClick={onPickFile}>
          사진 업로드
        </Button>
      </div>
    </div>
  )
}
