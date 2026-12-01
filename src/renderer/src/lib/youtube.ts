import { YouTubeVideo } from './types'

export function playlistId(urlOrId: string): string | null {
  const s = urlOrId.trim()
  if (!s) return null
  const fromUrl = s.match(/[?&]list=([A-Za-z0-9_-]+)/)
  if (fromUrl) return fromUrl[1]
  return /^[A-Za-z0-9_-]{10,}$/.test(s) ? s : null
}

export function embedUrl(listId: string, videoId?: string): string {
  const params = new URLSearchParams({
    list: listId,
    rel: '0',
    modestbranding: '1',
    color: 'white'
  })
  return videoId
    ? `https://www.youtube.com/embed/${videoId}?${params}`
    : `https://www.youtube.com/embed/videoseries?${params}`
}

interface PlaylistItemsResponse {
  nextPageToken?: string
  items: {
    snippet: {
      title: string
      resourceId: { videoId: string }
      thumbnails?: Record<string, { url: string }>
    }
  }[]
  error?: { message: string }
}

/** Lists every video in the playlist with the YouTube Data API (needs a free API key). */
export async function fetchPlaylist(listId: string, apiKey: string): Promise<YouTubeVideo[]> {
  const videos: YouTubeVideo[] = []
  let pageToken = ''
  for (let page = 0; page < 20; page++) {
    const params = new URLSearchParams({
      part: 'snippet',
      maxResults: '50',
      playlistId: listId,
      key: apiKey
    })
    if (pageToken) params.set('pageToken', pageToken)
    const res = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${params}`)
    const body = (await res.json()) as PlaylistItemsResponse
    if (!res.ok) throw new Error(body.error?.message ?? `YouTube returned ${res.status}`)
    for (const it of body.items) {
      const thumbs = it.snippet.thumbnails ?? {}
      const thumb = thumbs.medium?.url ?? thumbs.default?.url ?? ''
      if (it.snippet.title === 'Private video' || it.snippet.title === 'Deleted video') continue
      videos.push({ id: it.snippet.resourceId.videoId, title: it.snippet.title, thumb })
    }
    if (!body.nextPageToken) break
    pageToken = body.nextPageToken
  }
  return videos
}
