/**
 * Flow-Matching ODE Sampler for VoxCPM2
 * 1:1 Parity with OpenBMB LocDiT CFM Euler Solver:
 * - Cosine sway schedule & standard uniform Euler discretization
 * - Box-Muller Gaussian noise sampling x_0 ~ N(0, I)
 * - Classifier-Free Guidance (CFG): v_pred = v_uncond + cfg * (v_cond - v_uncond)
 * - Euler step: x_t = x_t + v_pred * dt
 */

export interface FlowMatchingConfig {
  steps?: number; // default 10
  cfg?: number; // default 2.0
  swayCoef?: number; // default 1.0 (sway cosine schedule)
  useSwaySchedule?: boolean;
}

export const DEFAULT_FM_CONFIG: Required<FlowMatchingConfig> = {
  steps: 10,
  cfg: 2.0,
  swayCoef: 1.0,
  useSwaySchedule: true,
};

/**
 * Box-Muller Gaussian noise sampling x_0 ~ N(0, I)
 */
export function sampleGaussianNoise(totalElements: number): Float32Array {
  const noise = new Float32Array(totalElements);
  for (let i = 0; i < totalElements; i += 2) {
    const u1 = Math.max(1e-12, Math.random());
    const u2 = Math.random();
    const radius = Math.sqrt(-2.0 * Math.log(u1));
    const theta = 2.0 * Math.PI * u2;

    noise[i] = radius * Math.cos(theta);
    if (i + 1 < totalElements) {
      noise[i + 1] = radius * Math.sin(theta);
    }
  }
  return noise;
}

/**
 * Generate time schedule for flow matching.
 * If useSwaySchedule is enabled:
 * t = t + sway * (cos(pi/2 * t) - 1 + t)
 */
export function buildTimeSchedule(
  steps: number = 10,
  useSway: boolean = true,
  swayCoef: number = 1.0
): Float32Array {
  const tSpan = new Float32Array(steps + 1);
  for (let i = 0; i <= steps; i++) {
    // Discretize from 1.0 to 0.0 (or 0.0 to 1.0 depending on CFM direction)
    const rawT = 1.0 - i / steps;
    if (useSway) {
      const swayed = rawT + swayCoef * (Math.cos((Math.PI / 2.0) * rawT) - 1.0 + rawT);
      tSpan[i] = Math.max(0.0, Math.min(1.0, swayed));
    } else {
      tSpan[i] = rawT;
    }
  }
  return tSpan;
}

/**
 * Executes the Euler ODE solver loop with Classifier-Free Guidance (CFG).
 *
 * @param x0 Initial Gaussian latent noise x_0 ~ N(0, I)
 * @param evaluateVelocity Callback evaluating [v_cond, v_uncond] at state (x_t, t)
 * @param config Flow matching parameters (steps, cfg, sway)
 */
export async function solveFlowMatchingEuler(
  x0: Float32Array,
  evaluateVelocity: (
    x_t: Float32Array,
    t: number
  ) => Promise<{ v_cond: Float32Array; v_uncond: Float32Array }>,
  config: FlowMatchingConfig = {}
): Promise<Float32Array> {
  const { steps, cfg, swayCoef, useSwaySchedule } = {
    ...DEFAULT_FM_CONFIG,
    ...config,
  };

  const schedule = buildTimeSchedule(steps, useSwaySchedule, swayCoef);
  let x_t = new Float32Array(x0);
  const n = x0.length;

  for (let i = 0; i < steps; i++) {
    const tCurrent = schedule[i];
    const tNext = schedule[i + 1];
    const dt = tNext - tCurrent; // directed step

    // 1. Evaluate conditional and unconditional velocities
    const { v_cond, v_uncond } = await evaluateVelocity(x_t, tCurrent);

    // 2. Apply Classifier-Free Guidance (CFG):
    // v_pred = v_uncond + cfg * (v_cond - v_uncond)
    for (let j = 0; j < n; j++) {
      const v_pred = v_uncond[j] + cfg * (v_cond[j] - v_uncond[j]);
      // 3. Euler integration step: x_t = x_t + v_pred * dt
      x_t[j] += v_pred * dt;
    }
  }

  return x_t;
}

