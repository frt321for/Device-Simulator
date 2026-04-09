import { DeviceState } from "./blackboard.js";
import { RuleDefinition } from "./rules.js";
import { logStructuredEvent, logger } from "../logger/index.js";

export interface PhysicalReactionResult {
  ruleId: number;
  ruleName: string;
  sourceDeviceId: string;
  targetDeviceId: string;
  applied: boolean;
  reason?: string;
  strategyChanged?: boolean;
}

export interface StrategySwitch {
  propName: string;
  fromConfig: Record<string, unknown>;
  toConfig: Record<string, unknown>;
  lastValue?: number;
  switchedAt: number;
}

export class PhysicalReactionEngine {
  private activeReactions: Map<string, StrategySwitch> = new Map(); // "deviceId:propName" -> switch

  evaluateSnapshot(
    rules: RuleDefinition[],
    devices: Map<string, DeviceState>,
    updateStrategy: (deviceId: string, propName: string, config: Record<string, unknown>) => boolean
  ): PhysicalReactionResult[] {
    const results: PhysicalReactionResult[] = [];
    const physicalRules = rules.filter(r => r.ruleType === "physical" && r.enabled);

    for (const rule of physicalRules) {
      const sourceDevice = devices.get(rule.sourceDeviceId);
      if (!sourceDevice || sourceDevice.status !== "running") {
        results.push({
          ruleId: rule.id!,
          ruleName: rule.name,
          sourceDeviceId: rule.sourceDeviceId,
          targetDeviceId: rule.targetDeviceId,
          applied: false,
          reason: `Source device ${rule.sourceDeviceId} not running`,
        });
        continue;
      }

      const targetDevice = devices.get(rule.targetDeviceId);
      if (!targetDevice || targetDevice.status !== "running") {
        results.push({
          ruleId: rule.id!,
          ruleName: rule.name,
          sourceDeviceId: rule.sourceDeviceId,
          targetDeviceId: rule.targetDeviceId,
          applied: false,
          reason: `Target device ${rule.targetDeviceId} not running`,
        });
        continue;
      }

      // Evaluate condition on source device
      const conditionMet = this.evaluateCondition(sourceDevice, rule.condition);
      
      if (conditionMet) {
        // Apply reaction strategy to target device
        const reactionKey = `${rule.targetDeviceId}:${rule.condition.field}`;
        const currentSwitch = this.activeReactions.get(reactionKey);
        const newStrategy = rule.action.command as Record<string, unknown>;

        if (!currentSwitch || JSON.stringify(currentSwitch.toConfig) !== JSON.stringify(newStrategy)) {
          // Strategy changed - need to switch
          const success = updateStrategy(rule.targetDeviceId, rule.condition.field, newStrategy);
          
          if (success) {
            // Track the switch for continuity
            this.activeReactions.set(reactionKey, {
              propName: rule.condition.field,
              fromConfig: currentSwitch?.toConfig ?? {},
              toConfig: newStrategy,
              lastValue: targetDevice.properties[rule.condition.field] as number | undefined,
              switchedAt: Date.now(),
            });

            logStructuredEvent("physical_reaction_applied", {
              ruleId: rule.id,
              ruleName: rule.name,
              sourceDeviceId: rule.sourceDeviceId,
              targetDeviceId: rule.targetDeviceId,
              propName: rule.condition.field,
              newStrategy: JSON.stringify(newStrategy),
              lastValue: targetDevice.properties[rule.condition.field],
            });

            results.push({
              ruleId: rule.id!,
              ruleName: rule.name,
              sourceDeviceId: rule.sourceDeviceId,
              targetDeviceId: rule.targetDeviceId,
              applied: true,
              strategyChanged: true,
            });
          } else {
            results.push({
              ruleId: rule.id!,
              ruleName: rule.name,
              sourceDeviceId: rule.sourceDeviceId,
              targetDeviceId: rule.targetDeviceId,
              applied: false,
              reason: "Failed to update strategy",
            });
          }
        } else {
          // Strategy already applied, no change needed
          results.push({
            ruleId: rule.id!,
            ruleName: rule.name,
            sourceDeviceId: rule.sourceDeviceId,
            targetDeviceId: rule.targetDeviceId,
            applied: true,
            strategyChanged: false,
          });
        }
      } else {
        // Condition not met - revert to base strategy if we had switched
        const reactionKey = `${rule.targetDeviceId}:${rule.condition.field}`;
        const currentSwitch = this.activeReactions.get(reactionKey);
        
        if (currentSwitch) {
          const baseStrategy = rule.action.command as Record<string, unknown>;
          // Revert to base (the "from" config of the switch)
          const success = updateStrategy(rule.targetDeviceId, rule.condition.field, currentSwitch.fromConfig);
          
          if (success) {
            logStructuredEvent("physical_reaction_reverted", {
              ruleId: rule.id,
              ruleName: rule.name,
              sourceDeviceId: rule.sourceDeviceId,
              targetDeviceId: rule.targetDeviceId,
              propName: rule.condition.field,
              revertedTo: JSON.stringify(currentSwitch.fromConfig),
            });

            this.activeReactions.delete(reactionKey);

            results.push({
              ruleId: rule.id!,
              ruleName: rule.name,
              sourceDeviceId: rule.sourceDeviceId,
              targetDeviceId: rule.targetDeviceId,
              applied: false,
              strategyChanged: true,
              reason: "Reverted to base strategy",
            });
          }
        } else {
          results.push({
            ruleId: rule.id!,
            ruleName: rule.name,
            sourceDeviceId: rule.sourceDeviceId,
            targetDeviceId: rule.targetDeviceId,
            applied: false,
            reason: `Condition not met: ${JSON.stringify(rule.condition)}`,
          });
        }
      }
    }

    return results;
  }

  private evaluateCondition(device: DeviceState, condition: { field: string; operator: string; value: unknown }): boolean {
    const value = device.properties[condition.field];
    if (value === undefined) return false;

    switch (condition.operator) {
      case "gte": return Number(value) >= Number(condition.value);
      case "lte": return Number(value) <= Number(condition.value);
      case "gt": return Number(value) > Number(condition.value);
      case "lt": return Number(value) < Number(condition.value);
      case "eq": return value === condition.value;
      case "neq": return value !== condition.value;
      default: return false;
    }
  }

  getActiveReactions(): Map<string, StrategySwitch> {
    return new Map(this.activeReactions);
  }

  clearReactions(targetDeviceId: string): void {
    for (const key of this.activeReactions.keys()) {
      if (key.startsWith(`${targetDeviceId}:`)) {
        this.activeReactions.delete(key);
      }
    }
  }
}
