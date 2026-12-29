# lisheng：给 AI 助手用的业务系统工具

一个 Rust 程序，两种用法：在终端里直接敲命令，或作为 MCP 服务让 Claude 等 AI 使用。它只通过业务系统的专用接口工作，权限由后台控制，说明见[业务系统文档](../README.md#ai-助手)。

## 安装

需要 [Rust](https://rustup.rs) 1.89 或更新版本，macOS 和 Windows 都可以。

```sh
cargo install --path orders/agent --locked
```

1. 负责人在后台「设置 → AI 助手」里生成密钥。
2. 在这台电脑运行 `lisheng login`，粘贴密钥。密钥保存在 macOS 钥匙串或 Windows 凭据管理器里。
3. 运行 `lisheng status` 确认能连上。

macOS 可能会问是否允许 `lisheng` 使用钥匙串，选「始终允许」。重新编译后会再问一次。

## 接入 AI

运行 `lisheng setup`，它会显示这台电脑上要用的命令和配置。用 Claude Code 就复制其中的 `claude mcp add …` 执行一次。其他支持 MCP 的程序，把显示的配置贴进去。配置里不含密钥。

接好后可以这样说：「今天有哪些新询价？」「给陈女士的楼梯扶手起草报价，单价 520，18 米」「把刚才那份报价提请标记为已发出」。

## 命令

| 命令 | 作用 |
|---|---|
| `lisheng status` | 连接、权限和今日概况 |
| `lisheng inbox [new]` | 官网询价 |
| `lisheng enquiry LS-…` | 一条询价 |
| `lisheng jobs [关键词]` | 业务单，或按客户、项目、单号、电话后四位查找 |
| `lisheng job YW…` | 一张业务单 |
| `lisheng follow YW… "内容" --due 2026-12-31` | 记一条跟进 |
| `lisheng proposals` | 提请过的事项和结果 |
| `lisheng tools` | 全部 21 项操作 |
| `lisheng call 操作名 '{…}'` | 执行任意一项，参数是 JSON，写 `-` 从标准输入读取 |

加 `--json` 输出原始数据。金额的 `total`、`amount` 以分为单位，单价不是。

## 开发

```sh
cd orders/agent && cargo test && cargo clippy --all-targets && cargo build
cd .. && npm ci && npx cf build && node tests/agent-cli.mjs agent/target/debug/lisheng
```

第二行用本机模拟的业务系统，不连正式数据。环境变量 `LISHENG_URL` 和 `LISHENG_KEY` 供测试和服务器使用。

程序会使用系统设置的代理，也认 `HTTPS_PROXY`。自动代理脚本（PAC）不支持。

[`src/tools.rs`](src/tools.rs) 的一张表同时定义命令行和 MCP 的操作。真正的权限检查在 [`../src/agents.mjs`](../src/agents.mjs)，加操作时两处都要改。
