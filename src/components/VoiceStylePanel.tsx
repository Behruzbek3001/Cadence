import { useState } from 'react';
import { Check } from 'lucide-react';
import { VOICE_PROFILES, VOICE_STYLE_PRESETS } from '../data/voices';
import type { PrebuiltVoiceName, VoiceStylePreset } from '../types/tts';

interface VoiceStylePanelProps {
  selectedVoice: PrebuiltVoiceName;
  selectedStyleId: string;
  customStyleNote: string;
  onSelectVoice: (voice: PrebuiltVoiceName) => void;
  onSelectStyle: (styleId: string) => void;
  onChangeCustomStyleNote: (note: string) => void;
}

type CategoryFilter = 'All' | VoiceStylePreset['category'];

const CATEGORY_FILTERS: CategoryFilter[] = [
  'All',
  'Editorial',
  'Expressive',
  'Calm',
  'Custom',
];

export function VoiceStylePanel({
  selectedVoice,
  selectedStyleId,
  customStyleNote,
  onSelectVoice,
  onSelectStyle,
  onChangeCustomStyleNote,
}: VoiceStylePanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');

  const visibleStyles =
    categoryFilter === 'All'
      ? VOICE_STYLE_PRESETS
      : VOICE_STYLE_PRESETS.filter((preset) => preset.category === categoryFilter);

  const selectedStyle =
    VOICE_STYLE_PRESETS.find((preset) => preset.id === selectedStyleId) ??
    VOICE_STYLE_PRESETS[0];

  return (
    <aside
      aria-label="Voice and delivery style controls"
      className="bg-white border border-slate-200/90 rounded-xl p-5 sm:p-6 flex flex-col gap-6"
    >
      {/* Section 1: Speaker Voice */}
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h2 className="font-display text-base font-semibold text-slate-950">
            Speaker Voice
          </h2>
          <span className="text-xs text-slate-500">5 studio voices</span>
        </div>

        <div
          role="radiogroup"
          aria-label="Speaker voice"
          className="grid grid-cols-1 gap-2"
        >
          {VOICE_PROFILES.map((voice) => {
            const isSelected = voice.id === selectedVoice;
            return (
              <button
                key={voice.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectVoice(voice.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/60 text-slate-950'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold text-slate-950">
                      {voice.name}
                    </span>
                    <span className="text-xs text-slate-500 truncate">
                      {voice.register}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 truncate">
                    {voice.character}
                  </p>
                </div>
                {isSelected && (
                  <span
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-700 text-white shrink-0"
                    aria-hidden="true"
                  >
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hairline divider */}
      <div className="border-t border-slate-100" />

      {/* Section 2: Delivery Style */}
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h2 className="font-display text-base font-semibold text-slate-950">
            Delivery Style
          </h2>
          <span className="text-xs text-slate-500">{selectedStyle.category}</span>
        </div>

        {/* Category segmented filter */}
        <div
          role="tablist"
          aria-label="Filter voice styles by category"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-3 overflow-x-auto"
        >
          {CATEGORY_FILTERS.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Style list */}
        <div
          role="radiogroup"
          aria-label="Delivery style preset"
          className="grid grid-cols-1 gap-2"
        >
          {visibleStyles.map((preset) => {
            const isSelected = preset.id === selectedStyleId;
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectStyle(preset.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/60'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-medium text-slate-950">
                      {preset.label}
                    </span>
                    <span className="text-xs text-slate-500">
                      {preset.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {preset.summary}
                  </p>
                </div>
                {isSelected && (
                  <span
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-700 text-white shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hairline divider */}
      <div className="border-t border-slate-100" />

      {/* Section 3: Custom Style Direction */}
      <div>
        <label
          htmlFor="custom-style-note"
          className="block text-sm font-medium text-slate-900 mb-1.5"
        >
          {selectedStyleId === 'custom-design'
            ? 'Custom voice direction'
            : 'Optional style direction'}
        </label>
        <input
          id="custom-style-note"
          type="text"
          value={customStyleNote}
          onChange={(e) => onChangeCustomStyleNote(e.target.value)}
          placeholder="e.g., Speak warmly, slow down on the last sentence"
          maxLength={240}
          className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 transition-colors"
        />
        <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
          Fine-tune tone, pacing, or emotion. You can also add inline cues like{' '}
          <code className="font-mono text-slate-700">&lt;breath&gt;</code> or{' '}
          <code className="font-mono text-slate-700">&lt;laugh&gt;</code> in your script.
        </p>
      </div>
    </aside>
  );
}
