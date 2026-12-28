import { BadGatewayError, GatewayTimeoutError } from '../lib/errors.js';

const DEFAULT_TIMEOUT_MS = 4000;
const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;
const HOLIDAY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const GEOCODE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
// Open-Meteo allows ~15 days from UTC today; 14 days from Asia/Almaty prevents UTC+5 boundary 400s
const MAX_OPEN_METEO_FORECAST_DAYS = 14;
const DEFAULT_TIME_ZONE = 'Asia/Almaty';
const DEFAULT_COUNTRY_CODE = 'KZ';
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const CITY_COORDINATES = Object.freeze({
  astana: Object.freeze({
    latitude: 51.1694,
    longitude: 71.4491,
    name: 'Astana',
    countryCode: 'KZ',
  }),
  almaty: Object.freeze({
    latitude: 43.2389,
    longitude: 76.8897,
    name: 'Almaty',
    countryCode: 'KZ',
  }),
  shymkent: Object.freeze({
    latitude: 42.3417,
    longitude: 69.5901,
    name: 'Shymkent',
    countryCode: 'KZ',
  }),
});

const WMO_WEATHER_CODES = Object.freeze({
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snow fall',
  73: 'Moderate snow fall',
  75: 'Heavy snow fall',
  77: 'Snow grains',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
});

const weatherCache = new Map();
const holidaysCache = new Map();
const geocodeCache = new Map();

export function clearExternalApiCache() {
  weatherCache.clear();
  holidaysCache.clear();
  geocodeCache.clear();
}

function getCached(cache, key, nowMs = Date.now()) {
  const entry = cache.get(key);
  if (!entry) {
    return { hit: false, value: undefined };
  }
  if (entry.expiresAt <= nowMs) {
    cache.delete(key);
    return { hit: false, value: undefined };
  }
  return { hit: true, value: entry.value };
}

function setCached(cache, key, value, ttlMs, nowMs = Date.now()) {
  cache.set(key, {
    value,
    expiresAt: nowMs + ttlMs,
  });
}

function resolveTimeoutMs(override) {
  const raw = override !== undefined ? override : process.env.EXTERNAL_API_TIMEOUT_MS;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 30_000
    ? parsed
    : DEFAULT_TIMEOUT_MS;
}

function toFiniteNumberOrNull(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeCountryCode(raw) {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(trimmed) ? trimmed : null;
}

function describeWeatherCode(code) {
  const num = toFiniteNumberOrNull(code);
  if (num === null) {
    return 'Unknown conditions';
  }
  return Object.hasOwn(WMO_WEATHER_CODES, num)
    ? WMO_WEATHER_CODES[num]
    : `Weather code ${num}`;
}

export function formatDateInTimeZone(dateInput, timeZone = DEFAULT_TIME_ZONE) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (!Number.isFinite(date.getTime())) {
    throw new TypeError(`Invalid date value: ${String(dateInput)}`);
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}

async function fetchJson(
  url,
  {
    fetchImpl = globalThis.fetch,
    timeoutMs,
    allowEmpty204 = false,
    serviceName = 'External API',
  } = {},
) {
  const resolvedTimeout = resolveTimeoutMs(timeoutMs);
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException('Request timed out', 'TimeoutError'));
  }, resolvedTimeout);

  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof BadGatewayError || err instanceof GatewayTimeoutError) {
      throw err;
    }
    if (
      err?.name === 'TimeoutError' ||
      err?.name === 'AbortError' ||
      controller.signal.aborted
    ) {
      throw new GatewayTimeoutError(
        `${serviceName} timed out after ${resolvedTimeout} ms.`,
      );
    }
    throw new BadGatewayError(`${serviceName} could not be reached.`);
  } finally {
    clearTimeout(timer);
  }

  if (allowEmpty204 && response.status === 204) {
    return null;
  }

  if (!response.ok) {
    throw new BadGatewayError(`${serviceName} returned HTTP ${response.status}.`);
  }

  try {
    return await response.json();
  } catch {
    throw new BadGatewayError(`${serviceName} returned invalid JSON.`);
  }
}

async function resolveCityCoordinates(city, options = {}) {
  if (Object.hasOwn(options, 'coords')) {
    return options.coords;
  }

  const trimmed = String(city || '').trim();
  if (!trimmed) {
    return null;
  }

  const normalized = trimmed.toLowerCase();
  if (Object.hasOwn(CITY_COORDINATES, normalized)) {
    return CITY_COORDINATES[normalized];
  }

  const useCache = options.useCache !== false;
  if (useCache) {
    const cached = getCached(geocodeCache, normalized, options.nowMs);
    if (cached.hit) {
      return cached.value;
    }
  }

  const params = new URLSearchParams({
    name: trimmed,
    count: '1',
    language: 'en',
    format: 'json',
  });

  const data = await fetchJson(
    `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
    {
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
      serviceName: 'Open-Meteo Geocoding',
    },
  );

  const first = Array.isArray(data?.results) ? data.results[0] : null;
  const latitude = toFiniteNumberOrNull(first?.latitude);
  const longitude = toFiniteNumberOrNull(first?.longitude);

  if (!first || latitude === null || longitude === null) {
    if (useCache) {
      setCached(geocodeCache, normalized, null, GEOCODE_CACHE_TTL_MS, options.nowMs);
    }
    return null;
  }

  const coords = {
    latitude,
    longitude,
    name: first.name || trimmed,
    countryCode: normalizeCountryCode(first.country_code),
  };

  if (useCache) {
    setCached(geocodeCache, normalized, coords, GEOCODE_CACHE_TTL_MS, options.nowMs);
  }

  return coords;
}

export async function getWeatherForEvent({ city, startsAt }, options = {}) {
  const nowMs = options.nowMs ?? Date.now();
  const useCache = options.useCache !== false;
  const trimmedCity = String(city || '').trim();
  const eventDate = formatDateInTimeZone(startsAt, DEFAULT_TIME_ZONE);
  const todayLocal = formatDateInTimeZone(nowMs, DEFAULT_TIME_ZONE);

  const diffDays = Math.round(
    (Date.parse(`${eventDate}T00:00:00Z`) - Date.parse(`${todayLocal}T00:00:00Z`)) /
      MS_PER_DAY,
  );
  const withinForecastWindow =
    diffDays >= 0 && diffDays <= MAX_OPEN_METEO_FORECAST_DAYS;
  const mode = withinForecastWindow ? 'forecast' : 'current';
  const cacheKey = `${trimmedCity.toLowerCase()}|${mode}|${withinForecastWindow ? eventDate : 'now'}`;

  if (useCache) {
    const cached = getCached(weatherCache, cacheKey, nowMs);
    if (cached.hit) {
      return cached.value;
    }
  }

  const coords = await resolveCityCoordinates(trimmedCity, options);
  if (!coords) {
    return {
      available: false,
      kind: 'unavailable',
      source: 'open-meteo',
      city: trimmedCity,
      eventDate,
      message: `Coordinates were not found for city "${trimmedCity}".`,
    };
  }

  const params = new URLSearchParams({
    latitude: String(coords.latitude),
    longitude: String(coords.longitude),
    timezone: DEFAULT_TIME_ZONE,
  });

  let payload;
  if (withinForecastWindow) {
    params.set(
      'daily',
      'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code',
    );
    params.set('start_date', eventDate);
    params.set('end_date', eventDate);

    const data = await fetchJson(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
      {
        fetchImpl: options.fetchImpl,
        timeoutMs: options.timeoutMs,
        serviceName: 'Open-Meteo',
      },
    );

    if (!data?.daily || !Array.isArray(data.daily.time) || data.daily.time.length === 0) {
      throw new BadGatewayError('Open-Meteo returned an incomplete forecast payload.');
    }

    const weatherCode = toFiniteNumberOrNull(data.daily.weather_code?.[0]);
    payload = {
      available: true,
      kind: 'forecast',
      source: 'open-meteo',
      city: coords.name,
      eventDate,
      timeZone: data.timezone || DEFAULT_TIME_ZONE,
      timezoneAbbreviation: data.timezone_abbreviation || null,
      temperatureMinC: toFiniteNumberOrNull(data.daily.temperature_2m_min?.[0]),
      temperatureMaxC: toFiniteNumberOrNull(data.daily.temperature_2m_max?.[0]),
      precipitationProbabilityPct: toFiniteNumberOrNull(
        data.daily.precipitation_probability_max?.[0],
      ),
      weatherCode,
      condition: describeWeatherCode(weatherCode),
      note: 'Daily forecast for the event date.',
    };
  } else {
    params.set(
      'current',
      'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
    );

    const data = await fetchJson(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
      {
        fetchImpl: options.fetchImpl,
        timeoutMs: options.timeoutMs,
        serviceName: 'Open-Meteo',
      },
    );

    if (!data?.current || typeof data.current !== 'object') {
      throw new BadGatewayError(
        'Open-Meteo returned an incomplete current weather payload.',
      );
    }

    const weatherCode = toFiniteNumberOrNull(data.current.weather_code);
    payload = {
      available: true,
      kind: 'current',
      source: 'open-meteo',
      city: coords.name,
      eventDate,
      timeZone: data.timezone || DEFAULT_TIME_ZONE,
      timezoneAbbreviation: data.timezone_abbreviation || null,
      currentTemperatureC: toFiniteNumberOrNull(data.current.temperature_2m),
      relativeHumidityPct: toFiniteNumberOrNull(data.current.relative_humidity_2m),
      windSpeedKmh: toFiniteNumberOrNull(data.current.wind_speed_10m),
      weatherCode,
      condition: describeWeatherCode(weatherCode),
      observedAt: data.current.time || null,
      note:
        diffDays > MAX_OPEN_METEO_FORECAST_DAYS
          ? 'Event date is beyond the available forecast horizon (14 days ahead in local time); showing current city weather.'
          : 'Event date is in the past; showing current city weather.',
    };
  }

  if (useCache) {
    setCached(weatherCache, cacheKey, payload, WEATHER_CACHE_TTL_MS, nowMs);
  }

  return payload;
}

export async function getPublicHolidaysByYear(
  year,
  countryCode = DEFAULT_COUNTRY_CODE,
  options = {},
) {
  const numericYear = Number(year);
  if (!Number.isInteger(numericYear) || numericYear < 1900 || numericYear > 2100) {
    throw new RangeError(`Invalid holiday year: ${String(year)}`);
  }

  const normalizedCountry =
    normalizeCountryCode(countryCode) ||
    (countryCode === undefined || countryCode === null ? DEFAULT_COUNTRY_CODE : null);
  if (!normalizedCountry) {
    throw new RangeError(`Invalid country code: ${String(countryCode)}`);
  }

  const useCache = options.useCache !== false;
  const cacheKey = `${normalizedCountry}:${numericYear}`;

  if (useCache) {
    const cached = getCached(holidaysCache, cacheKey, options.nowMs);
    if (cached.hit) {
      return cached.value;
    }
  }

  const data = await fetchJson(
    `https://date.nager.at/api/v3/PublicHolidays/${numericYear}/${normalizedCountry}`,
    {
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
      allowEmpty204: true,
      serviceName: 'Nager.Date',
    },
  );

  if (data === null) {
    if (useCache) {
      setCached(holidaysCache, cacheKey, [], HOLIDAY_CACHE_TTL_MS, options.nowMs);
    }
    return [];
  }

  if (!Array.isArray(data)) {
    throw new BadGatewayError('Nager.Date returned an unexpected payload.');
  }

  const normalized = data.map((item) => ({
    date: item.date,
    localName: item.localName || item.name || '',
    name: item.name || item.localName || '',
    countryCode: item.countryCode || normalizedCountry,
    global: Boolean(item.global),
  }));

  if (useCache) {
    setCached(holidaysCache, cacheKey, normalized, HOLIDAY_CACHE_TTL_MS, options.nowMs);
  }

  return normalized;
}

export async function getHolidayForDate(
  startsAt,
  countryCode = DEFAULT_COUNTRY_CODE,
  options = {},
) {
  const normalizedCountry = normalizeCountryCode(countryCode) || DEFAULT_COUNTRY_CODE;
  const eventDate = formatDateInTimeZone(startsAt, DEFAULT_TIME_ZONE);
  const year = Number(eventDate.slice(0, 4));
  const holidays = await getPublicHolidaysByYear(year, normalizedCountry, options);
  const match = holidays.find((item) => item.date === eventDate) || null;

  return {
    available: true,
    source: 'nager-date',
    countryCode: normalizedCountry,
    eventDate,
    isPublicHoliday: Boolean(match),
    holiday: match,
  };
}

function toUnavailableBlock(source, reason) {
  return {
    available: false,
    source,
    error: reason?.code || 'BadGateway',
    message: reason?.message || 'External service is temporarily unavailable.',
  };
}

export async function getEventExternalContext(event, options = {}) {
  const trimmedCity = String(event?.city || '').trim();
  const normalizedCity = trimmedCity.toLowerCase();
  const explicitCountry = normalizeCountryCode(event?.countryCode);

  if (!trimmedCity || Object.hasOwn(CITY_COORDINATES, normalizedCity)) {
    const knownCoords = trimmedCity ? CITY_COORDINATES[normalizedCity] : null;
    const countryCode =
      explicitCountry || knownCoords?.countryCode || DEFAULT_COUNTRY_CODE;
    const countryCodeIsFallback = !explicitCountry && !knownCoords?.countryCode;
    const weatherOptions = { ...options, coords: knownCoords };

    const [weatherResult, holidayResult] = await Promise.allSettled([
      getWeatherForEvent({ city: trimmedCity, startsAt: event.startsAt }, weatherOptions),
      getHolidayForDate(event.startsAt, countryCode, options),
    ]);

    return {
      weather:
        weatherResult.status === 'fulfilled'
          ? weatherResult.value
          : toUnavailableBlock('open-meteo', weatherResult.reason),
      holiday:
        holidayResult.status === 'fulfilled'
          ? {
              ...holidayResult.value,
              ...(countryCodeIsFallback
                ? {
                    note: `City country code could not be resolved; defaulted to ${DEFAULT_COUNTRY_CODE}.`,
                  }
                : {}),
            }
          : toUnavailableBlock('nager-date', holidayResult.reason),
    };
  }

  let resolvedCoords = null;
  let geocodeFailure = null;
  try {
    resolvedCoords = await resolveCityCoordinates(trimmedCity, options);
  } catch (err) {
    geocodeFailure = err;
  }

  const countryCode =
    explicitCountry || resolvedCoords?.countryCode || DEFAULT_COUNTRY_CODE;
  const countryCodeIsFallback = !explicitCountry && !resolvedCoords?.countryCode;

  const weatherPromise = geocodeFailure
    ? Promise.reject(geocodeFailure)
    : getWeatherForEvent(
        { city: trimmedCity, startsAt: event.startsAt },
        { ...options, coords: resolvedCoords },
      );

  const [weatherResult, holidayResult] = await Promise.allSettled([
    weatherPromise,
    getHolidayForDate(event.startsAt, countryCode, options),
  ]);

  return {
    weather:
      weatherResult.status === 'fulfilled'
        ? weatherResult.value
        : toUnavailableBlock('open-meteo', weatherResult.reason),
    holiday:
      holidayResult.status === 'fulfilled'
        ? {
            ...holidayResult.value,
            ...(countryCodeIsFallback
              ? {
                  note: `City country code could not be resolved; defaulted to ${DEFAULT_COUNTRY_CODE}.`,
                }
              : {}),
          }
        : toUnavailableBlock('nager-date', holidayResult.reason),
  };
}
