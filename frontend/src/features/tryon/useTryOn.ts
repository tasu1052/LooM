import { useCallback, useEffect, useRef, useState } from 'react'
import { session } from '../../shared/auth/session'
import type { OutfitResponse } from '../outfit/types'
import { composeOutfitImage } from './garmentImage'
import { buildOutfitPrompt } from './tryOnPrompt'
import { TryOnSession, type TryOnEvent } from './signaling'

/** 착장 세션 단계. 카메라 상태는 `camera` 로 따로 본다 */
export type TryOnPhase =
  | 'idle'
  | 'insecure'
  | 'unsupported'
  | 'camera-denied'
  | 'connecting'
  | 'waiting'
  | 'live'
  | 'ended'
  | 'error'

export type CameraStatus = 'off' | 'starting' | 'on'

export type TryOnState = {
  phase: TryOnPhase
  /** 카메라는 착장과 따로 켜고 끈다. 끄면 진행 중인 착장도 끝난다 */
  camera: CameraStatus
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
  camera: 'off',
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

/**
 * 카메라와 착장 세션을 따로 다룬다. 카메라를 먼저 켜서 위치를 잡고, 착장은 그 영상으로 시작한다.
 * 착장 세션 한 번 = 연결 하나. 끝나도 카메라는 켜 둔 채 [다시 시작] 이 새 연결을 만든다. 자동 재연결 없음 (#77)
 */
export function useTryOn() {
  const [state, setState] = useState<TryOnState>(idle)
  const sessionRef = useRef<TryOnSession | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const outfitRef = useRef<OutfitResponse | null>(null)
  /** 카메라 요청 번호. 권한 대기 중 끄거나 화면을 떠나면 올려서 늦게 온 스트림을 버린다 */
  const cameraRequestRef = useRef(0)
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
      // 카메라는 그대로 둔다. 미리보기로 돌아가 바로 다시 시작할 수 있다
      setState((prev) => ({
        ...prev,
        phase: event.status,
        message: event.detail ?? '',
        queue: null,
        appliedId: null,
        applying: false,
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

  const cameraOn = useCallback(async () => {
    if (streamRef.current) return
    if (!window.isSecureContext) {
      setState((prev) => ({
        ...prev,
        phase: 'insecure',
        message: 'https 주소에서만 웹캠 착장을 쓸 수 있어요.',
      }))
      return
    }
    const media = navigator.mediaDevices
    if (typeof media?.getUserMedia !== 'function') {
      setState((prev) => ({
        ...prev,
        phase: 'unsupported',
        message: '이 브라우저에서는 웹캠을 쓸 수 없어요.',
      }))
      return
    }
    const request = ++cameraRequestRef.current
    setState((prev) => ({
      ...prev,
      camera: 'starting',
      phase: prev.phase === 'camera-denied' ? 'idle' : prev.phase,
      message: prev.phase === 'camera-denied' ? '' : prev.message,
    }))
    let stream: MediaStream
    try {
      stream = await media.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
    } catch (error) {
      if (request === cameraRequestRef.current)
        setState((prev) => ({
          ...prev,
          camera: 'off',
          phase: 'camera-denied',
          message: cameraMessage(error),
        }))
      return
    }
    if (request !== cameraRequestRef.current) {
      // 권한 대기 중 껐거나 화면을 떠났다
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    streamRef.current = stream
    setState((prev) => ({ ...prev, camera: 'on', localStream: stream }))
  }, [])

  const cameraOff = useCallback(() => {
    cameraRequestRef.current += 1
    // 영상이 없으면 착장도 의미가 없다 — 진행 중인 세션을 같이 끝낸다
    sessionRef.current?.stop()
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setState((prev) => ({ ...prev, camera: 'off', localStream: null }))
  }, [])

  const start = useCallback(
    (outfit: OutfitResponse | null) => {
      const stream = streamRef.current
      if (!stream || sessionRef.current || dailyLimitedRef.current) return
      const accessToken = session.getSnapshot().accessToken
      if (!accessToken) {
        setState((prev) => ({ ...prev, phase: 'error', message: '다시 로그인해주세요.' }))
        return
      }
      const tryOn = new TryOnSession({ accessToken, stream, onEvent: handleEvent })
      sessionRef.current = tryOn
      setState((prev) => ({
        ...prev,
        message: '',
        queue: null,
        seconds: 0,
        imageNotice: '',
        appliedId: null,
        remoteTrack: null,
      }))
      tryOn.start()
      if (outfit) void sendOutfit(outfit)
    },
    [handleEvent, sendOutfit],
  )

  /** 착장만 끝낸다. 카메라는 켜 둔다 */
  const stop = useCallback(() => {
    sessionRef.current?.stop()
  }, [])

  // 화면을 떠나면 연결 · 웹캠 정리
  useEffect(
    () => () => {
      cameraRequestRef.current += 1
      sessionRef.current?.stop()
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    },
    [],
  )

  return { state, cameraOn, cameraOff, start, stop, sendOutfit }
}
