// Refined custom minimal line-art SVG icons (zero system emojis, consistent across all OS)

const SVG_BASE = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';

export const ICONS = {
  // Space themes
  nature: `<svg ${SVG_BASE} class="svg-icon"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z"/><path d="M2 21c0-3 1.9-5.5 5.1-6.7C9.6 13.4 12 12 13 10"/></svg>`,

  mountain: `<svg ${SVG_BASE} class="svg-icon"><path d="M3 19h18"/><path d="m4 19 5.5-9.5L13 15l3-4.5L20 19"/><circle cx="17.5" cy="6.5" r="2"/></svg>`,

  candle: `<svg ${SVG_BASE} class="svg-icon"><path d="M12 3c1.3 1.7 2 2.9 2 4a2 2 0 1 1-4 0c0-1.1.7-2.3 2-4Z"/><rect x="9" y="11" width="6" height="9" rx="1.2"/><path d="M7 20h10"/><path d="M12 11V9.5"/></svg>`,

  arch: `<svg ${SVG_BASE} class="svg-icon"><path d="M5 20V11a7 7 0 0 1 14 0v9"/><path d="M3 20h18"/><path d="M12 4v16"/><path d="M8.5 11.5h7"/></svg>`,

  // Emotion weather icons
  storm: `<svg ${SVG_BASE} class="svg-icon"><path d="M6.5 15.5h10.2a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 6.8 6.5 3.8 3.8 0 0 0 6.5 15.5Z"/><path d="m12.8 15.5-1.8 3.2h2.5l-1.5 3.3"/></svg>`,

  rain: `<svg ${SVG_BASE} class="svg-icon"><path d="M6.5 14.5h10.2a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 6.8 5.5 3.8 3.8 0 0 0 6.5 14.5Z"/><path d="M8.5 17.5 7.7 20"/><path d="M12.5 17.5 11.7 20"/><path d="M16.5 17.5 15.7 20"/></svg>`,

  mist: `<svg ${SVG_BASE} class="svg-icon"><path d="M4 9.5c2-1.5 4-1.5 6 0s4 1.5 6 0 3.2-1.2 4-.5"/><path d="M3 14c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M5 18.5c2-1.2 4-1.2 6 0s4 1.2 6 0"/></svg>`,

  sunbeam: `<svg ${SVG_BASE} class="svg-icon"><circle cx="12" cy="12" r="4"/><path d="M12 3v2"/><path d="M12 19v2"/><path d="m5.6 5.6 1.4 1.4"/><path d="m17 17 1.4 1.4"/><path d="M3 12h2"/><path d="M19 12h2"/><path d="m5.6 18.4 1.4-1.4"/><path d="m17 7 1.4-1.4"/></svg>`,

  // Action & UI icons
  flame: `<svg ${SVG_BASE} class="svg-icon"><path d="M12 2.8c2.6 3 5.5 5.7 5.5 10a5.5 5.5 0 1 1-11 0c0-2.1.9-3.9 2.2-5.4.1 1.6 1 2.7 2.1 2.9-.5-2.6.1-5.1 1.2-7.5Z"/></svg>`,

  soundOn: `<svg ${SVG_BASE} class="svg-icon"><polygon points="11 5 6 9 3 9 3 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.8a9 9 0 0 1 0 12.4"/></svg>`,

  soundOff: `<svg ${SVG_BASE} class="svg-icon"><polygon points="11 5 6 9 3 9 3 15 6 15 11 19 11 5"/><path d="m16 9 5 6"/><path d="m21 9-5 6"/></svg>`,

  settings: `<svg ${SVG_BASE} class="svg-icon"><line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2" fill="var(--bg-1)"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2" fill="var(--bg-1)"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="11" cy="17" r="2" fill="var(--bg-1)"/></svg>`,

  download: `<svg ${SVG_BASE} class="svg-icon"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>`,
};

export function renderIcon(name, size = 20) {
  const svg = ICONS[name] || ICONS.nature;
  return `<span class="icon-wrap" style="width:${size}px;height:${size}px;" aria-hidden="true">${svg}</span>`;
}
