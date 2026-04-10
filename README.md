# IoT Device Simulator - 物联网设备模拟器

纯本地运行的通用物联网设备模拟器，支持 MQTT 双向通信、设备模板管理、批量实例生成、规则引擎、物理反馈闭环，以及独立的实时调试控制台。

---

## 🚀 快速开始

### 1. 环境要求
- Node.js 18+
- pnpm 8+

### 2. 安装依赖
```bash
pnpm install
pnpm approve-builds
```

### 3. 启动服务

#### 启动后端（端口 3001）
```bash
cd backend
pnpm dev
```

#### 启动前端（端口 5173）
```bash
cd frontend
pnpm dev
```

#### 同时启动（推荐）
```bash
pnpm dev
```

### 4. 访问
- **主应用**: http://localhost:5173
- **调试控制台**: http://localhost:5173/debug.html（独立页面，直连 MQTT Broker）

---

## 📖 使用指南

### 一、Broker 连接配置

1. 进入 **Broker 设置** 页面
2. 系统默认使用 **内置 Broker**（Aedes），启动即自动运行
3. 如需连接外部 EMQX（通过 SSH 隧道）：
   ```bash
   ssh aliyun2738 -N -L 1883:127.0.0.1:1883 -L 8083:127.0.0.1:8083 -L 18083:127.0.0.1:18083
   ```
4. 点击 **测试连接** 验证连接状态

### 二、创建设备模板

1. 进入 **模板管理** 页面
2. 点击 **新建模板**
3. 填写模板信息：
   - **模板名称**: 如 "温度传感器"
   - **设备类型**: 如 "temperature"
   - **业务 Topic**: `device/${deviceId}/telemetry`（必须包含 `${deviceId}`）
   - **控制 Topic**: `device/${deviceId}/command`
   - **心跳 Topic**: `device/${deviceId}/heartbeat`
   - **上报间隔**: 默认 5000ms
   - **心跳间隔**: 默认 30000ms
4. 添加 **属性字段**（如 temperature 数字型、power 布尔型）
5. 点击 **保存**

### 三、创建设备实例

#### 单个实例
1. 进入 **实例管理** 页面
2. 点击 **新建实例**
3. 选择模板，填写设备 ID（如 `temp-001`）
4. 选择运行模式（手动/自动）
5. 点击 **创建**

#### 批量生成
1. 点击 **批量生成**
2. 选择模板、前缀（如 `temp-`）、数量（如 10）
3. 自动生成 `temp-001` 到 `temp-010`

### 四、启动设备运行

1. 在实例列表中找到目标设备
2. 确保 **启用** 开关为开启状态
3. 点击 **启动** 按钮（▶）
4. 设备状态变为 **运行中**，开始发送 MQTT 消息

### 五、配置策略

设备启动后，可在运行中修改数据生成策略：
- **固定值**: 恒定输出
- **随机值**: 指定范围随机波动
- **正弦波**: 周期性波动（设置振幅、周期、中心值）
- **步进**: 阶梯式变化（设置步长、步间隔）

### 六、规则引擎

#### 控制规则（设备 → 设备）
示例：温度 ≥ 30°C 时自动开启风扇
1. 进入 **规则配置** 页面
2. 点击 **新建规则**
3. 选择 **控制规则** 类型
4. 设置源设备、条件（temperature ≥ 30）、目标设备、动作（power: true）
5. 设置冷却时间（防止重复触发）

#### 物理反应规则（状态 → 演化）
示例：风扇开启后温度下降，风扇关闭后温度回升
1. 创建 **物理反应** 规则
2. 设置条件（power = true）和目标策略（step 步长为负）
3. 设置反向规则（power = false → step 步长为正）

### 七、实时调试

1. 访问 **Debug Console**（http://localhost:5173/debug.html）
2. 输入 WebSocket URL（如 `ws://127.0.0.1:8083/mqtt`）
3. 点击 **连接**
4. 添加设备面板：
   - **控制型**: 开关控制设备
   - **数值型**: 显示实时温度曲线（Chart.js）
5. 查看实时消息日志

---

## 🏗️ 架构概览

```
┌─────────────────────────────────────────────┐
│ React 主应用 (Vite + TypeScript)             │
│ ┌─────────┬─────────┬─────────┬──────────┐  │
│ │ Broker  │ 模板    │ 实例    │ 规则     │  │
│ │ 设置    │ 管理    │ 管理    │ 配置     │  │
│ └──────────────────┴───────────────────┘  │
│ ┌─────────┬─────────┐                       │
│ │ 日志    │ 运行    │                       │
│ │ 监控    │ 监控    │                       │
│ └─────────┴─────────┘                       │
└────────────────┬────────────────────────────┘
                 │ REST API (proxy)
                 ▼
┌─────────────────────────────────────────────┐
│ Node.js 后端 (Express + SQLite)              │
│ ┌─────────────────────────────────────────┐ │
│ │ • Broker 管理 (外部优先 / 内置 Aedes)   │ │
│ │ • 设备运行时 (MQTT 连接 + 策略引擎)     │ │
│ │ • 规则引擎 (控制规则 + 物理反应)        │ │
│ │ • 状态黑板 + Tick 调度器                │ │
│ │ • 结构化日志 (环形缓冲 500 条)          │ │
│ └─────────────────────────────────────────┘ │
└─────────┬───────────────────────────┬───────┘
          │ SQLite                    │ MQTT
          ▼                           ▼
   ┌──────────────┐           ┌──────────────┐
   │ 配置持久化   │           │ Broker       │
   │ • 模板       │           │ • TCP 1883   │
   │ • 实例       │           │ • WS 8083    │
   │ • 规则       │           └──────┬───────┘
   │ • 日志       │                  │
   └──────────────┘                  ▼
                              ┌──────────────┐
                              │ 设备消息     │
                              │ 心跳消息     │
                              │ 控制命令     │
                              └──────┬───────┘
                                     │
                                     ▼
                              ┌──────────────┐
                              │ Debug Console │
                              │ • Chart.js   │
                              │ • 实时曲线   │
                              └──────────────┘
```

---

## 📡 API 参考

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/api/health` | 健康检查 |
| GET | `/api/broker/info` | Broker 信息与连接测试 |
| GET | `/api/templates` | 模板列表 |
| POST | `/api/templates` | 创建模板 |
| PUT | `/api/templates/:id` | 更新模板 |
| DELETE | `/api/templates/:id` | 删除模板 |
| GET | `/api/instances` | 实例列表（支持 filter） |
| POST | `/api/instances` | 创建实例 |
| POST | `/api/instances/batch` | 批量生成实例 |
| PUT | `/api/instances/:id` | 更新实例 |
| DELETE | `/api/instances/:id` | 删除实例 |
| GET | `/api/rules` | 规则列表 |
| POST | `/api/rules` | 创建规则 |
| PUT | `/api/rules/:id` | 更新规则 |
| DELETE | `/api/rules/:id` | 删除规则 |
| GET | `/api/logs` | 日志查询（deviceId/eventType/level 过滤） |
| POST | `/api/logs/clear` | 清空日志 |
| GET | `/api/runtime/status` | 运行状态（设备数、黑板、Tick） |
| POST | `/api/runtime/devices/:id/start` | 启动设备 |
| POST | `/api/runtime/devices/:id/stop` | 停止设备 |
| PUT | `/api/runtime/devices/:id/mode` | 切换运行模式 |
| PUT | `/api/runtime/devices/:id/strategy` | 更新策略 |

---

## ⚙️ 配置

环境变量（`backend/.env`）:
```env
PORT=3001
HOST=0.0.0.0

# 数据库路径
DB_PATH=./data/iot-simulator.db

# Broker 模式: external / internal
BROKER_MODE=external
BROKER_HOST=127.0.0.1
BROKER_TCP_PORT=1883
BROKER_WS_PORT=8083
BROKER_WS_URL=ws://127.0.0.1:8083/mqtt
BROKER_USERNAME=
BROKER_PASSWORD=

# 内置 Broker 端口
INTERNAL_BROKER_TCP_PORT=1884
INTERNAL_BROKER_WS_PORT=8084

APP_VERSION=0.1.0
```

---

## 🧪 验证清单

### 基础验证
- [ ] 后端启动成功，健康检查 `/api/health` 返回 200
- [ ] 前端页面正常加载，6 个导航页面均可访问
- [ ] 深浅色主题切换正常

### 功能验证
- [ ] 创建模板 → 编辑模板 → 删除模板
- [ ] 单实例创建 → 批量生成（10 台）
- [ ] 设备启动 → MQTT 消息发出 → 日志记录
- [ ] 设备停止 → MQTT 连接断开 → 状态更新
- [ ] 控制规则触发 → 目标设备收到命令
- [ ] 物理反应规则 → 温度曲线拐头

### Debug Console 验证
- [ ] 直连 Broker WebSocket 成功
- [ ] 订阅 Topic 收到消息
- [ ] 数值型面板显示实时曲线
- [ ] 控制型面板发送开关命令

---

## 📝 开发说明

### 项目结构
```
sim/
├── backend/
│   ├── src/
│   │   ├── api/          # REST API 路由
│   │   ├── broker/       # Broker 管理
│   │   ├── config/       # 配置管理 (Zod)
│   │   ├── db/           # SQLite + 迁移
│   │   ├── logger/       # 结构化日志 + 环形缓冲
│   │   └── runtime/      # 设备运行时 + 规则引擎
│   └── data/             # SQLite 数据库文件
├── frontend/
│   └── src/
│       ├── components/   # 公共组件 (Layout, ConfirmDialog)
│       ├── context/      # ThemeContext
│       └── pages/        # 6 个页面组件
└── public/
    ├── debug.html        # 独立调试控制台
    ├── mqtt.min.js       # MQTT.js 客户端
    └── chart.min.js      # Chart.js 图表库
```

### 技术栈
- **前端**: React 19 + TypeScript + Vite + Tailwind CSS + lucide-react + Chart.js
- **后端**: Node.js + Express + SQLite (better-sqlite3) + mqtt.js + aedes
- **包管理**: pnpm workspace

---

## 🔧 故障排查

### 前端无法连接后端
检查 Vite 代理配置 `frontend/vite.config.ts` 中的 `/api` 代理目标是否为 `http://localhost:3001`

### Debug Console 无法连接 Broker
1. 确认 Broker 已启动（内置或外部）
2. 检查 WebSocket 端口是否正确（默认 8083 外部 / 8084 内置）
3. 确认防火墙未阻止端口

### 设备启动失败
1. 检查设备是否已启用
2. 查看后端日志是否有 MQTT 连接错误
3. 确认 Broker 连接正常

---

## 📄 许可证

MIT
