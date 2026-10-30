import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { useToast } from '../../../shared/ui/toastContext'
import { deleteOutfit, getOutfit } from '../api'
import { tryOnPath } from '../paths'
import type { OutfitResponse } from '../types'
import { ClothesStack } from './ClothesStack'

/** OUTFIT-03 상세 + [입어보기] → 착장 · [삭제] OUTFIT-05. 수정은 삭제 후 재생성 (#63) */
export function OutfitDetail({ outfitId }: { outfitId: number }) {
  const navigate = useNavigate()
  const showToast = useToast()
  const [outfit, setOutfit] = useState<OutfitResponse | null>(null)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    getOutfit(outfitId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setOutfit(result)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(
          err instanceof ApiError && err.status === 404
            ? '없거나 이미 지워진 코디예요.'
            : getErrorMessage(err, '코디를 불러오지 못했어요.'),
        )
      })
    return () => controller.abort()
  }, [outfitId])

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteOutfit(outfitId)
      showToast({ message: '코디를 지웠어요' })
      navigate('/outfits', { replace: true })
    } catch (err) {
      setDeleting(false)
      setConfirming(false)
      showToast({
        message:
          err instanceof ApiError && err.status === 404
            ? '이미 지워진 코디예요'
            : getErrorMessage(err, '코디를 지우지 못했어요.'),
      })
    }
  }

  if (error)
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="text-body-small text-danger">
          {error}
        </p>
        <Link to="/outfits" className="text-ui-link text-fg">
          코디 목록으로
        </Link>
      </div>
    )
  if (!outfit)
    return (
      <p role="status" className="text-body-small text-fg-muted">
        코디를 불러오고 있어요.
      </p>
    )
  const hasUnavailable = Object.values(outfit.clothesList).some((c) => c && !c.available)
  return (
    <section className="flex flex-col gap-8">
      <div>
        <p className="font-mono text-label-mono uppercase text-fg-accent">
          Outfit {outfit.outfitId}
          {outfit.closetOutfitId !== null && <span className="ml-2 text-fg-muted">· 세트에서</span>}
        </p>
        <p className="mt-2 text-body-small text-fg-muted">
          {new Date(outfit.createdAt).toLocaleDateString('ko-KR')} 만듦 · 바꾸려면 지우고 다시
          만들어주세요
        </p>
      </div>
      <ClothesStack clothesList={outfit.clothesList} size="lg" className="max-w-100" />
      {hasUnavailable && (
        <p role="status" className="text-body-small text-fg-muted">
          판매 종료된 단품이 있어요. 입어보기에서 빠질 수 있어요.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Link to={tryOnPath(outfit.outfitId)} className="no-underline">
          <Button>입어보기</Button>
        </Link>
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          삭제
        </Button>
        <Link to="/outfits" className="self-center text-ui-link text-fg-muted">
          목록으로
        </Link>
      </div>
      <Dialog
        open={confirming}
        onClose={() => !deleting && setConfirming(false)}
        title="이 코디를 지울까요?"
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => setConfirming(false)}
              disabled={deleting}
            >
              취소
            </Button>
            <Button size="md" onClick={handleDelete} disabled={deleting}>
              지우기
            </Button>
          </>
        }
      >
        옷장의 단벌과 세트는 그대로 남아요.
      </Dialog>
    </section>
  )
}
