import { expect, test } from '@playwright/test'
import { mockResidentApi } from './mockApi.js'

test.describe('Resident Public Transport UI', () => {
  test('loads Live Map by default, shows active buses, and displays trip arrivals on selection', async ({ page }) => {
    await mockResidentApi(page)
    await page.goto('/')

    await expect(page).toHaveTitle(/Live Map/)
    await expect(page.getByRole('tab', { name: 'Live Map' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('banner')).toContainText('Public Transport Waterloo Region')

    // Simulator notice & active vehicles render from mocked API
    await expect(page.getByText(/Simulated fleet movement is active/i)).toBeVisible()
    await expect(page.getByText('#2104').first()).toBeVisible()
    await expect(page.getByText('#2207').first()).toBeVisible()

    // Select bus #2104 to inspect upcoming estimated arrivals
    await page.getByRole('button', { name: /#2104/i }).click()
    await expect(page.getByText('Central Station').first()).toBeVisible()
    await expect(page.getByText('Fairway Station').first()).toBeVisible()
    await expect(page.getByText(/Estimated/i).first()).toBeVisible()
  })

  test('navigates to Schedules & Departures, expands a trip, and views Upcoming Departures', async ({ page }) => {
    await mockResidentApi(page)
    await page.goto('/')

    await page.getByRole('tab', { name: 'Schedules & Departures' }).click()
    await expect(page).toHaveTitle(/Schedules & Departures/)
    await expect(page.getByRole('heading', { name: 'Queen-River' })).toBeVisible()

    // Active route disruption banner is shown for Route 1
    await expect(page.getByRole('status', { name: 'Route service disruption notice' })).toContainText(
      'Central Station platform closure for emergency response',
    )

    // Timetable tab is selected by default and trips can be expanded
    await expect(page.getByRole('tab', { name: 'Timetable' })).toHaveAttribute('aria-selected', 'true')
    const timetablePanel = page.getByRole('tabpanel', { name: 'Timetable' })
    await timetablePanel.getByText('Trip 100', { exact: true }).click()
    await expect(timetablePanel).toContainText('Central Station')
    await expect(timetablePanel).toContainText('Fairway Station')

    // Switch to Upcoming Departures
    await page.getByRole('tab', { name: 'Upcoming Departures' }).click()
    await expect(page.getByRole('tab', { name: 'Upcoming Departures' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('tabpanel', { name: 'Upcoming Departures' })).toContainText('Central Station')
  })

  test('validates Journey Search inputs, searches itineraries, and swaps origin/destination', async ({ page }) => {
    await mockResidentApi(page)
    await page.goto('/')

    await page.getByRole('tab', { name: 'Journey Search' }).click()
    await expect(page).toHaveTitle(/Journey Search/)

    // Submitting empty fields shows validation message
    await page.getByRole('button', { name: /Find journeys/i }).click()
    await expect(page.getByText('Enter both an origin and a destination to search.')).toBeVisible()

    // Fill origin and destination and search
    await page.getByRole('combobox', { name: 'Origin' }).fill('Central Station')
    await page.getByRole('combobox', { name: 'Destination' }).fill('Fairway Station')
    await page.getByRole('button', { name: /Find journeys/i }).click()

    await expect(page.getByText('Found 3 itinerary options.')).toBeVisible()
    await expect(page.getByText('Direct', { exact: true }).first()).toBeVisible()

    // Swap origin & destination
    await page.getByRole('button', { name: /Swap origin and destination/i }).click()
    await expect(page.getByRole('combobox', { name: 'Origin' })).toHaveValue('Fairway Station')
    await expect(page.getByRole('combobox', { name: 'Destination' })).toHaveValue('Central Station')
  })

  test('filters Service Alerts and jumps back to route schedule', async ({ page }) => {
    await mockResidentApi(page)
    await page.goto('/')

    await page.getByRole('tab', { name: /Service Alerts/i }).click()
    await expect(page).toHaveTitle(/Service Alerts/)

    await expect(page.getByText('King St N watermain construction detour')).toBeVisible()
    await expect(page.getByText('Central Station platform closure for emergency response')).toBeVisible()

    // Filter by disruption type
    await page.getByLabel('Disruption type').selectOption('detour')
    await expect(page.getByText('King St N watermain construction detour')).toBeVisible()
    await expect(page.getByText('Central Station platform closure for emergency response')).toHaveCount(0)

    // Jump to route schedule from affected route card
    await page.getByRole('button', { name: /View schedule/i }).first().click()
    await expect(page.getByRole('tab', { name: 'Schedules & Departures' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('heading', { name: 'King' })).toBeVisible()
  })

  test('displays an error notice when routes fail to load', async ({ page }) => {
    await mockResidentApi(page, { routesError: true })
    await page.goto('/')

    await expect(page.getByText(/We couldn’t load transit information/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Try again/i })).toBeVisible()
  })

  test('filters Live Map vehicles by status, pauses auto-refresh, and pins a stop', async ({ page }) => {
    await mockResidentApi(page)
    await page.goto('/')

    // Filter active vehicles by Delayed status
    await page.locator('details.primary-route-filters summary').click()
    await page.getByLabel('Status').selectOption('delayed')
    await expect(page.getByText('1 reporting')).toBeVisible()
    await expect(page.getByRole('button', { name: /#2207/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /#2104/i })).toHaveCount(0)

    // Pause live auto-refresh
    await page.getByRole('button', { name: /Live · 3s/i }).click()
    await expect(page.getByText(/Updates paused\. Resume to check current arrivals\./i)).toBeVisible()

    // Pin Central Station in the departure board
    await page.getByRole('button', { name: 'Pin Central Station' }).click()
    await expect(page.getByRole('group', { name: 'Pinned stops' })).toContainText('Central Station')
  })

  test('switches travel direction and jumps to Live Map via Live buses shortcut', async ({ page }) => {
    await mockResidentApi(page)
    await page.goto('/')

    await page.getByRole('tab', { name: 'Schedules & Departures' }).click()
    await expect(page.getByText('Route 1 · Direction 1')).toBeVisible()

    // Switch to Direction 2 (route id 2)
    await page.getByLabel('Travel direction').selectOption('2')
    await expect(page.getByText('Route 1 · Direction 2')).toBeVisible()

    // Jump to Live Map pre-filtered to this route
    await page.getByRole('button', { name: 'Live buses' }).click()
    await expect(page.getByRole('tab', { name: 'Live Map' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByText('0 reporting')).toBeVisible()
  })

  test('shows a helpful message when Journey Search finds no itineraries', async ({ page }) => {
    await mockResidentApi(page, { emptyJourneys: true })
    await page.goto('/')

    await page.getByRole('tab', { name: 'Journey Search' }).click()
    await page.getByRole('combobox', { name: 'Origin' }).fill('Central Station')
    await page.getByRole('combobox', { name: 'Destination' }).fill('Fairway Station')
    await page.getByRole('button', { name: /Find journeys/i }).click()

    await expect(
      page.getByText('No transit itineraries found between the selected origin and destination in this time window.').first(),
    ).toBeVisible()
  })

  test('toggles between light and dark themes', async ({ page }) => {
    await mockResidentApi(page)
    await page.goto('/')

    await page.getByRole('button', { name: 'Switch to dark mode' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await page.getByRole('button', { name: 'Switch to light mode' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })
})
