export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const AMAP_KEY = process.env.AMAP_MAPS_API_KEY;
  if (!AMAP_KEY) {
    return res.status(500).json({ error: '缺少环境变量 AMAP_MAPS_API_KEY' });
  }

  const city = (req.query.city || '').toString().trim();
  if (!city) {
    return res.status(400).json({ error: '参数 city 不能为空' });
  }

  const url = new URL('https://restapi.amap.com/v3/weather/weatherInfo');
  url.searchParams.set('key', AMAP_KEY);
  url.searchParams.set('city', city);
  url.searchParams.set('extensions', 'base');

  async function fetchWithTimeout(urlStr, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(urlStr, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  try {
    let response = await fetchWithTimeout(url.toString(), 8000);
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      return res.status(502).json({ error: '上游响应异常', status: response.status, body: text.slice(0, 500) });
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
  } catch (err) {
    try {
      let response = await fetchWithTimeout(url.toString(), 8000);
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
}


