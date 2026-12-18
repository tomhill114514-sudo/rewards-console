# Rewards 控制台 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一个连接 Microsoft-Rewards-Script Control API 的中文 Web 控制台（总览 / 账号 / 日志 / 历史 / 设置），带演示模式。

**Architecture:** Vite + React + TS 单页应用。`ApiClient` 接口有两个实现：`HttpClient`（经 Vite 代理 `/api` → `127.0.0.1:3010`，或自定义地址 + Token）与 `DemoClient`（浏览器内模拟一次完整运行）。一个 `ConsoleProvider` 持有状态并订阅 SSE，页面只读这个上下文。

**Tech Stack:** Vite 7, React 19, TypeScript, Vitest, lucide-react（图标）。无 UI 组件库，手写 CSS（设计变量）。

**Spec:** `docs/design.md`

## Global Constraints

- 开发/预览端口 **3000**（`strictPort`）；代理目标默认 `http://127.0.0.1:3010`，可用环境变量 `MRS_API_URL` 覆盖。
- 代理转发时**删除 `Origin` 头**（否则通过 `127.0.0.1:3000` 打开会被无 Token 的 API 拒绝 403）。
- 认证头：`Authorization: Bearer <token>`；SSE 用 `/events?token=`。
- `pointsKnown === false` 或数值为 `null` 时显示"未知"，绝不显示为 0。
- 所有界面文字为中文；邮箱在隐私模式下打码（`ab•••@example.com`）。
- 写操作（停止、重启、删会话、保存配置）需确认；配置保存带 `If-Match`，412 时提示重新加载。

## Review Focus

1. **API 未启动 / 中途断开** → 显示连接失败页与重试，SSE 自动重连；不白屏。（Task 2 测试 `HttpClient` 把网络错误映射为 `ApiError{status:0}`）
2. **重复/乱序日志**（重连回放）→ 按 `id` 去重并排序，最多保留 2000 条。（Task 1 `mergeLogs` 测试）
3. **未知积分**（`null` / `pointsKnown:false`）→ 显示"未知"。（Task 1 `formatPoints` 测试）
4. **配置写入未开启（403）/ 版本冲突（412）/ 校验失败（422）** → 设置页显示对应中文提示，表单不丢失修改。（Task 2 `ApiError.code` 映射测试）
5. **空数据**（无历史、无会话、无账号）→ 各页显示空状态说明而非空白。（Task 4 浏览器检查）

---

### Task 1: 项目骨架与纯函数工具

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`
- Create: `src/lib/format.ts`, `src/lib/logs.ts`, `src/lib/i18n.ts`
- Test: `src/lib/format.test.ts`, `src/lib/logs.test.ts`

**Interfaces — Produces:**
- `formatPoints(v: number | null | undefined, known?: boolean): string` — `null`/`known===false` → `"未知"`，否则千分位。
- `formatDuration(sec: number | null): string` — `75` → `"1分15秒"`，`3725` → `"1小时2分"`。
- `formatRelative(iso: string | null, now?: number): string` — `"刚刚" | "3 分钟前" | "2 小时前" | "昨天" | "M月D日"`。
- `maskEmail(email: string): string` — `"demo.one@example.com"` → `"de•••@example.com"`。
- `mergeLogs(prev: LogEntry[], incoming: LogEntry[], cap = 2000): LogEntry[]` — 按 id 去重、升序、截尾。
- `filterLogs(logs, { level, account, query }): LogEntry[]` — level 为最低级别。
- `i18n.ts`：`STATE_LABEL`, `OUTCOME_LABEL`, `ACTIVITY_LABEL`, `WORKER_LABEL`, `REASON_LABEL`, `label(map, key)` 回退为原文。

- [ ] Step 1: 写测试：`formatPoints(null)==="未知"`, `formatPoints(12,false)==="未知"`, `formatPoints(12345)==="12,345"`；`formatDuration(75)==="1分15秒"`；`maskEmail` 如上；`mergeLogs([{id:2},{id:1}],[{id:2},{id:3}])` ids `[1,2,3]`；cap=2 时保留 `[2,3]`；`filterLogs` 以 `warn` 过滤掉 info/debug。
- [ ] Step 2: `npx vitest run` → FAIL（模块不存在）。
- [ ] Step 3: 实现上述函数；`vite.config.ts` 按 Global Constraints 配置 server/preview 代理。
- [ ] Step 4: `npx vitest run` → PASS；`npx tsc --noEmit` 无错。

### Task 2: API 类型、HttpClient、DemoClient

**Files:**
- Create: `src/api/types.ts`（照抄真实响应：Status, Run, RunAccount, Points, AccountRow, HistoryRun, Completion, CompletionDetail, PunchCard, Streak, EdgeBrowsing, LogEntry, Plan, ConfigResponse, Schedule, SessionsResponse, Diagnostics）
- Create: `src/api/client.ts`, `src/api/demo.ts`
- Test: `src/api/client.test.ts`, `src/api/demo.test.ts`

**Interfaces — Produces:**
```ts
interface ApiClient {
  readonly mode: 'http' | 'demo'
  get<T>(path: string): Promise<T>
  getWithEtag<T>(path: string): Promise<{ data: T; etag: string | null }>
  send<T>(method: 'POST'|'PUT'|'PATCH'|'DELETE', path: string, body?: unknown, headers?: Record<string,string>): Promise<T>
  subscribe(handlers: { onHello(s: Status): void; onStatus(s: Status): void; onLog(l: LogEntry): void; onExit(e: unknown): void; onReset(): void; onConnection(ok: boolean): void }): () => void
  fileUrl(path: string): string
}
class ApiError extends Error { status: number; code: string | null }
createHttpClient({ baseUrl, token }): ApiClient   // baseUrl 默认 '/api'
createDemoClient(): ApiClient
```
- `ApiError.status`：网络失败为 `0`；其余为 HTTP 状态，`code` 取响应体 `code`。
- DemoClient：3 个账号（其中 1 个以 `partial` 结束）、8 条历史、`/start` 后按时间推进日志与积分、`/stop` 生效；`/schedule.supported=false`；`/config` 用 `config.example.json` 内容；`PATCH /config` 生效并返回新 revision。

- [ ] Step 1: 测试：用假 `fetch` 验证 Bearer 头、`If-Match` 透传、`409` → `ApiError{status:409, code:'ALREADY_RUNNING'}`、`fetch` 抛错 → `status:0`；Demo：`get('/status').state==='idle'`，`send('POST','/start')` 后 `state==='running'`，再 `start` 抛 409。
- [ ] Step 2: 运行 → FAIL。
- [ ] Step 3: 实现。
- [ ] Step 4: 运行 → PASS。

### Task 3: 状态容器与外壳

**Files:**
- Create: `src/state/ConsoleProvider.tsx`, `src/state/connection.ts`（localStorage：`{ mode:'proxy'|'direct'|'demo', url, token }`）
- Create: `src/components/Shell.tsx`（侧边栏 + 顶栏：连接状态灯、运行状态、隐私/主题切换）, `src/components/ui.tsx`（Card, Badge, Button, Toggle, Modal/confirm, Toast, Empty, Progress, Stat）
- Create: `src/pages/Connect.tsx`, `src/styles/app.css`

**Interfaces — Produces:** `useConsole(): { client, status, points, accounts, history, logs, plan, connected, privacy, theme, refresh(keys?), act: { start(opts), stop(force?), restart(opts), regenerate(opts) }, togglePrivacy(), setTheme(), email(e:string):string }`；路由用 hash：`#/overview #/accounts #/logs #/history #/settings`。

- [ ] Step 1: 实现；`status` 事件后 300ms 内节流刷新 `/points`，`exit`/`reset` 时刷新 `/points /accounts /history`。
- [ ] Step 2: `npm run dev`，浏览器中 Demo 与真实 API 都能连接、断开 API 时出现重连提示。

### Task 4: 页面

**Files:** `src/pages/Overview.tsx`, `Accounts.tsx`, `Logs.tsx`, `History.tsx`, `Settings.tsx`，以及 `src/components/charts.tsx`（SVG 柱状图/环形进度）

- 总览：状态大卡 + 开始/停止/重启（账号选择：全部 / 单个 / 排除），本次收获、账号进度、当前账号、账号间等待倒计时、任务完成分布、最近日志 8 条、执行计划摘要。
- 账号：卡片网格（等级、余额、本次/累计收获、连续成功、任务分组列表含 `omitted`、打卡卡片进度、连胜、Edge 浏览进度、会话状态桌面/手机），操作：只跑此账号、重新登录、删除会话。
- 日志：虚拟化不需要（≤2000 行）；级别/账号/关键字筛选、自动滚动开关、暂停。
- 历史：每次运行的收获柱状图 + 运行列表（可展开账号明细）。
- 设置：分组表单（运行方式、任务开关、延迟、搜索、实验、通知只显示启用状态）+ 保存（PATCH 只发改动字段）；写入关闭时只读横幅；定时：本机不支持，给出 Windows 任务计划程序命令；诊断截图列表。

- [ ] Step 1: 逐页实现，Demo 模式下完整走一遍开始→完成。
- [ ] Step 2: 真实 API：读各页、保存一次配置、触发 412（并发修改）提示。
- [ ] Step 3: `npx tsc --noEmit && npx vitest run && npm run build` 全部通过。
