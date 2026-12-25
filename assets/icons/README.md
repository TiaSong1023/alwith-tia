# Kitty 应用图标

在「设置 → 外观 → Kitty 主题」选择经典、圣诞帽、冬青、小鹿或跟随节日。选择保存在本机，切换后立即更新运行中的应用图标、工作区配色和推屏提示。

「跟随节日」按本地日期切换。12 月 24 至 26 日用圣诞帽，12 月 31 日至 1 月 3 日用小鹿，12 月其余日期和 2 月 14 日用冬青，其他日期用经典款。

以下命令用于更换构建时的默认图标。配置保存在 `alwith.app.json`，用户已保存的外观选择仍然优先。

| 绿色圣诞帽 | 粉色冬青蝴蝶结 | 红色小鹿角 |
| --- | --- | --- |
| <img src="green.svg" width="128" alt="绿色圣诞帽"> | <img src="pink.svg" width="128" alt="粉色冬青蝴蝶结"> | <img src="red.svg" width="128" alt="红色小鹿角"> |
| `bun run app-config --icon green` | `bun run app-config --icon pink` | `bun run app-config --icon red` |
