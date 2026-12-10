# Sourcing AI

面向采购团队的品类管理、供应商发现、Benchmark、RFx 与风险监控工作台。

- 在线系统：<https://devinlin2022.github.io/sourcing-ai-web-app/>
- 技术栈：Vite + React + TypeScript + Tailwind CSS + TanStack Query + Supabase + OpenAI-compatible AI（默认 SiliconFlow，可在 Settings 更换）
- 数据原则：Demo 明确使用模拟数据；正式环境只展示数据库记录和 AI 研究结果，不伪造正式报价、DUNS、营收、员工数或风险评分。

---

## 1. 采购人员可以怎样使用这套系统

你可以把它理解为一条连续的采购工作链，而不是几个孤立的仪表盘：

```mermaid
flowchart LR
    A["登录系统<br/>或进入 Demo"] --> B["Global Hub<br/>搜索品类、供应商、报告"]
    B --> C["Category Watch<br/>建立和管理采购品类"]
    B --> S["右上角 Spend Data<br/>下载主题模板并上传 CSV"]
    S --> P["Division Comparison<br/>比较工厂、供应商、价格、MOQ 和交期"]
    P --> F
    P --> H
    C --> D["Benchmark<br/>回答采购现状问题"]
    D --> E["识别成本、库存、MOQ<br/>规格和账期改善机会"]
    E --> F["Supplier Discovery<br/>寻找新供应商或替代供应商"]
    F --> G["人工核验 AI 候选<br/>加入 Shortlist"]
    G --> H["RFx Questionnaire<br/>收集供应商答复并评分"]
    H --> I["供应商风险监控<br/>跟踪现有供应基础"]
    C --> J["Abi Copilot<br/>查询工作区事实、辅助起草"]
    C --> K["Thought Leadership<br/>阅读行业内容"]
```

### 场景一：为 CAPB 寻找替代供应商

假设你负责个人护理原料，年采购额为 250 万美元，希望为 Cocamidopropyl Betaine（CAPB）建立新的供应来源。

1. **建立自己的品类**
   - 打开 `Products → Category Watch`。
   - 点击 `Add Category`。
   - 输入商品/材料名称、Annual Spend 和 Industry。
   - 新行立即出现，但系统不会擅自替你创建 Benchmark。

2. **把采购现状变成可比较的数据**
   - 点击该行的 `Start benchmark`。
   - 依次回答价格、库存、MOQ、规格精简和付款条件问题。
   - 系统保存每道题的答案和因子得分，而不是只展示一个无法解释的总分。

3. **寻找新供应商**
   - 打开 `Products → Supplier Watch → Supplier Discovery`。
   - Product Type 输入 `Cocamidopropyl Betaine`。
   - Company Type 选择 `Manufacturer`。
   - Country 选择目标供应市场，例如 `United States`。
   - 选择或补充关键词，例如 `amphoteric surfactant`、`personal care`。

4. **理解结果边界**
   - 系统通过 Supabase Edge Function 调用当前用户在 `Settings → AI provider` 配置的 OpenAI-compatible 服务；未配置个人 key 时可使用管理员的服务端默认值。
   - 返回的是相关候选公司及公开研究线索，并统一标记为 `AI · Unverified`。
   - 你需要进一步核验公司身份、产品能力、质量、合规和实际供应区域。
   - 确认研究价值后，点击 `Add to shortlist`，在 Shortlist 中持续跟踪。

5. **进入供应商评估**
   - 回到对应 Category 的 `Tools → RFx Questionnaire`。
   - 为供应商创建问卷、记录答复、推进 `Draft → Sent → Received → Scored` 状态。
   - 使用五项采购标准形成可解释的供应商评分。

### 场景二：用 Corn Demo 体验完整成本优化流程

如果只想先了解系统，不想操作正式数据：

1. 在登录页点击 `No account? Explore the demo`。
2. 打开 `Category Watch → Corn → Benchmark → Cost Optimization`。
3. 完成 Inventory Control、MOQ 等引导式问题并查看得分。
4. 查看 Cargill、ADM、Bunge 的七项成本拆解：
   - Raw material
   - Conversion & processing
   - Energy & utilities
   - Packaging
   - Freight & logistics
   - Duties & tariffs
   - Overhead & supplier margin
5. 在百分比和 `USD / MT` 视图之间切换，理解 headline price 背后的 landed-cost 结构。

**注意：Corn 报价和成本比例仅用于演示工作流，不能用于真实采购决策。**

---

## 2. 功能逐一拆解：你输入什么，系统给你什么

| 模块 | 采购人员的操作 | 系统输出 | 使用价值与边界 |
|---|---|---|---|
| Global Hub | 搜索品类、供应商或报告；使用快捷入口 | 匹配 Category 或跳转到 Supplier Discovery | 作为统一工作入口，减少在多个模块间寻找功能 |
| 登录与身份 | 注册、确认邮箱、登录，或进入 Demo | 显示当前账户身份、套餐和真实到期日 | 邮件发送验证链接而不是密码；登录用户与 Demo 严格分离 |
| AI Settings | 右上角用户菜单 → Settings，填写 Base URL、Model、API Key | 当前用户自己的 AI 配置 | 默认 SiliconFlow，可换其他 OpenAI-compatible 服务；key 只写不读 |
| Category Watch | 查看品类组合、支出、健康度和报告 | 品类列表、行业、年采购额、市场内容 | 公共种子数据与用户自建 Category 按权限组合展示 |
| Add Category | 输入材料名称、Annual Spend、Industry | 新建一条属于当前用户的 Category | 保存后可立即看到；不会自动创建 Benchmark |
| Spend Data | 右上角上传按钮 → 下载 Cost / MOQ / Supplier 三类 CSV 模板 → 上传填写后的文件 | 浏览器内解析、按材料 + 工厂 + 供应商合并的数据集 | 仅保存在当前浏览器 localStorage；不上传 Supabase 或 AI 服务；单文件最大 4 MB |
| Division Comparison | 选择材料，按 Division、最高成本、MOQ、Lead Time 筛选和排序 | 跨工厂供应商、单价、MOQ、交期、年采购额、Leader Plant 与价差 | Leader 默认取上传值；未提供时自动选择最低有效单价工厂，FTG 按价差 × 年用量估算 |
| Category Detail | 查看品类预警、新闻、报告和 Benchmark 入口 | 品类工作区 | 将市场信息和内部分析集中到同一上下文 |
| Cost Optimization | 回答五组采购问题 | 五个因子得分及组平均分 | 用于发现改善机会，不等同于审计结论或节省承诺 |
| Risk Mitigation | 回答财务、制裁、AMES、地缘风险问题 | 风险因子得分 | 受套餐功能权限控制 |
| Category Strategy & Flexibility | 评估合同灵活性和供应商集中度 | 策略灵活性得分 | 帮助识别集中度和合同约束 |
| Cost Breakdown | 比较供应商报价的成本构成 | 百分比或 USD/MT 成本拆解 | Corn Demo 有完整示例；正式环境无核验报价时显示开发中 |
| Supplier Discovery | 输入材料、公司类型、国家和关键词；可结合已上传 Spend Data | 最多 8 个结构化 AI 候选，以及 Sole Source、内部高风险、FTG 优先级和 Incumbent 标识 | 是研究线索，不是已认证供应商；必须人工核验；Spend 匹配仅在浏览器内完成 |
| Shortlist | 将候选供应商加入清单 | 当前用户的供应商 Shortlist | 支持无 Category 关联的候选，不错误绑定到 Corn |
| Supplier Risk Monitoring | 查看风险等级、风险因子和供应商明细 | 风险分布与供应商列表 | 当前种子数据用于产品展示，不代表实时风险 feed |
| Supplier Profile | 查看描述、地点、NAICS、竞品等 | 供应商档案 | AI 候选未提供的字段保持为空，不进行编造 |
| RFx Questionnaire | 创建问卷、填写答复、评分、更新状态；或从 Division Comparison 启动 Spend-data RFx | 用户私有 RFx 会话、五项评分，以及有上传证据支持的目标价、价格区间、MOQ、交期、年用量和交付条款答案 | 预填内容明确标记为内部基准，供应商必须确认；状态流转不代表已接入邮件或供应商门户 |
| Abi Copilot | 询问工作区问题、请求 RFx 起草 | 基于数据库上下文和模型的回答 | 模型不可用时明确回退；密钥不进入浏览器 |
| Thought Leadership | 浏览行业文章和趋势内容 | 内容列表与详情入口 | 当前为数据库内容，不宣称实时新闻服务 |

---

## 3. Category Watch 与 Benchmark 流程

```mermaid
flowchart TD
    A["采购人员点击 Add Category"] --> B["输入材料、年采购额、行业"]
    B --> C{"前端校验<br/>必填且采购额大于 0"}
    C -->|失败| B
    C -->|通过| D["写入 categories<br/>created_by = 当前用户"]
    D --> E["列表立即出现新 Category"]
    E --> F["采购人员主动点击 Start benchmark"]
    F --> G["逐因子、逐题回答"]
    G --> H["保存答案、跳题状态和选项索引"]
    H --> I["计算因子分数与组平均分"]
    I --> J["读取供应商报价"]
    J -->|Corn Demo| K["展示三家供应商<br/>七项示例成本拆解"]
    J -->|正式环境无核验报价| L["Under development · 敬请期待"]
```

### Cost Optimization 的五个因子

| 因子 | 典型问题 | 对采购工作的意义 |
|---|---|---|
| Price per unit competitiveness | 当前单价相对市场指数如何？多少合格供应商参与竞价？指数联动合同覆盖多少支出？ | 判断价格竞争力与市场竞争程度 |
| Inventory control | 库存周数、预测准确率、补货模式是什么？ | 找出库存占用和计划协同问题 |
| Minimum order quantity | MOQ 占月需求多少？能否拆交付？因 MOQ 持有多少库存？ | 识别小批量需求与供应商 MOQ 的冲突 |
| Specification leanness | 采购多少等级？多少规格高于行业标准？多久没有规格精简？ | 发现过度规格和 SKU 复杂化成本 |
| Payment terms | 标准账期、提前付款折扣、供应链金融覆盖如何？ | 评估现金流和营运资金机会 |

每个因子包含滑杆和选择题。系统保存原始答案，因此后续可以解释分数，而不是只保存最终数字。

---

## 4. Supplier Discovery 技术与采购流程

```mermaid
sequenceDiagram
    actor U as 采购用户
    participant UI as React 前端
    participant DB as Supabase Postgres/RLS
    participant FN as discovery Edge Function
    participant AI as OpenAI-compatible Provider

    U->>UI: 输入材料、公司类型、国家、关键词
    UI->>FN: 携带用户 JWT 提交 Discovery
    FN->>DB: 验证用户身份和 supplier_watch 权限
    DB-->>FN: 返回权限结果
    FN->>DB: 用 service role 读取当前用户的 AI 配置
    DB-->>FN: 返回该用户的 key、Base URL 和 Model
    FN->>DB: 创建 running 状态的 Discovery Job
    FN->>AI: 请求结构化 JSON 候选供应商
    AI-->>FN: 返回候选公司研究线索
    FN->>FN: 清洗名称、网站、地点和 NAICS<br/>不生成未知财务或风险字段
    FN->>DB: 以 created_by = 当前用户保存候选<br/>verification_status = unverified
    FN->>DB: 保存 Job 结构化结果和完成状态
    FN-->>UI: 实际 provider 标识 + 候选列表
    UI-->>U: 展示 AI · Unverified 结果
    U->>UI: 点击 Add to shortlist
    UI->>DB: 写入当前用户的 Shortlist
```

如果 AI 调用失败，系统不会把数据库搜索结果冒充成 AI。只有存在数据库匹配时才显示明确标注的 `database-fallback`。

### Spend Data：三个业务模板，而不是一个超宽表

右上角 **Upload spend data** 提供三个独立模板。模板只包含通用字段定义和明确标记的虚构示例，不包含任何客户原始数据文件内容。

| 模板 | 主要字段 | 支撑功能 |
|---|---|---|
| Cost & Pricing Benchmark | 材料、工厂、Division、供应商、单价、订单价、年采购额、年用量、Leader、FTG | 跨工厂价格与节省机会、RFx 价格预填 |
| MOQ & Delivery Terms | 材料、工厂、Division、供应商、MOQ、计划/标准交期、PO 数量、UOM、Incoterms | Division 筛选、RFx MOQ / 交期 / 交付条款预填 |
| Supplier & Risk Profile | 材料、工厂、供应商、原产国、供应商数量、风险等级、采购类型 | Sole Source、风险集中、Incumbent 和 Discovery 优先级 |

三个模板都包含 `material_id + plant + vendor_name` 合并键。可以按任意顺序上传；系统逐列补充同一材料/工厂/供应商记录，不用空列覆盖已上传值。也支持常见 ERP/SAP 字段别名和带引号、转义引号、BOM、混合换行的 CSV。

```mermaid
flowchart LR
    A["下载一个或多个主题模板"] --> B["在本机填写采购数据"]
    B --> C["浏览器解析与字段校验"]
    C --> D["localStorage<br/>仅当前浏览器"]
    D --> E["Division Comparison<br/>Leader / 价差 / MOQ / 交期"]
    D --> F["RFx 自动预填<br/>供应商确认前内部基准"]
    D --> G["Supplier Discovery<br/>Sole Source / 风险 / FTG / Incumbent"]
```

未上传 `leader_plant` 或 `leader_price_usd` 时，系统自动以最低有效 `unit_cost_usd` 所在工厂作为 Leader Plant；缺少 FTG 字段时，按非负的 `(unit_cost_usd - leader_price) × annual_qty` 估算。上传的 FTG 值优先保留。这里的 FTG 是内部机会估算，不是已承诺节省。

**隐私边界：CSV 不上传 Supabase、Edge Functions 或 AI provider；Supplier Discovery 的材料匹配和 Incumbent 名称比较均在浏览器本地完成。清除浏览器数据会删除这份本机数据，请及时保留自己的原始文件。**

---

## 5. RFx Questionnaire 流程

入口：`Category Watch → 某个 Category → Tools → RFx Questionnaire`；已上传 Spend Data 时，也可从 `Division Comparison → Compare → Launch RFx with pre-filled data` 进入。

后一种方式会实际创建 RFx 会话，而不仅是展示预填卡片。系统按模板问题匹配有证据支持的字段，写入目标价、当前价格区间、MOQ、交期、年用量、现有供应商和 Incoterms 等答案；无数据支持的问题保持空白。每段预填答案均注明 `Internal spend benchmark` 并要求供应商确认，创建后仍可在编辑器中修改和保存。

```mermaid
flowchart LR
    A["选择 Category 和模板"] --> B["输入供应商名称"]
    B --> C["创建 Draft 问卷"]
    C --> D["填写或粘贴供应商答复"]
    D --> E["可使用 Abi 辅助起草"]
    C --> F["标记 Sent"]
    F --> G["标记 Received"]
    D --> H["按五项采购标准评分"]
    G --> H
    H --> I["标记 Scored"]
    I --> J["比较供应商得分和分层"]
```

内置 Grains & Cereals 模板包含八个方面：

1. General information: supplier details
2. Client references and market position
3. Cost reduction
4. Innovation
5. Quality assurance
6. Material delivery
7. Assurance and regulatory
8. Crisis-specific questions

五项评分标准为价格竞争力、规格精简、MOQ、付款条件和库存控制。评分分层为 Preferred、Qualified、Conditional、Not qualified。

**当前 RFx 状态由用户在系统内维护；尚未接入真实邮件发送、供应商门户或电子签名。**

---

## 6. Demo 与正式环境：数据可信度边界

| 内容 | Demo | 正式登录环境 |
|---|---|---|
| 身份 | Demo User / Sample Company | Supabase Auth 真实账户 |
| 修改存储 | 浏览器 localStorage | Supabase Postgres，受 RLS 保护 |
| Spend Data 上传 | 浏览器 localStorage，仅当前设备与浏览器 | 同样仅保存在浏览器；不会写入 Supabase Postgres |
| Category | 4 个内置品类（Corn、CAPB、Fatty Acids、Palm Kernel Oil）+ 本机自建记录 | 公共种子数据 + 当前用户记录 |
| Total Spend | 内置合计 `$5.0m`，新建后按可见行动态增加 | 按公共种子数据和当前用户 Category 动态求和 |
| Supplier Discovery | 本地匹配并标记 Demo | 当前用户的 OpenAI-compatible provider；失败时明确标记数据库兜底 |
| AI Settings | 不采集、不保存 key | 当前用户独立配置；浏览器只能读取 `has_api_key` |
| AI 供应商 | 模拟候选 | 当前用户所有、Unverified |
| Corn 成本拆解 | 完整、明确标注 illustrative | 不自动注入模拟报价 |
| 无报价 Category | 提示 Corn 才有完整示例 | `Under development · 敬请期待` |
| 到期提醒 | 不显示伪造提醒 | 仅按真实 `plan_expires_at`，不足 30 天显示 |

---

## 7. 技术栈

| 层级 | 技术 | 用途 |
|---|---|---|
| 前端构建 | Vite 5 | 本地开发、代码打包、子路径资源处理 |
| UI | React 18 + TypeScript 5.6 | 组件化界面和严格类型检查 |
| 样式 | Tailwind CSS 4 + 自定义设计令牌 | 还原参考系统的品牌色、卡片、表格和布局 |
| 路由 | React Router 6 | SPA 路由和 GitHub Pages 仓库子路径 |
| 数据请求 | TanStack Query 5 | 查询缓存、失效、Mutation 状态 |
| 图标 | Lucide React | 统一线性图标 |
| 后端 | Supabase Auth + Postgres | 登录、业务数据、用户隔离 |
| 数据安全 | Postgres RLS + `has_feature()` | 用户所有权和套餐功能权限 |
| AI 服务 | Supabase Edge Functions + OpenAI-compatible API | Abi 和 Supplier Discovery 服务端代理；默认 SiliconFlow，可按用户更换 |
| 部署 | GitHub Pages，`main /(root)` | 静态 SPA 托管，支持深链接 404 fallback |
| 测试 | TypeScript、Vite build、Headless Chrome CDP | 构建检查和真实浏览器回归 |

### 运行架构

```mermaid
flowchart TB
    subgraph Browser["采购用户浏览器"]
        SPA["React SPA<br/>GitHub Pages"]
        LS["Demo + Spend Data localStorage<br/>Spend CSV 不离开浏览器"]
    end
    subgraph Supabase["Supabase"]
        AUTH["Auth"]
        DB["Postgres + RLS"]
        SETTINGS["user_ai_settings<br/>仅服务端可读 key"]
        ABI["swift-responder<br/>Abi Edge Function"]
        DIS["discovery<br/>Discovery Edge Function"]
    end
    AI["OpenAI-compatible API<br/>默认 SiliconFlow"]

    SPA -->|已登录| AUTH
    SPA -->|业务数据| DB
    SPA -->|安全 RPC：保存 key<br/>只返回 has_api_key| SETTINGS
    SPA -->|JWT + 问题| ABI
    SPA -->|JWT + 搜索条件| DIS
    SPA -->|Demo| LS
    SETTINGS -->|仅 service role 读取| ABI
    SETTINGS -->|仅 service role 读取| DIS
    ABI --> AI
    DIS --> AI
    ABI --> DB
    DIS --> DB
```

---

## 8. 环境要求

- Node.js 22 LTS（推荐；测试脚本使用 Node 内置 WebSocket）
- npm 10 或兼容版本
- 一个 Supabase 项目
- 如需 AI：任一 OpenAI-compatible provider 的 API Key（默认 Base URL 为 SiliconFlow）
- 如需部署：GitHub 仓库和 GitHub Pages
- 浏览器回归测试：本机 Chrome，或通过 `CHROME_PATH` 指定 Chrome 路径

不要在仓库中保存 Supabase `service_role` key、任何 AI provider key、账户密码或访问令牌。个人 key 应在应用的 `Settings` 中提交，服务端共享 key 只应放在 Edge Function Secrets。

---

## 9. 本地运行

```bash
npm install
cp .env.example .env.local
```

编辑 `.env.local`：

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-key
BASE_PATH=/
```

启动：

```bash
npm run dev
```

打开终端显示的本地地址。未登录时可选择 Demo；正式账户走 Supabase Auth。

Windows Git Bash 如需显式覆盖子路径：

```bash
MSYS_NO_PATHCONV=1 BASE_PATH=/ npm run dev
```

---

## 10. Supabase：一份 SQL 完成安装

### 推荐：整合安装脚本

在 `Supabase Dashboard → SQL Editor` 中执行：

```text
supabase/00_all_in_one.sql
```

这份脚本统一包含：

- 枚举、19 张业务表 + 1 张服务端专用 AI 设置表、索引、触发器
- 用户注册自动建档与套餐保护
- `has_feature()` 套餐功能检查
- Category、Supplier、Benchmark、Discovery、Shortlist、RFx、Thought Leadership
- 正式报价与成本拆解表
- 完整 RLS 和 authenticated grants
- 套餐功能映射和公共示例种子数据
- 本次 Profile、私有数据写入和公共数据读取策略修复
- `user_ai_settings` 及两个安全 RPC：key 对 `anon` / `authenticated` 无表级读、写权限

脚本采用事务和 `IF NOT EXISTS` / `ON CONFLICT` / `NOT EXISTS` 等方式，**不 DROP 业务表、不清空用户数据，可重复执行**。供应商竞品种子也会跳过已有记录。

当前项目若已经完成初始化，只需增加本次个人 AI Settings 时，执行：

```text
supabase/05_ai_settings.sql
```

旧项目若仍缺少此前的 Profile、Shortlist、RFx 等修复，先执行 `supabase/04_ux_upgrade.sql`，再执行 `05_ai_settings.sql`。

若你希望登录用户可以**编辑或删除公共示例品类**（`created_by IS NULL`，如 Fatty Alcohols 等 seed 行），再执行一次：

```text
supabase/06_category_manage.sql
```

该脚本放宽 `categories` 的 update / delete RLS，允许已登录且拥有 `category_watch` 功能的用户对 `created_by IS NULL` 的共享行做编辑和删除；插入仍归当前用户所有。已执行过最新 `00_all_in_one.sql` 的项目无需单独再跑，因为整合脚本已包含此段。

不要对已有正式数据重复执行旧的 `01_schema.sql`，因为旧文件包含演示环境初始化用的 DROP 语句。

修改种子数据或 SQL 源文件后，可重新生成两份脚本：

```bash
node supabase/generate-seed.mjs
```

### 用户与套餐

新用户默认是两天 Trial。管理员可以在 SQL Editor 中调整指定用户：

```sql
update public.profiles
set plan_tier = 'enterprise', plan_expires_at = current_date + 365
where email = 'user@example.com';
```

普通登录用户不能通过 API 自行升级套餐或修改到期日。

### 注册、邮箱确认与 Redirect URL

1. 在 `Authentication → Sign In / Providers → Email` 启用 Email provider。普通自助注册建议保持 **Confirm email** 开启，密码最小长度建议保持 **6**。
2. 在 `Authentication → URL Configuration` 设置：
   - Site URL：`https://devinlin2022.github.io/sourcing-ai-web-app/`
   - Redirect URLs：加入上述完整站点 URL；本地开发另加 `http://localhost:5173/**`。
3. 注册邮件包含的是**邮箱验证链接，不是初始密码**。用户点击链接后，使用注册时自己设置的密码登录。应用也支持在未确认登录失败时重新发送链接。
4. Supabase 默认邮件发送有频率限制。正式使用请在 `Authentication → Settings → SMTP` 配置自己的 SMTP，并检查垃圾邮件目录；频繁触发限流不会改善送达。
5. 关闭 Confirm email 时，`signUp` 会直接返回会话，应用会立即进入工作区；开启时则明确提示检查验证邮件，两种状态均已处理。

### 创建指定演示账户 `demo@163.com` / `demo123`

六字符 `demo123` 符合当前项目的最小密码长度，已验证 Supabase Auth 可以登录且邮箱处于已确认状态。重新部署一套环境时，可按以下步骤重建：

1. 保持 `Authentication → Sign In / Providers → Email → Minimum password length` 为 **6** 或更高，无需降低安全策略。
2. 打开 `Authentication → Users → Add user → Create new user`。
3. Email 填 `demo@163.com`，Password 填 `demo123`，勾选 **Auto Confirm User**，创建用户。
4. 因为管理员已自动确认邮箱，该账户不需要收到邮件即可登录。请不要把这个账户用于任何真实采购数据，并为其保留 Trial 套餐。

---

## 11. 部署 Edge Functions 与配置 AI

先执行 `supabase/05_ai_settings.sql`（或最新整合 SQL），再部署两个函数，均启用 **JWT verification**：

| 函数名 | 代码 | 用途 |
|---|---|---|
| `swift-responder` | `supabase/build/abi.bundle.js` | Abi 对话和 RFx 起草 |
| `discovery` | `supabase/build/discovery.bundle.js` | 可配置 provider 的 Supplier Discovery |

### 推荐：每个用户在应用内配置

登录后打开 **右上角用户菜单 → Settings → AI provider**：

- Base URL 默认 `https://api.siliconflow.cn/v1`，也可填写完整 `/chat/completions` 地址。
- Model 默认 `deepseek-ai/DeepSeek-V4.1-Flash`，可改成 provider 实际支持的模型。
- API Key 留空表示保留旧 key；输入新 key 表示替换；`Remove my key` 表示删除个人 key。
- 可以换用其他公网 HTTPS、OpenAI-compatible 服务，不锁定 SiliconFlow。为防止密钥被转发到不安全目标，服务端拒绝 HTTP、localhost 和常见私网地址。

浏览器只调用安全 RPC，并只收到 Base URL、Model、`has_api_key` 和更新时间。`user_ai_settings` 表没有给 `anon` 或 `authenticated` 任何直接 SELECT/INSERT/UPDATE/DELETE 权限；Edge Function 验证 JWT 后，才用服务端 `service_role` 读取当前用户的 key。数据库管理员和持有 service role 的人仍是受信任边界，请勿把 service role 放进前端或 GitHub。

### 可选：管理员配置工作区共享默认值

如果希望未保存个人 key 的用户也能使用 AI，可在 Supabase 项目 Secrets 中设置以下占位配置（请填写自己的值，不要提交到仓库）：

```text
ABI_API_KEY=your-server-side-key
ABI_API_URL=https://api.siliconflow.cn/v1
ABI_MODEL=deepseek-ai/DeepSeek-V4.1-Flash
ABI_ENABLE_THINKING=false
```

个人 key 存在时优先使用个人完整配置；不存在时才使用工作区默认值。**工作区 key 永远不会发送到用户自定义的 Base URL**，避免管理员密钥被导向用户控制的站点。

重新打包函数：

```bash
node supabase/deploy-functions.mjs --bundle-only
```

如果提供 Supabase Management Access Token，可使用 `node supabase/deploy-functions.mjs` 自动部署；不要把 token 写入仓库。也可把两个 bundle 分别粘贴到 Dashboard 的对应函数并部署。

未携带 JWT 调用函数返回 **401** 通常表示函数已部署且鉴权生效；**404** 才表示函数不存在或名称不匹配。

---

## 12. 生产构建与 GitHub Pages

当前仓库使用 **Deploy from a branch → main / (root)**，不是 GitHub Actions。

构建：

```bash
MSYS_NO_PATHCONV=1 BASE_PATH=/sourcing-ai-web-app/ npm run build
```

非 Windows 环境：

```bash
BASE_PATH=/sourcing-ai-web-app/ npm run build
```

`dist/` 会包含：

- 编译后的 `index.html`
- 带 hash 的 JS/CSS assets
- `404.html`，用于 SPA 深链接
- `.nojekyll`

由于当前采用仓库根目录发布，部署时需要把 `dist/` 内容复制到仓库根目录，并同时提交源代码和编译产物：

```bash
cp -R dist/. .
```

`index.source.html` 保留 Vite 源入口；`predev` 和 `prebuild` 会通过 `scripts/prepare-source.mjs` 自动恢复它，避免根目录编译版影响后续开发。

如果改用其他仓库名，必须同步修改 `BASE_PATH=/你的仓库名/`，否则 JS/CSS 会 404 并停留在 Loading 页面。

---

## 13. 回归测试

构建和类型检查：

```bash
npm run build
```

先启动生产构建预览：

```bash
npm run preview -- --host 127.0.0.1 --port 4173
```

Demo 浏览器回归：

```bash
APP_URL=http://127.0.0.1:4173/sourcing-ai-web-app node scripts/e2e-demo.mjs
```

Spend Data、Division Comparison、RFx 预填与 Discovery 信号回归：

```bash
APP_URL=http://127.0.0.1:4173/sourcing-ai-web-app node scripts/e2e-spend-data.mjs
```

测试线上仓库子路径：

```bash
APP_URL=https://devinlin2022.github.io/sourcing-ai-web-app node scripts/e2e-demo.mjs
```

可选截图：

```bash
APP_URL=http://127.0.0.1:4173 \
SCREENSHOT_PATH=./shots/corn-cost-breakdown.png \
node scripts/e2e-demo.mjs
```

`e2e-demo.mjs` 覆盖：Demo 无伪造到期提醒、三个 Products 导航、4 个内置 Category 与 `$5.0m` 初始 Spend、新建后 `$7.5m` 联动、编辑/删除与 Spend 重算、Corn 七项成本拆解、Benchmark 得分与答案持久化、运行时异常。

`e2e-spend-data.mjs` 使用完全虚构的材料和供应商，覆盖：首屏不卡 Loading、三类模板下载、三个主题 CSV 依次上传并按合并键合为同一批记录、Leader/FTG 自动推导、Sole Source、Division/成本/MOQ/交期筛选、实际创建并持久化预填 RFx、Discovery 风险与机会信号，以及零运行时异常和零失败网络请求。

正式账户 UI 回归（凭据只从环境变量读取，不会写入仓库）：

```bash
TEST_EMAIL=your-test-account@example.com \
TEST_PASSWORD=your-test-password \
APP_URL=https://devinlin2022.github.io/sourcing-ai-web-app \
node scripts/e2e-production.mjs
```

该脚本以真实 UI 新增一笔 `$2.5m` QA Category，核验列表 Spend 和 Category 数量精确增加、数据库行确实持久化，然后删除这条 QA Category。它还会保存不含新 key 的 AI 设置，检查安全 RPC 不返回 `api_key` 字段，并确认 authenticated 直接读取密钥表会被拒绝。运行前需先执行 `05_ai_settings.sql` 并部署最新函数。

---

## 14. 目录结构

```text
src/
  app/                    登录、Shell、路由、Abi 面板、个人 AI Settings
  data/                   类型、Demo/Supabase 数据适配、Query hooks
  features/
    home/                 Global Hub
    category-watch/       Category、Benchmark、Cost Breakdown、RFx
    supplier-watch/       Discovery、Shortlist、风险监控、供应商档案
    spend-data/           模板上传、Division Comparison、RFx Launcher、Discovery 内部信号
    thought-leadership/   行业内容
  shared/                 通用 UI 和工具
supabase/
  00_all_in_one.sql       推荐的完整、可重复执行安装脚本
  04_ux_upgrade.sql       此前业务表和 RLS 的非破坏式增量升级
  05_ai_settings.sql      个人 AI 设置、只写 key RPC 与权限撤销
  06_category_manage.sql  放宽 categories update/delete RLS，允许编辑/删除公共示例品类
  functions/              Abi、Discovery 和服务端 AI 配置解析
  build/                  可粘贴到 Dashboard 的函数 bundle
  generate-seed.mjs       种子与整合 SQL 生成器
scripts/
  e2e-demo.mjs            Demo Headless Chrome 回归
  e2e-spend-data.mjs      虚构 Spend CSV 上传、比较、RFx 和 Discovery 回归
  e2e-production.mjs      正式账户 Spend、Settings 与密钥权限回归
  prepare-source.mjs      恢复 Vite 源 index
  postbuild.mjs           生成 404/.nojekyll，并将 dist 编译产物同步到仓库根目录
```

---

## 15. 安全与数据所有权

- Spend Data CSV 仅在浏览器解析并保存到 localStorage，不进入 Supabase、Edge Functions、日志或 AI 请求；模板与自动化测试只使用虚构示例。
- 浏览器的 Supabase publishable key 是公开配置，不是服务端秘密。
- 数据安全依赖 RLS，而不是隐藏 publishable key。
- 公共种子行使用 `created_by IS NULL`。
- 用户 Category、AI Supplier、Discovery Job、Benchmark、Shortlist、RFx 和报价均绑定当前用户。
- 用户只能读取和操作自己的私有记录。
- 套餐和到期日由管理员控制。
- 个人 AI key 只能通过安全 RPC 写入服务端专用表；浏览器、其他登录用户和匿名角色不能直接读取该表，RPC 永不返回完整 key。
- 可选工作区共享 AI key 只存在 Edge Function Secrets，并且不会转发到用户自定义 endpoint。
- AI 候选统一为 `unverified`，不会自动进入公共供应商库。
- 正式环境没有核验报价时明确显示开发中，不插入看似真实的数字。

---

## 16. 常见问题

### 页面一直 Loading，JS/CSS 404

检查 `BASE_PATH` 是否等于 `/<GitHub 仓库名>/`，并确认部署的是编译后的 `index.html` 和 assets，而不是只发布 Vite 源入口。

### 登录后 Category、模板或报告为空

在 SQL Editor 执行最新的 `supabase/04_ux_upgrade.sql`，或使用 `00_all_in_one.sql` 完整修复 RLS。随后重新登录并刷新。

### Profile 创建被 RLS 拒绝

执行最新迁移。它恢复本人 SELECT/INSERT/UPDATE 策略，同时限制用户只能创建 Trial 档案，不能自助升级。

### 注册后没有收到密码，或无法登录

Supabase 不会通过邮件发送你设置的密码。注册邮件只包含验证链接；点击后使用注册时创建的密码登录。检查垃圾邮件、Redirect URL 和 SMTP 配置，必要时在登录页点击 `Resend confirmation link`。指定演示账户使用符合六字符策略的 `demo123`，管理员创建时勾选 Auto Confirm User 即可。

### 部署后出现 Minified React error #185

这是会话初始化时 `useSyncExternalStore` 返回了新对象引用导致的重复更新。最新代码已缓存浏览器和 server snapshot，修复该循环。部署最新提交后强制刷新页面；不要通过关闭 React 或移除会话检查来掩盖问题。

### Settings 提示 AI settings storage is not installed

在 SQL Editor 执行 `supabase/05_ai_settings.sql`，或执行最新 `00_all_in_one.sql`。随后部署最新两个 Edge Function bundle，再刷新页面。不要把 key 临时写进 `.env.production`、浏览器 localStorage 或 README 来绕过。

### Discovery 返回 401、403 或 502

- 401：未登录或 JWT 失效，重新登录。
- 403：套餐不包含 Supplier Watch，或 Profile/到期日异常。
- 400 / `ai_not_configured`：在 Settings 添加个人 key，或由管理员配置服务端默认 key。
- 502：查看 Discovery Job 的 `error_message` 和 Edge Function 日志，检查当前 provider 的密钥、Base URL、模型名和上游响应。

### 为什么 AI 供应商没有 DUNS、营收或风险分

这些信息没有得到可靠数据支持。系统故意留空，避免将模型生成内容误认为已核验企业档案。

### 为什么正式环境看不到 Corn 的三家报价

那是 Demo 专用示例。正式环境只应展示真实、可追溯的报价数据。

---

## 17. 当前边界与下一步

- 正式报价录入、审核和 landed-cost 分析：数据表与界面空状态已准备，等待真实数据源。
- AI 供应商：仍是研究候选，下一步是人工/第三方数据核验流程。
- RFx：支持内部问卷和评分，下一步可接邮件、供应商门户与提醒。
- 风险监控：当前使用数据库记录，下一步可接实时风险和新闻 feed。
- 报告与 Thought Leadership：当前为内容管理展示，下一步可接真实报告文件和搜索服务。

这些边界会在界面中明确表达，不会用模拟数据伪装成正式生产能力。
