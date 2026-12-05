// 08同窓会 GAの数字を毎朝このスプレッドシートに書き出す
// ダッシュボードの毎朝の更新（Claude）が、このシートをGoogleドライブ経由で読みます。

const PROPERTY_ID = '560984590';   // GA4 プロパティ（案内ページ）
const START = '2026-10-01';        // 集計の開始日
const EVENTS = ['page_view', 'first_visit', 'scroll', 'click_form', 'click_form_top',
                'click_line', 'click_calendar', 'click_map', 'click_mail', 'click_tel'];

function exportGa() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const filter = { filter: { fieldName: 'eventName', inListFilter: { values: EVENTS } } };
  const range = [{ startDate: START, endDate: 'today' }];

  // 1) イベント別（期間全体）: event, count, users
  const total = AnalyticsData.Properties.runReport({
    dimensions: [{ name: 'eventName' }],
    metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
    dateRanges: range,
    dimensionFilter: filter,
  }, 'properties/' + PROPERTY_ID);
  const evRows = (total.rows || []).map((r) => [
    r.dimensionValues[0].value,
    Number(r.metricValues[0].value),
    Number(r.metricValues[1].value),
  ]);
  write_(ss, 'ga', ['event', 'count', 'users'], evRows);

  // 2) 日別: date, users, new_users, views, form_bottom, form_top
  const daily = AnalyticsData.Properties.runReport({
    dimensions: [{ name: 'date' }, { name: 'eventName' }],
    metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
    dateRanges: range,
    dimensionFilter: filter,
    limit: 10000,
  }, 'properties/' + PROPERTY_ID);
  const byDate = {};
  (daily.rows || []).forEach((r) => {
    const d = r.dimensionValues[0].value; // YYYYMMDD
    const date = d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8);
    const ev = r.dimensionValues[1].value;
    const count = Number(r.metricValues[0].value);
    const users = Number(r.metricValues[1].value);
    const o = byDate[date] || (byDate[date] = { users: 0, new_users: 0, views: 0, form_bottom: 0, form_top: 0 });
    if (ev === 'page_view') { o.users = users; o.views = count; }
    if (ev === 'first_visit') o.new_users = users;
    if (ev === 'click_form') o.form_bottom = users;
    if (ev === 'click_form_top') o.form_top = users;
  });
  const dayRows = Object.keys(byDate).sort().map((date) => {
    const o = byDate[date];
    return [date, o.users, o.new_users, o.views, o.form_bottom, o.form_top];
  });
  write_(ss, 'ga_daily', ['date', 'users', 'new_users', 'views', 'form_bottom', 'form_top'], dayRows);

  // 3) 更新日時
  const info = ss.getSheetByName('info') || ss.insertSheet('info');
  info.clear();
  info.getRange(1, 1, 3, 2).setNumberFormat('@').setValues([
    ['updated', Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm')],
    ['start', START],
    ['end', Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd')],
  ]);
}

function write_(ss, name, header, rows) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clear();
  const all = [header].concat(rows);
  sh.getRange(1, 1, all.length, 1).setNumberFormat('@'); // 日付を文字のまま保つ
  sh.getRange(1, 1, all.length, header.length).setValues(all);
}
