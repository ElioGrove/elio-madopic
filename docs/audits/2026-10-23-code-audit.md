# 代码与依赖审核（2026-10-22 至 2026-10-23）

## 范围与结论

检查根目录全部 HTML、JavaScript、CSS、静态元数据、Cloudflare `_headers`、既有测试和历史设计记录。项目为纯静态站点：没有 package.json、安装锁文件、构建脚本、服务端接口、PHP、Worker/Pages Functions 入口、数据库迁移或鉴权代码。

本轮保持原有页面结构、样式、业务模式和三种导出格式。修复已确认的局部问题，升级 DOMPurify 补丁版本；没有更换图表引擎、增加构建链、安装第三方包或修改系统运行时。

## 修复清单

| 问题 | 修复与边界 |
| --- | --- |
| DOMPurify 3.4.16 后续发布了三项低危加固公告 | 升至 3.4.17，重新下载固定 CDN 文件并计算 SHA-384 SRI；本站未使用公告涉及的 XHTML/IN_PLACE/模板 DOM 输出模式。 |
| 卡片的正文在主公式渲染之后才插入，卡片内公式一直显示为源码 | 在卡片完成安全过滤并插入后调用现有数学渲染器；预览和导出共用此路径。 |
| 多图拖入循环虽有 await，图片处理函数却未返回 FileReader Promise | 返回既有 Promise，使现有循环真正按顺序等待，避免读文件耗时差异造成插入顺序错乱和多张图片同时占用读取内存。 |
| 文件名中的方括号、反斜杠或换行破坏 Markdown 图片语法 | 转义图片替代文本的结构字符，换行转为空格；安全 HTML 清理仍保留。 |
| 切换模式或应用背景/布局后，没有后续文字输入就不保存设置 | 在明确提交这些操作时立即调用既有自动保存。 |
| 自定义背景只保存了 custom 标记，未保存颜色和方向 | 保存颜色与方向；恢复时只接受六位十六进制颜色及现有下拉菜单的方向白名单。旧草稿保持可读；过去未保存的颜色无法追溯恢复。 |
| 背景选择取消后内部状态未恢复，布局滑块取消后预览仍用未提交值 | 关闭设置时恢复已提交的状态、控件和预览；应用仍提交选择。自动保存不写入背景面板内未提交的选择。 |
| 250ms 输入防抖期间离开页面可能遗漏最后一次编辑 | 在 visibilitychange 隐藏和 pagehide 时保存原始编辑文本；初始草稿恢复完成前不执行这项离开页面保存。 |
| 宽海报导出时，html2canvas 的截图视口触发移动端 max-width:640px，右侧可能被裁切 | 仅为离屏导出节点及截图克隆解除 max-width；保留预览的响应式行为和既有布局宽度。 |

更新 script.js 缓存键至 `20261023-1`；没有修改视觉 CSS。

## 依赖安全核查

使用 npm 官方注册表核对版本、OSV 版本查询和维护者 GitHub 公告交叉核查。逐一下载并验证 index.html 中全部固定 CDN 脚本/样式的 SRI，原有校验全部匹配。检查范围包括 DOMPurify、Marked、KaTeX、Mermaid、ECharts、Prism、html2canvas、jsPDF 和 Font Awesome。懒加载导出库继续使用固定版本和 SRI。

直接引用的版本：DOMPurify 3.4.17、Marked 18.0.6、KaTeX 0.18.2、Mermaid 10.9.8、ECharts 6.1.0、Prism 1.30.0、html2canvas 1.4.1、jsPDF 4.2.1、Font Awesome 6.0.0。查询未返回这些已核查直接版本的 OSV 条目；这不代表完整 CDN 打包依赖不存在漏洞。

DOMPurify 3.4.17 的依据：

- [XHTML SMIL 属性检查](https://github.com/cure53/DOMPurify/security/advisories/GHSA-c6gr-qvv4-5v3f)。
- [IN_PLACE hook 移除父/兄弟节点](https://github.com/cure53/DOMPurify/security/advisories/GHSA-mrv2-3pqr-j5jr)。
- [SAFE_FOR_TEMPLATES 的 shadow root 输出](https://github.com/cure53/DOMPurify/security/advisories/GHSA-cg2g-xh64-v4q7)。

### Mermaid 的打包依赖：保留待确认项

下载并检查实际 `mermaid@10.9.8/dist/mermaid.min.js`，确认其中另有 DOMPurify 3.4.2 和 KaTeX 0.16.45。更新页面全局 DOMPurify/KaTeX 并不能替换这两个内置副本。

OSV 对内置 DOMPurify 3.4.2 返回 11 项公告，涉及 IN_PLACE、跨 realm/影子 DOM、hook 配置污染、SAFE_FOR_TEMPLATES 和 Trusted Types 等条件。包中查看到的渲染路径使用字符串清理及固定的链接属性 hook，未发现本站启用这些公告所需的特殊模式。Mermaid 仍以 securityLevel:strict 初始化；其配置合并还会拒绝原型相关键。这里没有宣称逐一穷尽所有 Mermaid 图表类型或内置依赖的可达性。

内置 KaTeX 0.16.45 对应 [GHSA-238p-pmpm-9mq7](https://github.com/KaTeX/KaTeX/security/advisories/GHSA-238p-pmpm-9mq7)，为已有原型污染条件下的读取侧漏洞；KaTeX 自身不提供原型污染入口。本轮没有发现本站可触发该前提的路径。

建议后续选择其一：使用相同 Mermaid 源码重新锁定并构建内置依赖，或迁移至新主版本并验证语法、主题、布局及导出。两者都超出单个 CDN 补丁替换，可能影响既有图表，因此本轮不直接实施。应经用户确认方案后推进。

### 2026-10-21 运行时公告

- [Node.js 官方公告](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)包含 Brotli 越界写、DNS 和 TLS 校验等问题，安全版本为 22.23.4、24.22.1、26.12.1。
- [PHP 官方公告](https://www.php.net/archive/2026.php)包含 CVE-2026-109618、CVE-2026-109619 两项严重远程代码执行问题。
- 本站生产内容是浏览器执行的静态资源，不运行上述 Node/PHP 服务端代码。开发环境实际 Node 为 24.15.0，低于补丁版本；建议升级本机和任何外部 CI/构建环境。项目审查不擅自升级用户机器或云平台的共享运行时。

## Cloudflare 检查

- 仓库没有 Wrangler 配置、Worker 代码、Functions、Bindings、D1/R2/KV/Access 配置或 Cron Triggers，因此没有对应数据库操作、服务令牌或定时任务可以审计。
- `_headers` 继续对静态响应设置 `frame-ancestors 'self'` 和 `X-Frame-Options:SAMEORIGIN`。页面 CSP 继续限制 CDN、字体、字体请求和导出图片代理来源；本轮没有扩大允许来源。
- 所有修复均在浏览器端运行，没有新增 Cloudflare CPU、子请求、数据库或存储开销。图片持久化仍是客户端 IndexedDB。
- 仓库中没有云账号控制面状态，不能据此确认账号中的额外 Access 策略、资源权限或部署平台运行时版本。
- [Pages `_headers` 规则](https://developers.cloudflare.com/pages/configuration/headers/)与[Workers Static Assets 响应头](https://developers.cloudflare.com/workers/static-assets/headers/)继续适用。若将来改为代码生成 Response，必须在代码中另设安全响应头。

## 验证记录

- `node --check script.js`、`node --check tests/browser-regression.mjs`、两组 Node 回归和 `git diff --check` 通过。
- 现有 Chromium 回归通过：恶意 HTML/URL/图表输入过滤、全部模板、图表实例释放、最新内容导出、串行渲染管线、弹窗焦点、移动菜单。
- 缩放回归通过：25–200% 显示缩放，480/640/800px，全部三种模式，共 72 组布局及导出节点检查。
- 首轮新增浏览器回归通过：卡片数学/化学公式在预览及导出节点渲染、图片处理可等待、特殊文件名、自定义渐变刷新恢复、即时设置保存、pagehide 草稿保存。
- 首轮 PNG/HTML/PDF 实际下载通过，PDF 含嵌入字体和 Unicode 映射，本地图片刷新恢复通过。查看 PNG 后额外发现并修复宽度裁切问题。
- 最终重新执行现有浏览器回归及新增回归全部通过，包含取消背景/布局恢复、未提交背景不被自动保存。720px 海报在 150% 预览缩放下实际下载 PNG/HTML/PDF 通过：PNG 为 1440px 宽，PDF 保留嵌入字体与 Unicode 映射；导出结束后无残留克隆节点。
- 项目没有构建步骤，不以“构建通过”替代真实静态页面和导出验证。

## 仍需关注

1. Mermaid 内置旧依赖见上文；需要独立确定升级/重打包方案。
2. 超大文本、复杂公式/图表、Prism 自动加载的语言语法仍在主线程计算，没有加入 Worker 隔离或新的输入上限。避免在本轮改变用户可处理的内容范围。
3. 历史图片没有自动清除，避免破坏图片恢复；长期存储治理需要保留与找回策略。
4. 外部图片导出仍依赖原站 CORS/公共图片代理，可编辑 PDF 仍依赖 GitHub 主分支字体文件；网络不可用时保留原有降级。固定字体提交和完全自托管依赖可作为后续供应链加固方案。
5. 检查与回归覆盖有限，尤其不等同于所有浏览器、图表语法及未来漏洞均安全。
