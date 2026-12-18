import { ArrowRight } from 'lucide-react';
import { VOICE_PROFILES, VOICE_STYLE_PRESETS } from '../data/voices';
import type { PrebuiltVoiceName } from '../types/tts';

interface VoiceStylesGalleryProps {
  activeVoice: PrebuiltVoiceName;
  activeStyleId: string;
  onApplyPreset: (params: {
    voiceName: PrebuiltVoiceName;
    styleId: string;
    sampleText: string;
  }) => void;
}

export function VoiceStylesGallery({
  activeVoice,
  activeStyleId,
  onApplyPreset,
}: VoiceStylesGalleryProps) {
  return (
    <div className="space-y-10">
      {/* Intro heading */}
      <div className="max-w-2xl">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 [text-wrap:balance]">
          Voices &amp; Delivery Styles
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          Pair any of our five studio voices with a curated delivery style, or load a sample script directly into the Studio to audition it.
        </p>
      </div>

      {/* Voices overview strip */}
      <section aria-label="Studio voices">
        <h2 className="font-display text-lg font-semibold text-slate-950 mb-4">
          Studio Voices
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {VOICE_PROFILES.map((voice) => {
            const isCurrent = voice.id === activeVoice;
            return (
              <div
                key={voice.id}
                className={`bg-white rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  isCurrent ? 'border-blue-600' : 'border-slate-200/90'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-slate-950">
                      {voice.name}
                    </h3>
                    {isCurrent && (
                      <span className="text-xs font-medium text-blue-700">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{voice.register}</p>
                  <p className="text-sm text-slate-700 mt-2.5 leading-snug">
                    {voice.character}
                  </p>
                </div>
                <p className="text-xs text-slate-500 pt-3 border-t border-slate-100">
                  Best for: {voice.bestFor}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Style presets grid */}
      <section aria-label="Delivery style presets">
        <h2 className="font-display text-lg font-semibold text-slate-950 mb-4">
          Delivery Presets
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {VOICE_STYLE_PRESETS.map((preset) => {
            const isCurrent = preset.id === activeStyleId;
            return (
              <article
                key={preset.id}
                className={`bg-white rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                  isCurrent ? 'border-blue-600' : 'border-slate-200/90'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-slate-950">
                      {preset.label}
                    </h3>
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {preset.category} · {preset.recommendedVoice}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    {preset.summary}
                  </p>
                  <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 italic leading-relaxed">
                    &ldquo;{preset.sampleText}&rdquo;
                  </p>
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onApplyPreset({
                        voiceName: preset.recommendedVoice,
                        styleId: preset.id,
                        sampleText: preset.sampleText,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Use {preset.label} in Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
