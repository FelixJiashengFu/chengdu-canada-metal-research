//! Short text for people. Assistants and scripts use --json or the MCP server.

use serde_json::Value;

fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value[key].as_str().unwrap_or_default()
}
/// Whole cents as money, for example ¥45,135.59.
pub fn money(cents: &Value, currency: &Value) -> String {
    let Some(cents) = cents.as_i64() else { return String::new() };
    let sign = match currency.as_str() {
        Some("CAD") => "CA$",
        Some("USD") => "US$",
        _ => "¥",
    };
    let whole = (cents.unsigned_abs() / 100).to_string();
    let mut grouped = String::new();
    for (i, digit) in whole.chars().enumerate() {
        if i > 0 && (whole.len() - i).is_multiple_of(3) {
            grouped.push(',');
        }
        grouped.push(digit);
    }
    format!("{}{sign}{grouped}.{:02}", if cents < 0 { "-" } else { "" }, cents.unsigned_abs() % 100)
}
/// A Unix time as a minute in Chengdu.
pub fn stamp(value: &Value) -> String {
    let Some(seconds) = value.as_i64() else { return String::new() };
    let local = seconds + 28_800;
    let (days, rest) = (local.div_euclid(86_400), local.rem_euclid(86_400));
    // Civil date from days since 1970, valid for every date in use here.
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let (day, month) = (doy - (153 * mp + 2) / 5 + 1, if mp < 10 { mp + 3 } else { mp - 9 });
    let year = yoe + era * 400 + i64::from(month <= 2);
    format!("{year}-{month:02}-{day:02} {:02}:{:02}", rest / 3600, rest % 3600 / 60)
}
fn stage(value: &Value) -> &'static str {
    match value.as_str().unwrap_or_default() {
        "following" => "跟进中",
        "quoted" => "已报价",
        "preparing" => "备料",
        "making" => "加工",
        "shipping" => "发货",
        "installing" => "安装",
        "done" => "已完成",
        "lost" => "未成交",
        _ => "",
    }
}
fn state(value: &Value) -> &'static str {
    match value.as_str().unwrap_or_default() {
        "new" => "待跟进",
        "following" => "跟进中",
        "quoted" => "已报价",
        "closed" => "已结束",
        "draft" => "草稿",
        "sent" => "已发出",
        "accepted" => "客户已确认",
        "declined" => "未接受或已拒绝",
        "void" => "已作废",
        "open" => "等待确认",
        "done" => "已执行",
        _ => "",
    }
}
fn list(value: &Value) -> &[Value] {
    value.as_array().map_or(&[], Vec::as_slice)
}
fn line(label: &str, value: &str) {
    if !value.is_empty() {
        println!("{label}　{}", value.replace('\n', "\n　　　"));
    }
}

pub fn status(me: &Value, now: &Value) {
    let level = if text(me, "level") == "work" { "可以记录和起草" } else { "只能查看" };
    let contacts = if me["contacts"] == true { "能看姓名和联系方式" } else { "姓名和联系方式已隐藏" };
    println!("{}　{level}，{contacts}，有效期至 {}", text(me, "name"), stamp(&me["expires"]).chars().take(10).collect::<String>());
    println!("新询价 {}　今天要跟进 {}", now["fresh"], now["due"]["n"]);
    for owing in list(&now["owing"]) {
        println!("待收款 {}（{} 个业务单）", money(&owing["amount"], &owing["currency"]), owing["n"]);
    }
}
pub fn inbox(data: &Value) {
    for order in list(&data["orders"]) {
        let size = if order["quick"] == 1 { "留言".to_owned() } else { format!("{} 项", order["items"]) };
        println!("{}  {}  {size}  {}", text(order, "reference"), stamp(&order["received"]), state(&order["state"]));
    }
    if list(&data["orders"]).is_empty() {
        println!("没有询价。");
    }
}
pub fn enquiry(data: &Value) {
    let (order, d) = (&data["order"], &data["order"]["details"]);
    println!("{}　{}　{}", text(order, "reference"), stamp(&order["received"]), state(&order["state"]));
    for (label, key) in [("联系人", "name"), ("联系方式", "contact"), ("电话", "phone"), ("项目", "project"), ("地点", "location"), ("交期", "delivery"), ("内容", "notes")] {
        line(label, text(d, key));
    }
    items(&d["rows"]);
    if d["attachment"].is_object() || order["attachment"].is_object() {
        println!("附件　有，请在后台下载");
    }
    line("业务单", text(order, "job"));
}
fn items(rows: &Value) {
    for (i, row) in list(rows).iter().enumerate() {
        println!("  {}. {} {}　{}　{} {}", i + 1, text(row, "id"), if text(row, "name").is_empty() { text(row, "product").split(" / ").next().unwrap_or_default() } else { text(row, "name") }, text(row, "spec"), text(row, "quantity"), text(row, "unit"));
    }
}
pub fn jobs(data: &Value) {
    for job in list(&data["deals"]) {
        let sum = if job["total"].is_null() { money(&job["offered"], &job["offer_currency"]) } else { money(&job["total"], &job["currency"]) };
        println!("{}  {}  {}  {}  {sum}  {}", text(job, "number"), stage(&job["stage"]), text(job, "title"), text(job, "name"), text(job, "due"));
    }
    if list(&data["deals"]).is_empty() {
        println!("没有符合条件的业务单。");
    }
    if !data["next"].is_null() {
        println!("还有更多，请缩小范围或用 --json 翻页。");
    }
}
pub fn job(data: &Value) {
    let (deal, customer) = (&data["deal"], &data["customer"]["details"]);
    println!("{}　{}　{}", text(deal, "number"), stage(&deal["stage"]), text(&deal["details"], "title"));
    line("客户", &[text(customer, "company"), text(customer, "name")].iter().filter(|s| !s.is_empty()).copied().collect::<Vec<_>>().join("　"));
    line("联系方式", &list(&customer["contacts"]).iter().map(|c| text(c, "value")).collect::<Vec<_>>().join("　"));
    line("下次跟进", text(deal, "due"));
    line("要求", text(&deal["details"], "notes"));
    items(&deal["details"]["rows"]);
    for quote in list(&data["quotes"]) {
        println!("报价 {}　{}　{}　编号 {}", text(quote, "number"), money(&quote["total"], &quote["currency"]), state(&quote["state"]), quote["id"]);
    }
    for pay in list(&data["payments"]) {
        let kind = if text(pay, "kind") == "refund" { "退款" } else { "收款" };
        println!("{kind} {}　{}{}", money(&pay["amount"], &pay["currency"]), text(pay, "paid_on"), if pay["voided"].is_null() { "" } else { "　已冲销" });
    }
    for event in list(&data["events"]).iter().filter(|e| text(e, "kind") == "note").take(10) {
        println!("{}　{}　{}", stamp(&event["at"]), text(event, "by"), text(&event["body"], "note"));
    }
}
pub fn proposals(data: &Value) {
    for item in list(&data["proposals"]) {
        let what = match text(item, "action") {
            "quote-move" => "更改报价状态",
            "deal-move" => "更改进度",
            _ => "登记收款或退款",
        };
        println!("{}  {}  {what}  {}  {}", stamp(&item["created"]), text(item, "job"), state(&item["state"]), text(item, "why"));
    }
    if list(&data["proposals"]).is_empty() {
        println!("没有提请过事项。");
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn money_is_grouped_and_exact() {
        assert_eq!(money(&json!(4_513_559), &json!("CNY")), "¥45,135.59");
        assert_eq!(money(&json!(100_000_005), &json!("CAD")), "CA$1,000,000.05");
        assert_eq!(money(&json!(-50), &json!("USD")), "-US$0.50");
        assert_eq!(money(&Value::Null, &Value::Null), "");
    }

    #[test]
    fn times_are_shown_as_in_chengdu() {
        assert_eq!(stamp(&json!(0)), "1970-01-01 08:00");
        assert_eq!(stamp(&json!(1_798_526_630)), "2026-12-29 14:43");
        assert_eq!(stamp(&json!(1_709_164_800)), "2024-02-29 08:00");
        assert_eq!(stamp(&json!(1_767_196_800)), "2026-01-01 00:00");
    }
}
