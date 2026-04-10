# 部署与运维文档

## 环境要求

| 组件 | 版本要求 |
|------|----------|
| Node.js | 18+ |
| pnpm | 8+ |
| OS | Windows / Linux / macOS |

## 部署步骤

### 1. 克隆与安装

```bash
git clone <repo>
cd sim
pnpm install
pnpm approve-builds
```

### 2. 配置

复制环境变量模板：
```bash
cd backend
cp .env.example .env
```

编辑 `.env`：
```env
PORT=3001
BROKER_MODE=internal
DB_PATH=./data/iot-simulator.db
```

### 3. 启动

**开发模式**（带热重载）：
```bash
pnpm dev
```

**生产模式**：
```bash
# 构建前端
cd frontend && pnpm build

# 后端编译
cd backend && pnpm build

# 启动后端
cd backend && pnpm start
```

### 4. 验证

```bash
# 健康检查
curl http://localhost:3001/api/health

# Broker 状态
curl http://localhost:3001/api/broker/info

# 访问前端
open http://localhost:5173
```

## 外部 Broker 连接

### SSH 隧道（推荐）

```bash
ssh <host> -N -L 1883:127.0.0.1:1883 -L 8083:127.0.0.1:8083
```

### 修改配置

```env
BROKER_MODE=external
BROKER_HOST=127.0.0.1
BROKER_TCP_PORT=1883
BROKER_WS_PORT=8083
BROKER_WS_URL=ws://127.0.0.1:8083/mqtt
```

### 保持连接

```bash
ssh <host> -N -o ServerAliveInterval=60 -o ServerAliveCountMax=3 \
  -L 1883:127.0.0.1:1883 -L 8083:127.0.0.1:8083 -L 18083:127.0.0.1:18083
```

## 进程管理

### PM2 部署

```bash
pnpm add -g pm2

# 启动
pm2 start --name iot-backend "pnpm --filter backend start"
pm2 start --name iot-frontend --cwd frontend "pnpm start"

# 开机自启
pm2 startup
pm2 save
```

### 日志查看

```bash
pm2 logs iot-backend
pm2 logs iot-frontend
```

## 数据备份

```bash
# 备份数据库
cp backend/data/iot-simulator.db backup-$(date +%Y%m%d).db

# 恢复
cp backup-20260410.db backend/data/iot-simulator.db
```

## 故障排查

### 端口被占用

```bash
# Windows
netstat -ano | findstr 3001
taskkill /F /PID <pid>

# Linux
lsof -i :3001
kill -9 <pid>
```

### 数据库损坏

```bash
# 删除重建
rm backend/data/iot-simulator.db*
pnpm dev  # 自动重新初始化
```

### 前端构建失败

```bash
rm -rf frontend/dist
rm -rf node_modules/.vite
pnpm install
pnpm build
```

### Broker 连接失败

1. 检查 Broker 模式配置
2. 外部 Broker 确认 SSH 隧道活跃
3. 内置 Broker 确认端口未冲突

## 监控

### 运行状态

```bash
curl http://localhost:3001/api/runtime/status
```

返回：
- `runningCount` 运行设备数
- `blackboard.deviceCount` 黑板设备数
- `blackboard.autoModeCount` 自动模式设备数
- `scheduler.tickCount` 累计 Tick 数

### 日志查询

```bash
# 最近 100 条
curl http://localhost:3001/api/logs

# 按设备过滤
curl "http://localhost:3001/api/logs?deviceId=temp-001"

# 按事件类型过滤
curl "http://localhost:3001/api/logs?eventType=rule_triggered"

# 按级别过滤
curl "http://localhost:3001/api/logs?level=error"
```

## 性能建议

| 规模 | 建议 |
|------|------|
| < 100 设备 | 默认配置即可 |
| 100-500 设备 | 增大日志缓冲，降低上报频率 |
| > 500 设备 | 分片部署，独立 Broker |

## 安全建议

- 生产环境启用 Broker 认证
- 限制 API 访问来源
- 定期备份数据库
- 日志脱敏处理
