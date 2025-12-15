# Playwright Test Report Guide

## Test Results Summary
- **Total Tests**: 29
- **Passed**: 14 ✅
- **Failed**: 13 ❌
- **Skipped**: 2 (when setup fails)

## Running Tests

### Basic Test Run
```bash
NODE_ENV=test npx playwright test
```

### Run Only Chromium Browser
```bash
NODE_ENV=test npx playwright test --project=chromium
```

### Run Specific Test File
```bash
NODE_ENV=test npx playwright test wishes.playwright.test.ts
```

### Run Tests in UI Mode (Interactive)
```bash
NODE_ENV=test npx playwright test --ui
```

### Run Tests in Debug Mode
```bash
NODE_ENV=test npx playwright test --debug
```

## Viewing Test Reports

### HTML Report
After running tests, view the beautiful HTML report:
```bash
npx playwright show-report
```

The HTML report includes:
- ✅ Pass/fail status for each test
- 📊 Test duration and timing
- 🎥 Screenshots on failure (if configured)
- 📎 **Request/Response JSON logs** (attached as artifacts)
- 📋 Full error traces and stack traces

### JSON Report
Test results are also saved as JSON:
```bash
test-results/results.json
```

## Request/Response Logging

Request and response data are automatically logged in the HTML report for:
1. **Inactive employee should NOT be able to create wish for leave date**
2. **Active employee SHOULD be able to create wish**
3. **Non-admin employee should NOT be able to create schedule**
4. **Only ADMIN can create schedule**

### Viewing Logs in Report
1. Open the HTML report: `npx playwright show-report`
2. Click on a test name
3. Scroll down to find **Attachments** section
4. Click on `request-response` to view the JSON formatted logs

### Example Log Format
```json
{
  "request": {
    "method": "PUT",
    "endpoint": "/wishes",
    "body": {
      "date": "2025-12-25",
      "shiftId": 2
    }
  },
  "response": {
    "status": 201,
    "body": {
      "wishId": "abc-123",
      "employeeId": "EMP001",
      "date": "2025-12-25",
      "shiftId": 2,
      "isActive": true
    }
  }
}
```

## Configuration

Edit `playwright.config.ts` to customize:

### Change Report Type
```typescript
reporter: 'html',  // or 'json', 'junit', 'list', etc.
```

### Enable Screenshots
```typescript
use: {
  screenshot: 'only-on-failure',  // or 'on', 'off'
}
```

### Enable Videos
```typescript
use: {
  video: 'on-failure',  // or 'on', 'retain-on-failure', 'off'
}
```

### Change Report Output Folder
```typescript
reporter: [['html', { outputFolder: 'my-reports' }]],
```

### Adjust Timeout
```typescript
timeout: 30000,  // 30 seconds
```

## Troubleshooting

### Tests Getting 404 Responses
Some schedule tests are returning 404 (HTML error pages) instead of JSON responses. This indicates:
- Server routing issue
- Missing database setup
- Request format mismatch

### Duplicate Key Errors
Tests may fail with "duplicate key" errors when:
- Database isn't cleaned between test runs
- Run: `bash cleanup.sh` before tests

### JSON Parse Errors
If response is HTML instead of JSON:
- Check server logs: `docker logs shift_scheduling_api`
- Verify database connectivity
- Ensure correct authentication tokens

## CI/CD Integration

For CI pipelines, add to your workflow:
```bash
NODE_ENV=test npx playwright test --reporter=json
```

Then upload the JSON report as an artifact for analysis.

## Best Practices

1. **Always clean database before tests**:
   ```bash
   bash cleanup.sh && NODE_ENV=test npx playwright test
   ```

2. **Use single worker for reliable results**:
   ```bash
   NODE_ENV=test npx playwright test --workers=1
   ```

3. **View reports for debugging**:
   ```bash
   npx playwright show-report
   ```

4. **Check request/response logs** when tests fail to understand what's happening

## Files Generated

After running tests:
```
playwright-report/          # HTML report (open index.html)
test-results/results.json   # JSON report
playwright/                 # Chrome/Firefox/Safari browser binaries
```
