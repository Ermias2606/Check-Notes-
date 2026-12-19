export type Denomination = 5 | 10 | 50 | 100 | 200;

export type NoteSize = 'full' | 'three_quarter' | 'half' | 'less_quarter';

export type NoteStatus = 'FIT' | 'UNFIT' | 'EXCHANGEABLE' | 'CHECK WITH UV';

export interface ConditionChecks {
  dirty: boolean;
  tear: boolean;
  hole: boolean;
  burnt: boolean;
  writing: boolean;
  uv: boolean;
}

export interface DefectItem {
  label: string;
  x: string;
  y: string;
  w: string;
  h: string;
  type: 'tear' | 'hole' | 'missing' | 'stain' | 'writing' | 'uv';
  dimensionMm?: number;
}

export interface BanknotePreset {
  id: string;
  name: string;
  badge: string;
  badgeClass: string;
  denomination: Denomination;
  size: NoteSize;
  checks: ConditionChecks;
  defect: DefectItem | null;
  description: string;
  hasUvAnomaly?: boolean;
}

export interface NoteLogEntry {
  id: string;
  time: string;
  date: string;
  denomination: Denomination;
  status: NoteStatus;
  payout: number;
  reason: string;
  checks: ConditionChecks;
  size: NoteSize;
  scanMethod: 'camera' | 'upload' | 'preset' | 'manual';
  aiVerified?: boolean;
}

export interface EvaluationResult {
  status: NoteStatus;
  payout: number;
  styleKey: 'fit' | 'unfit' | 'partial' | 'review';
  explanation: string;
  nbeDirectiveClause: string;
  recommendation: string;
}

export interface IdentificationResult {
  denomination: Denomination;
  confidence: number;
  label: string;
  colorName: string;
  source: 'cv-chroma' | 'ai-multimodal';
  motifs?: string[];
  series?: string;
  amharicText?: string;
}

export interface FrameMetrics {
  fps: number;
  luminance: number; // 0-255
  lightingStatus: 'Good' | 'Too Dark' | 'Too Bright';
  stability: number; // 0-100%
  detectedColorDenom?: Denomination;
  identifiedDenom?: IdentificationResult;
  noteInFrame: boolean;
}

export interface AiVerificationResult {
  detectedDenomination: number;
  status: NoteStatus;
  payout: number;
  confidence: number;
  defects: Array<{
    type: string;
    severity: string;
    description: string;
  }>;
  securityFeatures: {
    watermarkVisible: boolean;
    securityThreadVisible: boolean;
    serialNumberIntact: boolean;
    paperTextureAuthentic: boolean;
  };
  explanation: string;
  nbeRuleCitation: string;
}
