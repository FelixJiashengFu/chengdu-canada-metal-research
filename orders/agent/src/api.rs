//! Talks to the business system with an assistant key. The key is kept by the operating system
//! (macOS Keychain or Windows Credential Manager) and is only ever sent to the host it was saved for.

use std::time::Duration;

use anyhow::{Context, Result, bail};
use reqwest::{Client, Url, redirect};
use serde_json::Value;

const HOST: &str = "https://lisheng-rfq.molastria.workers.dev";
const SERVICE: &str = "lisheng-business-system";

/// What went wrong, in words for a person, plus the code the server gave.
#[derive(Debug)]
pub struct Refusal {
    pub code: String,
    pub text: String,
}

impl std::fmt::Display for Refusal {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}（{}）", self.text, self.code)
    }
}
impl std::error::Error for Refusal {}

impl Refusal {
    fn new(code: &str) -> Self {
        Self { code: code.to_owned(), text: explain(code).to_owned() }
    }
    fn from_answer(data: &Value) -> Self {
        let mut refusal = Self::new(data["error"].as_str().unwrap_or("unexpected_answer"));
        // A known contact names the customer, and a converted enquiry names its job.
        for (field, label) in [("id", "客户编号"), ("name", "客户"), ("number", "业务单")] {
            if let Some(value) = data.get(field).filter(|v| !v.is_null()) {
                refusal.text.push_str(&format!("　{label} {}", value.as_str().map_or_else(|| value.to_string(), str::to_owned)));
            }
        }
        refusal
    }
}

fn local(url: &Url) -> bool {
    matches!(url.host_str(), Some("localhost" | "127.0.0.1"))
}
pub fn site() -> Result<Url> {
    let url = Url::parse(&std::env::var("LISHENG_URL").unwrap_or_else(|_| HOST.to_owned())).context("LISHENG_URL 不是有效网址")?;
    if url.scheme() != "https" && !local(&url) {
        bail!("只能连接 https 网址");
    }
    Ok(url)
}

pub mod key {
    use super::{Result, SERVICE, bail, site};

    pub fn well_formed(key: &str) -> bool {
        key.strip_prefix("lsa_").is_some_and(|rest| rest.len() == 64 && rest.bytes().all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase()))
    }

    #[cfg(any(target_os = "macos", target_os = "windows"))]
    fn entry() -> Result<keyring::Entry> {
        Ok(keyring::Entry::new(SERVICE, site()?.host_str().unwrap_or_default())?)
    }

    #[cfg(any(target_os = "macos", target_os = "windows"))]
    pub fn save(key: &str) -> Result<()> {
        Ok(entry()?.set_password(key)?)
    }

    #[cfg(any(target_os = "macos", target_os = "windows"))]
    pub fn forget() -> Result<()> {
        match entry()?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(error) => Err(error.into()),
        }
    }

    #[cfg(any(target_os = "macos", target_os = "windows"))]
    fn stored() -> Result<Option<String>> {
        match entry()?.get_password() {
            Ok(key) => Ok(Some(key)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(error) => Err(error.into()),
        }
    }

    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    pub fn save(_key: &str) -> Result<()> {
        bail!("这个系统没有可用的密钥库，请改用环境变量 LISHENG_KEY（{SERVICE}）")
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    pub fn forget() -> Result<()> {
        Ok(())
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    fn stored() -> Result<Option<String>> {
        Ok(None)
    }

    /// The environment variable is for servers and tests. On a personal computer use `lisheng login`.
    pub fn load() -> Result<String> {
        let key = match std::env::var("LISHENG_KEY") {
            Ok(key) => Some(key),
            Err(_) => stored()?,
        };
        match key {
            Some(key) if well_formed(key.trim()) => Ok(key.trim().to_owned()),
            Some(_) => bail!("保存的密钥格式不对，请重新运行 lisheng login"),
            None => bail!("还没有登录。请先运行 lisheng login，粘贴后台生成的 AI 助手密钥"),
        }
    }
}

#[derive(Clone)]
pub struct Api {
    http: Client,
    site: Url,
    key: String,
}

impl Api {
    pub fn new(key: String) -> Result<Self> {
        let site = site()?;
        // Three attempts stay under the minute after which most assistants give up.
        let mut http = Client::builder().redirect(redirect::Policy::none()).connect_timeout(Duration::from_secs(5)).timeout(Duration::from_secs(15)).user_agent(concat!("lisheng/", env!("CARGO_PKG_VERSION")));
        if local(&site) {
            http = http.no_proxy();
        }
        Ok(Self { http: http.build()?, site, key })
    }

    /// Every request carries a key or a version, asks for something that is already on the list, or changes nothing,
    /// so a lost answer can be asked for again. `writes` decides what is said when no answer came at all.
    pub async fn call(&self, action: &str, body: &Value, writes: bool) -> Result<Value> {
        let url = self.site.join(&format!("/api/agent/{action}"))?;
        let mut reached = false;
        let mut said = None;
        for attempt in 1..=3 {
            if attempt > 1 {
                tokio::time::sleep(Duration::from_millis(400 * (attempt - 1))).await;
            }
            match self.http.post(url.clone()).bearer_auth(&self.key).json(body).send().await {
                Ok(response) => {
                    reached = true;
                    let status = response.status();
                    match response.json::<Value>().await {
                        Ok(data) if status.is_success() => return Ok(data),
                        Ok(data) if !status.is_server_error() => return Err(Refusal::from_answer(&data).into()),
                        // An answer that cannot be read, or a page from the network in between, says nothing about what was stored.
                        Ok(data) => said = Some(Refusal::from_answer(&data)),
                        Err(_) if status.is_client_error() => return Err(Refusal::new("unexpected_answer").into()),
                        Err(_) => {}
                    }
                }
                Err(error) => reached |= !error.is_connect(),
            }
        }
        Err(match said {
            _ if reached && writes => Refusal::new("no_answer"),
            Some(refusal) => refusal,
            None => Refusal::new("no_connection"),
        }
        .into())
    }
}

fn explain(code: &str) -> &'static str {
    match code {
        "agent_key" => "密钥无效、已过期或已停用，请负责人在后台重新生成",
        "read_only" => "这个密钥只能查看，不能修改",
        "too_many" => "请求太频繁。请等一分钟再试；同一张业务单一天最多修改 20 次",
        "missing" => "没有找到，可能已删除或超过保留期",
        "consent_needed" => "客户提交时的说明只写了保存 90 天，需要由人在后台确认客户同意后再转",
        "already_converted" => "这条询价已经转成业务单",
        "customer_exists" => "这个联系方式已有客户档案。确认是同一家后，用 customer 参数指定客户编号；确实是另一位客户时用 separate",
        "hidden_text" => "内容里有被隐藏的联系方式（•），不能写回。请只改需要改的字段",
        "not_your_draft" => "只能修改自己起草的报价。需要改别人的，请新起草一份",
        "stale" => "内容刚被改动过，或状态已经不适用。请重新读取后再试",
        "quote_fixed" => "这份报价已经发出，不能再改。请起草新的一版",
        "quote_expired" => "报价已过有效期",
        "deal_closed" => "业务单已结束，不能再报价",
        "already_erased" => "客户资料已按要求删除，不能再写入",
        "one_contact" => "给老客户建业务单时，只能带一位联系人的姓名和一个联系方式。公司、地址和其他联系方式请写进业务单备注",
        "agreed_job" => "客户已经确认过报价，业务单的内容要由人在后台修改",
        "needs_agreed_quote" => "这张业务单还没有客户确认的报价，先提请把报价标记为已确认，等人同意后再提请这一步",
        "has_agreed_quote" => "客户已经确认过报价，不能改成这个进度",
        "refund_too_large" => "退款超过已收到的金额",
        "overpaid" => "收款会超过客户确认的报价总额。金额用元，不是分。确实多付时用 more_than_agreed",
        "too_many_proposals" => "等待确认的请求太多，请先让人处理",
        "nothing_to_save" => "没有填写任何内容",
        "amount" => "金额不对。单价最多 4 位小数，其他金额最多 2 位",
        "quantity" => "数量要大于 0，最多 6 位小数",
        "items" => "产品明细不对，每行都要有名称或产品编号，单位要用规定的代码",
        "date" => "日期不对，格式是 2026-12-31",
        "contact" => "联系方式格式不对",
        "reference" => "单号格式不对",
        "member" => "负责人不存在或已停用，请先用 people 查编号",
        "invalid_status" => "状态不对",
        "invalid_fields" => "有内容缺失、过长或格式不对",
        "no_connection" => "连不上业务系统，请检查网络或代理",
        "no_answer" => "没有收到确认，可能已经保存。请先读取核对，再决定是否重试",
        "unavailable" => "业务系统暂时不可用，请稍后再试",
        _ => "业务系统没有接受这个请求",
    }
}
