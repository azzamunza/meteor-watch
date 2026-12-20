const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = join(__dirname, '..');
const script = readFileSync(join(root, 'script.js'), 'utf8');
const html = readFileSync(join(root, 'index.html'), 'utf8');

function load(latitude = -31.95) {
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, {
            value: 'Test city', textContent: '', style: {},
            classList: { add() {}, remove() {} }, appendChild() {}
        });
        return elements.get(id);
    };
    const charts = [];
    const weather = { hourly: {
        time: ['2026-12-22T02:00', '2026-12-22T03:00'],
        cloud_cover: [0, 0], visibility: [24000, 24000]
    } };
    const context = vm.createContext({
        document: { getElementById: element, querySelector: element,
            querySelectorAll: () => [], addEventListener() {} },
        Chart: class {
            constructor(_, config) { this.data = config.data; charts.push(this); }
            destroy() { this.destroyed = true; }
        },
        fetch: async url => ({ ok: true, json: async () =>
            url.includes('open-meteo') ? weather
                : [{ display_name: 'Test city', lat: latitude, lon: 115.86 }] })
    });
    vm.runInContext(script, context);
    return { run: expression => vm.runInContext(expression, context), element, charts };
}

test('Perth search and Ursids filter show not visible, then general chart returns', async () => {
    assert.match(html, /id="forecastStatus" role="status"/);
    const app = load();
    await app.run('searchLocation()');
    assert.equal(app.charts.length, 1);
    app.run("filterByShower('ursids')");
    assert.match(app.element('forecastStatus').textContent, /^Not visible/);
    assert.equal(app.charts[0].destroyed, true);
    assert.equal(app.element('viewingChart').hidden, true);
    assert.equal(app.run("Math.max(...calculateViewingRatings(currentWeatherData, -31.95, 'ursids').map(r => r.rating))"), 0);
    app.run('filterByShower(null)');
    assert.equal(app.element('forecastStatus').textContent, '');
    assert.equal(app.element('viewingChart').hidden, false);
    assert.equal(app.charts.length, 2);
});

test('Ursids still have positive scores at a northern location in season', async () => {
    const app = load(45);
    await app.run("searchLocation('ursids')");
    assert.equal(app.element('forecastStatus').textContent, '');
    assert.ok(app.charts[0].data.datasets[0].data[0] > 0);
});

test('out-of-season shower gives a clear message rather than a chart', async () => {
    const app = load(45);
    await app.run("searchLocation('geminids')");
    assert.match(app.element('forecastStatus').textContent, /not active/);
    assert.equal(app.charts.length, 0);
});

test('same-month and year-crossing windows are inclusive', () => {
    const { run } = load();
    for (const [name, month, day, expected] of [
        ['ursids', 12, 16, false], ['ursids', 12, 17, true],
        ['ursids', 12, 26, true], ['ursids', 12, 27, false],
        ['quadrantids', 12, 27, false], ['quadrantids', 12, 28, true],
        ['quadrantids', 1, 12, true], ['quadrantids', 1, 13, false]
    ]) assert.equal(run(`isDateInShowerPeriod(${month}, ${day}, meteorShowers.${name})`), expected);
});

test('peak distance remains signed after peak and wraps across years', () => {
    const { run } = load();
    assert.equal(run('getDaysToPeak(new Date(2026, 11, 23), meteorShowers.ursids.peak)'), -1);
    assert.equal(run('getDaysToPeak(new Date(2026, 11, 31), meteorShowers.quadrantids.peak)'), 3);
    assert.equal(run('getDaysToPeak(new Date(2027, 0, 4), meteorShowers.quadrantids.peak)'), -1);
});
