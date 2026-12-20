let viewingChart = null;
let currentCoords = null;
let currentWeatherData = null;
let hourlyForecast = [];
let forecastTimezone = 'UTC';

// Major meteor showers database with peak dates and radiant coordinates
const meteorShowers = {
    quadrantids: {
        name: "Quadrantids",
        peak: { month: 1, day: 3 }, // January 3-4
        duration: { start: { month: 12, day: 28 }, end: { month: 1, day: 12 } },
        zhr: 120, // Zenithal Hourly Rate
        radiant: { ra: 230, dec: 49 }, // Right ascension and declination
        description: "Strong shower with bright meteors, best after midnight"
    },
    lyrids: {
        name: "Lyrids",
        peak: { month: 4, day: 22 }, // April 22-23
        duration: { start: { month: 4, day: 16 }, end: { month: 4, day: 25 } },
        zhr: 18,
        radiant: { ra: 271, dec: 34 },
        description: "Reliable shower producing bright dust trails"
    },
    eta_aquarids: {
        name: "Eta Aquarids",
        peak: { month: 5, day: 6 }, // May 6-7
        duration: { start: { month: 4, day: 19 }, end: { month: 5, day: 28 } },
        zhr: 50,
        radiant: { ra: 338, dec: -1 },
        description: "Fast meteors from Halley's Comet, best before dawn"
    },
    perseids: {
        name: "Perseids",
        peak: { month: 8, day: 12 }, // August 12-13
        duration: { start: { month: 7, day: 17 }, end: { month: 8, day: 24 } },
        zhr: 100,
        radiant: { ra: 48, dec: 58 },
        description: "Most popular shower with bright meteors and fireballs"
    },
    draconids: {
        name: "Draconids",
        peak: { month: 10, day: 8 }, // October 8-9
        duration: { start: { month: 10, day: 6 }, end: { month: 10, day: 10 } },
        zhr: 10,
        radiant: { ra: 262, dec: 54 },
        description: "Best viewed in early evening, variable activity"
    },
    orionids: {
        name: "Orionids",
        peak: { month: 10, day: 21 }, // October 21-22
        duration: { start: { month: 10, day: 2 }, end: { month: 11, day: 7 } },
        zhr: 20,
        radiant: { ra: 95, dec: 16 },
        description: "Fast meteors from Halley's Comet"
    },
    leonids: {
        name: "Leonids",
        peak: { month: 11, day: 17 }, // November 17-18
        duration: { start: { month: 11, day: 6 }, end: { month: 11, day: 30 } },
        zhr: 15,
        radiant: { ra: 152, dec: 22 },
        description: "Fast meteors, occasionally produces storms"
    },
    geminids: {
        name: "Geminids",
        peak: { month: 12, day: 14 }, // December 13-14
        duration: { start: { month: 12, day: 4 }, end: { month: 12, day: 17 } },
        zhr: 120,
        radiant: { ra: 112, dec: 33 },
        description: "Brightest and most reliable shower of the year"
    },
    ursids: {
        name: "Ursids",
        peak: { month: 12, day: 22 }, // December 22-23
        duration: { start: { month: 12, day: 17 }, end: { month: 12, day: 26 } },
        zhr: 10,
        radiant: { ra: 217, dec: 76 },
        description: "Minor shower, best just before dawn"
    }
};

// Search for location and get weather data
async function searchLocation(showerId = null) {
    const locationInput = document.getElementById('locationInput');
    const location = locationInput.value.trim();
    
    if (!location) {
        showError('Please enter a location');
        return;
    }
    
    hideError();
    showLoading();
    hideResults();
    
    
    try {
        // Geocode the location
        const coords = await geocodeLocation(location);
        currentCoords = coords;
        
        // Get weather data
        const weatherData = await getWeatherData(coords.lat, coords.lon);
        currentWeatherData = weatherData;
        
        // Calculate viewing ratings
        const viewingRatings = calculateHourlyRates(weatherData, coords, showerId);
        
        // Display results
        displayResults(coords, viewingRatings, showerId);
        
    } catch (error) {
        showError(error.message);
    } finally {
        hideLoading();
    }
}

// Filter by meteor shower
function filterByShower(showerId) {
    if (!currentCoords || !currentWeatherData) {
        showError('Please search for a location first');
        return;
    }
    
    
    // Recalculate and display
    const viewingRatings = calculateHourlyRates(currentWeatherData, currentCoords, showerId);
    displayResults(currentCoords, viewingRatings, showerId);
}

// Geocode location using OpenStreetMap Nominatim API
async function geocodeLocation(location) {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json&limit=1`;
    
    const response = await fetch(url, {
        headers: {
            'User-Agent': 'MeteorShowerViewing/1.0'
        }
    });
    
    if (!response.ok) {
        throw new Error('Failed to geocode location');
    }
    
    const data = await response.json();
    
    if (data.length === 0) {
        throw new Error('Location not found. Please try a different search term.');
    }
    
    return {
        lat: parseFloat(data[0].lat),
        lon: parseFloat(data[0].lon),
        name: data[0].display_name
    };
}

// Get weather data from Open-Meteo API
async function getWeatherData(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=cloud_cover,visibility&timezone=auto&timeformat=unixtime&forecast_hours=168`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
        throw new Error('Failed to fetch weather data');
    }
    
    const data = await response.json();
    return data;
}

// Estimate a count, not a cloud score or a probability.
function calculateHourlyRates(weather, coords, showerId = null) {
    const hourly = weather.hourly;
    if (!hourly?.time?.length) throw new Error('No hourly forecast is currently available.');
    if (typeof Astronomy === 'undefined') throw new Error('Sky calculations did not load. Please refresh.');
    const format = new Intl.DateTimeFormat('en-GB', {
        timeZone: weather.timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit'
    });
    const site = new Astronomy.Observer(coords.lat, coords.lon, 0);
    const selected = showerId ? [meteorShowers[showerId]] : Object.values(meteorShowers);
    const visible = selected.filter(s => s && canRadiantRise(coords.lat, s.radiant));

    return hourly.time.map((seconds, index) => {
        const date = new Date(seconds * 1000);
        const middle = new Date(date.getTime() + 1800000);
        const parts = Object.fromEntries(format.formatToParts(date).map(p => [p.type, p.value]));
        const dayKey = `${parts.year}-${parts.month}-${parts.day}`;
        const month = Number(parts.month), day = Number(parts.day);
        const result = { date, dayKey, rate: 0 };
        const active = visible.filter(s => isDateInShowerPeriod(month, day, s));
        if (!active.length) return result;
        const darkness = clamp((-bodyAltitude('Sun', middle, site) - 6) / 12);
        if (!darkness) return result;

        const rotation = Astronomy.Rotation_EQJ_EQD(middle);
        const potential = active.reduce((sum, shower) => {
            const sphere = new Astronomy.Spherical(shower.radiant.dec, shower.radiant.ra, 1);
            const eqj = Astronomy.VectorFromSphere(sphere, Astronomy.MakeTime(middle));
            const eqd = Astronomy.EquatorFromVector(Astronomy.RotateVector(rotation, eqj));
            const altitude = Astronomy.Horizon(middle, site, eqd.ra, eqd.dec).altitude;
            const peakDistance = Math.abs(getDaysToPeak({ year: Number(parts.year), month, day }, shower.peak));
            // Generic falloff: the catalogue has peak rates, not measured activity curves.
            const activity = 2 ** (-peakDistance / 2);
            return sum + shower.zhr * activity * Math.max(0, Math.sin(altitude * Math.PI / 180));
        }, 0);
        if (!potential) return result;

        const cloud = hourly.cloud_cover?.[index], visibility = hourly.visibility?.[index];
        if (!Number.isFinite(cloud) || !Number.isFinite(visibility)) return { ...result, rate: null };
        const moon = bodyAltitude('Moon', middle, site);
        const phase = moon > 0 ? Astronomy.Illumination('Moon', middle).phase_fraction : 0;
        const moonlight = 1 - 0.75 * phase * clamp(moon / 45);
        const weatherFactor = (1 - clamp(cloud / 100)) * clamp(visibility / 24000);
        return { ...result, rate: potential * darkness * moonlight * weatherFactor };
    });
}

function clamp(value) {
    return Math.max(0, Math.min(1, value));
}

function bodyAltitude(body, date, observer) {
    const eq = Astronomy.Equator(body, date, observer, true, true);
    return Astronomy.Horizon(date, observer, eq.ra, eq.dec).altitude;
}

function isDateInShowerPeriod(month, day, shower) {
    const key = (m, d) => m * 100 + d;
    const start = key(shower.duration.start.month, shower.duration.start.day);
    const end = key(shower.duration.end.month, shower.duration.end.day);
    const current = key(month, day);
    return start <= end
        ? current >= start && current <= end
        : current >= start || current <= end;
}

// Signed distance to the nearest annual peak; use calendar days, not elapsed local hours.
function getDaysToPeak(date, peak) {
    const { year, month, day: dayOfMonth } = date;
    const day = Date.UTC(year, month - 1, dayOfMonth);
    const distances = [-1, 0, 1].map(offset =>
        (Date.UTC(year + offset, peak.month - 1, peak.day) - day) / 86400000
    );
    return distances.reduce((nearest, next) =>
        Math.abs(next) < Math.abs(nearest) ? next : nearest
    );
}

// Maximum geometric altitude at upper culmination, independent of time of day.
function canRadiantRise(latitude, radiant) {
    return 90 - Math.abs(latitude - radiant.dec) > 0;
}

// Open on the strongest local day and let the visitor inspect every hour.
function displayResults(coords, forecast, showerId = null) {
    hourlyForecast = forecast;
    forecastTimezone = currentWeatherData.timezone || 'UTC';
    document.getElementById('locationName').textContent = coords.name;
    document.getElementById('coordinates').textContent =
        `Latitude: ${coords.lat.toFixed(4)}°, Longitude: ${coords.lon.toFixed(4)}° · ${forecastTimezone}`;
    displayShowerSelector(showerId);
    const shower = meteorShowers[showerId];
    document.querySelector('.chart-container h3').textContent =
        `${shower?.name || 'All tracked showers'}: estimated meteors per hour`;
    if (shower) displayShowerInfo(showerId);
    else hideShowerInfo();

    const ranked = forecast.filter(hour => hour.rate >= 0.1).sort((a, b) => b.rate - a.rate);
    document.getElementById('forecastStatus').textContent = shower && !canRadiantRise(coords.lat, shower.radiant)
        ? 'Not visible from this location: the radiant never rises above the horizon.'
        : forecast.every(hour => hour.rate === null) ? 'Hourly estimates are unavailable because weather data is missing.'
        : !ranked.length ? 'No viewing hour reaches 0.1 estimated meteors/hour in this forecast.' : '';
    const best = document.getElementById('bestHours');
    best.replaceChildren();
    const label = new Intl.DateTimeFormat('en-AU', {
        timeZone: forecastTimezone, weekday: 'short', day: 'numeric', month: 'short',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short'
    });
    for (const hour of ranked.slice(0, 3)) {
        const row = document.createElement('li');
        row.textContent = `${label.format(hour.date)} · about ${hour.rate.toFixed(1)} meteors/hour`;
        best.appendChild(row);
    }
    document.getElementById('bestHoursSection').hidden = !ranked.length;
    const picker = document.getElementById('forecastDay');
    picker.replaceChildren();
    const dayLabel = new Intl.DateTimeFormat('en-AU', {
        timeZone: forecastTimezone, weekday: 'long', day: 'numeric', month: 'short'
    });
    const days = new Map(forecast.map(hour => [hour.dayKey, hour.date]));
    for (const [key, date] of days) {
        const option = document.createElement('option');
        option.value = key;
        option.textContent = dayLabel.format(date);
        picker.appendChild(option);
    }
    picker.value = ranked[0]?.dayKey || forecast[0].dayKey;
    renderHourlyChart();
    showResults();
}

function renderHourlyChart() {
    const day = document.getElementById('forecastDay').value;
    const hours = hourlyForecast.filter(hour => hour.dayKey === day);
    const format = new Intl.DateTimeFormat('en-AU', {
        timeZone: forecastTimezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    if (viewingChart) viewingChart.destroy();
    viewingChart = new Chart(document.getElementById('viewingChart'), {
        type: 'bar',
        data: {
            labels: hours.map(hour => format.format(hour.date)),
            datasets: [{
                label: 'Estimated meteors/hour',
                data: hours.map(hour => hour.rate === null ? null : Number(hour.rate.toFixed(1))),
                backgroundColor: 'rgba(107, 168, 255, 0.75)',
                borderRadius: 3
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { title: { display: true, text: 'Local time (start of hour)' }, ticks: { maxTicksLimit: 8 } },
                y: { beginAtZero: true, suggestedMax: Math.max(1, ...hourlyForecast.map(hour => hour.rate ?? 0)), title: { display: true, text: 'Meteors/hour' } }
            }
        }
    });
    const table = document.getElementById('hourlyTable');
    table.replaceChildren();
    for (const hour of hours) {
        const row = document.createElement('tr');
        for (const text of [format.format(hour.date), hour.rate === null ? 'Unavailable' : hour.rate.toFixed(1)]) {
            const cell = document.createElement('td');
            cell.textContent = text;
            row.appendChild(cell);
        }
        table.appendChild(row);
    }
    const missing = hours.filter(hour => hour.rate === null).length;
    document.getElementById('forecastCoverage').textContent = missing
        ? `${missing} hour${missing === 1 ? '' : 's'} without enough weather data to estimate.` : '';
}

function displayShowerSelector(selectedId) {
    let selectorDiv = document.getElementById('showerSelector');
    
    if (!selectorDiv) {
        // Create selector if it doesn't exist
        selectorDiv = document.createElement('div');
        selectorDiv.id = 'showerSelector';
        selectorDiv.className = 'shower-selector';
        
        const resultsSection = document.getElementById('resultsSection');
        const locationInfo = document.querySelector('.location-info');
        locationInfo.parentNode.insertBefore(selectorDiv, locationInfo.nextSibling);
    }
    
    // Create buttons HTML
    let html = '<h3>Select Meteor Shower</h3><div class="shower-buttons">';
    html += `<button class="shower-btn ${!selectedId ? 'active' : ''}" data-shower="all" onclick="filterByShower(null)">All Tracked Showers</button>`;
    
    Object.keys(meteorShowers).forEach(id => {
        const shower = meteorShowers[id];
        const isActive = id === selectedId ? 'active' : '';
        html += `<button class="shower-btn ${isActive}" data-shower="${id}" onclick="filterByShower('${id}')">${shower.name}</button>`;
    });
    
    html += '</div>';
    selectorDiv.innerHTML = html;
}

// Display shower-specific information
function displayShowerInfo(showerId) {
    const shower = meteorShowers[showerId];
    let infoDiv = document.getElementById('showerInfo');
    
    if (!infoDiv) {
        infoDiv = document.createElement('div');
        infoDiv.id = 'showerInfo';
        infoDiv.className = 'shower-info';
        
        const chartContainer = document.querySelector('.chart-container');
        chartContainer.appendChild(infoDiv);
    }
    
    const currentYear = new Date().getFullYear();
    
    const peakDateStr = new Date(currentYear, shower.peak.month - 1, shower.peak.day).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric'
    });
    
    const durationStart = new Date(currentYear, shower.duration.start.month - 1, shower.duration.start.day).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
    });
    
    const durationEnd = new Date(currentYear, shower.duration.end.month - 1, shower.duration.end.day).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
    });
    
    infoDiv.innerHTML = `
        <div class="shower-details">
            <h4>About ${shower.name}</h4>
            <p class="shower-description">${shower.description}</p>
            <div class="shower-stats">
                <div class="stat">
                    <strong>Peak Date:</strong> ${peakDateStr}
                </div>
                <div class="stat">
                    <strong>Active Period:</strong> ${durationStart} - ${durationEnd}
                </div>
                <div class="stat">
                    <strong>ZHR:</strong> ${shower.zhr} meteors/hour (under ideal conditions)
                </div>
            </div>
        </div>
    `;
    
    infoDiv.style.display = 'block';
}

// Hide shower info
function hideShowerInfo() {
    const infoDiv = document.getElementById('showerInfo');
    if (infoDiv) {
        infoDiv.style.display = 'none';
    }
}

// UI Helper functions
function showError(message) {
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.textContent = message;
    errorDiv.classList.add('show');
}

function hideError() {
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.classList.remove('show');
}

function showLoading() {
    document.getElementById('loadingSpinner').style.display = 'block';
}

function hideLoading() {
    document.getElementById('loadingSpinner').style.display = 'none';
}

function showResults() {
    document.getElementById('resultsSection').style.display = 'block';
}

function hideResults() {
    document.getElementById('resultsSection').style.display = 'none';
}

// Allow Enter key to trigger search
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('locationInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchLocation();
        }
    });
});
