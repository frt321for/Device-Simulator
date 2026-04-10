export interface StrategyConfig {
  type: "fixed" | "random" | "sine" | "step";
  // fixed
  value?: number | boolean | string;
  // random
  rangeMin?: number;
  rangeMax?: number;
  candidates?: (number | boolean | string)[];
  // sine
  amplitude?: number;
  period?: number;
  center?: number;
  // step
  stepSize?: number;
  stepInterval?: number;
  stepMin?: number;
  stepMax?: number;
}

export interface StrategyContext {
  tickCount: number;
  startTime: number;
  lastValue?: number;
  lastStepChange?: number;
  currentStep?: number;
  stepDirection?: number;
}

export interface PropertyStrategy {
  propName: string;
  config: StrategyConfig;
  context: StrategyContext;
}

export function generateValue(strategy: PropertyStrategy): number | boolean | string {
  const ctx = strategy.context;
  const cfg = strategy.config;

  switch (cfg.type) {
    case "fixed":
      return cfg.value ?? 0;

    case "random":
      if (cfg.candidates && cfg.candidates.length > 0) {
        return cfg.candidates[Math.floor(Math.random() * cfg.candidates.length)];
      }
      const min = cfg.rangeMin ?? 0;
      const max = cfg.rangeMax ?? 100;
      return Math.round((Math.random() * (max - min) + min) * 100) / 100;

    case "sine": {
      const amplitude = cfg.amplitude ?? 10;
      const period = cfg.period ?? 60; // seconds
      const center = cfg.center ?? 25;
      const elapsed = (Date.now() - ctx.startTime) / 1000;
      const value = center + amplitude * Math.sin((2 * Math.PI * elapsed) / period);
      ctx.lastValue = value;
      return Math.round(value * 100) / 100;
    }

    case "step": {
      const stepSize = cfg.stepSize ?? 1;
      const stepInterval = cfg.stepInterval ?? 10000; // ms
      const min = cfg.stepMin ?? 0;
      const max = cfg.stepMax ?? 100;

      if (ctx.currentStep === undefined) {
        ctx.currentStep = ctx.lastValue ?? min;
        ctx.lastStepChange = Date.now();
        ctx.stepDirection = 1;
      }

      const now = Date.now();
      if (now - (ctx.lastStepChange ?? 0) >= stepInterval) {
        ctx.currentStep += stepSize * (ctx.stepDirection ?? 1);
        if (ctx.currentStep >= max) {
          ctx.currentStep = max;
          ctx.stepDirection = -1;
        } else if (ctx.currentStep <= min) {
          ctx.currentStep = min;
          ctx.stepDirection = 1;
        }
        ctx.lastStepChange = now;
      }

      ctx.lastValue = ctx.currentStep;
      return ctx.currentStep;
    }

    default:
      return cfg.value ?? 0;
  }
}

export function generateBooleanValue(strategy: PropertyStrategy): boolean {
  const cfg = strategy.config;

  switch (cfg.type) {
    case "fixed":
      return Boolean(cfg.value);

    case "random":
      if (cfg.candidates && cfg.candidates.length > 0) {
        const idx = Math.floor(Math.random() * cfg.candidates.length);
        return Boolean(cfg.candidates[idx]);
      }
      return Math.random() > 0.5;

    case "step": {
      // Toggle at intervals
      const stepInterval = cfg.stepInterval ?? 30000;
      const ctx = strategy.context;
      if (ctx.lastStepChange === undefined) {
        ctx.lastStepChange = Date.now();
        ctx.currentStep = cfg.value ? 1 : 0;
      }
      if (Date.now() - ctx.lastStepChange >= stepInterval) {
        ctx.currentStep = ctx.currentStep === 1 ? 0 : 1;
        ctx.lastStepChange = Date.now();
      }
      return ctx.currentStep === 1;
    }

    default:
      return Boolean(cfg.value);
  }
}

export function generateStringValue(strategy: PropertyStrategy): string {
  const cfg = strategy.config;

  switch (cfg.type) {
    case "fixed":
      return String(cfg.value ?? "");

    case "random":
      if (cfg.candidates && cfg.candidates.length > 0) {
        const idx = Math.floor(Math.random() * cfg.candidates.length);
        return String(cfg.candidates[idx]);
      }
      return String(cfg.value ?? "");

    default:
      return String(cfg.value ?? "");
  }
}

export function createPropertyStrategies(
  propertySchema: Array<{ name: string; type: string; defaultValue: unknown }>,
  strategyConfig: Record<string, StrategyConfig>
): PropertyStrategy[] {
  return propertySchema.map(prop => {
    const cfg = strategyConfig[prop.name] ?? { type: "fixed" as const, value: prop.defaultValue };
    return {
      propName: prop.name,
      config: cfg,
      context: {
        tickCount: 0,
        startTime: Date.now(),
      },
    };
  });
}

export function updateStrategy(
  strategies: PropertyStrategy[],
  propName: string,
  newConfig: StrategyConfig
): boolean {
  const strategy = strategies.find(s => s.propName === propName);
  if (!strategy) return false;

  // Reset context for new strategy
  strategy.config = newConfig;
  strategy.context = {
    tickCount: 0,
    startTime: Date.now(),
  };
  return true;
}
