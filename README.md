# 🌠 Meteor Shower Viewing Planner

A web application for finding the best times to view meteor showers at any location worldwide.

## Features

- **Location Search**: Search for any location worldwide using natural language (e.g., "London, UK", "Tokyo, Japan")
- **Radial Chart Visualization**: View a 7-day forecast as an intuitive polar area chart showing viewing quality ratings
- **Weather-Based Ratings**: Intelligent rating system based on:
  - Cloud cover (less clouds = better viewing)
  - Visibility conditions
  - Time of day (night hours weighted higher)
  - Peak viewing times (2-4 AM optimized for meteor showers)

## How It Works

1. Enter your location in the search box
2. The app fetches current weather forecast data from Open-Meteo API
3. Viewing quality ratings are calculated for each hour over the next 7 days
4. Results are displayed in a radial chart showing average nightly viewing conditions

## Rating Scale

- **Excellent (90-100)**: Clear skies, perfect viewing conditions
- **Good (70-89)**: Mostly clear, good viewing conditions
- **Fair (50-69)**: Partly cloudy, fair viewing conditions
- **Poor (0-49)**: Cloudy, poor viewing conditions

## Technologies Used

- **HTML5/CSS3/JavaScript**: Frontend implementation
- **Chart.js**: Radial chart visualization
- **Open-Meteo API**: Weather forecast data
- **OpenStreetMap Nominatim**: Geocoding service

## GitHub Pages

This site is hosted on GitHub Pages. Visit it at: https://azzamunza.github.io/meteor-watch/

## API Credits

- Weather data: [Open-Meteo](https://open-meteo.com/) - Free weather API
- Location geocoding: [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/)

## License

See [LICENSE](LICENSE) file for details.
