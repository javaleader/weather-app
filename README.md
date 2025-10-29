# 简易天气查询（Express + 原生 HTML/JS）

基于高德 Web 服务天气 API 的最小可运行示例。后端使用 Node.js 18+ 与 Express 做代理，前端为原生 HTML/JS 页面。前端不暴露 Key，所有请求经后端 `/api/weather`。

## 技术栈
- Node.js >= 18（内置 fetch）
- Express 4（静态托管 + API 代理）
- dotenv（环境变量管理）
- 原生 HTML/CSS/JS（无框架）

## 项目结构
```
.
├── public/
│   └── index.html         # 前端页面（输入城市、查询展示）
├── api/
│   └── weather.js         # Vercel Serverless API（线上）
├── server.js              # Express 服务与 /api/weather 代理（本地）
├── package.json           # 脚本与依赖
├── .env.example           # 环境变量示例
├── .env                   # 本地环境变量（不提交）
└── .gitignore
```

## 环境变量
- `AMAP_MAPS_API_KEY`：高德 Web 服务 Key（必须）
- `PORT`：服务端口，默认 3000（可选）

在本地运行前，请复制 `.env.example` 为 `.env` 并填写真实 Key：
```bash
cp .env.example .env
# 编辑 .env
AMAP_MAPS_API_KEY=你的高德Web服务Key
PORT=3000
```

## 安装依赖
```bash
npm install
```

## 启动与访问
```bash
npm start
# 输出：服务器已启动: http://localhost:3000
```
访问 `http://localhost:3000`，输入城市名（例如“青岛”）点击“查询”。

## 关停
- 前台运行时：在启动服务的终端按 `Ctrl + C`
- 若端口被占用或进程在后台：
  - `lsof -i :3000` 查看 PID，`kill <PID>` 结束
  - 或 `pkill -f "node server.js"`

## 接口说明
- `GET /api/weather?city=青岛`
  - 代理请求：`https://restapi.amap.com/v3/weather/weatherInfo?key=$AMAP_MAPS_API_KEY&city=$city&extensions=base`
  - 成功返回字段：`{ city, weather, temperature, winddirection, windpower, humidity, reporttime }`
  - 错误处理：
    - `400`：city 为空
    - `502`：上游响应异常
    - `404`：未查询到天气数据
    - `504`：超时或网络异常（含一次重试）

## 云端部署指引（通用）
无状态 Node 服务，可在任意支持 Node 18+ 的平台部署（如 Render、Railway、阿里云、腾讯云、华为云、Vercel Functions/Edge 等）。

- 运行时要求：
  - Node.js 版本：>= 18
  - 开放对外端口：`PORT`（平台通常注入或需手动设置）
  - 出网权限：允许访问 `https://restapi.amap.com`
- 必需配置项（环境变量）：
  - `AMAP_MAPS_API_KEY`：高德 Web 服务 Key
  - `PORT`：平台未注入时请手动设置（如 3000）
- 健康检查：GET `/`（静态页）或 GET `/api/weather?city=青岛`（需要外网）
- 日志：标准输出即可（平台会采集）

## 在 Vercel 上部署

Vercel 不运行常驻端口的 Node 进程，推荐将 API 改造成 Serverless Functions，并将 `public/` 作为静态资源根目录。本项目已内置 `api/weather.js`，可零配置部署到 Vercel。

### 一、准备
- 在 Vercel Dashboard → Project → Settings → Environment Variables 中新增：
  - `AMAP_MAPS_API_KEY`：你的高德 Web 服务 Key（必填）

### 二、导入与部署
- GitHub 仓库导入：Vercel → Import Project → 选择该仓库 → Framework 选 “Other” → 直接部署
- 或使用 CLI：
  ```bash
  npm i -g vercel
  vercel          # 首次部署（选择团队/项目）
  vercel --prod   # 发布到生产
  ```

### 三、访问
- 主页：Vercel 分配的域名根路径（静态托管 `public/index.html`）
- 接口：`/api/weather?city=青岛`

### 四、本地与线上对比
- 本地开发：`npm start` 使用 `server.js`（Express 静态 + 代理）
- 线上 Vercel：`public/` 由静态托管，API 由 `api/weather.js` 提供（Serverless）

> 如需自定义函数内存/超时，可在根目录添加可选的 `vercel.json`：
```json
{
  "functions": {
    "api/*.js": {
      "runtime": "nodejs18.x",
      "memory": 256,
      "maxDuration": 10
    }
  }
}
```

### 示例：Docker 部署（可选）
如果你希望用 Docker 运行，可使用以下文件：

`Dockerfile`
```Dockerfile
FROM node:18-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production --no-audit --no-fund
COPY . .
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "start"]
```

构建与运行：
```bash
docker build -t weather-app .
# 运行时注入 Key
docker run -p 3000:3000 \
  -e AMAP_MAPS_API_KEY=你的高德Key \
  -e PORT=3000 \
  weather-app
```

## 验收清单
- 页面可访问 `http://localhost:3000`
- 输入“青岛”并查询，显示：城市、天气、温度、湿度、风向/风力、更新时间

## 注意事项
- 前端不暴露 Key；所有请求经后端 `/api/weather` 代理
- 未来预报：将上游参数改为 `extensions=all` 并解析返回 `forecasts`
- 故障排查：
  - 未查询到数据/余额不足：检查 Key 是否有效、白名单/签名、配额
  - 网络问题/超时：后端已设 8s 超时与一次重试，可观察返回的 `status|info|infocode`
