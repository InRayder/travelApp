/** iPhone 要在按下去的當下問能不能用動作感應，晚一點問就不算數 */
export let motion: Promise<unknown> = Promise.resolve()
export function askMotion() {
    const E = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined
    try { motion = Promise.resolve(E?.requestPermission?.()).catch(() => {}) } catch { /* 不用問的手機 */ }
}
export const hasCamera = () => !!navigator.mediaDevices?.getUserMedia
