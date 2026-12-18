import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { AlertCircle, Loader2, Volume2 } from 'lucide-react';
import {
  MAX_SCRIPT_CHARS,
  SAMPLE_SCRIPTS,
  VOICE_PROFILES,
  VOICE_STYLE_PRESETS,
} from './data/voices';
import type {
  ActiveTab,
  PrebuiltVoiceName,
  SpeechTake,
  SynthesizeResponse,
} from './types/tts';
import {
  countWords,
  estimateSpeechSeconds,
  validateScriptText,
} from './utils/tts';
import { base64ToAudioBlobUrl, decodeAudioMetrics } from './utils/audio';
import { TopBar } from './components/TopBar';
import { AccountMenu } from './components/AccountMenu';
import { TranscribeControls } from './components/TranscribeControls';
import { useTranscription } from './hooks/useTranscription';
import { useAuth } from './hooks/useAuth';
import { AudioPlayerDeck } from './components/AudioPlayerDeck';
import { ExportMenu } from './components/ExportMenu';
import { VoiceStylePanel } from './components/VoiceStylePanel';
import { VoiceStylesGallery } from './components/VoiceStylesGallery';
import { TakesHistory } from './components/TakesHistory';

const VOCAL_CUES = [
  { label: '+ Breath', token: ' <breath> ' },
  { label: '+ Laugh', token: ' <laugh> ' },
  { label: '+ Gasp', token: ' <gasp> ' },
];

export default function App() {
  const auth = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [scriptText, setScriptText] = useState<string>(SAMPLE_SCRIPTS[0].text);
  const [selectedVoice, setSelectedVoice] = useState<PrebuiltVoiceName>('Kore');
  const [selectedStyleId, setSelectedStyleId] = useState<string>('natural');
  const [customStyleNote, setCustomStyleNote] = useState<string>('');

  const [takes, setTakes] = useState<SpeechTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [volume, setVolume] = useState<number>(0.9);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scriptTextRef = useRef<string>(scriptText);
  const takesRef = useRef<SpeechTake[]>([]);

  useEffect(() => {
    takesRef.current = takes;
  }, [takes]);

  useEffect(() => {
    scriptTextRef.current = scriptText;
  }, [scriptText]);

  // Surface Google sign-in failures in the same banner used for other errors
  useEffect(() => {
    if (auth.error) setApiError(auth.error);
  }, [auth.error]);

  // Once signed in, drop any stale "please sign in" message
  useEffect(() => {
    if (auth.user) setApiError(null);
  }, [auth.user]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      for (const take of takesRef.current) {
        URL.revokeObjectURL(take.audioUrl);
      }
    };
  }, []);

  const activeTake = useMemo(
    () => takes.find((t) => t.id === activeTakeId) ?? null,
    [takes, activeTakeId]
  );

  const selectedStyle = useMemo(
    () =>
      VOICE_STYLE_PRESETS.find((preset) => preset.id === selectedStyleId) ??
      VOICE_STYLE_PRESETS[0],
    [selectedStyleId]
  );

  const selectedVoiceProfile = useMemo(
    () =>
      VOICE_PROFILES.find((voice) => voice.id === selectedVoice) ??
      VOICE_PROFILES[0],
    [selectedVoice]
  );

  const wordCount = useMemo(() => countWords(scriptText), [scriptText]);
  const charCount = scriptText.length;
  const estSeconds = useMemo(
    () => estimateSpeechSeconds(scriptText, playbackRate),
    [scriptText, playbackRate]
  );

  // Sync audio element playbackRate & volume
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  // Wire HTMLAudioElement events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(audio.duration || 0);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  const loadAndPlayTake = useCallback(
    async (take: SpeechTake, autoplay = true) => {
      const audio = audioRef.current;
      if (!audio) return;

      const isSameSource = activeTakeId === take.id && audio.src === take.audioUrl;
      if (!isSameSource) {
        audio.pause();
        audio.src = take.audioUrl;
        audio.playbackRate = playbackRate;
        audio.volume = isMuted ? 0 : volume;
        audio.currentTime = 0;
        setActiveTakeId(take.id);
        setCurrentTime(0);
        setDuration(take.durationSeconds ?? 0);
      }

      if (autoplay) {
        try {
          if (audio.ended) {
            audio.currentTime = 0;
          }
          await audio.play();
        } catch {
          // Autoplay may be blocked by browser policy; audio remains ready to play via button
        }
      }
    },
    [activeTakeId, playbackRate, isMuted, volume]
  );

  const handleSynthesize = useCallback(async () => {
    setApiError(null);
    const validation = validateScriptText(scriptText);
    if (!validation.valid) {
      setValidationError(validation.error ?? 'Enter some text before generating speech.');
      textareaRef.current?.focus();
      return;
    }

    setValidationError(null);
    setIsGenerating(true);

    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: validation.trimmedText,
          voiceName: selectedVoice,
          styleId: selectedStyleId,
          customStyleNote: customStyleNote.trim() || undefined,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          `Speech server returned an unexpected response (${response.status}). Please retry in a moment.`
        );
      }

      const payload = (await response.json()) as Partial<
        SynthesizeResponse & { error?: string }
      >;

      if (!response.ok) {
        throw new Error(
          payload.error || `Speech synthesis failed (${response.status}).`
        );
      }

      if (!payload.audioBase64) {
        throw new Error('The speech engine returned an empty audio clip.');
      }

      const mimeType = payload.mimeType || 'audio/wav';
      const audioUrl = base64ToAudioBlobUrl(payload.audioBase64, mimeType);
      const metrics = await decodeAudioMetrics(payload.audioBase64, 80);

      const newTake: SpeechTake = {
        id: `take-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text: validation.trimmedText,
        voiceName: payload.voiceName ?? selectedVoice,
        styleId: selectedStyleId,
        styleLabel: selectedStyle.label,
        appliedStyle: payload.appliedStyle ?? selectedStyle.stylePrompt,
        modelUsed: payload.modelUsed ?? 'gemini-3.8-flash-lite-tts',
        audioUrl,
        createdAt: Date.now(),
        durationSeconds: metrics.durationSeconds,
        peaks: metrics.peaks,
      };

      setTakes((prev) => [newTake, ...prev]);
      await loadAndPlayTake(newTake, true);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to synthesize speech right now. Please try again.';
      setApiError(message);
    } finally {
      setIsGenerating(false);
    }
  }, [
    scriptText,
    selectedVoice,
    selectedStyleId,
    customStyleNote,
    selectedStyle,
    loadAndPlayTake,
  ]);

  const handleTogglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !activeTake) return;

    if (audio.paused) {
      if (audio.ended || (audio.duration > 0 && audio.currentTime >= audio.duration - 0.05)) {
        audio.currentTime = 0;
      }
      try {
        await audio.play();
      } catch {
        setApiError('Playback could not start in this browser.');
      }
    } else {
      audio.pause();
    }
  }, [activeTake]);

  const handleSeekRatio = useCallback((ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const nextTime = clamped * audio.duration;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  }, []);

  const handleSkipSeconds = useCallback((delta: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const nextTime = Math.max(0, Math.min(audio.duration, audio.currentTime + delta));
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  }, []);

  const handleChangeVolume = useCallback((nextVol: number) => {
    setVolume(nextVol);
    if (nextVol > 0) {
      setIsMuted(false);
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const handleNewScript = useCallback(() => {
    setScriptText('');
    setValidationError(null);
    setApiError(null);
    setActiveTab('studio');
    setTimeout(() => textareaRef.current?.focus(), 0);
  }, []);

  const handleInsertCue = useCallback((token: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setScriptText((prev) => `${prev}${token}`);
      return;
    }
    const start = textarea.selectionStart ?? scriptText.length;
    const end = textarea.selectionEnd ?? scriptText.length;
    const updated = `${scriptText.slice(0, start)}${token}${scriptText.slice(end)}`;
    setScriptText(updated);
    setValidationError(null);
    setTimeout(() => {
      textarea.focus();
      const cursor = start + token.length;
      textarea.setSelectionRange(cursor, cursor);
    }, 0);
  }, [scriptText]);

  // Inserts a transcript at the caret (or the end), adding a space so words don't run together.
  const handleInsertTranscript = useCallback((text: string) => {
    const textarea = textareaRef.current;
    const current = scriptTextRef.current;
    const start = Math.min(textarea?.selectionStart ?? current.length, current.length);
    const end = Math.min(textarea?.selectionEnd ?? current.length, current.length);
    const before = current.slice(0, start);
    const after = current.slice(end);
    const needsSpaceBefore = before.length > 0 && !/\s$/.test(before);
    const needsSpaceAfter = after.length > 0 && !/^\s/.test(after);
    const insertion = `${needsSpaceBefore ? ' ' : ''}${text}${needsSpaceAfter ? ' ' : ''}`;
    const caret = before.length + insertion.length;

    scriptTextRef.current = `${before}${insertion}${after}`;
    setScriptText(scriptTextRef.current);
    setValidationError(null);
    setApiError(null);
    setTimeout(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(caret, caret);
    }, 0);
  }, []);

  const transcription = useTranscription(handleInsertTranscript);

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      if (!isGenerating) {
        void handleSynthesize();
      }
    }
  };

  const handlePlayTakeFromHistory = useCallback(
    async (take: SpeechTake) => {
      const audio = audioRef.current;
      if (activeTakeId === take.id && audio) {
        if (audio.paused) {
          await handleTogglePlay();
        } else {
          audio.pause();
        }
        return;
      }
      await loadAndPlayTake(take, true);
    },
    [activeTakeId, handleTogglePlay, loadAndPlayTake]
  );

  const handleDeleteTake = useCallback(
    (takeId: string) => {
      setTakes((prev) => {
        const target = prev.find((t) => t.id === takeId);
        if (target) {
          URL.revokeObjectURL(target.audioUrl);
        }
        const remaining = prev.filter((t) => t.id !== takeId);
        if (activeTakeId === takeId) {
          const audio = audioRef.current;
          if (audio) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
          }
          setIsPlaying(false);
          setCurrentTime(0);
          setDuration(0);
          setActiveTakeId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
    },
    [activeTakeId]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      <audio ref={audioRef} preload="metadata" className="hidden" />

      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        takesCount={takes.length}
        onNewScript={handleNewScript}
        accountSlot={
          <AccountMenu
            user={auth.user}
            googleClientId={auth.config?.googleClientId ?? null}
            loading={auth.loading}
            onGoogleCredential={(credential) => void auth.signInWithGoogleCredential(credential)}
            onSignOut={() => void auth.signOut()}
          />
        }
      />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'studio' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Primary Column: Script Composer + Playback Deck */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              {/* Script Composer Surface */}
              <section
                aria-label="Script composer"
                className="bg-white border border-slate-200/90 rounded-xl p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                  <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-slate-950">
                    Script Studio
                  </h1>
                  <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                    <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        charCount > MAX_SCRIPT_CHARS
                          ? 'text-red-600 font-medium'
                          : ''
                      }
                    >
                      {charCount.toLocaleString()} / {MAX_SCRIPT_CHARS.toLocaleString()} chars
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>~{estSeconds}s</span>
                  </div>
                </div>

                {/* Speech to text: dictate or upload audio, transcript is inserted into the script */}
                <TranscribeControls
                  status={transcription.status}
                  elapsed={transcription.elapsed}
                  error={transcription.error}
                  notice={transcription.notice}
                  onStartRecording={() => void transcription.startRecording()}
                  onStopRecording={transcription.stopRecording}
                  onPickFile={(file) => void transcription.transcribeFile(file)}
                />

                {/* Sample script selector */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-4">
                  <span className="text-xs font-medium text-slate-500 mr-0.5">
                    Samples:
                  </span>
                  {SAMPLE_SCRIPTS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => {
                        setScriptText(sample.text);
                        setSelectedVoice(sample.recommendedVoice);
                        setSelectedStyleId(sample.recommendedStyleId);
                        setValidationError(null);
                        setApiError(null);
                      }}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {sample.label}
                    </button>
                  ))}
                  {scriptText.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setScriptText('');
                        setValidationError(null);
                        textareaRef.current?.focus();
                      }}
                      className="ml-auto px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Clear text
                    </button>
                  )}
                </div>

                {/* Textarea */}
                <label htmlFor="script-input" className="sr-only">
                  Text to speak aloud
                </label>
                <textarea
                  ref={textareaRef}
                  id="script-input"
                  rows={5}
                  value={scriptText}
                  onChange={(e) => {
                    setScriptText(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder="Type or paste what you want spoken aloud..."
                  aria-invalid={Boolean(validationError)}
                  aria-describedby={validationError ? 'script-error' : 'script-hint'}
                  className={`w-full resize-y min-h-[140px] p-4 text-base sm:text-[17px] leading-[1.65] text-slate-950 placeholder:text-slate-400 bg-slate-50/50 rounded-lg border transition-colors ${
                    validationError
                      ? 'border-red-500 bg-red-50/30 focus:bg-white focus:border-red-600'
                      : 'border-slate-200 focus:bg-white focus:border-blue-600'
                  }`}
                />

                {/* Inline Validation Error */}
                {validationError && (
                  <div
                    id="script-error"
                    role="alert"
                    className="mt-2.5 flex items-center gap-2 text-sm text-red-700"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{validationError}</span>
                  </div>
                )}

                {/* API Error Banner */}
                {apiError && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start justify-between gap-3 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle
                        className="w-4 h-4 shrink-0 mt-0.5 text-red-700"
                        aria-hidden="true"
                      />
                      <span>{apiError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSynthesize()}
                      className="text-xs font-semibold text-red-800 underline underline-offset-2 hover:text-red-950 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {/* Composer Footer: Vocal cues + Active voice summary + Primary CTA */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span id="script-hint" className="text-xs text-slate-500 mr-1">
                      Insert cue:
                    </span>
                    {VOCAL_CUES.map((cue) => (
                      <button
                        key={cue.label}
                        type="button"
                        onClick={() => handleInsertCue(cue.token)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {cue.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 ml-auto">
                    <span className="hidden md:inline text-xs text-slate-500">
                      {selectedVoiceProfile.name} · {selectedStyle.label}
                    </span>
                    <ExportMenu
                      activeTake={activeTake}
                      scriptText={scriptText}
                      voiceName={selectedVoiceProfile.name}
                      styleLabel={selectedStyle.label}
                      customStyleNote={customStyleNote}
                      isGenerating={isGenerating}
                    />
                    <button
                      type="button"
                      onClick={() => void handleSynthesize()}
                      disabled={isGenerating}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-wait"
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Generating...</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                          <span>Speak Aloud</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </section>

              {/* Playback & Waveform Deck */}
              <AudioPlayerDeck
                activeTake={activeTake}
                isGenerating={isGenerating}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={duration}
                playbackRate={playbackRate}
                volume={volume}
                isMuted={isMuted}
                onTogglePlay={() => void handleTogglePlay()}
                onSeekRatio={handleSeekRatio}
                onSkipSeconds={handleSkipSeconds}
                onChangePlaybackRate={setPlaybackRate}
                onChangeVolume={handleChangeVolume}
                onToggleMute={handleToggleMute}
              />

              {/* Compact recent takes strip in Studio when user has recordings */}
              {takes.length > 0 && (
                <section
                  aria-label="Recent takes"
                  className="bg-white border border-slate-200/90 rounded-xl p-5"
                >
                  <div className="flex items-baseline justify-between gap-2 mb-3">
                    <h2 className="font-display text-base font-semibold text-slate-950">
                      Recent Takes
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('takes')}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      View all ({takes.length})
                    </button>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {takes.slice(0, 3).map((take) => {
                      const isCurrent = take.id === activeTakeId;
                      return (
                        <li
                          key={take.id}
                          className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => void handlePlayTakeFromHistory(take)}
                            className="text-left min-w-0 flex-1 group cursor-pointer"
                          >
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <span
                                className={`font-medium ${
                                  isCurrent ? 'text-blue-700' : 'text-slate-900'
                                }`}
                              >
                                {take.voiceName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{take.styleLabel}</span>
                            </div>
                            <p className="text-sm text-slate-700 truncate group-hover:text-slate-950 mt-0.5">
                              {take.text}
                            </p>
                          </button>
                          <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                            {isCurrent && isPlaying ? 'Playing' : isCurrent ? 'Loaded' : 'Play'}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </div>

            {/* Right Inspector Column: Voice & Style Controls */}
            <div className="lg:col-span-4">
              <VoiceStylePanel
                selectedVoice={selectedVoice}
                selectedStyleId={selectedStyleId}
                customStyleNote={customStyleNote}
                onSelectVoice={setSelectedVoice}
                onSelectStyle={setSelectedStyleId}
                onChangeCustomStyleNote={setCustomStyleNote}
              />
            </div>
          </div>
        )}

        {activeTab === 'styles' && (
          <VoiceStylesGallery
            activeVoice={selectedVoice}
            activeStyleId={selectedStyleId}
            onApplyPreset={({ voiceName, styleId, sampleText }) => {
              setSelectedVoice(voiceName);
              setSelectedStyleId(styleId);
              setScriptText(sampleText);
              setValidationError(null);
              setApiError(null);
              setActiveTab('studio');
            }}
          />
        )}

        {activeTab === 'takes' && (
          <TakesHistory
            takes={takes}
            activeTakeId={activeTakeId}
            isPlaying={isPlaying}
            onPlayTake={(take) => void handlePlayTakeFromHistory(take)}
            onLoadIntoStudio={(take) => {
              setScriptText(take.text);
              setSelectedVoice(take.voiceName);
              setSelectedStyleId(take.styleId);
              setValidationError(null);
              setApiError(null);
              setActiveTab('studio');
            }}
            onDeleteTake={handleDeleteTake}
            onGoToStudio={() => setActiveTab('studio')}
          />
        )}
      </main>
    </div>
  );
}
