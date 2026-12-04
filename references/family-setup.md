# 按需设置与个性化推算

先响应当前材料，再按需要补家庭背景。资料不齐不等于不能回顾；会话回顾、年龄学籍推算、长期保存分别判断。首次同时按 [接待规则](first-use.md) 提供流程卡和手册，阅读不设门槛。

## 先处理什么

- 用户尚未开始：先给简短做法，不启动家庭问卷。
- 用户已有材料：先读取并利用明确的日期、角色和背景，只问会影响本次事实理解、授权或归档的问题。
- 无长期保存安排：先在会话内回顾；用户已要求生成报告时，可交付宿主临时位置的成品，不为初始化强迫选择保存位置。不主动建立家庭长期档案。
- 已有私有档案：仅定位用户明确的家庭目录，不跨目录搜索，复用已有资料，不重复收集。

## 临时成品

使用 `python scripts/prepare_report.py /private/D-2030-05-17.md --temporary`。不需要阅读确认或填写家庭资料，也不创建 FAMILY、STATE 或 KNOWLEDGE 文件。临时 HTML 及 `.qa` 渲染回执仍会落盘，平台或备份的留存不由本脚本完全控制；用户明确不生成文件时只在会话交付。`--onboarding-acknowledged` 仅保留旧命令兼容，不再作为临时入口前提。

## 获授权的长期保存

1. 从当前项目约定或用户明确指示确定保存范围及私有位置；已明确的不重复确认。目标孩子须明确，多孩子不默认选第一位。
2. 使用 [空配置模板](../assets/family-profile-template.json) 创建私有 `FAMILY-profile.json`，只写本次已获授权的信息。用户只提供某事实不代表允许长期保存，不代填确认。
3. 将已获授权的写入整理为 JSON 补丁，由智能体运行 `python scripts/profile_store.py update --archive /private/family --patch /private/update.json --confirmed`。`--confirmed` 表示此次写入获真实授权；孩子 id、配置文件和命令行由智能体处理，不要求家长学习。
4. 持续保存报告的意愿使用 `onboarding.storage_consent: true`；拒绝或撤回用 false；尚未明确为 null。字段只能依据真实意愿设置。指南已提供、已读或 `acknowledged` 不能代替该意愿。
5. 运行 `python scripts/profile_store.py status --archive /private/family --child-id child-1`。`storage_ready`（兼容别名 `ready`）只判断持续保存授权与目标孩子；`background_complete`、`missing`、`unanswered` 单独说明背景状况，不要求为每个未知项填写“暂缓”。
6. 正式报告运行 `python scripts/prepare_report.py /private/D-2030-05-17.md --archive /private/family --child-id child-1`，输出到 `children/<child-id>/reports/`；Markdown、状态和知识由智能体按同一孩子维护，不能因只生成 HTML 就提前宣称完整归档。
7. 保存后回读并如实报告；未授权、路径不明、失败或没有写入能力时不声称跨会话记住。撤回持续保存后，缓存成品不能绕过授权检查。

版本 2.1 配置兼容读取旧版 2.0 档案。旧档案中 `acknowledged: true` 按原工作流代表已有的归档使用选择，读取时标明 `consent_source: legacy_v2.0`，不改文件；下一次真实获授权更新时迁移到显式字段。显式 false 始终优先，不能被旧标记重新放行。新配置只设 acknowledged 或读完指南，不构成保存授权。

## 后续补充

生日或截至某日的年龄、当前年级、升年级日期与学制等，在家长主动提供或确实影响本次判断时再补。未知保持未知，不代用户选择 deferred/declined。用户确实表达暂缓或拒绝时保留该选择，后续不反复问。

资料写入获授权后及时合并保存：children/family_members 按 id 合并，school_baselines 按 effective_date 保留学籍历史；其他数组为显式替换，未知兼容字段保留。补丁不得含 family_id、revision 等系统字段。多孩子的暂缓选择分别保留，不能借一个孩子的选择替其他孩子作答。

`family_members` 可保存称呼及按孩子 id 区分的关系；`default_participants` 仅作默认参考，当晚以材料为准。无需学校全名、住址、证件或成年家人的生日。真实姓名与代号映射由家长离线管理，不进入技能档案。

`school_observation: {as_of, label}` 只保存某日实际学籍，不凭它自动升级。有完整且经确认的学籍规则才建立基准。没有生日时可保存带日期的年龄，不能编生日。跨设备复用依赖私有档案同步，安装技能不会自动带来记忆。

## 年龄、入学时长与年级

- 有生日：按原始对话日期计算周岁、完整月数；周/月/年报用报告期末日期。不要用今天替代历史日期。
- 只有年龄：保存 `age_reference: {as_of, years, months}`。截至日期之后可推算约龄，明确“约”；不能反推一个虚构生日或假装精确到天。早于年龄基准的历史资料标注年龄待确认。缺少月份时注明精度限制，仅在本次确需更高精度时请家长补充，不把“6岁”当作精确“6岁0个月”。
- `school_start` 为用户明确的入学日期，入学当天已过 0 天；入学前给出距离入学天数。
- 每条 `school_baselines` 含 `effective_date`、`grade_index`、`promotion_day`、`stages`。`grade_index` 是在自定义学段序列中的累计年级，从 1 开始；例如小学 6 年、初中 3 年时，初中一年级是 7。每条基准保存当时完整规则，后续修改不改变之前的历史。
- 原版“入小学一年级、每年 9 月 1 日升级”的逻辑保留为可选设置：向用户说明后，由用户确认自己的入学日期、年级与学制。不能把示例或原作者家庭资料当成默认事实。
- 用不晚于报告日期的最近基准，加上跨越的升年级边界数推算；学段名称及年数使用用户确认值。升年级日期必须每年存在（例如 09-01、08-20；不接受 02-29）。年级须标明“按已确认规则推算”，不是学校实际在读证明。
- 留级、跳级、转学制时由家长提供新的生效日期与累计年级。不得自行假定变化。早于首个基准、缺失升年级规则、或超出已配置学段时不强行猜测；提示补充或核实学籍。未确认大学等后续学段时不继续自动升级。
- 家长明确给出当日实际年级时优先使用；发生冲突则按家长校正记录新基准。发展阶段解释随实际年龄与学段调整。

## 虚构配置示例

以下仅展示结构，不能写入用户的正式档案。示例孩子在 2029-08-20 入小学一年级，采用每年 8 月 20 日升级、小学 6 年／初中 3 年／高中 3 年的规则：

```json
{
  "id": "child-1",
  "alias": "小星",
  "birth_date": "2023-04-12",
  "age_reference": null,
  "school_start": "2029-08-20",
  "school_baselines": [
    {
      "effective_date": "2029-08-20",
      "grade_index": 1,
      "promotion_day": "08-20",
      "stages": [
        {"name": "小学", "years": 6},
        {"name": "初中", "years": 3},
        {"name": "高中", "years": 3}
      ]
    }
  ]
}
```

首次只有“截至某日正在读小学三年级”也可从该日建立 `grade_index: 3` 基准，不必虚构入学日期；仍需确认升年级日期和学制。输入报告日期及私有配置后运行：

```text
python scripts/calendar_context.py date 2030-08-20 --profile /private/FAMILY-profile.json --child-id child-1
```

对于该虚构示例，生日计算为 7 岁 4 个月、年级推算为小学 2 年级。多孩子必须指定 `--child-id`，不会默认选择第一位。

正式入口 `prepare_report.py` 的重复生成会沿用显示参数并核对缓存，但每次仍先执行保存授权和目标孩子检查，不因背景缺项阻塞；临时模式同样保留私有渲染回执，不创建家庭配置。回执位置与重试边界见 [HTML 交付规范](html-delivery.md#命令行重试与私有渲染回执)。
