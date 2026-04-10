# IoT Device Simulator

## 文档

- [API 接口](docs/API.md) - 所有 REST 端点
- [测试用例](docs/TEST.md) - 功能测试与验收标准
- [数据库](docs/DB.md) - 表结构详解
- [部署运维](docs/DEPLOY.md) - 部署与故障排查

## 启动

```bash
pnpm install
pnpm approve-builds
pnpm dev
```

前端 http://localhost:5173
调试台 http://localhost:5173/debug.html

## 从零搭建完整闭环

### 1. 连接 Broker

主应用 → **Broker 设置** → 确认状态显示"已连接"。默认内置 Broker 开箱即用。

### 2. 创建模板

**模板管理** → **新建模板**

填：
- 名称：`温度传感器`
- 类型：`temperature`
- Topic 保持默认（`device/${deviceId}/telemetry`）
- 点击 **添加字段**，填 `temperature`，类型选 **数字**
- 保存

再建一个：
- 名称：`风扇`
- 类型：`fan`
- 添加字段 `power`，类型选 **布尔**
- 保存

### 3. 创建设备

**实例管理** → **批量生成**

选"温度传感器"模板，前缀填 `temp-`，数量 `2` → 创建
选"风扇"模板，前缀填 `fan-`，数量 `1` → 创建

列表里出现 `temp-001`、`temp-002`、`fan-001`。

### 4. 启动设备

在 `temp-001` 行点 **▶ 启动**，状态变"运行中"。
在 `fan-001` 行点 **▶ 启动**。

### 5. 看实时数据

**运行监控** 页能看到运行中设备数。

或者去 **调试台**（http://localhost:5173/debug.html）：
1. 点 **连接**
2. 点 **+ 添加**
3. 名称填 `温度-001`，类型选 **数值型 (遥测+曲线)**
4. 订阅 Topic 填 `device/temp-001/telemetry`
5. 图表字段填 `temperature`
6. 点 **添加**

右侧实时出现温度曲线，每 5 秒更新一次。

### 6. 手动控制设备

在 **调试台** 再添加一个面板：
1. **+ 添加**
2. 名称 `风扇控制`，类型选 **控制型 (开关)**
3. 订阅 Topic `device/fan-001/telemetry`
4. 发布 Topic `device/fan-001/command`
5. 点 **添加**

面板里出现开关，切换开关 → 点 **发送命令** → 风扇的 power 值改变。

### 7. 配自动规则

**规则配置** → **新建规则**

**控制规则**（温度高了开风扇）：
- 名称：`温度触发风扇`
- 类型选 **控制规则**
- 源设备：`temp-001`
- 条件：`temperature` `≥` `30`
- 目标设备：`fan-001`
- 动作：`{"power": true}`
- 保存

再建一条（温度低了关风扇）：
- 名称：`温度降低关风扇`
- 源设备：`temp-001`
- 条件：`temperature` `<` `20`
- 目标设备：`fan-001`
- 动作：`{"power": false}`
- 保存

### 8. 配物理反应

**新建规则** → 类型选 **物理反应**

**风扇降温效果**：
- 名称：`风扇降温`
- 源设备：`fan-001`
- 条件：`power` `=` `true`
- 目标设备：`temp-001`
- 动作：`{"type":"step","stepSize":-2,"stepInterval":5000,"min":10,"max":40}`
- 保存

再建一条反向的：
- 名称：`风扇关闭升温`
- 条件：`power` `=` `false`
- 动作：`{"type":"step","stepSize":2,"stepInterval":5000,"min":10,"max":40}`
- 保存

### 9. 切自动模式看闭环

**实例管理** → 把 `temp-001` 的模式从"手动"切成 **自动**。

把 `temp-001` 的策略改成固定值 35：
- **实例管理** → 点 `temp-001` 的编辑（或直接通过 API）
- 或者在 **运行监控** 页观察

温度升到 30 以上 → 风扇自动开机 → 温度开始下降 → 降到 20 以下 → 风扇自动关机 → 温度回升。

调试台曲线图能看到完整的温度上升-下降循环。

## API 速查

```bash
# 查模板
curl http://localhost:3001/api/templates

# 创建设备
curl -X POST http://localhost:3001/api/instances \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"temp-003","templateId":1}'

# 启动设备
curl -X POST http://localhost:3001/api/runtime/devices/temp-003/start

# 查运行状态
curl http://localhost:3001/api/runtime/status

# 查日志（按设备过滤）
curl "http://localhost:3001/api/logs?deviceId=temp-001"
```

完整端点列表见下方。

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/templates` | 模板列表 |
| `POST` | `/api/templates` | `{"name":"","deviceType":"","topicBusiness":"","topicControl":"","topicHeartbeat":"","propertySchema":[]}` |
| `PUT` | `/api/templates/:id` | 更新模板 |
| `DELETE` | `/api/templates/:id` | 删除 |
| `GET` | `/api/instances` | 实例列表 |
| `POST` | `/api/instances` | `{"deviceId":"","templateId":1,"currentMode":"manual"}` |
| `POST` | `/api/instances/batch` | `{"templateId":1,"prefix":"temp-","count":10}` |
| `POST` | `/api/runtime/devices/:id/start` | 启动 |
| `POST` | `/api/runtime/devices/:id/stop` | 停止 |
| `PUT` | `/api/runtime/devices/:id/mode` | `{"mode":"auto"}` |
| `PUT` | `/api/runtime/devices/:id/strategy` | `{"propName":"temperature","config":{"type":"fixed","value":30}}` |
| `GET` | `/api/rules` | 规则列表 |
| `POST` | `/api/rules` | `{"name":"","ruleType":"control","sourceDeviceId":"","targetDeviceId":"","condition":{"field":"","operator":"gte","value":30},"action":{"command":{"power":true}}}` |
| `GET` | `/api/logs?deviceId=temp-001` | 日志 |
| `GET` | `/api/runtime/status` | 运行状态 |

## 项目结构

```
sim/
├── backend/src/
│   ├── api/          REST 路由
│   ├── broker/       Broker 管理
│   ├── config/       配置校验
│   ├── db/           SQLite 迁移
│   ├── logger/       日志
│   └── runtime/      设备运行 + 规则引擎
├── frontend/src/
│   ├── pages/        6 个页面
│   └── context/      主题
└── public/
    └── debug.html    独立调试台
```
