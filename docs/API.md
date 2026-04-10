# API 接口文档

**Base URL**: `http://localhost:3001/api`

所有请求/响应均为 JSON 格式，`Content-Type: application/json`。

---

## 通用响应格式

### 成功响应
```json
{
  "id": 1,
  "name": "温度传感器",
  ...
}
```

### 错误响应
```json
{
  "error": "模板名称不能为空"
}
```

HTTP 状态码: `400` 参数错误 / `404` 不存在 / `500` 服务端错误

---

## 1. 健康检查

### GET /health

系统健康状态。

**响应**
```json
{
  "status": "ok",
  "version": "0.1.0",
  "dbStatus": "connected",
  "brokerStatus": "connected",
  "brokerMode": "internal",
  "timestamp": "2026-04-10T12:00:00.000Z"
}
```

---

## 2. Broker 管理

### GET /broker/info

获取 Broker 信息与连接测试。

**响应**
```json
{
  "mode": "internal",
  "host": "127.0.0.1",
  "tcpPort": 1883,
  "wsPort": 8084,
  "wsUrl": "ws://127.0.0.1:8084/mqtt",
  "connected": true,
  "lastTestAt": "2026-04-10T12:00:00.000Z",
  "connectionTest": {
    "success": true,
    "message": "Internal broker is running",
    "wsUrl": "ws://127.0.0.1:8084/mqtt"
  }
}
```

---

## 3. 设备模板

### GET /templates

查询模板列表。

**查询参数**

| 参数 | 类型 | 说明 |
|------|------|------|
| page | number | 页码（暂未实现分页） |

**响应**
```json
{
  "total": 3,
  "templates": [
    {
      "id": 1,
      "name": "温度传感器",
      "deviceType": "temperature",
      "topicBusiness": "device/${deviceId}/telemetry",
      "topicControl": "device/${deviceId}/command",
      "topicHeartbeat": "device/${deviceId}/heartbeat",
      "reportIntervalMs": 5000,
      "heartbeatIntervalMs": 30000,
      "propertySchema": [
        {
          "name": "temperature",
          "type": "number",
          "defaultValue": 25,
          "allowCommandOverride": true
        }
      ],
      "defaultStrategy": {},
      "autoModeConfig": {},
      "createdAt": "2026-04-10 12:00:00",
      "updatedAt": "2026-04-10 12:00:00"
    }
  ]
}
```

### POST /templates

创建模板。

**请求体**
```json
{
  "name": "湿度传感器",
  "deviceType": "humidity",
  "topicBusiness": "device/${deviceId}/telemetry",
  "topicControl": "device/${deviceId}/command",
  "topicHeartbeat": "device/${deviceId}/heartbeat",
  "reportIntervalMs": 5000,
  "heartbeatIntervalMs": 30000,
  "propertySchema": [
    {
      "name": "humidity",
      "type": "number",
      "defaultValue": 60,
      "allowCommandOverride": true
    }
  ],
  "defaultStrategy": {},
  "autoModeConfig": {}
}
```

**字段约束**
- `name` **必填**
- `deviceType` **必填**
- `topicBusiness` / `topicControl` / `topicHeartbeat` **必填**，必须包含 `${deviceId}`

**响应** `201 Created`
```json
{
  "id": 2,
  "name": "湿度传感器",
  ...
}
```

### PUT /templates/:id

更新模板。

**请求体**（部分更新）
```json
{
  "name": "新名称",
  "reportIntervalMs": 10000
}
```

**响应** `200 OK`
```json
{
  "id": 2,
  "name": "新名称",
  ...
}
```

### DELETE /templates/:id

删除模板（级联删除关联实例）。

**响应** `200 OK`
```json
{
  "message": "Template deleted"
}
```

---

## 4. 设备实例

### GET /instances

查询实例列表。

**查询参数**

| 参数 | 类型 | 说明 |
|------|------|------|
| templateId | number | 按模板过滤 |
| enabled | boolean | `true`/`false` |
| currentMode | string | `manual`/`auto` |
| currentStatus | string | `stopped`/`running` |

**响应**
```json
{
  "total": 10,
  "instances": [
    {
      "id": 1,
      "deviceId": "temp-001",
      "templateId": 1,
      "enabled": true,
      "currentMode": "manual",
      "currentStatus": "stopped",
      "onlineStatus": "offline",
      "reportIntervalMs": 5000,
      "heartbeatIntervalMs": 30000,
      "runtimeParams": {},
      "lastReportAt": null,
      "lastHeartbeatAt": null,
      "createdAt": "2026-04-10 12:00:00",
      "updatedAt": "2026-04-10 12:00:00"
    }
  ]
}
```

### POST /instances

创建单个实例。

**请求体**
```json
{
  "deviceId": "temp-001",
  "templateId": 1,
  "enabled": true,
  "currentMode": "manual",
  "reportIntervalMs": 5000
}
```

**字段约束**
- `deviceId` **必填**，唯一
- `templateId` **必填**

**响应** `201 Created`
```json
{
  "id": 11,
  "deviceId": "temp-001",
  "templateId": 1,
  "enabled": true,
  "currentMode": "manual",
  "currentStatus": "stopped",
  "onlineStatus": "offline",
  "businessTopic": "device/temp-001/telemetry",
  "controlTopic": "device/temp-001/command",
  "heartbeatTopic": "device/temp-001/heartbeat"
}
```

### POST /instances/batch

批量生成实例。

**请求体**
```json
{
  "templateId": 1,
  "prefix": "temp-",
  "count": 10,
  "startIndex": 1,
  "padding": 3
}
```

**字段约束**
- `templateId` **必填**
- `prefix` **必填**
- `count` 1~1000

**响应** `201 Created`
```json
{
  "created": 10,
  "skipped": 0,
  "instances": [
    {
      "id": 1,
      "deviceId": "temp-001",
      "templateId": 1,
      ...
    }
  ]
}
```

### PUT /instances/:id

更新实例。

**请求体**（部分更新）
```json
{
  "enabled": false,
  "currentMode": "auto"
}
```

**响应** `200 OK`

### DELETE /instances/:id

删除实例。

**响应** `200 OK`

---

## 5. 设备运行时

### POST /runtime/devices/:deviceId/start

启动设备。

**响应**
```json
{
  "message": "Device started",
  "deviceId": "temp-001"
}
```

**错误**
- `404` 实例不存在
- `400` 实例已禁用
- `500` MQTT 连接失败

### POST /runtime/devices/:deviceId/stop

停止设备。

**响应**
```json
{
  "message": "Device stopped",
  "deviceId": "temp-001"
}
```

### PUT /runtime/devices/:deviceId/mode

切换运行模式。

**请求体**
```json
{
  "mode": "auto"
}
```

**mode 值**: `manual` / `auto`

**响应**
```json
{
  "message": "Mode updated",
  "deviceId": "temp-001",
  "mode": "auto"
}
```

### PUT /runtime/devices/:deviceId/strategy

更新运行策略。

**请求体**
```json
{
  "propName": "temperature",
  "config": {
    "type": "sine",
    "amplitude": 5,
    "period": 30,
    "center": 25
  }
}
```

**策略类型**

| type | 参数 | 说明 |
|------|------|------|
| `fixed` | `value` | 固定值 |
| `random` | `min`, `max` 或 `candidates[]` | 随机值 |
| `sine` | `amplitude`, `period`, `center` | 正弦波 |
| `step` | `stepSize`, `stepInterval`, `min`, `max` | 步进 |

**响应**
```json
{
  "message": "Strategy updated",
  "deviceId": "temp-001",
  "propName": "temperature"
}
```

### GET /runtime/status

运行状态摘要。

**响应**
```json
{
  "runningCount": 2,
  "blackboard": {
    "deviceCount": 2,
    "autoModeCount": 1,
    "version": 688,
    "lastTickAt": "2026-04-10T13:17:34.000Z"
  },
  "scheduler": {
    "isRunning": true,
    "intervalMs": 1000,
    "tickCount": 688
  },
  "devices": [
    {
      "deviceId": "temp-001",
      "templateId": 1,
      "mode": "auto",
      "status": "running"
    }
  ]
}
```

---

## 6. 规则管理

### GET /rules

查询规则列表。

**查询参数**

| 参数 | 类型 | 说明 |
|------|------|------|
| ruleType | string | `control`/`physical` |
| enabled | boolean | `true`/`false` |
| sourceDeviceId | string | 按源设备过滤 |

**响应**
```json
{
  "total": 4,
  "rules": [
    {
      "id": 1,
      "name": "温度触发风扇",
      "ruleType": "control",
      "sourceDeviceId": "temp-001",
      "targetDeviceId": "fan-001",
      "condition": {
        "field": "temperature",
        "operator": "gte",
        "value": 30
      },
      "action": {
        "command": {
          "power": true
        }
      },
      "cooldownMs": 5000,
      "enabled": true,
      "createdAt": "2026-04-10 12:00:00",
      "updatedAt": "2026-04-10 12:00:00"
    }
  ]
}
```

**操作符**: `gte` `lte` `gt` `lt` `eq` `neq`

### POST /rules

创建规则。

**请求体（控制规则）**
```json
{
  "name": "温度触发风扇",
  "ruleType": "control",
  "sourceDeviceId": "temp-001",
  "targetDeviceId": "fan-001",
  "condition": {
    "field": "temperature",
    "operator": "gte",
    "value": 30
  },
  "action": {
    "command": {
      "power": true
    }
  },
  "cooldownMs": 5000,
  "enabled": true
}
```

**请求体（物理反应规则）**
```json
{
  "name": "风扇降温",
  "ruleType": "physical",
  "sourceDeviceId": "fan-001",
  "targetDeviceId": "temp-001",
  "condition": {
    "field": "power",
    "operator": "eq",
    "value": true
  },
  "action": {
    "command": {
      "type": "step",
      "stepSize": -2,
      "stepInterval": 5000,
      "min": 10,
      "max": 40
    }
  },
  "cooldownMs": 10000,
  "enabled": true
}
```

**字段约束**
- `name` **必填**
- `ruleType` **必填**: `control` / `physical`
- `sourceDeviceId` **必填**
- `targetDeviceId` **必填**
- `condition` **必填**
- `action` **必填**

**响应** `201 Created`

### PUT /rules/:id

更新规则。

**响应** `200 OK`

### DELETE /rules/:id

删除规则。

**响应** `200 OK`

---

## 7. 日志

### GET /logs

查询日志。

**查询参数**

| 参数 | 类型 | 说明 |
|------|------|------|
| deviceId | string | 按设备过滤 |
| eventType | string | 按事件类型过滤 |
| level | string | `info`/`warn`/`error`/`debug` |
| limit | number | 返回条数，默认 100 |

**响应**
```json
{
  "total": 100,
  "entries": [
    {
      "id": 1,
      "timestamp": "2026-04-10T13:06:02.000Z",
      "level": "info",
      "eventType": "telemetry_report",
      "deviceId": "temp-001",
      "topic": "device/temp-001/telemetry",
      "message": "telemetry_report",
      "dataJson": "{\"temperature\":25.15,\"power\":false}"
    }
  ]
}
```

### POST /logs/clear

清空日志。

**响应**
```json
{
  "message": "Logs cleared"
}
```

---

## 8. 事件类型参考

| eventType | 说明 |
|-----------|------|
| `config_loaded` | 配置加载 |
| `db_ready` | 数据库就绪 |
| `broker_started` | Broker 启动 |
| `app_ready` | 应用就绪 |
| `template_created` | 模板创建 |
| `template_updated` | 模板更新 |
| `template_deleted` | 模板删除 |
| `instance_created` | 实例创建 |
| `instances_batch_created` | 批量实例创建 |
| `instance_updated` | 实例更新 |
| `instance_deleted` | 实例删除 |
| `device_started` | 设备启动 |
| `device_stopped` | 设备停止 |
| `telemetry_report` | 业务数据上报 |
| `control_message_received` | 收到控制命令 |
| `control_command_applied` | 控制命令生效 |
| `strategy_updated` | 策略更新 |
| `device_mode_changed` | 模式切换 |
| `rule_created` | 规则创建 |
| `rule_updated` | 规则更新 |
| `rule_deleted` | 规则删除 |
| `rule_triggered` | 规则触发 |
| `rule_suppressed` | 规则抑制（冷却中） |
| `physical_reaction_applied` | 物理反应应用 |
| `physical_reaction_reverted` | 物理反应恢复 |

---

## 9. 错误码

| HTTP 状态码 | 说明 |
|-------------|------|
| `400` | 请求参数错误 |
| `404` | 资源不存在 |
| `500` | 服务端内部错误 |
