'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Lang } from './i18n'

export type PushStatus = 'loading' | 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on' | 'busy' | 'error'

function base64ToBytes(base64: string) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(padded)
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

function isIosBrowserTab() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
  return ios && !standalone
}

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function saveSubscription(sub: PushSubscription, lang: Lang, impacts: string[]) {
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON(), lang, impacts }),
  })
  if (!res.ok) throw new Error('subscribe failed')
}

export function usePush(lang: Lang, impacts: string[]) {
  const [status, setStatus] = useState<PushStatus>('loading')
  const subRef = useRef<PushSubscription | null>(null)
  const impactsKey = impacts.join(',')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!supported()) return setStatus(isIosBrowserTab() ? 'ios-install' : 'unsupported')
      if (Notification.permission === 'denied') return setStatus('denied')
      const reg = await navigator.serviceWorker.register('/sw.js')
      const sub = await reg.pushManager.getSubscription()
      if (cancelled) return
      subRef.current = sub
      setStatus(sub ? 'on' : 'off')
    })().catch(() => !cancelled && setStatus('error'))
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (status === 'on' && subRef.current) saveSubscription(subRef.current, lang, impactsKey.split(',')).catch(() => {})
  }, [status, lang, impactsKey])

  const enable = useCallback(async () => {
    setStatus('busy')
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') return setStatus(perm === 'denied' ? 'denied' : 'off')
      const reg = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      const keyRes = await fetch('/api/push/key')
      if (!keyRes.ok) throw new Error('no key')
      const { publicKey } = (await keyRes.json()) as { publicKey: string }
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) }))
      await saveSubscription(sub, lang, impactsKey.split(','))
      subRef.current = sub
      setStatus('on')
    } catch (error) {
      console.log('[v0] Push enable failed:', (error as Error).message)
      setStatus('error')
    }
  }, [lang, impactsKey])

  const disable = useCallback(async () => {
    setStatus('busy')
    const sub = subRef.current
    subRef.current = null
    if (sub) {
      await fetch('/api/push/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }).catch(() => {})
      await sub.unsubscribe().catch(() => {})
    }
    setStatus('off')
  }, [])

  const test = useCallback(async () => {
    const sub = subRef.current
    if (!sub) return false
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    })
    return res.ok
  }, [])

  return { status, enable, disable, test }
}
