/**
 * 3D 模擬器的相機位置資料（不依賴 three，可以在一般頁面使用）
 * - 景別：只改距離＋焦段（fov 為直式畫面的垂直視角）
 * - 角度：只改相機高度
 */
import type { VlogMove } from '../../stores/trip'

export type SimSubject = 'person' | 'land'
export type PoseKind = 'size' | 'angle'
export interface PosePlacement { d: number; y: number; ly: number; fov: number }

export const POSES: Record<PoseKind, Record<SimSubject, Record<string, PosePlacement>>> = {
    size: {
        person: { ELS: { d: 22, y: 1.6, ly: 1, fov: 80 }, LS: { d: 3.2, y: 1.5, ly: 0.95, fov: 64 }, MS: { d: 1.15, y: 1.5, ly: 1.2, fov: 64 }, CU: { d: 1, y: 1.5, ly: 1.4, fov: 42 }, ECU: { d: 0.6, y: 1.52, ly: 1.5, fov: 34 } },
        land: { ELS: { d: 60, y: 1.6, ly: 8, fov: 80 }, LS: { d: 18, y: 1.6, ly: 7, fov: 64 }, MS: { d: 22, y: 1.6, ly: 9.5, fov: 30 }, CU: { d: 18, y: 1.6, ly: 10.5, fov: 22 }, ECU: { d: 18, y: 1.6, ly: 12.6, fov: 9 } },
    },
    angle: {
        person: { eye: { d: 3.2, y: 1.5, ly: 1.25, fov: 64 }, low: { d: 2.8, y: 0.45, ly: 1.3, fov: 64 }, high: { d: 2.6, y: 4.6, ly: 0.9, fov: 64 }, ground: { d: 1.8, y: 0.12, ly: 0.85, fov: 64 } },
        land: { eye: { d: 22, y: 1.6, ly: 7, fov: 64 }, low: { d: 12, y: 0.4, ly: 9, fov: 64 }, high: { d: 26, y: 32, ly: 3, fov: 64 }, ground: { d: 7, y: 0.12, ly: 5, fov: 64 } },
    },
}

export const POSE_INFO: Record<PoseKind, Record<string, [string, string]>> = {
    size: { ELS: ['大遠景', '0.5x 超廣角，退到很遠'], LS: ['遠景', '1x，拉開距離'], MS: ['中景', '人：1x 走近／景：2x'], CU: ['特寫', '人：2x 靠近臉／景：5x 長焦'], ECU: ['大特寫', '人：5x／景：10x 長焦只拍局部'] },
    angle: { eye: ['平視', '相機和眼睛同高'], low: ['仰角', '蹲低往上拍'], high: ['俯角', '舉高往下拍（或用無人機）'], ground: ['低角度', '手機貼近地面'] },
}

/** 每種運鏡在「拍人／拍風景」下，相機和主體之間的關係 */
export const MOVE_CAPTION: Record<SimSubject, Record<VlogMove, string>> = {
    person: {
        static: '相機不動，人從左走到右 → 畫面裡的人在移動，背景完全不動',
        pan: '相機原地轉身跟著人 → 人一直在畫面中間，背景往反方向掃過',
        tilt: '相機原地由下往上 → 先看到人，再揭露後面的塔',
        dolly: '相機往人走近 → 人越來越大，紅色前景柱子快速往兩邊滑出（視差）',
        orbit: '相機繞著人走半圈 → 人留在中間，背景的塔和樹往反方向轉',
        whip: '相機急速甩向右邊 → 畫面糊掉，接下一顆鏡頭',
        pov: '相機就是你的眼睛 → 跟在同伴後面往前走，畫面微微晃動',
    },
    land: {
        static: '相機不動，讓景物說話 → 只有路人走過，適合空鏡',
        pan: '相機原地從左轉到右 → 慢慢展示整片風景',
        tilt: '相機原地由下往上 → 從地面慢慢揭露塔頂',
        dolly: '相機往塔前進 → 塔越來越大，近處的柱子和樹往兩邊滑出',
        orbit: '相機繞著塔走 → 塔留在中間，遠山和樹交錯移動，非常立體',
        whip: '相機急速甩向右邊 → 畫面糊掉，接下一顆鏡頭',
        pov: '相機就是你的眼睛 → 沿著參道往前走',
    },
}
