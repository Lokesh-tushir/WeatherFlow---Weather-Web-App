// WeatherFlow - Created by Lokesh Tushir
// Weather API Configuration
const API_KEY = 'c6f5c4e1fb8c4ceabc41fa72fa1f6aff'; // Using Open-Meteo (free, no key needed) or weatherapi
const OPEN_METEO_API = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_API = 'https://geocoding-api.open-meteo.com/v1/search';

// App State
const appState = {
    currentWeather: null,
    currentLocation: null,
    savedCities: [],
    isDarkMode: false,
};

// DOM Elements
const elements = {
    loader: document.getElementById('loadingState'),
    error: document.getElementById('errorState'),
    errorMsg: document.getElementById('errorMessage'),
    contentWrapper: document.getElementById('contentWrapper'),
    searchBtn: document.getElementById('searchBtn'),
    searchContainer: document.getElementById('searchContainer'),
    searchInput: document.getElementById('searchInput'),
    searchResults: document.getElementById('searchResults'),
    locationBtn: document.getElementById('locationBtn'),
    themeToggle: document.getElementById('themeToggle'),
    retryBtn: document.getElementById('retryBtn'),
    addCityBtn: document.getElementById('addCityBtn'),
    toast: document.getElementById('toast'),
    cityName: document.getElementById('cityName'),
    weatherDate: document.getElementById('weatherDate'),
    currentTemp: document.getElementById('currentTemp'),
    weatherIcon: document.getElementById('weatherIcon'),
    weatherDesc: document.getElementById('weatherDesc'),
    feelsLike: document.getElementById('feelsLike'),
    humidity: document.getElementById('humidity'),
    windSpeed: document.getElementById('windSpeed'),
    visibility: document.getElementById('visibility'),
    pressure: document.getElementById('pressure'),
    sunrise: document.getElementById('sunrise'),
    sunset: document.getElementById('sunset'),
    uvIndex: document.getElementById('uvIndex'),
    uvBar: document.getElementById('uvBar'),
    uvLevel: document.getElementById('uvLevel'),
    windDir: document.getElementById('windDir'),
    windGust: document.getElementById('windGust'),
    windArrow: document.getElementById('windArrow'),
    hourlyForecast: document.getElementById('hourlyForecast'),
    dailyForecast: document.getElementById('dailyForecast'),
    savedCities: document.getElementById('savedCities'),
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    setupEventListeners();
    loadSavedCities();
    applyThemePreference();
});

function initializeApp() {
    if (navigator.geolocation) {
        showLoader();
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                fetchWeatherData(latitude, longitude);
            },
            (error) => {
                console.log('Geolocation error:', error);
                // Default to London if geolocation fails
                fetchWeatherData(51.5074, -0.1278);
            }
        );
    } else {
        // Default location if geolocation not available
        fetchWeatherData(51.5074, -0.1278);
    }
}

function setupEventListeners() {
    elements.searchBtn.addEventListener('click', toggleSearchContainer);
    elements.searchInput.addEventListener('input', handleSearch);
    elements.locationBtn.addEventListener('click', getUserLocation);
    elements.themeToggle.addEventListener('click', toggleDarkMode);
    elements.retryBtn.addEventListener('click', initializeApp);
    elements.addCityBtn.addEventListener('click', openAddCityDialog);

    // Search result item click
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('search-result-item')) {
            const { lat, lon } = e.target.dataset;
            fetchWeatherData(lat, lon);
            closeSearchContainer();
        }
    });

    // Remove city button
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('remove-city')) {
            const cityName = e.target.closest('.saved-city-card').querySelector('.saved-city-name').textContent;
            removeSavedCity(cityName);
        }
    });

    // Saved city card click
    document.addEventListener('click', (e) => {
        if (e.target.closest('.saved-city-card') && !e.target.classList.contains('remove-city')) {
            const cityCard = e.target.closest('.saved-city-card');
            if (!cityCard.querySelector('.remove-city').contains(e.target)) {
                const cityName = cityCard.querySelector('.saved-city-name').textContent;
                searchCity(cityName);
            }
        }
    });
}

// Search functionality
function toggleSearchContainer() {
    elements.searchContainer.classList.toggle('active');
    if (elements.searchContainer.classList.contains('active')) {
        elements.searchInput.focus();
    }
}

function closeSearchContainer() {
    elements.searchContainer.classList.remove('active');
    elements.searchResults.classList.remove('active');
    elements.searchInput.value = '';
}

async function handleSearch() {
    const query = elements.searchInput.value.trim();
    if (query.length < 2) {
        elements.searchResults.classList.remove('active');
        return;
    }

    try {
        const response = await fetch(
            `${GEOCODING_API}?name=${encodeURIComponent(query)}&count=5&language=en&format=json`
        );
        const data = await response.json();

        if (data.results && data.results.length > 0) {
            displaySearchResults(data.results);
        } else {
            elements.searchResults.classList.remove('active');
        }
    } catch (error) {
        console.error('Search error:', error);
    }
}

function displaySearchResults(results) {
    elements.searchResults.innerHTML = '';
    results.forEach((result) => {
        const item = document.createElement('div');
        item.className = 'search-result-item';
        item.dataset.lat = result.latitude;
        item.dataset.lon = result.longitude;
        item.innerHTML = `
            <strong>${result.name}</strong>, 
            ${result.admin1 || ''} ${result.country || ''}
        `;
        elements.searchResults.appendChild(item);
    });
    elements.searchResults.classList.add('active');
}

async function searchCity(cityName) {
    showLoader();
    try {
        const response = await fetch(
            `${GEOCODING_API}?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`
        );
        const data = await response.json();

        if (data.results && data.results[0]) {
            const { latitude, longitude } = data.results[0];
            fetchWeatherData(latitude, longitude);
        }
    } catch (error) {
        showError('Failed to search city');
    }
}

// Location functionality
function getUserLocation() {
    if (navigator.geolocation) {
        showLoader();
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                fetchWeatherData(latitude, longitude);
            },
            (error) => {
                showError('Failed to get your location');
            }
        );
    } else {
        showError('Geolocation not supported');
    }
}

// Fetch weather data
async function fetchWeatherData(latitude, longitude) {
    try {
        showLoader();

        // Get reverse geocoding to get city name
        const geoResponse = await fetch(
            `${GEOCODING_API}?latitude=${latitude}&longitude=${longitude}&format=json`
        );
        const geoData = await geoResponse.json();
        const cityName = geoData.results?.[0]?.name || 'Unknown Location';

        // Fetch weather data
        const weatherResponse = await fetch(
            `${OPEN_METEO_API}?latitude=${latitude}&longitude=${longitude}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,pressure_msl,uv_index` +
            `&hourly=temperature_2m,weather_code,precipitation_probability,precipitation` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,uv_index_max,sunrise,sunset` +
            `&temperature_unit=celsius&timezone=auto`
        );

        const weatherData = await weatherResponse.json();

        appState.currentLocation = {
            latitude,
            longitude,
            cityName,
        };

        appState.currentWeather = {
            ...weatherData,
            cityName,
        };

        renderWeather();
        hideError();
        hideLoader();
    } catch (error) {
        console.error('Weather fetch error:', error);
        showError('Failed to fetch weather data. Please try again.');
    }
}

// Render weather data
function renderWeather() {
    if (!appState.currentWeather) return;

    const current = appState.currentWeather.current;
    const daily = appState.currentWeather.daily;
    const hourly = appState.currentWeather.hourly;

    // Current weather
    elements.cityName.textContent = appState.currentWeather.cityName;
    elements.weatherDate.textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    elements.currentTemp.textContent = Math.round(current.temperature_2m);
    elements.weatherDesc.textContent = getWeatherDescription(current.weather_code);
    elements.feelsLike.textContent = `Feels like ${Math.round(current.apparent_temperature)}°C`;

    elements.weatherIcon.src = getWeatherIcon(current.weather_code);

    // Stats
    elements.humidity.textContent = `${current.relative_humidity_2m}%`;
    elements.windSpeed.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
    elements.visibility.textContent = `${(current.visibility / 1000).toFixed(1)} km`;
    elements.pressure.textContent = `${Math.round(current.pressure_msl)} mb`;

    // Sun times
    const sunriseTime = new Date(daily.sunrise[0]).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
    });
    const sunsetTime = new Date(daily.sunset[0]).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
    });

    elements.sunrise.textContent = sunriseTime;
    elements.sunset.textContent = sunsetTime;

    // UV Index
    const uvIndex = current.uv_index;
    elements.uvIndex.textContent = Math.round(uvIndex);
    elements.uvBar.style.width = `${Math.min((uvIndex / 11) * 100, 100)}%`;
    elements.uvLevel.textContent = getUVLevel(uvIndex);

    // Wind details
    const windDirection = current.wind_direction_10m;
    elements.windDir.textContent = getWindDirection(windDirection);
    elements.windGust.textContent = `${Math.round(current.wind_gusts_10m)} km/h`;
    elements.windArrow.style.transform = `rotate(${windDirection}deg)`;

    // Hourly forecast
    renderHourlyForecast(hourly);

    // Daily forecast
    renderDailyForecast(daily);

    elements.contentWrapper.style.display = 'block';
}

function renderHourlyForecast(hourly) {
    elements.hourlyForecast.innerHTML = '';
    const now = new Date();
    const currentHour = now.getHours();

    for (let i = 0; i < 24; i++) {
        const hour = new Date(now);
        hour.setHours(hour.getHours() + i);
        const hourIndex = now.getHours() + i;

        const timeStr = hour.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
        });

        const temp = Math.round(hourly.temperature_2m[hourIndex]);
        const code = hourly.weather_code[hourIndex];
        const precip = hourly.precipitation_probability[hourIndex];

        const item = document.createElement('div');
        item.className = 'hourly-item';
        item.innerHTML = `
            <div class="hourly-time">${timeStr}</div>
            <img class="hourly-icon" src="${getWeatherIcon(code)}" alt="weather">
            <div class="hourly-temp">${temp}°</div>
            <div class="hourly-desc">${getWeatherDescription(code)}</div>
            ${precip > 0 ? `<div class="hourly-desc" style="color: #00d4ff;">${precip}% rain</div>` : ''}
        `;
        elements.hourlyForecast.appendChild(item);
    }
}

function renderDailyForecast(daily) {
    elements.dailyForecast.innerHTML = '';

    for (let i = 0; i < 7; i++) {
        const date = new Date(daily.time[i]);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        const maxTemp = Math.round(daily.temperature_2m_max[i]);
        const minTemp = Math.round(daily.temperature_2m_min[i]);
        const code = daily.weather_code[i];
        const precip = daily.precipitation_sum[i];

        const item = document.createElement('div');
        item.className = 'daily-item';
        item.innerHTML = `
            <div class="daily-day">${dayName}</div>
            <img class="daily-icon" src="${getWeatherIcon(code)}" alt="weather">
            <div class="daily-desc">${getWeatherDescription(code)}</div>
            <div class="daily-temps">
                <span class="daily-high">${maxTemp}°</span>
                <span class="daily-low">${minTemp}°</span>
            </div>
            ${precip > 0 ? `<div class="daily-precip">💧 ${precip.toFixed(1)}mm</div>` : ''}
        `;
        elements.dailyForecast.appendChild(item);
    }
}

// Saved cities functionality
function loadSavedCities() {
    const saved = localStorage.getItem('savedCities');
    if (saved) {
        appState.savedCities = JSON.parse(saved);
        renderSavedCities();
    }
}

function saveCitiesToStorage() {
    localStorage.setItem('savedCities', JSON.stringify(appState.savedCities));
}

function renderSavedCities() {
    elements.savedCities.innerHTML = '';

    appState.savedCities.forEach((city) => {
        const card = document.createElement('div');
        card.className = 'saved-city-card';
        card.innerHTML = `
            <button class="remove-city" title="Remove">×</button>
            <div class="saved-city-name">${city.name}</div>
            <div class="saved-city-temp">${city.temp}°</div>
            <div class="saved-city-desc">${city.desc}</div>
        `;
        elements.savedCities.appendChild(card);
    });
}

function openAddCityDialog() {
    const cityName = prompt('Enter city name:');
    if (cityName) {
        searchCity(cityName);
    }
}

function addSavedCity(cityName) {
    if (appState.currentWeather) {
        const current = appState.currentWeather.current;
        const newCity = {
            name: cityName,
            temp: Math.round(current.temperature_2m),
            desc: getWeatherDescription(current.weather_code),
        };

        const exists = appState.savedCities.some((c) => c.name.toLowerCase() === cityName.toLowerCase());
        if (!exists) {
            appState.savedCities.push(newCity);
            saveCitiesToStorage();
            renderSavedCities();
            showToast(`${cityName} saved successfully!`);
        } else {
            showToast(`${cityName} is already saved`);
        }
    }
}

function removeSavedCity(cityName) {
    appState.savedCities = appState.savedCities.filter((c) => c.name !== cityName);
    saveCitiesToStorage();
    renderSavedCities();
    showToast(`${cityName} removed from saved cities`);
}

// Theme toggle
function toggleDarkMode() {
    appState.isDarkMode = !appState.isDarkMode;
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('darkMode', appState.isDarkMode);
    updateThemeIcon();
}

function applyThemePreference() {
    const savedTheme = localStorage.getItem('darkMode');
    if (savedTheme === 'true') {
        appState.isDarkMode = true;
        document.body.classList.add('dark-mode');
        updateThemeIcon();
    }
}

function updateThemeIcon() {
    elements.themeToggle.innerHTML = appState.isDarkMode
        ? '<i class="fas fa-sun"></i>'
        : '<i class="fas fa-moon"></i>';
}

// UI State Management
function showLoader() {
    elements.loader.style.display = 'flex';
    elements.error.classList.remove('active');
    elements.contentWrapper.style.display = 'none';
}

function hideLoader() {
    elements.loader.style.display = 'none';
}

function showError(message) {
    elements.errorMsg.textContent = message;
    elements.error.classList.add('active');
    elements.contentWrapper.style.display = 'none';
}

function hideError() {
    elements.error.classList.remove('active');
}

// Toast notification
function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add('active');
    setTimeout(() => {
        elements.toast.classList.remove('active');
    }, 3000);
}

// Weather Code to Description/Icon mapping (WMO Weather codes)
function getWeatherDescription(code) {
    const descriptions = {
        0: 'Clear sky',
        1: 'Mainly clear',
        2: 'Partly cloudy',
        3: 'Overcast',
        45: 'Foggy',
        48: 'Depositing rime fog',
        51: 'Light drizzle',
        53: 'Moderate drizzle',
        55: 'Dense drizzle',
        61: 'Slight rain',
        63: 'Moderate rain',
        65: 'Heavy rain',
        71: 'Slight snow',
        73: 'Moderate snow',
        75: 'Heavy snow',
        77: 'Snow grains',
        80: 'Slight rain showers',
        81: 'Moderate rain showers',
        82: 'Violent rain showers',
        85: 'Slight snow showers',
        86: 'Heavy snow showers',
        95: 'Thunderstorm',
        96: 'Thunderstorm with slight hail',
        99: 'Thunderstorm with heavy hail',
    };
    return descriptions[code] || 'Unknown';
}

function getWeatherIcon(code) {
    const iconMap = {
        0: '☀️',
        1: '🌤️',
        2: '⛅',
        3: '☁️',
        45: '🌫️',
        48: '🌫️',
        51: '🌧️',
        53: '🌧️',
        55: '🌧️',
        61: '🌧️',
        63: '🌧️',
        65: '⛈️',
        71: '🌨️',
        73: '🌨️',
        75: '🌨️',
        77: '🌨️',
        80: '🌧️',
        81: '⛈️',
        82: '⛈️',
        85: '🌨️',
        86: '🌨️',
        95: '⛈️',
        96: '⛈️',
        99: '⛈️',
    };

    const emoji = iconMap[code] || '🌤️';

    // Create SVG with emoji (Using data URI for emoji display)
    return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext x='50' y='70' font-size='80' text-anchor='middle'%3E${emoji}%3C/text%3E%3C/svg%3E`;
}

function getUVLevel(index) {
    if (index < 3) return 'Low';
    if (index < 6) return 'Moderate';
    if (index < 8) return 'High';
    if (index < 11) return 'Very High';
    return 'Extreme';
}

function getWindDirection(degrees) {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const index = Math.round(degrees / 22.5) % 16;
    return directions[index];
}

// Auto-refresh weather data every 30 minutes
setInterval(() => {
    if (appState.currentLocation) {
        const { latitude, longitude } = appState.currentLocation;
        fetchWeatherData(latitude, longitude);
    }
}, 30 * 60 * 1000);
