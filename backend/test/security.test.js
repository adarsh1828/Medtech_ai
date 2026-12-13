import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.MEDTECH_TEST_DB = ':memory:';
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_URL;
delete process.env.TURSO_AUTH_TOKEN;

const { initializeDatabase, getOne, run, db } = await import('../src/db.js');
const { initializeOPD } = await import('../src/services/opd.js');
const { generateToken } = await import('../src/middleware/auth.js');
const { default: nurseRouter } = await import('../src/routes/nurse.js');
const { default: housekeepingRouter } = await import('../src/routes/housekeeping.js');
const { default: emergencyRouter } = await import('../src/routes/emergency.js');
const { default: bedsRouter } = await import('../src/routes/beds.js');
const { default: billingRouter } = await import('../src/routes/billing.js');
const { default: labReportsRouter } = await import('../src/routes/labReports.js');
const { default: opdRouter } = await import('../src/routes/opd.js');

test('clinical, operational, billing RBAC and batch Hall TV display security', async t => {
  await initializeDatabase();
  await initializeOPD();

  const patUser1 = await getOne("SELECT id FROM Users WHERE role = 'patient' ORDER BY id LIMIT 1");
  const patRec1 = await getOne('SELECT id FROM Patients WHERE user_id = ?', [patUser1.id]);
  const pat2Res = await run("INSERT INTO Users (email, password_hash, role, full_name) VALUES ('other.pat@test.local', 'x', 'patient', 'Other Patient')");
  const patRec2Res = await run('INSERT INTO Patients (user_id, full_name) VALUES (?, ?)', [pat2Res.lastID, 'Other Patient']);
  const invRes = await run(
    `INSERT INTO Invoices (invoice_number, patient_id, total_amount, net_amount, payment_status)
     VALUES ('INV-SEC-001', ?, 500, 500, 'pending')`,
    [patRec1.id]
  );

  const admin = { role: 'admin', userId: 1 };
  const nurse = { role: 'nurse', userId: 17 };
  const cleaner = { role: 'cleaning', userId: 18 };
  const patient1 = { role: 'patient', userId: patUser1.id };
  const patient2 = { role: 'patient', userId: pat2Res.lastID };

  const app = express();
  app.use(express.json());
  app.use('/api/nurse', nurseRouter);
  app.use('/api/housekeeping', housekeepingRouter);
  app.use('/api/emergency-sos', emergencyRouter);
  app.use('/api/beds', bedsRouter);
  app.use('/api/billing', billingRouter);
  app.use('/api/lab-reports', labReportsRouter);
  app.use('/api/opd', opdRouter);

  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (path, who, body, method = 'POST') => {
    const headers = { 'Content-Type': 'application/json' };
    if (who) headers.Authorization = `Bearer ${generateToken(who)}`;
    const res = await fetch(base + path, {
      method: body ? method : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };

  try {
    await t.test('nurse, housekeeping and emergency routes reject unauthenticated and unauthorized roles', async () => {
      assert.equal((await call('/nurse/vitals')).status, 401);
      assert.equal((await call('/nurse/vitals', patient1)).status, 403);
      assert.equal((await call('/nurse/vitals', cleaner)).status, 403);
      assert.equal((await call('/nurse/vitals', nurse)).status, 200);

      assert.equal((await call('/housekeeping/tasks')).status, 401);
      assert.equal((await call('/housekeeping/tasks', patient1)).status, 403);
      assert.equal((await call('/housekeeping/tasks', nurse)).status, 403);
      assert.equal((await call('/housekeeping/tasks', cleaner)).status, 200);

      assert.equal((await call('/emergency-sos')).status, 401);
      assert.equal((await call('/emergency-sos', patient1)).status, 403);
      assert.equal((await call('/emergency-sos', null, { emergency_type: 'Test' })).status, 401);
      assert.equal((await call('/emergency-sos', patient1, { emergency_type: 'Chest Pain' })).status, 201);
      assert.equal((await call('/emergency-sos', admin)).status, 200);
    });

    await t.test('beds, lab-reports and billing enforce role and patient ownership', async () => {
      assert.equal((await call('/beds', patient1)).status, 403);
      assert.equal((await call('/beds', cleaner)).status, 403);
      assert.equal((await call('/beds', nurse)).status, 200);

      assert.equal((await call('/lab-reports', cleaner)).status, 403);
      assert.equal((await call('/lab-reports', patient1)).status, 200);

      assert.equal((await call('/billing', cleaner)).status, 403);
      assert.equal((await call(`/billing/${invRes.lastID}`, patient2)).status, 403);
      assert.equal((await call(`/billing/${invRes.lastID}/pay`, patient2, { payment_method: 'upi' }, 'PATCH')).status, 403);
      assert.equal((await call(`/billing/${invRes.lastID}/pay`, patient1, { payment_method: 'upi' }, 'PATCH')).status, 200);
      assert.ok(patRec2Res.lastID > 0);
    });

    await t.test('batch hall-display endpoint serves all approved doctors safely in one request', async () => {
      const issued = await call('/opd/display-token', admin, { period: 'evening' });
      assert.equal(issued.status, 200);

      const hallRes = await fetch(`${base}/opd/hall-display?period=morning`, {
        headers: { Authorization: `Bearer ${issued.body.token}` }
      });
      const hallBody = await hallRes.json();
      assert.equal(hallRes.status, 200);
      assert.equal(hallBody.period, 'evening');
      assert.ok(Array.isArray(hallBody.doctors) && hallBody.doctors.length > 0);
      for (const docItem of hallBody.doctors) {
        assert.ok(!docItem.queue_list.some(row => row.patient_name || row.reason_for_visit));
        assert.equal(docItem.session.pause_reason, undefined);
      }

      const pubRes = await fetch(`${base}/opd/public-display?period=morning`);
      const pubBody = await pubRes.json();
      assert.equal(pubRes.status, 200);
      assert.equal(pubBody.period, 'morning');
      assert.ok(Array.isArray(pubBody.doctors) && pubBody.doctors.length > 0);
      for (const docItem of pubBody.doctors) {
        assert.ok(!docItem.queue_list.some(row => row.patient_name || row.reason_for_visit));
        assert.equal(docItem.session.pause_reason, undefined);
      }
    });
  } finally {
    await new Promise(resolve => server.close(resolve));
    await new Promise(resolve => db.close(resolve));
  }
});

