let viewingChart = null;

// Search for location and get weather data
async function searchLocation() {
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
        
        // Get weather data
        const weatherData = await getWeatherData(coords.lat, coords.lon);
        
        // Calculate viewing ratings
        const viewingRatings = calculateViewingRatings(weatherData);
        
        // Display results
        displayResults(coords, viewingRatings);
        
    } catch (error) {
        showError(error.message);
    } finally {
        hideLoading();
    }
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
function calculateViewingRatings(weatherData) {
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
        
        return {
            time: time,
            date: date,
            rating: Math.round(rating),
            cloudCover: cloudCover[index],
            visibility: visibilityKm.toFixed(1)
        };
    });
    
    return ratings;
}

// Display results with radial chart
function displayResults(coords, ratings) {
    // Update location info
    document.getElementById('locationName').textContent = coords.name;
    document.getElementById('coordinates').textContent = 
        `Latitude: ${coords.lat.toFixed(4)}°, Longitude: ${coords.lon.toFixed(4)}°`;
    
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
