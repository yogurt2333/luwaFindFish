# luwaFindFish

微信小程序优先的路亚标点研判 MVP。本仓库当前交付 issue #1 的首条可运行链路：小程序选择示例区域，调用后端健康检查与示例分析接口，并在地图和结果卡片中展示候选点。

## 环境要求

- Node.js 22 或更高版本
- npm 10 或更高版本
- 微信开发者工具（运行小程序时需要）

## 安装与自动检查

```powershell
npm install
npm run ci
```

可单独运行：

```powershell
npm run build
npm run check
npm test
```

`npm run build` 会将后端编译到 `apps/api/dist`，将小程序 TypeScript 和静态文件构建到 `apps/miniprogram/dist`。

## 启动后端

开发模式：

```powershell
Copy-Item apps/api/.env.example apps/api/.env
npm run dev:api
```

健康检查地址为 `http://127.0.0.1:3000/health`，示例分析接口为 `POST http://127.0.0.1:3000/api/analyses/example`。

`.env` 已被 Git 忽略。视觉模型、天气等第三方密钥只允许配置在服务端 `apps/api/.env` 或部署环境中；小程序里的 `apiBaseUrl` 不是密钥。

## 启动微信小程序

1. 先运行 `npm run build:miniprogram`，并保持后端运行。
2. 在微信开发者工具中导入仓库根目录；`project.config.json` 已将小程序目录指向 `apps/miniprogram/dist/`。
3. 本地开发时使用游客 AppID，并保持“开发环境不校验请求域名”开启；真机或发布前，将后端部署到 HTTPS 并在微信公众平台配置合法 request 域名。
4. 页面中依次点击“检查服务”“选择示例区域”“发起示例分析”。点击地图标记或候选点标签可切换结果卡片。

Windows 模拟器中后端地址默认为 `http://127.0.0.1:3000`。真机调试时需将 `apps/miniprogram/src/pages/index/index.ts` 中的 `apiBaseUrl` 改为手机可访问的 HTTPS 服务地址后重新构建。

## 接口示例

```powershell
$body = @{
  region = @{
    center = @{ latitude = 31.2304; longitude = 121.4737 }
    sizeMeters = 1000
  }
} | ConvertTo-Json -Depth 3

Invoke-RestMethod `
  -Method Post `
  -Uri http://127.0.0.1:3000/api/analyses/example `
  -ContentType application/json `
  -Body $body
```

示例数据只用于打通交互链路。它不会判断垂钓准入、安全、岸边可达性或实际鱼群存在，也没有接入未经授权的地图影像与视觉模型。
