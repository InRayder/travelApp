/** 網址放進 background-image：引號、反斜線先換掉，才不會提早結束 */
export const cssImage = (url: string) => `url("${url.replace(/["\\\n\r]/g, encodeURIComponent)}")`
