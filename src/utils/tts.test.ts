import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDownloadFilename,
  buildScriptExportText,
  buildScriptFilename,
  buildTtsSpec,
  countWords,
  estimateSpeechSeconds,
  extractWaveformPeaks,
  formatTimecode,
  validateScriptText,
} from './tts';
import { MAX_SCRIPT_CHARS } from '../data/voices';

test('validateScriptText rejects empty and whitespace-only input', () => {
  const empty = validateScriptText('');
  assert.equal(empty.valid, false);
  assert.ok(empty.error);

  const spaces = validateScriptText('   \n\t  ');
  assert.equal(spaces.valid, false);
});

test('validateScriptText enforces max character limit', () => {
  const overLimit = 'a'.repeat(MAX_SCRIPT_CHARS + 1);
  const result = validateScriptText(overLimit);
  assert.equal(result.valid, false);
  assert.match(result.error ?? '', /3,000/);

  const exactLimit = 'a'.repeat(MAX_SCRIPT_CHARS);
  assert.equal(validateScriptText(exactLimit).valid, true);
});

test('countWords and estimateSpeechSeconds compute accurate metrics', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('  Hello   world  from\nCadence '), 4);
  assert.equal(estimateSpeechSeconds('', 1), 0);
  // 25 words at 2.5 wps = 10s at 1x, 5s at 2x
  const twentyFiveWords = Array.from({ length: 25 }, () => 'word').join(' ');
  assert.equal(estimateSpeechSeconds(twentyFiveWords, 1), 10);
  assert.equal(estimateSpeechSeconds(twentyFiveWords, 2), 5);
});

test('formatTimecode formats seconds into MM:SS with tabular padding', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(7.8), '00:07');
  assert.equal(formatTimecode(65), '01:05');
  assert.equal(formatTimecode(-4), '00:00');
  assert.equal(formatTimecode(Number.NaN), '00:00');
});

test('buildTtsSpec selects lite model for standard presets and expressive model for custom notes or vocal cues', () => {
  const standard = buildTtsSpec({
    text: 'Good evening from the studio.',
    voiceName: 'Kore',
    styleId: 'broadcast-news',
  });
  assert.equal(standard.model, 'gemini-3.8-flash-lite-tts');
  assert.equal(standard.voiceName, 'Kore');
  assert.match(standard.appliedStyle, /broadcast news/i);

  const withCustomNote = buildTtsSpec({
    text: 'Good evening from the studio.',
    voiceName: 'Charon',
    styleId: 'documentary',
    customStyleNote: 'Whisper the final three words',
  });
  assert.equal(withCustomNote.model, 'gemini-3.8-flash-tts');
  assert.match(withCustomNote.appliedStyle, /Whisper the final three words/);

  const withVocalCue = buildTtsSpec({
    text: 'Welcome back! <laugh> That was unexpected.',
    voiceName: 'Puck',
    styleId: 'natural',
  });
  assert.equal(withVocalCue.model, 'gemini-3.8-flash-tts');
});

test('extractWaveformPeaks normalizes samples to [0.08, 1] and handles silent arrays', () => {
  const silent = extractWaveformPeaks(new Float32Array(100), 16);
  assert.equal(silent.length, 16);
  assert.ok(silent.every((p) => p === 0.12));

  const signal = [0, 0.25, -0.5, 1.0, 0.1, -0.1, 0.5, 0.5];
  const peaks = extractWaveformPeaks(signal, 8);
  assert.equal(peaks.length, 8);
  assert.equal(peaks[3], 1);
  assert.ok(peaks.every((p) => p >= 0.08 && p <= 1));
});

test('buildDownloadFilename produces safe lowercase wav filenames', () => {
  assert.equal(
    buildDownloadFilename('Charon', 'Documentary Narrator'),
    'cadence-charon-documentary-narrator.wav'
  );
  assert.equal(
    buildDownloadFilename('Zephyr', 'Calm & Soothing'),
    'cadence-zephyr-calm-soothing.wav'
  );
});

test('buildScriptFilename and buildScriptExportText format clean text exports', () => {
  assert.equal(
    buildScriptFilename('Puck', 'Upbeat Podcast Host'),
    'cadence-puck-upbeat-podcast-host.txt'
  );

  const exported = buildScriptExportText({
    text: '  Hello listeners.  ',
    voiceName: 'Puck',
    styleLabel: 'Upbeat Podcast Host',
    customStyleNote: 'Warm and bright',
  });
  assert.equal(
    exported,
    'Voice: Puck\nStyle: Upbeat Podcast Host\nDirection: Warm and bright\n\nHello listeners.'
  );
});
