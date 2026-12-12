// The stand-alone edition creates Blob URLs for every illustration before startup.
export const offline = !!globalThis.skyArt
export const art = id => (offline ? globalThis.skyArt[id] : '/art/' + id + '.webp')
