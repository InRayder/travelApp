import { computed, onMounted } from 'vue'
import { SCOPES } from '../../../shared/connector'
import { connectorState, loadConnector, wasLinked } from '../../services/connectorLink'

/** 這個帳號的 Claude 連好了沒，有沒有要用的權限（預設是做頁面）：none 沒連、old 連了但沒有那個權限、ready 可以直接在聊天說 */
export function useClaudeLink(scope = SCOPES.pages) {
  const linked = wasLinked()
  // 沒登入或沒網路就照這台裝置記得的，不擋畫面
  onMounted(() => { if (!connectorState.loaded) void loadConnector().catch(() => {}) })
  return computed<'none' | 'old' | 'ready'>(() => {
    if (!connectorState.loaded) return linked ? 'ready' : 'none'
    if (!connectorState.grants.length) return 'none'
    return connectorState.grants.some(g => g.scopes.includes(scope)) ? 'ready' : 'old'
  })
}
