# 数据库文档

## 数据库类型

SQLite 3，位于 `backend/data/iot-simulator.db`

## 表结构

### migration_version

迁移版本记录。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INTEGER PK | 恒为 1 |
| version | INTEGER | 当前迁移版本号 |
| applied_at | TEXT | 应用时间 |

---

### app_settings

应用配置（键值对）。

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| key | TEXT | PK | 配置键 |
| value | TEXT | NOT NULL | 配置值 |
| updated_at | TEXT | NOT NULL, DEFAULT now | 更新时间 |

---

### broker_settings

Broker 连接配置（单行）。

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PK, CHECK(id=1) | 恒为 1 |
| mode | TEXT | 'external'/'internal' | 连接模式 |
| host | TEXT | 默认 127.0.0.1 | Broker 主机 |
| tcp_port | INTEGER | 默认 1883 | TCP 端口 |
| ws_port | INTEGER | 默认 8083 | WebSocket 端口 |
| ws_url | TEXT | | WebSocket URL |
| username | TEXT | | 用户名 |
| password | TEXT | | 密码 |
| internal_tcp_port | INTEGER | 默认 1884 | 内置 Broker TCP 端口 |
| internal_ws_port | INTEGER | 默认 8084 | 内置 Broker WS 端口 |
| updated_at | TEXT | NOT NULL | 更新时间 |

---

### device_templates

设备模板。

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PK, AUTO | 模板 ID |
| name | TEXT | NOT NULL | 模板名称 |
| device_type | TEXT | NOT NULL | 设备类型 |
| topic_business | TEXT | NOT NULL | 业务 Topic 模板 |
| topic_control | TEXT | NOT NULL | 控制 Topic 模板 |
| topic_heartbeat | TEXT | NOT NULL | 心跳 Topic 模板 |
| report_interval_ms | INTEGER | NOT NULL, DEFAULT 5000 | 上报间隔 |
| heartbeat_interval_ms | INTEGER | NOT NULL, DEFAULT 30000 | 心跳间隔 |
| property_schema_json | TEXT | NOT NULL, DEFAULT '[]' | 属性字段定义 (JSON) |
| default_strategy_json | TEXT | NOT NULL, DEFAULT '{}' | 默认策略配置 (JSON) |
| auto_mode_config_json | TEXT | NOT NULL, DEFAULT '{}' | 自动模式配置 (JSON) |
| created_at | TEXT | NOT NULL | 创建时间 |
| updated_at | TEXT | NOT NULL | 更新时间 |

**property_schema_json 格式**
```json
[
  {
    "name": "temperature",
    "type": "number",
    "defaultValue": 25,
    "allowCommandOverride": true
  }
]
```

---

### device_instances

设备实例。

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PK, AUTO | 实例 ID |
| device_id | TEXT | NOT NULL, UNIQUE | 设备标识 |
| template_id | INTEGER | NOT NULL, FK→templates | 关联模板 |
| enabled | INTEGER | NOT NULL, DEFAULT 1 | 启用状态 (0/1) |
| current_mode | TEXT | 'manual'/'auto' | 运行模式 |
| current_status | TEXT | 'stopped'/'running' | 运行状态 |
| online_status | TEXT | 'offline'/'online' | 在线状态 |
| report_interval_ms | INTEGER | | 上报间隔（覆盖模板） |
| heartbeat_interval_ms | INTEGER | | 心跳间隔（覆盖模板） |
| runtime_params_json | TEXT | NOT NULL, DEFAULT '{}' | 运行时参数 (JSON) |
| last_report_at | TEXT | | 最后上报时间 |
| last_heartbeat_at | TEXT | | 最后心跳时间 |
| created_at | TEXT | NOT NULL | 创建时间 |
| updated_at | TEXT | NOT NULL | 更新时间 |

**索引**
- `idx_device_instances_template_id` (template_id)
- `idx_device_instances_device_id` (device_id)
- `idx_device_instances_enabled` (enabled)
- `idx_device_instances_status` (current_status)
- `idx_device_instances_mode` (current_mode)

---

### rule_definitions

规则定义。

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PK, AUTO | 规则 ID |
| name | TEXT | NOT NULL | 规则名称 |
| rule_type | TEXT | 'control'/'physical' | 规则类型 |
| source_device_id | TEXT | NOT NULL | 源设备 ID |
| target_device_id | TEXT | NOT NULL | 目标设备 ID |
| condition_json | TEXT | NOT NULL, DEFAULT '{}' | 条件 (JSON) |
| action_json | TEXT | NOT NULL, DEFAULT '{}' | 动作 (JSON) |
| cooldown_ms | INTEGER | NOT NULL, DEFAULT 5000 | 冷却时间 |
| enabled | INTEGER | NOT NULL, DEFAULT 1 | 启用状态 |
| created_at | TEXT | NOT NULL | 创建时间 |
| updated_at | TEXT | NOT NULL | 更新时间 |

**condition_json 格式**
```json
{
  "field": "temperature",
  "operator": "gte",
  "value": 30
}
```

**操作符**: `gte` `lte` `gt` `lt` `eq` `neq`

**action_json 格式（控制规则）**
```json
{
  "command": {
    "power": true
  }
}
```

**action_json 格式（物理反应）**
```json
{
  "command": {
    "type": "step",
    "stepSize": -2,
    "stepInterval": 5000,
    "min": 10,
    "max": 40
  }
}
```

**索引**
- `idx_rule_definitions_source` (source_device_id)
- `idx_rule_definitions_enabled` (enabled)

---

### runtime_logs

运行日志（环形缓冲）。

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PK, AUTO | 日志 ID |
| event_type | TEXT | NOT NULL | 事件类型 |
| level | TEXT | NOT NULL, DEFAULT 'info' | 日志级别 |
| device_id | TEXT | | 设备 ID |
| template_id | INTEGER | | 模板 ID |
| rule_id | INTEGER | | 规则 ID |
| topic | TEXT | | MQTT Topic |
| tick_id | TEXT | | Tick ID |
| command_id | TEXT | | 命令 ID |
| message | TEXT | | 消息摘要 |
| data_json | TEXT | DEFAULT '{}' | 详细数据 (JSON) |
| created_at | TEXT | NOT NULL | 创建时间 |

**索引**
- `idx_runtime_logs_event_type` (event_type)
- `idx_runtime_logs_device_id` (device_id)
- `idx_runtime_logs_created_at` (created_at)

---

## 存储策略

| 数据类型 | 存储位置 | 说明 |
|----------|----------|------|
| 配置数据 | SQLite 持久化 | 模板、实例、规则、Broker 设置 |
| 运行日志 | 内存环形缓冲 500 条 | 避免高频写入，重启丢失 |
| 设备运行时值 | 内存黑板 | 策略计算用，不持久化 |
| 心跳/上报时间戳 | SQLite | 用于状态查询 |
