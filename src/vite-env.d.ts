/// <reference types="vite/client" />

declare module '*.vue' {
    import type { DefineComponent } from 'vue'
    const component: DefineComponent<{}, {}, any>
    export default component
}

/** 建置資訊（vite.config.ts define）：預覽版時 App 標示「測試版」與分支、commit */
declare const __BUILD_INFO__: { preview: boolean; branch: string; sha: string }

/** 壓縮版沒有附型別，內容和主套件一樣 */
declare module 'pdfjs-dist/legacy/build/pdf.min.mjs' {
    export * from 'pdfjs-dist'
}
