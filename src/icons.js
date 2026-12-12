const paths = {
  mark: '<path d="M11 0h2v6h-2ZM0 11h6v2H0Zm18 0h6v2h-6Zm-7 7h2v6h-2ZM4 4l5 3-2 2ZM20 4l-3 5-2-2ZM4 20l3-5 2 2ZM20 20l-5-3 2-2Z"/><circle cx="12" cy="12" r="4"/>',
  snow: '<g stroke="currentColor" stroke-width="2"><path d="M12 0v24M2 6l20 12M2 18 22 6M8 2l4 4 4-4M8 22l4-4 4 4M2 10l5-1-1-5M22 14l-5 1 1 5M2 14l5 1-1 5M22 10l-5-1 1-5"/></g>',
  music: '<path d="M0 9h3v6H0Zm5-4h3v14H5Zm5-4h4v22h-4Zm6 5h3v12h-3Zm5 3h3v6h-3Z"/>',
  heart: '<path d="M12 22 3 13Q-2 7 3 3q5-3 9 2 4-5 9-2 5 4 0 10Z"/>',
  play: '<path d="M5 2.7Q5 1.5 6.2 2L21 11.2q1 .8 0 1.6L6.2 22q-1.2.5-1.2-.7Z"/>',
  people:
    '<circle cx="12" cy="6" r="4.2"/><path d="M4.7 21v-3.3a7.3 6.4 0 0 1 14.6 0V21ZM17.2 10a6 6 0 0 0 .7-6 3.4 3.4 0 1 1-.7 6M6.8 10a6 6 0 0 1-.7-6 3.4 3.4 0 1 0 .7 6M0 19v-3a5 5 0 0 1 5-4.5Q2.6 14 3 19ZM24 19v-3a5 5 0 0 0-5-4.5q2.4 2.5 2 7.5Z"/>',
  trophy:
    '<path fill-rule="evenodd" d="M5 2h14v2h5q0 9-7 9-1 2-3.5 2.5V19H18v3H6v-3h4.5v-3.5Q8 15 7 13 0 13 0 4h5ZM2.5 6.3q.4 4 3.6 4.3L5.2 6.3ZM21.5 6.3q-.4 4-3.6 4.3l.9-4.3Z"/>',
  target:
    '<g fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="8.5"/><path d="M12 0v6m0 12v6M0 12h6m12 0h6"/></g><circle cx="12" cy="12" r="3"/>',
  gear: '<path fill-rule="evenodd" d="M10 .6h4l.9 2.7 2.1.9 2.6-1.1 2.8 3-1.2 2.4.8 2.1 2 .7v3.3l-2.7.8-1 2.1.8 2.2-2.8 2.4-2.5-1.3-1.7.7-.6 2.1H10l-.8-2.4-2-.8-2.3 1.1-2.6-2.7 1.1-2.5-.8-2.1L0 13.4V10l2.7-.9.9-2.2-1-2.2L5.4 2l2.5 1.5 1.5-.6ZM12 7a5 5 0 1 0 .01 10A5 5 0 0 0 12 7"/>',
  sound:
    '<path d="M1 8h4l6-5v18l-6-5H1Z"/><path d="M14 7q6 5 0 10m3-13q10 8 0 16" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  mute: '<path d="M1 8h4l6-5v18l-6-5H1Zm13 1 1.6-1.6L19 10.6l3.3-3.2L24 9l-3.3 3 3.3 3.2-1.7 1.6-3.3-3.2-3.4 3.2L14 15l3.3-3Z"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6" fill="none" stroke="currentColor" stroke-width="2.5"/>',
  down: '<path d="M3 7l9 9 9-9" fill="none" stroke="currentColor" stroke-width="3"/>',
  next: '<path d="m8 3 9 9-9 9" fill="none" stroke="currentColor" stroke-width="3"/>',
  prev: '<path d="m16 3-9 9 9 9" fill="none" stroke="currentColor" stroke-width="3"/>',
  go: '<path d="m1 3h5l7 9-7 9H1l7-9Zm10 0h5l7 9-7 9h-5l7-9Z"/>',
  close: '<path d="m4 4 16 16M20 4 4 20" stroke="currentColor" stroke-width="2.6"/>',
  map: '<path fill-rule="evenodd" d="M3.2 9a8.8 8.8 0 1 1 17.6 0Q20.8 14 12 24 3.2 14 3.2 9M8 9a4 4 0 1 0 8 0 4 4 0 1 0-8 0"/>',
  strike: '<path d="M1 21V7l3-5 3 5v14Zm8 0V7l3-5 3 5v14Zm8 0V7l3-5 3 5v14Z"/>',
  shield: '<path fill-rule="evenodd" d="m12 1 10 3v7q-1 8-10 12Q3 19 2 11V4Zm0 4v14q7-4 7-9V7Z"/>',
  heal: '<path d="M8 1h8v7h7v8h-7v7H8v-7H1V8h7Z"/>',
  pulse: '<path d="m1 15 17-14-7 11 12-3L6 23l6-11Z"/>',
  dash: '<path d="M1 3h13l9 9-9 9H1l9-9Zm7 3 6 6-6 6h4l6-6-6-6Z" fill-rule="evenodd"/>',
  nova: '<path d="m12 0 2.5 8 7-5-5 7 7.5 2-7.5 2 5 7-7-5-2.5 8-2.5-8-7 5 5-7L0 12l7.5-2-5-7 7 5Z"/>',
  wings: '<path d="M0 3l8 3 4 8 4-8 8-3-3 7-4 1 4 1-3 4-3 1-3 5-3-5-3-1-3-4 4-1-4-1Z"/>',
  shock:
    '<path d="M0 13h5l3-9 4 13 3-10 3 6h6v-2h-4L15 2l-3 8L8 0 3 11H0ZM1 16h6l4 8H8l-3-6H1Zm22 0h-6l-4 8h3l3-6h4Z"/>',
  fort: '<path d="M2 2h4v5h4V2h4v5h4V2h4v9l-3 3v8h-5v-7h-4v7H5v-8l-3-3Z"/>',
  leap: '<path d="m1 19 11-9 11 9v5L12 15 1 24Zm0-10L12 0l11 9v5L12 5 1 14Z"/>',
  flower:
    '<path d="M12 1Q4 9 12 16 20 9 12 1M1 6q0 9 9 11Q6 7 1 6m22 0q0 9-9 11 4-10 9-11M0 16q6 10 12 5 6 5 12-5l-12 3Z"/>',
  check: '<path d="M2 12l7 7L22 5" fill="none" stroke="currentColor" stroke-width="3"/>',
  help: '<path fill-rule="evenodd" d="M12 1a11 11 0 1 0 .01 22A11 11 0 0 0 12 1Zm-4 8q0-5 4-5 5 0 5 4 0 2-3 4-1 .6-1 2h-2q0-2.5 2-4 3-3-.5-3Q11 7 11 9Zm3 7h2.5v2.5H11Z"/>',
  room: '<path fill-rule="evenodd" d="M1 3h22v14h-9v2h4v2H6v-2h4v-2H1Zm3 3v8h16V6Z"/>',
  refresh: '<path d="M19.5 4.5 23 1v9h-9l3.4-3.4A7.5 7.5 0 1 0 19 14h3a10.5 10.5 0 1 1-2.5-9.5"/>',
  skull:
    '<path fill-rule="evenodd" d="M2 10a10 9 0 1 1 20 0v6l-5 2v4H7v-4l-5-2Zm3 0 1 4h4v-2Zm14 0-1 4h-4v-2Z"/>'
}
export const icon = k =>
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">' + (paths[k] || '') + '</svg>'
