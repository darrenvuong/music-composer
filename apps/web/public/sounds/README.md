# Sound Effects

This directory contains sound effect audio files for development.

## Structure

```
sounds/
├── cinematic/
│   ├── helicopter.mp3
│   ├── explosion.mp3
│   └── car-pass.mp3
├── nature/
│   ├── rain.mp3
│   ├── thunder.mp3
│   ├── wind.mp3
│   ├── birds.mp3
│   └── ocean-waves.mp3
└── urban/
    ├── traffic.mp3
    ├── crowd-noise.mp3
    └── sirens.mp3
```

## File Requirements

- Format: MP3 (for broad compatibility)
- Sample rate: 44.1kHz or 48kHz
- Bit rate: 128-192kbps
- Target size: < 500KB for one-shots, < 1MB for loops
- Loops should be seamless (use audio editor crossfade)

## Production

Before launch, migrate files to CDN and update URLs in registry.
