export const NOTIFY = {
  timezone: "Asia/Bangkok",
  resetWarning: true, // เตือนก่อนรีเซ็ตถ้ายังมี daily/weekly ค้าง
  dailyLeadMin: 90, // เตือนก่อนรีเซ็ตรายวันกี่นาที
  weeklyLeadHours: 6, // เตือนก่อนรีเซ็ตรายสัปดาห์กี่ชั่วโมง
  digest: true, // สรุปเช้า
  digestHour: 9, // ส่งสรุปตั้งแต่กี่โมง (เวลาไทย) ภายใน 3 ชม.
  taskReminder: true, // เตือนก่อนเวลาเริ่มของ task ที่ตั้งเวลา
  taskLeadMin: 15,
  eventEndingSoon: true, // เตือนวันสุดท้ายของอีเวนต์ที่ยังมี task ค้าง
};