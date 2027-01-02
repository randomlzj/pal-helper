# 帕鲁小助手（Pal Helper）

《幻兽帕鲁》本地存档分析与辅助工具，基于 **Python + pywebview + 原生 HTML/CSS/JS**。除「检查版本更新 / 更新至最新版本」需要联网外，其他功能完全离线，全程只读本地存档，不修改存档、不上传任何数据。

> 非官方粉丝项目，与 Pocketpair, Inc. 无任何关联。Palworld 及相关游戏素材、商标归其权利人所有。

![界面预览](docs/preview.png)

## 功能

- **配种规划**：筛选亲代与目标帕鲁，生成配种路线与配种树
- **地图**：标出帕鲁活动热区、据点、资源点，支持按帕鲁筛选定位
- **帕鲁图鉴**：290 种帕鲁详情，含伙伴技能、基础能力、专属技能、升级自动学习、掉落、库存与全部帕鲁箱页码
- **工作适应性**：按工作类型、属性、体型（L及以下 / M及以下 / S及以下 / XS及以下）与等级筛选帕鲁，查看生火、浇水、播种等排行
- **主动技能 / 被动词条**：技能库支持中英文搜索，被动词条支持品质、来源、永久植入体筛选，并可按效果关键词搜索
- **数据库**：图纸、武器装备、材料等资料查询
- **实时更新**：游戏内存盘后自动重新读取最新存档
- **检查版本更新**：查看 GitHub 上最新 3 个版本及改动说明，支持程序内下载、校验并替换当前程序文件后自动重启（只会在检查更新和更新版本时联网）

## 下载安装

### 👉 [点击前往 Releases 页面下载最新版](https://github.com/randomlzj/pal-helper/releases/latest)

- 最新版：`Pal-helper.exe`（Windows 10/11，64 位）
- 需要系统自带或已安装 Microsoft Edge WebView2（Windows 11 通常已自带）

> 也可以直接点击下载：[Pal-helper.exe](https://github.com/randomlzj/pal-helper/releases/download/v2.26/Pal-helper.exe)

下载后双击运行即可，无需安装 Python。

## 关于源码仓库

受版权与隐私原因，本仓库**只包含自写程序代码与界面源码**，不包含以下内容：

| 未包含内容 | 说明 |
|---|---|
| `web/icons/`、`web/data/` | 游戏图标、立绘、物品图标与图鉴/地图/图纸数据，版权归游戏权利人所有 |
| `bin/pal-dump.exe`、`bin/pal-dump` | 存档解析辅助程序，不在本仓库开源范围 |
| `web/dev_save.json` | 开发用本地存档样本，含个人存档数据 |
| 构建产物 `dist/`、`build/` | 可直接运行的成品以 Releases 附件为准 |

因此直接克隆本仓库后需要自行准备合法的本地资源文件，才能完整运行；普通用户请直接下载 Releases 中的 exe。

## 从源码运行

环境要求：Python 3.11+、Windows 10/11。

```powershell
git clone https://github.com/randomlzj/pal-helper.git
cd pal-helper
pip install -r requirements.txt
```

准备好本地资源后，目录结构应为：

```text
pal-helper/
├─ main.py
├─ requirements.txt
└─ web/
   ├─ app.js
   ├─ index.html
   ├─ style.css
   ├─ vendor/breeding.js
   ├─ data/          # 自备：图鉴/地图/物品等数据文件
   ├─ icons/         # 自备：界面图标与帕鲁/物品图标
   └─ dev_save.json  # 仅开发调试用存档样本，可省略
```

运行：

```powershell
python main.py
```

## 打包 exe（可选）

```powershell
pip install -r requirements-dev.txt
pyinstaller --noconfirm --onefile --windowed --name 帕鲁小助手 ^
  --icon "web/icons/ui/app_icon_chikipi.ico" ^
  --add-data "web;web" --add-data "bin/pal-dump.exe;bin" ^
  --hidden-import webview.platforms.edgechromium ^
  --hidden-import webview.platforms.winforms ^
  --collect-all webview --collect-all pythonnet --collect-all clr_loader ^
  main.py
```

## 许可证

- 本仓库自写代码与界面源码采用 [MIT License](LICENSE)。
- 游戏名称、角色、图标、图片、数据等第三方素材版权归原权利人所有，**不包含在本仓库及 MIT 许可范围内**。
- 本项目仅供个人学习与存档管理使用，请勿用于商业用途。

## 更新日志

见 [CHANGELOG.md](CHANGELOG.md)。
