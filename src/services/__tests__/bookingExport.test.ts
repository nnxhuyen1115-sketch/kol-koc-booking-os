import assert from 'node:assert/strict';
import test from 'node:test';
import type { BookingRecord } from '../../types';
import { bookingExportFileName, bookingExportRows } from '../../utils/bookingExport';

test('booking export has one row per booking with Vietnamese headers', () => {
  const rows = bookingExportRows([
    { bookingRecordId: 'BK-1', creatorId: '@a', trackingCode: '123', bookingStatus: 'Posted', ordersAfter15Days: null } as unknown as BookingRecord
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]['Mã booking'], 'BK-1');
  assert.equal(rows[0]['ID nhà sáng tạo'], '@a');
  assert.equal(rows[0]['Mã vận đơn'], '123');
  assert.equal(rows[0]['Số đơn sau 15 ngày'], '');
  assert.equal(rows[0]['Tên creator'], '');
});

test('export file name is ascii and dated', () => {
  assert.equal(bookingExportFileName('Công ty TNHH Đông Á', new Date(2026, 11, 8)), 'booking-Cong-ty-TNHH-Dong-A-20261208.xlsx');
});
