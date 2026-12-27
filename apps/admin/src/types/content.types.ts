export interface Post {
  id: string
  title: string
  tags: string
  body: string
  pinned: boolean
  published: boolean
}
export interface Release {
  id: string
  version: string
  added: string
  improved: string
  fixed: string
  removed: string
  published: boolean
}
