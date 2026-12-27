/** 籤筒，viewBox 0 0 118 210；抽中的那支（TUBE_STICK）會自己升起來，所以分開畫在筒子後面 */
const stick = (x: number, y: number, r: number) =>
  `<g transform="rotate(${r} ${x} 80)"><path d="M${x - 4.5} 100V${y + 3}q0-3 4.500-3t4.500 3V100z" fill="#E9CF9A"/><path d="M${x + 1.5} 100V${y}q3 0 3 3V100z" fill="#D8B878"/><path d="M${x - 4.5} ${y + 14}V${y + 3}q0-3 4.500-3t4.500 3v11z" fill="#C2363B"/></g>`
export const TUBE_BACK = stick(32, 18, -7) + stick(46, 8, -3) + stick(72, 14, 4) + stick(86, 26, 8)
export const TUBE_STICK = stick(59, 10, 0)
export const TUBE_FRONT = '<path d="M16 74h86l-6 122q-1 8-9 8H31q-8 0-9-8z" fill="#B9793A"/><path d="M76 74h26l-6 122q-1 8-9 8H73z" fill="#99602A"/>'
  + '<path d="M19.500 172h79l-.9 13H20.400z" fill="#D39A55"/><rect x="12" y="66" width="94" height="14" rx="4" fill="#D39A55"/><path d="M78 66h24q4 0 4 4v6q0 4-4 4H78z" fill="#BE8543"/>'
  + '<rect x="40" y="92" width="38" height="70" rx="4" fill="#FFF8E6"/><g fill="none" stroke="#C2363B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M48 106h22M59 100v24M49 116q3 7-2 10M69 116q-2 6 3 10"/><path d="M48 136h22M48 145h22M59 131v25"/></g>'
