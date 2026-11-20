import { useCallback, useEffect, useRef, useState } from 'react'
import { session } from '../../shared/auth/session'
import type { OutfitResponse } from '../outfit/types'
import { composeOutfitImage } from './garmentImage'
import { buildOutfitPrompt } from './tryOnPrompt'
import { TryOnSession, type TryOnEvent } from './signaling'

export type TryOnPhase =
  | 'idle'
  | 'insecure'
  | 'unsupported'
  | 'camera'
  /** 웹캠만 켠 미리보기. 착장 서버 연결 전 (S15P31A104-190) */
  | 'preview'
  | 'camera-denied'
  | 'connecting'
  | 'waiting'
  | 'live'
  | 'ended'
  | 'error'

export type TryOnState = {
  phase: TryOnPhase
  message: string
  queue: { position: number; size: number } | null
  seconds: number
  imageNotice: string
  /** 지금 세션에 적용된(set_image 보낸) 코디. 세션 끝나면 null */
  appliedId: number | null
  /** 코디 이미지 합성 중 — '코디 입기' 중복 클릭 방지 */
  applying: boolean
  localStream: MediaStream | null
  remoteTrack: MediaStreamTrack | null
  /** 오늘 횟수를 다 써서 BE 가 4429 로 닫았다. 새로고침 전까지 시작을 막는다 */
  dailyLimited: boolean
}

const idle: TryOnState = {
  phase: 'idle',
  message: '',
  queue: null,
  seconds: 0,
  imageNotice: '',
  appliedId: null,
  applying: false,
  localStream: null,
  remoteTrack: null,
  dailyLimited: false,
}

function cameraMessage(error: unknown) {
  if (
    error instanceof DOMException &&
    (error.name === 'NotAllowedError' || error.name === 'SecurityError')
  )
    return '카메라 권한이 꺼져 있어요. 브라우저 주소창의 권한 설정에서 허용해주세요.'
  if (error instanceof DOMException && error.name === 'NotFoundError')
    return '사용할 수 있는 카메라를 찾지 못했어요.'
  return '카메라를 켜지 못했어요.'
}

/** 착장 세션 한 번 = 연결 하나. 끝나면 [다시 시작] 이 새 연결을 만든다. 자동 재연결 없음 (#77) */
export function useTryOn() {
  const [state, setState] = useState<TryOnState>(idle)
  const sessionRef = useRef<TryOnSession | null>(null)
  const outfitRef = useRef<OutfitResponse | null>(null)
  /** [카메라 켜기] 로 켠, 아직 세션에 넘기지 않은 웹캠 */
  const streamRef = useRef<MediaStream | null>(null)
  /** 권한 프롬프트 대기 중 화면을 떠나거나 [끝내기] 를 누르면 세운다 */
  const cancelledRef = useRef(false)
  /** start() 가 최신 값을 보도록 state.dailyLimited 를 따라간다 */
  const dailyLimitedRef = useRef(false)

  const handleEvent = useCallback((event: TryOnEvent) => {
    // 부수효과는 setState 업데이터 밖에서 (StrictMode 가 업데이터를 두 번 부른다)
    if (event.type === 'status' && event.status === 'waiting') {
      // ready = 인증 완료. BE 가 인증 후 120초에 닫는다 (#80 · #105). 남은 시간은 표시하지 않는다
      setState((prev) => ({ ...prev, phase: 'waiting', message: '' }))
      return
    }
    if (event.type === 'status' && (event.status === 'ended' || event.status === 'error')) {
      if (event.limit === 'daily-limit') dailyLimitedRef.current = true
      sessionRef.current = null
      setState((prev) => ({
        ...prev,
        phase: event.status,
        message: event.detail ?? '',
        appliedId: null,
        applying: false,
        localStream: null,
        remoteTrack: null,
        dailyLimited: prev.dailyLimited || event.limit === 'daily-limit',
      }))
      return
    }
    setState((prev) => {
      switch (event.type) {
        case 'status':
          return { ...prev, phase: event.status, message: event.detail ?? '' }
        case 'remote-track':
          return { ...prev, remoteTrack: event.track }
        case 'queue':
          return { ...prev, queue: { position: event.position, size: event.size } }
        case 'tick':
          return { ...prev, seconds: event.seconds, queue: null }
        case 'image-ack':
          // 거절되면 적용 안 된 것 — [코디 입기] 를 다시 열어 같은 코디 재시도 허용
          return {
            ...prev,
            appliedId: event.ok ? prev.appliedId : null,
            imageNotice: event.ok ? '' : `코디 이미지를 적용하지 못했어요. ${event.error ?? ''}`,
          }
      }
    })
  }, [])

  const sendOutfit = useCallback(async (outfit: OutfitResponse) => {
    outfitRef.current = outfit
    const current = sessionRef.current
    if (!current) return
    setState((prev) => ({ ...prev, applying: true }))
    try {
      const image = await composeOutfitImage(outfit.clothesList)
      const prompt = buildOutfitPrompt(outfit.clothesList)
      // 합성하는 동안 세션이 끝났거나 다른 코디를 골랐으면 버린다
      if (sessionRef.current === current && outfitRef.current === outfit) {
        current.setImage(image, prompt)
        setState((prev) => ({ ...prev, appliedId: outfit.outfitId, applying: false }))
      }
    } catch {
      setState((prev) => ({
        ...prev,
        applying: false,
        imageNotice: '코디 이미지를 불러오지 못했어요. 다른 코디를 골라주세요.',
      }))
    }
  }, [])

  /** 카메라만 켠다 (미리보기). 착장 서버는 연결하지 않는다 — 위치를 잡는 동안 유료 세션 시간이 흐르지 않게 (S15P31A104-190) */
  const openCamera = useCallback(async (): Promise<MediaStream | null> => {
    if (streamRef.current) return streamRef.current
    if (!window.isSecureContext) {
      setState({
        ...idle,
        phase: 'insecure',
        message: 'https 주소에서만 웹캠 착장을 쓸 수 있어요.',
      })
      return null
    }
    const media = navigator.mediaDevices
    if (typeof media?.getUserMedia !== 'function') {
      setState({ ...idle, phase: 'unsupported', message: '이 브라우저에서는 웹캠을 쓸 수 없어요.' })
      return null
    }
    cancelledRef.current = false
    setState((prev) => ({ ...idle, phase: 'camera', dailyLimited: prev.dailyLimited }))
    let stream: MediaStream
    try {
      stream = await media.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
    } catch (error) {
      if (!cancelledRef.current)
        setState((prev) => ({
          ...idle,
          phase: 'camera-denied',
          message: cameraMessage(error),
          dailyLimited: prev.dailyLimited,
        }))
      return null
    }
    if (cancelledRef.current) {
      // 권한 대기 중 떠났거나 [끝내기]. 웹캠 끈다
      stream.getTracks().forEach((t) => t.stop())
      return null
    }
    streamRef.current = stream
    setState((prev) => ({ ...prev, phase: 'preview', localStream: stream }))
    return stream
  }, [])

  /** 켜 둔 웹캠(없으면 지금 켜서)으로 착장 서버에 연결하고 보는 코디를 입힌다. 여기서부터 Decart 과금 */
  const start = useCallback(
    async (outfit: OutfitResponse | null) => {
      if (sessionRef.current || dailyLimitedRef.current) return
      const accessToken = session.getSnapshot().accessToken
      if (!accessToken) {
        setState({ ...idle, phase: 'error', message: '다시 로그인해주세요.' })
        return
      }
      const stream = await openCamera()
      if (!stream || cancelledRef.current || sessionRef.current) return
      // 세션이 끝나면 signaling 이 웹캠 트랙을 끈다. 다음 [다시 시작] 은 새로 켠다
      streamRef.current = null
      const tryOn = new TryOnSession({ accessToken, stream, onEvent: handleEvent })
      sessionRef.current = tryOn
      setState((prev) => ({ ...prev, phase: 'connecting', localStream: stream }))
      tryOn.start()
      if (outfit) void sendOutfit(outfit)
    },
    [handleEvent, openCamera, sendOutfit],
  )

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  /** 세션 중이면 연결을 끝내고, 미리보기 중이면 웹캠만 끄고 처음으로 */
  const stop = useCallback(() => {
    cancelledRef.current = true
    if (sessionRef.current) sessionRef.current.stop()
    else {
      stopCamera()
      setState((prev) => ({ ...idle, dailyLimited: prev.dailyLimited }))
    }
  }, [stopCamera])

  // 화면을 떠나면 연결 · 웹캠 정리
  useEffect(
    () => () => {
      cancelledRef.current = true
      sessionRef.current?.stop()
      stopCamera()
    },
    [stopCamera],
  )

  return { state, openCamera, start, stop, sendOutfit }
}
