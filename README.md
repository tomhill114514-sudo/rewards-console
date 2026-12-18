# Rewards 控制台

[Microsoft-Rewards-Script](https://github.com/TheNetsky/Microsoft-Rewards-Script) 的图形界面。只连接脚本自带的 Control API，不改动脚本本身。

## 下载发布版（不需要 npm install）

1. 从 [Releases](../../releases) 下载 `rewards-console-v*.zip` 并解压。
2. 在**脚本目录**运行 `npm run api`（保持窗口开着）。
3. 在解压出来的文件夹里运行：

   ```powershell
   node server.mjs
   ```

4. 浏览器打开 http://localhost:3000

`server.mjs` 只用 Node 自带模块，只监听本机 127.0.0.1。换端口用 `$env:PORT = "3001"`，API 不在默认地址时用 `$env:MRS_API_URL = "http://127.0.0.1:端口"`。

## 从源码运行

1. 在**脚本目录**启动 Control API（保持窗口开着）：

   ```powershell
   npm run api
   ```

   想在控制台里保存配置，先在脚本的 `.env` 里加一行 `API_ALLOW_CONFIG_WRITE=true`，再重启 API。

2. 在**本目录**安装并启动控制台：

   ```powershell
   npm install
   npm start
   ```

3. 浏览器打开 http://localhost:3000

没有启动 API 时，可以点"先看看演示"，用模拟数据体验全部页面。

## 连接方式

- **本机（推荐）**：控制台自带代理，转发到 `http://127.0.0.1:3010`，不需要任何 CORS 设置。API 在别的端口时，启动前设置 `$env:MRS_API_URL = "http://127.0.0.1:端口"`。
- **自定义地址**：浏览器直接连 API。若 API 设置了 `API_TOKEN`，在"连接设置"里填写；Token 只保存在本机浏览器。
- **演示模式**：不连接任何东西，数据全部是模拟的。

## 开发

```powershell
npm run dev        # 开发服务器（热更新）
npm test           # 单元测试
npm run build      # 类型检查 + 打包到 dist/
npm run serve      # 用 server.mjs 运行打包结果（与发布版相同）
```

## 许可证

GPL-3.0，与 Microsoft-Rewards-Script 一致（演示模式里带有脚本示例配置的副本）。
