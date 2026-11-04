import { useRef, useState, type ChangeEvent } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import type { PersonalColor } from '../../../shared/types/personalColor'
import { useColorDiagnosis } from '../hooks/useColorDiagnosis'
import { CaptureGuide } from './CaptureGuide'
import { CapturePreview } from './CapturePreview'
import { WebcamCapture } from './WebcamCapture'
import { DiagnosisResult } from './DiagnosisResult'

export type PersonalColorDiagnosisProps = {
  onBack: () => void
  onConfirm: (personalColor: PersonalColor) => void
  confirming?: boolean
  confirmError?: string
  confirmLabel?: string
}

type CaptureView =
  | { name: 'guide' }
  | { name: 'camera' }
  | { name: 'preview'; image: Blob; source: 'camera' | 'upload' }

export function PersonalColorDiagnosis({
  onBack,
  onConfirm,
  confirming = false,
  confirmError = '',
  confirmLabel = '이 컬러로 저장하기',
}: PersonalColorDiagnosisProps) {
  const [view, setView] = useState<CaptureView>({ name: 'guide' })
  const [fileNotice, setFileNotice] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { phase, submit, reset } = useColorDiagnosis()

  function handlePickFile() {
    fileInputRef.current?.click()
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setFileNotice('이미지 파일만 올릴 수 있어요.')
      return
    }
    setFileNotice('')
    reset()
    setView({ name: 'preview', image: file, source: 'upload' })
  }

  function handleRetake() {
    reset()
    setView({ name: 'camera' })
  }

  function describeView() {
    if (phase.step === 'completed')
      return {
        heading: '진단이 끝났어요',
        description: '결과를 확인하고 마음에 들면 저장해주세요. 다시 진단할 수도 있어요.',
      }
    if (phase.step === 'failed' || phase.step === 'error')
      return {
        heading: '진단하지 못했어요',
        description: '아래 안내를 확인하고 다시 시도해주세요.',
      }
    if (phase.step === 'submitting' || phase.step === 'analyzing')
      return {
        heading: '사진을 분석하고 있어요',
        description: 'AI가 얼굴의 톤을 분석하고 있어요. 잠시만 기다려주세요.',
      }
    if (view.name === 'camera')
      return {
        heading: '정면을 보고 촬영해주세요',
        description: '얼굴이 화면 가운데에 오면 아래 버튼을 눌러 촬영해요.',
      }
    if (view.name === 'preview')
      return {
        heading: '이 사진으로 진단할까요?',
        description: '얼굴이 또렷하게 나왔는지 확인해주세요. 사진은 진단 후 바로 삭제돼요.',
      }
    return {
      heading: '퍼스널 컬러를 진단해요',
      description: '웹캠으로 얼굴을 촬영하면 AI가 나에게 어울리는 톤을 찾아드려요.',
    }
  }

  function renderBody() {
    if (phase.step === 'completed') {
      return (
        <DiagnosisResult
          personalColor={phase.personalColor}
          confidence={phase.confidence}
          confirmLabel={confirmLabel}
          confirming={confirming}
          confirmError={confirmError}
          onConfirm={() => onConfirm(phase.personalColor)}
          onRetry={handleRetake}
        />
      )
    }

    if (phase.step === 'failed' || phase.step === 'error') {
      const message = phase.step === 'failed' ? phase.reason : phase.message
      return (
        <div className="grid gap-6">
          <div className="border border-line bg-sunken p-6" role="alert">
            <p className="break-keep text-body-default text-fg">{message}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={handleRetake}>
              다시 촬영하기
            </Button>
            <Button variant="secondary" size="lg" onClick={handlePickFile}>
              다른 사진 업로드
            </Button>
            {phase.step === 'error' && view.name === 'preview' && (
              <Button variant="ghost" size="lg" onClick={() => void submit(view.image)}>
                같은 사진으로 다시 시도
              </Button>
            )}
          </div>
        </div>
      )
    }

    if (view.name === 'camera') {
      return (
        <div className="grid gap-6">
          <WebcamCapture
            onCapture={(image) => setView({ name: 'preview', image, source: 'camera' })}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="md" onClick={() => setView({ name: 'guide' })}>
              가이드 다시 보기
            </Button>
            <Button variant="ghost" size="md" onClick={handlePickFile}>
              사진 업로드로 대신하기
            </Button>
          </div>
        </div>
      )
    }

    if (view.name === 'preview') {
      return (
        <CapturePreview
          image={view.image}
          source={view.source}
          onSubmit={() => void submit(view.image)}
          onRetake={handleRetake}
          onPickFile={handlePickFile}
        />
      )
    }

    return (
      <CaptureGuide onStartCamera={() => setView({ name: 'camera' })} onPickFile={handlePickFile} />
    )
  }

  const { heading, description } = describeView()
  const diagnosing = phase.step === 'submitting' || phase.step === 'analyzing'
  const isBusy = confirming || diagnosing

  return (
    <main className="flex min-w-0 flex-col px-6 pt-8 pb-8 sm:px-10 lg:min-h-svh lg:px-14 lg:pt-12 lg:pb-10">
      <header>
        <p className="font-mono text-label-mono uppercase text-fg-accent">Personal color</p>
        <h1 className="mt-3 break-keep text-heading-page text-fg">{heading}</h1>
        <p className="mt-3 break-keep text-body-default text-fg-muted">{description}</p>
      </header>

      <div className="mt-8 flex flex-1 flex-col lg:mt-10">
        {fileNotice && (
          <p role="status" className="mb-4 text-body-small text-danger">
            {fileNotice}
          </p>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="진단용 사진 업로드"
          onChange={handleFileChange}
        />
        {renderBody()}
      </div>

      <footer className="mt-8 flex justify-start border-t border-line-subtle pt-6">
        <Button variant="secondary" size="md" onClick={onBack} disabled={isBusy}>
          이전 단계
        </Button>
      </footer>

      <Dialog
        open={diagnosing}
        onClose={handleRetake}
        title="진단 중입니다"
        actions={
          <Button variant="secondary" size="md" onClick={handleRetake}>
            취소하고 다시 촬영
          </Button>
        }
      >
        <div className="flex items-center gap-3" role="status" aria-live="polite">
          <span aria-hidden="true" className="flex gap-1.5">
            <span className="size-2 animate-dot-1 bg-fg-accent" />
            <span className="size-2 animate-dot-2 bg-fg-accent" />
            <span className="size-2 animate-dot-3 bg-fg-accent" />
          </span>
          <p>
            {phase.step === 'submitting'
              ? '사진을 안전하게 올리고 있어요.'
              : 'AI가 얼굴의 톤을 분석하고 있어요. 보통 금방 끝나요.'}
          </p>
        </div>
      </Dialog>
    </main>
  )
}
