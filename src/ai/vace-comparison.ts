// Fixed comparison only. Never resolve a model alias or infer a fallback.
export const VACE = {
    approval: 'fixed-floor-ball-vace-10-step-v3',
    spaceRevision: '564c1ad559de20a6d59d94364e2d7d035d20ba65',
    id: 'Wan-AI/Wan2.1-VACE-1.3B-diffusers',
    revision: 'ec4d2cb062b548996b179d493fdd05340de702a1',
    conditioningSha256: '6214690cc0186c39b3b8ad8ad68fdcdb6f7286d577f0980040db9aafa1da800d',
    pixelSha256: 'a437444499bea45ad9f8734c7fcb4b99283c0af2d8c1e0b63823d3e6f4ec1bfe',
    promptSha256: '6e19efe6df43178283251c503164368869e869f11166adc567b95d5801794acd',
    steps: 10,
    reservationSeconds: 120,
    // A 30-second margin covers the previously observed scheduler overrun.
    minimumFreeSeconds: 150,
} as const;
