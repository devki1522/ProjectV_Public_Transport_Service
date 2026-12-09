import {
  activeDisruptions,
  activeVehicles,
  departures,
  estimatedArrivals,
  journeyResult,
  routeShape,
  routes,
  serviceStatusResponse,
  simulatorStatus,
  stopsCatalog,
  timetable,
} from '../src/test/fixtures.js'

const TRANSPARENT_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

/**
 * Intercepts all /api/* requests and OpenStreetMap tile requests so Playwright
 * UI tests run deterministically without a live Go backend or database.
 */
export async function mockResidentApi(page, overrides = {}) {
  // Stub OpenStreetMap tiles so Leaflet map renders without external network calls.
  await page.route('https://*.tile.openstreetmap.org/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: Buffer.from(TRANSPARENT_PNG_BASE64, 'base64'),
    })
  })

  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace(/^\/api\/transport\/v\d+/, '/api')

    if (overrides.routesError && path === '/api/routes') {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Database unavailable' }),
      })
      return
    }

    if (path === '/api/routes') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(routes),
      })
      return
    }

    if (path === '/api/service-status') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(serviceStatusResponse({ disruptions: activeDisruptions })),
      })
      return
    }

    if (path === '/api/vehicles/simulator') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(simulatorStatus()),
      })
      return
    }

    if (path === '/api/vehicles') {
      const routeId = url.searchParams.get('route_id')
      const filtered = routeId
        ? activeVehicles.filter((v) => v.route_id === Number(routeId))
        : activeVehicles
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(filtered),
      })
      return
    }

    const shapeMatch = path.match(/^\/api\/routes\/(\d+)\/shape$/)
    if (shapeMatch) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(routeShape(Number(shapeMatch[1]))),
      })
      return
    }

    const scheduleMatch = path.match(/^\/api\/routes\/(\d+)\/schedule$/)
    if (scheduleMatch) {
      const date = url.searchParams.get('date') || '2026-11-10'
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(timetable(Number(scheduleMatch[1]), date, 3)),
      })
      return
    }

    const tripArrivalsMatch = path.match(/^\/api\/trips\/(\d+)\/arrivals$/)
    if (tripArrivalsMatch) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(estimatedArrivals(Number(tripArrivalsMatch[1]))),
      })
      return
    }

    const stopArrivalsMatch = path.match(/^\/api\/stops\/(\d+)\/arrivals$/)
    if (stopArrivalsMatch) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(estimatedArrivals(100)),
      })
      return
    }

    if (path === '/api/departures') {
      const from = url.searchParams.get('from') || '2026-11-10T13:00:00Z'
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(departures(from)),
      })
      return
    }

    if (path === '/api/stops') {
      const q = (url.searchParams.get('q') || '').toLowerCase()
      const filtered = q
        ? stopsCatalog.filter((s) => s.name.toLowerCase().includes(q))
        : stopsCatalog
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(filtered),
      })
      return
    }

    if (path === '/api/journeys') {
      const origin = url.searchParams.get('origin') || 'Central Station'
      const destination = url.searchParams.get('destination') || 'Fairway Station'
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          journeyResult({
            origin,
            destination,
            empty: Boolean(overrides.emptyJourneys),
            estimate: true,
          }),
        ),
      })
      return
    }

    // Fallback for any unhandled /api/* calls
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    })
  })
}
