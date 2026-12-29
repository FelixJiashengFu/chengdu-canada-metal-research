//! 立圣业务系统的命令行工具，同时是给 AI 助手用的 MCP 服务。

mod api;
mod mcp;
mod show;
mod tools;

use std::io::Read;

use anyhow::{Context, Result, anyhow, bail};
use clap::{Parser, Subcommand};
use serde_json::{Value, json};

use api::{Api, key};
use tools::{Kind, TOOLS, find};

#[derive(Parser)]
#[command(name = "lisheng", version, about = "立圣业务系统：命令行工具，也是给 AI 助手用的 MCP 服务", arg_required_else_help = true)]
struct Cli {
    /// 输出原始 JSON
    #[arg(long, global = true)]
    json: bool,
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// 保存后台生成的 AI 助手密钥
    Login,
    /// 从这台电脑删除密钥
    Logout,
    /// 查看连接、权限和今日概况
    Status,
    /// 列出官网询价
    Inbox {
        /// new、following、quoted 或 closed
        state: Option<String>,
    },
    /// 查看一条询价
    Enquiry { reference: String },
    /// 列出业务单，或按客户、项目、单号、电话后四位查找
    Jobs {
        /// open、due、following、quoted、working、owing、done、lost 或 all
        #[arg(short, long)]
        view: Option<String>,
        search: Vec<String>,
    },
    /// 查看一张业务单
    Job { number: String },
    /// 给业务单记一条跟进
    Follow {
        number: String,
        note: String,
        /// 下次跟进日期，例如 2026-12-31
        #[arg(long)]
        due: Option<String>,
    },
    /// 查看等待人确认的事项
    Proposals,
    /// 列出全部操作
    Tools,
    /// 执行任意一项操作，参数是 JSON，写 - 则从标准输入读取
    Call { tool: String, args: Option<String> },
    /// 作为 MCP 服务运行，由 AI 程序启动
    Mcp,
    /// 显示接入 Claude 等 AI 程序的方法
    Setup,
}

#[tokio::main]
async fn main() {
    if let Err(error) = run(Cli::parse()).await {
        eprintln!("{error:#}");
        std::process::exit(1);
    }
}

async fn run(cli: Cli) -> Result<()> {
    let json = cli.json;
    match cli.command {
        Command::Login => login().await,
        Command::Logout => {
            key::forget()?;
            println!("已从这台电脑删除密钥。要让密钥彻底失效，请在后台「设置 → AI 助手」里停用。");
            Ok(())
        }
        Command::Tools => {
            for tool in TOOLS {
                let mark = match tool.kind {
                    Kind::Read => "查看",
                    Kind::Write => "记录",
                    Kind::Ask => "提请",
                };
                println!("{mark}  {:<26}{}", tool.name, tool.title);
            }
            Ok(())
        }
        Command::Setup => setup(),
        Command::Mcp => mcp::serve(connect()?).await,
        Command::Status => {
            let api = connect()?;
            let me = api.call("whoami", &json!({}), false).await?;
            let now = tool(&api, "overview", json!({})).await?;
            if json { print_json(&json!({"me": me, "overview": now})) } else { show::status(&me, &now); Ok(()) }
        }
        Command::Inbox { state } => out(json, tool(&connect()?, "list_enquiries", optional("state", state)).await?, show::inbox),
        Command::Enquiry { reference } => out(json, tool(&connect()?, "get_enquiry", json!({"reference": reference})).await?, show::enquiry),
        Command::Jobs { view, search } => {
            let mut args = optional("view", view);
            if !search.is_empty() {
                args["q"] = json!(search.join(" "));
            }
            out(json, tool(&connect()?, "list_jobs", args).await?, show::jobs)
        }
        Command::Job { number } => out(json, tool(&connect()?, "get_job", json!({"number": number})).await?, show::job),
        Command::Follow { number, note, due } => {
            let mut args = optional("due", due);
            args["number"] = json!(number);
            args["note"] = json!(note);
            out(json, tool(&connect()?, "add_follow_up", args).await?, |_| println!("跟进已保存。"))
        }
        Command::Proposals => out(json, tool(&connect()?, "list_proposals", json!({})).await?, show::proposals),
        Command::Call { tool: name, args } => {
            let text = match args.as_deref() {
                Some("-") => {
                    let mut text = String::new();
                    std::io::stdin().take(1_000_000).read_to_string(&mut text)?;
                    text
                }
                Some(text) => text.to_owned(),
                None => "{}".to_owned(),
            };
            let args = serde_json::from_str(&text).context("参数不是有效的 JSON")?;
            print_json(&tool(&connect()?, &name, args).await?)
        }
    }
}

fn connect() -> Result<Api> {
    Api::new(key::load()?)
}
async fn tool(api: &Api, name: &str, args: Value) -> Result<Value> {
    find(name).ok_or_else(|| anyhow!("没有这项操作：{name}。运行 lisheng tools 查看全部"))?.run(api, args).await
}
fn optional(name: &str, value: Option<String>) -> Value {
    value.map_or_else(|| json!({}), |value| json!({ name: value }))
}
fn print_json(value: &Value) -> Result<()> {
    println!("{}", serde_json::to_string_pretty(value)?);
    Ok(())
}
fn out(json: bool, value: Value, human: impl Fn(&Value)) -> Result<()> {
    if json {
        return print_json(&value);
    }
    human(&value);
    Ok(())
}

async fn login() -> Result<()> {
    println!("请先在业务系统「设置 → AI 助手」里生成密钥。");
    let key = rpassword::prompt_password("粘贴密钥（不会显示）：")?.trim().to_owned();
    if !key::well_formed(&key) {
        bail!("密钥格式不对，应以 lsa_ 开头，共 68 个字符");
    }
    let me = Api::new(key.clone())?.call("whoami", &json!({}), false).await?;
    key::save(&key)?;
    println!("已登录为「{}」，密钥保存在系统的密钥库里。运行 lisheng setup 查看怎样接入 AI 程序。", me["name"].as_str().unwrap_or_default());
    Ok(())
}

fn setup() -> Result<()> {
    let program = std::env::current_exe()?;
    let path = program.display().to_string();
    let config = json!({"mcpServers": {"lisheng": {"command": path, "args": ["mcp"]}}});
    println!("Claude Code，在终端运行：\n\n  claude mcp add --scope user lisheng -- \"{path}\" mcp\n");
    println!("Claude 桌面版和其他支持 MCP 的程序，在它的 MCP 配置里加入：\n\n{}\n", serde_json::to_string_pretty(&config)?);
    println!("配置里不含密钥。密钥由 lisheng login 保存在系统的密钥库里，AI 程序看不到。");
    Ok(())
}
