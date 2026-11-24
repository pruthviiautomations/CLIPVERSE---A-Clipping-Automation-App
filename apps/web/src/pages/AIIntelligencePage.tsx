import React from 'react';
import { Brain, Sparkles, TrendingUp, Clock, BarChart2, Zap, AlertCircle } from 'lucide-react';
import { PageHeader, Section, Badge } from '../components/ui';

const RECOMMENDATIONS = [
  { type: 'timing', title: 'Post between 6–9 PM', description: 'Your GTA 6 clips get 3.2x more views when posted in the evening.', impact: 'High', icon: <Clock size={16} className="text-brand-blue" /> },
  { type: 'duration', title: 'Optimal clip duration: 45–75 seconds', description: 'Clips under 45s lose viewers. Clips over 90s drop off on TikTok.', impact: 'High', icon: <Zap size={16} className="text-brand-purple-light" /> },
  { type: 'platform', title: 'TikTok has highest reach for gaming', description: 'Your gaming clips see 2.4x higher engagement on TikTok vs YouTube Shorts.', impact: 'Medium', icon: <TrendingUp size={16} className="text-status-success" /> },
  { type: 'style', title: 'Captions increase completion rate', description: 'Clips with animated captions show 40% better watch-through rate.', impact: 'Medium', icon: <BarChart2 size={16} className="text-status-warning" /> },
];

const MODEL_PROVIDERS = [
  { name: 'OpenAI GPT-4o', purpose: 'Highlight detection & hook scoring', status: 'pending_key' },
  { name: 'OpenAI Whisper', purpose: 'Speech-to-text & auto-captions', status: 'pending_key' },
  { name: 'Claude 3.5 Sonnet', purpose: 'Transcript analysis (fallback)', status: 'pending_key' },
  { name: 'Deepgram', purpose: 'High-speed ASR alternative', status: 'pending_key' },
];

export function AIIntelligencePage() {
  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="AI Intelligence"
        subtitle="Performance-based recommendations powered by clip history"
      />

      {/* AI Status */}
      <div className="card p-4 mb-6 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-brand-purple/10 flex items-center justify-center shrink-0">
          <Brain size={20} className="text-brand-purple-light" />
        </div>
        <div>
          <p className="text-text-primary font-semibold text-sm mb-1">AI Engine Status</p>
          <p className="text-text-secondary text-xs leading-relaxed">
            AI analysis activates automatically once you have 10+ clips with performance data.
            Add your AI API keys in Settings → Connections to enable transcript analysis and hook detection.
          </p>
          <div className="flex items-center gap-2 mt-2">
            <div className="w-2 h-2 rounded-full bg-status-warning animate-pulse" />
            <span className="text-status-warning text-xs">Awaiting API credentials</span>
          </div>
        </div>
      </div>

      {/* Recommendations */}
      <Section title="Performance Recommendations" subtitle="Based on historical clip performance patterns">
        <div className="space-y-3">
          {RECOMMENDATIONS.map((rec, i) => (
            <div key={i} className="card p-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0">
                  {rec.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-text-primary font-semibold text-sm">{rec.title}</p>
                    <Badge variant={rec.impact === 'High' ? 'success' : 'info'}>{rec.impact} Impact</Badge>
                  </div>
                  <p className="text-text-secondary text-xs leading-relaxed">{rec.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* AI Model Providers */}
      <Section title="AI Model Configuration" subtitle="Connect providers in Settings → Connections">
        <div className="space-y-3">
          {MODEL_PROVIDERS.map((model, i) => (
            <div key={i} className="card p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-brand-purple/10 flex items-center justify-center shrink-0">
                <Sparkles size={16} className="text-brand-purple-light" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-text-primary font-semibold text-sm">{model.name}</p>
                <p className="text-text-muted text-xs">{model.purpose}</p>
              </div>
              <Badge variant="warning">Key Required</Badge>
            </div>
          ))}
        </div>
        <div className="mt-3 p-3 rounded-xl bg-status-info/10 border border-status-info/20">
          <p className="text-status-info text-xs flex items-start gap-1.5">
            <AlertCircle size={12} className="mt-0.5 shrink-0" />
            All AI processing happens in the cloud worker — API keys are never stored in the app bundle.
          </p>
        </div>
      </Section>
    </div>
  );
}
