export const MCP_PATH: string
export const SCOPES: { read: string; propose: string }
export const ALL_SCOPES: string[]

export type ClientKind = 'claude' | 'code' | 'chatgpt' | 'grok' | 'grokbot'
export const APP_NAMES: Record<ClientKind, string>
export function clientKind(clientId: unknown, redirectUri: unknown): ClientKind | null

export function registerClient(redirectUris: unknown): { client_id: string; client_name: string; redirect_uris: string[] } | null

export interface AuthRequest {
    kind: ClientKind
    resource: string
    clientId: string
    redirectUri: string
    state: string
    challenge: string
    scopes: string[]
    error?: undefined
}
export function readAuthRequest(q: Record<string, unknown>, origin: string): AuthRequest | { error: string }
export function callbackUrl(req: Pick<AuthRequest, 'redirectUri' | 'state'>, origin: string, params: Record<string, string>): string
