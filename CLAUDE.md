# IoT Device Simulator - 开发约束与调试规范

## 🔴 铁律（违反任何一条视为严重错误）

1. **绝不展示假数据** - 所有数据必须来自真实MQTT Broker连接
2. **UI不能敷衍** - 必须使用design skill认真设计，不是随便堆组件
3. **每阶段按AGENTS.md Checklist全量验证** - 不是冒烟测试，是全量回归测试
4. **不跳步不简化** - 全量实现15个阶段，不是MVP
5. **SSH隧道由用户手动开启** - agent绝不自己执行SSH命令

## 🧪 浏览器MCP调试规范

### 调试工具
- 使用 `chrome-devtools` MCP 进行真实浏览器环境调试
- 使用 `js-reverse-mcp` 进行JavaScript源码级调试

### 测试覆盖要求
- **每一个接口** 都要通过浏览器真实点击验证
- **每一个页面元素** 都要点击一遍
- **每一个输入框** 都要输入一遍
- **每一个按钮** 都要触发一遍
- **抓网络请求** - 验证每个API调用
- **截图看布局** - 验证UI渲染
- **不放过任何细节** - 全量回归测试，不是冒烟测试

### 调试流程
1. 启动前端和后端
2. 用户开启SSH隧道连接远程EMQX Broker
3. 通过MCP打开浏览器访问页面
4. 逐页面、逐元素、逐接口验证
5. 截图验证UI布局
6. 检查网络请求是否正确
7. 检查console是否有错误

## 📐 项目架构

### 技术栈
- 前端: React + Vite + Tailwind CSS + shadcn/ui
- 后端: Node.js + Express + SQLite (better-sqlite3)
- MQTT: mqtt.js + Aedes(内置兜底) + 外部Broker优先
- 调试页: 独立 debug.html (纯MQTT.js WebSocket直连)

### 项目结构
```
sim/
├── package.json           # npm workspace
├── backend/
│   ├── package.json
│   ├── src/
│   │   ├── db/            # SQLite + 迁移
│   │   ├── broker/        # 外部优先/内置兜底
│   │   ├── runtime/       # 设备运行时 + Tick调度
│   │   ├── rules/         # 规则引擎
│   │   ├── api/           # REST路由
│   │   └── logger/        # 结构化日志
│   └── data/              # .gitignore
├── frontend/
│   ├── package.json
│   └── src/
├── public/
│   └── debug.html         # 独立静态页 (纯MQTT.js)
└── AGENTS.md              # 需求文档（15个阶段）
```

## 🛠️ 使用的 Skills

| Skill | 用途 |
|-------|------|
| frontend-design | 高质量UI设计 |
| ui-ux-pro-max | 设计系统、配色、排版 |
| frontend-developer | React组件实现 |
| backend-architect | API设计、数据库schema |
| full-stack-developer | 全栈功能实现 |
| javascript-pro | 异步调度、MQTT客户端 |
| sql-pro | SQLite表设计 |
| test-automator | 测试覆盖 |
| architect-reviewer | 架构审查 |

## 📋 实施顺序（15个阶段，不跳步）

1. 工程骨架
2. SQLite持久化
3. Broker双模式
4. 结构化日志
5. 设备模板
6. 设备实例
7. 设备运行时
8. 控制订阅
9. 手动模式策略
10. 自动模式+黑板
11. 规则引擎(控制)
12. 物理反应规则
13. 主应用页面
14. 独立调试页
15. 联调交付

## 🔌 SSH隧道

用户手动执行（agent绝不自己运行）：
```
ssh aliyun2738 -N -o ServerAliveInterval=60 -o ServerAliveCountMax=3 \
  -L 1883:127.0.0.1:1883 -L 8083:127.0.0.1:8083 -L 18083:127.0.0.1:18083
```

需要连接Broker时，agent必须明确告知用户"请开启SSH隧道"。

## 📝 Git 版本控制与约定式提交

### 规范
遵循 [Conventional Commits](https://www.conventionalcommits.org/) 规范

### 提交格式
```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

### Type 类型
- `feat` - 新功能
- `fix` - 修复bug
- `docs` - 文档变更
- `style` - 代码格式（不影响功能）
- `refactor` - 重构（既不是新功能也不是修复）
- `test` - 添加或修改测试
- `chore` - 构建工具、依赖更新等
- `ci` - CI配置变更

### Scope 示例
- `backend` / `frontend` / `debug-page`
- `db` / `broker` / `runtime` / `rules` / `api`
- `template` / `instance` / `rule`

### 示例提交
```
feat(backend): 实现设备模板CRUD接口
fix(frontend): 修复模板表单提交后状态未重置问题
docs(readme): 添加本地启动说明
refactor(broker): 将外部Broker连接逻辑抽分为独立模块
chore(deps): 更新express到4.19.0
```

### 要求
- 每完成一个可验证的小功能就提交一次
- 不要攒一大堆才提交
- 提交前确认代码可运行
- AGENTS.md 写入 `.gitignore` 的版本控制约定

### .gitignore
```
node_modules/
dist/
backend/data/*.db
.env
*.log
.DS_Store
```

## ⚡ 关键设计决策

1. debug.html 必须独立，不归React Router管理
2. debug.html 必须直连Broker WebSocket，不得通过主应用转播
3. 在线状态(Online/Offline) 与 业务状态(开关) 必须分离
4. 状态黑板用内存快照，不是每次查数据库
5. 规则计算基于只读快照，防止递归联动
6. 高频日志用环形缓冲，不全写SQLite
7. 混合存储方案：关键字段单列 + 动态配置JSON文本
