import { Denomination, NoteSize, ConditionChecks, EvaluationResult, BanknotePreset } from '../types/cashCheck';

export const DENOMINATIONS: Denomination[] = [5, 10, 50, 100, 200];

export const DENOM_THEMES: Record<Denomination, {
  bg: string;
  border: string;
  text: string;
  accent: string;
  badgeBg: string;
  label: string;
  frontMotif: string;
  securityFeatures: string[];
}> = {
  200: {
    bg: 'bg-[#F5F3FF]',
    border: 'border-[#DDD6FE]',
    text: 'text-[#5B21B6]',
    accent: '#7C3AED',
    badgeBg: 'bg-[#7C3AED]',
    label: 'Two Hundred Birr',
    frontMotif: 'Dove of Peace & Modern Ethiopia',
    securityFeatures: ['Lion of Judah Watermark', 'Color-Shifting Thread', 'Tactile Bars (5 lines)', 'UV 200 Numeral Glow', 'Microtext "ETB"']
  },
  100: {
    bg: 'bg-[#ECFEFF]',
    border: 'border-[#A5F3FC]',
    text: 'text-[#0E7490]',
    accent: '#0891B2',
    badgeBg: 'bg-[#0891B2]',
    label: 'One Hundred Birr',
    frontMotif: 'Fasil Ghebbi (Enkulal Gemb Citadel)',
    securityFeatures: ['Lion of Judah Watermark', 'Windowed Security Thread', 'Tactile Bars (4 lines)', 'UV Fluorescent Fibers']
  },
  50: {
    bg: 'bg-[#ECFDF5]',
    border: 'border-[#A7F3D0]',
    text: 'text-[#047857]',
    accent: '#059669',
    badgeBg: 'bg-[#059669]',
    label: 'Fifty Birr',
    frontMotif: 'Modern Agriculture & Tractor Ploughing',
    securityFeatures: ['Lion Watermark', 'Embedded Thread', 'Tactile Bars (3 lines)', 'See-Through Register Mark']
  },
  10: {
    bg: 'bg-[#FFFBEB]',
    border: 'border-[#FDE68A]',
    text: 'text-[#B45309]',
    accent: '#D97706',
    badgeBg: 'bg-[#D97706]',
    label: 'Ten Birr',
    frontMotif: 'Coffee Harvest & Camel Caravan',
    securityFeatures: ['Lion Watermark', 'Security Thread', 'Tactile Bars (2 lines)']
  },
  5: {
    bg: 'bg-[#EFF6FF]',
    border: 'border-[#BFDBFE]',
    text: 'text-[#1D4ED8]',
    accent: '#2563EB',
    badgeBg: 'bg-[#2563EB]',
    label: 'Five Birr',
    frontMotif: 'Coffee Picking & Traditional Cattle',
    securityFeatures: ['Lion Watermark', 'Standard Security Thread', 'Tactile Bar (1 line)']
  }
};

export const NOTE_SIZES = [
  { id: 'full' as NoteSize, label: 'Full Note (100%)', desc: 'Complete note, no missing pieces' },
  { id: 'three_quarter' as NoteSize, label: '3/4 or More', desc: 'Full exchange value (100%) if genuine' },
  { id: 'half' as NoteSize, label: 'Half Note (1/4 to 3/4)', desc: 'Half exchange value (50%) with serial intact' },
  { id: 'less_quarter' as NoteSize, label: 'Less than 1/4', desc: 'Non-exchangeable (0 ETB value)' }
];

export const DEFAULT_CHECKS: ConditionChecks = {
  dirty: false,
  tear: false,
  hole: false,
  burnt: false,
  writing: false,
  uv: false
};

export const QUICK_PRESETS: BanknotePreset[] = [
  {
    id: 'preset-200-fit',
    name: '200 ETB Pristine Fit',
    badge: 'FIT',
    badgeClass: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
    denomination: 200,
    size: 'full',
    checks: { dirty: false, tear: false, hole: false, burnt: false, writing: false, uv: false },
    defect: null,
    description: 'Clean, crisp 200 ETB note with intact security threads. Meets all NBE standards for active recirculation.'
  },
  {
    id: 'preset-100-torn',
    name: '100 ETB Torn Margin (22mm)',
    badge: 'UNFIT',
    badgeClass: 'bg-[#FFF1F2] text-[#E11D48] border-[#FECDD3]',
    denomination: 100,
    size: 'full',
    checks: { dirty: true, tear: true, hole: false, burnt: false, writing: false, uv: false },
    defect: { label: 'Tear: 22 mm (>15 mm)', x: '58%', y: '12%', w: '16%', h: '42%', type: 'tear', dimensionMm: 22 },
    description: 'Tear exceeds NBE 15 mm maximum limit. Genuine note redeemable for 100 ETB, but must be retired from circulation.'
  },
  {
    id: 'preset-50-hole',
    name: '50 ETB Hole & Soiled',
    badge: 'UNFIT',
    badgeClass: 'bg-[#FFF1F2] text-[#E11D48] border-[#FECDD3]',
    denomination: 50,
    size: 'full',
    checks: { dirty: true, tear: false, hole: true, burnt: false, writing: false, uv: false },
    defect: { label: 'Hole: 14 mm² (>10 mm²)', x: '42%', y: '36%', w: '16%', h: '28%', type: 'hole', dimensionMm: 14 },
    description: 'Hole exceeds 10 mm² threshold with grease contamination. Retire from circulation, pay full 50 ETB face value.'
  },
  {
    id: 'preset-100-half',
    name: '100 ETB Half Note (50%)',
    badge: '50% EXCH',
    badgeClass: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
    denomination: 100,
    size: 'half',
    checks: { dirty: false, tear: false, hole: false, burnt: false, writing: false, uv: false },
    defect: { label: 'Missing Fragment (~50%)', x: '50%', y: '0%', w: '50%', h: '100%', type: 'missing' },
    description: 'Mutilated banknote with half of surface intact and visible serial number. Qualifies for 50% exchange value (50 ETB).'
  },
  {
    id: 'preset-200-fake',
    name: '200 ETB UV Anomaly (Suspicious)',
    badge: 'UV CHECK',
    badgeClass: 'bg-[#EEF2FF] text-[#4F46E5] border-[#C7D2FE]',
    denomination: 200,
    size: 'full',
    checks: { dirty: false, tear: false, hole: false, burnt: false, writing: false, uv: true },
    defect: { label: 'Fluorescent Anomaly', x: '24%', y: '26%', w: '30%', h: '48%', type: 'uv' },
    hasUvAnomaly: true,
    description: 'Paper glows intensely under 365nm UV light. Authentic cotton banknote paper does not glow. Hold note and verify watermark.'
  },
  {
    id: 'preset-50-defaced',
    name: '50 ETB Political Slogan',
    badge: 'REJECT (0 ETB)',
    badgeClass: 'bg-[#475569] text-white border-slate-600',
    denomination: 50,
    size: 'full',
    checks: { dirty: false, tear: false, hole: false, burnt: false, writing: true, uv: false },
    defect: { label: 'Political Inscription', x: '35%', y: '32%', w: '35%', h: '36%', type: 'writing' },
    description: 'Defaced with political/religious slogan. Under NBE currency directives, deliberately defaced notes have 0 ETB exchange value.'
  }
];

export function evaluateBanknote(
  denomination: Denomination,
  size: NoteSize,
  checks: ConditionChecks
): EvaluationResult {
  // Rule 1: UV or counterfeit alert
  if (checks.uv) {
    return {
      status: 'CHECK WITH UV',
      payout: 0,
      styleKey: 'review',
      explanation: 'Suspected counterfeit or security feature anomaly. Hold note and verify using 365nm UV blacklight, infrared detector, and Black Lion watermark before acceptance.',
      nbeDirectiveClause: 'NBE Directive No. BSD/01/2020: Mandatory Counterfeit Detection & Impoundment Protocol.',
      recommendation: 'Do not return to customer if confirmed counterfeit; issue NBE Seizure Acknowledgment Form.'
    };
  }

  // Rule 2: Political or religious writing
  if (checks.writing) {
    return {
      status: 'UNFIT',
      payout: 0,
      styleKey: 'unfit',
      explanation: 'Banknote contains political, religious, or defamatory slogans/drawings. Under NBE policy, deliberately defaced notes carry zero exchange value (0 ETB).',
      nbeDirectiveClause: 'NBE Banknote Standards, Section 4.3: Defacement and Inscriptions Policy.',
      recommendation: 'Reject redemption. Note is confiscated without compensation pursuant to central bank regulations.'
    };
  }

  // Rule 3: Fragmented less than 1/4
  if (size === 'less_quarter') {
    return {
      status: 'UNFIT',
      payout: 0,
      styleKey: 'unfit',
      explanation: 'Less than one quarter (25%) of the original note remains. Missing critical portions prevent authentication.',
      nbeDirectiveClause: 'NBE Directive on Mutilated Banknotes, Section 3.1: Minimum Residual Area Threshold.',
      recommendation: 'Non-exchangeable. Inform customer that residual portion does not meet the statutory 25% threshold.'
    };
  }

  const issues: string[] = [];
  if (checks.dirty) issues.push('heavy soil / grease stains');
  if (checks.tear) issues.push('tear exceeding 15 mm');
  if (checks.hole) issues.push('puncture or hole exceeding 10 mm²');
  if (checks.burnt) issues.push('burnt edges or pest erosion');

  // Rule 4: Half Note (1/4 to 3/4)
  if (size === 'half') {
    const halfVal = denomination / 2;
    return {
      status: 'EXCHANGEABLE',
      payout: halfVal,
      styleKey: 'partial',
      explanation: `Half note fragment (between 25% and 75% of surface present). Eligible for 50% statutory exchange value (${halfVal} ETB) provided at least one serial number is intact${issues.length > 0 ? ` (noted also: ${issues.join(', ')})` : ''}.`,
      nbeDirectiveClause: 'NBE Directive on Mutilated Currency, Clause 2.2: Partial Note Proportional Redemption.',
      recommendation: `Pay customer ${halfVal} ETB. File mutilated currency voucher and bundle for central bank submission.`
    };
  }

  // Rule 5: 3/4 or More Remaining
  if (size === 'three_quarter') {
    return {
      status: 'EXCHANGEABLE',
      payout: denomination,
      styleKey: 'partial',
      explanation: `Substantial note (75% or more present). Qualifies for 100% full face value exchange (${denomination} ETB) as genuine security features can be authenticated${issues.length > 0 ? ` (noted also: ${issues.join(', ')})` : ''}.`,
      nbeDirectiveClause: 'NBE Directive on Mutilated Currency, Clause 2.1: Full Value Mutilated Exchange.',
      recommendation: `Redeem at 100% face value (${denomination} ETB). Withdraw note from circulation.`
    };
  }

  // Rule 6: Full note with physical defects
  if (issues.length > 0) {
    return {
      status: 'UNFIT',
      payout: denomination,
      styleKey: 'unfit',
      explanation: `Genuine banknote unfit for circulation due to: ${issues.join(', ')}. Eligible for full replacement (${denomination} ETB) at bank counters, but must be retired from ATM and teller dispensing.`,
      nbeDirectiveClause: 'NBE Clean Note Policy Directive, Section 2: Fitness Criteria for Recirculation.',
      recommendation: `Credit customer ${denomination} ETB. Place in "Unfit Currency" sorting bundle for NBE return.`
    };
  }

  // Rule 7: Clean, intact note
  return {
    status: 'FIT',
    payout: denomination,
    styleKey: 'fit',
    explanation: 'Clean, intact banknote meeting all NBE fitness tolerances. Approved for immediate active teller and ATM recirculation.',
    nbeDirectiveClause: 'NBE Clean Note Policy, Section 1: Standard Circulation Quality.',
    recommendation: 'Accept and sort into active teller till or ATM cassette.'
  };
}
