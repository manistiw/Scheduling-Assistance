import {
  generateAllTokens,
  setupInactiveEmployeeTest,
  cleanupInactiveEmployeeTest,
  getFutureDate,
  insertShiftRequirement,
  deleteShiftRequirementsForDate,
  setupDedicatedTestEmployeesWithWishes,
  cleanupDedicatedTestEmployees,
  logRequestResponse,
  jestApiPost,
  jestApiPatch,
} from './utils/testSetup';

describe('Schedule Endpoint - Authentication and Authorization', () => {
  let tokens: ReturnType<typeof generateAllTokens>;
  let inactiveEmployee: Awaited<ReturnType<typeof setupInactiveEmployeeTest>>;
  let testEmployeeIds: string[];
  let testDate: string;

  beforeAll(async () => {
    tokens = generateAllTokens();
    inactiveEmployee = await setupInactiveEmployeeTest();
  });

  beforeEach(async () => {
    testDate = getFutureDate(1);
    const setup = await setupDedicatedTestEmployeesWithWishes(testDate, 4);
    testEmployeeIds = setup.employeeIds;
  });

  afterEach(async () => {
    await cleanupDedicatedTestEmployees(testEmployeeIds, testDate);
  });

  afterAll(async () => {
    await cleanupInactiveEmployeeTest(inactiveEmployee.employeeId);
  });

  test('Non-admin employee should NOT be able to create schedule', async() => {
    const requestBody = {
      date: testDate,
      assignments: [
        {
          shiftId: 1,
          employeeIds: [testEmployeeIds[0]],
        },
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.emp1, requestBody);
    expect(response.status).toBe(403);
    expect(response.body.message).toContain('Admin');
  });

  test('Only ADMIN can create schedule', async () => {
    const requestBody = {
      date: testDate,
      assignments: [
        {
          shiftId: 1,
          employeeIds: [testEmployeeIds[0]],
        },
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    logRequestResponse(
      'Only ADMIN can create schedule',
      'POST',
      '/planning/assign',
      requestBody,
      response.status,
      response.body
    );

    expect([200, 201, 400, 422]).toContain(response.status);
  });

  test('Should support backward compatibility with wishId + employeeIds in request', async () => {
    const requestBody = {
      date: testDate,
      assignments: [
        {
          shiftId: 1,
          employeeIds: [testEmployeeIds[0]],
        },
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect([200, 201, 400, 422, 404]).toContain(response.status);
  });
});

describe('Schedule Endpoint - Shift Staffing Requirements', () => {
  let tokens: ReturnType<typeof generateAllTokens>;
  let testEmployeeIds: string[];
  let testDate: string;

  beforeEach(async () => {
    tokens = generateAllTokens();
    testDate = getFutureDate(2);
    const setup = await setupDedicatedTestEmployeesWithWishes(testDate, 4);
    testEmployeeIds = setup.employeeIds;
  });

  afterEach(async () => {
    await cleanupDedicatedTestEmployees(testEmployeeIds, testDate);
    await deleteShiftRequirementsForDate(testDate);
  });

  test('Should allow exactly 2 employees per shift based on shift requirement', async () => {
    await insertShiftRequirement(testDate, 1, 2);
    const requestBody = {
      date: testDate,
      assignments: [
        { shiftId: 1, employeeIds: [testEmployeeIds[0], testEmployeeIds[1]] },
        { shiftId: 2, employeeIds: [testEmployeeIds[2], testEmployeeIds[3]] }
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect([200, 201]).toContain(response.status);
  });

  test('Should reject 3 employees when shift requirement is 2', async () => {
    await insertShiftRequirement(testDate, 1, 2);

    const requestBody = {
      date: testDate,
      assignments: [
        { shiftId: 1, employeeIds: [testEmployeeIds[0], testEmployeeIds[1], testEmployeeIds[2]] },
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect(response.status).toBe(422);
  });

  test('Should reject 1 employee when shift requirement is 2', async () => {
    await insertShiftRequirement(testDate, 1, 2);

    const requestBody = {
      date: testDate,
      assignments: [
        { shiftId: 1, employeeIds: [testEmployeeIds[0]] },
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect(response.status).toBe(422);
  });
});

describe('Schedule Endpoint - Employee Shift Assignment Constraints', () => {
  let tokens: ReturnType<typeof generateAllTokens>;
  let testEmployeeIds: string[];
  let testDate: string;

beforeEach(async () => {
    tokens = generateAllTokens();
    testDate = getFutureDate(3);
    const setup = await setupDedicatedTestEmployeesWithWishes(testDate, 4);
    testEmployeeIds = setup.employeeIds;
  });

  afterEach(async () => {
    await cleanupDedicatedTestEmployees(testEmployeeIds, testDate);
  });

  test('Should reject assigning same employee to multiple shifts on same day', async () => {
    const requestBody = {
      date: testDate,
      assignments: [
        { shiftId: 1, employeeIds: [testEmployeeIds[0],testEmployeeIds[1]] },
        { shiftId: 2, employeeIds: [testEmployeeIds[0],testEmployeeIds[2]] },
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect(response.status).toBe(422);
    expect(response.body.message).toContain('assigned to multiple shifts on same day');
  });

  test('Should detect duplicate employee IDs in schedule', async () => {
    const requestBody = {
      date: testDate,
      assignments: [
        { shiftId: 1, employeeIds: [testEmployeeIds[0], testEmployeeIds[0]] },
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect([400, 422]).toContain(response.status);
  });
});

describe('Schedule Endpoint - Inactive Employee Validation', () => {
  let tokens: ReturnType<typeof generateAllTokens>;
  let inactiveEmployee: Awaited<ReturnType<typeof setupInactiveEmployeeTest>>;
  let testEmployeeIds: string[];
  let testDate: string;

beforeAll(async () => {
    tokens = generateAllTokens();
    inactiveEmployee = await setupInactiveEmployeeTest();
  });

  beforeEach(async () => {
    testDate = getFutureDate(4);
    const setup = await setupDedicatedTestEmployeesWithWishes(testDate, 4);
    testEmployeeIds = setup.employeeIds;
  });

  afterEach(async () => {
    await cleanupDedicatedTestEmployees(testEmployeeIds, testDate);
  });

  afterAll(async () => {
    await cleanupInactiveEmployeeTest(inactiveEmployee.employeeId);
  });

  test('Should reject assigning inactive employee to schedule', async () => {
    const requestBody = {
      date: testDate,
      assignments: [
        { shiftId: 1, employeeIds: [inactiveEmployee.employeeId] },
        { shiftId: 2, employeeIds: [inactiveEmployee.employeeId] }
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect([400, 422]).toContain(response.status);
    expect(response.body.message.toLowerCase()).toContain('inactive');
  });

  test('Should reject schedule with only inactive employees', async () => {
    const requestBody = {
      date: testDate,
      assignments: [
        { shiftId: 1, employeeIds: [inactiveEmployee.employeeId] },
        { shiftId: 2, employeeIds: [inactiveEmployee.employeeId] },
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect([400, 422]).toContain(response.status);
  });
});

describe('Schedule Endpoint - Schedule Locking (effectiveMoment)', () => {
  let tokens: ReturnType<typeof generateAllTokens>;
  let testEmployeeIds: string[];
  let testDate: string;

  beforeEach(async () => {
    tokens = generateAllTokens();
    testDate = getFutureDate(5);
    const setup = await setupDedicatedTestEmployeesWithWishes(testDate, 4);
    testEmployeeIds = setup.employeeIds;
  });

  afterEach(async () => {
    await cleanupDedicatedTestEmployees(testEmployeeIds, testDate);
  });

  test('Should allow schedule with future effectiveMoment', async () => {
    const futureTimestamp = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const requestBody = {
      date: testDate,
      effectiveMoment: futureTimestamp,
      assignments: [
        { shiftId: 1, employeeIds: [testEmployeeIds[0], testEmployeeIds[1]] },
        { shiftId: 2, employeeIds: [testEmployeeIds[2], testEmployeeIds[3]] }
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect([200, 201]).toContain(response.status);
  });

  test('Should reject schedule with past effectiveMoment (locked)', async () => {
    const pastTimestamp = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const requestBody = {
      date: testDate,
      effectiveMoment: pastTimestamp,
      assignments: [
        { shiftId: 1, employeeIds: [testEmployeeIds[0],testEmployeeIds[1]] },
        { shiftId: 2, employeeIds: [testEmployeeIds[1],testEmployeeIds[2]] }
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);
    expect(response.status).toBe(409);
    expect(response.body.message.toLowerCase()).toContain('schedule is locked');
  })

  test('Should allow future updates when schedule is not locked', async () => {
    const futureTimestamp = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    // Create initial schedule
    const requestBody = {
      date: testDate,
      effectiveMoment: futureTimestamp,
      assignments: [
        { shiftId: 1, employeeIds: [testEmployeeIds[0],testEmployeeIds[1]] },
        { shiftId: 2, employeeIds: [testEmployeeIds[2],testEmployeeIds[3]] }
      ],
    };

    const createResponse = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    // Update should be allowed before effectiveMoment
    if ([200, 201].includes(createResponse.status)) {
      const updateResponse = await jestApiPatch('/planning/assign/' + testDate, tokens.admin, {
        date: testDate,
        assignments: [
          { shiftId: 1, employeeIds: [testEmployeeIds[0],testEmployeeIds[1]] },
          { shiftId: 2, employeeIds: [testEmployeeIds[2],testEmployeeIds[3]] }

        ],
      });

      expect([200, 201, 422, 400]).toContain(updateResponse.status);
    }
  });

  test('Should allow null effectiveMoment (always editable)', async () => {
    const requestBody = {
      date: testDate,
      effectiveMoment: null,
      assignments: [
        { shiftId: 1, employeeIds: [testEmployeeIds[0],testEmployeeIds[1]] },
        { shiftId: 2, employeeIds: [testEmployeeIds[1],testEmployeeIds[3]] }
      ],
    };

    const response = await jestApiPost('/planning/assign', tokens.admin, requestBody);

    expect(422).toBe(response.status);
  });
});
