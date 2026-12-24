import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import Pusher from 'pusher-js'
import { TRACKER_EVENT } from '../../server/tracker-contracts'
import { pusherSettings } from '../lib/config'
import { postSchema, type Post } from '../lib/schemas'

export type RealtimeStatus = 'unconfigured' | 'connecting' | 'live' | 'error'
export function usePusherDelta(setPosts: Dispatch<SetStateAction<Post[]>>, onTracker?: (payload: unknown) => void, onFeedResync?: () => void) {
  const [status, setStatus] = useState<RealtimeStatus>(pusherSettings ? 'connecting' : 'unconfigured')
  useEffect(() => {
    if (!pusherSettings) return
    const { key, cluster, channel: channelName, event } = pusherSettings
    let active = true
    let client: Pusher | undefined
    let channel: ReturnType<Pusher['subscribe']> | undefined
    const receive = (payload: unknown) => {
      if (!active) return
      const parsed = postSchema.safeParse(payload)
      if (!parsed.success) return
      setPosts((current) => current.some((post) => post._id === parsed.data._id) ? current : [parsed.data, ...current])
    }
    const receiveTracker = (payload: unknown) => { if (active) onTracker?.(payload) }
    const resync = (payload: unknown) => { if (active && payload && typeof payload === 'object' && 'reason' in payload && payload.reason === 'publisher-reconnected') onFeedResync?.() }
    const ready = () => { if (active) setStatus('live') }
    const failed = () => { if (active) setStatus('error') }
    const stateChanged = ({ current }: { current: string }) => {
      if (!active) return
      if (['failed', 'unavailable', 'disconnected'].includes(current)) setStatus('error')
      else if (current === 'connecting') setStatus('connecting')
    }
    // Skip the disposed first StrictMode lifetime before opening a real socket.
    queueMicrotask(() => {
      if (!active) return
      try {
        client = new Pusher(key, { cluster, forceTLS: true })
        channel = client.subscribe(channelName)
        channel.bind(event, receive)
        if (onFeedResync) channel.bind('feed-resync', resync)
        if (onTracker) channel.bind(TRACKER_EVENT, receiveTracker)
        channel.bind('pusher:subscription_succeeded', ready)
        channel.bind('pusher:subscription_error', failed)
        client.connection.bind('state_change', stateChanged)
        client.connection.bind('error', failed)
      } catch { failed() }
    })
    return () => {
      active = false
      channel?.unbind(event, receive)
      if (onFeedResync) channel?.unbind('feed-resync', resync)
      if (onTracker) channel?.unbind(TRACKER_EVENT, receiveTracker)
      channel?.unbind('pusher:subscription_succeeded', ready)
      channel?.unbind('pusher:subscription_error', failed)
      client?.connection.unbind('state_change', stateChanged)
      client?.connection.unbind('error', failed)
      client?.unsubscribe(channelName)
      client?.disconnect()
    }
  }, [setPosts, onTracker, onFeedResync])
  return status
}
