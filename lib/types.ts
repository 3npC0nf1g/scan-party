export type CheckInMethod = 'qr' | 'guest_page' | 'interac' | 'other'

// Options offered in the manual check-in sheet. 'guest_page' is no longer offered,
// but stays in the type so older check-ins still display with a label.
export const CHECK_IN_METHODS: CheckInMethod[] = ['qr', 'interac', 'other']

/** What helpers (scanner PIN) can see. Never includes tokens. */
export interface StaffGuest {
  id: string
  name: string
  note: string | null
  checked_in_at: string | null
  checked_in_by: string | null
  checked_in_method: CheckInMethod | null
  checked_in_note: string | null
  paid: boolean
  amount: number | null
  paid_at: string | null
  paid_by: string | null
}

/** Admin also gets the token (for "Copy link"). */
export interface AdminGuest extends StaffGuest {
  token: string
  created_at: string
}

export interface PublicSettings {
  party_name: string
  party_date: string
  guest_message: string
  payments_enabled: boolean
  default_amount: number | null
}

export interface StaffState {
  settings: PublicSettings
  topic: string
  isAdmin: boolean
  guests: StaffGuest[]
}

export interface AdminState {
  settings: PublicSettings & { scanner_code: string }
  topic: string
  guests: AdminGuest[]
  events: GuestEvent[]
}

export interface GuestEvent {
  at: string
  action: string
  actor: string
  method: string | null
  note: string | null
  guest_name: string
}

export interface CheckInResult {
  result: 'ok' | 'already' | 'not_found'
  id?: string
  name?: string
  note?: string | null
  checked_in_at?: string
  checked_in_by?: string
  checked_in_method?: CheckInMethod
  paid?: boolean
}

export interface GuestPublic {
  party_name: string
  party_date: string
  guest_message: string
  found: boolean
  name: string | null
  note: string | null
  checked_in_at: string | null
}
