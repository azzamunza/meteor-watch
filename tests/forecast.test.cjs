const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const Astronomy = require(process.env.ASTRONOMY_TEST_PATH || 'astronomy-engine');

const root = join(__dirname, '..');
const script = readFileSync(join(root, 'script.js'), 'utf8');
const utc = (day, hour = 0) => Date.UTC(2026, 11, day, hour) / 1000;
const perth = { lat: -31.95, lon: 115.86 };
const north = { lat: 45, lon: 0 };
const times = Array.from({ length: 48 }, (_, i) => utc(22, i));
function weather(time = times, cloud = 0, visibility = 24000, timezone = 'UTC') {
    return { timezone, hourly: { time, cloud_cover: time.map(() => cloud), visibility: time.map(() => visibility) } };
}
function load(coords = perth, fixture = weather(times, 0, 24000, 'Australia/Perth')) {
    const elements = new Map(), charts = [], plannerCharts = [], radarCharts = [];
    const create = () => ({
        value: 'Test city', textContent: '', style: {}, children: [],
        replaceChildren() { this.children = []; },
        appendChild(child) { this.children.push(child); },
        classList: { add() {}, remove() {} }
    });
    const element = id => {
        if (!elements.has(id)) elements.set(id, { ...create(), id, value: id === 'locationInput' ? 'Test city' : '' });
        return elements.get(id);
    };
    class FixtureDate extends Date {
        constructor(...args) { super(...(args.length ? args : [FixtureDate.now()])); }
        static now() { return Date.UTC(2026, 11, 20, 6); }
    }
    const context = vm.createContext({
        Astronomy, Date: FixtureDate, fixture, coords,
        document: { getElementById: element, querySelector: element,
            createElement: create, addEventListener() {} },
        Chart: class {
            constructor(target, config) { this.config = config;
                (target.id === 'planningChart' ? plannerCharts : target.id === 'weeklyChart' ? radarCharts : charts).push(this); }
            destroy() { this.destroyed = true; }
        },
        fetch: async url => ({ ok: true, json: async () =>
            url.includes('open-meteo') ? fixture
                : [{ display_name: 'Test city', lat: coords.lat, lon: coords.lon }] })
    });
    vm.runInContext(script, context);
    return { run: expression => vm.runInContext(expression, context), element, charts, plannerCharts, radarCharts };
}

test('Perth search renders hourly bars and Ursids remain zero in clear weather', async () => {
    const app = load();
    await app.run('searchLocation()');
    assert.equal(app.charts[0].config.type, 'bar');
    assert.equal(app.charts[0].config.data.labels[0], '08:00');
    app.run("filterByShower('ursids')");
    assert.match(app.element('forecastStatus').textContent, /^Not visible/);
    assert.ok(app.charts[1].config.data.datasets[0].data.every(rate => rate === 0));
    assert.equal(app.element('bestHoursSection').hidden, true);
    assert.ok(app.charts[0].destroyed);
});

test('northern Ursids vary through the night, with zero at midday', async () => {
    const app = load(north, weather());
    await app.run("searchLocation('ursids')");
    const rates = app.charts[0].config.data.datasets[0].data;
    assert.equal(rates.length, 24);
    assert.equal(rates[12], 0);
    assert.ok(rates.some(rate => rate > 0));
    assert.ok(new Set(rates).size > 3);
    assert.equal(app.element('bestHours').children.length, 3);
    app.element('forecastDay').value = '2026-12-23';
    app.run('renderHourlyChart()');
    assert.equal(app.charts[1].config.data.labels.length, 24);
});

test('inactive shower gives zero, while weather only reduces a viable hour', () => {
    const clear = load(north).run("calculateHourlyRates(fixture, coords, 'ursids')");
    const cloudy = load(north, weather(times, 50)).run("calculateHourlyRates(fixture, coords, 'ursids')");
    // Local dates are identical on the viable interval around the first midnight.
    const control = load(north, weather()).run("calculateHourlyRates(fixture, coords, 'ursids')");
    assert.ok(clear.some(hour => hour.rate > 0));
    assert.ok(control.every((h, i) => Math.abs(h.rate / 2 - cloudy[i].rate) < 1e-8));
    const inactive = load(north, weather([utc(27, 3)])).run("calculateHourlyRates(fixture, coords, 'ursids')");
    assert.equal(inactive[0].rate, 0);
});

test('unknown weather is not reported as zero; complete cloud is zero', () => {
    const missing = load(north, weather(times, null)).run("calculateHourlyRates(fixture, coords, 'ursids')");
    const overcast = load(north, weather(times, 100)).run("calculateHourlyRates(fixture, coords, 'ursids')");
    assert.ok(missing.some(hour => hour.rate === null));
    assert.ok(overcast.every(hour => hour.rate === 0));
});

test('clear and dark still yields zero for a radiant that has not risen', () => {
    const result = load(perth, weather([utc(13, 13), utc(13, 20)], 0, 24000, 'Australia/Perth'))
        .run("calculateHourlyRates(fixture, coords, 'geminids')");
    assert.equal(result[0].rate, 0);
    assert.ok(result[1].rate > 0);
    assert.equal(result[1].dayKey, '2026-12-14');
});

test('same-month and year-crossing date boundaries stay inclusive', () => {
    const { run } = load();
    for (const [name, month, day, expected] of [
        ['ursids', 12, 16, false], ['ursids', 12, 17, true],
        ['ursids', 12, 26, true], ['ursids', 12, 27, false],
        ['quadrantids', 12, 27, false], ['quadrantids', 12, 28, true],
        ['quadrantids', 1, 12, true], ['quadrantids', 1, 13, false]
    ]) assert.equal(run(`isDateInShowerPeriod(${month}, ${day}, meteorShowers.${name})`), expected);
    assert.equal(run('getDaysToPeak({year:2026, month:12, day:23}, meteorShowers.ursids.peak)'), -1);
    assert.equal(run('getDaysToPeak({year:2026, month:12, day:31}, meteorShowers.quadrantids.peak)'), 3);
});

test('weather forecast and adjustable clear-sky planner are separate charts', async () => {
    const app = load(perth);
    await app.run('searchLocation()');
    const count = app.charts.length;
    assert.equal(app.plannerCharts[0].config.data.labels.length, 7);
    app.element('planStart').value = '2027-05-01';
    app.element('planRange').value = 'month';
    app.run('renderPlanningChart()');
    assert.equal(app.charts.length, count);
    assert.equal(app.plannerCharts[1].config.data.labels.length, 30);
    assert.equal(app.plannerCharts[1].config.data.labels[0], '1 May 2027');
    assert.ok(app.plannerCharts[1].config.data.datasets[0].data.some(rate => rate > 0));
    assert.match(app.element('planSummary').textContent, /Best clear-sky hour/);
    app.element('planRange').value = 'year';
    app.run('renderPlanningChart()');
    assert.equal(app.plannerCharts[2].config.data.labels.length, 53);
    assert.match(app.element('planGrouping').textContent, /7-day block/);
});

test('year uses local date buckets and preserves zero for a never-visible shower', () => {
    const { run } = load(perth);
    const year = run("planningWindow('2027-01-01', 'year', 'Australia/Perth', coords, 'ursids', 0)");
    assert.equal(year.length, 53);
    assert.equal(year[0].start, '2027-01-01');
    assert.equal(year.at(-1).end, '2027-12-31');
    assert.ok(year.every(bucket => bucket.best.rate === 0));
});

test('planning dates handle DST and half-hour timezones', () => {
    const { run } = load(perth);
    assert.equal(run("localMidnight('2027-03-15', 'America/New_York') - localMidnight('2027-03-14', 'America/New_York')"), 23 * 3600000);
    assert.equal(run("new Date(localMidnight('2027-01-01', 'Australia/Adelaide')).toISOString()"), '2026-12-31T13:30:00.000Z');
});

test('radar charts seven local dates and selecting a wedge updates hourly detail', async () => {
    const start = utc(22) - 4 * 3600;
    const time = Array.from({length: 168}, (_, i) => start + i * 3600);
    const app = load(north, weather(time, 0, 24000, 'UTC'));
    await app.run("searchLocation('ursids')");
    const radar = app.radarCharts[0].config;
    assert.equal(radar.type, 'polarArea');
    assert.equal(radar.data.labels.length, 7);
    assert.ok(radar.data.datasets[0].data.some(rate => rate > 0));
    const expected = app.run('getWeeklyPeaks(hourlyForecast)[1].key');
    radar.options.onClick(null, [{ index: 1 }]);
    assert.equal(app.element('forecastDay').value, expected);
    assert.equal(app.charts.length, 2);
    assert.equal(app.plannerCharts.length, 1);
});

test('daily radar uses max hourly rate and distinguishes missing weather from zero', () => {
    const app = load();
    assert.equal(app.run(`JSON.stringify(getWeeklyPeaks([
        {dayKey:'2026-12-22',rate:1.5}, {dayKey:'2026-12-22',rate:3.25},
        {dayKey:'2026-12-23',rate:null}, {dayKey:'2026-12-24',rate:0}
    ]).map(day=>day.best?.rate ?? null))`), '[3.25,null,0]');
});
