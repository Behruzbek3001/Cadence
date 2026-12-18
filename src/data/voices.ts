import type { SampleScript, VoiceProfile, VoiceStylePreset } from '../types/tts';

export const MAX_SCRIPT_CHARS = 3000;

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    id: 'Kore',
    name: 'Kore',
    register: 'Balanced Alto',
    character: 'Clear, poised, articulate',
    bestFor: 'Newsrooms, product explainers, essays',
  },
  {
    id: 'Puck',
    name: 'Puck',
    register: 'Bright Tenor',
    character: 'Lively, conversational, nimble',
    bestFor: 'Podcasts, upbeat announcements, dialogue',
  },
  {
    id: 'Charon',
    name: 'Charon',
    register: 'Deep Baritone',
    character: 'Measured, resonant, composed',
    bestFor: 'Documentaries, audiobooks, narration',
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    register: 'Commanding Bass',
    character: 'Bold, textured, cinematic',
    bestFor: 'Trailers, dramatic fiction, keynotes',
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    register: 'Warm Mezzo',
    character: 'Gentle, airy, approachable',
    bestFor: 'Guided calm, tutorials, intimate stories',
  },
];

export const VOICE_STYLE_PRESETS: VoiceStylePreset[] = [
  {
    id: 'natural',
    label: 'Natural Conversational',
    category: 'Editorial',
    summary: 'Relaxed, human everyday pacing with clear phrasing.',
    stylePrompt: 'Warm, natural conversational tone with relaxed everyday pacing and clear articulation',
    recommendedVoice: 'Kore',
    sampleText:
      'Welcome to Cadence. Type anything you want to hear, pick a voice and delivery style on the right, and listen to your words come alive.',
  },
  {
    id: 'broadcast-news',
    label: 'Broadcast News',
    category: 'Editorial',
    summary: 'Crisp studio anchor cadence with steady authority.',
    stylePrompt: 'Clear, authoritative evening broadcast news anchor with crisp diction and steady studio cadence',
    recommendedVoice: 'Kore',
    sampleText:
      'Good evening. Scientists in Geneva have confirmed a major milestone in solid-state battery longevity, with prototype cells retaining ninety-four percent capacity after four thousand cycles.',
  },
  {
    id: 'documentary',
    label: 'Documentary Narrator',
    category: 'Editorial',
    summary: 'Measured, resonant storytelling with thoughtful pauses.',
    stylePrompt: 'Calm, resonant nature documentary narrator with unhurried cinematic storytelling and thoughtful pauses',
    recommendedVoice: 'Charon',
    sampleText:
      'Before sunrise, the salt flats hold a mirror to the sky. Not a single ripple disturbs the horizon until the first desert wind crosses the basin.',
  },
  {
    id: 'cheerful-host',
    label: 'Upbeat Podcast Host',
    category: 'Expressive',
    summary: 'Energetic, smiling delivery ideal for intros and promos.',
    stylePrompt: 'Bright, enthusiastic podcast host speaking with genuine warmth, smile in the voice, and lively energy',
    recommendedVoice: 'Puck',
    preferExpressiveModel: true,
    sampleText:
      'Hey everyone, welcome back to the show! <breath> Today we are unpacking how a three-person workshop in Osaka reinvented the mechanical metronome.',
  },
  {
    id: 'dramatic-story',
    label: 'Dramatic Audiobook',
    category: 'Expressive',
    summary: 'Theatrical tension, dynamic emphasis, and rich character.',
    stylePrompt: 'Expressive dramatic audiobook narrator with theatrical pacing, vivid dynamics, and suspenseful inflection',
    recommendedVoice: 'Fenrir',
    preferExpressiveModel: true,
    sampleText:
      'The lighthouse keeper checked the brass barometer twice. Outside, the Atlantic had turned the color of slate, and the foghorn answered a ship no one could see.',
  },
  {
    id: 'calm-guide',
    label: 'Calm & Soothing',
    category: 'Calm',
    summary: 'Soft, unhurried breath and gentle reassuring warmth.',
    stylePrompt: 'Soft, soothing guided meditation voice with slow unhurried cadence, gentle warmth, and calm breaths',
    recommendedVoice: 'Zephyr',
    sampleText:
      'Take a slow breath in through your nose, letting your shoulders drop away from your ears. Pause for a quiet count of three, and exhale completely.',
  },
  {
    id: 'executive-brief',
    label: 'Executive Keynote',
    category: 'Editorial',
    summary: 'Confident, concise presentation tone for product launches.',
    stylePrompt: 'Confident, articulate executive keynote speaker delivering concise points with poised clarity',
    recommendedVoice: 'Kore',
    sampleText:
      'Our goal this quarter is straightforward: cut onboarding time in half, simplify every recurring workflow, and give teams back six hours a week.',
  },
  {
    id: 'custom-design',
    label: 'Custom Direction',
    category: 'Custom',
    summary: 'Describe your own persona, mood, accent, or delivery cues.',
    stylePrompt: 'Expressive, natural voice tailored closely to the director note',
    recommendedVoice: 'Puck',
    preferExpressiveModel: true,
    sampleText:
      'Ladies and gentlemen, step right up! <laugh> You have never heard a weather forecast delivered quite like this before.',
  },
];

export const SAMPLE_SCRIPTS: SampleScript[] = [
  {
    id: 'welcome',
    label: 'Studio Intro',
    text: 'Welcome to Cadence. Type any passage here, pick a speaker and delivery style, and hear your script spoken aloud with natural cadence.',
    recommendedVoice: 'Kore',
    recommendedStyleId: 'natural',
  },
  {
    id: 'documentary',
    label: 'Documentary',
    text: 'Four hundred kilometers above Earth, dawn arrives sixteen times every day. A razor-thin band of cobalt blue separates the silent dark of orbit from the waking continents below.',
    recommendedVoice: 'Charon',
    recommendedStyleId: 'documentary',
  },
  {
    id: 'newsroom',
    label: 'Newsroom',
    text: 'Good morning. Commuters across the northern rail corridor can expect normal service today following overnight signal upgrades completed two hours ahead of schedule.',
    recommendedVoice: 'Kore',
    recommendedStyleId: 'broadcast-news',
  },
  {
    id: 'storybook',
    label: 'Storybook',
    text: 'At the very end of Maple Lane stood a clockmaker whose pocket watches ticked backwards on rainy Tuesdays, giving the neighborhood an extra five minutes to find their umbrellas.',
    recommendedVoice: 'Zephyr',
    recommendedStyleId: 'dramatic-story',
  },
  {
    id: 'podcast',
    label: 'Podcast',
    text: 'Welcome back, everybody! <breath> If you ever wondered why vinyl records sound warm in a quiet room, stick around because our next guest spent thirty years cutting master discs.',
    recommendedVoice: 'Puck',
    recommendedStyleId: 'cheerful-host',
  },
];
