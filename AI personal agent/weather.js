// weather.js — Weather panel using Open-Meteo (free, no API key)

const Weather = (() => {
  const cityInput     = document.getElementById('weatherCity');
  const getWeatherBtn = document.getElementById('getWeatherBtn');
  const cardArea      = document.getElementById('weatherCardArea');

  const WMO_CODES = {
    0: { label: 'Clear Sky',       icon: '☀️' },
    1: { label: 'Mostly Clear',    icon: '🌤' },
    2: { label: 'Partly Cloudy',   icon: '⛅' },
    3: { label: 'Overcast',        icon: '☁️' },
    45:{ label: 'Foggy',           icon: '🌫' },
    48:{ label: 'Icy Fog',         icon: '🌫' },
    51:{ label: 'Light Drizzle',   icon: '🌦' },
    53:{ label: 'Drizzle',         icon: '🌦' },
    55:{ label: 'Heavy Drizzle',   icon: '🌧' },
    61:{ label: 'Light Rain',      icon: '🌧' },
    63:{ label: 'Rain',            icon: '🌧' },
    65:{ label: 'Heavy Rain',      icon: '🌧' },
    71:{ label: 'Light Snow',      icon: '🌨' },
    73:{ label: 'Snow',            icon: '❄️' },
    75:{ label: 'Heavy Snow',      icon: '❄️' },
    80:{ label: 'Rain Showers',    icon: '🌦' },
    85:{ label: 'Snow Showers',    icon: '🌨' },
    95:{ label: 'Thunderstorm',    icon: '⛈' },
    99:{ label: 'Severe Thunderstorm', icon: '⛈' },
  };

  const wmo = (code) => WMO_CODES[code] || { label: 'Unknown', icon: '🌡' };

  // ── Geocoding via Open-Meteo geocoding API ─────────────────────
  const geocode = async (city) => {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data.results?.length) throw new Error(`City "${city}" not found.`);
    const r = data.results[0];
    return { lat: r.latitude, lon: r.longitude, name: r.name, country: r.country };
  };

  // ── Weather fetch ─────────────────────────────────────────────
  const fetchWeather = async (lat, lon) => {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,` +
      `precipitation,weathercode,is_day` +
      `&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max` +
      `&timezone=auto&forecast_days=5`;
    const res = await fetch(url);
    return await res.json();
  };

  // ── Render card ───────────────────────────────────────────────
  const renderCard = (location, data) => {
    const c = data.current;
    const d = data.daily;
    const { label, icon } = wmo(c.weathercode);

    const forecastHTML = d.time.map((date, i) => {
      const dayLabel = i === 0 ? 'Today'
        : new Date(date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' });
      const { icon: fi } = wmo(d.weathercode[i]);
      return `
        <div class="forecast-day">
          <div class="fc-label">${dayLabel}</div>
          <div class="fc-icon">${fi}</div>
          <div class="fc-temps">
            <span class="fc-hi">${Math.round(d.temperature_2m_max[i])}°</span>
            <span class="fc-lo">${Math.round(d.temperature_2m_min[i])}°</span>
          </div>
        </div>`;
    }).join('');

    cardArea.innerHTML = `
      <div class="weather-card">
        <div class="weather-primary">
          <div class="weather-icon-big">${icon}</div>
          <div class="weather-temp-main">${Math.round(c.temperature_2m)}°C</div>
          <div class="weather-location">${location.name}, ${location.country}</div>
          <div class="weather-desc">${label}</div>
        </div>
        <div class="weather-details">
          <div class="weather-detail-item">
            <span class="wd-label">Feels Like</span>
            <span class="wd-value">${Math.round(c.apparent_temperature)}°C</span>
          </div>
          <div class="weather-detail-item">
            <span class="wd-label">Humidity</span>
            <span class="wd-value">${c.relative_humidity_2m}%</span>
          </div>
          <div class="weather-detail-item">
            <span class="wd-label">Wind</span>
            <span class="wd-value">${Math.round(c.wind_speed_10m)} km/h</span>
          </div>
          <div class="weather-detail-item">
            <span class="wd-label">Rain</span>
            <span class="wd-value">${c.precipitation} mm</span>
          </div>
        </div>
        <div class="forecast-strip">${forecastHTML}</div>
        <div class="weather-attribution">Data: Open-Meteo.com · Open source weather API</div>
      </div>`;
  };

  // ── Get weather ───────────────────────────────────────────────
  const getWeather = async () => {
    const city = cityInput.value.trim();
    if (!city) { cityInput.focus(); return; }

    cardArea.innerHTML = '<div class="loading-weather">🌐 Fetching weather…</div>';
    getWeatherBtn.disabled = true;

    try {
      const location = await geocode(city);
      const data = await fetchWeather(location.lat, location.lon);
      renderCard(location, data);
      Storage.set('last_weather_city', city);
    } catch (e) {
      cardArea.innerHTML = `<div class="empty-state">⚠ ${e.message}</div>`;
    } finally {
      getWeatherBtn.disabled = false;
    }
  };

  // ── Init ──────────────────────────────────────────────────────
  const init = () => {
    getWeatherBtn.addEventListener('click', getWeather);
    cityInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') getWeather(); });

    // Restore last city
    const last = Storage.get('last_weather_city', '');
    if (last) {
      cityInput.value = last;
      getWeather();
    }
  };

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => Weather.init());