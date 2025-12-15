import pool from './connection';

export async function initializeDatabase() {
  try {
    const client = await pool.connect();
    
    // Employees table
    await client.query(`
      CREATE TABLE IF NOT EXISTS employees (
        employee_id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'EMPLOYEE' CHECK (role IN ('EMPLOYEE', 'ADMIN')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Inactive periods table
    await client.query(`
      CREATE TABLE IF NOT EXISTS inactive_periods (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        reason VARCHAR(200),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Shifts table
    await client.query(`
      CREATE TABLE IF NOT EXISTS shifts (
        shift_id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        start_time TIME NOT NULL,
        end_time TIME NOT NULL,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Staffing requirements table
    await client.query(`
      CREATE TABLE IF NOT EXISTS shift_requirements (
        id SERIAL PRIMARY KEY,
        date DATE NOT NULL,
        shift_id INTEGER NOT NULL REFERENCES shifts(shift_id) ON DELETE CASCADE,
        required_employees INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(date, shift_id)
      );
    `);

    // Wishes table
    await client.query(`
      CREATE TABLE IF NOT EXISTS wishes (
        wish_id VARCHAR(50) PRIMARY KEY,
        employee_id VARCHAR(50) NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
        date DATE NOT NULL,
        shift_id INTEGER NOT NULL REFERENCES shifts(shift_id) ON DELETE CASCADE,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(employee_id, date, shift_id)
      );
    `);

    // Schedules table
    await client.query(`
      CREATE TABLE IF NOT EXISTS schedules (
        id SERIAL PRIMARY KEY,
        date DATE NOT NULL,
        shift_id INTEGER NOT NULL REFERENCES shifts(shift_id) ON DELETE CASCADE,
        employee_id VARCHAR(50) NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
        effective_moment TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(date, shift_id, employee_id)
      );
    `);

    // Frozen wishes table (tracks when wishes are frozen)
    await client.query(`
      CREATE TABLE IF NOT EXISTS frozen_dates (
        id SERIAL PRIMARY KEY,
        date DATE NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    client.release();
    console.log('Database initialized successfully');
  } catch (err) {
    console.error('Error initializing database:', err);
    throw err;
  }
}

export async function seedDatabase() {
  try {
    const client = await pool.connect();

    // Check if data already exists
    const employeeCheck = await client.query('SELECT COUNT(*) FROM employees');
    if (employeeCheck.rows[0].count > 0) {
      console.log('Database already seeded');
      client.release();
      return;
    }

    // Insert shifts
    await client.query(`
      INSERT INTO shifts (name, start_time, end_time, is_active) VALUES
      ('Morning Shift', '08:00', '16:00', true),
      ('Evening Shift', '16:00', '00:00', true)
    `);

    // Insert employees
    await client.query(`
      INSERT INTO employees (employee_id, name, role) VALUES
      ('EMP001', 'John Doe', 'EMPLOYEE'),
      ('EMP002', 'Jane Smith', 'EMPLOYEE'),
      ('EMP003', 'Mike Johnson', 'EMPLOYEE'),
      ('EMP004', 'Sarah Williams', 'EMPLOYEE'),
      ('EMP005', 'Robert Brown', 'ADMIN'),
      ('EMP006', 'Serena Williams', 'EMPLOYEE')
    `);

    // Insert inactive period for an employee on leave (next 5 days)
    const today = new Date();
    const leaveStart = new Date(today);
    const leaveEnd = new Date(today);
    leaveEnd.setDate(leaveEnd.getDate() + 4); // 5 days from today (0-4)
    
    const leaveStartStr = leaveStart.toISOString().split('T')[0];
    const leaveEndStr = leaveEnd.toISOString().split('T')[0];

    await client.query(`
      INSERT INTO inactive_periods (employee_id, start_date, end_date, reason) VALUES
      ('EMP002', $1, $2, 'Annual Leave')
    `, [leaveStartStr, leaveEndStr]);

    // Insert staffing requirements for next 7 days
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() + i);
      const dateStr = date.toISOString().split('T')[0];
      
      await client.query(`
        INSERT INTO shift_requirements (date, shift_id, required_employees) VALUES
        ($1, 1, 2),
        ($1, 2, 2)
      `, [dateStr]);
    }

    console.log('Database seeded successfully');
    client.release();
  } catch (err) {
    console.error('Error seeding database:', err);
    throw err;
  }
}
