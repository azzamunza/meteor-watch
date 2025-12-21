let viewingChart = null;
let currentCoords = null;
let currentWeatherData = null;
let selectedShower = null;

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
    
    selectedShower = showerId;
    
    try {
        // Geocode the location
        const coords = await geocodeLocation(location);
        currentCoords = coords;
        
        // Get weather data
        const weatherData = await getWeatherData(coords.lat, coords.lon);
        currentWeatherData = weatherData;
        
        // Calculate viewing ratings
        const viewingRatings = calculateViewingRatings(weatherData, coords.lat, showerId);
        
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
    
    selectedShower = showerId;
    
    // Update active button state
    document.querySelectorAll('.shower-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    if (showerId) {
        document.querySelector(`[data-shower="${showerId}"]`)?.classList.add('active');
    } else {
        document.querySelector('.shower-btn[data-shower="all"]')?.classList.add('active');
    }
    
    // Recalculate and display
    const viewingRatings = calculateViewingRatings(currentWeatherData, currentCoords.lat, showerId);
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
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=cloud_cover,visibility&timezone=auto&forecast_days=7`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
        throw new Error('Failed to fetch weather data');
    }
    
    const data = await response.json();
    return data;
}

// Calculate viewing ratings based on weather conditions
function calculateViewingRatings(weatherData, latitude, showerId = null) {
    const hourly = weatherData.hourly;
    const times = hourly.time;
    const cloudCover = hourly.cloud_cover;
    const visibility = hourly.visibility;
    
    const ratings = times.map((time, index) => {
        const date = new Date(time);
        const hour = date.getHours();
        
        // Calculate base rating from cloud cover (0-100, inverted so low cloud = high rating)
        let rating = 100 - cloudCover[index];
        
        // Adjust for visibility (scale visibility to 0-100 range, assuming max useful visibility is 24km)
        const visibilityMeters = visibility[index];
        const visibilityKm = visibilityMeters / 1000;
        const visibilityScore = Math.min(visibilityKm / 24, 1) * 100;
        
        // Combine cloud cover (70% weight) and visibility (30% weight)
        rating = rating * 0.7 + visibilityScore * 0.3;
        
        // Night bonus: Best viewing is between 10 PM and 5 AM
        // Peak viewing around 2-4 AM (after midnight when Earth rotates into meteor stream)
        let timeBonus = 0;
        if (hour >= 22 || hour < 6) {
            if (hour >= 2 && hour < 4) {
                timeBonus = 20; // Peak viewing time
            } else if ((hour >= 0 && hour < 2) || (hour >= 4 && hour < 6)) {
                timeBonus = 15; // Good viewing time
            } else {
                timeBonus = 10; // Decent viewing time
            }
        } else {
            // Daytime penalty
            rating = Math.min(rating, 30);
        }
        
        rating = Math.min(100, rating + timeBonus);
        
        // Apply meteor shower specific adjustments
        if (showerId && meteorShowers[showerId]) {
            const shower = meteorShowers[showerId];
            const showerBonus = calculateShowerBonus(date, hour, latitude, shower);
            rating = Math.min(100, rating + showerBonus);
        }
        
        return {
            time: time,
            date: date,
            rating: Math.round(rating),
            cloudCover: cloudCover[index],
            visibility: visibilityKm.toFixed(1),
            shower: showerId
        };
    });
    
    return ratings;
}

// Calculate bonus based on meteor shower activity and radiant altitude
function calculateShowerBonus(date, hour, latitude, shower) {
    let bonus = 0;
    
    // Check if date is within shower period
    const currentMonth = date.getMonth() + 1;
    const currentDay = date.getDate();
    
    const isActive = isDateInShowerPeriod(currentMonth, currentDay, shower);
    
    if (!isActive) {
        return -20; // Penalty if shower is not active
    }
    
    // Check if near peak
    const daysToPeak = getDaysToPeak(currentMonth, currentDay, shower.peak);
    
    if (daysToPeak === 0) {
        bonus += 15; // Peak night bonus
    } else if (Math.abs(daysToPeak) <= 1) {
        bonus += 10; // Near peak bonus
    } else if (Math.abs(daysToPeak) <= 3) {
        bonus += 5; // Within peak period
    }
    
    // Calculate radiant altitude (simplified)
    // Higher altitude = better viewing
    const radiantAltitude = calculateRadiantAltitude(hour, latitude, shower.radiant);
    
    if (radiantAltitude > 50) {
        bonus += 10; // Radiant high in sky
    } else if (radiantAltitude > 30) {
        bonus += 5; // Radiant at good altitude
    } else if (radiantAltitude < 0) {
        bonus -= 30; // Radiant below horizon
    }
    
    return bonus;
}

// Check if date is within shower active period
function isDateInShowerPeriod(month, day, shower) {
    const start = shower.duration.start;
    const end = shower.duration.end;
    
    // Handle year-crossing showers (like Quadrantids)
    if (start.month > end.month) {
        return (month > start.month || month < end.month) ||
               (month === start.month && day >= start.day) ||
               (month === end.month && day <= end.day);
    }
    
    // Normal case
    return (month > start.month && month < end.month) ||
           (month === start.month && day >= start.day) ||
           (month === end.month && day <= end.day);
}

// Calculate days to peak
function getDaysToPeak(currentMonth, currentDay, peak) {
    const now = new Date(2024, currentMonth - 1, currentDay);
    const peakDate = new Date(2024, peak.month - 1, peak.day);
    
    const diffTime = peakDate - now;
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
}

// Simplified radiant altitude calculation
function calculateRadiantAltitude(hour, latitude, radiant) {
    // This is a simplified calculation
    // In reality, you'd need more complex astronomical calculations
    
    // Convert hour to hour angle (0-24 maps to 0-360 degrees)
    const hourAngle = (hour - 12) * 15; // 15 degrees per hour
    
    // Simplified altitude formula
    // altitude = sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(HA)
    const latRad = latitude * Math.PI / 180;
    const decRad = radiant.dec * Math.PI / 180;
    const haRad = hourAngle * Math.PI / 180;
    
    const sinAlt = Math.sin(latRad) * Math.sin(decRad) + 
                   Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
    
    const altitude = Math.asin(sinAlt) * 180 / Math.PI;
    
    return altitude;
}

// Display results with radial chart
function displayResults(coords, ratings, showerId = null) {
    // Update location info
    document.getElementById('locationName').textContent = coords.name;
    document.getElementById('coordinates').textContent = 
        `Latitude: ${coords.lat.toFixed(4)}°, Longitude: ${coords.lon.toFixed(4)}°`;
    
    // Show shower selector
    displayShowerSelector(showerId);
    
    // Update chart title based on selected shower
    const chartTitle = document.querySelector('.chart-container h3');
    if (showerId && meteorShowers[showerId]) {
        chartTitle.textContent = `${meteorShowers[showerId].name} Viewing Forecast (Next 7 Days)`;
        
        // Show shower info
        displayShowerInfo(showerId);
    } else {
        chartTitle.textContent = 'Best Viewing Times (Next 7 Days)';
        hideShowerInfo();
    }
    
    // Group ratings by day
    const dayGroups = groupByDay(ratings);
    
    // Create radial chart
    createRadialChart(dayGroups);
    
    // Show results section
    showResults();
}

// Group ratings by day
function groupByDay(ratings) {
    const groups = {};
    
    ratings.forEach(rating => {
        const day = rating.date.toLocaleDateString('en-US', { 
            weekday: 'short', 
            month: 'short', 
            day: 'numeric' 
        });
        
        if (!groups[day]) {
            groups[day] = [];
        }
        
        groups[day].push(rating);
    });
    
    return groups;
}

// Create radial chart using Chart.js
function createRadialChart(dayGroups) {
    const ctx = document.getElementById('viewingChart');
    
    // Destroy existing chart if it exists
    if (viewingChart) {
        viewingChart.destroy();
    }
    
    // Prepare data for radial chart (polar area chart)
    const days = Object.keys(dayGroups);
    const datasets = [];
    
    // Calculate average rating for each day
    days.forEach((day, dayIndex) => {
        const dayRatings = dayGroups[day];
        
        // Get hourly averages for night hours (most relevant for viewing)
        const nightRatings = dayRatings.filter(r => {
            const hour = r.date.getHours();
            return hour >= 20 || hour < 6;
        });
        
        const avgRating = nightRatings.length > 0 
            ? nightRatings.reduce((sum, r) => sum + r.rating, 0) / nightRatings.length
            : dayRatings.reduce((sum, r) => sum + r.rating, 0) / dayRatings.length;
        
        datasets.push({
            label: day,
            data: [avgRating],
            backgroundColor: getRatingColor(avgRating, 0.6),
            borderColor: getRatingColor(avgRating, 1),
            borderWidth: 2
        });
    });
    
    // Create chart
    viewingChart = new Chart(ctx, {
        type: 'polarArea',
        data: {
            labels: days,
            datasets: [{
                label: 'Viewing Quality Rating',
                data: days.map(day => {
                    const dayRatings = dayGroups[day];
                    const nightRatings = dayRatings.filter(r => {
                        const hour = r.date.getHours();
                        return hour >= 20 || hour < 6;
                    });
                    const avgRating = nightRatings.length > 0 
                        ? nightRatings.reduce((sum, r) => sum + r.rating, 0) / nightRatings.length
                        : dayRatings.reduce((sum, r) => sum + r.rating, 0) / dayRatings.length;
                    return avgRating;
                }),
                backgroundColor: days.map(day => {
                    const dayRatings = dayGroups[day];
                    const nightRatings = dayRatings.filter(r => {
                        const hour = r.date.getHours();
                        return hour >= 20 || hour < 6;
                    });
                    const avgRating = nightRatings.length > 0 
                        ? nightRatings.reduce((sum, r) => sum + r.rating, 0) / nightRatings.length
                        : dayRatings.reduce((sum, r) => sum + r.rating, 0) / dayRatings.length;
                    return getRatingColor(avgRating, 0.6);
                }),
                borderColor: days.map(day => {
                    const dayRatings = dayGroups[day];
                    const nightRatings = dayRatings.filter(r => {
                        const hour = r.date.getHours();
                        return hour >= 20 || hour < 6;
                    });
                    const avgRating = nightRatings.length > 0 
                        ? nightRatings.reduce((sum, r) => sum + r.rating, 0) / nightRatings.length
                        : dayRatings.reduce((sum, r) => sum + r.rating, 0) / dayRatings.length;
                    return getRatingColor(avgRating, 1);
                }),
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                r: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        stepSize: 20,
                        callback: function(value) {
                            return value;
                        }
                    },
                    pointLabels: {
                        font: {
                            size: 12
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const rating = context.parsed.r.toFixed(1);
                            let quality = 'Poor';
                            if (rating >= 90) quality = 'Excellent';
                            else if (rating >= 70) quality = 'Good';
                            else if (rating >= 50) quality = 'Fair';
                            
                            return `${context.label}: ${rating}/100 (${quality})`;
                        }
                    }
                }
            }
        }
    });
}

// Get color based on rating
function getRatingColor(rating, alpha) {
    if (rating >= 90) {
        return `rgba(76, 175, 80, ${alpha})`; // Green - Excellent
    } else if (rating >= 70) {
        return `rgba(139, 195, 74, ${alpha})`; // Light Green - Good
    } else if (rating >= 50) {
        return `rgba(255, 193, 7, ${alpha})`; // Yellow - Fair
    } else {
        return `rgba(244, 67, 54, ${alpha})`; // Red - Poor
    }
}

// Display meteor shower selector buttons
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
    html += `<button class="shower-btn ${!selectedId ? 'active' : ''}" data-shower="all" onclick="filterByShower(null)">All Conditions</button>`;
    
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
    
    const peakDateStr = new Date(2024, shower.peak.month - 1, shower.peak.day).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric'
    });
    
    const durationStart = new Date(2024, shower.duration.start.month - 1, shower.duration.start.day).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
    });
    
    const durationEnd = new Date(2024, shower.duration.end.month - 1, shower.duration.end.day).toLocaleDateString('en-US', {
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
