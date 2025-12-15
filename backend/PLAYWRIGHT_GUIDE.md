# Playwright Test Setup

This guide explains how to run and manage Playwright tests for the API.

## Installation

Install Playwright dependencies (if not already installed):

```bash
npm install -D @playwright/test
```

## Running Tests

### Run all Playwright tests:
```bash
npx playwright test
```

### Run specific test file:
```bash
npx playwright test wishes.playwright.test.ts
npx playwright test schedule.playwright.test.ts
```

### Run tests with specific browser:
```bash
npx playwright test --project=chromium
npx playwright test --project=firefox
npx playwright test --project=webkit
```

### Run tests in headed mode (see browser):
```bash
npx playwright test --headed
```

### Run specific test by name:
```bash
npx playwright test -g "Non-admin employee"
```

### Debug mode:
```bash
npx playwright test --debug
```

### Watch mode:
```bash
npx playwright test --watch
```

## Generate HTML Report

After running tests, view the HTML report:
```bash
npx playwright show-report
```

## Comparison: Jest vs Playwright

### Jest (Original)
- ✅ Synchronous API (easier to read)
- ✅ Supertest integration (built for Express)
- ✅ Faster startup
- ✅ Better for unit/integration tests
- ❌ Limited browser testing

### Playwright (New)
- ✅ Multi-browser testing (Chrome, Firefox, Safari)
- ✅ Screenshots & videos on failure
- ✅ Better isolation & cleanup
- ✅ HTML reports with traces
- ✅ Mobile device emulation
- ✅ Headed mode for debugging
- ❌ Requires server running
- ❌ Slightly slower

## Configuration

Edit `playwright.config.ts` to:
- Change base URL: Modify `use: { baseURL: '...' }`
- Enable video recording: Add `video: 'on-failure'`
- Add screenshots: Add `screenshot: 'only-on-failure'`
- Adjust timeouts: Modify `timeout: 30000`

## File Locations

- **Playwright tests**: `src/__tests__/*.playwright.test.ts`
- **Config**: `playwright.config.ts`
- **Reports**: `playwright-report/` (generated after tests)

## Notes

- Tests automatically start your dev server before running
- Each test gets isolated data via setup/cleanup functions
- Logging works the same as in Jest version
- All original utility functions from testSetup.ts are reused
