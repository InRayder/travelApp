/** 分享影片的舞台：?film=play|memory|intro，render.cjs 一格一格定住、截圖。 */
import '../../src/style.css'
import '../../src/components/intro/intro.css'
import '../../src/components/mascot/mascot.css'
import '@fontsource/huninn/400.css'
import { makeFilm } from '../../src/components/intro/film'
import { SCENES, lengthOf } from '../../src/components/intro/films'
import { SHARE } from './scenes'

const id = new URLSearchParams(location.search).get('film') || 'play'
const list = id === 'intro' ? SCENES : SHARE[id]!
const root = document.getElementById('stage')!
root.style.cssText = '--cx:50%;--cy:72%'
const film = makeFilm(root, list)
void document.fonts.ready.then(() => Object.assign(window, { film, total: lengthOf(list), list: list.map(s => ({ id: s.id, t: s.t, d: s.d, key: s.key })) }))
