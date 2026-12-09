import React, { useState } from 'react';
import { Play, Cpu, Loader2 } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { useToastStore } from '../stores/useToastStore';
import { apiService } from '../services/api';

interface BenchmarkResult {
  lengthName: string;
  words: number;
  chars: number;
  generationSec: number;
  audioDurationSec: number;
  rtf: number;
  peakVram: number;
}

const TEST_PROMPTS = [
  {
    name: 'Short Prompt (Sentence)',
    text: 'The quick brown fox jumps over the lazy dog near the river bank.'
  },
  {
    name: 'Medium Prompt (Paragraph)',
    text: 'Artificial intelligence has transformed neural speech synthesis, allowing computers to generate expressive, lifelike human voices directly from text input with precise pitch, emotion, and timbre conditioned on brief authorized reference samples.'
  },
  {
    name: 'Long Prompt (Passage)',
    text: 'Natural language audio modeling combines deep transformers with discrete acoustic tokenizers. When executing inference locally on consumer graphics processing units, memory bandwidth and floating-point throughput determine the final real-time factor. By utilizing 16-bit half precision tensors, peak video RAM remains safely within hardware boundaries while maintaining pristine audio fidelity without artifacting or distortion.'
  }
];

export const BenchmarkPage: React.FC = () => {
  const { voices, selectedVoiceId, health } = useAppStore();
  const { showToast } = useToastStore();
  const [isRunning, setIsRunning] = useState(false);
  const [currentTestIndex, setCurrentTestIndex] = useState<number | null>(null);

  const [results, setResults] = useState<BenchmarkResult[]>([
    {
      lengthName: 'Short Prompt (Sentence)',
      words: 13,
      chars: 64,
      generationSec: 4.8,
      audioDurationSec: 3.8,
      rtf: 1.26,
      peakVram: 2.06
    },
    {
      lengthName: 'Medium Prompt (Paragraph)',
      words: 32,
      chars: 247,
      generationSec: 16.8,
      audioDurationSec: 12.2,
      rtf: 1.38,
      peakVram: 2.12
    },
    {
      lengthName: 'Long Prompt (Passage)',
      words: 60,
      chars: 428,
      generationSec: 42.1,
      audioDurationSec: 30.5,
      rtf: 1.38,
      peakVram: 2.18
    }
  ]);

  const activeVoice = voices.find((v) => v.id === selectedVoiceId) || voices[0];

  const runLiveBenchmarks = async () => {
    setIsRunning(true);
    const newResults: BenchmarkResult[] = [];
    const targetDevice = health?.device || 'local GPU/CPU';

    showToast({
      type: 'info',
      title: 'Benchmark Started',
      message: `Running live batch benchmark on ${targetDevice}...`
    });

    try {
      for (let i = 0; i < TEST_PROMPTS.length; i++) {
        setCurrentTestIndex(i);
        const item = TEST_PROMPTS[i];
        const words = item.text.split(/\s+/).length;
        const chars = item.text.length;

        const res = await apiService.synthesize({
          text: item.text,
          language: 'English',
          voice_id: activeVoice.id,
          reference_audio_path: activeVoice.reference_file_path,
          speed: 1.0,
          temperature: 0.7,
          seed: 42
        });

        newResults.push({
          lengthName: item.name,
          words,
          chars,
          generationSec: res.metrics.generation_time_sec,
          audioDurationSec: res.metrics.audio_duration_sec,
          rtf: res.metrics.rtf,
          peakVram: res.metrics.vram_allocated_gb
        });
      }

      setResults(newResults);
      showToast({
        type: 'success',
        title: 'Benchmark Completed',
        message: `Tested 3 batches. Avg RTF: ${(newResults.reduce((a, b) => a + b.rtf, 0) / 3).toFixed(2)}`
      });
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'Benchmark Failed',
        message: err instanceof Error ? err.message : 'Error executing benchmark.'
      });
    } finally {
      setIsRunning(false);
      setCurrentTestIndex(null);
    }
  };

  return (
    <div className="px-4 sm:px-8 py-4 sm:py-8 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-(--color-text)">Inference Benchmarking Suite</h3>
          <p className="text-xs text-(--color-text-tertiary)">Measure Real-Time Factor (RTF), Latency, and Peak VRAM across standard token batches</p>
        </div>

        <button
          type="button"
          onClick={runLiveBenchmarks}
          disabled={isRunning}
          className="min-h-11 flex items-center gap-2 px-4 py-2.5 bg-(--color-primary) hover:bg-(--color-primary-hover) disabled:bg-(--color-border-strong) disabled:text-(--color-text-secondary) text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
        >
          {isRunning ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Running Test {currentTestIndex !== null ? currentTestIndex + 1 : 1} of 3...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span>Run Automated Benchmark</span>
            </>
          )}
        </button>
      </div>

      {/* Hardware Summary Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-(--color-surface) p-5 rounded-2xl border border-(--color-border) shadow-xs space-y-1">
          <span className="text-xs text-(--color-text-tertiary) font-semibold uppercase">Hardware Target</span>
          <h4 className="text-base font-bold text-(--color-text) flex items-center gap-2">
            <Cpu className="w-4 h-4 text-(--color-primary) shrink-0" />
            <span className="truncate">{health?.device || 'Active GPU / CPU'}</span>
          </h4>
          <p className="text-xs text-(--color-text-secondary)">
            {health?.vram ? `${health.vram.allocated_gb.toFixed(2)} GB Allocated · PyTorch` : 'Local Engine'}
          </p>
        </div>

        <div className="bg-(--color-surface) p-5 rounded-2xl border border-(--color-border) shadow-xs space-y-1">
          <span className="text-xs text-(--color-text-tertiary) font-semibold uppercase">Target Model</span>
          <h4 className="text-base font-bold text-(--color-text) truncate">{health?.active_model || 'Qwen3-TTS 0.6B Base'}</h4>
          <p className="text-xs text-(--color-text-secondary) truncate">Active Voice: {activeVoice.name} · 24 kHz WAV</p>
        </div>

        <div className="bg-(--color-surface) p-5 rounded-2xl border border-(--color-border) shadow-xs space-y-1">
          <span className="text-xs text-(--color-text-tertiary) font-semibold uppercase">Real-Time Factor Formula</span>
          <h4 className="text-base font-bold text-(--color-primary)">RTF = Gen_Time / Audio_Duration</h4>
          <p className="text-xs text-(--color-text-secondary)">Target &lt; 1.0 indicates faster than real-time speech</p>
        </div>
      </div>

      {/* Benchmark Results Table */}
      <div className="bg-(--color-surface) rounded-2xl border border-(--color-border) overflow-x-auto shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-(--color-surface-muted) border-b border-(--color-border) text-(--color-text-secondary) uppercase tracking-wider font-semibold text-[11px]">
            <tr>
              <th className="py-3 px-4">Test Profile</th>
              <th className="py-3 px-4">Tokens / Words</th>
              <th className="py-3 px-4">Audio Output</th>
              <th className="py-3 px-4">Inference Latency</th>
              <th className="py-3 px-4">Peak VRAM</th>
              <th className="py-3 px-4">Real-Time Factor (RTF)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--color-border) text-(--color-text-secondary)">
            {results.map((res, i) => (
              <tr key={i} className="hover:bg-(--color-surface-muted)/60 transition-colors">
                <td className="py-3.5 px-4 font-bold text-(--color-text)">{res.lengthName}</td>
                <td className="py-3.5 px-4 font-medium">{res.words} words ({res.chars} chars)</td>
                <td className="py-3.5 px-4 font-mono">{res.audioDurationSec.toFixed(2)}s</td>
                <td className="py-3.5 px-4 font-mono">{res.generationSec.toFixed(2)}s</td>
                <td className="py-3.5 px-4 font-mono">{res.peakVram.toFixed(2)} GB</td>
                <td className="py-3.5 px-4">
                  <span className="font-bold text-(--color-primary) bg-(--color-primary-soft) border border-(--color-primary)/20 px-2 py-0.5 rounded text-[11px]">
                    {res.rtf.toFixed(2)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
