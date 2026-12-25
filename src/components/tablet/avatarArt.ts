/** 左上角阿琵頭像的背景小圖，站在阿琵後面的右下角。座標 56x56，底部 y=56 貼地；線條要粗、形狀要少，實際只有約 16px 大 */
import type { HeroScene } from '../../utils/heroScene'

const W = '#FFFDF6', K = '#2E2C29', R = '#D64045', Y = '#E6B422', B = '#7B4A3A'

export const AVATAR_PLACES: Record<HeroScene, string> = {
    shrine: `<path d="M12 14v42M44 14v42" stroke="${R}" stroke-width="7"/><path d="M8 26h40" stroke="${R}" stroke-width="6"/><path d="M0 6c18 5 38 5 56 0l-3 11H3z" fill="${R}"/>`,
    oldtown: `<path d="M16 14h24v42H16z" fill="#F3E3C3"/><path d="M28 0l22 16H6zM28 16l26 16H2zM28 32l28 15H0z" fill="${B}"/><path d="M23 47h10v9H23z" fill="${K}"/>`,
    church: `<path d="M14 28h28v28H14z" fill="${W}"/><path d="M28 12l18 20H10z" fill="#5E7FA3"/><path d="M28 0v14M21 6h14" stroke="${B}" stroke-width="4"/><path d="M22 56V44a6 6 0 0 1 12 0v12z" fill="${B}"/>`,
    castle: `<path d="M4 42h48l4 14H0z" fill="#8C8577"/><path d="M8 26h40v18H8zM15 8h26v14H15z" fill="${W}"/><path d="M2 30l9-12h34l9 12zM8 11L28-6l20 17z" fill="#3E5A63"/><path d="M16 34h6v6h-6zM34 34h6v6h-6z" fill="${K}"/>`,
    museum: `<path d="M2 20L28 2l26 18z" fill="${W}"/><path d="M4 22h48v28H4z" fill="#D9C9A3"/><path d="M12 24v24M28 24v24M44 24v24" stroke="${W}" stroke-width="7"/><path d="M0 48h56v8H0z" fill="${W}"/>`,
    aquarium: `<rect y="2" width="56" height="54" rx="12" fill="#2E7DA6"/><path d="M8 30c10-16 26-14 34-2l9-9v23l-9-9c-8 12-24 13-34-3z" fill="${Y}"/><circle cx="18" cy="27" r="3.5" fill="${K}"/><circle cx="14" cy="12" r="3" fill="#CFE6EE"/><circle cx="23" cy="9" r="2" fill="#CFE6EE"/>`,
    zoo: `<circle cx="10" cy="14" r="10" fill="${K}"/><circle cx="46" cy="14" r="10" fill="${K}"/><ellipse cx="28" cy="32" rx="27" ry="24" fill="${W}"/><ellipse cx="17" cy="30" rx="7" ry="9" fill="${K}" transform="rotate(28 17 30)"/><ellipse cx="39" cy="30" rx="7" ry="9" fill="${K}" transform="rotate(-28 39 30)"/><circle cx="18" cy="29" r="2.5" fill="${W}"/><circle cx="38" cy="29" r="2.5" fill="${W}"/><path d="M23 41h10l-5 6z" fill="${K}"/>`,
    park: `<path d="M28 24L12 56M28 24l16 32" stroke="${K}" stroke-width="5"/><circle cx="28" cy="22" r="24" fill="none" stroke="${W}" stroke-width="5"/><path d="M28-2v48M4 22h48M11 5l34 34M45 5L11 39" stroke="${W}" stroke-width="2.5"/><circle cx="28" cy="-2" r="6" fill="${R}"/><circle cx="52" cy="22" r="6" fill="${Y}"/><circle cx="28" cy="46" r="6" fill="#2E7DA6"/><circle cx="4" cy="22" r="6" fill="#8FA177"/>`,
    food: `<path d="M18 16c-6-7 6-10 0-18M34 16c-6-7 6-10 0-18" fill="none" stroke="${W}" stroke-width="4" stroke-linecap="round"/><path d="M4 26c8-9 40-9 48 0z" fill="${Y}"/><circle cx="36" cy="22" r="6" fill="${W}"/><circle cx="36" cy="22" r="3" fill="#F2A08C"/><path d="M0 25h56c0 15-10 25-18 27v4H18v-4C10 50 0 40 0 25z" fill="${R}"/><path d="M7 34h42" stroke="${W}" stroke-width="3"/>`,
    shop: `<path d="M18 20v-8a10 10 0 0 1 20 0v8" fill="none" stroke="${K}" stroke-width="5"/><path d="M6 16h44l4 40H2z" fill="${R}"/><path d="M28 46l-11-11a6.500 6.500 0 0 1 11-7 6.500 6.500 0 0 1 11 7z" fill="${W}"/>`,
    view: `<path d="M0 30h14v26H0zM43 24h13v32H43z" fill="#7E97A8"/><path d="M28 0l13 56h-8l-5-20-5 20h-8z" fill="${R}"/><path d="M18 16h20v8H18z" fill="${W}"/>`,
    garden: `<path d="M28 26v30M28 44l12-10" stroke="${B}" stroke-width="6" stroke-linecap="round"/><circle cx="14" cy="22" r="14" fill="#F2A8B4"/><circle cx="42" cy="22" r="14" fill="#F2A8B4"/><circle cx="28" cy="10" r="16" fill="#F7C3CB"/>`,
    mountain: `<path d="M-6 56L22 4h12l28 52z" fill="#4F7A8C"/><path d="M12 23L22 4h12l10 19-8-5-8 8-8-8z" fill="${W}"/>`,
    onsen: `<path d="M14 22c-7-8 7-12 0-22M28 20c-7-8 7-14 0-26M42 22c-7-8 7-12 0-22" fill="none" stroke="${W}" stroke-width="5" stroke-linecap="round"/><path d="M2 30h52l-4 26H6z" fill="${B}"/><ellipse cx="28" cy="30" rx="26" ry="6" fill="#8FD0D8"/><path d="M5 44h46" stroke="${Y}" stroke-width="4"/>`,
    sea: `<path d="M-6 56C0 26 18 8 38 12c12 3 17 13 12 21-4-7-13-8-17-1-4 8 2 18 16 24z" fill="#2E7DA6"/><path d="M8 32C15 17 27 9 38 12c12 3 17 13 12 21-3-9-14-15-24-11-7 2-13 6-18 10z" fill="${W}"/>`,
    train: `<path d="M8 56l-6 0M54 56h-6" stroke="${K}" stroke-width="4"/><path d="M4 14C4 4 14 0 28 0s24 4 24 14v36H4z" fill="${W}"/><path d="M4 34h48v10H4z" fill="${R}"/><rect x="10" y="10" width="36" height="18" rx="4" fill="${K}"/><circle cx="13" cy="39" r="3.500" fill="${Y}"/><circle cx="43" cy="39" r="3.500" fill="${Y}"/><path d="M8 50h40v5H8z" fill="${K}"/>`,
    flight: `<g transform="rotate(-24 28 26)"><path d="M-2 14h9l8 9h29c8 0 13 3 13 7s-5 6-13 6H12C4 36 0 30-2 14z" fill="${W}"/><path d="M20 28h16L22 48h-9z" fill="${R}"/><path d="M-2 14h9l8 9H1z" fill="${R}"/><circle cx="45" cy="28" r="2.500" fill="${K}"/><circle cx="37" cy="28" r="2.500" fill="${K}"/></g>`,
    night: `<path d="M6 4h44v52H6z" fill="${W}"/><path d="M2 0h52v8H2z" fill="${B}"/><path d="M13 14h9v9h-9zM34 14h9v9h-9zM13 29h9v9h-9zM34 29h9v9h-9z" fill="${Y}"/><path d="M22 43h12v13H22z" fill="${B}"/>`,
}
