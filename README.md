# 🌠 Meteor Shower Viewing Planner

A web application for finding the best times to view meteor showers at any location worldwide. Features real-time weather forecasts and detailed information about 9 major annual meteor showers.

## Features

- **Location Search**: Search for any location worldwide using natural language (e.g., "London, UK", "Tokyo, Japan")
- **Meteor Shower Database**: Information on 9 major annual meteor showers including:
  - Quadrantids (January)
  - Lyrids (April)
  - Eta Aquarids (May)
  - Perseids (August)
  - Draconids (October)
  - Orionids (October)
  - Leonids (November)
  - Geminids (December)
  - Ursids (December)
- **Radial Chart Visualization**: View a 7-day forecast as an intuitive polar area chart showing viewing quality ratings
- **Weather-Based Ratings**: Intelligent rating system based on:
  - Cloud cover (less clouds = better viewing)
  - Visibility conditions
  - Time of day (night hours weighted higher)
  - Peak viewing times (2-4 AM optimized for meteor showers)
  - Shower-specific factors (peak dates, radiant altitude)

## How It Works

1. Enter your location in the search box
2. View general viewing conditions or select a specific meteor shower
3. The app fetches current weather forecast data from Open-Meteo API
4. For specific showers, viewing ratings are adjusted based on:
   - Whether the shower is currently active
   - Proximity to peak dates
   - Radiant altitude (visibility of the radiant point in the sky)
5. Results are displayed in a radial chart showing average nightly viewing conditions

## Meteor Shower Information

Each meteor shower includes:
- **Peak Date**: When the shower reaches maximum activity
- **Active Period**: Date range when meteors from this shower are visible
- **ZHR (Zenithal Hourly Rate)**: Expected meteors per hour under ideal conditions
- **Description**: Key characteristics and viewing tips

## Rating Scale

- **Excellent (90-100)**: Clear skies, perfect viewing conditions
- **Good (70-89)**: Mostly clear, good viewing conditions
- **Fair (50-69)**: Partly cloudy, fair viewing conditions
- **Poor (0-49)**: Cloudy, poor viewing conditions

## Technologies Used

- **HTML5/CSS3/JavaScript**: Frontend implementation
- **Chart.js**: Radial chart visualization
- **Open-Meteo API**: Weather forecast data (no API key required)
- **OpenStreetMap Nominatim**: Geocoding service (no API key required)
- **Static Meteor Shower Data**: Compiled from astronomical databases

## GitHub Pages

This site is hosted on GitHub Pages. Visit it at: https://azzamunza.github.io/meteor-watch/

## API Credits

- Weather data: [Open-Meteo](https://open-meteo.com/) - Free weather API
- Location geocoding: [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/)

## License

See [LICENSE](LICENSE) file for details.
