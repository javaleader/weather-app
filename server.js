import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// 静态托管 public 目录
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const AMAP_KEY = process.env.AMAP_MAPS_API_KEY;

if (!AMAP_KEY) {
  console.error('环境变量 AMAP_MAPS_API_KEY 缺失，请在 .env 中配置。');
  process.exit(1);
}

function buildWeatherUrl(city) {
  const url = new URL('https://restapi.amap.com/v3/weather/weatherInfo');
  url.searchParams.set('key', AMAP_KEY);
  url.searchParams.set('city', city);
  url.searchParams.set('extensions', 'base');
  return url.toString();
}

async function fetchWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/weather', async (req, res) => {
  const city = (req.query.city || '').toString().trim();
  if (!city) {
    return res.status(400).json({ error: '参数 city 不能为空' });
  }

  const url = buildWeatherUrl(city);

  try {
    // 第一次请求
    let response = await fetchWithTimeout(url, 8000);

    // 如果上游状态码非 200，尝试读取文本并返回 502
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      return res.status(502).json({ error: '上游响应异常', status: response.status, body: text.slice(0, 500) });
    }

    let data = await response.json();

    // 校验高德返回结构
    if (data.status !== '1' || !Array.isArray(data.lives) || data.lives.length === 0) {
      return res.status(404).json({ error: '未查询到天气数据', upstream: { status: data.status, info: data.info, infocode: data.infocode } });
    }

    const live = data.lives[0];
    return res.json({
      city: live.city,
      weather: live.weather,
      temperature: live.temperature,
      winddirection: live.winddirection,
      windpower: live.windpower,
      humidity: live.humidity,
      reporttime: live.reporttime
    });
  } catch (err) {
    // 超时或网络错误时重试一次
    try {
      let response = await fetchWithTimeout(url, 8000);
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        return res.status(502).json({ error: '上游重试仍失败', status: response.status, body: text.slice(0, 500) });
      }
      let data = await response.json();
      if (data.status !== '1' || !Array.isArray(data.lives) || data.lives.length === 0) {
        return res.status(404).json({ error: '未查询到天气数据', upstream: { status: data.status, info: data.info, infocode: data.infocode } });
      }
      const live = data.lives[0];
      return res.json({
        city: live.city,
        weather: live.weather,
        temperature: live.temperature,
        winddirection: live.winddirection,
        windpower: live.windpower,
        humidity: live.humidity,
        reporttime: live.reporttime
      });
    } catch (e2) {
      return res.status(504).json({ error: '请求高德超时或网络异常', message: e2?.message || 'timeout' });
    }
  }
});

app.listen(PORT, () => {
  console.log(`服务器已启动: http://localhost:${PORT}`);
});


