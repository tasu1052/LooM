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
  /** 인증(ready) 후 남은 초. BE 가 60초에 닫는다 (#80 · S15P31A104-187) */
  remaining: number | null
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

const SESSION_SECONDS = 60
const idle: TryOnState = {
  phase: 'idle',
  message: '',
  queue: null,
  seconds: 0,
  remaining: null,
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
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const outfitRef = useRef<OutfitResponse | null>(null)
  /** 권한 프롬프트 대기 중 화면을 떠나거나 [끝내기] 를 누르면 세운다 */
  const cancelledRef = useRef(false)
  /** start() 가 최신 값을 보도록 state.dailyLimited 를 따라간다 */
  const dailyLimitedRef = useRef(false)

  const clearTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
  }

  const handleEvent = useCallback((event: TryOnEvent) => {
    // 부수효과는 setState 업데이터 밖에서 (StrictMode 가 업데이터를 두 번 부른다)
    if (event.type === 'status' && event.status === 'waiting') {
      // ready = 인증 완료. BE 의 60초는 인증 처리 시점부터라 Decart 연결 시간만큼 실제보다 늦게 표시된다. 안내용 추정치 (#80)
      clearTimer()
      timerRef.current = setInterval(
        () =>
          setState((s) =>
            s.remaining === null || s.remaining <= 0 ? s : { ...s, remaining: s.remaining - 1 },
          ),
        1000,
      )
      setState((prev) => ({ ...prev, phase: 'waiting', remaining: SESSION_SECONDS, message: '' }))
      return
    }
    if (event.type === 'status' && (event.status === 'ended' || event.status === 'error')) {
      if (event.limit === 'daily-limit') dailyLimitedRef.current = true
      clearTimer()
      sessionRef.current = null
      setState((prev) => ({
        ...prev,
        phase: event.status,
        message: event.detail ?? '',
        remaining: null,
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

  const start = useCallback(
    async (outfit: OutfitResponse | null) => {
      if (sessionRef.current || dailyLimitedRef.current) return
      if (!window.isSecureContext) {
        setState({
          ...idle,
          phase: 'insecure',
          message: 'https 주소에서만 웹캠 착장을 쓸 수 있어요.',
        })
        return
      }
      const media = navigator.mediaDevices
      if (typeof media?.getUserMedia !== 'function') {
        setState({
          ...idle,
          phase: 'unsupported',
          message: '이 브라우저에서는 웹캠을 쓸 수 없어요.',
        })
        return
      }
      const accessToken = session.getSnapshot().accessToken
      if (!accessToken) {
        setState({ ...idle, phase: 'error', message: '다시 로그인해주세요.' })
        return
      }
      cancelledRef.current = false
      setState({ ...idle, phase: 'camera' })
      let stream: MediaStream
      try {
        stream = await media.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } catch (error) {
        if (!cancelledRef.current)
          setState({ ...idle, phase: 'camera-denied', message: cameraMessage(error) })
        return
      }
      if (cancelledRef.current) {
        // 권한 대기 중 떠났다. 웹캠 끄고 연결 안 함 (Decart 세션은 유료)
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const tryOn = new TryOnSession({ accessToken, stream, onEvent: handleEvent })
      sessionRef.current = tryOn
      setState((prev) => ({ ...prev, localStream: stream }))
      tryOn.start()
      if (outfit) void sendOutfit(outfit)
    },
    [handleEvent, sendOutfit],
  )

  const stop = useCallback(() => {
    cancelledRef.current = true
    if (sessionRef.current) sessionRef.current.stop()
    else setState(idle)
  }, [])

  // 화면을 떠나면 연결 · 웹캠 정리
  useEffect(
    () => () => {
      cancelledRef.current = true
      clearTimer()
      sessionRef.current?.stop()
    },
    [],
  )

  return { state, start, stop, sendOutfit }
}
