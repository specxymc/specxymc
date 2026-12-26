export interface Message {
  author: string
  created: string
  body: string
  internal: boolean
}
export interface Ticket {
  id: string
  username: string
  email: string
  subject: string
  category: string
  priority: 'Low' | 'Normal' | 'High' | 'Urgent'
  status: 'Open' | 'Waiting' | 'Closed'
  assignee: string
  messages: Message[]
}
export interface Appeal {
  id: string
  username: string
  email: string
  punishmentId: string
  context: string
  statement: string
  evidence: string
  status: 'Pending' | 'Approved' | 'Denied' | 'Info requested'
  reply: string
}
