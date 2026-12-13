(() => {
const glyphs={
 mail:'M2 5h20v14H2z M2 5l10 8L22 5 M2 19l7-8m13 8-7-8',
 heart:'M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6zM5 11h4l2-3 2 7 2-4h4',
 reach:'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l9-9m-5 0h5v5',
 pace:'M4 3h8l1 9 7 3q2 1 2 5H3v-7h3L4 3zM3 17h18M8 7h4M9 10h4',
 timer:'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 14l4-4M9 2h6m-3 0v4m6 2 2-2',
 vision:'M1 12q11-16 22 0Q12 28 1 12zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 hammer:'m4 4 7-2 8 7-4 4-8-7zM11 10 2 20l2 2 10-9m5-4 3 3-4 4-3-3',
 queue:'M8 5h13M8 12h13M8 19h13M3 4v2M3 11v2M3 18v2',
 guard:'M12 2 3 5v6q0 6 9 11 9-5 9-11V5zM12 6v11M8 8l4-2 4 2',
 wing:'M3 21Q3 5 22 3l-4 6-6 1 4 2-3 3-5 1 2 2-7 3',
 locate:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M12 10v4m-2-2h4',
 sack:'M7 2h10l-3 5q14 14-2 14T10 7zM8 7h8m-6 7h4m-2-2v4',
 map:'M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3z M8 3v15m8-12v15 M4 12l2-2m4 0 4 3m4 0 2-3',
 book:'M2 4q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1z M12 5v15 M5 8h4M5 11h4M15 8h4M15 11h4',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M8.8 8.5a3.3 3.3 0 1 1 5 3q-1.8 1-1.8 3M12 18v-.4',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
 full:'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
 swords:'M3 2l4 1 11 12-3 3L3 6z M21 2l-4 1-4 5m8-6-1 4-5 5M9 13l-3 3 2 2 3-3M13 20l7-7M4 13l7 7M17 17l5 5m-15-5-5 5',
 lan:'M9 2h6v6H9z M2 16h6v6H2z M16 16h6v6h-6z M5 16v-4h14v4m-7-4V8',
 mountain:'M1 19 9 5l8 14zM13 11l3-4 7 12h-6M6 11l3 2 2-3M19 3h.2',
 helm:'M3 18 5 9q1-5 7-6 6 1 7 6l2 9-6 3-1-7 3-3-5 1-5-1 3 3-1 7zM12 3v5',
 rank:'M3 17l9-6 9 6m-18-6 9-6 9 6m-12 8 3-2 3 2',
 cloud:'M5 16a4 4 0 1 1 1-8 6 6 0 0 1 12 1 3 3 0 0 1 1 6H9a2 2 0 1 1 1-3M4 19h12',
 menu:'M3 5h18M3 12h18M3 19h18',back:'M11 4l-8 8 8 8 M3 12h18', close:'M5 5l14 14M5 19 19 5',
 move:'M12 1v22M1 12h22M8 5l4-4 4 4M8 19l4 4 4-4M5 8l-4 4 4 4M19 8l4 4-4 4',
 hold:'M3 4l9-2 9 2v7q-1 7-9 11-8-4-9-11z M12 6v11M7 10h10',
 stop:'M4 4h16v16H4zM8 8h8v8H8z',
 rally:'M5 22V2q4 4 8 1t8 1v10q-4-3-8-1t-8-1',
 build:'M3 9l9-7 9 7-3 2H6z M6 12v7m12-7v7M3 20h18M12 12v5m-2-2h4',
 skill:'M12 1l3 7 7 4-7 3-3 8-3-8-7-3 7-4zM12 8v7M9 12h6',
 advanced:'M3 8l4 4 5-9 5 9 5-4-3 10H5zM6 21h12M12 11l1 3-1 1-1-1z',
 save:'M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-8h10v8',
 undo:'M3 11l6-6m-6 6 6 6M3 11h11q7 0 7 8',
 redo:'M21 11l-6-6m6 6-6 6M21 11H10q-7 0-7 8',
 download:'M12 2v13M7 10l5 5 5-5M3 15v6h18v-6',
 upload:'M12 15V2M7 7l5-5 5 5M3 15v6h18v-6',
 check:'M3 13l6 6L21 5'
};
const res=[
 '<path fill="#a76a23" d="M1 13h22l-4 7H5z"/><path fill="#f7b942" d="M1 9q11 5 22 0l-2 6q-8 5-18 0z"/><ellipse cx="12" cy="10" rx="7" ry="4.5" fill="#ffe282"/><path fill="#fff5bc" d="M1 8l8 4H3m18 0h-6l8-4M8 9l3-2h4l-4 2z"/>',
 '<path fill="#537c3c" d="M3 13L15 1l7 7-3 5 2 2-8 8-11-6z"/><path fill="#a98a4e" d="M3 12l10-9 4 6L8 20l-6-2zm7 5 10-8 3 4-9 10z"/><path fill="#ecd09a" d="M3 12l6 1-1 6-6-1zm7 5 5-1-1 7-5-1z"/><path fill="#abdf78" d="M12 13Q10 1 22 2q-3 9-10 11"/>',
 '<path fill="#208f97" d="M12 1 21 12 12 23 3 12Z"/><path fill="#73ecd6" d="M12 1v18L4 11zm0 0 9 11-5 1z"/><path fill="#dcfff2" d="M12 1 9 13l-5-2zM13 5l3 8-4 6z"/>',
 '<path fill="#c59c75" d="M1 19q1-9 6-9 8 0 9 9zm11 0q0-7 5-7 5 0 6 7z"/><circle cx="17" cy="8" r="3.5" fill="#bdb09b"/><circle cx="8" cy="7" r="4.5" fill="#ffe2ae"/><path fill="#ffe2ae" d="M0 20q1-8 8-8 6 0 8 8z"/>'
];
const crests=[
 // mirrored gate rafters and central imperial blade
 'M32 0 39 12 36 12 33 43 32 53 30 43 28 12 25 12Z M28 16 11 23 4 20 9 30 27 22Z M27 26 9 34 1 31 8 41 28 32Z M16 41 21 38 21 48 29 55 30 62 15 51Z M25 38 28 36 29 49 25 46Z',
 // tiger mask
 'M31 15 21 10 28 20 15 15 5 4 7 22 14 28 10 29 5 27 9 40 16 47 13 36 21 39 29 37 24 32 17 32 14 26 26 29 32 38Z M14 43 23 46 23 40 32 41 32 49 28 48 21 58 20 51Z M25 54 32 51 32 63Z M1 12 5 18 4 25Z',
 // crane
 'M32 1 26 12 30 11 27 27 20 21 4 6 9 21 24 33 9 26 1 18 8 34 23 40 14 40 5 36 15 46 24 46 18 54 29 48 32 62Z M32 28 30 40 32 45Z',
 // ghost flame mask
 'M32 4 24 17 22 26 11 16 7 3 5 23 14 32 9 31 6 37 12 35 17 51 27 57 24 46 30 51 32 63 32 43 25 42 17 38 16 31 25 35 30 39 32 34 28 28 32 19Z M17 6 21 15 18 19 13 12Z M1 35 7 44 12 56 5 49Z'
];
globalThis.icon=(i)=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(typeof i==='number'?res[i]:'<path stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" d="'+glyphs[i]+'"/>')+'</svg>';
globalThis.crest=i=>'<svg class="crest" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="'+crests[i]+'"/><path fill="currentColor" d="'+crests[i]+'" transform="translate(64 0) scale(-1 1)"/></svg>';
})();
