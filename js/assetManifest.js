// Explicit static asset manifest — eliminates all 404 HEAD probes and enables
// synchronous audio playback for iOS Safari autoplay compliance.

export const ASSET_MANIFEST = {
  // Optional cinemagraph MP4 loops (add entries here when .mp4 files are placed)
  videos: {},

  // Space hero backgrounds
  spaceImages: {
    ko: {
      nature: './public/assets/ko/bg_nature.jpg',
      buddhism: './public/assets/ko/bg_buddhism.jpg',
      christian: './public/assets/ko/bg_christian.jpg',
      catholic: './public/assets/ko/bg_catholic.jpg',
    },
    en: {
      stoic: './public/assets/en/bg_stoic.jpg',
      zen: './public/assets/en/bg_zen.jpg',
      christian: './public/assets/en/bg_christian.jpg',
    },
  },

  // Space x Mood dedicated backgrounds
  spaceMoodImages: {
    ko: {
      buddhism: {
        angry: './public/assets/ko/bg_buddhism_angry.jpg?v=2',
        heavy: './public/assets/ko/bg_buddhism_heavy.jpg',
        anxious: './public/assets/ko/bg_buddhism_anxious.jpg',
        rest: './public/assets/ko/bg_buddhism_rest.jpg',
      },
      christian: {
        angry: './public/assets/ko/bg_christian_angry.jpg',
        heavy: './public/assets/ko/bg_christian_heavy.jpg',
        anxious: './public/assets/ko/bg_christian_anxious.jpg',
        rest: './public/assets/ko/bg_christian_rest.jpg',
      },
      catholic: {
        angry: './public/assets/ko/bg_catholic_angry.jpg',
        heavy: './public/assets/ko/bg_catholic_heavy.jpg',
        anxious: './public/assets/ko/bg_catholic_anxious.jpg',
        rest: './public/assets/ko/bg_catholic_rest.jpg',
      },
    },
    en: {
      christian: {
        angry: './public/assets/en/bg_christian_angry.jpg',
        heavy: './public/assets/en/bg_christian_heavy.jpg',
        anxious: './public/assets/en/bg_christian_anxious.jpg',
        rest: './public/assets/en/bg_christian_rest.jpg',
      },
    },
  },

  // Shared mood fallback backgrounds (used for nature / stoic / zen)
  moodImages: {
    angry: './public/assets/bg_mood_angry.jpg',
    heavy: './public/assets/bg_mood_heavy.jpg',
    anxious: './public/assets/bg_mood_anxious.jpg',
    rest: './public/assets/bg_mood_rest.jpg',
  },

  // Space default BGM tracks (shared with audio/ to avoid duplicate files)
  spaceBgm: {
    ko: {
      nature: { url: './public/assets/audio/zen_river.mp3', volume: 0.28 },
      buddhism: { url: './public/assets/audio/temple_moktak.mp3', volume: 0.28 },
      christian: { url: './public/assets/audio/minimal_piano.mp3', volume: 0.26 },
      catholic: { url: './public/assets/audio/cathedral_organ.mp3', volume: 0.24 },
    },
    en: {
      stoic: { url: './public/assets/audio/zen_river.mp3', volume: 0.28 },
      zen: { url: './public/assets/audio/singing_bowl_ambient.mp3', volume: 0.32, startAt: 2.2, fadeInMs: 600 },
      christian: { url: './public/assets/audio/minimal_piano.mp3', volume: 0.26 },
    },
  },

  // Real SFX tracks (null = immediate Web Audio API synth fallback, zero 404)
  sfx: {
    singingbowl: './public/assets/sfx_singingbowl.mp3',
    fire: './public/assets/sfx_fire.mp3',
    bell: './public/assets/sfx_bell.mp3',
    moktak: null,
    bead: null,
  },
};

export function resolveVideoUrl(lang, assetKey, emotionId = null) {
  const key = emotionId ? `${lang}:${assetKey}:${emotionId}` : `${lang}:${assetKey}`;
  return ASSET_MANIFEST.videos[key] || null;
}

export function resolveBackgroundImageUrl(lang, assetKey, emotionId = null) {
  if (emotionId) {
    const dedicated =
      ASSET_MANIFEST.spaceMoodImages[lang] &&
      ASSET_MANIFEST.spaceMoodImages[lang][assetKey] &&
      ASSET_MANIFEST.spaceMoodImages[lang][assetKey][emotionId];
    if (dedicated) return dedicated;
    if (ASSET_MANIFEST.moodImages[emotionId]) return ASSET_MANIFEST.moodImages[emotionId];
  }
  return (ASSET_MANIFEST.spaceImages[lang] && ASSET_MANIFEST.spaceImages[lang][assetKey]) || null;
}
