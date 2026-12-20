# Meteor Watch

[Meteor Watch](https://meteor-watch.entangledlab.work/) estimates visible **shower meteors per hour** over the next seven days. Search for a location, choose all tracked showers or a particular shower, and compare the best forecast hours or inspect each local hour in the chart or table. The seven-day polar chart shows each date’s strongest hourly estimate using forecast weather; tap a wedge to select that day.

The **Plan ahead** chart can start on any future date and show the next 7, 30 or 365 days. Week and Month bars show the best hour per day; Year bars show the best hour in each seven-day block. This is clear-sky potential, not a long-range weather forecast. Use the separate hourly forecast when the date gets closer.

The model starts with each shower's catalogue peak rate. A generic activity curve tapers that rate away from the peak. The app adjusts it for the radiant's position, twilight, moonlight, cloud cover and atmospheric visibility. Daylight, inactivity and a radiant below the horizon produce zero, regardless of how clear the sky is. Missing weather data produces a gap rather than a fabricated zero when viewing could otherwise be possible.

These estimates are not guaranteed counts or calibrated probabilities. They do not model local light pollution, terrain, unexpected outbursts or sporadic meteors. The catalogue contains approximate annual dates and radiant positions, not an event-specific prediction service.

- Weather: [Open-Meteo](https://open-meteo.com/)
- Location search: [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/)
- Sky geometry: [Astronomy Engine](https://github.com/cosinekitty/astronomy)
- Chart: [Chart.js](https://www.chartjs.org/)

## Test

Run `npm ci` and `npm test`. The site itself is static and does not require a build.

Licensed under the [MIT License](LICENSE).
