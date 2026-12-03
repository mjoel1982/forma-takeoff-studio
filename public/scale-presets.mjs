// Architectural scale presets. A preset says how many paper inches equal one real foot.
// feet per pixel = (1 / paperInchesPerFoot) / pixelsPerInch, where pixelsPerInch is the
// sheet's original PDF page resolution. Pure functions: no DOM, no project state.

export const SCALE_PRESETS = {
  '1/4': { label: '¼″ = 1′', paper: 1 / 4 },
  '1/8': { label: '⅛″ = 1′', paper: 1 / 8 },
  '3/16': { label: '3/16″ = 1′', paper: 3 / 16 },
  '3/8': { label: '⅜″ = 1′', paper: 3 / 8 },
  '1/2': { label: '½″ = 1′', paper: 1 / 2 },
  '3/4': { label: '¾″ = 1′', paper: 3 / 4 },
  '1': { label: '1″ = 1′', paper: 1 },
};

export function presetScale(key, pixelsPerInch) {
  const preset = SCALE_PRESETS[key];
  if (!preset) throw new Error(`Unknown scale preset: ${key}`);
  if (!Number.isFinite(pixelsPerInch) || pixelsPerInch <= 0) {
    throw new Error('This sheet has no original page-size metadata, so a preset cannot be applied.');
  }
  return (1 / preset.paper) / pixelsPerInch;
}

// Quarter-inch presets were saved before the other presets existed, so they keep the old name.
export function presetSource(key) {
  return key === '1/4' ? 'quarter-preset' : `preset-${key.replace('/', '-')}`;
}

// The label for a saved sheet scaleSource, or null when the source is not a preset.
export function presetName(source) {
  if (!source) return null;
  const key = Object.keys(SCALE_PRESETS).find(k => presetSource(k) === source);
  return key ? SCALE_PRESETS[key].label : null;
}
