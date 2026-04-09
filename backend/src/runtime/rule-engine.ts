import mqtt from "mqtt";
import { DeviceInstance } from "../api/instances.js";
import { RuleDefinition, RuleCondition, RuleRepository } from "./rules.js";
import { DeviceRuntimeManager } from "./device-manager.js";
import { StateBlackboard, BlackboardSnapshot, DeviceState } from "./blackboard.js";
import { logStructuredEvent, logger } from "../logger/index.js";

export interface RuleEvaluationResult {
  ruleId: number;
  ruleName: string;
  sourceDeviceId: string;
  targetDeviceId: string;
  triggered: boolean;
  reason?: string;
  commandPublished?: boolean;
  cooldownRemaining?: number;
}

export class RuleEngine {
  private ruleRepo: RuleRepository;
  private blackboard: StateBlackboard;
  private runtimeManager: DeviceRuntimeManager;
  private mqttClient: mqtt.MqttClient;
  private cooldowns: Map<string, number> = new Map(); // "ruleId:sourceDeviceId" -> lastTriggeredAt

  constructor(
    ruleRepo: RuleRepository,
    blackboard: StateBlackboard,
    runtimeManager: DeviceRuntimeManager,
    mqttClient: mqtt.MqttClient
  ) {
    this.ruleRepo = ruleRepo;
    this.blackboard = blackboard;
    this.runtimeManager = runtimeManager;
    this.mqttClient = mqttClient;
  }

  evaluateSnapshot(snapshot: BlackboardSnapshot): RuleEvaluationResult[] {
    const results: RuleEvaluationResult[] = [];
    const now = Date.now();

    // Get all active control rules
    const rules = this.ruleRepo.findAll({ ruleType: "control", enabled: true });

    for (const rule of rules) {
      // Find source device state in snapshot
      const sourceDevice = snapshot.devices.get(rule.sourceDeviceId);
      if (!sourceDevice || sourceDevice.status !== "running") {
        results.push({
          ruleId: rule.id!,
          ruleName: rule.name,
          sourceDeviceId: rule.sourceDeviceId,
          targetDeviceId: rule.targetDeviceId,
          triggered: false,
          reason: `Source device ${rule.sourceDeviceId} not running`,
        });
        continue;
      }

      // Get target device instance for topic interpolation
      const targetDevice = this.blackboard.getDevice(rule.targetDeviceId);
      if (!targetDevice || targetDevice.status !== "running") {
        results.push({
          ruleId: rule.id!,
          ruleName: rule.name,
          sourceDeviceId: rule.sourceDeviceId,
          targetDeviceId: rule.targetDeviceId,
          triggered: false,
          reason: `Target device ${rule.targetDeviceId} not running`,
        });
        continue;
      }

      // Evaluate condition
      const conditionMet = this.evaluateCondition(sourceDevice, rule.condition);
      const cooldownKey = `${rule.id}:${rule.sourceDeviceId}`;
      const lastTriggeredAt = this.cooldowns.get(cooldownKey) ?? 0;
      const cooldownRemaining = Math.max(0, rule.cooldownMs - (now - lastTriggeredAt));

      if (!conditionMet) {
        results.push({
          ruleId: rule.id!,
          ruleName: rule.name,
          sourceDeviceId: rule.sourceDeviceId,
          targetDeviceId: rule.targetDeviceId,
          triggered: false,
          reason: `Condition not met: ${JSON.stringify(rule.condition)}`,
        });
        continue;
      }

      if (cooldownRemaining > 0) {
        results.push({
          ruleId: rule.id!,
          ruleName: rule.name,
          sourceDeviceId: rule.sourceDeviceId,
          targetDeviceId: rule.targetDeviceId,
          triggered: true,
          commandPublished: false,
          cooldownRemaining,
          reason: `Cooldown active: ${cooldownRemaining}ms remaining`,
        });
        logStructuredEvent("rule_suppressed", {
          ruleId: rule.id,
          ruleName: rule.name,
          sourceDeviceId: rule.sourceDeviceId,
          targetDeviceId: rule.targetDeviceId,
          reason: "cooldown",
          cooldownRemaining,
        });
        continue;
      }

      // Publish command to target device
      const targetRuntime = this.runtimeManager.getRunningDevice(rule.targetDeviceId);
      if (!targetRuntime) {
        results.push({
          ruleId: rule.id!,
          ruleName: rule.name,
          sourceDeviceId: rule.sourceDeviceId,
          targetDeviceId: rule.targetDeviceId,
          triggered: true,
          commandPublished: false,
          reason: "Target device not running",
        });
        continue;
      }

      const controlTopic = targetRuntime.template.topicControl.replace(/\$\{deviceId\}/g, rule.targetDeviceId);
      this.mqttClient.publish(controlTopic, JSON.stringify(rule.action.command), { qos: 1 });

      this.cooldowns.set(cooldownKey, now);

      logStructuredEvent("rule_triggered", {
        ruleId: rule.id,
        ruleName: rule.name,
        sourceDeviceId: rule.sourceDeviceId,
        targetDeviceId: rule.targetDeviceId,
        condition: JSON.stringify(rule.condition),
        command: JSON.stringify(rule.action.command),
        topic: controlTopic,
      });

      results.push({
        ruleId: rule.id!,
        ruleName: rule.name,
        sourceDeviceId: rule.sourceDeviceId,
        targetDeviceId: rule.targetDeviceId,
        triggered: true,
        commandPublished: true,
      });
    }

    return results;
  }

  private evaluateCondition(device: DeviceState, condition: RuleCondition): boolean {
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

  getCooldowns(): Map<string, number> {
    return new Map(this.cooldowns);
  }

  clearCooldown(ruleId: number): void {
    for (const key of this.cooldowns.keys()) {
      if (key.startsWith(`${ruleId}:`)) {
        this.cooldowns.delete(key);
      }
    }
  }
}
